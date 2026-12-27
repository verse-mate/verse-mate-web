import { useRef, useState, type FormEvent } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import type { Draft } from '@/lib/memorize/progress';
import { firstLetterHint, isExactWord, isRightWord, letters, normalize, startsWrong, type Word } from '@/lib/memorize/words';
import VerseWords from './VerseWords';

interface Props {
  text: string;
  words: Word[];
  draft: Draft | undefined;
  onDraft: (draft: Draft) => void;
  onFinish: (missed: number, total: number) => void;
}

const TRIES_PER_WORD = 2;
/** Keystrokes closer together than this belong to the word just finished. */
const SAME_WORD_MS = 500;

/** Step 3: type each word from its first letter and length. */
export default function LettersStep({ text, words, draft: saved, onDraft, onFinish }: Props) {
  const [ready, setReady] = useState(!!saved);
  const [showVerse, setShowVerse] = useState(true);
  const [draft, setDraft] = useState<Draft>(saved ?? { seed: 0, done: [], missed: [] });
  const [typed, setTyped] = useState('');
  const [tries, setTries] = useState(0);
  // The wrong first letter has been counted; wait for the box to be cleared.
  const [badStart, setBadStart] = useState(false);
  const [message, setMessage] = useState<{ text: string; wrong: boolean } | null>(null);

  // Moving on happens mid-typing, so the rest of the last word ("into" for "in")
  // must not count against the next one.
  const justMovedOn = useRef(false);
  const lastKeyAt = useRef(0);

  if (!ready) {
    return (
      <>
        <p className="mz-muted" style={{ marginTop: 8 }}>
          First, read the verse aloud. Then hide it and say it from memory.
        </p>
        <div className="mz-card" style={{ marginTop: 14 }}>
          {showVerse ? (
            <p className="mz-verse" style={{ marginTop: 0 }}>{text}</p>
          ) : (
            <p className="mz-muted" style={{ padding: '24px 0', textAlign: 'center' }}>Say it from memory.</p>
          )}
          <button className="mz-btn" style={{ marginTop: 14 }} onClick={() => setShowVerse(v => !v)}>
            {showVerse ? <EyeOff size={16} /> : <Eye size={16} />}
            {showVerse ? 'Hide verse' : 'Show verse'}
          </button>
        </div>
        <button className="mz-btn mz-btn--main mz-btn--wide" style={{ marginTop: 16 }} onClick={() => setReady(true)}>
          I'm ready
        </button>
      </>
    );
  }

  const position = draft.done.length;
  const expected = words[position]?.text ?? '';

  const advance = (missed: number[], note: string | null) => {
    justMovedOn.current = true;
    setTyped('');
    setTries(0);
    setBadStart(false);
    setMessage(note ? { text: note, wrong: true } : null);
    const next = { ...draft, done: [...draft.done, position], missed };
    setDraft(next);
    if (next.done.length === words.length) onFinish(missed.length, words.length);
    else onDraft(next);
  };

  const miss = (hint: string): boolean => {
    const missed = draft.missed.includes(position) ? draft.missed : [...draft.missed, position];
    if (tries + 1 >= TRIES_PER_WORD) {
      advance(missed, `That word was “${expected}”.`);
      return true;
    }
    setTries(tries + 1);
    setMessage({ text: hint, wrong: true });
    const next = { ...draft, missed };
    setDraft(next);
    onDraft(next);
    return false;
  };

  const submit = (value: string) => {
    if (!normalize(value)) return setTyped('');
    if (badStart) {
      setBadStart(false);
      return setTyped('');
    }
    if (isRightWord(value, expected)) return advance(draft.missed, null);
    miss('Not quite. Try that word once more.');
    setTyped('');
  };

  const change = (value: string, composing: boolean) => {
    const now = Date.now();
    const leftover = justMovedOn.current && now - lastKeyAt.current < SAME_WORD_MS;
    lastKeyAt.current = now;
    if (leftover && startsWrong(value, expected)) return setTyped('');
    if (/\s$/.test(value)) return submit(value);
    if (!normalize(value)) {
      setBadStart(false);
      return setTyped('');
    }
    justMovedOn.current = false;
    if (isExactWord(value, expected)) return advance(draft.missed, null);
    // An input method can show Latin letters until a Hindi or Russian word is
    // settled. Android composes plain English too, where each letter is final.
    if (composing && !/^\p{Script=Latin}/u.test(expected)) return setTyped(value);
    if (!badStart && startsWrong(value, expected)) {
      if (miss(`This word starts with “${letters(expected)[0]}”.`)) return;
      setBadStart(true);
    }
    setTyped(value);
  };

  return (
    <>
      <VerseWords
        words={words}
        render={(word, i) =>
          i < position ? (
            <span className={draft.missed.includes(i) ? 'mz-missed' : undefined}>{word.text}</span>
          ) : (
            <span
              className={`mz-hint${i === position ? ' mz-current' : ''}`}
              role="img"
              aria-label={`${letters(word.text)[0]}, ${letters(word.text).length} letters`}
            >
              {firstLetterHint(word.text)}
            </span>
          )
        }
      />
      <p className={`mz-message${message?.wrong ? ' mz-message--wrong' : ''}`} role="status">
        {message?.text}
      </p>
      <form
        className="mz-row"
        style={{ marginTop: 8 }}
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          submit(typed);
        }}
      >
        <input
          className="mz-input"
          autoFocus
          aria-label="Type the next word"
          placeholder="Type the next word"
          value={typed}
          onChange={e => change(e.target.value, (e.nativeEvent as InputEvent).isComposing === true)}
          onCompositionEnd={e => change(e.currentTarget.value, false)}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          data-testid="memorize-word-input"
        />
        <button className="mz-btn mz-btn--main" type="submit">Enter</button>
      </form>
    </>
  );
}
