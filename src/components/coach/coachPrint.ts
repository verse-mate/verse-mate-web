const PRINTING_CLASS = 'coach-printing';

let pendingRestore: (() => void) | null = null;

export function printWithTitle(title: string, onDone: () => void): void {
  pendingRestore?.();
  const previous = document.title;
  const restore = () => {
    window.clearTimeout(fallback);
    window.removeEventListener('afterprint', restore);
    document.title = previous;
    document.documentElement.classList.remove(PRINTING_CLASS);
    pendingRestore = null;
    onDone();
  };
  const fallback = window.setTimeout(restore, 60_000);
  pendingRestore = restore;
  window.addEventListener('afterprint', restore);
  document.title = title;
  document.documentElement.classList.add(PRINTING_CLASS);
  window.print();
}

export function printTitleOf(parts: (string | undefined | null)[]): string {
  return parts
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(' - ');
}
