import type { MemorizeItem, VerseRef } from './progress';
import { isEnglishVersion } from '@/constants/bible-versions';
import { BIBLE_BOOKS } from '@/services/bibleData';

/**
 * "Choose for me" picks from the 100 most-read verses on Bible Gateway in 2026,
 * most read first. References only; the text comes from the reader's own Bible
 * version. Kept exactly as published:
 * https://www.biblegateway.com/learn/bible-verses/top-verses-2026-year-in-review/
 *
 * [book id, chapter, verse]
 */
export const TOP_100: [number, number, number][] = [
  [19, 23, 4], [19, 23, 5], [19, 23, 1], [19, 23, 6], [19, 23, 3], [19, 23, 2], [19, 91, 11], [24, 29, 11], [19, 91, 1], [19, 91, 4],
  [19, 91, 2], [19, 91, 12], [19, 91, 10], [19, 91, 7], [19, 91, 15], [19, 91, 16], [19, 91, 14], [19, 91, 9], [19, 91, 5], [19, 91, 3],
  [19, 91, 8], [19, 91, 13], [19, 91, 6], [43, 3, 16], [23, 41, 10], [45, 8, 28], [45, 12, 2], [50, 4, 6], [40, 6, 33], [50, 4, 7],
  [6, 1, 9], [49, 6, 12], [50, 4, 13], [50, 4, 8], [23, 40, 31], [43, 14, 6], [19, 121, 8], [20, 3, 5], [20, 3, 6], [19, 121, 7],
  [19, 121, 2], [40, 11, 28], [19, 121, 1], [19, 121, 3], [19, 121, 4], [19, 121, 5], [19, 121, 6], [60, 5, 7], [47, 5, 17], [23, 54, 17],
  [43, 16, 33], [55, 1, 7], [19, 1, 3], [40, 28, 19], [47, 12, 9], [40, 28, 20], [19, 46, 10], [23, 53, 5], [19, 34, 18], [51, 3, 23],
  [49, 3, 20], [43, 14, 27], [48, 5, 22], [19, 1, 2], [19, 1, 1], [48, 6, 9], [49, 2, 10], [19, 100, 4], [45, 12, 1], [58, 4, 12],
  [50, 4, 19], [23, 43, 19], [49, 2, 8], [45, 5, 8], [62, 1, 9], [19, 27, 14], [40, 5, 16], [47, 10, 5], [1, 1, 27], [43, 10, 10],
  [48, 5, 23], [23, 9, 6], [19, 4, 8], [19, 27, 4], [19, 1, 6], [50, 1, 6], [46, 13, 4], [60, 2, 9], [19, 1, 4], [46, 13, 7],
  [19, 1, 5], [19, 139, 14], [19, 27, 1], [59, 5, 16], [55, 3, 16], [58, 12, 2], [48, 2, 20], [46, 10, 13], [20, 4, 23], [52, 5, 18],
];

const PSALMS = 19;
const ISAIAH = 23;

/**
 * These references count verses the English way. Some other Bibles number the
 * Psalms and Isaiah 9 differently (Psalm 23 is 22 in the Russian Synodal, and
 * French counts a psalm's title as its first verse), so the same reference
 * would bring up another verse.
 */
const isNumberedAlike = (version: string, bookId: number, chapter: number) =>
  isEnglishVersion(version) || (bookId !== PSALMS && !(bookId === ISAIAH && chapter === 9));

/** One of the top 100 not yet on the list and not just shown, or null when none is left. */
export function chooseForMe(
  version: string,
  items: MemorizeItem[],
  shown: VerseRef[] = [],
  random: () => number = Math.random,
): VerseRef | null {
  const taken = [...items, ...shown];
  const open = TOP_100.filter(
    ([bookId, chapter, verse]) =>
      isNumberedAlike(version, bookId, chapter) &&
      !taken.some(t => t.bookId === bookId && t.chapter === chapter && t.verseStart <= verse && t.verseEnd >= verse),
  );
  if (open.length === 0) return null;
  const [bookId, chapter, verse] = open[Math.floor(random() * open.length)];
  return { version, bookId, book: BIBLE_BOOKS[bookId - 1].name, chapter, verseStart: verse, verseEnd: verse };
}
