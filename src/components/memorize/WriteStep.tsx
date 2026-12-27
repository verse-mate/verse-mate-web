import { useState } from 'react';
import type { Draft } from '@/lib/memorize/progress';
import { checkWritten, normalize, type Word, type WrittenCheck } from '@/lib/memorize/words';
import VerseWords from './VerseWords';

interface Props {
  words: Word[];
  draft: Draft | undefined;
  onDraft: (draft: Draft) => void;
  /** Called on every check that finds something missed. */
  onMiss: (missed: number, total: number) => void;
  onFinish: () => void;
}

/** Step 4, and the refresh: write the whole verse. */
export default function WriteStep({ words, draft, onDraft, onMiss, onFinish }: Props) {
  const [typed, setTyped] = useState(draft?.text ?? '');
  const [check, setCheck] = useState<WrittenCheck | null>(null);

  const handleCheck = () => {
    const result = checkWritten(typed, words);
    if (result.right) return onFinish();
    setCheck(result);
    onMiss(result.missed.length, words.length);
  };

  return (
    <>
      <textarea
        className="mz-input"
        style={{ marginTop: 14, resize: 'vertical' }}
        rows={6}
        maxLength={4000}
        autoFocus
        readOnly={!!check}
        aria-label="Write the whole verse"
        placeholder="Write the whole verse"
        value={typed}
        onChange={e => {
          setTyped(e.target.value);
          onDraft({ seed: 0, done: [], missed: [], text: e.target.value });
        }}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="sentences"
        spellCheck={false}
        data-testid="memorize-write-input"
      />
      {check ? (
        <div className="mz-card" style={{ marginTop: 14 }} role="status" data-testid="memorize-not-quite">
          <strong style={{ fontWeight: 500 }}>Not quite</strong>
          <p className="mz-muted" style={{ marginTop: 4 }}>
            {check.missed.length > 0 && 'The words you missed are underlined. '}
            {check.extra.length > 0 && `Not in the verse: ${check.extra.join(', ')}.`}
          </p>
          <VerseWords
            words={words}
            render={(word, i) => (check.missed.includes(i) ? <span className="mz-missed">{word.text}</span> : word.text)}
          />
          <button className="mz-btn mz-btn--main mz-btn--wide" style={{ marginTop: 14 }} onClick={() => setCheck(null)}>
            Try again
          </button>
        </div>
      ) : (
        <button
          className="mz-btn mz-btn--main mz-btn--wide"
          style={{ marginTop: 14 }}
          onClick={handleCheck}
          disabled={!normalize(typed)}
          data-testid="memorize-check"
        >
          Check
        </button>
      )}
    </>
  );
}
