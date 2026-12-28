/**
 * Memorized verses, kept in this browser's localStorage with one list per
 * account, so people sharing a computer do not see each other's. A signed-in
 * account's list is also kept on the server (./sync.ts): changes are saved
 * here first and marked for sending, so practice works offline.
 */
import { METHODS, type MemorizeItem, type VerseRef } from './progress';

const PREFIX = 'versemate-memorize:';
const PENDING_PREFIX = 'versemate-memorize-pending:';
export const GUEST = 'guest';

/**
 * What an account has changed here and not yet sent: verse ids, and removed
 * verses. `refused` are verses the server would not take (a full list): they
 * stay on this device and are sent again only once they change.
 */
export interface Pending {
  changed: string[];
  removed: (VerseRef & { id: string; at: string; createdAt: string })[];
  refused?: string[];
}

const listeners = new Set<() => void>();
const parsed = new Map<string, { raw: string | null; items: MemorizeItem[] }>();
/** Stands in for storage the browser refuses (private mode, quota), for this visit. */
const unsaved = new Map<string, string>();

function readRaw(key: string): string | null {
  const held = unsaved.get(key);
  if (held !== undefined) return held;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeRaw(key: string, raw: string) {
  try {
    localStorage.setItem(key, raw);
    unsaved.delete(key);
  } catch {
    unsaved.set(key, raw);
  }
}

function isItem(value: unknown): value is MemorizeItem {
  const item = value as MemorizeItem | null;
  return (
    !!item &&
    typeof item.id === 'string' &&
    typeof item.text === 'string' &&
    typeof item.step === 'number' &&
    typeof item.updatedAt === 'string' &&
    !!item.right &&
    !!item.misses &&
    !!item.drafts &&
    METHODS.every(m => typeof item.right[m] === 'number' && typeof item.misses[m] === 'number')
  );
}

/** The same array comes back until the list changes, as useSyncExternalStore needs. */
export function readItems(owner: string): MemorizeItem[] {
  const raw = readRaw(PREFIX + owner);
  const cached = parsed.get(owner);
  if (cached && cached.raw === raw) return cached.items;
  let items: MemorizeItem[] = [];
  try {
    const value: unknown = JSON.parse(raw ?? '[]');
    if (Array.isArray(value)) items = value.filter(isItem);
  } catch {
    items = [];
  }
  parsed.set(owner, { raw, items });
  return items;
}

export function readPending(owner: string): Pending {
  try {
    const value = JSON.parse(readRaw(PENDING_PREFIX + owner) ?? 'null') as Partial<Pending> | null;
    const ids = (list: unknown) => (Array.isArray(list) ? list.filter((id): id is string => typeof id === 'string') : []);
    return {
      changed: ids(value?.changed),
      removed: Array.isArray(value?.removed) ? value.removed : [],
      refused: ids(value?.refused),
    };
  } catch {
    return { changed: [], removed: [], refused: [] };
  }
}

export function writePending(owner: string, pending: Pending) {
  writeRaw(PENDING_PREFIX + owner, JSON.stringify(pending));
}

/** The part of a verse the server keeps: a change to the text or a draft alone is not sent. */
export const synced = (item: MemorizeItem) =>
  JSON.stringify([
    item.version,
    item.bookId,
    item.chapter,
    item.verseStart,
    item.verseEnd,
    item.main ?? null,
    item.step,
    item.right,
    item.misses,
    item.memorizedAt,
    item.refreshStage,
    item.nextRefresh,
  ]);

function notifyAll() {
  listeners.forEach(notify => notify());
}

/** Replaces the list as it is, marking nothing for sending (the server's own answer). */
export function writeItems(owner: string, items: MemorizeItem[]): void {
  writeRaw(PREFIX + owner, JSON.stringify(items));
  notifyAll();
}

/** Reads the stored list afresh before changing it, so two tabs do not undo each other. */
export function changeItems(owner: string, change: (items: MemorizeItem[]) => MemorizeItem[]): void {
  const before = readItems(owner);
  const after = change(before);
  writeRaw(PREFIX + owner, JSON.stringify(after));
  if (owner !== GUEST) {
    const was = new Map(before.map(item => [item.id, item]));
    const kept = new Set(after.map(item => item.id));
    const pending = readPending(owner);
    const changed = new Set(pending.changed);
    for (const item of after) {
      const old = was.get(item.id);
      if (!old || synced(old) !== synced(item)) changed.add(item.id);
    }
    const now = new Date().toISOString();
    for (const old of before) {
      if (kept.has(old.id)) continue;
      changed.delete(old.id);
      pending.removed.push({
        id: old.id,
        version: old.version,
        bookId: old.bookId,
        book: old.book,
        chapter: old.chapter,
        verseStart: old.verseStart,
        verseEnd: old.verseEnd,
        createdAt: old.createdAt,
        at: now,
      });
    }
    writePending(owner, { ...pending, changed: [...changed], removed: pending.removed });
  }
  notifyAll();
}

/** Forgets an account's list and unsent changes on this device (its account was deleted). */
export function forgetOwner(owner: string): void {
  for (const key of [PREFIX + owner, PENDING_PREFIX + owner]) {
    unsaved.delete(key);
    try {
      localStorage.removeItem(key);
    } catch {
      // Storage the browser refuses holds nothing to forget.
    }
  }
  parsed.delete(owner);
  notifyAll();
}

export function subscribe(notify: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key.startsWith(PREFIX)) notify();
  };
  listeners.add(notify);
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(notify);
    window.removeEventListener('storage', onStorage);
  };
}
