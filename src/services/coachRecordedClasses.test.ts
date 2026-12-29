import { describe, expect, it } from 'vitest';

import type { CoachReportSummary, CoachTrends } from './coachService';
import { noClassRecorded, trendsWithoutUnrecordedClasses, withoutUnrecordedClasses } from './coachRecordedClasses';

const session = (id: string, score: number | undefined): CoachReportSummary => ({ id, date: '2026-12-24', score });
const page = (items: CoachReportSummary[], total: number) => ({ items, total, streakWeeks: 2, quarterSessions: 9 });

describe('a session in which no class was recorded', () => {
  it('is one whose report scored nothing at all', () => {
    expect(noClassRecorded({ score: 0 })).toBe(true);
  });

  it('is not a low score: one scored dimension already adds points', () => {
    expect(noClassRecorded({ score: 6.6 })).toBe(false);
    expect(noClassRecorded({ score: 86.58 })).toBe(false);
  });

  it('is not a session whose score is unknown', () => {
    expect(noClassRecorded({})).toBe(false);
    expect(noClassRecorded({ score: null })).toBe(false);
  });
});

describe('a session list', () => {
  it('leaves out the sessions in which no class was recorded and counts only the rest', () => {
    const data = {
      pages: [page([session('dec-26', 6.6), session('dec-24', 0), session('dec-19', 86.6)], 5), page([session('dec-12', 0), session('dec-10', 77)], 5)],
      pageParams: [0, 3],
    };
    const shown = withoutUnrecordedClasses(data);
    expect(shown.pages.map((p) => p.items.map((i) => i.id))).toEqual([['dec-26', 'dec-19'], ['dec-10']]);
    expect(shown.pages.map((p) => p.total)).toEqual([3, 3]);
    // Paging keeps the offsets it was served with
    expect(shown.pageParams).toEqual([0, 3]);
    expect(shown.pages[0].streakWeeks).toBe(2);
  });

  it('is handed back as it was when every session had a class', () => {
    const data = { pages: [page([session('dec-19', 86.6)], 1)], pageParams: [0] };
    expect(withoutUnrecordedClasses(data)).toBe(data);
  });
});

describe('the trend series', () => {
  const trends: CoachTrends = {
    scoreSeries: [
      { date: '2026-12-19', dateLabel: 'Dec 19', reportId: 'a', session: 'Sat', score: 86.58, status: 'Exceptional' },
      { date: '2026-12-24', dateLabel: 'Dec 24', reportId: 'b', session: 'Thu', score: 0, status: 'Early Stage' },
      { date: '2026-12-26', dateLabel: 'Dec 26', reportId: 'c', session: 'Sat', score: 6.6, status: 'Early Stage' },
    ],
    dimensionSeries: [
      { date: '2026-12-19', dateLabel: 'Dec 19', Prayer: 4, 'Visual Aids': 3 },
      { date: '2026-12-24', dateLabel: 'Dec 24', Prayer: null, 'Visual Aids': null },
      { date: '2026-12-26', dateLabel: 'Dec 26', Prayer: null, 'Visual Aids': 1 },
    ],
    clusterSeries: [
      { date: '2026-12-19', dateLabel: 'Dec 19', 'Teaching Craft': 80 },
      { date: '2026-12-24', dateLabel: 'Dec 24', 'Teaching Craft': null },
    ],
    delta: null,
  };

  it('drop the sessions in which no class was recorded, and keep every scored one', () => {
    const shown = trendsWithoutUnrecordedClasses(trends);
    expect(shown.scoreSeries.map((p) => p.date)).toEqual(['2026-12-19', '2026-12-26']);
    expect(shown.dimensionSeries.map((r) => r.date)).toEqual(['2026-12-19', '2026-12-26']);
    expect(shown.clusterSeries.map((r) => r.date)).toEqual(['2026-12-19']);
  });

  it('are handed back as they were when every session had a class', () => {
    const full = { ...trends, scoreSeries: trends.scoreSeries.slice(0, 1), dimensionSeries: trends.dimensionSeries.slice(0, 1), clusterSeries: trends.clusterSeries.slice(0, 1) };
    expect(trendsWithoutUnrecordedClasses(full)).toBe(full);
  });
});
