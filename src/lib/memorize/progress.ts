/**
 * What is saved for each memorized verse, and the rules that move it along.
 * Pure functions: each takes a verse and returns the changed one.
 */

export const METHODS = ['blanks', 'rebuild', 'letters', 'write'] as const;
export type Method = (typeof METHODS)[number];

export const METHOD_LABELS: Record<Method, string> = {
  blanks: 'Fill the blanks',
  rebuild: 'Rebuild it',
  letters: 'First letters',
  write: 'Write it out',
};

export const PASS_MARK = 0.8;
const TRIES_BEFORE_MOVING_ON = 2;
const REFRESH_GAPS = [1, 3, 7, 14, 30];
export const MAX_VERSES = 3;

/** An exercise left partway. `done` lists tile ids, or words typed so far. */
export interface Draft {
  seed: number;
  done: number[];
  missed: number[];
  text?: string;
}

export interface VerseRef {
  version: string;
  bookId: number;
  book: string;
  chapter: number;
  verseStart: number;
  verseEnd: number;
}

export interface MemorizeItem extends VerseRef {
  /** Made on the device, so syncing can be added without changing old records. */
  id: string;
  text: string;
  /** How many of the four steps are behind the reader: 0 is new, 4 is memorized. */
  step: number;
  /** Times each practice method was got right. */
  right: Record<Method, number>;
  /** Tries in a row that did not pass, per method. */
  misses: Record<Method, number>;
  drafts: Partial<Record<Method, Draft>>;
  memorizedAt: string | null;
  refreshStage: number;
  /** Local calendar day, YYYY-MM-DD. */
  nextRefresh: string | null;
  createdAt: string;
  updatedAt: string;
}

const zeroes = (): Record<Method, number> => ({ blanks: 0, rebuild: 0, letters: 0, write: 0 });

export function newItem(ref: VerseRef, text: string, now = new Date()): MemorizeItem {
  const at = now.toISOString();
  return {
    version: ref.version,
    bookId: ref.bookId,
    book: ref.book,
    chapter: ref.chapter,
    verseStart: ref.verseStart,
    verseEnd: ref.verseEnd,
    id: makeId(),
    text,
    step: 0,
    right: zeroes(),
    misses: zeroes(),
    drafts: {},
    memorizedAt: null,
    refreshStage: 0,
    nextRefresh: null,
    createdAt: at,
    updatedAt: at,
  };
}

function makeId(): string {
  // randomUUID exists only on secure origins; a dev server on a LAN address is not one.
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

/** The reader's own calendar day, not UTC. */
export function localDay(date = new Date(), addDays = 0): string {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate() + addDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const isMemorized = (item: MemorizeItem) => item.memorizedAt !== null;

export const isDue = (item: MemorizeItem, now = new Date()) =>
  item.nextRefresh !== null && item.nextRefresh <= localDay(now);

export const isUnlocked = (item: MemorizeItem, method: Method) => METHODS.indexOf(method) <= item.step;

/** The step the reader should do now. A memorized verse is refreshed by writing it out. */
export const nextMethod = (item: MemorizeItem): Method => METHODS[Math.min(item.step, METHODS.length - 1)];

export const canMoveOn = (item: MemorizeItem, method: Method) =>
  method !== 'write' && (item.step > METHODS.indexOf(method) || item.misses[method] >= TRIES_BEFORE_MOVING_ON);

export function reference(ref: Pick<VerseRef, 'book' | 'chapter' | 'verseStart' | 'verseEnd'>): string {
  const verses = ref.verseEnd > ref.verseStart ? `${ref.verseStart}-${ref.verseEnd}` : `${ref.verseStart}`;
  return `${ref.book} ${ref.chapter}:${verses}`;
}

export function recordTry(item: MemorizeItem, method: Method, passed: boolean, now = new Date()): MemorizeItem {
  const index = METHODS.indexOf(method);
  const drafts = { ...item.drafts };
  if (passed || method !== 'write') delete drafts[method];
  const next: MemorizeItem = {
    ...item,
    drafts,
    right: { ...item.right, [method]: item.right[method] + (passed ? 1 : 0) },
    misses: { ...item.misses, [method]: passed ? 0 : item.misses[method] + 1 },
    step: passed ? Math.max(item.step, index + 1) : item.step,
    updatedAt: now.toISOString(),
  };
  if (method !== 'write') return next;

  if (!isMemorized(item)) {
    if (!passed) return next;
    return { ...next, memorizedAt: now.toISOString(), refreshStage: 0, nextRefresh: localDay(now, REFRESH_GAPS[0]) };
  }
  // Only the first try on or after the due day decides the next gap; extra
  // practice in between counts as practice and leaves the schedule alone.
  if (!isDue(item, now)) return next;
  const stage = passed ? Math.min(item.refreshStage + 1, REFRESH_GAPS.length - 1) : 0;
  return { ...next, refreshStage: stage, nextRefresh: localDay(now, REFRESH_GAPS[stage]) };
}

/** Opens the next step without a pass, once two tries have not got there. */
export function moveOn(item: MemorizeItem, method: Method, now = new Date()): MemorizeItem {
  if (!canMoveOn(item, method)) return item;
  return { ...item, step: Math.max(item.step, METHODS.indexOf(method) + 1), updatedAt: now.toISOString() };
}

/** Back to step 1. The practice counts are a record of work done, so they stay. */
export function startAgain(item: MemorizeItem, now = new Date()): MemorizeItem {
  return {
    ...item,
    step: 0,
    misses: zeroes(),
    drafts: {},
    memorizedAt: null,
    refreshStage: 0,
    nextRefresh: null,
    updatedAt: now.toISOString(),
  };
}

/** A verse due for a refresh first (longest overdue), then the most recent unfinished one. */
export function upNext(items: MemorizeItem[], now = new Date()): MemorizeItem | null {
  const due = items
    .filter(i => isDue(i, now))
    .sort((a, b) => (a.nextRefresh ?? '').localeCompare(b.nextRefresh ?? ''));
  if (due.length) return due[0];
  const unfinished = items.filter(i => !isMemorized(i)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return unfinished[0] ?? null;
}

export const sameVerses = (a: VerseRef, b: VerseRef) =>
  a.version === b.version &&
  a.bookId === b.bookId &&
  a.chapter === b.chapter &&
  a.verseStart === b.verseStart &&
  a.verseEnd === b.verseEnd;

/** Whether a saved verse or passage already takes in these verses. */
export const covers = (item: VerseRef, ref: VerseRef) =>
  item.version === ref.version &&
  item.bookId === ref.bookId &&
  item.chapter === ref.chapter &&
  item.verseStart <= ref.verseStart &&
  item.verseEnd >= ref.verseEnd;
