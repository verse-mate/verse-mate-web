import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import ScreenHeader from '@/components/ScreenHeader';
import VerseInsightSheet from '@/components/VerseInsightSheet';
import { TABS, type Tab } from '@/components/memorize/labels';
import ListView from '@/components/memorize/ListView';
import PracticeView from '@/components/memorize/PracticeView';
import VerseView from '@/components/memorize/VerseView';
import { useMemorizeNav } from '@/contexts/MemorizeNavContext';
import { useRightPanel } from '@/contexts/RightPanelContext';
import { useMemorize } from '@/hooks/useMemorize';
import { useMemorizeEnabled } from '@/lib/featureFlags';
import { syncMemorize } from '@/lib/memorize/sync';
import { isUnlocked, mainVerses, reference } from '@/lib/memorize/progress';
import { vmTokens } from '@/styles/themeStyles';
import '@/components/memorize/memorize.css';

/** Memorize: the list of verses, one verse's page, and its practice steps. */
export default function MemorizeScreen() {
  const navigate = useNavigate();
  const rightPanel = useRightPanel();
  const inPanel = !!rightPanel?.isRightPanel;
  const { view, go } = useMemorizeNav(inPanel);
  const memorize = useMemorize();
  const enabled = useMemorizeEnabled();
  const item = memorize.items.find(i => i.id === view.itemId);
  const method = item && view.method && isUnlocked(item, view.method) ? view.method : undefined;

  // Kept here so that coming back from a verse returns to the tab it was opened from.
  const [tab, setTab] = useState<Tab>('add');

  // Verse Insight opens over the verse's page, so closing it leaves the reader there.
  const [explaining, setExplaining] = useState(false);

  // Opening Memorize fetches the account's list, so a verse added in the app is here at once.
  useEffect(() => {
    void syncMemorize();
  }, []);

  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [item?.id, method]);

  const back = () => {
    if (method) go({ itemId: item?.id });
    else if (item) go({});
    else navigate('/menu');
  };

  return (
    <div className="memorize-root relative flex flex-col h-full" style={{ backgroundColor: vmTokens.commentaryBg }}>
      <ScreenHeader title="Memorize" onBack={back} backTestId="memorize-back-button" />
      <div ref={scrollRef} style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
        <div className="mz-page" data-testid="memorize-screen">
          {/* In the right panel ScreenHeader draws nothing and the panel's own
              arrow closes it, so the way up a level lives here. */}
          {inPanel && item && (
            <button className="mz-back" onClick={back} data-testid="memorize-panel-back">
              <ArrowLeft size={16} /> {method ? reference(item) : TABS[tab]}
            </button>
          )}
          {!enabled ? (
            <p className="mz-muted" role="status" data-testid="memorize-off">
              Memorize isn't available right now.
            </p>
          ) : item && !item.text ? (
            // Added on another device: its text is fetched in its Bible version.
            <p className="mz-muted" role="status" data-testid="memorize-verse-loading">
              Loading {reference(item)}…
            </p>
          ) : item && method ? (
            <PracticeView
              key={`${item.id}:${method}`}
              item={item}
              method={method}
              memorize={memorize}
              onMethod={next => go({ itemId: item.id, method: next })}
              onDone={() => go({ itemId: item.id })}
            />
          ) : item ? (
            <VerseView
              item={item}
              memorize={memorize}
              onMethod={next => go({ itemId: item.id, method: next })}
              onOpenItem={itemId => go({ itemId })}
              onRemoved={() => go({})}
              onExplain={() => setExplaining(true)}
            />
          ) : (
            <ListView tab={tab} onTab={setTab} memorize={memorize} onOpenItem={itemId => go({ itemId })} />
          )}
        </div>
      </div>
      {explaining && item && (
        <VerseInsightSheet
          bookId={item.bookId}
          book={item.book}
          chapter={item.chapter}
          verse={mainVerses(item)[0]}
          version={item.version}
          onClose={() => setExplaining(false)}
        />
      )}
    </div>
  );
}
