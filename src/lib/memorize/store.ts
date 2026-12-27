/**
 * Memorized verses, kept in this browser's localStorage with one list per
 * account, so people sharing a computer do not see each other's. There is no
 * backend for this yet.
 */
import { METHODS, type MemorizeItem } from './progress';

const PREFIX = 'versemate-memorize:';
export const GUEST = 'guest';

const listeners = new Set<() => void>();
const parsed = new Map<string, { raw: string | null; items: MemorizeItem[] }>();
/** Stands in for storage the browser refuses (private mode, quota), for this visit. */
const unsaved = new Map<string, string>();

function readRaw(owner: string): string | null {
  const held = unsaved.get(owner);
  if (held !== undefined) return held;
  try {
    return localStorage.getItem(PREFIX + owner);
  } catch {
    return null;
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
  const raw = readRaw(owner);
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

/** Reads the stored list afresh before changing it, so two tabs do not undo each other. */
export function changeItems(owner: string, change: (items: MemorizeItem[]) => MemorizeItem[]): void {
  const raw = JSON.stringify(change(readItems(owner)));
  try {
    localStorage.setItem(PREFIX + owner, raw);
    unsaved.delete(owner);
  } catch {
    unsaved.set(owner, raw);
  }
  listeners.forEach(notify => notify());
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
