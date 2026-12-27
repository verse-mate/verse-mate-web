/**
 * The program admin's coaching nav, one list for both places it shows: the
 * oversight page's own top bar (CoachAdminScreen) and learning/ui's TopBar on
 * the admin's Learning-program pages.
 *
 * Trimmed to what coaches need for now: Program, Class links, Pipeline,
 * Parallel run, Rotating classes, Duplicates and Upload are out of the nav
 * while they are unfinished. Their routes and views are still there, so one
 * comes back by adding its entry here.
 */

/** A view of the oversight page itself (/coach), picked through location state. */
export type OversightNavView = 'leaders' | 'trends';

export interface OversightNavEntry {
  key: 'dashboard' | 'trends' | 'schedule' | 'my-classes';
  label: string;
  to: string;
  view?: OversightNavView;
  /** Only for an admin who is not also a leader: their own classes. */
  ownClasses?: boolean;
}

export const OVERSIGHT_NAV: readonly OversightNavEntry[] = [
  { key: 'dashboard', label: 'Dashboard', to: '/coach', view: 'leaders' },
  { key: 'trends', label: 'Trends', to: '/coach', view: 'trends' },
  { key: 'schedule', label: 'Class schedule', to: '/coach/admin/classes' },
  { key: 'my-classes', label: 'My classes', to: '/coach/sessions', ownClasses: true },
];

/** The entries an admin sees: "My classes" only when they are not a leader. */
export function oversightNav(isCoach: boolean | undefined): OversightNavEntry[] {
  return OVERSIGHT_NAV.filter((e) => !e.ownClasses || !isCoach);
}
