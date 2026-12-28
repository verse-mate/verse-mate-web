/**
 * Keeps a signed-in account's Memorize list in step with the server, so the
 * phone app and the web show the same verses and progress.
 *
 * Every change is saved in this browser first (./store.ts) and marked; this
 * sends the marked verses, then takes the server's whole list as the truth,
 * except for verses changed again while the request was out. The verse text
 * stays on the device: a verse added elsewhere arrives without it and its text
 * is fetched in its Bible version. A list made while signed out goes to the
 * first account that signs in here, as badge activity does.
 */
import { useEffect } from 'react';
import { apiClient, decodeJwtSub, getAccessToken } from '@/api/client';
import { getMemorize, postMemorizeSync } from '@/api/generated/sdk.gen';
import type { PostMemorizeSyncData } from '@/api/generated/types.gen';
import { BIBLE_BOOKS } from '@/services/bibleData';
import { fetchPassageText } from '@/services/bibleService';
import { covers, type MemorizeItem, type VerseRef } from './progress';
import { changeItems, GUEST, readItems, readPending, subscribe, synced, writeItems, writePending } from './store';

/** The verses a card began with travel as main_start/main_end (verse-mate #432); a server from
 * before them ignores them. */
export type WireVerse = PostMemorizeSyncData['body']['verses'][number] & {
  main_start?: number | null;
  main_end?: number | null;
};

/** The same verses, in this translation or another English one (they number verses alike). */
const sameVerses = (a: VerseRef, b: VerseRef) => covers(a, b) && covers(b, a);

const PER_REQUEST = 200;
const AFTER_CHANGE_MS = 1500;

let account: string | null = null;
let inFlight = false;
let again = false;
let timer: ReturnType<typeof setTimeout> | null = null;

export function toWire(item: MemorizeItem): WireVerse {
  return {
    id: item.id,
    version_key: item.version,
    book_id: item.bookId,
    chapter_number: item.chapter,
    verse_start: item.verseStart,
    verse_end: item.verseEnd,
    main_start: item.main?.[0] ?? null,
    main_end: item.main?.[1] ?? null,
    step: item.step,
    right: item.right,
    misses: item.misses,
    memorized_at: item.memorizedAt,
    refresh_stage: item.refreshStage,
    next_refresh: item.nextRefresh,
    created_at: item.createdAt,
    updated_at: item.updatedAt,
    deleted_at: null,
  };
}

const samePassage = (verse: WireVerse, item: MemorizeItem) =>
  item.version === verse.version_key &&
  item.bookId === Number(verse.book_id) &&
  item.chapter === Number(verse.chapter_number) &&
  item.verseStart === Number(verse.verse_start) &&
  item.verseEnd === Number(verse.verse_end);

const num = (value: string | number) => Number(value);
const counts = (value: WireVerse['right']): MemorizeItem['right'] => ({
  blanks: num(value.blanks),
  rebuild: num(value.rebuild),
  letters: num(value.letters),
  write: num(value.write),
});

/** The server's verse as the device keeps it: its text and a draft left partway stay when they still fit. */
export function fromWire(verse: WireVerse, local?: MemorizeItem): MemorizeItem {
  const fits = !!local && samePassage(verse, local);
  const bookId = num(verse.book_id);
  const step = num(verse.step);
  const main: [number, number] | undefined =
    verse.main_start != null && verse.main_end != null
      ? [num(verse.main_start), num(verse.main_end)]
      : fits
        ? local.main
        : undefined;
  return {
    version: verse.version_key,
    bookId,
    book: BIBLE_BOOKS[bookId - 1]?.name ?? local?.book ?? '',
    chapter: num(verse.chapter_number),
    verseStart: num(verse.verse_start),
    verseEnd: num(verse.verse_end),
    id: verse.id,
    text: fits ? local.text : '',
    ...(main ? { main } : {}),
    step,
    right: counts(verse.right),
    misses: counts(verse.misses),
    drafts: fits && local.step === step ? local.drafts : {},
    memorizedAt: verse.memorized_at,
    refreshStage: num(verse.refresh_stage),
    nextRefresh: verse.next_refresh,
    createdAt: verse.created_at,
    updatedAt: verse.updated_at,
  };
}

/**
 * The device's list after the server answered: the server's verses, in its
 * order, except those in `keepLocal` (changed here while the request was out,
 * or added since), which keep the device's copy and are sent next time.
 */
export function mergeServerList(
  local: MemorizeItem[],
  server: WireVerse[],
  keepLocal: Set<string>,
  renamed: { from: string; to: string }[],
): MemorizeItem[] {
  const to = new Map(renamed.map(r => [r.from, r.to]));
  const byId = new Map<string, MemorizeItem>();
  for (const item of local) {
    const id = to.get(item.id) ?? item.id;
    if (!byId.has(id) || item.id === id) byId.set(id, { ...item, id });
  }
  const kept = new Set([...keepLocal].map(id => to.get(id) ?? id));
  const removedThere = new Set(server.filter(v => v.deleted_at !== null).map(v => v.id));
  const out: MemorizeItem[] = [];
  const placed = new Set<string>();
  for (const verse of server) {
    if (verse.deleted_at !== null) continue;
    const mine = byId.get(verse.id);
    out.push(mine && kept.has(verse.id) ? mine : fromWire(verse, mine));
    placed.add(verse.id);
  }
  for (const item of byId.values()) {
    if (placed.has(item.id) || !kept.has(item.id) || removedThere.has(item.id)) continue;
    if (out.some(other => sameVerses(other, item))) continue;
    out.unshift(item);
  }
  return out;
}

function tombstones(userId: string): WireVerse[] {
  return readPending(userId).removed.map(r => ({
    id: r.id,
    version_key: r.version,
    book_id: r.bookId,
    chapter_number: r.chapter,
    verse_start: r.verseStart,
    verse_end: r.verseEnd,
    step: 0,
    right: { blanks: 0, rebuild: 0, letters: 0, write: 0 },
    misses: { blanks: 0, rebuild: 0, letters: 0, write: 0 },
    memorized_at: null,
    refresh_stage: 0,
    next_refresh: null,
    created_at: r.createdAt,
    updated_at: r.at,
    deleted_at: r.at,
  }));
}

/** Fetches the text of verses that arrived from another device without it. */
async function fillTexts(userId: string) {
  const missing = readItems(userId).filter(item => !item.text);
  for (const item of missing) {
    const text = await fetchPassageText(
      item.bookId,
      item.book,
      item.chapter,
      item.verseStart,
      item.verseEnd,
      item.version,
    ).catch(() => null);
    if (!text || account !== userId) continue;
    changeItems(userId, list => list.map(i => (i.id === item.id && !i.text ? { ...i, text } : i)));
  }
}

async function exchange(userId: string): Promise<boolean> {
  if (decodeJwtSub(getAccessToken() ?? '') !== userId) return false;
  const pending = readPending(userId);
  const items = readItems(userId);
  const changed = items.filter(item => pending.changed.includes(item.id));
  const outgoing = [...changed.map(toWire), ...tombstones(userId)].slice(0, PER_REQUEST);
  const sent = new Map(changed.map(item => [item.id, synced(item)]));
  const sentRemovals = new Set(outgoing.filter(v => v.deleted_at !== null).map(v => v.id));

  let server: WireVerse[];
  let renamed: { from: string; to: string }[] = [];
  // Verses the server would not take (a full list, a verse it doesn't know)
  // stay on this device; sending them again would only be refused again.
  let refused = new Set<string>();
  if (outgoing.length === 0) {
    const { data } = await getMemorize({ client: apiClient });
    if (!data) return false;
    server = data.verses;
  } else {
    const { data, response } = await postMemorizeSync({
      client: apiClient,
      body: { device_time: new Date().toISOString(), verses: outgoing },
    });
    if (!data) {
      // A request the server refuses as a whole would be refused forever: drop it.
      if (response?.status === 422) writePending(userId, { ...readPending(userId), changed: [], removed: [] });
      return false;
    }
    server = data.verses;
    renamed = data.renamed;
    refused = new Set(data.rejected.map(r => r.id));
  }
  const onServer = new Set(server.filter(v => v.deleted_at === null).map(v => v.id));
  if (account !== userId) return false;

  const nowPending = readPending(userId);
  const nowItems = readItems(userId);
  const keepLocal = new Set(
    nowPending.changed.filter(id => {
      const item = nowItems.find(i => i.id === id);
      return !!item && (!sent.has(id) || sent.get(id) !== synced(item));
    }),
  );
  const stillRefused = [...new Set([...(nowPending.refused ?? []), ...refused])].filter(
    id => !onServer.has(id) && !keepLocal.has(id) && nowItems.some(i => i.id === id),
  );
  writeItems(userId, mergeServerList(nowItems, server, new Set([...keepLocal, ...stillRefused]), renamed));
  const to = new Map(renamed.map(r => [r.from, r.to]));
  writePending(userId, {
    changed: [...keepLocal].map(id => to.get(id) ?? id),
    removed: nowPending.removed.filter(r => !sentRemovals.has(r.id)),
    refused: stillRefused,
  });
  return outgoing.length === PER_REQUEST || keepLocal.size > 0;
}

/** Sends this account's changes and takes the server's list. Safe to call any time. */
export async function syncMemorize(): Promise<void> {
  if (inFlight) {
    again = true;
    return;
  }
  const userId = account;
  if (!userId) return;
  inFlight = true;
  let more = false;
  try {
    more = await exchange(userId);
  } catch {
    // Offline or the server is away: the changes stay marked for the next try.
  } finally {
    inFlight = false;
  }
  if (account === userId) void fillTexts(userId);
  if (again || more) {
    again = false;
    if (more) scheduleSync();
    else await syncMemorize();
  }
}

function scheduleSync() {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    void syncMemorize();
  }, AFTER_CHANGE_MS);
}

/** A list made signed out joins the first account that signs in here. */
function adoptGuestList(userId: string) {
  const guest = readItems(GUEST);
  if (guest.length === 0) return;
  changeItems(userId, list => [...guest.filter(g => !list.some(item => sameVerses(item, g))), ...list]);
  writeItems(GUEST, []);
}

export function setMemorizeAccount(userId: string | null) {
  account = userId;
  if (userId) adoptGuestList(userId);
}

export function useMemorizeSync(userId: string | null) {
  useEffect(() => {
    setMemorizeAccount(userId);
    void syncMemorize();
    return () => setMemorizeAccount(null);
  }, [userId]);

  useEffect(() => {
    const sync = () => void syncMemorize();
    const syncWhenVisible = () => {
      if (document.visibilityState === 'visible') sync();
    };
    const unsubscribe = subscribe(() => {
      if (account && readPending(account).changed.length + readPending(account).removed.length > 0) scheduleSync();
    });
    window.addEventListener('online', sync);
    document.addEventListener('visibilitychange', syncWhenVisible);
    return () => {
      unsubscribe();
      window.removeEventListener('online', sync);
      document.removeEventListener('visibilitychange', syncWhenVisible);
    };
  }, []);
}
