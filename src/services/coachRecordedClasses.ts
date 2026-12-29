/**
 * Sessions in which no class was recorded are not shown.
 *
 * The notetaker joins every scheduled meeting, so when a class does not meet
 * (a holiday, a cancelled week) it still records an empty Zoom room and the
 * pipeline still writes a report: "not assessable from the supplied
 * recording", 0/100, no strongest or weakest dimension. Listed among the real
 * classes it read as a class that went badly, and it pulled the trend line and
 * the latest score down to 0.
 *
 * The signal is the composite score, not the headline's wording. The rubric
 * leaves an unscored dimension out of its cluster rather than counting it as
 * zero, and the lowest score a scored dimension can get (1 of 5) still adds
 * 3.6 points or more, so a composite of 0 means not one dimension could be
 * scored: there was nothing of a class to assess. In production every such
 * report so far came from an empty transcript.
 *
 * The API does not tell recordings of an empty room apart (the room was
 * recorded, so the session has a retained recording), and it counts these
 * sessions in its totals and trends; see the PR for the backend follow-up.
 */

import type { InfiniteData } from '@tanstack/react-query';
import type { CoachReportSummaryPage, CoachTrends } from './coachService';

/** Whether a session's report has nothing of a class in it (see above). */
export function noClassRecorded(session: { score?: number | null }): boolean {
  return typeof session.score === 'number' && session.score <= 0;
}

/**
 * The loaded pages of a session list without the sessions in which no class
 * was recorded, each page's total lowered by the number left out so far.
 *
 * Meant for a query's `select`: paging (offsets, whether there is a next page)
 * still runs on the pages as served.
 */
export function withoutUnrecordedClasses(
  data: InfiniteData<CoachReportSummaryPage, number>,
): InfiniteData<CoachReportSummaryPage, number> {
  let hidden = 0;
  const pages = data.pages.map((page) => {
    const items = page.items.filter((item) => !noClassRecorded(item));
    hidden += page.items.length - items.length;
    return { ...page, items };
  });
  if (hidden === 0) return data;
  return { ...data, pages: pages.map((page) => ({ ...page, total: Math.max(0, page.total - hidden) })) };
}

type SeriesRow = CoachTrends['dimensionSeries'][number];

/** A dimension or cluster row with no value in it: nothing was scored that day. */
function emptyRow(row: SeriesRow): boolean {
  return !Object.entries(row).some(([key, value]) => key !== 'date' && key !== 'dateLabel' && typeof value === 'number');
}

/** The trend series without the sessions in which no class was recorded. */
export function trendsWithoutUnrecordedClasses(trends: CoachTrends): CoachTrends {
  const scoreSeries = trends.scoreSeries.filter((point) => !noClassRecorded(point));
  const dimensionSeries = trends.dimensionSeries.filter((row) => !emptyRow(row));
  const clusterSeries = trends.clusterSeries.filter((row) => !emptyRow(row));
  if (
    scoreSeries.length === trends.scoreSeries.length &&
    dimensionSeries.length === trends.dimensionSeries.length &&
    clusterSeries.length === trends.clusterSeries.length
  )
    return trends;
  return { ...trends, scoreSeries, dimensionSeries, clusterSeries };
}
