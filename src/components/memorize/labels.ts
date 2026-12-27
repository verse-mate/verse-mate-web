import { localDay } from '@/lib/memorize/progress';

export const TABS = { add: 'Add a verse', mine: 'My verses' } as const;
export type Tab = keyof typeof TABS;

export const times = (n: number) => (n === 1 ? '1 time' : `${n} times`);

/** "today", "tomorrow" or "on Jan 4" for a local YYYY-MM-DD day. */
export function dayLabel(day: string, now = new Date()): string {
  if (day <= localDay(now)) return 'today';
  if (day === localDay(now, 1)) return 'tomorrow';
  return `on ${new Date(`${day}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
}
