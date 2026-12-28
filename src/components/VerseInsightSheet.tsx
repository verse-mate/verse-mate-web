import { useState, useEffect, useRef } from 'react';
import { fetchVerseInsights, fetchChapter, fetchChapterById } from '@/services/bibleService';
import { VerseInsight, Chapter, BibleVersion } from '@/services/types';
import { Bookmark, BookHeart, Check, ChevronLeft, ChevronRight, Copy } from 'lucide-react';
import MarkdownBlock from '@/components/MarkdownBlock';
import { useApp } from '@/contexts/AppContext';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { OVERLAY_MODAL_WIDTH, OVERLAY_MODAL_MAX_HEIGHT } from '@/constants/overlayModal';
import ShareIcon from '@/components/ShareIcon';
import { DrawerActionButton, DrawerHeader } from '@/components/ui/drawer-parts';
import { buildVerseUrl } from '@/lib/bibleSearch/verseLinks';
import { useMemorizeVerse } from '@/hooks/useMemorizeVerse';

interface Props {
  book: string;
  chapter: number;
  verse: number;
  version: BibleVersion;
  /**
   * The book the verse belongs to, when the opener knows it. The reader's own
   * `state.bookId` is only right when the sheet was opened from the chapter
   * being read — a Jesus passage opens the sheet on whatever book that passage
   * cites, and a highlight saved against the reader's book would land on the
   * wrong verse entirely.
   */
  bookId?: number;
  onClose: () => void;
}

const ICON = { size: 20, strokeWidth: 1.5 };

/** In quote marks, without doubling the ones a verse already opens or closes with. */
const quoteScripture = (text: string) =>
  `${/^[“"]/.test(text) ? '' : '“'}${text}${/[”"]$/.test(text) ? '' : '”'}`;

/**
 * Strip the first heading + first blockquote from the API markdown
 * since we already show the verse reference and text at the top.
 */
function stripDuplicateVerse(text: string): string {
  let result = text;
  // Remove first heading line (e.g. "Genesis 1:6" or "# Genesis 1:6").
  // The book name is `.+?` (any non-newline run), NOT `\S+` (a single token):
  // numbered books like "1 Kings 2:4" or multi-word names like "Song of
  // Solomon 1:1" would otherwise leave the heading — and the blockquote that
  // follows — unstripped, repeating the verse inside the summary box. Mirrors
  // the proven heading pattern in bibleService's splitBylineByVerse.
  result = result.replace(/^#*\s*.+?\s+\d+:\d+\s*\n?/, '');
  // Remove first blockquote block (the verse text)
  result = result.replace(/^>\s*.*(?:\n>\s*.*)*\n?/, '').trimStart();
  // The sheet has its own "Analysis" label above the text.
  return result.replace(/^#+\s*Summary\s*\n+/i, '');
}

/**
 * Drop the bare-bones markdown the API returns (#, **bold**, *italic*, >)
 * so the clipboard payload reads as plain prose on the recipient side.
 */
function stripInsightMarkdown(text: string): string {
  return text
    .replace(/^#+\s*/gm, '')
    .replace(/^>\s?/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .trim();
}

export default function VerseInsightSheet({
  book,
  chapter,
  verse,
  version,
  bookId,
  onClose,
}: Props) {
  const { state, addHighlight } = useApp();
  const resolvedBookId = bookId || state.bookId;
  // When the mobile layout is reached by zooming a desktop browser (fine
  // pointer, below the 768px split-view breakpoint), present the sheet as a
  // centered, size-capped modal — consistent with the Search modal — instead
  // of a tall bottom sheet that balloons to near full-screen at high zoom.
  // Real touch phones (coarse pointer) keep the bottom sheet; the desktop /
  // tablet split view (≥768px) keeps its anchored sheet (see index.css).
  const hasFinePointer = useMediaQuery('(pointer: fine)');
  const isSplitWidth = useMediaQuery('(min-width: 768px)');
  const asModal = hasFinePointer && !isSplitWidth;
  const [insights, setInsights] = useState<VerseInsight[]>([]);
  const [chapterData, setChapterData] = useState<Chapter | null>(null);
  const [currentVerse, setCurrentVerse] = useState<number>(verse);
  const [copiedAt, setCopiedAt] = useState<number>(0);
  const [savedAt, setSavedAt] = useState<number>(0);
  const [actionError, setActionError] = useState<string | null>(null);
  // Swipe-down-to-dismiss state. The drag is captured on the top "header"
  // region only (drag handle, title, stepper, quoted verse). The scrollable
  // content area below uses native scroll without competing for touches.
  const [dragOffset, setDragOffset] = useState(0);
  const dragStartYRef = useRef<number | null>(null);
  const SWIPE_DISMISS_THRESHOLD_PX = 100;

  const handleDragStart = (e: React.PointerEvent) => {
    dragStartYRef.current = e.clientY;
    setDragOffset(0);
  };
  const handleDragMove = (e: React.PointerEvent) => {
    if (dragStartYRef.current === null) return;
    const dy = e.clientY - dragStartYRef.current;
    setDragOffset(Math.max(0, dy));
  };
  const handleDragEnd = () => {
    if (dragStartYRef.current === null) return;
    const offset = dragOffset;
    dragStartYRef.current = null;
    if (offset > SWIPE_DISMISS_THRESHOLD_PX) {
      onClose();
    } else {
      setDragOffset(0);
    }
  };

  useEffect(() => {
    fetchVerseInsights(book, chapter, bookId).then(setInsights);
    const chapterPromise = bookId
      ? fetchChapterById(bookId, book, chapter, version)
      : fetchChapter(book, chapter, version);
    chapterPromise.then(setChapterData);
  }, [book, bookId, chapter, version]);

  useEffect(() => {
    setCurrentVerse(verse);
  }, [verse]);

  const insight = insights.find(i => i.verse === currentVerse);
  const verseText =
    chapterData?.verses.find(v => v.number === currentVerse)?.text || '';
  const maxVerse = chapterData?.verses.length || 1;

  const step = (delta: number) => {
    const next = currentVerse + delta;
    if (next >= 1 && next <= maxVerse) setCurrentVerse(next);
  };

  const quoteText = verseText
    ? `"${verseText}" — ${book} ${chapter}:${currentVerse}`
    : `${book} ${chapter}:${currentVerse}`;

  // Plain-text payload for Copy / Share: include the verse AND the insight
  // body (markdown stripped) AND the cross-references. The verse alone
  // wasn't useful when sharing the insight panel.
  const insightCopyText = (() => {
    if (!insight) return quoteText;
    const body = stripInsightMarkdown(stripDuplicateVerse(insight.historicalContext));
    const refs = insight.crossReferences.length
      ? `\n\nCross references: ${insight.crossReferences.join(', ')}`
      : '';
    return `${quoteText}\n\n${body}${refs}`;
  })();

  const handleCopy = async () => {
    setActionError(null);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(insightCopyText);
      } else {
        const ta = document.createElement('textarea');
        ta.value = insightCopyText;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopiedAt(Date.now());
      setTimeout(() => setCopiedAt(0), 1500);
    } catch {
      setActionError('Copy failed — clipboard not available here');
    }
  };

  const handleShare = async () => {
    setActionError(null);
    const verseUrl = bookId && buildVerseUrl(bookId, chapter, { start: currentVerse, insight: true });
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${book} ${chapter}:${currentVerse}`,
          text: insightCopyText,
          // Opened outside the reader, the page's own address is not this verse's.
          url: verseUrl ? window.location.origin + verseUrl : window.location.href,
        });
      } else {
        await handleCopy();
      }
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        setActionError('Share failed');
      }
    }
  };

  const memorize = useMemorizeVerse({
    bookId: resolvedBookId, book, chapter, verse: currentVerse, version, onOpen: onClose,
  });

  const handleSaveHighlight = async () => {
    setActionError(null);
    if (!state.isSignedIn) {
      setActionError('Sign in to save highlights');
      return;
    }
    try {
      await addHighlight({
        bookId: resolvedBookId,
        book,
        chapter,
        verse: currentVerse,
        startVerse: currentVerse,
        endVerse: currentVerse,
        color: 'yellow',
      });
      setSavedAt(Date.now());
      setTimeout(() => setSavedAt(0), 1500);
    } catch {
      setActionError('Save failed — please try again');
    }
  };

  return (
    <>
      {/* Backdrop */}
      <div
        className="dr-backdrop absolute inset-0 z-40 animate-fade-in"
        onClick={onClose}
      />
      {/* Sheet — slides up from bottom; narrower on desktop. In the zoomed-in
          mobile case it becomes a centered, size-capped modal instead. */}
      <div
        className={
          asModal
            ? 'verse-insight-sheet verse-insight-sheet--modal dr-surface dr-surface--floating absolute z-50'
            : 'verse-insight-sheet dr-surface absolute inset-x-0 bottom-0 z-50 animate-slide-up'
        }
        style={
          asModal
            ? {
                left: '50%',
                top: '50%',
                width: OVERLAY_MODAL_WIDTH,
                maxHeight: OVERLAY_MODAL_MAX_HEIGHT,
                transform: `translate(-50%, calc(-50% + ${dragOffset}px))`,
                transition: dragStartYRef.current === null ? 'transform 0.2s ease' : 'none',
              }
            : {
                // As tall as its content, up to the mobile app's share of the screen.
                maxHeight: 'max(85%, min(100%, 560px))',
                transform: dragOffset > 0 ? `translateY(${dragOffset}px)` : undefined,
                transition: dragStartYRef.current === null ? 'transform 0.2s ease' : 'none',
              }
        }
        role="dialog"
        aria-label="Verse Insight"
      >
        <DrawerHeader
          title="Verse Insight"
          onClose={onClose}
          onPointerDown={handleDragStart}
          onPointerMove={handleDragMove}
          onPointerUp={handleDragEnd}
          onPointerCancel={handleDragEnd}
        />

        <div className="dr-body">
          <div className="dr-title-row">
            <h3>{book} {chapter}:{currentVerse}</h3>
            <button className="dr-round" aria-label="Previous verse" disabled={currentVerse <= 1} onClick={() => step(-1)}>
              <ChevronLeft size={20} strokeWidth={1.75} />
            </button>
            <button className="dr-round" aria-label="Next verse" disabled={currentVerse >= maxVerse} onClick={() => step(1)}>
              <ChevronRight size={20} strokeWidth={1.75} />
            </button>
          </div>
          {verseText && <p className="dr-quote">{quoteScripture(verseText)}</p>}
          {insight ? (
            <>
              <p className="dr-label">Analysis</p>
              <div className="dr-text">
                <MarkdownBlock text={stripDuplicateVerse(insight.historicalContext)} />
              </div>
            </>
          ) : (
            <p style={{ padding: '24px 0', textAlign: 'center', color: 'var(--dr-text-2)' }}>
              No specific insight available for this verse.
            </p>
          )}
        </div>

        <div className="dr-actions">
          <div className="dr-actions-row">
            <DrawerActionButton
              icon={copiedAt ? <Check {...ICON} /> : <Copy {...ICON} />}
              label={copiedAt ? 'Copied' : 'Copy'}
              onClick={handleCopy}
            />
            <DrawerActionButton icon={<ShareIcon size={20} />} label="Share" onClick={handleShare} />
            <DrawerActionButton
              icon={savedAt ? <Check {...ICON} /> : <Bookmark {...ICON} />}
              label={savedAt ? 'Saved' : 'Save'}
              onClick={handleSaveHighlight}
            />
            {memorize.enabled && (
              <DrawerActionButton
                icon={memorize.memorized ? <Check {...ICON} /> : <BookHeart {...ICON} />}
                label={memorize.label}
                onClick={memorize.onClick}
                data-testid="memorize-button"
              />
            )}
          </div>
          {actionError && <p role="alert" className="dr-error">{actionError}</p>}
        </div>
      </div>
    </>
  );
}
