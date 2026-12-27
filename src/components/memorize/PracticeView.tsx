import { useEffect, useMemo, useState } from 'react';
import { useApp } from '@/contexts/AppContext';
import type { useMemorize } from '@/hooks/useMemorize';
import {
  canMoveOn, isMemorized, METHOD_LABELS, METHODS, PASS_MARK, reference, type MemorizeItem, type Method,
} from '@/lib/memorize/progress';
import { splitWords } from '@/lib/memorize/words';
import { dayLabel, times } from './labels';
import LettersStep from './LettersStep';
import TileStep from './TileStep';
import WriteStep from './WriteStep';

const INSTRUCTIONS: Record<Method, string> = {
  blanks: 'Tap the words that fill the blanks.',
  rebuild: 'Tap the words in order to rebuild the verse.',
  letters: 'Type each word from its first letter.',
  write: 'Write the verse from memory.',
};

interface Props {
  item: MemorizeItem;
  method: Method;
  memorize: ReturnType<typeof useMemorize>;
  onMethod: (method: Method) => void;
  onDone: () => void;
}

/** One practice step, then its result. Mount with a `key` per verse and method. */
export default function PracticeView({ item, method, memorize, onMethod, onDone }: Props) {
  const words = useMemo(() => splitWords(item.text), [item.text]);
  const [round, setRound] = useState(0);
  const [result, setResult] = useState<{ missed: number; total: number; firstTime: boolean } | null>(null);
  const { stepStarted } = memorize;
  useEffect(() => stepStarted(method), [method, round, stepStarted]);

  const finish = (missed: number, total: number) => {
    const score = (total - missed) / total;
    setResult({ missed, total, firstTime: !isMemorized(item) });
    memorize.record(item.id, method, score >= PASS_MARK, score);
  };
  const again = () => {
    setResult(null);
    setRound(r => r + 1);
  };
  const step = {
    words,
    draft: item.drafts[method],
    onDraft: (draft: MemorizeItem['drafts'][Method]) => memorize.saveDraft(item.id, method, draft),
  };

  return (
    <div data-testid={`memorize-practice-${method}`}>
      <HideInReader item={item} />
      <p className="mz-muted">
        Step {METHODS.indexOf(method) + 1} of {METHODS.length}: {METHOD_LABELS[method]}
      </p>
      <h2>{reference(item)}</h2>
      {result ? (
        <Result item={item} method={method} result={result} onAgain={again} onDone={onDone} onNext={next => {
          memorize.moveOn(item.id, method);
          onMethod(next);
        }} />
      ) : (
        <>
          <p className="mz-muted" style={{ marginTop: 4 }}>{INSTRUCTIONS[method]}</p>
          {(method === 'blanks' || method === 'rebuild') && (
            <TileStep key={round} {...step} hideAll={method === 'rebuild'} onFinish={finish} />
          )}
          {method === 'letters' && <LettersStep key={round} {...step} text={item.text} onFinish={finish} />}
          {method === 'write' && (
            <WriteStep
              key={round}
              {...step}
              onMiss={(missed, total) => memorize.record(item.id, method, false, (total - missed) / total)}
              onFinish={() => finish(0, words.length)}
            />
          )}
        </>
      )}
    </div>
  );
}

/**
 * In the split view the Bible stays open beside the practice, often at this
 * very verse. Blur it there so the answer isn't on screen.
 */
function HideInReader({ item }: { item: MemorizeItem }) {
  const { state } = useApp();
  if (state.bookId !== item.bookId || state.chapter !== item.chapter) return null;
  const verses = Array.from({ length: item.verseEnd - item.verseStart + 1 }, (_, i) => item.verseStart + i);
  const selector = verses.map(v => `[data-testid="desktop-left-panel"] [data-verse="${v}"]`).join(',');
  return <style>{`${selector} { filter: blur(7px); }`}</style>;
}

function Result({ item, method, result, onAgain, onDone, onNext }: {
  item: MemorizeItem;
  method: Method;
  result: { missed: number; total: number; firstTime: boolean };
  onAgain: () => void;
  onDone: () => void;
  onNext: (method: Method) => void;
}) {
  const right = result.total - result.missed;
  const passed = right / result.total >= PASS_MARK;
  const next = METHODS[METHODS.indexOf(method) + 1];
  const showNext = next && canMoveOn(item, method);
  const count = `You've got this step right ${times(item.right[method])}.`;

  if (method === 'write') {
    return (
      <div className="mz-card mz-card--next" style={{ marginTop: 16 }} role="status" data-testid="memorize-result">
        <h2>{result.firstTime ? "You've memorized this verse" : 'Every word right'}</h2>
        <p className="mz-muted" style={{ marginTop: 6 }}>
          {count}
          {item.nextRefresh && ` It comes back for a refresh ${dayLabel(item.nextRefresh)}.`}
        </p>
        <div className="mz-actions">
          <button className="mz-btn mz-btn--main" autoFocus onClick={onDone}>Done</button>
          <button className="mz-btn" onClick={onAgain}>Practice again</button>
        </div>
      </div>
    );
  }

  return (
    <div className="mz-card mz-card--next" style={{ marginTop: 16 }} role="status" data-testid="memorize-result">
      <h2>{passed ? (result.missed === 0 ? 'Every word right' : 'Well done') : 'Not quite there yet'}</h2>
      <p className="mz-muted" style={{ marginTop: 6 }}>
        {right} of {result.total} words right the first time.{' '}
        {passed ? count : `${Math.ceil(result.total * PASS_MARK)} are needed to pass.`}
      </p>
      <div className="mz-actions">
        {!passed && <button className="mz-btn mz-btn--main" autoFocus onClick={onAgain}>Try again</button>}
        {showNext && (
          <button className={`mz-btn${passed ? ' mz-btn--main' : ''}`} autoFocus={passed} onClick={() => onNext(next)}>
            {passed ? 'Next step' : 'Move on anyway'}: {METHOD_LABELS[next]}
          </button>
        )}
        {passed && <button className="mz-btn" onClick={onAgain}>Practice again</button>}
      </div>
    </div>
  );
}
