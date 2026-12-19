import { useEffect } from 'react';
import { apiClient, decodeJwtSub, getAccessToken } from '@/api/client';
import { postUserBadgeActivity } from '@/api/generated/sdk.gen';

const KEY = 'versemate-badge-activity';
const MAX_CHAPTERS = 1189;
const MAX_WORDS = 1000;
const LONGEST_WORD = 64;

type Chapter = { book_id: number; chapter_number: number };
type Activity = { chapters_read: Chapter[]; chapters_heard: Chapter[]; words_looked_up: string[] };
type Store = { guest: Activity; pending: Record<string, Activity> };

const empty = (): Activity => ({ chapters_read: [], chapters_heard: [], words_looked_up: [] });
const chapterKey = (c: Chapter) => `${c.book_id}:${c.chapter_number}`;

let account: string | null = null;
let inFlight = false;
let sendAgain = false;

function read(): Store {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Store> | null;
    return { guest: { ...empty(), ...parsed?.guest }, pending: { ...parsed?.pending } };
  } catch {
    return { guest: empty(), pending: {} };
  }
}

function write(store: Store) {
  try {
    localStorage.setItem(KEY, JSON.stringify(store));
  } catch {
    return;
  }
}

function union(into: Activity, from: Activity): Activity {
  const chapters = new Map(into.chapters_read.map((c) => [chapterKey(c), c]));
  for (const c of from.chapters_read) chapters.set(chapterKey(c), c);
  return {
    chapters_read: [...chapters.values()],
    chapters_heard: [],
    words_looked_up: [...new Set([...into.words_looked_up, ...from.words_looked_up])],
  };
}

function without(from: Activity, sent: Activity): Activity {
  const chapters = new Set(sent.chapters_read.map(chapterKey));
  const words = new Set(sent.words_looked_up);
  return {
    chapters_read: from.chapters_read.filter((c) => !chapters.has(chapterKey(c))),
    chapters_heard: [],
    words_looked_up: from.words_looked_up.filter((w) => !words.has(w)),
  };
}

function record(added: Activity) {
  const store = read();
  if (account) store.pending[account] = union(store.pending[account] ?? empty(), added);
  else store.guest = union(store.guest, added);
  write(store);
  void sendBadgeActivity();
}

export function recordChapterRead(bookId: number, chapter: number) {
  record({ ...empty(), chapters_read: [{ book_id: bookId, chapter_number: chapter }] });
}

export function recordWordLookedUp(strongs: string) {
  if (strongs && strongs.length <= LONGEST_WORD) record({ ...empty(), words_looked_up: [strongs] });
}

function batchFor(userId: string): Activity | null {
  const pending = read().pending[userId];
  if (!pending || (pending.chapters_read.length === 0 && pending.words_looked_up.length === 0)) return null;
  return {
    chapters_read: pending.chapters_read.slice(0, MAX_CHAPTERS),
    chapters_heard: [],
    words_looked_up: pending.words_looked_up.slice(0, MAX_WORDS),
  };
}

const size = (activity: Activity | undefined) =>
  activity ? activity.chapters_read.length + activity.words_looked_up.length : 0;

async function post(userId: string, batch: Activity, keepalive: boolean): Promise<boolean> {
  if (decodeJwtSub(getAccessToken() ?? '') !== userId) return false;
  const { response } = await postUserBadgeActivity({
    client: apiClient,
    body: { chapters_read: batch.chapters_read, words_looked_up: batch.words_looked_up },
    keepalive,
  });
  if (!response.ok && response.status !== 400 && response.status !== 422) return false;
  const store = read();
  if (store.pending[userId]) store.pending[userId] = without(store.pending[userId], batch);
  write(store);
  return true;
}

export async function sendBadgeActivity(): Promise<void> {
  if (inFlight) {
    sendAgain = true;
    return;
  }
  inFlight = true;
  try {
    for (;;) {
      const userId = account;
      const batch = userId ? batchFor(userId) : null;
      if (!userId || !batch) break;
      const before = size(read().pending[userId]);
      if (!(await post(userId, batch, false).catch(() => false))) break;
      if (size(read().pending[userId]) >= before) break;
      sendAgain = false;
    }
  } finally {
    inFlight = false;
  }
  if (sendAgain) {
    sendAgain = false;
    await sendBadgeActivity();
  }
}

function sendOnPageClose() {
  const batch = account ? batchFor(account) : null;
  if (account && batch) post(account, batch, true).catch(() => undefined);
}

function setBadgeAccount(userId: string | null) {
  account = userId;
  if (!userId) return;
  const store = read();
  if (store.guest.chapters_read.length === 0 && store.guest.words_looked_up.length === 0) return;
  store.pending[userId] = union(store.pending[userId] ?? empty(), store.guest);
  store.guest = empty();
  write(store);
}

export function forgetBadgeAccount(userId: string) {
  const store = read();
  delete store.pending[userId];
  write(store);
}

export function useBadgeActivity(userId: string | null) {
  useEffect(() => {
    setBadgeAccount(userId);
    void sendBadgeActivity();
    return () => setBadgeAccount(null);
  }, [userId]);

  useEffect(() => {
    const send = () => void sendBadgeActivity();
    const sendWhenVisible = () => {
      if (document.visibilityState === 'visible') send();
    };
    window.addEventListener('online', send);
    document.addEventListener('visibilitychange', sendWhenVisible);
    window.addEventListener('pagehide', sendOnPageClose);
    return () => {
      window.removeEventListener('online', send);
      document.removeEventListener('visibilitychange', sendWhenVisible);
      window.removeEventListener('pagehide', sendOnPageClose);
    };
  }, []);
}
