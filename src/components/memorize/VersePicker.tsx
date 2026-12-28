import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import BookSelector, { type PickedVerse } from '@/components/BookSelector';
import { OVERLAY_MODAL_HEIGHT, OVERLAY_MODAL_WIDTH } from '@/constants/overlayModal';
import { useMediaQuery } from '@/hooks/useMediaQuery';

interface Props {
  onPick: (verse: PickedVerse) => void;
  onClose: () => void;
  /** A short note beside a verse, such as "Memorized". */
  noteFor: (verse: PickedVerse) => string | undefined;
}

/** The Bible search menu, opened over Memorize to choose a verse. */
export default function VersePicker({ onPick, onClose, noteFor }: Props) {
  const isWide = useMediaQuery('(min-width: 768px)');
  const hasFinePointer = useMediaQuery('(pointer: fine)');

  // The page underneath has its own keys: arrows turn the reader's page, and
  // typing opens its search. Neither should answer while the picker is open.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      e.stopPropagation();
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const search = (compact: boolean) => (
    <BookSelector onClose={onClose} onPickVerse={onPick} pickNote={noteFor} compact={compact} />
  );

  return createPortal(
    isWide || hasFinePointer ? (
      <>
        <div
          onClick={onClose}
          style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 55 }}
        />
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Choose a verse"
          style={{
            position: 'fixed',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            width: OVERLAY_MODAL_WIDTH,
            height: OVERLAY_MODAL_HEIGHT,
            zIndex: 56,
            borderRadius: 16,
            overflow: 'hidden',
            boxShadow: '0 8px 40px rgba(0,0,0,0.5)',
          }}
        >
          {search(true)}
        </div>
      </>
    ) : (
      search(false)
    ),
    document.body,
  );
}
