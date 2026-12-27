import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import posthog from 'posthog-js';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EMBEDDED_ID } from '@/invitation/embedded';
import { type InvitationAnswer, toInvitation } from '@/invitation/invitation';
import { CODE, hope, invited, mcheyne } from '@/invitation/testing/fixtures';
import InvitationScreen, { LOAD_LIMIT_MS } from './InvitationScreen';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148';
const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36';
const COMPUTER = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131.0 Safari/537.36';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

let answers: Record<string, () => Response | Promise<Response>>;
let asked: string[];

const answer = (invitation: InvitationAnswer | null, plan = hope) => {
  answers[`/plan-groups/invitations/${CODE}`] = () =>
    invitation ? json(invitation) : json({ error: 'INVITE_UNAVAILABLE', message: 'gone' }, 404);
  answers[`/reading-plans/plans/${plan.slug}`] = () => json(plan);
};

const on = (userAgent: string) => vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent);

function open(path = `/join/${CODE}`) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/join/:code" element={<InvitationScreen />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const neverAnswers = () => new Promise<Response>(() => {});

function embed(code: string, invitation = toInvitation(invited(), hope)) {
  const script = document.createElement('script');
  script.type = 'application/json';
  script.id = EMBEDDED_ID;
  script.textContent = JSON.stringify({ code, invitation });
  document.head.append(script);
}

const link = (name: string) => screen.getByRole('link', { name });
const href = (name: string) => link(name).getAttribute('href');

beforeEach(() => {
  answers = {};
  asked = [];
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2027, 0, 7, 9) });
  vi.stubGlobal('fetch', async (request: Request) => {
    const { pathname } = new URL(request.url);
    asked.push(pathname);
    return answers[pathname]?.() ?? json({}, 404);
  });
  on(COMPUTER);
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
  document.getElementById(EMBEDDED_ID)?.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('an open invitation', () => {
  it('says who invited, to what, when and who is in, with day 1 whole, before asking for an account', async () => {
    answer(invited());
    open();

    expect(await screen.findByRole('heading', { level: 1, name: 'Ana invited you to read Hope' })).toBeInTheDocument();
    expect(document.title).toBe('Ana invited you to read Hope · VerseMate');
    expect(document.documentElement.lang).toBe('en');
    expect(screen.getByText('7 days, starting Friday, January 8')).toBeInTheDocument();
    expect(screen.getByText('That’s tomorrow.')).toBeInTheDocument();
    expect(screen.getByText('Ana and 1 other are in')).toBeInTheDocument();

    const day = screen.getByRole('region', { name: 'Hope that does not disappoint' });
    expect(within(day).getByText('Day 1 of 7')).toBeInTheDocument();
    expect(within(day).getByText('God did not wait for you to improve before he loved you.')).toBeInTheDocument();
    expect(within(day).getByText('Paul describes us four ways in Romans 5.')).toBeInTheDocument();
    expect(within(day).getByText(/^What do you tend to read/)).toBeInTheDocument();
    expect(within(day).getAllByRole('heading').map((heading) => heading.textContent)).toEqual([
      'Hope that does not disappoint',
      'Read the passage',
      'That was day 1. Read the other 6 with Ana.',
    ]);
    expect(href('Romans 5:1-11')).toBe('/bible/romans/5');
  });

  it('on a computer has one way in, and no word about the app', async () => {
    answer(invited());
    open();

    await screen.findByRole('heading', { level: 1 });
    const ways = screen.getAllByRole('link', { name: 'Continue to Join' });
    expect(ways.map((way) => way.getAttribute('href'))).toEqual([
      `https://mobile.versemate.org/join/${CODE}?via=page`,
      `https://mobile.versemate.org/join/${CODE}?via=page`,
    ]);
    expect(ways[0]).toHaveAccessibleDescription('Free. You need an account to join, not to read day 1.');
    expect(screen.queryByRole('link', { name: 'Get the App' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Open in the App' })).toBeNull();
  });

  it('on an iPhone offers the browser, the App Store and the app', async () => {
    on(IPHONE);
    answer(invited());
    open();

    await screen.findByRole('heading', { level: 1 });
    expect(href('Continue in the Browser')).toBe(`https://mobile.versemate.org/join/${CODE}?via=page`);
    expect(href('Read Day 1 First')).toBe('#day-1');
    expect(href('Open in the App')).toBe(`versemate://join/${CODE}?via=page`);
    expect(href('Get the App')).toBe(
      'https://apps.apple.com/app/apple-store/id6756897180?pt=128394884&ct=reader-join-none&mt=8',
    );
    expect(link('Get the App')).toHaveAccessibleDescription(
      'After installing, come back to the message and open the link again.',
    );
  });

  it('on Android the store is Google Play, with the channel of the first visit, and the tap is counted', async () => {
    const capture = vi.spyOn(posthog, 'capture').mockReturnValue(undefined);
    window.localStorage.setItem('vm_first_touch', JSON.stringify({ channel: 'social', at: '2027-01-07' }));
    on(ANDROID);
    answer(invited());
    open();

    await screen.findByRole('heading', { level: 1 });
    const store = new URL(href('Get the App') ?? '');
    expect(`${store.origin}${store.pathname}`).toBe('https://play.google.com/store/apps/details');
    expect(store.searchParams.get('id')).toBe('org.versemate.app');
    expect(store.searchParams.get('referrer')).toBe(
      'utm_source=app.versemate.org&utm_medium=join&utm_campaign=social',
    );

    fireEvent.click(link('Get the App'));
    expect(capture).toHaveBeenCalledWith('store_link_clicked', {
      store: 'play_store',
      page: 'join',
      first_touch_channel: 'social',
    });
  });

  it('in a plan already going says which day it is and that nothing was missed', async () => {
    answer(invited({ start_date: '2027-01-05' }));
    open();

    expect(await screen.findByText('7 days, started Tuesday, January 5')).toBeInTheDocument();
    expect(screen.getByText('Today is day 3. The days before it aren’t missed.')).toBeInTheDocument();
    expect(screen.getByText('Day 1 of 7. The group is on day 3.')).toBeInTheDocument();
  });

  it('that starts today says so', async () => {
    answer(invited({ start_date: '2027-01-07', people: 1 }));
    open();

    expect(await screen.findByText('That’s today.')).toBeInTheDocument();
    expect(screen.getByText('Ana is in')).toBeInTheDocument();
  });

  it('with a hidden host names nobody', async () => {
    answer(invited({ host_first_name: null }));
    open();

    expect(
      await screen.findByRole('heading', { level: 1, name: 'A VerseMate reader invited you to read Hope' }),
    ).toBeInTheDocument();
    expect(screen.getByText('2 people are in')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'That was day 1. Read the other 6 together.' })).toBeInTheDocument();
  });

  it('for a day that only lists passages titles it by its number and lists them all', async () => {
    answer(
      invited({
        plan: { slug: 'mcheyne', title: 'The M’Cheyne Bible Reading Plan', duration_days: 365, cover_style: 'ink' },
      }),
      mcheyne,
    );
    open();

    const day = await screen.findByRole('region', { name: 'Day 1 of 365' });
    expect(within(day).getByRole('heading', { name: 'Read the passages' })).toBeInTheDocument();
    expect(within(day).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['Genesis 1', 'Matthew 1']);
    expect(within(day).getByRole('heading', { name: 'That’s day 1. Read the other 364 with Ana.' })).toBeInTheDocument();
  });

  it('speaks the visitor’s language and marks the plan’s own words as English', async () => {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['uk', 'pt-BR', 'en']);
    answer(invited());
    open();

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Ana convidou você para ler Hope' }),
    ).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('pt');
    expect(screen.getByText('7 dias, a partir de sexta-feira, 8 de janeiro')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Hope that does not disappoint' })).toHaveAttribute('lang', 'en');
    expect(screen.getByText('Meditação')).not.toHaveAttribute('lang');
  });

  it.each(['.', 'Look'])('drops “%s”, which a message stuck to the end of the link', async (stuck) => {
    answer(invited());
    open(`/join/${CODE}${stuck}`);

    await screen.findByRole('heading', { level: 1, name: 'Ana invited you to read Hope' });
    expect(asked[0]).toBe(`/plan-groups/invitations/${CODE}`);
  });

  it('that came with the page is shown at once, without asking the server', () => {
    embed(CODE);
    open();

    expect(screen.getByRole('heading', { level: 1, name: 'Ana invited you to read Hope' })).toBeInTheDocument();
    expect(asked).toEqual([]);
  });

  it('is not mistaken for another one that came with the page', async () => {
    embed('zzzz2xtr9a4bcdef', toInvitation(invited({ host_first_name: 'Zoe' }), hope));
    answer(invited());
    open();

    expect(await screen.findByRole('heading', { level: 1, name: 'Ana invited you to read Hope' })).toBeInTheDocument();
  });

  it('on an iPad, which says it is a Mac, offers the App Store', async () => {
    Object.defineProperty(navigator, 'maxTouchPoints', { value: 5, configurable: true });
    answer(invited());
    open();

    await screen.findByRole('heading', { level: 1 });
    expect(href('Get the App')).toContain('https://apps.apple.com/');
    Reflect.deleteProperty(navigator, 'maxTouchPoints');
  });

  it('counts as opened once on this device', async () => {
    const capture = vi.spyOn(posthog, 'capture').mockReturnValue(undefined);
    answer(invited());
    open();
    await screen.findByRole('heading', { level: 1 });
    cleanup();
    open();
    await screen.findByRole('heading', { level: 1 });

    expect(capture.mock.calls).toEqual([['PLAN_INVITATION_OPENED', { slug: 'hope', where: 'page' }]]);
  });
});

describe('a full group', () => {
  it('offers to read alone, and the plan to whoever is already in', async () => {
    on(IPHONE);
    answer(invited({ people: 5, state: 'full' }));
    open();

    expect(await screen.findByText('This group is full.')).toBeInTheDocument();
    expect(screen.getByText('Five people can read a plan together. You can read Hope on your own.')).toBeInTheDocument();
    expect(screen.getByText('These are the group’s dates. On your own, start any day.')).toBeInTheDocument();
    expect(screen.queryByText(/ are in$/)).toBeNull();
    for (const way of screen.getAllByRole('link', { name: 'Read It on My Own' })) {
      expect(way).toHaveAttribute('href', 'https://mobile.versemate.org/plans/hope');
    }
    expect(href('Open the Plan')).toBe(`https://mobile.versemate.org/join/${CODE}?via=page`);
    expect(link('Open the Plan')).toHaveAccessibleDescription('Already in this group?');
    expect(href('Open in the App')).toBe(`versemate://join/${CODE}?via=page`);
    expect(screen.getByRole('heading', { name: 'That was day 1. Read the other 6 on your own.' })).toBeInTheDocument();
  });
});

describe('no invitation to show', () => {
  it('one that is no longer available names nobody and offers the plans', async () => {
    const capture = vi.spyOn(posthog, 'capture').mockReturnValue(undefined);
    answer(null);
    open();

    expect(
      await screen.findByRole('heading', { level: 1, name: 'This invitation is no longer available' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('This invitation is no longer available');
    expect(document.title).toBe('This invitation is no longer available · VerseMate');
    expect(href('Find Plans')).toBe('https://mobile.versemate.org/plans');
    expect(capture).not.toHaveBeenCalled();
  });

  it('a link with no code in it is one of those, without asking the server', async () => {
    open('/join/HELLO');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'This invitation is no longer available' }),
    ).toBeInTheDocument();
    expect(asked).toEqual([]);
  });

  it.each([
    ['the server does not know the way yet', `/plan-groups/invitations/${CODE}`, () => json({ error: 'NOT_FOUND' }, 404)],
    ['its plan could not be read', '/reading-plans/plans/hope', () => json({}, 404)],
  ])('one that may still work is not called gone when %s', async (_, path, says) => {
    answer(invited());
    answers[path] = says;
    open();

    expect(await screen.findByRole('heading', { level: 1, name: 'Couldn’t load this invitation' })).toBeInTheDocument();
  });

  it.each([`/plan-groups/invitations/${CODE}`, '/reading-plans/plans/hope'])(
    'stops waiting when %s never answers, and offers to try again',
    async (path) => {
      vi.useRealTimers();
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      answer(invited());
      answers[path] = neverAnswers;
      open();

      await vi.advanceTimersByTimeAsync(LOAD_LIMIT_MS - 1000);
      expect(screen.getByRole('main')).toHaveAttribute('aria-busy', 'true');
      await act(() => vi.advanceTimersByTimeAsync(1100));
      vi.useRealTimers();
      expect(await screen.findByRole('button', { name: 'Try Again' })).toBeInTheDocument();
    },
  );

  it('says it again when trying again fails too', async () => {
    answer(invited());
    answers[`/plan-groups/invitations/${CODE}`] = () => json({}, 503);
    open();
    const tryAgain = await screen.findByRole('button', { name: 'Try Again' });

    let release: (response: Response) => void = () => {};
    answers[`/plan-groups/invitations/${CODE}`] = () => new Promise((resolve) => (release = resolve));
    fireEvent.click(tryAgain);
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Loading the invitation'));
    release(json({}, 503));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Couldn’t load this invitation'));
  });

  it('brings the focus to the answer when trying again finds it gone', async () => {
    answers[`/plan-groups/invitations/${CODE}`] = () => json({}, 503);
    open();
    const tryAgain = await screen.findByRole('button', { name: 'Try Again' });
    answer(null);
    tryAgain.focus();
    fireEvent.click(tryAgain);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'This invitation is no longer available' }),
    ).toHaveFocus();
  });

  it('a server that does not answer is not the same, and Try Again brings the invitation and the focus', async () => {
    answer(invited());
    const works = answers[`/plan-groups/invitations/${CODE}`];
    answers[`/plan-groups/invitations/${CODE}`] = () => json({}, 503);
    open();

    expect(screen.getByRole('main')).toHaveAttribute('aria-busy', 'true');
    expect(await screen.findByRole('heading', { level: 1, name: 'Couldn’t load this invitation' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Couldn’t load this invitation');

    let release: (response: Response) => void = () => {};
    answers[`/plan-groups/invitations/${CODE}`] = () => new Promise((resolve) => (release = resolve));
    const tryAgain = screen.getByRole('button', { name: 'Try Again' });
    tryAgain.focus();
    fireEvent.click(tryAgain);
    await waitFor(() => expect(asked).toHaveLength(2));
    expect(screen.getByRole('button', { name: 'Try Again' })).toHaveFocus();

    release(await works());
    const headline = await screen.findByRole('heading', { level: 1, name: 'Ana invited you to read Hope' });
    expect(headline).toHaveFocus();
  });
});
