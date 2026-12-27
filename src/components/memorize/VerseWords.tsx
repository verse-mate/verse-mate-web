import type { ReactNode } from 'react';
import type { Word } from '@/lib/memorize/words';

/** Lays a verse out word by word; `render` decides what stands in each word's place. */
export default function VerseWords({ words, render }: { words: Word[]; render: (word: Word, index: number) => ReactNode }) {
  return (
    <p className="mz-verse mz-words" data-testid="memorize-verse-words">
      {words.map((word, i) => (
        <span key={i}>
          <span className="mz-word">
            {word.lead}
            {render(word, i)}
            {word.tail}
          </span>
          {word.space ? ' ' : <wbr />}
        </span>
      ))}
    </p>
  );
}
