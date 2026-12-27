import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from 'react';
import { X } from 'lucide-react';
import '@/styles/drawer.css';

/** The top of a drawer, as in the mobile app: handle, gold name, round close button. */
export function DrawerHeader({ title, onClose, ...drag }: {
  title: string;
  onClose: () => void;
} & Omit<HTMLAttributes<HTMLDivElement>, 'title'>) {
  return (
    <div className="dr-header" {...drag}>
      <div className="dr-handle" />
      <div className="dr-header-row">
        <h2>{title}</h2>
        <button className="dr-round" aria-label="Close" onClick={onClose}>
          <X size={20} strokeWidth={1.75} />
        </button>
      </div>
    </div>
  );
}

/** A grey button with its icon above the label, for the row at the bottom of a drawer. */
export function DrawerActionButton({ icon, label, ...button }: {
  icon: ReactNode;
  label: string;
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button className="dr-action" {...button}>
      {icon}
      <span aria-live="polite">{label}</span>
    </button>
  );
}
