import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Check, ChevronRight, Lock, Plus, Trash2 } from 'lucide-react';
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
  const [confirming, setConfirming] = useState(false);
  const next = nextMethod(item);
  const memorized = isMemorized(item);
  const practiced = item.step > 0 || METHODS.some(m => item.drafts[m] || item.right[m] || item.misses[m]);
  const due = isDue(item);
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

  const status = !memorized
    ? `Step ${item.step + 1} of ${METHODS.length}`
    : due
      ? 'Memorized · Due for a refresh'
      : `Memorized · Refresh ${dayLabel(item.nextRefresh ?? '')}`;

  return (
    <div data-testid="memorize-verse">
      <section className="mz-hero">
        <div className="mz-row">
          <h2 className="mz-grow">{reference(item)}</h2>
          <span className="mz-version">{item.version}</span>
          <button className="mz-icon-btn" aria-label="Remove from my list" onClick={() => setConfirming(true)}>
            <Trash2 size={18} strokeWidth={1.75} />
          </button>
        </div>
        <p className="mz-verse mz-verse--large">{item.text}</p>
        <div className="mz-chips">
          <button className="mz-chip" onClick={readInsight}>
            <BookOpen size={16} strokeWidth={1.75} /> Read the explanation
          </button>
          {canExtend && (
            <button className="mz-chip" onClick={extend} data-testid="memorize-add-next-verse">
              <Plus size={16} />
              {endsMidSentence(item.text) ? 'This stops mid-sentence. Add' : 'Add'} verse {item.verseEnd + 1}
            </button>
          )}
        </div>
        <div className="mz-progress" aria-hidden="true">
          {METHODS.map((method, i) => <span key={method} className={i < item.step ? 'mz-progress--done' : ''} />)}
        </div>
        <p className="mz-muted" data-testid="memorize-status">{status}</p>
        {/* A memorized verse asks for nothing until its refresh is due. */}
        {(!memorized || due) && (
          <button
            className="mz-btn mz-btn--main mz-btn--wide"
            style={{ marginTop: 14 }}
            onClick={() => onMethod(next)}
            data-testid="memorize-continue"
          >
            {due ? 'Refresh' : practiced ? 'Continue' : 'Start'}: {METHOD_LABELS[next]}
          </button>
        )}
      </section>

      <h3>Practice</h3>
      <div className="mz-group">
        {METHODS.map((method, i) => {
          const open = isUnlocked(item, method);
          const done = i < item.step;
          const current = method === next && !memorized;
          return (
            <button
              key={method}
              className="mz-item mz-row mz-step"
              disabled={!open}
              onClick={() => onMethod(method)}
              data-testid={`memorize-step-${method}`}
            >
              <span className={`mz-badge${done ? ' mz-badge--done' : current ? ' mz-badge--current' : ''}`}>
                {done ? <Check size={17} aria-label="Done" /> : i + 1}
              </span>
              <span className="mz-grow">
                <span className="mz-ref">{METHOD_LABELS[method]}</span>
                <span className="mz-muted mz-line" data-testid={`memorize-count-${method}`}>
                  {open || item.right[method] > 0 ? `Right ${times(item.right[method])}` : 'Opens after the step before'}
                </span>
              </span>
              {open ? <ChevronRight size={18} className="mz-chevron" /> : <Lock size={16} className="mz-chevron" />}
            </button>
          );
        })}
      </div>

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove {reference(item)}?</AlertDialogTitle>
            <AlertDialogDescription>Its progress and practice counts will be deleted.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                memorize.remove(item.id);
                onRemoved();
              }}
            >
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
