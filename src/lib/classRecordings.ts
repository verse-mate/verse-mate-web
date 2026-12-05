/** Labels for a class's recordings page (ThorSPB/notetaker D33). */

/** "Thursday, January 7, 2027 at 7:00 PM" in the class's own time zone. */
export function recordingWhen(startedAt: string, timeZone: string | null): string {
  const zone = timeZone || undefined;
  const d = new Date(startedAt);
  const day = d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: zone });
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: zone });
  return `${day} at ${time}`;
}

/** "1 h 15 min", "48 min", or '' when unknown. */
export function recordingLength(seconds: number | null): string {
  if (!seconds || seconds < 60) return '';
  const minutes = Math.round(seconds / 60);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h} h${m ? ` ${m} min` : ''}` : `${m} min`;
}
