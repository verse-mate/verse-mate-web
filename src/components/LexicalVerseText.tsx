import EnglishWordDefinitions from '@/components/EnglishWordDefinitions';
import TokenizedVerse from '@/components/TokenizedVerse';
import type { ChapterAlignment } from '@versemate/lexicon';
import type { VerseToken } from '@/services/types';

const EMPTY_ALIGNMENT = {
  bookId: 0,
  book: '',
  chapter: 0,
  version: '',
  verses: {},
  lexicon: {},
} as unknown as ChapterAlignment;

interface Props {
  bookId: number;
  text: string;
  verseNumber: number;
  /** The bundled lexicon overlay for this chapter, once it has loaded. */
  alignment: ChapterAlignment | null;
  /** Backend-emitted Strong's tokens for this verse, when the row has them. */
  wireTokens?: VerseToken[];
  /**
   * Right-click a word the lexicon doesn't cover for its English dictionary
   * definition (Easton's / Webster's). Pass false for non-English text.
   */
  englishDefinitions?: boolean;
}

/**
 * One verse's text, with its words made tappable wherever the lexicon can
 * say something about them.
 *
 * Every scripture surface faces the same three-way choice — backend-tagged
 * tokens when the translation carries them, the bundled lexicon overlay when
 * it doesn't, plain text until either arrives — so the choice lives here
 * rather than in each surface. That is what keeps a word behaving the same
 * whether the reader meets the verse in the reader or in a Jesus passage.
 */
export default function LexicalVerseText({ englishDefinitions = true, ...props }: Props) {
  return (
    <EnglishWordDefinitions enabled={englishDefinitions}>
      <VerseWords {...props} />
    </EnglishWordDefinitions>
  );
}

function VerseWords({
  bookId,
  text,
  verseNumber,
  alignment,
  wireTokens,
}: Omit<Props, 'englishDefinitions'>) {
  if (alignment) {
    return (
      <TokenizedVerse
        bookId={bookId}
        text={text}
        verseNumber={verseNumber}
        alignment={alignment}
        wireTokens={wireTokens}
      />
    );
  }
  if (wireTokens && wireTokens.length > 0) {
    return (
      <TokenizedVerse
        bookId={bookId}
        text={text}
        verseNumber={verseNumber}
        alignment={EMPTY_ALIGNMENT}
        wireTokens={wireTokens}
      />
    );
  }
  return <>{text}</>;
}
