import { createContext, useCallback, useContext } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { METHODS, type Method } from '@/lib/memorize/progress';

/** Where the reader is in Memorize: the list, one verse, or one practice step. */
export interface MemorizeView {
  itemId?: string;
  method?: Method;
}

interface MemorizeNav {
  view: MemorizeView;
  go: (view: MemorizeView) => void;
}

/**
 * Provided by the split view, where Memorize lives in the right panel beside
 * the Bible and has no URL of its own (like Bookmarks and Notes there). Without
 * it, Memorize is the full-screen /memorize pages.
 */
export const MemorizeNavContext = createContext<MemorizeNav | null>(null);

export function useMemorizeNav(isRightPanel: boolean): MemorizeNav {
  const panel = useContext(MemorizeNavContext);
  const navigate = useNavigate();
  const params = useParams<{ itemId?: string; method?: string }>();
  const go = useCallback(
    ({ itemId, method }: MemorizeView) =>
      navigate(['/memorize', itemId, method].filter(Boolean).join('/'), { replace: !!params.method && !!method }),
    [navigate, params.method],
  );
  if (panel && isRightPanel) return panel;
  return { view: { itemId: params.itemId, method: METHODS.find(m => m === params.method) }, go };
}

/** Opens a verse's Memorize page from the reader: in the right panel if there is one. */
export function useOpenMemorize(): (itemId: string) => void {
  const panel = useContext(MemorizeNavContext);
  const navigate = useNavigate();
  return itemId => (panel ? panel.go({ itemId }) : navigate(`/memorize/${itemId}`));
}
