import type { GetReadingPlansPlansBySlugResponse } from '../api/generated/types.gen';
import { getBookSlug } from '../lib/bookSlugs';

export interface InvitationAnswer {
  host_first_name: string | null;
  plan: { slug: string; title: string; duration_days: number | string; cover_style: string };
  start_date: string;
  people: number | string;
  state: 'open' | 'full';
}

export const INVITE_UNAVAILABLE = 'INVITE_UNAVAILABLE';

export interface Passage {
  label: string;
  href: string;
}

export interface DayOne {
  title: string | null;
  paragraphs: string[];
  meditation: string | null;
  credit: string | null;
  passages: Passage[];
}

export interface Invitation {
  host: string | null;
  slug: string;
  plan: string;
  planLanguage: string;
  days: number;
  startDate: string;
  people: number;
  full: boolean;
  dayOne: DayOne;
}

type PlanDay = GetReadingPlansPlansBySlugResponse['days'][number];
type Segment = PlanDay['segments'][number];
type PassageSegment = Extract<Segment, { kind: 'passage' }>;

const DAY_MS = 86_400_000;

const isPassage = (segment: Segment): segment is PassageSegment => segment.kind === 'passage';
const plain = (text: string) => text.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*([^*]+)\*/g, '$1').trim();

function readDevotional(markdown: string) {
  const blocks = markdown.trim().split(/\n\s*\n/);
  const heading = blocks[0].startsWith('# ') ? plain(blocks[0].slice(2)) : null;
  const quotes = blocks.length > 1 && blocks[blocks.length - 1].startsWith('>');
  const text = blocks.filter((block) => !block.startsWith('#'));
  return {
    heading,
    paragraphs: (quotes ? text.slice(0, -1) : text).map(plain),
    meditation: quotes ? plain(blocks[blocks.length - 1].replace(/^>\s?/gm, '').replace(/\s*\n\s*/g, ' ')) : null,
  };
}

function toDayOne(day: PlanDay): DayOne {
  const passages = day.segments.filter(isPassage).map((passage) => ({
    label: passage.label,
    href: `/bible/${getBookSlug(Number(passage.book_id))}/${passage.chapter_start}`,
  }));
  if (!day.devotional) {
    const namesOnlyThePassages = day.title === passages.map(({ label }) => label).join(', ');
    return { title: namesOnlyThePassages ? null : day.title, paragraphs: [], meditation: null, credit: null, passages };
  }
  const { heading, paragraphs, meditation } = readDevotional(day.devotional.text);
  return { title: heading ?? day.title, paragraphs, meditation, credit: day.devotional.credit, passages };
}

export function toInvitation(answer: InvitationAnswer, plan: GetReadingPlansPlansBySlugResponse): Invitation {
  return {
    host: answer.host_first_name,
    slug: answer.plan.slug,
    plan: answer.plan.title,
    planLanguage: plan.language_code,
    days: Number(answer.plan.duration_days),
    startDate: answer.start_date,
    people: Number(answer.people),
    full: answer.state === 'full',
    dayOne: toDayOne(plan.days.find((day) => Number(day.day_number) === 1) ?? plan.days[0]),
  };
}

export const invitationCode = (param: string | undefined) => param?.match(/^[a-z0-9]{16}/)?.[0] ?? null;

export function dateIn(timeZone?: string, now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

export function groupDay({ startDate, days }: Invitation, today: string) {
  return Math.min(Math.round((Date.parse(today) - Date.parse(startDate)) / DAY_MS) + 1, days);
}

const PLANS_WITH_PICTURES = new Set([
  'acts-in-28-days',
  'advent',
  'anxiety-and-peace',
  'bible-in-90-days',
  'bible-in-a-year',
  'forgiveness',
  'gospels-in-30-days',
  'holy-week',
  'hope',
  'john-in-21-days',
  'mcheyne',
  'new-testament-in-90-days',
  'proverbs-in-31-days',
  'psalms-in-30-days',
  'romans-in-16-days',
]);

export const coverOf = (slug: string) => (PLANS_WITH_PICTURES.has(slug) ? `/plan-covers/${slug}.webp` : null);
export const previewOf = (slug: string) => (PLANS_WITH_PICTURES.has(slug) ? `/og/plans/${slug}.jpg` : null);
