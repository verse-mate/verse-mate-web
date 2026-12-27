import { useEffect, useState } from 'react';
import { withoutVerseMarkers } from '@/lib/memorize/words';
import { fetchChapterById } from '@/services/bibleService';
import type { BibleVersion, Verse } from '@/services/types';

interface Props {
  bookId: number;
  book: string;
  chapter: number;
  version: BibleVersion;
  onPick: (verse: number) => void;
}

/** A chapter's verses as rows to choose from: the last step of picking a verse. */
export default function ChapterVerseList({ bookId, book, chapter, version, onPick }: Props) {
  const [verses, setVerses] = useState<Verse[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    setVerses(null);
    fetchChapterById(bookId, book, chapter, version).then(c => {
      if (!cancelled) setVerses(c.verses.filter(v => v.text.trim()));
    });
    return () => { cancelled = true; };
  }, [bookId, book, chapter, version]);

  if (!verses?.length)
    return (
      <p className="text-center text-muted-foreground text-[14px] py-8" role="status">
        {verses ? "This chapter couldn't be loaded." : 'Loading verses…'}
      </p>
    );

  return (
    <div data-testid="verse-picker-list">
      {verses.map(v => (
        <button
          key={v.number}
          onClick={() => onPick(v.number)}
          data-testid={`pick-verse-${v.number}`}
          className="flex items-baseline gap-3 w-full py-3 border-b border-border text-left"
        >
          <span className="shrink-0 min-w-[24px] text-[13px] text-gold">{v.number}</span>
          <span className="text-[15px] leading-6 text-foreground">{withoutVerseMarkers(v.text)}</span>
        </button>
      ))}
    </div>
  );
}
