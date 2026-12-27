import { useCallback, useEffect, useState } from 'react';
import { BookOpen, Check, ChevronDown, ChevronRight, Plus, Sun } from 'lucide-react';
import { toast } from 'sonner';
import type { PickedVerse } from '@/components/BookSelector';
import { useApp } from '@/contexts/AppContext';
import type { AddedFrom, useMemorize } from '@/hooks/useMemorize';
import { covers, localDay, MAX_VERSES, reference, type VerseRef } from '@/lib/memorize/progress';
import { popularVerses, TOP_100 } from '@/lib/memorize/suggestions';
import { BIBLE_BOOKS } from '@/services/bibleData';
import { fetchPassageText, fetchVerseOfTheDay } from '@/services/bibleService';
import VersePicker from './VersePicker';

interface Props {
  memorize: ReturnType<typeof useMemorize>;
  onOpenItem: (itemId: string) => void;
}

const PAGE = 10;
const LOAD_ERROR = "The verse couldn't be loaded. Check your connection and try again.";

const loadText = (ref: VerseRef) =>
  fetchPassageText(ref.bookId, ref.book, ref.chapter, ref.verseStart, ref.verseEnd, ref.version).catch(() => null);

/** Every way to put a verse on the list: the verse of the day, the Bible, and the top 100. */
export default function AddVerses({ memorize, onOpenItem }: Props) {
  const { state } = useApp();
  const { items } = memorize;
  const [today, setToday] = useState<{ ref: VerseRef; text: string } | null>(null);
  const [count, setCount] = useState(PAGE);
  const [picking, setPicking] = useState(false);
  const closePicker = useCallback(() => setPicking(false), []);

  useEffect(() => {
    let cancelled = false;
    setToday(null);
    fetchVerseOfTheDay(localDay(), state.version).then(verse => {
      if (cancelled || !verse || verse.verseEnd - verse.verseStart >= MAX_VERSES) return;
      const { text, ...where } = verse;
      setToday({ ref: { ...where, book: BIBLE_BOOKS[verse.bookId - 1]?.name ?? '' }, text });
    });
    return () => { cancelled = true; };
    // Each signed-in reader has their own verse of the day.
  }, [state.version, state.isSignedIn]);

  /** Puts the verse on the list and opens it. A long range is cut to what one entry holds. */
  const pick = async (verse: PickedVerse) => {
    const verseEnd = Math.min(verse.verseEnd, verse.verseStart + MAX_VERSES - 1);
    const ref: VerseRef = { ...verse, verseEnd, version: state.version };
    let item = items.find(i => covers(i, ref));
    if (!item) {
      const text = await loadText(ref);
      if (!text) {
        toast.error(LOAD_ERROR);
        return;
      }
      item = memorize.add(ref, text, 'bible_search');
    }
    setPicking(false);
    onOpenItem(item.id);
  };

  const popular = popularVerses(state.version);
  const added = popular.filter(ref => items.some(item => covers(item, ref))).length;
  const addButton = (ref: VerseRef, text: string | null, from: AddedFrom) => (
    <AddButton
      verse={ref}
      itemId={items.find(item => covers(item, ref))?.id}
      onOpenItem={onOpenItem}
      onAdd={async () => {
        const words = text ?? (await loadText(ref));
        if (words) memorize.add(ref, words, from);
        else toast.error(LOAD_ERROR);
      }}
    />
  );

  return (
    <>
      {items.length === 0 && (
        <div style={{ marginBottom: 18 }} data-testid="memorize-empty">
          <h2>Learn a verse by heart</h2>
          <p className="mz-muted" style={{ marginTop: 6 }}>
            Choose a verse and take it from reading to writing it from memory in four short steps.
          </p>
        </div>
      )}
      {today && (
        <div className="mz-group" style={{ marginBottom: 10 }} data-testid="memorize-verse-of-the-day">
          <div className="mz-item mz-row mz-row--top">
            <div className="mz-grow">
              <p className="mz-muted" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Sun size={15} /> Verse of the Day
              </p>
              <span className="mz-ref" style={{ marginTop: 4 }}>{reference(today.ref)}</span>
              <p className="mz-verse mz-verse--small">{today.text}</p>
            </div>
            {addButton(today.ref, today.text, 'verse_of_the_day')}
          </div>
        </div>
      )}
      <div className="mz-group">
        <button className="mz-item mz-row" onClick={() => setPicking(true)} data-testid="memorize-pick">
          <BookOpen size={20} strokeWidth={1.75} style={{ flexShrink: 0 }} />
          <span className="mz-grow">
            <span className="mz-ref">Pick from the Bible</span>
            <span className="mz-muted mz-line">Search, or choose a book and chapter</span>
          </span>
          <ChevronRight size={18} className="mz-chevron" />
        </button>
      </div>

      {picking && <VersePicker onPick={pick} onClose={closePicker} />}

      <h3>
        {popular.length === TOP_100.length ? 'Top 100 verses' : 'Popular verses'}{' '}
        {added > 0 && <span className="mz-muted">{added} on your list</span>}
      </h3>
      <div className="mz-group" data-testid="memorize-top-100">
        {popular.slice(0, count).map(ref => (
          <PopularVerse key={`${ref.version}:${reference(ref)}`} verse={ref}>
            {text => addButton(ref, text, 'top_100')}
          </PopularVerse>
        ))}
        {count < popular.length && (
          <button className="mz-item mz-more" onClick={() => setCount(c => c + PAGE * 2)} data-testid="memorize-show-more">
            Show more <ChevronDown size={16} />
          </button>
        )}
      </div>
    </>
  );
}

/** A row showing the start of the verse; tapping it shows the whole verse. */
function PopularVerse({ verse, children }: { verse: VerseRef; children: (text: string | null) => React.ReactNode }) {
  const [text, setText] = useState<string | null>();
  const [open, setOpen] = useState(false);

  // Keyed by its reference, so the verse never changes under a mounted row.
  useEffect(() => {
    let cancelled = false;
    loadText(verse).then(t => { if (!cancelled) setText(t); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className={`mz-item mz-row${open ? ' mz-row--top' : ''}`} data-testid="memorize-popular">
      <button className="mz-grow" aria-expanded={open} onClick={() => setOpen(o => !o)}>
        <span className="mz-ref">{reference(verse)}</span>
        {open && text ? (
          <span className="mz-verse mz-verse--small">{text}</span>
        ) : (
          <span className="mz-muted mz-line mz-snippet">
            {text === undefined ? '\u00a0' : text ?? "This verse couldn't be loaded."}
          </span>
        )}
      </button>
      {children(text ?? null)}
    </div>
  );
}

/** Plus adds the verse. Once it is on the list, the check opens it for practice. */
function AddButton({ verse, itemId, onAdd, onOpenItem }: {
  verse: VerseRef;
  itemId?: string;
  onAdd: () => Promise<void>;
  onOpenItem: (itemId: string) => void;
}) {
  const [adding, setAdding] = useState(false);
  const name = reference(verse);
  return (
    <button
      className={`mz-plus${itemId ? ' mz-plus--added' : ''}`}
      aria-label={itemId ? `${name} is on your list. Practice it` : `Memorize ${name}`}
      disabled={adding}
      onClick={() => {
        if (itemId) return onOpenItem(itemId);
        setAdding(true);
        onAdd().finally(() => setAdding(false));
      }}
      data-testid="memorize-plus"
    >
      {itemId ? <Check size={20} /> : <Plus size={20} />}
    </button>
  );
}
