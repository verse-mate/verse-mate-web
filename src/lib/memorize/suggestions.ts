import type { MemorizeItem, VerseRef } from './progress';
import { isEnglishVersion } from '@/constants/bible-versions';
import { BIBLE_BOOKS } from '@/services/bibleData';

/**
 * "Choose for me" picks from these 100 popular verses, most popular first.
 * References only; the text comes from the reader's own Bible version.
 *
 * The list was supplied by the team, from Bible Gateway's analysis of verses
 * people searched for one at a time. Acts 18:9-11 is replaced by Psalm 23:1,
 * Psalm 46:10 and Ephesians 6:12, which make more sense on their own.
 *
 * [book id, chapter, verse]
 */
export const TOP_100: [number, number, number][] = [
  [43, 3, 16], [24, 29, 11], [45, 8, 28], [50, 4, 13], [1, 1, 1], [20, 3, 5], [20, 3, 6], [45, 12, 2], [50, 4, 6], [40, 28, 19],
  [49, 2, 8], [48, 5, 22], [45, 12, 1], [43, 10, 10], [19, 23, 1], [19, 46, 10], [49, 6, 12], [48, 2, 20], [62, 1, 9], [45, 3, 23],
  [43, 14, 6], [40, 28, 20], [45, 5, 8], [50, 4, 8], [50, 4, 7], [6, 1, 9], [23, 40, 31], [49, 2, 9], [45, 6, 23], [48, 5, 23],
  [23, 53, 5], [60, 3, 15], [55, 3, 16], [40, 6, 33], [58, 12, 2], [60, 5, 7], [49, 2, 10], [46, 10, 13], [40, 11, 28], [58, 11, 1],
  [47, 5, 17], [58, 13, 5], [47, 12, 9], [45, 10, 9], [23, 41, 10], [1, 1, 26], [40, 11, 29], [43, 16, 33], [44, 1, 8], [55, 1, 7],
  [23, 53, 4], [47, 5, 21], [45, 15, 13], [43, 11, 25], [58, 11, 6], [43, 5, 24], [59, 1, 2], [23, 53, 6], [44, 2, 38], [49, 3, 20],
  [40, 11, 30], [1, 1, 27], [51, 3, 12], [58, 12, 1], [59, 5, 16], [44, 17, 11], [50, 4, 19], [43, 1, 1], [46, 6, 19], [62, 3, 16],
  [19, 133, 1], [43, 14, 27], [58, 4, 12], [43, 15, 13], [33, 6, 8], [45, 10, 17], [43, 1, 12], [59, 1, 12], [59, 1, 3], [45, 8, 38],
  [45, 8, 39], [58, 10, 25], [61, 1, 4], [50, 1, 6], [19, 133, 3], [58, 4, 16], [19, 37, 4], [43, 3, 17], [44, 4, 12], [23, 26, 3],
  [60, 2, 24], [6, 1, 8], [40, 28, 18], [51, 3, 23], [40, 22, 37], [19, 133, 2], [40, 5, 16], [23, 55, 8], [58, 4, 15], [43, 13, 35],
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
