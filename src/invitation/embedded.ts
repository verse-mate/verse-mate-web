import type { Invitation } from './invitation';

export const EMBEDDED_ID = 'invitation-data';

export interface Embedded {
  code: string;
  invitation: Invitation | null;
}

export function readEmbedded(code: string): Invitation | null | undefined {
  try {
    const embedded: Embedded = JSON.parse(document.getElementById(EMBEDDED_ID)?.textContent ?? 'null');
    return embedded?.code === code ? embedded.invitation : undefined;
  } catch {
    return undefined;
  }
}
