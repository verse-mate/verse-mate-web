/**
 * React-Query hooks for the Bible-Coach portal. Centralizes query keys,
 * disables retries (so 401/403 surface immediately as auth gates rather than
 * being retried), and maps CoachAuthError → a `authReason` the screens hand
 * to <CoachStateBoundary>.
 */

import {
  keepPreviousData,
  useInfiniteQuery,
  type UseInfiniteQueryResult,
  type InfiniteData,
  useMutation,
  type UseMutationResult,
  useQuery,
  useQueryClient,
  type UseQueryResult,
} from '@tanstack/react-query';
import {
  addCoachLeader,
  addCoachNote,
  CoachAuthError,
  type CoachAuthReason,
  type AdminCoachClass,
  type CoachClass,
  type CoachMe,
  type CoachMonthly,
  type CoachNote,
  type CoachReport,
  type CoachSummary,
  type CoachTrends,
  fetchAdminCoaches,
  fetchAdminMonthly,
  fetchLeaderMonthlySummary,
  fetchMyMonthlySummary,
  type LeaderMonthlyResponse,
  fetchAllCoachClasses,
  fetchCoachClasses,
  fetchNotetakerActivity,
  fetchNotetakerMeetings,
  fetchNotetakerStatus,
  fetchNotetakerZoom,
  type NotetakerActivity,
  type NotetakerMeetings,
  type NotetakerStatus,
  type NotetakerZoom,
  fetchCoachMe,
  fetchCoachReportDetail,
  fetchCoachReportSummaries,
  type CoachReportSummaryPage,
  REPORT_PAGE_SIZE,
  fetchCoachTrends,
  fetchCoachTrendsFor,
  saveRecordingLink,
  fetchPipelineFailures,
  requeuePipelineFailure,
  releaseHeldReport,
  fetchCoverage,
  fetchParallelRunComparison,
  type ParallelRunComparison,
  type PipelineFailurePage,
  type CoverageReport,
  type ReleaseOutcome,
  updateLeaderEmail,
  type LeaderEmailRequest,
  attributeSession,
  setNotTeaching,
  amendReport,
  fetchReportReview,
  fetchReportRevisions,
  sendRevision,
  requeueRevision,
  setFirstLesson,
  correctDimension,
  type DimensionCorrection,
  editImprovements,
  type ImprovementsEdit,
  fetchLeaderAttribution,
  saveLeaderAttribution,
  type LeaderAttribution,
  type ReportAmendment,
  type ReportReviewState,
  type ReportVersion,
  type RevisionResult,
  type BigIdeasReviewRow,
  type RevisionSendResult,
} from '@/services/coachService';
import { trendsWithoutUnrecordedClasses, withoutUnrecordedClasses } from '@/services/coachRecordedClasses';
import { fetchEmailVerified } from '@/services/emailVerification';
import { activityRefreshMs } from '@/lib/notetakerActivity';

export const coachKeys = {
  me: ['coach', 'me'] as const,
  reports: ['coach', 'reports'] as const,
  trends: ['coach', 'trends'] as const,
  classes: ['coach', 'classes'] as const,
  notetakerStatus: ['coach', 'notetaker', 'status'] as const,
  notetakerMeetings: ['coach', 'notetaker', 'meetings'] as const,
  notetakerActivity: ['coach', 'notetaker', 'activity'] as const,
  adminCoaches: ['coach', 'admin', 'coaches'] as const,
  adminClasses: ['coach', 'admin', 'classes'] as const,
  notetakerZoom: ['coach', 'admin', 'notetaker', 'zoom'] as const,
  adminNotetakerActivity: ['coach', 'admin', 'notetaker', 'activity'] as const,
  pipelineFailures: ['coach', 'admin', 'pipeline-failures'] as const,
  coverage: ['coach', 'admin', 'coverage'] as const,
  parallelRun: ['coach', 'admin', 'parallel-run'] as const,
  attribution: (coachId: string) => ['coach', 'admin', 'attribution', coachId] as const,
  adminReports: (id: string) => ['coach', 'admin', 'reports', id] as const,
  reportReview: (reportId: string) => ['coach', 'admin', 'review', reportId] as const,
  reportRevisions: (reportId: string) => ['coach', 'admin', 'revisions', reportId] as const,
  adminTrends: (id: string) => ['coach', 'admin', 'trends', id] as const,
  adminMonthly: (month: string) => ['coach', 'admin', 'monthly', month] as const,
  rotatingClasses: ['coach', 'admin', 'rotating-classes'] as const,
  duplicates: ['coach', 'admin', 'duplicates'] as const,
  monthlyReports: (month: string) => ['coach', 'admin', 'monthly-reports', month] as const,
  monthlySummary: (month: string) => ['coach', 'monthly-summary', month] as const,
  uploads: (admin: boolean, coachId: string | null) => ['coach', 'uploads', admin ? 'admin' : 'own', coachId ?? 'all'] as const,
  uploadClasses: (coachId: string | null) => ['coach', 'uploads', 'classes', coachId ?? 'own'] as const,
  adminMonthlySummary: (id: string, month: string) =>
    ['coach', 'admin', 'monthly-summary', id, month] as const,
};

export function coachState<T>(q: {
  isLoading: boolean;
  error: unknown;
  data: T | undefined;
  isFetchNextPageError?: boolean;
}): {
  loading: boolean;
  authError: CoachAuthReason | null;
  error: boolean;
  data: T | undefined;
} {
  const authError = q.error instanceof CoachAuthError ? q.error.reason : null;
  return {
    loading: q.isLoading,
    authError,
    error: !!q.error && !authError && !q.isFetchNextPageError,
    data: q.data,
  };
}

export function useCoachMe(opts: { enabled?: boolean } = {}): UseQueryResult<CoachMe> {
  return useQuery({ queryKey: coachKeys.me, queryFn: fetchCoachMe, retry: false, enabled: opts.enabled ?? true });
}

function reportsKey(coachId?: string) {
  return coachId ? coachKeys.adminReports(coachId) : coachKeys.reports;
}

export function useCoachReportSummaries(
  opts: { enabled?: boolean; coachId?: string } = {},
): UseInfiniteQueryResult<InfiniteData<CoachReportSummaryPage, number>> {
  return useInfiniteQuery({
    queryKey: [...reportsKey(opts.coachId), 'summary'],
    queryFn: ({ pageParam }) => fetchCoachReportSummaries(pageParam, REPORT_PAGE_SIZE, opts.coachId),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => {
      const loaded = pages.reduce((n, p) => n + p.items.length, 0);
      return loaded < last.total && last.items.length > 0 ? loaded : undefined;
    },
    // A session in which no class was recorded is not listed; paging above
    // still counts the pages as served.
    select: withoutUnrecordedClasses,
    retry: false,
    enabled: opts.enabled ?? true,
  });
}

export function useCoachReportDetail(
  reportId: string | undefined,
  coachId?: string,
): UseQueryResult<CoachReport | null> {
  return useQuery({
    queryKey: [...reportsKey(coachId), 'detail', reportId ?? ''],
    queryFn: () => fetchCoachReportDetail(reportId as string, coachId),
    enabled: Boolean(reportId),
    retry: false,
  });
}

export function useCoachTrends(opts: { enabled?: boolean } = {}): UseQueryResult<CoachTrends> {
  return useQuery({
    queryKey: coachKeys.trends,
    queryFn: fetchCoachTrends,
    select: trendsWithoutUnrecordedClasses,
    retry: false,
    enabled: opts.enabled ?? true,
  });
}

export function useCoachClasses(opts: { enabled?: boolean } = {}): UseQueryResult<CoachClass[]> {
  return useQuery({
    queryKey: coachKeys.classes,
    queryFn: fetchCoachClasses,
    retry: false,
    enabled: opts.enabled ?? true,
  });
}

/** Whether the leader's Zoom account is connected to the notetaker. */
export function useNotetakerStatus(opts: { enabled?: boolean } = {}): UseQueryResult<NotetakerStatus> {
  return useQuery({
    queryKey: coachKeys.notetakerStatus,
    queryFn: fetchNotetakerStatus,
    retry: false,
    enabled: opts.enabled ?? true,
  });
}

/** The leader's own scheduled Zoom meetings; read only once Zoom is connected. */
export function useNotetakerMeetings(opts: { enabled?: boolean } = {}): UseQueryResult<NotetakerMeetings> {
  return useQuery({
    queryKey: coachKeys.notetakerMeetings,
    queryFn: fetchNotetakerMeetings,
    retry: false,
    enabled: opts.enabled ?? true,
  });
}

/** What the bot did for the leader's classes, or for every class (`admin`).
 *  Re-read every 30 s while a run is live (joining, in the waiting room,
 *  recording…), and not at all otherwise. */
export function useNotetakerActivity(opts: { admin?: boolean; enabled?: boolean } = {}): UseQueryResult<NotetakerActivity> {
  const admin = opts.admin ?? false;
  return useQuery({
    queryKey: admin ? coachKeys.adminNotetakerActivity : coachKeys.notetakerActivity,
    queryFn: () => fetchNotetakerActivity(admin),
    retry: false,
    enabled: opts.enabled ?? true,
    refetchInterval: (query) => activityRefreshMs(query.state.data),
  });
}

// ─── Admin oversight ────────────────────────────────────────────────────────

/** The connected Zoom accounts and their meetings (admin only). */
export function useNotetakerZoom(opts: { enabled?: boolean } = {}): UseQueryResult<NotetakerZoom> {
  return useQuery({
    queryKey: coachKeys.notetakerZoom,
    queryFn: fetchNotetakerZoom,
    retry: false,
    enabled: opts.enabled ?? true,
  });
}

export function useAdminClasses(opts: { enabled?: boolean } = {}): UseQueryResult<AdminCoachClass[]> {
  return useQuery({
    queryKey: coachKeys.adminClasses,
    queryFn: fetchAllCoachClasses,
    retry: false,
    enabled: opts.enabled ?? true,
  });
}

export function useAdminCoaches(opts: { enabled?: boolean } = {}): UseQueryResult<CoachSummary[]> {
  return useQuery({ queryKey: coachKeys.adminCoaches, queryFn: fetchAdminCoaches, retry: false, enabled: opts.enabled ?? true });
}

export function useAdminLeader(coachId: string | undefined): CoachSummary | undefined {
  const roster = useQuery({
    queryKey: coachKeys.adminCoaches,
    queryFn: fetchAdminCoaches,
    retry: false,
    enabled: !!coachId,
  });
  return roster.data?.find((c) => c.id === coachId);
}

export function useCoachTrendsFor(coachId: string): UseQueryResult<CoachTrends> {
  return useQuery({
    queryKey: coachKeys.adminTrends(coachId),
    queryFn: () => fetchCoachTrendsFor(coachId),
    select: trendsWithoutUnrecordedClasses,
    retry: false,
    enabled: !!coachId,
  });
}

export function useAdminMonthly(month: string): UseQueryResult<CoachMonthly> {
  return useQuery({
    queryKey: coachKeys.adminMonthly(month),
    queryFn: () => fetchAdminMonthly(month),
    retry: false,
    enabled: !!month,
    // Keep showing the prior month's data (and the month picker) while the
    // next month loads, so stepping between months doesn't flash a spinner.
    placeholderData: keepPreviousData,
  });
}

/** The signed-in leader's own monthly summary for a month. */
export function useMyMonthlySummary(month: string): UseQueryResult<LeaderMonthlyResponse> {
  return useQuery({
    queryKey: coachKeys.monthlySummary(month),
    queryFn: () => fetchMyMonthlySummary(month),
    retry: false,
    enabled: !!month,
    placeholderData: keepPreviousData,
  });
}

/** A specific leader's monthly summary (admin drill-in). */
export function useLeaderMonthlySummary(
  coachId: string,
  month: string,
): UseQueryResult<LeaderMonthlyResponse> {
  return useQuery({
    queryKey: coachKeys.adminMonthlySummary(coachId, month),
    queryFn: () => fetchLeaderMonthlySummary(coachId, month),
    retry: false,
    enabled: !!coachId && !!month,
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[3] === coachId ? keepPreviousData(previous) : undefined,
  });
}

// ─── Admin mutations ─────────────────────────────────────────────────────────

/** Add a leader by email; refreshes the roster on success. */
export function useAddLeader(): UseMutationResult<
  CoachSummary,
  Error,
  { email: string; name?: string; group?: string; coachName?: string }
> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input) => addCoachLeader(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: coachKeys.adminCoaches });
    },
  });
}

/** Save (or clear) a session's recording URL; refreshes that leader's reports. */
export function useSetRecordingLink(
  coachId: string,
): UseMutationResult<string, Error, { reportId: string; recordingUrl: string }> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ reportId, recordingUrl }) =>
      saveRecordingLink(coachId, reportId, recordingUrl),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: coachKeys.adminReports(coachId) });
    },
  });
}

/** Post a coaching note on a session; refreshes that leader's reports (and the
 *  leader's own reports view, where the note renders read-only). */
export function useAddNote(
  coachId: string,
): UseMutationResult<CoachNote, Error, { reportId: string; body: string }> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ reportId, body }) => addCoachNote(coachId, reportId, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: coachKeys.adminReports(coachId) });
      qc.invalidateQueries({ queryKey: coachKeys.reports });
    },
  });
}

export function usePipelineFailures(offset = 0): UseQueryResult<PipelineFailurePage> {
  return useQuery({
    queryKey: [...coachKeys.pipelineFailures, offset],
    queryFn: () => fetchPipelineFailures(offset),
    retry: false,
    placeholderData: keepPreviousData,
  });
}

export function useCoverage(): UseQueryResult<CoverageReport> {
  return useQuery({ queryKey: coachKeys.coverage, queryFn: () => fetchCoverage(), retry: false });
}

export function useParallelRunComparison(): UseQueryResult<ParallelRunComparison> {
  return useQuery({ queryKey: coachKeys.parallelRun, queryFn: fetchParallelRunComparison, retry: false });
}

export function useRequeuePipelineFailure(): UseMutationResult<{ requeued: boolean }, Error, string> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (sourceSessionId) => requeuePipelineFailure(sourceSessionId),
    onSuccess: () => qc.invalidateQueries({ queryKey: coachKeys.pipelineFailures }),
  });
}

function useRefreshPipelineWrite() {
  const qc = useQueryClient();
  return () => {
    for (const queryKey of [
      coachKeys.pipelineFailures,
      ['coach', 'admin', 'reports'],
      ['coach', 'admin', 'review'],
      ['coach', 'admin', 'revisions'],
      ['coach', 'admin', 'trends'],
      coachKeys.reports,
    ]) {
      qc.invalidateQueries({ queryKey });
    }
  };
}

export function useReleaseHeldReport(): UseMutationResult<ReleaseOutcome, Error, string> {
  const refresh = useRefreshPipelineWrite();
  return useMutation({ mutationFn: (reportId) => releaseHeldReport(reportId), onSuccess: refresh });
}

export function useUpdateLeaderEmail(): UseMutationResult<
  LeaderEmailRequest,
  Error,
  { coachId: string; email: string; confirm: boolean }
> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ coachId, email, confirm }) => updateLeaderEmail(coachId, email, confirm),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: coachKeys.coverage });
      qc.invalidateQueries({ queryKey: coachKeys.pipelineFailures });
      qc.invalidateQueries({ queryKey: coachKeys.adminCoaches });
    },
  });
}

export function useAttributeSession(): UseMutationResult<
  { coachId: string; state: string },
  Error,
  { sourceSessionId: string; coachId: string; expectedCoachId: string | null }
> {
  const qc = useQueryClient();
  const refresh = useRefreshPipelineWrite();
  return useMutation({
    mutationFn: ({ sourceSessionId, coachId, expectedCoachId }) => attributeSession(sourceSessionId, coachId, expectedCoachId),
    onSettled: () => {
      refresh();
      qc.invalidateQueries({ queryKey: coachKeys.coverage });
    },
  });
}

export function useSetNotTeaching(): UseMutationResult<{ attested: boolean }, Error, { coachId: string; attested: boolean }> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ coachId, attested }) => setNotTeaching(coachId, attested),
    onSuccess: () => qc.invalidateQueries({ queryKey: coachKeys.coverage }),
  });
}

export function useReportReview(reportId: string): UseQueryResult<ReportReviewState | null> {
  return useQuery({ queryKey: coachKeys.reportReview(reportId), queryFn: () => fetchReportReview(reportId), retry: false });
}

export function useReportRevisions(reportId: string, enabled: boolean): UseQueryResult<ReportVersion[]> {
  return useQuery({
    queryKey: coachKeys.reportRevisions(reportId),
    queryFn: () => fetchReportRevisions(reportId),
    retry: false,
    enabled,
  });
}

function useRefreshReport(coachId: string, reportId: string) {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: coachKeys.reportReview(reportId) });
    qc.invalidateQueries({ queryKey: coachKeys.reportRevisions(reportId) });
    qc.invalidateQueries({ queryKey: coachKeys.adminReports(coachId) });
    qc.invalidateQueries({ queryKey: coachKeys.adminTrends(coachId) });
    qc.invalidateQueries({ queryKey: coachKeys.reports });
  };
}

export function useAmendReport(coachId: string, reportId: string): UseMutationResult<RevisionResult, Error, ReportAmendment> {
  const refresh = useRefreshReport(coachId, reportId);
  return useMutation({
    mutationFn: (amendment) => amendReport(reportId, amendment),
    onSuccess: (result) => {
      if (result.applied) refresh();
    },
  });
}

export function useSendRevision(coachId: string, reportId: string): UseMutationResult<RevisionSendResult, Error, void> {
  const refresh = useRefreshReport(coachId, reportId);
  return useMutation({ mutationFn: () => sendRevision(reportId), onSettled: refresh });
}

export function useRequeueRevision(coachId: string, reportId: string): UseMutationResult<{ requeued: boolean }, Error, void> {
  const refresh = useRefreshReport(coachId, reportId);
  return useMutation({ mutationFn: () => requeueRevision(reportId), onSuccess: refresh });
}

export function useSetFirstLesson(
  coachId: string,
  reportId: string,
): UseMutationResult<
  RevisionResult,
  Error,
  { firstLesson: boolean; score?: number; rationale?: string; bigIdeasReview?: BigIdeasReviewRow }
> {
  const refresh = useRefreshReport(coachId, reportId);
  return useMutation({
    mutationFn: (input) => setFirstLesson(reportId, input),
    onSuccess: (result) => {
      if (result.applied) refresh();
    },
  });
}

export function useCorrectDimension(
  coachId: string,
  reportId: string,
): UseMutationResult<{ base: number; score: number; status: string }, Error, { n: number } & DimensionCorrection> {
  const refresh = useRefreshReport(coachId, reportId);
  return useMutation({
    mutationFn: ({ n, ...correction }) => correctDimension(reportId, n, correction),
    onSuccess: refresh,
  });
}

export function useEditImprovements(coachId: string, reportId: string): UseMutationResult<RevisionResult, Error, ImprovementsEdit> {
  const refresh = useRefreshReport(coachId, reportId);
  return useMutation({
    mutationFn: (edit) => editImprovements(reportId, edit),
    onSuccess: (result) => {
      if (result.applied) refresh();
    },
  });
}

export function useLeaderAttribution(coachId: string, enabled: boolean): UseQueryResult<LeaderAttribution> {
  return useQuery({
    queryKey: coachKeys.attribution(coachId),
    queryFn: () => fetchLeaderAttribution(coachId),
    retry: false,
    enabled,
  });
}

export function useSaveLeaderAttribution(
  coachId: string,
): UseMutationResult<LeaderAttribution & { resolved: number }, Error, LeaderAttribution> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (attribution) => saveLeaderAttribution(coachId, attribution),
    onSuccess: (saved) => {
      qc.setQueryData(coachKeys.attribution(coachId), { titleMatch: saved.titleMatch, altEmails: saved.altEmails });
      qc.invalidateQueries({ queryKey: coachKeys.pipelineFailures });
      qc.invalidateQueries({ queryKey: coachKeys.coverage });
    },
  });
}

export function useEmailCheck(enabled: boolean): { pending: boolean; unverified: boolean } {
  const q = useQuery({ queryKey: ['account', 'email-verified'], queryFn: fetchEmailVerified, enabled, retry: false });
  return { pending: enabled && q.isLoading, unverified: q.data === false };
}
