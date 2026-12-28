const OPENED = 'vm_invitations_opened';
const KEPT = 50;

export function openedForTheFirstTime(code: string, storage: Storage = window.localStorage): boolean {
  try {
    const codes: string[] = JSON.parse(storage.getItem(OPENED) ?? '[]');
    if (codes.includes(code)) return false;
    storage.setItem(OPENED, JSON.stringify([...codes, code].slice(-KEPT)));
    return true;
  } catch {
    return false;
  }
}
