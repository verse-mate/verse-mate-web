import { NARROW, NAV_FOLD, PHONE } from '@/components/coach/coachPhone';

/**
 * Pretend the window is a phone (the app's WebView, ~390 px) for the media
 * queries the coaching portal asks: PHONE, NARROW and NAV_FOLD match, any
 * other query does not. Returns the function that puts the window back.
 */
export function phoneViewport(): () => void {
  return viewport([PHONE, NARROW, NAV_FOLD]);
}

/** A tablet-width window: the admin nav folds, the page is not a phone. */
export function foldedNavViewport(): () => void {
  return viewport([NAV_FOLD]);
}

function viewport(matching: string[]): () => void {
  const real = window.matchMedia;
  window.matchMedia = ((query: string) => ({ ...real(query), matches: matching.includes(query) })) as typeof window.matchMedia;
  return () => {
    window.matchMedia = real;
  };
}
