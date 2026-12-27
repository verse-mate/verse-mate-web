import type { MemorizeItem, VerseRef } from './progress';
import { isEnglishVersion } from '@/constants/bible-versions';
import { BIBLE_BOOKS } from '@/services/bibleData';

/**
 * "Choose for me" picks from these well-known verses. References only; the text
 * comes from the reader's own Bible version. A starting list for the team to
 * review: each should make sense out of context.
 *
 * [book id, chapter, first verse, last verse if more than one]
 */
export const WELL_KNOWN: [number, number, number, number?][] = [
  [1, 1, 1], [1, 1, 27], [2, 14, 14], [4, 6, 24, 26], [5, 6, 4, 5], [5, 31, 6], [6, 1, 8], [6, 1, 9],
  [9, 16, 7], [13, 16, 34], [14, 7, 14], [16, 8, 10], [18, 19, 25],
  [19, 1, 1, 2], [19, 4, 8], [19, 16, 11], [19, 18, 2], [19, 19, 1], [19, 19, 14], [19, 23, 1], [19, 23, 4],
  [19, 27, 1], [19, 34, 8], [19, 37, 4], [19, 46, 1], [19, 46, 10], [19, 51, 10], [19, 56, 3], [19, 90, 12],
  [19, 91, 1, 2], [19, 100, 4, 5], [19, 103, 12], [19, 118, 24], [19, 119, 11], [19, 119, 105],
  [19, 121, 1, 2], [19, 133, 1], [19, 139, 14], [19, 139, 23, 24], [19, 145, 18], [19, 150, 6],
  [20, 3, 5, 6], [20, 4, 23], [20, 15, 1], [20, 16, 3], [20, 17, 17], [20, 18, 10], [20, 27, 17],
  [21, 3, 1], [23, 9, 6], [23, 26, 3], [23, 40, 8], [23, 40, 31], [23, 41, 10], [23, 53, 5], [23, 53, 6],
  [23, 55, 8, 9], [24, 29, 11], [25, 3, 22, 23], [33, 6, 8], [36, 3, 17],
  [40, 4, 4], [40, 5, 14], [40, 5, 16], [40, 6, 33], [40, 7, 7], [40, 11, 28], [40, 22, 37], [40, 28, 19, 20],
  [41, 10, 45], [42, 6, 31], [42, 9, 23],
  [43, 1, 1], [43, 1, 14], [43, 3, 16], [43, 3, 17], [43, 8, 12], [43, 10, 10], [43, 11, 25], [43, 13, 34, 35],
  [43, 14, 6], [43, 14, 27], [43, 15, 5], [43, 16, 33],
  [44, 1, 8], [44, 4, 12], [45, 3, 23], [45, 5, 8], [45, 6, 23], [45, 8, 1], [45, 8, 28], [45, 8, 38, 39],
  [45, 10, 9], [45, 12, 1], [45, 12, 2], [46, 10, 13], [46, 13, 13], [47, 5, 17], [47, 5, 21],
  [47, 12, 9], [48, 2, 20], [48, 5, 22, 23], [49, 2, 8, 9], [49, 4, 32], [49, 6, 11], [50, 4, 6, 7], [50, 4, 13],
  [51, 3, 23, 24], [52, 5, 16, 18], [55, 1, 7], [55, 3, 16, 17], [58, 4, 12], [58, 11, 1], [58, 13, 8],
  [59, 1, 5], [59, 1, 22], [60, 5, 7], [62, 1, 9], [62, 4, 19], [66, 3, 20],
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

/** A well-known verse not yet on the list and not just shown, or null when none is left. */
export function chooseForMe(
  version: string,
  items: MemorizeItem[],
  shown: VerseRef[] = [],
  random: () => number = Math.random,
): VerseRef | null {
  const taken = [...items, ...shown];
  const open = WELL_KNOWN.filter(
    ([bookId, chapter, start]) =>
      isNumberedAlike(version, bookId, chapter) &&
      !taken.some(t => t.bookId === bookId && t.chapter === chapter && t.verseStart <= start && t.verseEnd >= start),
  );
  if (open.length === 0) return null;
  const [bookId, chapter, verseStart, verseEnd = verseStart] = open[Math.floor(random() * open.length)];
  return { version, bookId, book: BIBLE_BOOKS[bookId - 1].name, chapter, verseStart, verseEnd };
}
