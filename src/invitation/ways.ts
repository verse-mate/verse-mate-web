const MOBILE_WEB = 'https://mobile.versemate.org';
const APP_STORE_ID = '6756897180';
const APP_STORE_PROVIDER = '128394884';
const PLAY_PACKAGE = 'org.versemate.app';
const PAGE = 'join';
const FROM_THE_PAGE = '?via=page';

export type Device = 'ios' | 'android' | 'desktop';
export type Store = 'app_store' | 'play_store';

export function deviceOf(userAgent: string, touchPoints = 0): Device {
  if (/android/i.test(userAgent)) return 'android';
  const isIpadAskingForDesktopPages = /macintosh/i.test(userAgent) && touchPoints > 1;
  return isIpadAskingForDesktopPages || /iphone|ipad|ipod/i.test(userAgent) ? 'ios' : 'desktop';
}

export const FIND_PLANS = `${MOBILE_WEB}/plans`;
export const planLink = (slug: string) => `${MOBILE_WEB}/plans/${slug}`;
export const browserLink = (code: string) => `${MOBILE_WEB}/join/${code}${FROM_THE_PAGE}`;
export const appLink = (code: string) => `versemate://join/${code}${FROM_THE_PAGE}`;

export function storeLink(device: Device, channel: string): { store: Store; page: string; href: string } {
  if (device === 'android') {
    const referrer = new URLSearchParams({ utm_source: 'app.versemate.org', utm_medium: PAGE, utm_campaign: channel });
    const params = new URLSearchParams({ id: PLAY_PACKAGE, referrer: referrer.toString() });
    return { store: 'play_store', page: PAGE, href: `https://play.google.com/store/apps/details?${params}` };
  }
  const params = new URLSearchParams({ pt: APP_STORE_PROVIDER, ct: `reader-${PAGE}-${channel}`, mt: '8' });
  return { store: 'app_store', page: PAGE, href: `https://apps.apple.com/app/apple-store/id${APP_STORE_ID}?${params}` };
}
