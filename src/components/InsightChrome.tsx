/**
 * The phone chrome every reading surface wears: a 56px bar whose left slot
 * names what you're looking at, a Bible / Insight toggle on the right, and a
 * centred pill group naming the view.
 *
 * The Bible reader established it, Topics copied it by hand, and the Jesus tab
 * grew a back-arrow header with underline tabs instead — three surfaces, two
 * answers. It lives here so the copies can't drift again.
 *
 * Desktop doesn't use any of this: at ≥768px `DesktopLayout` owns the chrome
 * and these screens render only their content pane.
 */

import { useEffect, useRef } from 'react';
import { ChevronDown, Menu } from 'lucide-react';
import { useNavigate } from 'react-router-dom';


/** The Bible / Insight toggle's two states. */
type View = 'bible' | 'insight';

export interface PillTab<T extends string = string> {
  id: T;
  label: string;
}

/**
 * The top bar of every reading page, as in the mobile app: the title with its
 * picker chevron (and the Bible version under it), the Bible / Insight switch
 * and the menu.
 */
export function InsightHeader({
  title,
  subtitle,
  onTitleClick,
  titleTestId,
  view = 'insight',
  onBible,
  onInsight,
  className = '',
}: {
  title: string;
  /** Small line under the title: the Bible version */
  subtitle?: string;
  onTitleClick: () => void;
  titleTestId: string;
  view?: View;
  onBible?: () => void;
  onInsight?: () => void;
  className?: string;
}) {
  const navigate = useNavigate();

  return (
    <header className={`read-header safe-top ${className}`} data-nosnippet>
      <div className="read-header-row">
        <button onClick={onTitleClick} data-testid={titleTestId} className="read-header-title">
          <span className="read-header-name">
            <span>{title}</span>
            <ChevronDown size={16} strokeWidth={2} />
          </span>
          {subtitle && <span className="read-header-sub">{subtitle}</span>}
        </button>
        <div className="read-header-right">
          <div className="read-switch">
            <button
              aria-label="Bible"
              data-testid="bible-view-icon"
              className={`pill ${view === 'bible' ? 'active' : ''}`}
              onClick={onBible}
            >
              Bible
            </button>
            <button
              aria-label="Insight"
              data-testid="commentary-view-icon"
              className={`pill ${view === 'insight' ? 'active' : ''}`}
              onClick={onInsight}
            >
              Insight
            </button>
          </div>
          <button
            onClick={() => navigate('/menu')}
            aria-label="Open menu"
            data-testid="hamburger-menu-button"
            className="read-header-menu"
          >
            <Menu size={24} strokeWidth={1.75} />
          </button>
        </div>
      </div>
    </header>
  );
}

/**
 * The row of tabs under the bar. It fills the page width; a surface with more
 * views than fit (a Jesus event has five) scrolls sideways inside the track.
 */
export function PillTabs<T extends string>({
  tabs,
  active,
  onSelect,
  testIdPrefix,
  ariaLabel,
  containerTestId,
}: {
  tabs: readonly PillTab<T>[];
  active: T;
  onSelect: (id: T) => void;
  testIdPrefix: string;
  ariaLabel: string;
  containerTestId?: string;
}) {
  const trackRef = useRef<HTMLDivElement>(null);

  // Keep the selected pill on screen when the group is wider than the phone —
  // otherwise selecting the last tab leaves the highlight scrolled out of view.
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    track.querySelector('[aria-selected="true"]')?.scrollIntoView({
      block: 'nearest',
      inline: 'nearest',
    });
  }, [active]);

  return (
    <div className="page-tabs">
      <div
        ref={trackRef}
        role="tablist"
        aria-label={ariaLabel}
        data-testid={containerTestId}
        className="pill-group"
      >
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={active === t.id}
            tabIndex={active === t.id ? 0 : -1}
            onClick={() => onSelect(t.id)}
            data-testid={`${testIdPrefix}${t.id}`}
            className={`pill ${active === t.id ? 'active' : ''}`}
          >
            {t.label}
          </button>
        ))}
      </div>
    </div>
  );
}
