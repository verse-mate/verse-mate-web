import { useEffect, useMemo, useState } from 'react';
import { useApp } from '@/contexts/AppContext';
import { useNavigate } from 'react-router-dom';
import { Highlighter, ChevronRight } from 'lucide-react';
import { EmptyState, SectionLabel, Switch } from '@/components/PageParts';
import ScreenHeader from '@/components/ScreenHeader';
import {
  fetchEnabledThemeIds,
  fetchHighlightThemes,
  setThemeEnabled,
  type HighlightTheme,
} from '@/services/bibleService';
import { vmTokens } from '@/styles/themeStyles';
import { highlightAllIds } from '@/lib/highlights/highlightAll';

export default function HighlightsScreen() {
  const { state, dispatch } = useApp();
  const navigate = useNavigate();
  const [themes, setThemes] = useState<HighlightTheme[]>([]);
  const [enabledThemes, setEnabledThemes] = useState<Set<number>>(new Set());

  useEffect(() => {
    fetchHighlightThemes()
      .then(setThemes)
      .catch(() => setThemes([]));

    if (state.isSignedIn) {
      fetchEnabledThemeIds()
        .then(setEnabledThemes)
        .catch(() => undefined);
    }
  }, [state.isSignedIn]);

  const groupedHighlights = useMemo(() => {
    const groups = new Map<string, { book: string; bookId: number; chapter: number; count: number }>();
    // "All in <book>" highlights (every "light" in Genesis) are a study layer
    // over the text, not the reader's own highlights: leave them out here.
    const fromHighlightAll = highlightAllIds(state.highlights);
    for (const h of state.highlights) {
      if (fromHighlightAll.has(h.id)) continue;
      const key = `${h.bookId}:${h.chapter}`;
      const existing = groups.get(key);
      if (existing) existing.count += 1;
      else
        groups.set(key, {
          book: h.book,
          bookId: h.bookId,
          chapter: h.chapter,
          count: 1,
        });
    }
    return Array.from(groups.values());
  }, [state.highlights]);

  const openChapter = (bookName: string, chapter: number, bookId: number) => {
    dispatch({ type: 'SET_PASSAGE', book: bookName, chapter, bookId });
    navigate('/read');
  };

  const toggleTheme = async (themeId: number) => {
    if (!state.isSignedIn) return;
    const next = new Set(enabledThemes);
    const newState = !next.has(themeId);
    if (newState) next.add(themeId);
    else next.delete(themeId);
    setEnabledThemes(next);
    try {
      await setThemeEnabled(themeId, newState);
    } catch {
      setEnabledThemes(enabledThemes);
    }
  };

  const toggleAllThemes = async (enable: boolean) => {
    if (!state.isSignedIn) return;
    const next = enable ? new Set(themes.map(t => t.theme_id)) : new Set<number>();
    setEnabledThemes(next);
    for (const t of themes) {
      setThemeEnabled(t.theme_id, enable).catch(() => undefined);
    }
  };

  const allOn = themes.length > 0 && enabledThemes.size === themes.length;

  const colorDot: Record<string, string> = {
    yellow: 'bg-yellow-400',
    green: 'bg-green-400',
    blue: 'bg-blue-400',
    pink: 'bg-pink-400',
    purple: 'bg-purple-400',
    orange: 'bg-orange-400',
    red: 'bg-red-400',
    teal: 'bg-teal-400',
    brown: 'bg-amber-700',
  };

  return (
    <div className="flex flex-col h-full" style={{ backgroundColor: vmTokens.commentaryBg }}>
      <ScreenHeader title="Highlights" onBack={() => navigate('/menu')} backTestId="highlights-back-button" />

      <div data-testid="highlights-list" className="page-body">
        <section className="page-section">
          <SectionLabel>My Highlights</SectionLabel>
          {groupedHighlights.length === 0 ? (
            <EmptyState
              testId="highlights-empty-state"
              icon={<Highlighter size={64} strokeWidth={1.25} />}
              title="No highlights yet"
              text="Start highlighting verses to see them here."
            />
          ) : (
            <div className="list-cards">
              {groupedHighlights.map(g => (
                <button
                  type="button"
                  key={`${g.bookId}:${g.chapter}`}
                  onClick={() => openChapter(g.book, g.chapter, g.bookId)}
                  data-testid={`chapter-group-${g.bookId}-${g.chapter}`}
                  className="list-card"
                >
                  <Highlighter size={24} color={vmTokens.goldText} strokeWidth={1.5} />
                  <span className="flex-1 min-w-0">
                    {g.book} {g.chapter}
                  </span>
                  <span className="count-tag">{g.count}</span>
                  <ChevronRight size={20} color={vmTokens.textSecondary} />
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="page-section">
          <SectionLabel>Auto-Highlights</SectionLabel>
          <div className="list-cards">
            <p className="info-card">
              Auto-generated highlights help identify key verses, promises, commands, and more
              throughout the Bible. Toggle themes on or off to customize which highlights you see.
            </p>

            <ThemeCard
              title="Enable All Auto-Highlights"
              text="Turn all auto-generated highlights on or off"
              value={allOn}
              onChange={toggleAllThemes}
            />

            {/* Jesus's Words (red-letter). Purely client-side — backed by the
                shared redLetterVerses dataset, so it works for guests too and
                is independent of the sign-in-gated API themes above. */}
            <ThemeCard
              testId="red-letter-card"
              dot={colorDot.red}
              title="Jesus's Words"
              text="Show every verse spoken by Jesus in red (red-letter)"
              value={state.settings.redLetter}
              onChange={v => dispatch({ type: 'UPDATE_SETTINGS', settings: { redLetter: v } })}
            />

            {themes.length === 0 ? (
              <p className="py-4 text-center text-[14px]" style={{ color: vmTokens.textTertiary }}>
                Loading themes...
              </p>
            ) : (
              themes.map(t => (
                <ThemeCard
                  key={t.theme_id}
                  dot={colorDot[t.color] || 'bg-gray-400'}
                  title={t.name}
                  text={t.description}
                  value={enabledThemes.has(t.theme_id)}
                  onChange={() => toggleTheme(t.theme_id)}
                />
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

function ThemeCard({
  title,
  text,
  dot,
  value,
  onChange,
  testId,
}: {
  title: string;
  text?: string | null;
  /** Colour class of the round swatch in front of the title. */
  dot?: string;
  value: boolean;
  onChange: (v: boolean) => void;
  testId?: string;
}) {
  return (
    <div className="info-card" data-testid={testId}>
      <div className="info-card-row">
        <p className="info-card-title">
          {dot && <span className={`info-card-dot ${dot}`} />}
          {title}
        </p>
        <Switch value={value} onChange={onChange} label={title} />
      </div>
      {text && <p className="info-card-text">{text}</p>}
    </div>
  );
}
