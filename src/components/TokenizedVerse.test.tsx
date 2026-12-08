import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { ChapterAlignment, LexEntry } from '@versemate/lexicon';
import TokenizedVerse from './TokenizedVerse';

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

function renderTagged(bookId: number) {
  const alignment = { bookId, book: '', chapter: 11, version: 'BSB', verses: {}, lexicon: {} } as ChapterAlignment;
  render(
    <TokenizedVerse
      text="temptation"
      verseNumber={4}
      alignment={alignment}
      wireTokens={[{ text: 'temptation', strongs: 'G3986' }]}
    />,
  );
}

describe('TokenizedVerse with backend-tagged tokens', () => {
  it('hides a note written for James when reading Luke', async () => {
    renderTagged(42);
    const word = await screen.findByText('temptation', { selector: '[data-notes]' });
    expect(word.getAttribute('data-notes')).toBe('');
  });

  it('keeps it in James', async () => {
    renderTagged(59);
    const word = await screen.findByText('temptation', { selector: '[data-notes]' });
    expect(word.getAttribute('data-notes')).toBe(JAMES_NOTE);
  });
});
