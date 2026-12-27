// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { JSDOM } from 'jsdom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import worker from '../../worker.js';
import { EMBEDDED_ID } from '../invitation/embedded';
import { coverOf, type InvitationAnswer, previewOf } from '../invitation/invitation';
import { CODE, hope, invited } from '../invitation/testing/fixtures';
import { context, edgeEnv, fakeAssets, fakeData, installEdgeGlobals } from './testing/fakeEdge';

const PUBLIC = join(__dirname, '../../public');
const REAL_SHELL = readFileSync(join(__dirname, '../../index.html'), 'utf8');
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148';

const shell = () => new Response(REAL_SHELL, { headers: { 'content-type': 'text/html; charset=utf-8' } });

type Asking = { headers?: Record<string, string>; timezone?: string; path?: string; host?: string };

async function visit({ headers = {}, timezone, path = `/join/${CODE}`, host = 'app.versemate.org' }: Asking = {}) {
  const request = Object.assign(new Request(`https://${host}${path}`, { headers }), { cf: { timezone } });
  const running = context();
  const response = await worker.fetch(request, edgeEnv({ ASSETS: fakeAssets({ '/': shell }) }), running);
  await running.settle();
  const html = await response.text();
  const document = new JSDOM(html).window.document;
  const meta = (selector: string) => document.querySelector(`meta[${selector}]`)?.getAttribute('content') ?? null;
  return { response, html, document, meta };
}

const given = (invitation: InvitationAnswer | null = invited(), overrides = {}) =>
  installEdgeGlobals(
    fakeData({ invitations: invitation ? { [CODE]: invitation } : {}, plans: { hope }, ...overrides }),
  );

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: Date.parse('2027-01-07T15:00:00Z') });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('the link in a message', () => {
  it('shows who invites, to what, and the plan’s picture', async () => {
    given();
    const { document, meta, response } = await visit();

    expect(response.status).toBe(200);
    expect(document.title).toBe('Ana invited you to read Hope · VerseMate');
    expect(meta('property="og:title"')).toBe('Ana invited you to read Hope');
    expect(meta('property="og:description"')).toBe(
      'Read day 1 now, no account needed. 7 days, starting January\u00a08.',
    );
    expect(meta('property="og:image"')).toBe('https://app.versemate.org/og/plans/hope.jpg');
    expect(meta('property="og:image:type"')).toBe('image/jpeg');
    expect(meta('property="og:image:alt"')).toBe('Hope, a reading plan on VerseMate');
    expect(meta('name="twitter:image"')).toBe('https://app.versemate.org/og/plans/hope.jpg');
    expect(meta('name="twitter:title"')).toBe('Ana invited you to read Hope');
  });

  it('for a plan with no picture of its own takes the site’s', async () => {
    given(invited({ plan: { slug: 'ruth', title: 'Ruth', duration_days: 4, cover_style: 'soft' } }), {
      plans: { ruth: { ...hope, slug: 'ruth', title: 'Ruth' } },
    });
    const { document, meta } = await visit();

    expect(meta('property="og:image"')).toBe('https://app.versemate.org/og/default.png');
    expect(meta('property="og:image:type"')).toBe('image/png');
    expect(document.querySelector('.inv-cover')).toBeNull();
  });

  it('with a hidden host names nobody', async () => {
    given(invited({ host_first_name: null }));
    expect((await visit()).meta('property="og:title"')).toBe('A VerseMate reader invited you to read Hope');
  });

  it('that no longer works says so, with no name and no plan', async () => {
    given(null);
    const { response, html, meta, document } = await visit();

    expect(response.status).toBe(200);
    expect(document.title).toBe('This invitation is no longer available · VerseMate');
    expect(meta('property="og:description"')).toBe('Find a reading plan on VerseMate.');
    expect(meta('property="og:image"')).toBe('https://app.versemate.org/og/default.png');
    expect(html).not.toMatch(/Ana|Hope/);
    expect(meta('name="apple-itunes-app"')).not.toContain('app-argument');
  });

  it('is not called gone by a server that does not know the way yet, or has no such plan', async () => {
    given(invited(), { invitations: undefined });
    expect((await visit()).html).not.toContain(EMBEDDED_ID);

    given(invited(), { plans: {} });
    const { html, response } = await visit();
    expect(response.status).toBe(200);
    expect(html).not.toContain(EMBEDDED_ID);
  });

  it('is in the language the asking phone wants, English when it does not say', async () => {
    given();
    const spanish = await visit({ headers: { 'accept-language': 'es-MX,es;q=0.9,en;q=0.8' } });

    expect(spanish.document.documentElement.lang).toBe('es');
    expect(spanish.meta('property="og:title"')).toBe('Ana te invitó a leer Hope');
    expect((await visit()).document.documentElement.lang).toBe('en');
  });
});

describe('the page itself', () => {
  it('arrives readable, before any script has run, with the ways of an iPhone', async () => {
    given();
    const { document } = await visit({ headers: { 'user-agent': IPHONE } });
    const root = document.getElementById('root') as HTMLElement;

    expect(root.querySelector('h1')?.textContent).toBe('Ana invited you to read Hope');
    expect(root.textContent).toContain('God did not wait for you to improve before he loved you.');
    expect([...root.querySelectorAll('a')].map((way) => way.getAttribute('href'))).toEqual([
      `https://mobile.versemate.org/join/${CODE}?via=page`,
      '#day-1',
      expect.stringContaining('https://apps.apple.com/'),
      `versemate://join/${CODE}?via=page`,
      '/bible/romans/5',
      `https://mobile.versemate.org/join/${CODE}?via=page`,
    ]);
  });

  it('carries what the script needs, and nobody else’s name', async () => {
    given();
    const { document } = await visit();
    const embedded = JSON.parse(document.getElementById(EMBEDDED_ID)?.textContent ?? '');

    expect(embedded.code).toBe(CODE);
    expect(embedded.invitation).toMatchObject({ host: 'Ana', plan: 'Hope', people: 2, startDate: '2027-01-08' });
    expect(embedded.invitation.dayOne.title).toBe('Hope that does not disappoint');
  });

  it('counts the days where the visitor is', async () => {
    given();
    const today = async (timezone: string) =>
      (await visit({ timezone })).document.querySelector('.inv-card .label')?.textContent;

    expect(await today('America/Los_Angeles')).toBe('That’s tomorrow.');
    expect(await today('Pacific/Auckland')).toBe('That’s today.');
  });

  it('keeps a name from becoming markup', async () => {
    given(invited({ host_first_name: '</script><img src=x>' }));
    const { document } = await visit();

    expect(document.querySelector('img[src="x"]')).toBeNull();
    expect(document.querySelector('h1')?.textContent).toBe('</script><img src=x> invited you to read Hope');
  });

  it('gives the browser’s own bar the colour of the page, in light and in dark', async () => {
    given();
    const { document } = await visit();
    const bars = [...document.querySelectorAll('meta[name="theme-color"]')];
    const colorIn = (scheme: string) =>
      bars.find((bar) => !bar.hasAttribute('media') || bar.getAttribute('media') === `(prefers-color-scheme: ${scheme})`);

    expect(colorIn('light')?.getAttribute('content')).toBe('#ffffff');
    expect(colorIn('dark')?.getAttribute('content')).toBe('#121212');
  });

  it('opens this invitation from Safari’s banner', async () => {
    given();
    const banner = (await visit()).meta('name="apple-itunes-app"');

    expect(banner).toBe(
      `app-id=6756897180, affiliate-data=pt=128394884&ct=reader-banner&mt=8, app-argument=https://app.versemate.org/join/${CODE}?via=page`,
    );
    expect(REAL_SHELL.replace(/&amp;/g, '&')).toContain(banner?.split(', app-argument')[0]);
  });
});

describe('what may keep or list an invitation', () => {
  it('no search engine, also when the server is down', async () => {
    given();
    const { response, meta } = await visit();
    expect(response.headers.get('x-robots-tag')).toBe('noindex');
    expect(meta('name="robots"')).toBe('noindex');

    given(invited(), { down: true });
    const failed = await visit();
    expect(failed.response.status).toBe(200);
    expect(failed.response.headers.get('x-robots-tag')).toBe('noindex');
    expect(failed.document.getElementById('root')?.innerHTML).toBe('');
    expect(failed.html).not.toContain(EMBEDDED_ID);
  });

  it('no site it links to, also when the server is down', async () => {
    given();
    expect((await visit()).response.headers.get('referrer-policy')).toBe('strict-origin');
    given(invited(), { down: true });
    expect((await visit()).response.headers.get('referrer-policy')).toBe('strict-origin');
  });

  it('no cache for longer than a minute', async () => {
    const { data } = given();
    const headline = async () => (await visit()).document.querySelector('h1')?.textContent;
    expect((await visit()).response.headers.get('cache-control')).toBe('private, no-cache');

    data.invitations = {};
    vi.setSystemTime(Date.now() + 59_000);
    expect(await headline()).toBe('Ana invited you to read Hope');
    vi.setSystemTime(Date.now() + 2_000);
    expect(await headline()).toBe('This invitation is no longer available');
  });
});

describe('the pictures', () => {
  const slugsIn = (folder: string) => readdirSync(join(PUBLIC, folder)).map((file) => file.replace(/\.\w+$/, '')).sort();

  it('are there for the same 15 plans on the page and in the preview', () => {
    const covers = slugsIn('plan-covers');
    expect(covers).toHaveLength(15);
    expect(slugsIn('og/plans')).toEqual(covers);
    for (const slug of covers) {
      expect(coverOf(slug)).toBe(`/plan-covers/${slug}.webp`);
      expect(previewOf(slug)).toBe(`/og/plans/${slug}.jpg`);
    }
  });
});
