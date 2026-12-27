import { useState } from 'react';
import { Brain, Check } from 'lucide-react';
import { useOpenMemorize } from '@/contexts/MemorizeNavContext';
import { useMemorize } from '@/hooks/useMemorize';
import { fetchPassageText } from '@/services/bibleService';
import './memorize.css';

interface Props {
  bookId: number;
  book: string;
  chapter: number;
  verse: number;
  version: string;
  /** Called as the verse's Memorize page opens, so the sheet can close. */
  onOpen: () => void;
}

/**
 * Puts a verse on the Memorize list. Once it is there, the same button opens
 * the verse where the reader left off.
 */
export default function MemorizeButton({ bookId, book, chapter, verse, version, onOpen }: Props) {
  const { items, add } = useMemorize();
  const openMemorize = useOpenMemorize();
  const [failedVerse, setFailedVerse] = useState<number | null>(null);
  const listed = items.find(
    i =>
      i.version === version && i.bookId === bookId && i.chapter === chapter && i.verseStart <= verse && i.verseEnd >= verse,
  );

  const handleClick = async () => {
    if (listed) {
      onOpen();
      openMemorize(listed.id);
      return;
    }
    setFailedVerse(null);
    const text = await fetchPassageText(bookId, book, chapter, verse, verse, version);
    if (text) add({ version, bookId, book, chapter, verseStart: verse, verseEnd: verse }, text, 'reader');
    else setFailedVerse(verse);
  };

  return (
    <>
      <button className="mz-add" onClick={handleClick} data-testid="memorize-button">
        {listed ? <Check size={16} strokeWidth={2} /> : <Brain size={16} strokeWidth={1.75} />}
        <span aria-live="polite">{listed ? 'On your list. Practice now' : 'Memorize'}</span>
      </button>
      {failedVerse === verse && (
        <p role="alert" className="text-[11px] text-destructive text-center mt-1">
          This verse couldn't be loaded. Check your connection and try again.
        </p>
      )}
    </>
  );
}
