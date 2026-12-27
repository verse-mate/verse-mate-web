/**
 * The Memorize word engine: splits a verse into words, picks which to hide,
 * and checks what the reader typed. Pure functions, no React.
 */

export interface Word {
  /** Punctuation that opens the word, e.g. an opening quote. */
  lead: string;
  text: string;
  /** Punctuation that closes the word, e.g. a comma or a dash. */
  tail: string;
  /** False when the next word follows with no space ("word—and"). */
  space: boolean;
}

// Letters, digits and combining marks (Hindi vowel signs are marks), joined by
// apostrophes ("God's", "l'amour") and by separators inside numbers ("1,000").
// Hyphens and dashes split words, so "well-beloved" and "well beloved" match.
const LETTER = '[\\p{L}\\p{N}\\p{M}\\u200c\\u200d]';
const WORD = new RegExp(`${LETTER}+(?:(?:['’ʼ]|(?<=\\p{N})[.,](?=\\p{N}))${LETTER}+)*`, 'gu');

/**
 * The German and Italian texts carry the Hebrew verse number inside the verse,
 * as "(051-12)" or "(H9-5)". It is not part of what a reader learns.
 */
export const withoutVerseMarkers = (verse: string) => verse.replace(/\(H?\d{1,3}-\d{1,3}\)\s*/g, '').trim();

export function splitWords(verse: string): Word[] {
  const text = verse.replace(/\s+/g, ' ').trim();
  const matches = [...text.matchAll(WORD)];
  return matches.map((match, i) => {
    const start = match.index ?? 0;
    const end = start + match[0].length;
    const before = i === 0 ? text.slice(0, start) : text.slice(endOf(matches[i - 1]), start);
    const after = text.slice(end, matches[i + 1]?.index ?? text.length);
    const isLast = i === matches.length - 1;
    const lastSpace = after.lastIndexOf(' ');
    return {
      lead: i === 0 ? before : before.includes(' ') ? before.slice(before.lastIndexOf(' ') + 1) : '',
      text: match[0],
      tail: isLast || lastSpace < 0 ? after : after.slice(0, lastSpace).trimEnd(),
      space: !isLast && lastSpace >= 0,
    };
  });
}

const endOf = (match: RegExpMatchArray) => (match.index ?? 0) + match[0].length;

/**
 * Folds away capitals, punctuation and accents. Only the Latin/Cyrillic/Greek
 * accent block is dropped: Hindi vowel signs are combining marks too, but they
 * change the word.
 */
export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f\u200c\u200d]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}]/gu, '');
}

/** True when `a` and `b` are at most one wrong, missing or extra letter apart. */
function withinOneLetter(a: string[], b: string[]): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }
  return endA - start <= 1 && endB - start <= 1;
}

const isExact = (typed: string, expected: string) => normalize(typed) === normalize(expected);
export { isExact as isExactWord };

/** Fair checking: words of four letters or more forgive one slip. */
export function isRightWord(typed: string, expected: string): boolean {
  const a = [...normalize(typed)];
  const b = [...normalize(expected)];
  if (a.join('') === b.join('')) return true;
  return b.length >= 4 && withinOneLetter(a, b);
}

/** Whether what has been typed so far already begins with the wrong letter. */
export function startsWrong(typed: string, expected: string): boolean {
  const first = [...normalize(typed)][0];
  return first !== undefined && first !== [...normalize(expected)][0];
}

/** Letters as a reader sees them, so a Hindi consonant keeps its vowel sign. */
export function letters(word: string): string[] {
  // A letter with the marks that follow it; a virama joins it to the next letter.
  return word.match(/[^\p{M}](?:\p{M}|(?<=\u094d)[\u200c\u200d]?\p{L})*/gu) ?? [...word];
}

/** "hid" → "h__": the first letter, then one mark for each letter after it. */
export function firstLetterHint(word: string): string {
  const [first = '', ...rest] = letters(word);
  return first + rest.map(l => (/['’ʼ.,]/.test(l) ? l : '_')).join('');
}

/** Small seeded generator (mulberry32), so a saved exercise reopens the same. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(items: T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Picks about a quarter of the words to hide, spread over the whole verse: the
 * verse is cut into equal stretches and one word is taken from each, preferring
 * words that carry meaning over "a", "of", "in".
 */
export function chooseBlanks(words: Word[], random: () => number): number[] {
  const count = Math.min(words.length, Math.max(2, Math.round(words.length / 4)));
  const blanks: number[] = [];
  for (let i = 0; i < count; i++) {
    const from = Math.floor((i * words.length) / count);
    const to = Math.floor(((i + 1) * words.length) / count);
    const stretch = Array.from({ length: to - from }, (_, k) => from + k);
    const longer = stretch.filter(k => letters(words[k].text).length >= 4);
    const pool = longer.length ? longer : stretch;
    blanks.push(pool[Math.floor(random() * pool.length)]);
  }
  return blanks;
}

const MAX_TILES = 20;

/** Cuts a list into even parts of at most 20, so long passages are rebuilt in parts. */
export function intoParts(indexes: number[]): number[][] {
  const count = Math.ceil(indexes.length / MAX_TILES);
  return Array.from({ length: count }, (_, i) =>
    indexes.slice(Math.floor((i * indexes.length) / count), Math.floor(((i + 1) * indexes.length) / count)),
  );
}

export interface WrittenCheck {
  right: boolean;
  /** Indexes of the verse's words that were missing or wrong. */
  missed: number[];
  /** Words the reader wrote that the verse does not have. */
  extra: string[];
}

/**
 * Compares a written verse with the real one word by word, in order. The words
 * are aligned (longest common subsequence), so one skipped word does not make
 * the rest wrong.
 */
export function checkWritten(typed: string, words: Word[]): WrittenCheck {
  const written = splitWords(typed).map(w => w.text);
  const n = words.length;
  const m = written.length;
  const same = (i: number, j: number) => isRightWord(written[j], words[i].text);
  const best = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      best[i][j] = Math.max(best[i + 1][j], best[i][j + 1], same(i, j) ? best[i + 1][j + 1] + 1 : 0);
    }
  }
  const missed: number[] = [];
  const extra: string[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (same(i, j) && best[i][j] === best[i + 1][j + 1] + 1) {
      i++;
      j++;
    } else if (best[i + 1][j] >= best[i][j + 1]) missed.push(i++);
    else extra.push(written[j++]);
  }
  while (i < n) missed.push(i++);
  while (j < m) extra.push(written[j++]);
  return { right: missed.length === 0 && extra.length === 0, missed, extra };
}

/** True when the verse stops mid-sentence, e.g. on a comma or no mark at all. */
export function endsMidSentence(verse: string): boolean {
  return !/[.!?।॥…]["'”’»)\]\s]*$/.test(verse.trim());
}
