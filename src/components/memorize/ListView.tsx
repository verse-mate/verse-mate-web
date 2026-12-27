import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, ChevronRight, Shuffle, Sun } from 'lucide-react';
import { toast } from 'sonner';
import { useApp } from '@/contexts/AppContext';
import type { AddedFrom, useMemorize } from '@/hooks/useMemorize';
import {
  isDue, isMemorized, localDay, MAX_VERSES, METHOD_LABELS, METHODS, nextMethod, reference, sameVerses, upNext,
  type MemorizeItem, type VerseRef,
} from '@/lib/memorize/progress';
import { chooseForMe } from '@/lib/memorize/suggestions';
import { BIBLE_BOOKS } from '@/services/bibleData';
import { fetchPassageText, fetchVerseOfTheDay } from '@/services/bibleService';
import { times } from './labels';

interface Props {
  memorize: ReturnType<typeof useMemorize>;
  onOpenItem: (itemId: string) => void;
  onLeave: () => void;
}

type Idea = { ref: VerseRef; text: string; from: AddedFrom };

function status(item: MemorizeItem): string {
  if (isDue(item)) return 'Memorized. Due for a refresh';
  if (isMemorized(item)) return 'Memorized';
  return `Step ${item.step + 1} of ${METHODS.length}: ${METHOD_LABELS[nextMethod(item)]}`;
}

export default function ListView({ memorize, onOpenItem, onLeave }: Props) {
  const navigate = useNavigate();
  const { state } = useApp();
  const { items } = memorize;
  const next = upNext(items);
  const [today, setToday] = useState<Idea | null>(null);
  const [idea, setIdea] = useState<Idea | null>(null);
  const [shown, setShown] = useState<VerseRef[]>([]);
  const [choosing, setChoosing] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setToday(null);
    setIdea(null);
    fetchVerseOfTheDay(localDay(), state.version).then(verse => {
      if (cancelled || !verse || verse.verseEnd - verse.verseStart >= MAX_VERSES) return;
      const { text, ...where } = verse;
      setToday({ ref: { ...where, book: BIBLE_BOOKS[verse.bookId - 1]?.name ?? '' }, text, from: 'verse_of_the_day' });
    });
    return () => { cancelled = true; };
  }, [state.version]);

  const pickFromBible = () => {
    onLeave();
    navigate('/read');
    toast(
      state.settings.verseInsightsPopup === false
        ? 'Press and hold a verse, then choose Memorize.'
        : 'Tap a verse, then choose Memorize.',
    );
  };

  const choose = async () => {
    const ref = chooseForMe(state.version, items, shown) ?? chooseForMe(state.version, items);
    if (!ref) {
      toast('Every verse we suggest is already on your list.');
      return;
    }
    setChoosing(true);
    const text = await fetchPassageText(ref.bookId, ref.book, ref.chapter, ref.verseStart, ref.verseEnd, ref.version);
    setChoosing(false);
    setShown(s => [...s, ref]);
    if (text) setIdea({ ref, text, from: 'choose_for_me' });
    else toast.error("A verse couldn't be loaded. Check your connection and try again.");
  };

  const addIdea = ({ ref, text, from }: Idea) => onOpenItem(memorize.add(ref, text, from).id);

  return (
    <div data-testid="memorize-list">
      {next && (
        <div className="mz-card mz-card--next" data-testid="memorize-up-next">
          <p className="mz-muted">Up next</p>
          <h2>{reference(next)}</h2>
          <p className="mz-muted">{status(next)}</p>
          <button
            className="mz-btn mz-btn--main mz-btn--wide"
            style={{ marginTop: 14 }}
            onClick={() => onOpenItem(next.id)}
          >
            {isDue(next) ? 'Refresh' : next.step > 0 ? 'Continue' : 'Start'}
          </button>
        </div>
      )}
      {items.length === 0 && (
        <div data-testid="memorize-empty">
          <h2>Learn a verse by heart</h2>
          <p className="mz-muted" style={{ marginTop: 6 }}>
            Choose a verse and take it from reading to writing it from memory in four short steps.
          </p>
        </div>
      )}

      {items.length > 0 && (
        <>
          <h3>My verses</h3>
          {items.map(item => (
            <button
              key={item.id}
              className="mz-card mz-row"
              style={{ width: '100%' }}
              onClick={() => onOpenItem(item.id)}
              data-testid="memorize-item"
            >
              <span className="mz-grow">
                <span style={{ display: 'block', fontSize: 15, fontWeight: 500 }}>
                  {reference(item)} <span className="mz-muted">{item.version}</span>
                </span>
                <span className="mz-muted mz-snippet" style={{ display: 'block' }}>{item.text}</span>
                <span className="mz-muted" style={{ display: 'block' }}>
                  {status(item)} · Right {times(METHODS.reduce((sum, m) => sum + item.right[m], 0))}
                </span>
              </span>
              <ChevronRight size={18} style={{ color: 'var(--fg-muted)', flexShrink: 0 }} />
            </button>
          ))}
        </>
      )}

      <h3>Add a verse</h3>
      <button
        className={`mz-btn mz-btn--wide${next ? '' : ' mz-btn--main'}`}
        onClick={pickFromBible}
        data-testid="memorize-pick"
      >
        <BookOpen size={17} strokeWidth={1.75} /> Pick from the Bible
      </button>
      {today && !items.some(i => sameVerses(i, today.ref)) && (
        <IdeaCard idea={today} title="Verse of the Day" icon={<Sun size={15} />} onAdd={() => addIdea(today)} />
      )}
      {idea ? (
        <IdeaCard idea={idea} title="Chosen for you" icon={<Shuffle size={15} />} onAdd={() => addIdea(idea)}>
          <button className="mz-btn" onClick={choose} disabled={choosing}>Show another</button>
        </IdeaCard>
      ) : (
        <button
          className="mz-btn mz-btn--wide"
          style={{ marginTop: 10 }}
          onClick={choose}
          disabled={choosing}
          data-testid="memorize-choose"
        >
          <Shuffle size={16} strokeWidth={1.75} /> Choose for me
        </button>
      )}

      <p className="mz-muted" style={{ marginTop: 28 }}>
        Your verses are saved in this browser only. Clearing its data or changing devices loses them.
      </p>
    </div>
  );
}

function IdeaCard({ idea, title, icon, onAdd, children }: {
  idea: Idea;
  title: string;
  icon: React.ReactNode;
  onAdd: () => void;
  children?: React.ReactNode;
}) {
  return (
    <div className="mz-card" style={{ marginTop: 10 }} data-testid={`memorize-idea-${idea.from}`}>
      <p className="mz-muted" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>{icon} {title}</p>
      <div style={{ fontSize: 15, fontWeight: 500, marginTop: 4 }}>{reference(idea.ref)}</div>
      <p className="mz-verse" style={{ marginTop: 4, fontSize: '1rem' }}>{idea.text}</p>
      <div className="mz-actions">
        <button className="mz-btn mz-btn--main" onClick={onAdd}>Memorize</button>
        {children}
      </div>
    </div>
  );
}
