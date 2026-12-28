import { beforeEach, describe, expect, it, vi } from 'vitest';
import { newItem, recordTry, type MemorizeItem, type VerseRef } from './progress';
import { changeItems, GUEST, readItems, readPending, writeItems } from './store';

const sdk = vi.hoisted(() => ({
  getMemorize: vi.fn(),
  postMemorizeSync: vi.fn(),
}));
vi.mock('@/api/generated/sdk.gen', () => sdk);
vi.mock('@/api/client', () => ({
  apiClient: {},
  getAccessToken: () => 'token',
  decodeJwtSub: () => 'user-1',
}));
vi.mock('@/services/bibleService', () => ({
  fetchPassageText: vi.fn(async () => 'For God so loved the world'),
}));

const { fromWire, mergeServerList, setMemorizeAccount, syncMemorize, toWire } = await import('./sync');

const USER = 'user-1';
const john316: VerseRef = { version: 'NASB1995', bookId: 43, book: 'John', chapter: 3, verseStart: 16, verseEnd: 16 };
const psalm231: VerseRef = { version: 'NASB1995', bookId: 19, book: 'Psalms', chapter: 23, verseStart: 1, verseEnd: 1 };

const item = (ref: VerseRef, text = 'text') => newItem(ref, text, new Date('2026-12-27T10:00:00Z'));

beforeEach(() => {
  localStorage.clear();
  sdk.getMemorize.mockReset();
  sdk.postMemorizeSync.mockReset();
  setMemorizeAccount(null);
});

describe('wire format', () => {
  it('goes to the server and back unchanged, keeping the text and a draft that still fits', () => {
    const local: MemorizeItem = { ...item(john316, 'For God so loved'), drafts: { blanks: { seed: 3, done: [1], missed: [] } } };
    expect(fromWire(toWire(local), local)).toEqual(local);
  });

  it('carries the verses a card began with, and keeps them when a server from before sends none', () => {
    const grown: MemorizeItem = { ...item({ ...john316, verseStart: 15 }), main: [16, 16] };
    expect(toWire(grown)).toMatchObject({ verse_start: 15, verse_end: 16, main_start: 16, main_end: 16 });
    expect(fromWire(toWire(grown)).main).toEqual([16, 16]);
    const { main_start: _s, main_end: _e, ...older } = toWire(grown);
    expect(fromWire(older, grown).main).toEqual([16, 16]);
  });

  it('counts a verse saved in another English Bible as the same verse', () => {
    const kjv = { ...item({ ...john316, version: 'KJV' }), id: 'kjv-here' };
    const nasb = toWire({ ...item(john316), id: 'nasb-there' });
    const merged = mergeServerList([kjv], [nasb], new Set(['kjv-here']), []);
    expect(merged.map(i => i.id)).toEqual(['nasb-there']);
  });

  it('drops the text and drafts when the server has another passage under the id', () => {
    const local = { ...item(john316), drafts: { blanks: { seed: 1, done: [], missed: [] } } };
    const grown = { ...toWire(local), verse_end: 17 };
    expect(fromWire(grown, local)).toMatchObject({ verseEnd: 17, text: '', drafts: {} });
  });
});

describe('merging the server list into the device', () => {
  it('takes the server copy, except for verses changed here while the request was out', () => {
    const a = item(john316);
    const b = item(psalm231);
    const serverA = { ...toWire(a), step: 3 };
    const serverB = { ...toWire(b), step: 2 };
    const localB = { ...b, step: 1 };
    const merged = mergeServerList([a, localB], [serverA, serverB], new Set([b.id]), []);
    expect(merged.find(i => i.id === a.id)?.step).toBe(3);
    expect(merged.find(i => i.id === b.id)?.step).toBe(1);
  });

  it('drops a verse removed on another device, and keeps one added here since', () => {
    const removed = item(john316);
    const added = item(psalm231);
    const merged = mergeServerList(
      [removed, added],
      [{ ...toWire(removed), deleted_at: '2026-12-27T11:00:00.000Z' }],
      new Set([added.id]),
      [],
    );
    expect(merged.map(i => i.id)).toEqual([added.id]);
  });

  it('moves a verse to the id the server merged it into', () => {
    const mine = item(john316, 'mine');
    const theirs = { ...toWire(item(john316)), id: 'server-id' };
    const merged = mergeServerList([mine], [theirs], new Set(), [{ from: mine.id, to: 'server-id' }]);
    expect(merged).toHaveLength(1);
    expect(merged[0]).toMatchObject({ id: 'server-id', text: 'mine' });
  });
});

describe('marking changes for sending', () => {
  it('marks a verse whose progress changed, and not one whose text or draft alone changed', () => {
    const a = item(john316);
    changeItems(USER, () => [a]);
    expect(readPending(USER).changed).toEqual([a.id]);
    writeItems(USER, [a]);
    localStorage.removeItem(`versemate-memorize-pending:${USER}`);
    changeItems(USER, list => list.map(i => ({ ...i, text: 'other', drafts: { blanks: { seed: 2, done: [], missed: [] } } })));
    expect(readPending(USER).changed).toEqual([]);
    changeItems(USER, list => list.map(i => recordTry(i, 'blanks', true)));
    expect(readPending(USER).changed).toEqual([a.id]);
  });

  it('records a removed verse with its passage, and marks nothing for a signed-out list', () => {
    const a = item(john316);
    changeItems(USER, () => [a]);
    changeItems(USER, () => []);
    expect(readPending(USER)).toMatchObject({ changed: [], removed: [{ id: a.id, bookId: 43, verseStart: 16 }] });
    changeItems(GUEST, () => [item(psalm231)]);
    expect(readPending(GUEST).changed).toEqual([]);
  });
});

describe('syncing', () => {
  it('sends what changed with the device clock, and takes the server answer', async () => {
    const a = item(john316, 'For God so loved the world');
    setMemorizeAccount(USER);
    changeItems(USER, () => [a]);
    sdk.postMemorizeSync.mockResolvedValue({ data: { verses: [{ ...toWire(a), step: 1 }], renamed: [], rejected: [] } });
    await syncMemorize();
    const body = sdk.postMemorizeSync.mock.calls[0][0].body;
    expect(typeof body.device_time).toBe('string');
    expect(body.verses.map((v: { id: string }) => v.id)).toEqual([a.id]);
    expect(readItems(USER)[0]).toMatchObject({ id: a.id, step: 1, text: 'For God so loved the world' });
    expect(readPending(USER).changed).toEqual([]);
  });

  it('only asks for the list when nothing changed, and fetches the text of a verse added elsewhere', async () => {
    setMemorizeAccount(USER);
    const fromPhone = { ...toWire(item(john316)), id: 'phone-1' };
    sdk.getMemorize.mockResolvedValue({ data: { verses: [fromPhone] } });
    await syncMemorize();
    expect(sdk.postMemorizeSync).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(readItems(USER)[0]?.text).toBe('For God so loved the world'));
  });

  it('keeps changes marked when the server can not be reached', async () => {
    const a = item(john316);
    setMemorizeAccount(USER);
    changeItems(USER, () => [a]);
    sdk.postMemorizeSync.mockRejectedValue(new TypeError('Failed to fetch'));
    await syncMemorize();
    expect(readPending(USER).changed).toEqual([a.id]);
    expect(readItems(USER)).toHaveLength(1);
  });

  it('keeps a verse the server refused on the device and stops sending it', async () => {
    const a = item(john316);
    setMemorizeAccount(USER);
    changeItems(USER, () => [a]);
    sdk.postMemorizeSync.mockResolvedValue({
      data: { verses: [], renamed: [], rejected: [{ id: a.id, reason: 'the list is full (1000 verses)' }] },
    });
    await syncMemorize();
    expect(readItems(USER).map(i => i.id)).toEqual([a.id]);
    expect(readPending(USER)).toMatchObject({ changed: [], refused: [a.id] });
    sdk.getMemorize.mockResolvedValue({ data: { verses: [] } });
    await syncMemorize();
    expect(readItems(USER).map(i => i.id)).toEqual([a.id]);
  });

  it('gives a list made signed out to the first account that signs in here', async () => {
    const guestVerse = item(psalm231);
    changeItems(GUEST, () => [guestVerse]);
    setMemorizeAccount(USER);
    expect(readItems(GUEST)).toEqual([]);
    expect(readItems(USER).map(i => i.id)).toEqual([guestVerse.id]);
    expect(readPending(USER).changed).toEqual([guestVerse.id]);
  });
});
