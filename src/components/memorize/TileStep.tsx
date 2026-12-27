import { useMemo, useState } from 'react';
import type { Draft } from '@/lib/memorize/progress';
import { chooseBlanks, intoParts, letters, normalize, seededRandom, shuffle, type Word } from '@/lib/memorize/words';
import VerseWords from './VerseWords';

interface Props {
  words: Word[];
  /** Hide every word (Rebuild it) or about a quarter of them (Fill the blanks). */
  hideAll: boolean;
  draft: Draft | undefined;
  onDraft: (draft: Draft) => void;
  onFinish: (missed: number, total: number) => void;
}

/** Steps 1 and 2: put the missing words back by tapping them, in order. */
export default function TileStep({ words, hideAll, draft: saved, onDraft, onFinish }: Props) {
  const [draft, setDraft] = useState<Draft>(
    () => saved ?? { seed: Math.floor(Math.random() * 2 ** 31), done: [], missed: [] },
  );
  const [wrong, setWrong] = useState<{ tile: number; tap: number } | null>(null);

  const parts = useMemo(
    () => intoParts(hideAll ? words.map((_, i) => i) : chooseBlanks(words, seededRandom(draft.seed))),
    [words, hideAll, draft.seed],
  );
  const order = parts.flat();
  const position = draft.done.length;
  const current = order[position];
  const partIndex = Math.max(0, parts.findIndex(part => part.includes(current)));
  const bank = useMemo(
    () => shuffle(parts[partIndex], seededRandom(draft.seed + partIndex + 1)),
    [parts, partIndex, draft.seed],
  );

  const tap = (tile: number) => {
    if (current === undefined || draft.done.includes(tile)) return;
    // Repeated words are interchangeable: any "the" fits any "the" blank.
    if (normalize(words[tile].text) !== normalize(words[current].text)) {
      setWrong(w => ({ tile, tap: (w?.tap ?? 0) + 1 }));
      if (!draft.missed.includes(current)) {
        const next = { ...draft, missed: [...draft.missed, current] };
        setDraft(next);
        onDraft(next);
      }
      return;
    }
    setWrong(null);
    const next = { ...draft, done: [...draft.done, tile] };
    setDraft(next);
    if (next.done.length === order.length) onFinish(next.missed.length, order.length);
    else onDraft(next);
  };

  return (
    <>
      <VerseWords
        words={words}
        render={(word, i) => {
          const at = order.indexOf(i);
          if (at < position) return word.text;
          return (
            <span
              className={`mz-blank${at === position ? ' mz-current' : ''}`}
              style={{ width: `${Math.max(2, letters(word.text).length * 0.6 + 0.6)}em` }}
              role="img"
              aria-label={at === position ? 'next blank' : 'blank'}
            />
          );
        }}
      />
      <p className={`mz-message${wrong ? ' mz-message--wrong' : ''}`} role="status">
        {wrong
          ? `“${words[wrong.tile].text}” doesn't go there. Try another word.`
          : parts.length > 1 && `Part ${partIndex + 1} of ${parts.length}`}
      </p>
      <div className="mz-bank" style={{ marginTop: 8 }}>
        {bank.map(tile => (
          <button
            key={tile}
            // Alternating the class restarts the shake on a second wrong tap
            // without remounting the button, which would drop keyboard focus.
            className={`mz-tile${wrong?.tile === tile ? ` mz-tile--wrong mz-tile--shake-${wrong.tap % 2}` : ''}`}
            aria-disabled={draft.done.includes(tile)}
            onClick={() => tap(tile)}
            data-testid="memorize-tile"
          >
            {words[tile].text}
          </button>
        ))}
      </div>
    </>
  );
}
