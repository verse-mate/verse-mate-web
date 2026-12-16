const KEY = 'coach_in_app';

export function captureCoachInApp(): void {
  try {
    if (new URLSearchParams(window.location.search).get('in_app') === '1') {
      sessionStorage.setItem(KEY, '1');
    }
  } catch {
    return;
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
