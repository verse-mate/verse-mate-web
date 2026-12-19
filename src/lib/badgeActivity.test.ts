import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearTokens, setAccessToken } from '@/api/client';
import { describeFetch, type FetchCall } from '@/test/fetchCall';
import { recordChapterRead, recordWordLookedUp, useBadgeActivity } from './badgeActivity';

const KEY = 'versemate-badge-activity';
let calls: FetchCall[] = [];
let answer: () => Promise<Response>;

const ok = (rejected: { chapters_read: unknown[]; chapters_heard: unknown[]; words_looked_up: string[] } = { chapters_read: [], chapters_heard: [], words_looked_up: [] }) =>
  Promise.resolve(
    new Response(JSON.stringify({ chapters_read: 1, chapters_heard: 0, words_looked_up: 1, rejected }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }),
  );

const sends = () => calls.filter((c) => c.url.endsWith('/user/badge-activity') && c.init?.method === 'POST');
const bodyOf = (call: FetchCall) => JSON.parse(String(call.init?.body));
const stored = () => JSON.parse(localStorage.getItem(KEY) ?? 'null');
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
const tokenFor = (sub: string) => `header.${btoa(JSON.stringify({ sub }))}.signature`;
const pendingOf = (activity: Partial<{ chapters_read: unknown[]; words_looked_up: string[] }>) => ({
  chapters_read: [],
  chapters_heard: [],
  words_looked_up: [],
  ...activity,
});

function signedInAs(userId: string | null) {
  return renderHook(({ id }) => useBadgeActivity(id), { initialProps: { id: userId } });
}

beforeEach(() => {
  localStorage.clear();
  calls = [];
  answer = () => ok();
  setAccessToken(tokenFor('a'));
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const call = await describeFetch(input, init);
      if (input instanceof Request) call.init = { ...call.init, keepalive: input.keepalive };
      calls.push(call);
      return answer();
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  clearTokens();
});

describe('sending badge activity', () => {
  it('sends a record made while signed in and clears it once the server took it', async () => {
    const hook = signedInAs('a');
    recordChapterRead(43, 3);
    await vi.waitFor(() => expect(sends()).toHaveLength(1));
    expect(bodyOf(sends()[0])).toEqual({ chapters_read: [{ book_id: 43, chapter_number: 3 }], words_looked_up: [] });
    await vi.waitFor(() => expect(stored().pending.a.chapters_read).toEqual([]));
    hook.unmount();
  });

  it('sends what an earlier visit kept when the reader opens the page again', async () => {
    localStorage.setItem(
      KEY,
      JSON.stringify({ guest: pendingOf({}), pending: { a: pendingOf({ chapters_read: [{ book_id: 8, chapter_number: 2 }] }) } }),
    );
    const hook = signedInAs('a');
    await vi.waitFor(() => expect(sends()).toHaveLength(1));
    expect(bodyOf(sends()[0])).toEqual({ chapters_read: [{ book_id: 8, chapter_number: 2 }], words_looked_up: [] });
    await vi.waitFor(() => expect(stored().pending.a.chapters_read).toEqual([]));
    hook.unmount();
  });

  it('keeps a record whose send failed and sends it when the browser is back online', async () => {
    answer = () => Promise.reject(new TypeError('Failed to fetch'));
    const hook = signedInAs('a');
    recordWordLookedUp('G0025');
    await vi.waitFor(() => expect(sends()).toHaveLength(1));
    await settle();
    expect(stored().pending.a.words_looked_up).toEqual(['G0025']);

    answer = () => ok();
    window.dispatchEvent(new Event('online'));
    await vi.waitFor(() => expect(sends()).toHaveLength(2));
    expect(bodyOf(sends()[1]).words_looked_up).toEqual(['G0025']);
    await vi.waitFor(() => expect(stored().pending.a.words_looked_up).toEqual([]));
    hook.unmount();
  });

  it('keeps a record the server answered with a 5xx', async () => {
    answer = () => Promise.resolve(new Response('{}', { status: 503 }));
    const hook = signedInAs('a');
    recordChapterRead(1, 1);
    await vi.waitFor(() => expect(sends()).toHaveLength(1));
    await settle();
    expect(stored().pending.a.chapters_read).toEqual([{ book_id: 1, chapter_number: 1 }]);
    hook.unmount();
  });

  it('keeps a record made while a send was on its way, and sends it next', async () => {
    let release: (response: Response) => void = () => {};
    answer = () => new Promise((resolve) => (release = resolve));
    const hook = signedInAs('a');
    recordChapterRead(1, 1);
    await vi.waitFor(() => expect(sends()).toHaveLength(1));
    recordChapterRead(1, 2);
    answer = () => ok();
    release(await ok());
    await vi.waitFor(() => expect(sends()).toHaveLength(2));
    expect(bodyOf(sends()[1]).chapters_read).toEqual([{ book_id: 1, chapter_number: 2 }]);
    await vi.waitFor(() => expect(stored().pending.a.chapters_read).toEqual([]));
    hook.unmount();
  });

  it('sends with keepalive when the page is hidden for good', async () => {
    answer = () => Promise.reject(new TypeError('Failed to fetch'));
    const hook = signedInAs('a');
    recordChapterRead(19, 23);
    await vi.waitFor(() => expect(sends()).toHaveLength(1));
    window.dispatchEvent(new Event('pagehide'));
    await vi.waitFor(() => expect(sends()).toHaveLength(2));
    expect(sends()[1].init?.keepalive).toBe(true);
    expect(bodyOf(sends()[1]).chapters_read).toEqual([{ book_id: 19, chapter_number: 23 }]);
    hook.unmount();
  });
});

describe('answers that settle a batch', () => {
  it.each([401, 404, 429])('keeps a record the server answered with a %i', async (status) => {
    answer = () => Promise.resolve(new Response('{}', { status }));
    const hook = signedInAs('a');
    recordChapterRead(1, 1);
    await vi.waitFor(() => expect(sends()).toHaveLength(1));
    await settle();
    expect(stored().pending.a.chapters_read).toEqual([{ book_id: 1, chapter_number: 1 }]);
    hook.unmount();
  });

  it.each([400, 422])('drops a batch the server refused as invalid with a %i', async (status) => {
    answer = () => Promise.resolve(new Response('{}', { status }));
    const hook = signedInAs('a');
    recordWordLookedUp('G0025');
    await vi.waitFor(() => expect(sends()).toHaveLength(1));
    await vi.waitFor(() => expect(stored().pending.a.words_looked_up).toEqual([]));
    hook.unmount();
  });

  it('drops the items a 200 answer lists as rejected', async () => {
    answer = () => ok({ chapters_read: [], chapters_heard: [], words_looked_up: ['G0025'] });
    const hook = signedInAs('a');
    recordWordLookedUp('G0025');
    await vi.waitFor(() => expect(sends()).toHaveLength(1));
    await vi.waitFor(() => expect(stored().pending.a.words_looked_up).toEqual([]));
    hook.unmount();
  });

  it('stops sending when a taken batch could not be cleared from storage', async () => {
    localStorage.setItem(KEY, JSON.stringify({ guest: pendingOf({}), pending: { a: pendingOf({ words_looked_up: ['G0025'] }) } }));
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    const hook = signedInAs('a');
    await vi.waitFor(() => expect(sends()).toHaveLength(1));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(sends()).toHaveLength(1);
    setItem.mockRestore();
    hook.unmount();
  });

  it('never sends a word the server would refuse, so the rest of the batch still counts', async () => {
    const hook = signedInAs('a');
    answer = () => Promise.reject(new TypeError('offline'));
    recordWordLookedUp(`G${'1'.repeat(70)}`);
    recordWordLookedUp('G26');
    recordChapterRead(43, 3);
    await settle();
    answer = () => ok();
    window.dispatchEvent(new Event('online'));
    await vi.waitFor(() => expect(stored().pending.a.chapters_read).toEqual([]));
    expect(sends().map((call) => bodyOf(call).words_looked_up).flat()).not.toContain(`G${'1'.repeat(70)}`);
    hook.unmount();
  });

  it('sends more words than one request takes in several requests', async () => {
    const words = Array.from({ length: 1500 }, (_, i) => `G${i}`);
    localStorage.setItem(KEY, JSON.stringify({ guest: pendingOf({}), pending: { a: pendingOf({ words_looked_up: words }) } }));
    const hook = signedInAs('a');
    await vi.waitFor(() => expect(sends()).toHaveLength(2));
    expect(sends().map((call) => bodyOf(call).words_looked_up.length)).toEqual([1000, 500]);
    await vi.waitFor(() => expect(stored().pending.a.words_looked_up).toEqual([]));
    hook.unmount();
  });
});

describe('a tab whose account is not the signed-in one', () => {
  it('sends nothing under another account’s token and keeps its records', async () => {
    setAccessToken(tokenFor('b'));
    const hook = signedInAs('a');
    recordChapterRead(1, 1);
    window.dispatchEvent(new Event('pagehide'));
    await settle();
    expect(sends()).toHaveLength(0);
    expect(stored().pending.a.chapters_read).toEqual([{ book_id: 1, chapter_number: 1 }]);
    hook.unmount();
  });
});

describe('signed-out reading', () => {
  it('goes to the first account to sign in, and not to a second one', async () => {
    const hook = signedInAs(null);
    recordChapterRead(43, 3);
    recordWordLookedUp('H0430');
    expect(sends()).toHaveLength(0);

    hook.rerender({ id: 'a' });
    await vi.waitFor(() => expect(sends()).toHaveLength(1));
    expect(bodyOf(sends()[0])).toEqual({
      chapters_read: [{ book_id: 43, chapter_number: 3 }],
      words_looked_up: ['H0430'],
    });
    expect(stored().guest.chapters_read).toEqual([]);

    hook.rerender({ id: null });
    hook.rerender({ id: 'b' });
    window.dispatchEvent(new Event('online'));
    await settle();
    expect(sends()).toHaveLength(1);
    hook.unmount();
  });

  it('never sends one account its predecessor’s pending records', async () => {
    answer = () => Promise.reject(new TypeError('Failed to fetch'));
    const hook = signedInAs('a');
    recordChapterRead(1, 1);
    await vi.waitFor(() => expect(sends()).toHaveLength(1));

    answer = () => ok();
    hook.rerender({ id: null });
    setAccessToken(tokenFor('b'));
    hook.rerender({ id: 'b' });
    recordChapterRead(2, 2);
    await vi.waitFor(() => expect(sends()).toHaveLength(2));
    expect(bodyOf(sends()[1]).chapters_read).toEqual([{ book_id: 2, chapter_number: 2 }]);
    expect(stored().pending.a.chapters_read).toEqual([{ book_id: 1, chapter_number: 1 }]);
    hook.unmount();
  });
});
