import { useState } from 'react';
import { useApp } from '@/contexts/AppContext';
import { Note } from '@/services/types';
import { Copy, Trash2 } from 'lucide-react';
import ShareIcon from '@/components/ShareIcon';

interface Props {
  note: Note;
  onClose: () => void;
}

/**
 * EditNoteSheet — bottom sheet. Figma: 5310:15970.
 * Title = "{Book} {Chapter}", 3 action tiles (Copy / Share / Delete red),
 * editable textarea preloaded with the note text, gold "Save Note" button,
 * bordered "Cancel" button below.
 */
export default function EditNoteSheet({ note, onClose }: Props) {
  const { updateNote, removeNote } = useApp();
  const [text, setText] = useState(note.text);
  const [saving, setSaving] = useState(false);
  const maxChars = 500;

  const handleSave = async () => {
    if (text.trim().length === 0) return;
    setSaving(true);
    try {
      await updateNote(note.id, text);
    } finally {
      setSaving(false);
      onClose();
    }
  };

  const handleDelete = async () => {
    await removeNote(note.id);
    onClose();
  };

  const handleCopy = () => {
    const t = note.text || '';
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(t).catch(() => {
        const ta = document.createElement('textarea');
        ta.value = t;
        ta.style.cssText = 'position:fixed;opacity:0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      });
    }
  };

  const handleShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${note.book} ${note.chapter}`,
          text: note.text || '',
          url: window.location.href,
        });
      } else {
        handleCopy();
      }
    } catch {
      handleCopy();
    }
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
          {note.book} {note.chapter}
        </h3>

        {/* 3 action tiles */}
        <div className="grid grid-cols-3 gap-3 px-5">
          <SheetTile icon={<Copy size={20} strokeWidth={1.5} />} label="Copy" onClick={handleCopy} />
          <SheetTile icon={<ShareIcon size={20} color="currentColor" />} label="Share" onClick={handleShare} />
          <SheetTile
            icon={<Trash2 size={20} strokeWidth={1.5} />}
            label="Delete"
            onClick={handleDelete}
            destructive
          />
        </div>

        {/* Textarea */}
        <div className="px-5 pt-4">
          <textarea
            value={text}
            onChange={e => setText(e.target.value.slice(0, maxChars))}
            rows={5}
            className="field"
            placeholder="Write your note..."
          />
        </div>

        {/* Gold Save Note */}
        <div className="px-5 pt-4 pb-3">
          <button
            onClick={handleSave}
            disabled={text.trim().length === 0 || saving}
            className="btn-gold btn-wide"
          >
            {saving ? 'Saving…' : 'Save Note'}
          </button>
        </div>

        {/* Bordered Cancel */}
        <div className="px-5 pb-6">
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

function SheetTile({
  icon,
  label,
  onClick,
  destructive,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  destructive?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={`sheet-tile ${destructive ? 'danger' : ''}`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}
