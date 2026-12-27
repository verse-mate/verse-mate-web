/**
 * Where a run of verses breaks into paragraphs.
 *
 * The API gives verses with no paragraph marks, so the reader breaks them
 * itself: at most five verses per paragraph, and earlier at a sentence end
 * followed by a transition word ("Then", "Now", "But"...). The mobile app uses
 * the same rule (`lib/text/paragraph-breaks.ts`), so both break in the same
 * places.
 */
const TRANSITIONS = new Set([
  'Then',
  'After',
  'Meanwhile',
  'Now',
  'When',
  'While',
  'But',
  'Yet',
  'However',
  'Nevertheless',
  'Therefore',
  'Thus',
  'So',
  'Accordingly',
  'Moreover',
  'Furthermore',
  'Also',
  'And',
]);

function startsWithTransition(text: string) {
  return TRANSITIONS.has(text.trim().split(/\s+/)[0].replace(/[.,;:!?"']/g, ''));
}

export function groupIntoParagraphs<V extends { text: string }>(verses: V[]): V[][] {
  if (verses.length === 0) return [];
  if (verses.length <= 3) return [verses];

  const groups: V[][] = [];
  let current: V[] = [];
  verses.forEach((verse, i) => {
    current.push(verse);
    const next = verses[i + 1];
    const breaks =
      !next ||
      current.length >= 5 ||
      (current.length >= 2 && verse.text.trim().endsWith('.') && startsWithTransition(next.text));
    if (breaks) {
      groups.push(current);
      current = [];
    }
  });
  return groups;
}
