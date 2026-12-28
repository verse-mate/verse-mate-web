import type { GetReadingPlansPlansBySlugResponse } from '../../api/generated/types.gen';
import type { InvitationAnswer } from '../invitation';

export const CODE = 'k7qm2xtr9a4bcdef';

export const invited = (overrides: Partial<InvitationAnswer> = {}): InvitationAnswer => ({
  host_first_name: 'Ana',
  plan: { slug: 'hope', title: 'Hope', duration_days: 7, cover_style: 'soft' },
  start_date: '2027-01-08',
  people: 2,
  state: 'open',
  ...overrides,
});

const passage = (position: number, label: string, book_id: number, book_name: string, chapter: number) => ({
  position,
  kind: 'passage' as const,
  label,
  book_id,
  book_name,
  chapter_start: chapter,
  verse_start: null,
  chapter_end: chapter,
  verse_end: null,
});

export const hope: GetReadingPlansPlansBySlugResponse = {
  slug: 'hope',
  title: 'Hope',
  description: 'Seven days in passages that hold on to hope when life is hard.',
  duration_days: 7,
  cover_style: 'soft',
  language_code: 'en',
  publisher_name: 'VerseMate',
  publisher_url: null,
  days: [
    {
      day_number: 1,
      title: 'Hope that does not disappoint',
      devotional: {
        text:
          '# Hope that does not disappoint\n\nGod did not wait for you to improve before he loved you.\n\n' +
          'Paul describes us **four ways** in Romans 5.\n\n> What do you tend to read as a sign that God’s love has cooled?',
        credit: 'VerseMate',
      },
      segments: [{ position: 0, kind: 'devotional', label: 'Devotional' }, passage(1, 'Romans 5:1-11', 45, 'Romans', 5)],
    },
    { day_number: 2, title: 'Day two', devotional: null, segments: [passage(1, 'Psalm 42', 19, 'Psalms', 42)] },
  ],
};

export const mcheyne: GetReadingPlansPlansBySlugResponse = {
  ...hope,
  slug: 'mcheyne',
  title: 'The M’Cheyne Bible Reading Plan',
  duration_days: 365,
  days: [
    {
      day_number: 1,
      title: 'Genesis 1, Matthew 1',
      devotional: null,
      segments: [passage(1, 'Genesis 1', 1, 'Genesis', 1), passage(2, 'Matthew 1', 40, 'Matthew', 1)],
    },
  ],
};
