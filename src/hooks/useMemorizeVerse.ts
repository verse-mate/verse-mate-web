import { toast } from 'sonner';
import { useOpenMemorize } from '@/contexts/MemorizeNavContext';
import { useMemorize } from '@/hooks/useMemorize';
import { useMemorizeEnabled } from '@/lib/featureFlags';
import { findSaved, isMemorized } from '@/lib/memorize/progress';
import { fetchPassageText } from '@/services/bibleService';

interface Verse {
  bookId: number;
  book: string;
  chapter: number;
  verse: number;
  version: string;
  /** Called as the verse's Memorize page opens, so the sheet can close. */
  onOpen: () => void;
}

/**
 * The Memorize action on a verse. It puts the verse on the list; once it is
 * there, the same button opens it where the reader left off.
 */
export function useMemorizeVerse({ bookId, book, chapter, verse, version, onOpen }: Verse) {
  const enabled = useMemorizeEnabled();
  const { items, add } = useMemorize();
  const openMemorize = useOpenMemorize();
  const ref = { version, bookId, book, chapter, verseStart: verse, verseEnd: verse };
  const listed = findSaved(items, ref);

  const onClick = async () => {
    if (listed) {
      onOpen();
      openMemorize(listed.id);
      return;
    }
    const text = await fetchPassageText(bookId, book, chapter, verse, verse, version);
    if (!text) {
      toast.error("The verse couldn't be loaded. Check your connection and try again.");
      return;
    }
    add(ref, text, 'reader');
  };

  const memorized = !!listed && isMemorized(listed);
  /** enabled is false when the memorize flag is off: the action is not shown. */
  return { enabled, memorized, label: memorized ? 'Learned' : listed ? 'Practice' : 'Memorize', onClick };
}
