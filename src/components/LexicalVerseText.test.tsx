import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { ChapterAlignment, LexEntry } from '@versemate/lexicon';
import LexicalVerseText from './LexicalVerseText';

const { JAMES_NOTE } = vi.hoisted(() => ({
  JAMES_NOTE: 'James deliberately exploits the ambiguity (v2, v13-14).',
}));

vi.mock('@versemate/lexicon', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@versemate/lexicon')>();
  const peirasmos: LexEntry = {
    lemma: 'πειρασμός',
    translit: 'peirasmos',
    strongs: 'G3986',
    pos: 'Noun (masc.)',
    basicGloss: 'trial, testing',
    notes: JAMES_NOTE,
    notesScope: ['james'],
  };
  return { ...actual, loadStrongsIndex: () => Promise.resolve({ G3986: peirasmos }) };
});

vi.mock('./LexiconPopover', () => ({
  default: ({ entry, children }: { entry: LexEntry; children: React.ReactNode }) => (
    <span data-notes={entry.notes ?? ''}>{children}</span>
  ),
}));

const LUKE = 42;
const JAMES = 59;

function loadedAlignment(bookId: number): ChapterAlignment {
  return { bookId, book: '', chapter: 1, version: 'BSB', verses: {}, lexicon: {} };
}

async function tappedWordNotes(bookId: number, alignment: ChapterAlignment | null) {
  render(
    <LexicalVerseText
      bookId={bookId}
      text="temptation"
      verseNumber={4}
      alignment={alignment}
      wireTokens={[{ text: 'temptation', strongs: 'G3986' }]}
    />,
  );
  const word = await screen.findByText('temptation', { selector: '[data-notes]' });
  return word.getAttribute('data-notes');
}

describe('a backend-tagged word only carries a note written for the book being read', () => {
  it('hides the James note in Luke', async () => {
    expect(await tappedWordNotes(LUKE, loadedAlignment(LUKE))).toBe('');
  });

  it('keeps it in James', async () => {
    expect(await tappedWordNotes(JAMES, loadedAlignment(JAMES))).toBe(JAMES_NOTE);
  });

  it('keeps it in James while the chapter alignment is still loading', async () => {
    expect(await tappedWordNotes(JAMES, null)).toBe(JAMES_NOTE);
  });
});
