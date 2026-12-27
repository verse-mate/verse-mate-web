import { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import type { useMemorize } from '@/hooks/useMemorize';
import {
  isDue, isMemorized, METHOD_LABELS, METHODS, nextMethod, reference, upNext, type MemorizeItem,
} from '@/lib/memorize/progress';
import AddVerses from './AddVerses';
import { dayLabel, times } from './labels';

interface Props {
  memorize: ReturnType<typeof useMemorize>;
  onOpenItem: (itemId: string) => void;
  onLeave: () => void;
}

const TABS = { mine: 'My verses', add: 'Add a verse' } as const;
type Tab = keyof typeof TABS;

const rightCount = (item: MemorizeItem) => METHODS.reduce((sum, m) => sum + item.right[m], 0);

function status(item: MemorizeItem): string {
  const right = rightCount(item);
  if (isMemorized(item)) return `Right ${times(right)} · Refresh ${dayLabel(item.nextRefresh ?? '')}`;
  const untouched = item.step === 0 && right === 0 && !item.misses.blanks && !item.drafts.blanks;
  return `Step ${item.step + 1} of ${METHODS.length} · ${untouched ? 'Not started' : `Right ${times(right)}`}`;
}

export default function ListView({ memorize, onOpenItem, onLeave }: Props) {
  const { items } = memorize;
  const [tab, setTab] = useState<Tab>(items.length > 0 ? 'mine' : 'add');

  return (
    <div data-testid="memorize-list">
      <div className="mz-tabs" role="group" aria-label="Memorize">
        {(Object.keys(TABS) as Tab[]).map(t => (
          <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)} data-testid={`memorize-tab-${t}`}>
            {TABS[t]}
          </button>
        ))}
      </div>
      {tab === 'add' ? (
        <AddVerses memorize={memorize} onOpenItem={onOpenItem} onLeave={onLeave} />
      ) : (
        <MyVerses items={items} onOpenItem={onOpenItem} />
      )}
    </div>
  );
}

function MyVerses({ items, onOpenItem }: { items: MemorizeItem[]; onOpenItem: (itemId: string) => void }) {
  const next = upNext(items);
  const learning = items.filter(i => !isMemorized(i)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const memorized = items
    .filter(isMemorized)
    .sort((a, b) => (a.nextRefresh ?? '').localeCompare(b.nextRefresh ?? ''));

  if (items.length === 0)
    return (
      <p className="mz-muted" data-testid="memorize-no-verses">
        No verses yet. Choose your first under “Add a verse”.
      </p>
    );

  return (
    <>
      {next && (
        <div className="mz-card mz-card--next mz-row" data-testid="memorize-up-next">
          <div className="mz-grow">
            <p className="mz-muted">Up next</p>
            <h2>{reference(next)}</h2>
            <p className="mz-muted">
              {isDue(next)
                ? 'Due for a refresh'
                : `Step ${next.step + 1} of ${METHODS.length}: ${METHOD_LABELS[nextMethod(next)]}`}
            </p>
          </div>
          <button className="mz-btn mz-btn--main" onClick={() => onOpenItem(next.id)}>
            {isDue(next) ? 'Refresh' : next.step > 0 ? 'Continue' : 'Start'}
          </button>
        </div>
      )}
      <Section title="Learning" items={learning} short={4} onOpenItem={onOpenItem} />
      <Section title="Memorized" items={memorized} short={3} onOpenItem={onOpenItem} />
      <p className="mz-muted" style={{ marginTop: 28 }}>
        Your verses are saved in this browser only. Clearing its data or changing devices loses them.
      </p>
    </>
  );
}

/** One group of verses, cut to `short` rows until the reader asks for the rest. */
function Section({ title, items, short, onOpenItem }: {
  title: string;
  items: MemorizeItem[];
  short: number;
  onOpenItem: (itemId: string) => void;
}) {
  const { state } = useApp();
  const [all, setAll] = useState(false);
  if (items.length === 0) return null;
  // A button that reveals one row takes the room of the row itself.
  const cut = !all && items.length > short + 1;

  return (
    <section aria-label={title} data-testid={`memorize-section-${title.toLowerCase()}`}>
      <h3>{title} <span className="mz-muted">{items.length}</span></h3>
      <div className="mz-group">
        {(cut ? items.slice(0, short) : items).map(item => (
          <button key={item.id} className="mz-item mz-row" onClick={() => onOpenItem(item.id)} data-testid="memorize-item">
            <span className="mz-grow">
              <span className="mz-ref">
                {reference(item)}
                {item.version !== state.version && <span className="mz-muted"> {item.version}</span>}
              </span>
              <span className="mz-muted mz-line">{status(item)}</span>
            </span>
            <ChevronRight size={18} className="mz-chevron" />
          </button>
        ))}
        {cut && (
          <button className="mz-item mz-more" onClick={() => setAll(true)}>
            Show all {items.length} <ChevronDown size={16} />
          </button>
        )}
      </div>
    </section>
  );
}
