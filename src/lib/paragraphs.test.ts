import { describe, expect, it } from 'vitest';
import { groupIntoParagraphs } from './paragraphs';

const v = (number: number, text: string) => ({ number, text });
const numbers = (verses: { number: number; text: string }[]) =>
  groupIntoParagraphs(verses).map((g) => g.map((x) => x.number));

describe('groupIntoParagraphs', () => {
  it('never breaks three verses or fewer', () => {
    expect(numbers([v(1, 'a.'), v(2, 'Then b.'), v(3, 'Now c.')])).toEqual([[1, 2, 3]]);
    expect(numbers([])).toEqual([]);
  });

  it('caps a paragraph at five verses and keeps every verse', () => {
    expect(numbers([1, 2, 3, 4, 5, 6, 7].map((n) => v(n, `word ${n},`)))).toEqual([
      [1, 2, 3, 4, 5],
      [6, 7],
    ]);
  });

  it('breaks early at a sentence end followed by a transition word', () => {
    expect(numbers([v(1, 'a,'), v(2, 'b.'), v(3, 'Then c,'), v(4, 'd,'), v(5, 'e,')])).toEqual([
      [1, 2],
      [3, 4, 5],
    ]);
  });

  it('does not leave a single verse as its own paragraph at the start', () => {
    expect(numbers([v(1, 'a.'), v(2, 'Then b,'), v(3, 'c,'), v(4, 'd,')])).toEqual([[1, 2, 3, 4]]);
  });
});
