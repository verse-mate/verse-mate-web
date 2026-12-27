import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Lock } from 'lucide-react';
import { toast } from 'sonner';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useApp } from '@/contexts/AppContext';
import type { useMemorize } from '@/hooks/useMemorize';
import { buildVerseUrl } from '@/lib/bibleSearch/verseLinks';
import {
  isDue, isMemorized, isUnlocked, MAX_VERSES, METHOD_LABELS, METHODS, nextMethod, reference, sameVerses,
  type MemorizeItem, type Method,
} from '@/lib/memorize/progress';
import { endsMidSentence } from '@/lib/memorize/words';
import { fetchPassageText } from '@/services/bibleService';
import { dayLabel, times } from './labels';

interface Props {
  item: MemorizeItem;
  memorize: ReturnType<typeof useMemorize>;
  onMethod: (method: Method) => void;
  onOpenItem: (itemId: string) => void;
  onRemoved: () => void;
  /** Gets the Memorize panel out of the way of the reader, where it covers it. */
  onLeave: () => void;
}

export default function VerseView({ item, memorize, onMethod, onOpenItem, onRemoved, onLeave }: Props) {
  const navigate = useNavigate();
  const { state } = useApp();
  const [confirming, setConfirming] = useState<'remove' | 'startAgain' | null>(null);
  const next = nextMethod(item);
  const memorized = isMemorized(item);
  const practiced = item.step > 0 || METHODS.some(m => item.drafts[m] || item.right[m] || item.misses[m]);
  const canExtend = !practiced && item.verseEnd - item.verseStart + 1 < MAX_VERSES;

  const extend = async () => {
    const verseEnd = item.verseEnd + 1;
    const existing = memorize.items.find(i => sameVerses(i, { ...item, verseEnd }));
    if (existing) return onOpenItem(existing.id);
    const added = await fetchPassageText(item.bookId, item.book, item.chapter, verseEnd, verseEnd, item.version);
    if (added) memorize.extend(item.id, verseEnd, `${item.text} ${added}`);
    else toast.error(`Verse ${verseEnd} couldn't be added. This may be the last verse of the chapter.`);
  };

  const readInsight = () => {
    const url = buildVerseUrl(item.bookId, item.chapter, {
      start: item.verseStart,
      insight: state.settings.verseInsightsPopup !== false,
    });
    if (!url) return;
    onLeave();
    navigate(url);
  };

  return (
    <div data-testid="memorize-verse">
      <h2>{reference(item)}</h2>
      <p className="mz-muted">
        {item.version}
        {memorized && ` · Memorized. ${isDue(item) ? 'Due for a refresh today' : `Comes back ${dayLabel(item.nextRefresh ?? '')}`}.`}
      </p>
      <p className="mz-verse">{item.text}</p>
      <div style={{ display: 'flex', flexWrap: 'wrap', columnGap: 20, marginTop: 8 }}>
        <button className="mz-link" onClick={readInsight}>Read the explanation</button>
        {canExtend && (
          <button className="mz-link" onClick={extend} data-testid="memorize-add-next-verse">
            {endsMidSentence(item.text) ? 'This stops mid-sentence. Add' : 'Add'} verse {item.verseEnd + 1}
          </button>
        )}
      </div>

      <h3>Practice</h3>
      {METHODS.map((method, i) => {
        const open = isUnlocked(item, method);
        const isNext = method === next;
        const done = i < item.step;
        return (
          <div
            key={method}
            className={`mz-card mz-row${isNext ? ' mz-card--next' : ''}`}
            data-testid={`memorize-step-${method}`}
          >
            <div className="mz-grow">
              <div style={{ fontSize: 15, fontWeight: 500, opacity: open ? 1 : 0.6 }}>
                {i + 1}. {METHOD_LABELS[method]}
                {done && <Check size={15} aria-label="Done" style={{ display: 'inline', marginLeft: 6, verticalAlign: '-2px' }} />}
              </div>
              <div className="mz-muted" data-testid={`memorize-count-${method}`}>
                {open || item.right[method] > 0 ? `Right ${times(item.right[method])}` : 'Opens after the step before'}
              </div>
            </div>
            {open ? (
              <button
                className={`mz-btn${isNext ? ' mz-btn--main' : ''}`}
                onClick={() => onMethod(method)}
                aria-label={`${item.drafts[method] ? 'Continue' : done ? 'Practice' : 'Start'} ${METHOD_LABELS[method]}`}
              >
                {item.drafts[method] ? 'Continue' : done ? (isDue(item) && isNext ? 'Refresh' : 'Practice') : 'Start'}
              </button>
            ) : (
              <Lock size={18} aria-label="Locked" style={{ color: 'var(--fg-muted)', marginRight: 12 }} />
            )}
          </div>
        );
      })}

      <div style={{ display: 'flex', gap: 20, marginTop: 20 }}>
        {item.step > 0 && <button className="mz-link" onClick={() => setConfirming('startAgain')}>Start again</button>}
        <button className="mz-link" onClick={() => setConfirming('remove')}>Remove from my list</button>
      </div>

      <AlertDialog open={confirming !== null} onOpenChange={open => !open && setConfirming(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirming === 'remove' ? `Remove ${reference(item)}?` : `Start ${reference(item)} again?`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirming === 'remove'
                ? 'Its progress and practice counts will be deleted.'
                : 'You go back to step 1. Your practice counts are kept.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (confirming === 'remove') {
                  memorize.remove(item.id);
                  onRemoved();
                } else memorize.startAgain(item.id);
              }}
            >
              {confirming === 'remove' ? 'Remove' : 'Start again'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
