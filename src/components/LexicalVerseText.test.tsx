import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { AlignedToken, ChapterAlignment, LexEntry } from '@versemate/lexicon';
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
  default: ({
    entry,
    token,
    children,
  }: {
    entry: LexEntry;
    token: AlignedToken;
    children: React.ReactNode;
  }) => (
    <span data-notes={entry.notes ?? ''} data-contextual={token.contextual ?? ''}>
      {children}
    </span>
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

describe('a backend-tagged word shows the in-this-verse gloss of its verse', () => {
  const GLOSS = 'Here the trials are external pressures that test faith.';

  function glossedAlignment(contextual?: string): ChapterAlignment {
    return {
      ...loadedAlignment(JAMES),
      verses: { 4: [{ surface: 'trials', lemma: 'peirasmos', ...(contextual ? { contextual } : {}) }] },
      lexicon: { peirasmos: { lemma: 'πειρασμός', translit: 'peirasmos', strongs: 'G3986', pos: '', basicGloss: '' } },
    };
  }

  async function tappedWordGloss(alignment: ChapterAlignment) {
    render(
      <LexicalVerseText
        bookId={JAMES}
        text="pruebas"
        verseNumber={4}
        alignment={alignment}
        wireTokens={[{ text: 'pruebas', strongs: 'G3986' }]}
      />,
    );
    const word = await screen.findByText('pruebas', { selector: '[data-contextual]' });
    return word.getAttribute('data-contextual');
  }

  it('carries the gloss of the aligned word with the same Strong\'s number', async () => {
    expect(await tappedWordGloss(glossedAlignment(GLOSS))).toBe(GLOSS);
  });

  it('carries none when the verse has no gloss for that word', async () => {
    expect(await tappedWordGloss(glossedAlignment())).toBe('');
  });
});
