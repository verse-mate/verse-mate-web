import { useApp } from '@/contexts/AppContext';
import { Highlight } from '@/services/types';
import { Copy, Trash2 } from 'lucide-react';
import ShareIcon from '@/components/ShareIcon';

interface Props {
  highlight: Highlight;
  onClose: () => void;
}

/**
 * HighlightOptionsSheet — bottom sheet with Copy / Share / Delete
 * action tiles + Cancel. Figma ref: frame 5310:17103 (Highlight Options).
 * No color swatches per the Figma design.
 */
export default function HighlightOptionsSheet({ highlight, onClose }: Props) {
  const { removeHighlight } = useApp();

  const handleRemove = async () => {
    await removeHighlight(highlight.id);
    onClose();
  };

  const handleCopy = () => {
    navigator.clipboard
      ?.writeText(`${highlight.book} ${highlight.chapter}:${highlight.verse}`)
      .catch(() => undefined);
    onClose();
  };

  const handleShare = async () => {
    try {
      await navigator.share?.({
        text: `${highlight.book} ${highlight.chapter}:${highlight.verse}`,
        url: window.location.href,
      });
    } catch {
      handleCopy();
      return;
    }
    onClose();
  };

  return (
    <>
      <div className="absolute inset-0 z-40 bg-black/60" onClick={onClose} />
      <div
        className="absolute inset-x-0 bottom-0 z-50 bg-float rounded-t-[32px] safe-bottom animate-slide-up"
        role="dialog"
      >
        {/* Drag handle */}
        <div className="flex justify-center pt-3">
          <div className="w-10 h-1 rounded-full bg-muted-foreground/40" />
        </div>

        {/* Title */}
        <h3 className="text-center text-[20px] leading-[28px] font-semibold text-foreground mt-4 mb-5">
          Highlight Options
        </h3>

        {/* Action tiles — Figma has just 3 (Copy / Share / Delete), no color swatches */}
        <div className="grid grid-cols-3 gap-2 px-4 sm:gap-3 sm:px-5">
          <button
            onClick={handleCopy}
            className="sheet-tile"
          >
            <Copy size={20} strokeWidth={1.5} />
            <span>Copy</span>
          </button>
          <button
            onClick={handleShare}
            className="sheet-tile"
          >
            <ShareIcon size={20} color="currentColor" />
            <span>Share</span>
          </button>
          <button
            onClick={handleRemove}
            className="sheet-tile danger"
          >
            <Trash2 size={20} strokeWidth={1.5} />
            <span>Delete</span>
          </button>
        </div>

        {/* Cancel */}
        <div className="px-5 pt-5 pb-6">
          <button
            onClick={onClose}
            className="btn-quiet btn-wide"
          >
            Cancel
          </button>
        </div>
      </div>
    </>
  );
}
