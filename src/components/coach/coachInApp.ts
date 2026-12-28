const KEY = 'coach_in_app';
const THEME_KEY = 'coach_in_app_theme';

export function captureCoachInApp(): void {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('in_app') === '1') {
      sessionStorage.setItem(KEY, '1');
      // The app says which theme it shows; the portal inside it matches
      const theme = params.get('theme');
      if (theme === 'dark' || theme === 'light') sessionStorage.setItem(THEME_KEY, theme);
    }
  } catch {
    return;
  }
}

/** The mobile app's theme when the portal is shown inside it (`?in_app=1&theme=dark`), else null. */
export function coachInAppTheme(): 'dark' | 'light' | null {
  captureCoachInApp();
  try {
    const theme = sessionStorage.getItem(THEME_KEY);
    return theme === 'dark' || theme === 'light' ? theme : null;
  } catch {
    return null;
  }
}

export function isCoachInApp(): boolean {
  captureCoachInApp();
  try {
    return sessionStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}
