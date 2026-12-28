import { useCallback, useEffect, useId, useState, type ReactNode } from 'react';
import { BookOpen, Check, ChevronDown, ChevronRight, Plus, Sun } from 'lucide-react';
import { toast } from 'sonner';
import type { PickedVerse } from '@/components/BookSelector';
import { useApp } from '@/contexts/AppContext';
import type { AddedFrom, useMemorize } from '@/hooks/useMemorize';
import { covers, findSaved, isMemorized, localDay, MAX_VERSES, reference, type MemorizeItem, type VerseRef } from '@/lib/memorize/progress';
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
    let item = findSaved(items, ref);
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
  const saved = popular.map(ref => findSaved(items, ref)).filter(item => !!item);
  const memorized = saved.filter(isMemorized).length;
  // The verse of the day comes from this list; it is not shown twice.
  const listed = popular.filter(ref => !today || !covers(today.ref, ref));
  const card = (ref: VerseRef, from: AddedFrom) => ({
    verse: ref,
    item: findSaved(items, ref),
    onOpenItem,
    onAdd: async (text: string | null) => {
      const words = text ?? (await loadText(ref));
      if (words) memorize.add(ref, words, from);
      else toast.error(LOAD_ERROR);
    },
  });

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
          <VerseCard {...card(today.ref, 'verse_of_the_day')} text={today.text} whole>
            <span className="mz-muted" style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
              <Sun size={15} /> Verse of the Day
            </span>
          </VerseCard>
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

      {picking && <VersePicker
          onPick={pick}
          onClose={closePicker}
          noteFor={verse => savedNote(findSaved(items, { ...verse, version: state.version }))}
        />}

      <h3>
        {popular.length === TOP_100.length ? 'Top 100 verses' : 'Popular verses'}{' '}
        {saved.length > 0 && (
          <span className="mz-muted">
            {saved.length} on your list{memorized > 0 && ` · ${memorized} memorized`}
          </span>
        )}
      </h3>
      <div className="mz-group" data-testid="memorize-top-100">
        {listed.slice(0, count).map(ref => (
          <PopularVerse key={`${ref.version}:${reference(ref)}`} {...card(ref, 'top_100')} />
        ))}
        {count < listed.length && (
          <button className="mz-item mz-more" onClick={() => setCount(c => c + PAGE * 2)} data-testid="memorize-show-more">
            Show more <ChevronDown size={16} />
          </button>
        )}
      </div>
    </>
  );
}

interface CardProps {
  verse: VerseRef;
  item?: MemorizeItem;
  /** Given the verse's text when the card already has it. */
  onAdd: (text: string | null) => Promise<void>;
  onOpenItem: (itemId: string) => void;
}

/** A top 100 verse, which loads its own text. */
function PopularVerse(props: CardProps) {
  const [text, setText] = useState<string | null>();

  // Keyed by its reference, so the verse never changes under a mounted row.
  useEffect(() => {
    let cancelled = false;
    loadText(props.verse).then(t => { if (!cancelled) setText(t); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <VerseCard {...props} text={text} />;
}

const savedNote = (item?: MemorizeItem) => item && (isMemorized(item) ? 'Memorized' : 'On your list');

function SavedNote({ item }: { item?: MemorizeItem }) {
  return item ? <span className="mz-muted" data-testid="memorize-saved-note">{savedNote(item)}</span> : null;
}

/**
 * A verse on offer. The whole card is the button: it adds the verse, or opens
 * one already on the list. The plus turns into an arrow, then a check once memorized.
 */
function VerseCard({ verse, item, onAdd, onOpenItem, text, whole = false, children }: CardProps & {
  /** Undefined while loading, null when it couldn't be loaded. */
  text: string | null | undefined;
  /** Show all of the text rather than its first two lines. */
  whole?: boolean;
  children?: ReactNode;
}) {
  const [adding, setAdding] = useState(false);
  const textId = useId();
  const name = reference(verse);
  const memorized = !!item && isMemorized(item);
  return (
    <button
      className={`mz-item mz-row${whole ? ' mz-row--top' : ''}`}
      aria-label={
        memorized ? `${name} is memorized. Open it` : item ? `${name} is on your list. Practice it` : `Memorize ${name}`
      }
      aria-describedby={textId}
      disabled={adding}
      onClick={() => {
        if (item) return onOpenItem(item.id);
        setAdding(true);
        onAdd(text ?? null).finally(() => setAdding(false));
      }}
      data-testid={whole ? 'memorize-today' : 'memorize-popular'}
    >
      <span className="mz-grow">
        {children}
        <span className="mz-ref">{name} <SavedNote item={item} /></span>
        <span id={textId} className={whole ? 'mz-verse mz-verse--small' : 'mz-muted mz-line mz-snippet'}>
          {text === undefined ? '\u00a0' : text ?? "This verse couldn't be loaded."}
        </span>
      </span>
      <span className={`mz-plus${memorized ? ' mz-plus--done' : ''}`} aria-hidden="true">
        {memorized ? <Check size={20} /> : item ? <ChevronRight size={20} /> : <Plus size={20} />}
      </span>
    </button>
  );
}
