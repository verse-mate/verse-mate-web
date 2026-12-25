import type { Invitation } from './api';

const DAY = 86_400_000;
const at = (date: string) => new Date(`${date}T00:00:00Z`);
const weekday = (date: string) =>
  at(date)
    .toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' })
    .replace(/ (\d+)$/, '\u00a0$1');
const daysUntil = ({ start_date, today }: Invitation) =>
  Math.round((at(start_date).getTime() - at(today).getTime()) / DAY);

export const hostOf = ({ host }: Invitation) => (host.hidden ? 'A VerseMate reader' : host.first_name);

export const headline = (i: Invitation) => `${hostOf(i)} invited you to read ${i.plan.title}`;

export function when(i: Invitation) {
  const ahead = daysUntil(i);
  const verb = ahead < 0 ? 'started' : 'starting';
  const hint =
    ahead === 0
      ? 'That’s today.'
      : ahead === 1
        ? 'That’s tomorrow.'
        : ahead < 0
          ? `Today is day ${1 - ahead}. The days before it aren’t missed.`
          : null;
  return { title: `${i.plan.duration_days} days, ${verb} ${weekday(i.start_date)}`, hint };
}

export function whoIsIn(i: Invitation) {
  const others = i.people_count - 1;
  if (i.host.hidden) return i.people_count === 1 ? '1 person is in' : `${i.people_count} people are in`;
  if (others === 0) return `${i.host.first_name} is in`;
  return `${i.host.first_name} and ${others} ${others === 1 ? 'other' : 'others'} are in`;
}

export function theRest(i: Invitation) {
  const rest = i.plan.duration_days - 1;
  if (i.full) return `That was day 1. Read the other ${rest} on your own.`;
  return i.host.hidden
    ? `That was day 1. Read the other ${rest} together.`
    : `That was day 1. Read the other ${rest} with ${i.host.first_name}.`;
}

export function splitDevotional(markdown: string) {
  const blocks = markdown.trim().split(/\n\s*\n/).filter((block) => !block.startsWith('# '));
  const last = blocks.at(-1) ?? '';
  const meditation = last.startsWith('>') ? last.replace(/^>\s?/gm, '').trim() : null;
  return { paragraphs: meditation ? blocks.slice(0, -1) : blocks, meditation };
}
