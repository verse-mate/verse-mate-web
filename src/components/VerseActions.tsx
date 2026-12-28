import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '@/contexts/AppContext';
import { Bookmark, BookHeart, Check, Highlighter, StickyNote, Copy, X, BookOpen, Lightbulb } from 'lucide-react';
import { HighlightColor } from '@/services/types';
import { getBookSlug } from '@/lib/bookSlugs';
import AddNoteSheet from '@/components/AddNoteSheet';
import { useMemorizeVerse } from '@/hooks/useMemorizeVerse';

interface Props {
  verse: number;
  onClose: () => void;
  /** This verse carries the display-only search mark; Remove clears it. */
  searchMarked?: boolean;
  onClearSearchMark?: () => void;
}

const HIGHLIGHT_COLORS: { color: HighlightColor; label: string; bgColor: string }[] = [
  { color: 'yellow', label: 'Yellow', bgColor: 'var(--hl-swatch-yellow, #FFD600)' },
  { color: 'green', label: 'Green', bgColor: '#4CAF50' },
  { color: 'blue', label: 'Blue', bgColor: '#2196F3' },
  { color: 'pink', label: 'Pink', bgColor: '#E91E63' },
  { color: 'orange', label: 'Orange', bgColor: '#FF9800' },
];

export default function VerseActions({ verse, onClose, searchMarked, onClearSearchMark }: Props) {
  const { state, addBookmark, removeBookmark, addHighlight: ctxAddHighlight, updateHighlight, removeHighlight } = useApp();
  const navigate = useNavigate();
  const [showAddNote, setShowAddNote] = useState(false);

  const memorize = useMemorizeVerse({
    bookId: state.bookId, book: state.book, chapter: state.chapter, verse, version: state.version, onOpen: onClose,
  });

  const isBookmarked = state.bookmarks.some(
    b => b.bookId === state.bookId && b.chapter === state.chapter && b.verse === verse
  );

  // Match by range overlap, not exact verse equality. Multi-verse highlights
  // (created from desktop SelectionToolbar) have startVerse..endVerse spanning
  // multiple verses; tapping any verse inside that range should let the user
  // recolor / remove the existing highlight rather than stacking a duplicate.
  const existingHighlight = state.highlights.find(h => {
    if (h.bookId !== state.bookId || h.chapter !== state.chapter) return false;
    const hStart = h.startVerse ?? h.verse;
    const hEnd = h.endVerse ?? h.verse;
    return hStart <= verse && hEnd >= verse;
  });

  const toggleBookmark = async () => {
    if (isBookmarked) {
      const bm = state.bookmarks.find(b => b.bookId === state.bookId && b.chapter === state.chapter && b.verse === verse);
      if (bm) await removeBookmark(bm.id);
    } else {
      await addBookmark({
        bookId: state.bookId,
        book: state.book,
        chapter: state.chapter,
        verse,
        version: state.version,
      });
    }
    onClose();
  };

  const addHighlightFn = async (color: HighlightColor) => {
    if (existingHighlight) {
      await updateHighlight(existingHighlight.id, color);
    } else {
      await ctxAddHighlight({
        bookId: state.bookId,
        book: state.book,
        chapter: state.chapter,
        verse,
        startVerse: verse,
        endVerse: verse,
        color,
      });
    }
    onClose();
  };

  const copyVerse = () => {
    const verseText = `${state.book} ${state.chapter}:${verse} (${state.version})`;
    navigator.clipboard.writeText(verseText);
    onClose();
  };

  // Issue #46 — use the lowercase slug to match /bible/<slug>. Falls
  // back to the (capitalized) book name if no slug exists.
  const bookSlugForUrl = () => getBookSlug(state.bookId) || encodeURIComponent(state.book);

  const viewCommentary = () => {
    navigate(`/read/${bookSlugForUrl()}/${state.chapter}/commentary`);
    onClose();
  };

  const viewInsight = () => {
    navigate(`/read/${bookSlugForUrl()}/${state.chapter}/verse/${verse}/insight`);
    onClose();
  };

  if (showAddNote) {
    return (
      <AddNoteSheet
        book={state.book}
        chapter={state.chapter}
        verse={verse}
        onClose={() => { setShowAddNote(false); onClose(); }}
      />
    );
  }

  return (
    <>
      <div data-testid="verse-actions-backdrop" className="absolute inset-0 z-40 bg-foreground/20" onClick={onClose} />
      <div data-testid="verse-actions-sheet" className="verse-actions-sheet absolute inset-x-0 bottom-0 z-50 bg-card rounded-t-2xl shadow-lg border-t border-border animate-slide-up overflow-y-auto">
        {/* Drag handle */}
        <div className="flex justify-center pt-2 pb-1">
          <div className="w-8 h-1 rounded-full bg-muted-foreground/30" />
        </div>
        <div className="flex items-center justify-between px-4 py-2 border-b border-border">
          <h3 className="font-semibold text-foreground text-[15px]">
            {state.book} {state.chapter}:{verse}
          </h3>
          <button onClick={onClose} data-testid="verse-actions-close" className="p-2 rounded-full hover:bg-secondary">
            <X size={18} />
          </button>
        </div>

        <div className={`grid ${memorize.enabled ? 'grid-cols-4' : 'grid-cols-3'} gap-1 p-3`}>
          <button onClick={toggleBookmark} data-testid="verse-action-bookmark" className="flex flex-col items-center gap-1 py-2.5 rounded-lg hover:bg-secondary transition-colors">
            <Bookmark size={20} className={isBookmarked ? 'fill-accent text-accent' : 'text-foreground'} />
            <span className="text-[11px] text-muted-foreground">{isBookmarked ? 'Unbookmark' : 'Bookmark'}</span>
          </button>
          <button onClick={() => setShowAddNote(true)} data-testid="verse-action-note" className="flex flex-col items-center gap-1 py-2.5 rounded-lg hover:bg-secondary transition-colors">
            <StickyNote size={20} className="text-foreground" />
            <span className="text-[11px] text-muted-foreground">Note</span>
          </button>
          <button onClick={copyVerse} data-testid="verse-action-copy" className="flex flex-col items-center gap-1 py-2.5 rounded-lg hover:bg-secondary transition-colors">
            <Copy size={20} className="text-foreground" />
            <span className="text-[11px] text-muted-foreground">Copy</span>
          </button>
          <button onClick={viewCommentary} data-testid="verse-action-commentary" className="flex flex-col items-center gap-1 py-2.5 rounded-lg hover:bg-secondary transition-colors">
            <BookOpen size={20} className="text-foreground" />
            <span className="text-[11px] text-muted-foreground">Commentary</span>
          </button>
          <button onClick={viewInsight} data-testid="verse-action-insight" className="flex flex-col items-center gap-1 py-2.5 rounded-lg hover:bg-secondary transition-colors">
            <Lightbulb size={20} className="text-foreground" />
            <span className="text-[11px] text-muted-foreground">Insight</span>
          </button>
          <button
            onClick={() => addHighlightFn(existingHighlight?.color ?? 'yellow')}
            data-testid="verse-action-highlight"
            className="flex flex-col items-center gap-1 py-2.5 rounded-lg hover:bg-secondary transition-colors"
          >
            <Highlighter size={20} className="text-foreground" />
            <span className="text-[11px] text-muted-foreground">Highlight</span>
          </button>
          {memorize.enabled && (
            <button onClick={memorize.onClick} data-testid="memorize-button" className="flex flex-col items-center gap-1 py-2.5 rounded-lg hover:bg-secondary transition-colors">
              {memorize.memorized ? <Check size={20} className="text-foreground" /> : <BookHeart size={20} className="text-foreground" />}
              <span className="text-[11px] text-muted-foreground" aria-live="polite">{memorize.label}</span>
            </button>
          )}
        </div>

        <div className="flex items-center flex-wrap gap-2 px-4 pb-4 pt-1">
          <span className="text-[11px] text-muted-foreground mr-1">Color:</span>
          {HIGHLIGHT_COLORS.map(c => (
            // 44×44 hit area satisfies Apple HIG; visual swatch stays 32px.
            <button
              key={c.color}
              onClick={() => addHighlightFn(c.color)}
              data-testid={`color-button-${c.color}`}
              className="w-11 h-11 flex items-center justify-center rounded-full transition-all hover:scale-110"
              title={c.label}
              aria-label={c.label}
            >
              <span
                className={`block w-8 h-8 rounded-full border-2 ${
                  existingHighlight?.color === c.color ? 'border-accent' : 'border-transparent'
                }`}
                style={{ backgroundColor: c.bgColor }}
              />
            </button>
          ))}
          {(existingHighlight || searchMarked) && (
            <button
              onClick={async () => {
                if (existingHighlight) await removeHighlight(existingHighlight.id);
                if (searchMarked) onClearSearchMark?.();
                onClose();
              }}
              data-testid="verse-action-remove-highlight"
              className="text-[11px] text-destructive ml-auto"
            >
              Remove
            </button>
          )}
        </div>
      </div>
    </>
  );
}
