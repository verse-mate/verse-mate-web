/**
 * The coaching portal on a phone: the app's WebView (/coach?in_app=1, about
 * 390 CSS px wide, also a Duo's outer screen) and phone browsers.
 *
 * Layout adapts in JS through `usePhone()` (a stacked row, a sticky column),
 * so tests can see it; the two touches that need no structure, tap targets
 * and field font size, are class names styled in coachPhone.css.
 */

import { useMediaQuery } from '@/hooks/useMediaQuery';
import './coachPhone.css';

/** The portal's phone breakpoint. coachPhone.css uses the same width. */
export const PHONE = '(max-width: 640px)';

/** Under this width the brand drops its "COACHING" label to leave the top
 *  bar room, as learning/ui's TopBar does. */
export const NARROW = '(max-width: 520px)';

/** Under this width the admin nav folds into a Menu button, the same width
 *  learning/ui's TopBar folds the same nav at. */
export const NAV_FOLD = '(max-width: 900px)';

export function usePhone(): boolean {
  return useMediaQuery(PHONE);
}

/** A small text button or link that grows to a 44 px tap target on a phone. */
export const TAP = 'coach-tap';

/** A text field that keeps 16 px on a phone, so iOS does not zoom into it. */
export const FIELD = 'coach-field';

/** A panel whose every button and field gets TAP's and FIELD's treatment. */
export const TAP_ALL = 'coach-tap-all';
