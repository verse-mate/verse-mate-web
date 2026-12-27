import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { decodeJwtSub, getAccessToken } from '@/api/client';
import { useApp } from '@/contexts/AppContext';
import { analytics } from '@/lib/analytics';
import {
  isDue,
  isMemorized,
  METHODS,
  moveOn,
  newItem,
  recordTry,
  sameVerses,
  startAgain,
  type Draft,
  type MemorizeItem,
  type Method,
  type VerseRef,
} from '@/lib/memorize/progress';
import { changeItems, GUEST, readItems, subscribe } from '@/lib/memorize/store';

export type AddedFrom = 'reader' | 'verse_of_the_day' | 'choose_for_me';

export function useMemorize() {
  const { state } = useApp();
  // The account's id arrives with /user/me; until then the token already names it.
  const owner = state.isSignedIn ? state.userId ?? decodeJwtSub(getAccessToken() ?? '') ?? GUEST : GUEST;
  const items = useSyncExternalStore(
    subscribe,
    useCallback(() => readItems(owner), [owner]),
  );

  const actions = useMemo(() => {
    const change = (id: string, fn: (item: MemorizeItem) => MemorizeItem) =>
      changeItems(owner, list => list.map(item => (item.id === id ? fn(item) : item)));

    return {
      /** Adds a verse, or returns the one already on the list. */
      add(ref: VerseRef, text: string, from: AddedFrom): MemorizeItem {
        const existing = readItems(owner).find(item => sameVerses(item, ref));
        if (existing) return existing;
        const item = newItem(ref, text);
        changeItems(owner, list => [item, ...list]);
        analytics.track('memorize_verse_added', { from, version: ref.version });
        return item;
      },
      /** Grows a verse nobody has practiced yet into a passage. */
      extend(id: string, verseEnd: number, text: string) {
        change(id, item => ({ ...item, verseEnd, text, drafts: {}, updatedAt: new Date().toISOString() }));
      },
      remove(id: string) {
        changeItems(owner, list => list.filter(item => item.id !== id));
      },
      startAgain(id: string) {
        change(id, item => startAgain(item));
      },
      saveDraft(id: string, method: Method, draft: Draft | undefined) {
        change(id, item => ({
          ...item,
          drafts: { ...item.drafts, [method]: draft },
          updatedAt: new Date().toISOString(),
        }));
      },
      moveOn(id: string, method: Method) {
        change(id, item => moveOn(item, method));
      },
      stepStarted(method: Method) {
        analytics.track('memorize_step_started', { step: METHODS.indexOf(method) + 1, method });
      },
      record(id: string, method: Method, passed: boolean, score: number) {
        const before = readItems(owner).find(item => item.id === id);
        if (!before) return;
        change(id, item => recordTry(item, method, passed));
        analytics.track('memorize_step_finished', {
          step: METHODS.indexOf(method) + 1,
          method,
          passed,
          score: Math.round(score * 100),
        });
        if (method !== 'write') return;
        if (!isMemorized(before) && passed) analytics.track('memorize_verse_memorized');
        if (isMemorized(before) && isDue(before))
          analytics.track('memorize_refresh_finished', { recalled: passed, stage: before.refreshStage });
      },
    };
  }, [owner]);

  return { items, ...actions };
}
