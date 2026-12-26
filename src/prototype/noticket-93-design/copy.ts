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
  const hint = i.full
    ? 'These are the group’s dates. On your own, start any day.'
    : ahead === 0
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

export function dayOfPlan(i: Invitation) {
  const today = 1 - daysUntil(i);
  const title = `Day 1 of ${i.plan.duration_days}`;
  return today > 1 ? `${title}. The group is on day ${today}.` : title;
}

export function theRest(i: Invitation) {
  const read = i.day_one.devotional ? 'That was day 1.' : 'That’s day 1.';
  const company = i.full ? 'on your own' : i.host.hidden ? 'together' : `with ${i.host.first_name}`;
  return `${read} Read the other ${i.plan.duration_days - 1} ${company}.`;
}

export function splitDevotional(markdown: string) {
  const blocks = markdown.trim().split(/\n\s*\n/).filter((block) => !block.startsWith('# '));
  const last = blocks.at(-1) ?? '';
  const meditation = last.startsWith('>') ? last.replace(/^>\s?/gm, '').trim() : null;
  return { paragraphs: meditation ? blocks.slice(0, -1) : blocks, meditation };
}
