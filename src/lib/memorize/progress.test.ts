import { beforeEach, describe, expect, it } from 'vitest';
import { canMoveOn, covers, isDue, isUnlocked, localDay, mainVerses, moveOn, newItem, nextMethod, recordTry, reference, resize, upNext, type MemorizeItem } from './progress';
import { changeItems, readItems } from './store';
import { popularVerses, TOP_100 } from './suggestions';
import { BIBLE_BOOKS } from '@/services/bibleData';

const ref = { version: 'KJV', bookId: 19, book: 'Psalms', chapter: 119, verseStart: 11, verseEnd: 11 };
const day = (n: number) => new Date(2026, 11, n, 23, 30);
const verse = () => newItem(ref, 'Thy word have I hid in mine heart', day(1));
const memorized = () => recordTry({ ...verse(), step: 3 }, 'write', true, day(1));

describe('the four steps', () => {
  it('open in order and count each time a method is got right', () => {
    let item = verse();
    expect(nextMethod(item)).toBe('blanks');
    expect(isUnlocked(item, 'rebuild')).toBe(false);
    item = recordTry(item, 'blanks', true);
    item = recordTry(item, 'blanks', true);
    expect(item.right).toEqual({ blanks: 2, rebuild: 0, letters: 0, write: 0 });
    expect(nextMethod(item)).toBe('rebuild');
    expect(isUnlocked(item, 'letters')).toBe(false);
  });

  it('allow moving on after two tries, without counting them as right', () => {
    let item = recordTry(verse(), 'blanks', false);
    expect(canMoveOn(item, 'blanks')).toBe(false);
    expect(moveOn(item, 'blanks').step).toBe(0);
    item = recordTry(item, 'blanks', false);
    item = moveOn(item, 'blanks');
    expect(item.step).toBe(1);
    expect(item.right.blanks).toBe(0);
  });

  it('never let the last step be skipped, and keep what was written', () => {
    let item: MemorizeItem = { ...verse(), step: 3, drafts: { write: { seed: 0, done: [], missed: [], text: 'Thy' } } };
    for (let i = 0; i < 3; i++) item = recordTry(item, 'write', false);
    expect(canMoveOn(item, 'write')).toBe(false);
    expect(item.drafts.write?.text).toBe('Thy');
  });
});

describe('refresh', () => {
  it('comes back after 1, 3, 7, 14, 30 days, then every 30', () => {
    let item = memorized();
    const gaps: number[] = [];
    let now = day(1);
    for (let i = 0; i < 7; i++) {
      const due = new Date(`${item.nextRefresh}T08:00:00`);
      gaps.push(Math.round((new Date(localDay(due)).getTime() - new Date(localDay(now)).getTime()) / 86_400_000));
      now = due;
      item = recordTry(item, 'write', true, now);
    }
    expect(gaps).toEqual([1, 3, 7, 14, 30, 30, 30]);
  });

  it('a miss on the first try goes back to one day, and a pass after it does not undo that', () => {
    let item: MemorizeItem = { ...memorized(), refreshStage: 3, nextRefresh: '2026-12-10' };
    item = recordTry(item, 'write', false, day(10));
    item = recordTry(item, 'write', true, day(10));
    expect(item).toMatchObject({ refreshStage: 0, nextRefresh: '2026-12-11' });
    expect(item.memorizedAt).not.toBeNull();
  });

  it('extra practice before the due day leaves the schedule alone', () => {
    const item = recordTry(memorized(), 'write', true, day(1));
    expect(item).toMatchObject({ refreshStage: 0, nextRefresh: '2026-12-02' });
    expect(item.right.write).toBe(2);
  });

  it('uses the local day', () => {
    expect(isDue(memorized(), day(1))).toBe(false);
    expect(isDue(memorized(), new Date(2026, 11, 2, 0, 5))).toBe(true);
    expect(localDay(new Date(2026, 11, 31, 23, 59), 1)).toBe('2027-01-01');
  });
});

it('up next prefers a due verse, then the most recent unfinished one', () => {
  const old = { ...verse(), id: 'old', updatedAt: '2026-12-01' };
  const recent = { ...verse(), id: 'recent', updatedAt: '2026-12-05' };
  const due = { ...memorized(), id: 'due' };
  expect(upNext([old, recent, due], day(9))?.id).toBe('due');
  expect(upNext([old, recent, due], day(1))?.id).toBe('recent');
  expect(upNext([due], day(1))).toBeNull();
});

it('writes a passage as a range', () => {
  expect(reference(ref)).toBe('Psalms 119:11');
  expect(reference({ ...ref, verseEnd: 12 })).toBe('Psalms 119:11-12');
});

describe('the saved list', () => {
  beforeEach(() => localStorage.clear());

  it('is separate for each account and survives damaged data', () => {
    changeItems('a', () => [verse()]);
    expect(readItems('a')).toHaveLength(1);
    expect(readItems('b')).toHaveLength(0);
    expect(readItems('a')).toBe(readItems('a'));
    localStorage.setItem('versemate-memorize:a', '{oops');
    expect(readItems('a')).toEqual([]);
    localStorage.setItem('versemate-memorize:a', '[null,{"id":1}]');
    expect(readItems('a')).toEqual([]);
  });
});

describe('the top 100', () => {
  it('is a list of 100 different verses from real chapters', () => {
    for (const [bookId, chapter] of TOP_100) {
      expect(chapter).toBeLessThanOrEqual(BIBLE_BOOKS[bookId - 1].chapters);
    }
    expect(new Set(TOP_100.map(String)).size).toBe(100);
    expect(TOP_100).toContainEqual([43, 3, 16]);
  });

  it('is offered in full in English, without the verses other Bibles number differently', () => {
    expect(popularVerses('KJV')).toHaveLength(100);
    expect(popularVerses('KJV')[0]).toEqual({ version: 'KJV', bookId: 43, book: 'John', chapter: 3, verseStart: 16, verseEnd: 16 });
    const russian = popularVerses('SYN');
    expect(russian.length).toBeGreaterThan(90);
    expect(russian.some(v => v.bookId === 19)).toBe(false);
  });

  it('counts as on the list when a saved passage takes the verse in', () => {
    const passage = { ...ref, verseStart: 10, verseEnd: 12 };
    expect(covers(passage, ref)).toBe(true);
    expect(covers(ref, passage)).toBe(false);
    expect(covers({ ...passage, chapter: ref.chapter + 1 }, ref)).toBe(false);
  });

  it('counts a verse saved in another English Bible, but not in a Bible that may number it differently', () => {
    expect(covers({ ...ref, version: 'NASB1995' }, { ...ref, version: 'KJV' })).toBe(true);
    expect(covers({ ...ref, version: 'SYN' }, { ...ref, version: 'KJV' })).toBe(false);
  });
});

describe('changing which verses a card holds', () => {
  const at = (id: string, verseStart: number, verseEnd = verseStart, changes = {}) =>
    ({ ...newItem({ ...ref, verseStart, verseEnd }, 'text'), id, ...changes });

  it('leaves one card per verse, the one further along', () => {
    const passage = at('a', 16, 17, { main: [16, 16] });
    expect(resize([passage, at('b', 16, 16, { step: 2 })], 'a', 16, 16, 'text')).toMatchObject({ id: 'b', items: [{ id: 'b' }] });
    const ahead = { ...passage, step: 3 };
    expect(resize([ahead, at('b', 16, 16, { step: 2 })], 'a', 16, 16, 'text')).toMatchObject({ id: 'a', items: [{ id: 'a', step: 3 }] });
  });

  it('takes the first verse as the original on cards saved before that was kept', () => {
    expect(mainVerses(at('a', 16, 17, { main: undefined }))).toEqual([16, 16]);
  });
});
