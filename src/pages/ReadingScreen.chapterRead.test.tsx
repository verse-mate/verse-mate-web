import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { nextArrow, renderAt } from './readingScreenArrows.harness';
import { recordChapterRead } from '@/lib/badgeActivity';
import { fetchChapter } from '@/services/bibleService';

const observers = vi.hoisted(() => {
  window.history.replaceState(null, '', '/bible/romans/12');
  Element.prototype.scrollTo = () => {};
  const live = new Set<{ callback: IntersectionObserverCallback; targets: Element[] }>();
  class FakeObserver {
    entry = { callback: (() => {}) as IntersectionObserverCallback, targets: [] as Element[] };
    constructor(callback: IntersectionObserverCallback) {
      this.entry.callback = callback;
      live.add(this.entry);
    }
    observe(target: Element) {
      this.entry.targets.push(target);
    }
    disconnect() {
      live.delete(this.entry);
    }
    unobserve() {}
    takeRecords() {
      return [];
    }
  }
  Object.defineProperty(window, 'IntersectionObserver', { writable: true, value: FakeObserver });
  return live;
});

function sentinelComesIntoView() {
  act(() => {
    for (const { callback, targets } of [...observers]) {
      callback(
        targets.map((target) => ({ target, isIntersecting: true }) as IntersectionObserverEntry),
        {} as IntersectionObserver,
      );
    }
  });
}

vi.mock('@/lib/badgeActivity', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/badgeActivity')>()),
  recordChapterRead: vi.fn(),
}));

vi.mock('@/services/bibleService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/bibleService')>();
  const books = [{ bookId: 45, name: 'Romans', shortName: 'Rom', testament: 'NT' as const, chapters: 16 }];
  return {
    ...actual,
    fetchBooks: vi.fn(async () => books),
    fetchChapter: vi.fn(async (book: string, chapter: number) => ({
      book,
      bookId: 45,
      chapter,
      verses: [{ number: 1, text: `${book} ${chapter}, verse 1.` }],
    })),
    fetchAutoHighlights: vi.fn(async () => []),
  };
});

beforeEach(() => vi.mocked(recordChapterRead).mockClear());

describe('a chapter read to the end', { timeout: 20_000 }, () => {
  it('is recorded once when the end of the chapter comes into view', async () => {
    renderAt('/bible/romans/12');
    await screen.findByText('Romans 12, verse 1.', {}, { timeout: 10_000 });
    sentinelComesIntoView();
    sentinelComesIntoView();
    expect(vi.mocked(recordChapterRead).mock.calls).toEqual([[45, 12]]);
  });

  it('is not recorded for a chapter left before its end came into view', async () => {
    renderAt('/bible/romans/12');
    await screen.findByText('Romans 12, verse 1.', {}, { timeout: 10_000 });
    fireEvent.click(await nextArrow());
    sentinelComesIntoView();
    await screen.findByText('Romans 13, verse 1.', {}, { timeout: 10_000 });
    sentinelComesIntoView();
    await waitFor(() => expect(vi.mocked(recordChapterRead).mock.calls).toEqual([[45, 13]]));
  });
});

describe('a chapter whose text never loaded', { timeout: 20_000 }, () => {
  it('is not recorded when the end of the empty page comes into view', async () => {
    vi.mocked(fetchChapter).mockImplementation(async (book, chapter) => ({ book, bookId: 45, chapter, verses: [] }));
    renderAt('/bible/romans/12');
    await waitFor(() => expect(vi.mocked(fetchChapter)).toHaveBeenCalled());
    await act(() => new Promise((resolve) => setTimeout(resolve, 100)));
    sentinelComesIntoView();
    expect(vi.mocked(recordChapterRead)).not.toHaveBeenCalled();
  });
});
