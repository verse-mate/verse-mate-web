import { useState } from 'react';
import { BookOpen, Check, ChevronRight, Lock, Minus, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import type { useMemorize } from '@/hooks/useMemorize';
import {
  canGrow, isDue, isMemorized, isPracticed, isUnlocked, mainVerses, METHOD_LABELS, METHODS, nextMethod, reference,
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
  /** Opens Verse Insight over this page. */
  onExplain: () => void;
}

export default function VerseView({ item, memorize, onMethod, onOpenItem, onRemoved, onExplain }: Props) {
  const [confirming, setConfirming] = useState(false);
  const next = nextMethod(item);
  const memorized = isMemorized(item);
  const practiced = isPracticed(item);
  const due = isDue(item);
  const [mainStart, mainEnd] = mainVerses(item);
  const { verseStart, verseEnd } = item;
  const grows = canGrow(item);
  const addedVerses = Array.from({ length: verseEnd - verseStart + 1 }, (_, i) => verseStart + i).filter(
    v => v < mainStart || v > mainEnd,
  );
  const addedName = `${addedVerses.length > 1 ? 'verses' : 'verse'} ${addedVerses.join(' and ')}`;

  const setVerses = async (start: number, end: number) => {
    const text = await fetchPassageText(item.bookId, item.book, item.chapter, start, end, item.version);
    if (text) {
      const shown = memorize.resize(item.id, start, end, text);
      if (shown !== item.id) onOpenItem(shown);
    } else if (end > verseEnd) toast.error(`Verse ${end} couldn't be added. This may be the last verse of the chapter.`);
    else toast.error("The verse couldn't be loaded. Check your connection and try again.");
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
          <button className="mz-icon-btn" aria-label={addedVerses.length ? `Remove ${addedName}` : 'Remove from my list'} onClick={() => setConfirming(true)}>
            <Trash2 size={18} strokeWidth={1.75} />
          </button>
        </div>
        <p className="mz-verse mz-verse--large">{item.text}</p>
        <div className="mz-chips">
          <button className="mz-chip" onClick={onExplain} data-testid="memorize-explain">
            <BookOpen size={16} strokeWidth={1.75} /> Read the explanation
          </button>
          {grows && verseStart > 1 && (
            <button className="mz-chip" onClick={() => setVerses(verseStart - 1, verseEnd)} data-testid="memorize-add-previous-verse">
              <Plus size={16} /> Add verse {verseStart - 1}
            </button>
          )}
          {grows && (
            <button className="mz-chip" onClick={() => setVerses(verseStart, verseEnd + 1)} data-testid="memorize-add-next-verse">
              <Plus size={16} />
              {endsMidSentence(item.text) ? 'This stops mid-sentence. Add' : 'Add'} verse {verseEnd + 1}
            </button>
          )}
          {verseStart < mainStart && (
            <button className="mz-chip" onClick={() => setVerses(verseStart + 1, verseEnd)} data-testid="memorize-remove-first-verse">
              <Minus size={16} /> Remove verse {verseStart}
            </button>
          )}
          {verseEnd > mainEnd && (
            <button className="mz-chip" onClick={() => setVerses(verseStart, verseEnd - 1)} data-testid="memorize-remove-last-verse">
              <Minus size={16} /> Remove verse {verseEnd}
            </button>
          )}
        </div>
        <div className="mz-progress" aria-hidden="true">
          {METHODS.map((method, i) => <span key={method} className={i < item.step ? 'mz-progress--done' : ''} />)}
        </div>
        <p className="mz-muted mz-status" data-testid="memorize-status">
          {memorized && <Check size={16} aria-hidden="true" />}
          {status}
        </p>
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
            <AlertDialogTitle>Remove {addedVerses.length ? addedName : reference(item)}?</AlertDialogTitle>
            <AlertDialogDescription>
              {addedVerses.length
                ? `${reference({ ...item, verseStart: mainStart, verseEnd: mainEnd })} stays on your list.`
                : 'Its progress and practice counts will be deleted.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (addedVerses.length) return void setVerses(mainStart, mainEnd);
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
