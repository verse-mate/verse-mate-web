import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { toast } from 'sonner';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProvider } from '@/contexts/AppContext';
import { useMemorizeVerse } from '@/hooks/useMemorizeVerse';
import { newItem, type MemorizeItem } from '@/lib/memorize/progress';
import { changeItems, readItems } from '@/lib/memorize/store';
import MemorizeScreen from './MemorizeScreen';

const passage = vi.fn();
const verseOfTheDay = vi.fn();
vi.mock('@/services/bibleService', async original => ({
  ...(await original<typeof import('@/services/bibleService')>()),
  fetchBooks: () => Promise.resolve([{ bookId: 19, name: 'Psalms', shortName: 'Psa', testament: 'OT', chapters: 150 }]),
  fetchTopics: () => Promise.resolve([]),
  fetchChapterById: () => Promise.resolve({ book: 'Psalms', bookId: 19, chapter: 119, verses: [{ number: 11, text: TEXT }] }),
  resolveBookId: () => Promise.resolve(null),
  fetchPassageText: (...args: unknown[]) => passage(...args),
  fetchVerseOfTheDay: (...args: unknown[]) => verseOfTheDay(...args),
}));

const toastError = vi.spyOn(toast, 'error');

const PSALM = { version: 'KJV', bookId: 19, book: 'Psalms', chapter: 119, verseStart: 11, verseEnd: 11 };
const TEXT = 'Thy word have I hid in mine heart, that I might not sin against thee.';
const put = (changes: Partial<MemorizeItem> = {}) =>
  act(() => changeItems('guest', () => [{ ...newItem(PSALM, TEXT), id: 'v', ...changes }]));
const saved = () => readItems('guest')[0];

function open(path: string, extra?: React.ReactNode) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppProvider>
        {extra}
        <Routes>
          <Route path="/memorize" element={<MemorizeScreen />} />
          <Route path="/memorize/:itemId" element={<MemorizeScreen />} />
          <Route path="/memorize/:itemId/:method" element={<MemorizeScreen />} />
          <Route path="*" element={null} />
        </Routes>
      </AppProvider>
    </MemoryRouter>,
  );
}

const type = (value: string) => fireEvent.change(screen.getByTestId('memorize-word-input'), { target: { value } });

beforeEach(() => {
  localStorage.clear();
  passage.mockReset().mockResolvedValue(TEXT);
  verseOfTheDay.mockReset().mockResolvedValue(null);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('the Memorize button', () => {
  function Button({ onOpen }: { onOpen: () => void }) {
    const { label, onClick } = useMemorizeVerse({ bookId: 19, book: 'Psalms', chapter: 119, verse: 11, version: 'KJV', onOpen });
    return <button data-testid="memorize-button" onClick={onClick}>{label}</button>;
  }
  const button = (onOpen = vi.fn()) => <Button onOpen={onOpen} />;

  it('adds the verse once, then opens it', async () => {
    const onOpen = vi.fn();
    open('/read', button(onOpen));
    fireEvent.click(screen.getByTestId('memorize-button'));
    await screen.findByText('Practice');
    expect(readItems('guest')).toHaveLength(1);
    expect(saved()).toMatchObject({ ...PSALM, text: TEXT, step: 0 });

    fireEvent.click(screen.getByTestId('memorize-button'));
    expect(onOpen).toHaveBeenCalled();
    expect(await screen.findByTestId('memorize-verse')).toHaveTextContent('Psalms 119:11');
    expect(readItems('guest')).toHaveLength(1);
  });

  it('says so once the verse is memorized', () => {
    put({ step: 4, memorizedAt: '2020-01-01T00:00:00.000Z', nextRefresh: '2999-01-01' });
    open('/read', button());
    expect(screen.getByTestId('memorize-button')).toHaveTextContent('Learned');
  });

  it('says so when the verse cannot be loaded, and adds nothing', async () => {
    passage.mockResolvedValue(null);
    open('/read', button());
    fireEvent.click(screen.getByTestId('memorize-button'));
    await waitFor(() => expect(toastError).toHaveBeenCalledWith(expect.stringContaining("couldn't be loaded")));
    expect(readItems('guest')).toHaveLength(0);
  });
});

describe('first letters', () => {
  const start = () => {
    put({ step: 2 });
    open('/memorize/v/letters');
    fireEvent.click(screen.getByText("I'm ready"));
  };

  it('moves on as soon as a word is right, and forgives one slip on Enter', () => {
    start();
    type('thy');
    expect(saved().drafts.letters?.done).toEqual([0]);
    type('wird ');
    expect(saved().drafts.letters).toMatchObject({ done: [0, 1], missed: [] });
  });

  it('hints at a wrong first letter, and shows the word after two wrong tries', () => {
    start();
    type('x');
    expect(screen.getByRole('status')).toHaveTextContent('This word starts with “T”.');
    // Typing on does not use up the second try.
    type('xy');
    expect(saved().drafts.letters).toMatchObject({ done: [], missed: [0] });
    type('');
    type('z');
    expect(screen.getByRole('status')).toHaveTextContent('That word was “Thy”.');
    expect(saved().drafts.letters).toMatchObject({ done: [0], missed: [0] });
  });

  it('does not hold the rest of the last word against the next one', () => {
    vi.useFakeTimers();
    start();
    type('thy');
    type('m');
    expect(saved().drafts.letters?.missed).toEqual([]);
    vi.advanceTimersByTime(2000);
    type('m');
    expect(saved().drafts.letters?.missed).toEqual([1]);
  });
});

describe('placing words', () => {
  const tap = (word: string, nth = 0) =>
    fireEvent.click(screen.getAllByTestId('memorize-tile').filter(t => t.textContent === word)[nth]);

  it('keeps a wrong word in the bank, and offers moving on after two failed rounds', async () => {
    // Two words, both hidden, so the order is known.
    put({ text: 'Jesus wept.' });
    open('/memorize/v/blanks');
    for (const round of [1, 2]) {
      tap('wept');
      expect(screen.getByRole('status')).toHaveTextContent("“wept” doesn't go there");
      tap('Jesus');
      tap('wept');
      expect(screen.getByTestId('memorize-result')).toHaveTextContent('1 of 2 words right the first time');
      expect(screen.queryAllByText(/Move on anyway/)).toHaveLength(round - 1);
      if (round === 1) fireEvent.click(screen.getByText('Try again'));
    }
    expect(saved().right.blanks).toBe(0);
    fireEvent.click(screen.getByText(/Move on anyway/));
    expect(await screen.findByTestId('memorize-practice-rebuild')).toBeInTheDocument();
    expect(saved().step).toBe(1);
  });

  it('lets any copy of a repeated word fill any of its blanks', () => {
    put({ text: 'The Lord the king', step: 1 });
    open('/memorize/v/rebuild');
    tap('the');
    tap('Lord');
    tap('The');
    tap('king');
    expect(screen.getByTestId('memorize-result')).toHaveTextContent('Every word right');
    expect(saved().right.rebuild).toBe(1);
  });
});

describe('the list', () => {
  it('will not open a step that is still locked', () => {
    put();
    open('/memorize/v/write');
    expect(screen.getByTestId('memorize-verse')).toBeInTheDocument();
  });

  it('puts a verse due for a refresh up next', () => {
    put({ step: 4, memorizedAt: '2020-01-01T00:00:00.000Z', nextRefresh: '2020-01-02' });
    open('/memorize');
    fireEvent.click(screen.getByTestId('memorize-tab-mine'));
    expect(screen.getByTestId('memorize-up-next')).toHaveTextContent('Psalms 119:11');
    expect(screen.getByTestId('memorize-up-next')).toHaveTextContent('Refresh');
  });

  it('adds the Verse of the Day in place, then opens it from the check', async () => {
    verseOfTheDay.mockResolvedValue({ version: 'KJV', bookId: 43, chapter: 11, verseStart: 35, verseEnd: 35, text: 'Jesus wept.' });
    open('/memorize');
    fireEvent.click(await screen.findByRole('button', { name: 'Memorize John 11:35' }));
    fireEvent.click(await screen.findByRole('button', { name: 'John 11:35 is on your list. Practice it' }));
    await waitFor(() => expect(screen.getByTestId('memorize-verse')).toHaveTextContent('John 11:35'));
    expect(readItems('guest')).toHaveLength(1);
  });

  it('opens on the top 100 when there are no verses, and adds from it', async () => {
    open('/memorize');
    expect(screen.queryByTestId('memorize-verse-of-the-day')).toBeNull();
    expect(screen.getAllByTestId('memorize-popular')).toHaveLength(10);
    const first = screen.getAllByTestId('memorize-popular')[0];
    expect(first).toHaveTextContent('John 3:16');
    await waitFor(() => expect(first).toHaveTextContent(TEXT));

    fireEvent.click(screen.getByRole('button', { name: 'Memorize John 3:16' }));
    await screen.findByText('1 on your list');
    expect(saved()).toMatchObject({ bookId: 43, chapter: 3, verseStart: 16, text: TEXT });
    fireEvent.click(screen.getByTestId('memorize-show-more'));
    expect(screen.getAllByTestId('memorize-popular')).toHaveLength(30);

    fireEvent.click(screen.getByTestId('memorize-tab-mine'));
    expect(screen.getByTestId('memorize-up-next')).toHaveTextContent('John 3:16');
    expect(screen.queryByTestId('memorize-item')).toBeNull();
  });

  it('says so when a top 100 verse cannot be loaded, and adds nothing', async () => {
    passage.mockResolvedValue(null);
    open('/memorize');
    expect(await screen.findAllByText("This verse couldn't be loaded.")).toHaveLength(10);
    fireEvent.click(screen.getByRole('button', { name: 'Memorize John 3:16' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Memorize John 3:16' })).toBeEnabled());
    expect(readItems('guest')).toHaveLength(0);
  });

  it('keeps a long list short until asked', () => {
    act(() =>
      changeItems('guest', () => [
        ...Array.from({ length: 6 }, (_, i) => ({ ...newItem({ ...PSALM, verseStart: i + 1, verseEnd: i + 1 }, TEXT), id: `l${i}` })),
        ...Array.from({ length: 20 }, (_, i) => ({
          ...newItem({ ...PSALM, verseStart: i + 50, verseEnd: i + 50 }, TEXT),
          id: `m${i}`, step: 4, memorizedAt: '2020-01-01T00:00:00.000Z', nextRefresh: '2999-01-01',
        })),
      ]),
    );
    open('/memorize');
    fireEvent.click(screen.getByTestId('memorize-tab-mine'));
    // One of the six is up next. Five is one more than the limit, which is not worth a button.
    expect(screen.getAllByTestId('memorize-item')).toHaveLength(5 + 3);
    fireEvent.click(screen.getByText('Show all 20'));
    expect(screen.getAllByTestId('memorize-item')).toHaveLength(25);
  });

  it('grows a new verse on either side, up to three, and takes off only what was added', async () => {
    passage.mockImplementation((_id, _book, _chapter, start, end) => Promise.resolve(`verses ${start} to ${end}.`));
    put({ text: 'As for God, his way is perfect,' });
    open('/memorize/v');
    expect(screen.getByTestId('memorize-add-next-verse')).toHaveTextContent('This stops mid-sentence. Add verse 12');
    expect(screen.queryByText(/^Remove verse/)).toBeNull();
    fireEvent.click(screen.getByTestId('memorize-add-next-verse'));
    await screen.findByText('Psalms 119:11-12');
    fireEvent.click(screen.getByTestId('memorize-add-previous-verse'));
    await screen.findByText('Psalms 119:10-12');
    expect(saved().text).toBe('verses 10 to 12.');
    expect(screen.queryByTestId('memorize-add-next-verse')).toBeNull();
    expect(screen.queryByTestId('memorize-add-previous-verse')).toBeNull();

    fireEvent.click(screen.getByTestId('memorize-remove-last-verse'));
    await screen.findByText('Psalms 119:10-11');
    fireEvent.click(screen.getByTestId('memorize-remove-first-verse'));
    await screen.findByText('Psalms 119:11');
    expect(screen.queryByTestId('memorize-remove-first-verse')).toBeNull();
  });

  it('keeps the card and its progress when added verses are removed from the bin', async () => {
    put({ main: [11, 11], verseStart: 10, verseEnd: 12, step: 1, right: { blanks: 2, rebuild: 0, letters: 0, write: 0 } });
    open('/memorize/v');
    fireEvent.click(screen.getByRole('button', { name: 'Remove verses 10 and 12' }));
    expect(await screen.findByText('Psalms 119:11 stays on your list.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    await screen.findByText('Psalms 119:11');
    expect(saved()).toMatchObject({ verseStart: 11, verseEnd: 11, step: 1, right: { blanks: 2 } });
    expect(screen.queryByTestId('memorize-add-next-verse')).toBeNull();
  });

  it('opens on Add a verse, and comes back from a verse to the tab it was opened from', () => {
    put();
    open('/memorize');
    expect(screen.getByTestId('memorize-top-100')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('memorize-tab-mine'));
    fireEvent.click(screen.getByText('Start'));
    fireEvent.click(screen.getByTestId('memorize-back-button'));
    expect(screen.getByTestId('memorize-up-next')).toBeInTheDocument();
  });

  it('offers the next step, and asks nothing of a memorized verse until it is due', () => {
    put({ step: 1, right: { blanks: 2, rebuild: 0, letters: 0, write: 0 } });
    open('/memorize/v');
    expect(screen.getByTestId('memorize-status')).toHaveTextContent('Step 2 of 4');
    expect(screen.getByTestId('memorize-step-blanks')).toHaveTextContent('Right 2 times');
    expect(screen.getByTestId('memorize-step-letters')).toBeDisabled();
    expect(screen.getByTestId('memorize-continue')).toHaveTextContent('Continue: Rebuild it');

    put({ step: 4, memorizedAt: '2020-01-01T00:00:00.000Z', nextRefresh: '2999-01-01' });
    expect(screen.queryByTestId('memorize-continue')).toBeNull();
    expect(screen.getByTestId('memorize-step-write')).toBeEnabled();

    put({ step: 4, memorizedAt: '2020-01-01T00:00:00.000Z', nextRefresh: '2020-01-02' });
    fireEvent.click(screen.getByTestId('memorize-continue'));
    expect(screen.queryByTestId('memorize-verse')).toBeNull();
  });

  const MEMORIZED = { step: 4, memorizedAt: '2020-01-01T00:00:00.000Z', nextRefresh: '2999-01-01' };
  const JOHN = { ...PSALM, bookId: 43, book: 'John', chapter: 3, verseStart: 16, verseEnd: 16 };

  it('shows a memorized verse as done wherever it is offered, in any English Bible', async () => {
    act(() => changeItems('guest', () => [{ ...newItem({ ...JOHN, version: 'ASV' }, TEXT), id: 'j', ...MEMORIZED }]));
    open('/memorize');
    expect(await screen.findByRole('button', { name: 'John 3:16 is memorized. Open it' })).toBeInTheDocument();
    expect(screen.getByTestId('memorize-saved-note')).toHaveTextContent('Memorized');
    expect(screen.queryByRole('button', { name: 'Memorize John 3:16' })).toBeNull();
    fireEvent.click(screen.getByTestId('memorize-tab-mine'));
    expect(screen.queryByTestId('memorize-up-next')).toBeNull();
    expect(screen.getByTestId('memorize-section-memorized')).toHaveTextContent('Memorized · Refresh');
  });

  it('does not repeat the Verse of the Day in the top 100', async () => {
    verseOfTheDay.mockResolvedValue({ version: 'KJV', bookId: 43, chapter: 3, verseStart: 16, verseEnd: 16, text: TEXT });
    open('/memorize');
    await screen.findByTestId('memorize-verse-of-the-day');
    expect(screen.getAllByText('John 3:16')).toHaveLength(1);
  });

  it('folds a verse nobody has practiced into a passage that takes it in, and keeps a practiced one', async () => {
    const at = (verse: number, id: string, changes = {}) =>
      ({ ...newItem({ ...PSALM, verseStart: verse, verseEnd: verse }, TEXT), id, ...changes });
    act(() => changeItems('guest', () => [at(11, 'v'), at(12, 'new'), at(13, 'done', MEMORIZED)]));
    open('/memorize/v');
    fireEvent.click(screen.getByTestId('memorize-add-next-verse'));
    await screen.findByText('Psalms 119:11-12');
    expect(readItems('guest').map(i => i.id)).toEqual(['v', 'done']);
    fireEvent.click(screen.getByTestId('memorize-add-next-verse'));
    await screen.findByText('Psalms 119:11-13');
    expect(readItems('guest').map(i => i.id)).toEqual(['v', 'done']);
  });

  it('opens the explanation over the verse, and closing it stays there', async () => {
    put();
    open('/memorize/v');
    fireEvent.click(screen.getByTestId('memorize-explain'));
    expect(await screen.findByText('Verse Insight')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByText('Verse Insight')).toBeNull();
    expect(screen.getByTestId('memorize-verse')).toHaveTextContent('Psalms 119:11');
  });

  it('removes a verse after asking', async () => {
    put();
    open('/memorize/v');
    fireEvent.click(screen.getByRole('button', { name: 'Remove from my list' }));
    expect(readItems('guest')).toHaveLength(1);
    fireEvent.click(await screen.findByRole('button', { name: 'Remove' }));
    expect(readItems('guest')).toHaveLength(0);
    expect(await screen.findByTestId('memorize-empty')).toBeInTheDocument();
  });
});

describe('picking from the Bible', () => {
  const openPicker = async () => {
    open('/memorize');
    fireEvent.click(screen.getByTestId('memorize-pick'));
    return screen.findByTestId('books-search-input');
  };

  it('opens the Bible search over Memorize, with only the Bible tabs', async () => {
    await openPicker();
    expect(screen.getByText('Choose a verse')).toBeInTheDocument();
    expect(screen.getByTestId('tab-old-testament')).toBeInTheDocument();
    expect(screen.queryByTestId('tab-topics')).toBeNull();
    fireEvent.click(screen.getByTestId('bible-navigation-modal-close'));
    expect(screen.queryByTestId('books-search-input')).toBeNull();
    expect(screen.getByTestId('memorize-list')).toBeInTheDocument();
  });

  it('adds a chosen verse from book, chapter and verse, and opens it', async () => {
    await openPicker();
    fireEvent.click(screen.getByTestId('tab-old-testament'));
    fireEvent.click(await screen.findByTestId('book-item-psalms'));
    fireEvent.click(screen.getByTestId('chapter-119'));
    fireEvent.click(await screen.findByTestId('pick-verse-11'));
    expect(await screen.findByTestId('memorize-verse')).toHaveTextContent('Psalms 119:11');
    expect(readItems('guest')).toHaveLength(1);
    expect(saved()).toMatchObject({ bookId: 19, chapter: 119, verseStart: 11, verseEnd: 11, text: TEXT });
  });

  it('takes a typed range, cut to what one entry holds', async () => {
    const input = await openPicker();
    await screen.findByTestId('tab-old-testament');
    fireEvent.change(input, { target: { value: 'Psalm 119:11-20' } });
    fireEvent.click(await screen.findByTestId('search-go-to-0'));
    await screen.findByTestId('memorize-verse');
    expect(saved()).toMatchObject({ verseStart: 11, verseEnd: 13 });
  });

  it('keeps the search open when the verse cannot be loaded', async () => {
    passage.mockResolvedValue(null);
    const input = await openPicker();
    fireEvent.change(input, { target: { value: 'Psalm 119:999' } });
    fireEvent.click(await screen.findByTestId('search-go-to-0'));
    await waitFor(() => expect(toastError).toHaveBeenCalled());
    expect(screen.getByTestId('books-search-input')).toBeInTheDocument();
    expect(readItems('guest')).toHaveLength(0);
  });
});

describe('a verse added on another device', () => {
  it('says it is loading until its text arrives', async () => {
    put({ text: '' });
    open('/memorize/v');
    expect(await screen.findByTestId('memorize-verse-loading')).toHaveTextContent('Loading Psalms 119:11');
  });
});
