/**
 * Smoke test for the Coach Oversight page, renders the four views (roster,
 * leader detail, program trends, class links) against mocked admin data and
 * exercises the nav + drill-in, guarding against runtime crashes and confirming
 * the design's key sections land on the page. Also: the trimmed nav, and the
 * page on a phone (folded nav, stacked rows, sticky table labels).
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import CoachAdminScreen from './CoachAdminScreen';
import * as coachService from '@/services/coachService';
import { primeRubricCache } from '@/hooks/useRubric';
import { foldedNavViewport, phoneViewport } from '@/test/viewport';
import type { CoachSummary, CoachMonthly, CoachReport, CoachTrends, LeaderMonthlyResponse, AdminCoachClass } from '@/services/coachService';

vi.mock('@/services/coachService', async (io) => {
  const actual = await io<typeof import('@/services/coachService')>();
  return {
    ...actual,
    fetchCoachMe: vi.fn(),
    fetchAdminCoaches: vi.fn(),
    fetchAdminMonthly: vi.fn(),
    fetchCoachReportSummaries: vi.fn(),
    fetchCoachReportDetail: vi.fn(),
    fetchCoachTrendsFor: vi.fn(),
    fetchLeaderMonthlySummary: vi.fn(),
    fetchAllCoachClasses: vi.fn(),
    addCoachLeader: vi.fn(),
    addCoachNote: vi.fn(),
  };
});
vi.mock('@/contexts/AppContext', () => ({
  useApp: () => ({ state: { isSignedIn: true, userFirstName: 'Daniel', userLastName: 'Reyes', userEmail: 'd@x.com', userAvatarUrl: '' } }),
}));

const DIM = ['Structure & Flow', 'Newcomer Welcome', 'Scripture', 'Facilitation', 'Application', 'Participation', 'Visual Aids', 'Vulnerability', 'Memory', 'Homework', 'Prayer', 'Leader Dev'];
const roster: CoachSummary[] = [
  { id: 'avery', name: 'Avery Hollis', group: 'Saturday Morning Study', coachName: '', sessionCount: 12, latest: { date: '2026-07-18', dateLabel: 'Jul 18, 2026', score: 92, status: 'Exceptional', statusEmoji: '🔷' } },
  { id: 'ezra', name: 'Ezra Holt', group: "Thursday Men's Study", coachName: '', sessionCount: 7, latest: { date: '2026-07-16', dateLabel: 'Jul 16, 2026', score: 84, status: 'Strong', statusEmoji: '🟢' } },
];
const monthly: CoachMonthly = {
  month: '2026-07', monthLabel: 'July 2026',
  program: { sessions: 37, activeLeaders: 15, newcomers: 12, avgScore: 73.7, clusters: [], delta: 4.2 },
  availableMonths: ['2026-07', '2026-06'],
  leaders: [
    { id: 'avery', name: 'Avery Hollis', group: '', sessions: 6, avgScore: 82.4, status: 'Strong', statusEmoji: '', delta: 2, dimensions: DIM.map((n, i) => ({ n: i + 1, name: n, avg: [4.2, 4.4, 5, 3.7, 4.5, 4, 3, 4.2, 3.5, 4, 4.1, 3.3][i] })) },
    { id: 'ezra', name: 'Ezra Holt', group: '', sessions: 5, avgScore: 82.6, status: 'Strong', statusEmoji: '', delta: 2, dimensions: DIM.map((n, i) => ({ n: i + 1, name: n, avg: 4 })) },
  ],
  narrative: { executiveSummary: ['Program composite reached 73.7 / 100 — Strong.', 'Visual Aids is the single largest training leverage.'], trends: ['Scripture Engagement is the strongest dimension.'] },
};
const report: CoachReport = {
  id: 's6', date: '2026-07-18', dateLabel: 'Jul 18, 2026', session: 'Lesson 9', topic: 'Wealth & Patience', duration: '~2 hr', attendees: 22, newcomers: 2, score: 92, base: 88, newcomerBonus: 2, sizeBonus: 2, status: 'Exceptional', statusEmoji: '🔷',
  clusters: [{ name: 'Teaching Craft', weight: 33, scorePct: 88, contribution: 29 }],
  dimensions: DIM.map((n, i) => ({ n: i + 1, name: n, score: [4, 4, 5, 4, 4, 4, 2, 4, 3, 4, 4, 3][i], note: `Note ${n}.` })),
  bigIdeas: ['Faith without works is dead.'],
  feedback: { headline: 'Scripture carried the hour.', strengths: [], improvements: [], recommendations: [], overview: [], strengthsProse: [], improvementsProse: [], recommendationsProse: [] },
  sections: [], notes: [{ id: 'n1', body: 'Great job on the pairings.', createdAt: '2026-07-19', emailed: true }],
};
const trendsFor: CoachTrends = {
  scoreSeries: [{ date: '2026-07-11', dateLabel: 'Jul 11', reportId: 'r8', session: 'L8', score: 87, status: 'Exceptional' }, { date: '2026-07-18', dateLabel: 'Jul 18', reportId: 'r9', session: 'L9', score: 92, status: 'Exceptional' }],
  clusterSeries: [], dimensionSeries: [{ date: '2026-07-18', dateLabel: 'Jul 18', ...Object.fromEntries(DIM.map((n, i) => [n, [4, 4, 5, 4, 4, 4, 2, 4, 3, 4, 4, 3][i]])) }] as never, delta: null,
};
const leaderMonthly: LeaderMonthlyResponse = {
  profile: { id: 'avery', name: 'Avery Hollis', group: 'Saturday Morning Study' }, availableMonths: ['2026-07'],
  summary: { month: '2026-07', monthLabel: 'July 2026', priorMonthLabel: 'June 2026', leaderId: 'avery', leaderName: 'Avery Hollis', group: '', sessionsCount: 4, composite: 88, status: { label: 'Exceptional', emoji: '🔷' }, priorComposite: 82, delta: 6, clusterAvg: { tc: 88, bm: 76, ep: 77, br: 84 }, glance: { rows: [], avg: { bm: 76, tc: 88, ep: 77, br: 84, composite: 88, status: 'Exceptional' } }, trajectory: [], clusters: [], strengths: [{ text: 'Cross-references built a framework.', session: '07-18' }], growth: [{ text: 'Visual Aids at 2/5.', session: '07-18' }], trends: [], conversationGuide: [], focus: { clusterName: 'Building Ministry', clusterPct: 76, goals: [] }, sessions: [] },
};
const classes: AdminCoachClass[] = [
  { id: 'c1', name: 'Saturday Morning Study', classDate: null, recurrence: 'weekly', zoomLink: 'https://zoom.us/j/1', startTime: null, timeZone: null, notetaker: true, shareUrl: null, leader: { id: 'avery', name: 'Avery Hollis', email: 'b@x.com' } },
];

beforeEach(() => {
  // Cluster names and band labels are served, not hardcoded, so the screen
  // needs the rubric to render them (tasks 8.1-8.3).
  primeRubricCache({
    model: 'v3-weighted-100',
    clusters: [
      { name: 'Teaching Craft', weight: 33 },
      { name: 'Building Ministry', weight: 31 },
      { name: 'Engaging People', weight: 18 },
      { name: 'Being Real', weight: 18 },
    ],
    dimensions: [],
    statusBands: [
      { min: 85, label: 'Exceptional', emoji: '🔷' },
      { min: 72, label: 'Strong', emoji: '🟢' },
      { min: 60, label: 'On Target', emoji: '🟡' },
      { min: 45, label: 'Developing', emoji: '🟠' },
      { min: 0, label: 'Early Stage', emoji: '🔴' },
    ],
    dimensionBands: [],
  });
  vi.mocked(coachService.fetchCoachMe).mockResolvedValue({ isAdmin: true, isCoach: false } as never);
  vi.mocked(coachService.fetchAdminCoaches).mockResolvedValue(roster);
  vi.mocked(coachService.fetchAdminMonthly).mockResolvedValue(monthly);
  vi.mocked(coachService.fetchCoachReportSummaries).mockResolvedValue({ items: [report], total: 1, streakWeeks: 1, quarterSessions: 1 });
  vi.mocked(coachService.fetchCoachReportDetail).mockImplementation(async (id) => (id === report.id ? report : null));
  vi.mocked(coachService.fetchCoachTrendsFor).mockResolvedValue(trendsFor);
  vi.mocked(coachService.fetchLeaderMonthlySummary).mockResolvedValue(leaderMonthly);
  vi.mocked(coachService.fetchAllCoachClasses).mockResolvedValue(classes);
});

function renderScreen(entry: string | { pathname: string; state: unknown } = '/coach') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[entry]}>
        <CoachAdminScreen />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('Coach Oversight', () => {
  it('renders the roster with program health and every leader', async () => {
    renderScreen();
    expect(await screen.findByText('Bible Leader Coach')).toBeInTheDocument();
    expect(await screen.findByTestId('oversight-roster-avery')).toBeInTheDocument();
    expect(screen.getByText('Ezra Holt')).toBeInTheDocument();
  });

  it('opens a leader detail with development + classes', async () => {
    renderScreen();
    fireEvent.click(await screen.findByTestId('oversight-roster-avery'));
    expect(await screen.findByText('Development · the coaching conversation')).toBeInTheDocument();
    expect(screen.getByText('Classes')).toBeInTheDocument();
    // Comment composer for the session is present.
    expect(await screen.findByTestId('oversight-comment-s6')).toBeInTheDocument();
  });

  it("marks a held pipeline copy among a leader's classes as admin-only", async () => {
    const held = { ...report, id: 's7', date: '2026-07-17' };
    vi.mocked(coachService.fetchCoachReportSummaries).mockResolvedValue({
      items: [{ ...report, held: false }, { ...held, held: true }],
      total: 2,
      streakWeeks: 1,
      quarterSessions: 1,
    });
    vi.mocked(coachService.fetchCoachReportDetail).mockImplementation(async (id) => (id === held.id ? held : report));
    renderScreen();
    fireEvent.click(await screen.findByTestId('oversight-roster-avery'));

    expect(await screen.findByTestId('coach-pipeline-copy-s7')).toHaveTextContent('Pipeline copy, not visible to the leader');
    expect(screen.queryByTestId('coach-pipeline-copy-s6')).toBeNull();
  });

  it('shows why a comment on a held report was refused, and keeps the draft', async () => {
    vi.mocked(coachService.addCoachNote).mockRejectedValue(
      new coachService.CoachApiError(
        'x',
        409,
        'This report is held from its leader, so a note would email them about a report they cannot open. Release it first.',
      ),
    );
    renderScreen();
    fireEvent.click(await screen.findByTestId('oversight-roster-avery'));
    fireEvent.change(await screen.findByTestId('oversight-comment-s6'), { target: { value: 'Well led.' } });
    fireEvent.click(screen.getByTestId('oversight-comment-send-s6'));

    expect(await screen.findByTestId('oversight-comment-error-s6')).toHaveTextContent(
      'Refused (409): This report is held from its leader, so a note would email them about a report they cannot open. Release it first.',
    );
    expect(screen.getByTestId('oversight-comment-s6')).toHaveValue('Well led.');
  });

  it('falls back to available sessions for cluster mix when no monthly summary yet', async () => {
    vi.mocked(coachService.fetchLeaderMonthlySummary).mockResolvedValueOnce({ ...leaderMonthly, summary: null });
    renderScreen();
    fireEvent.click(await screen.findByTestId('oversight-roster-avery'));
    // Cluster mix still renders (never blank) using the sessions we have.
    expect(await screen.findByText(/Sessions so far/)).toBeInTheDocument();
    expect(screen.getByText('Building Ministry')).toBeInTheDocument();
    expect(screen.getByText('Teaching Craft')).toBeInTheDocument();
    // The old empty-state copy must be gone.
    expect(screen.queryByText(/appears once a monthly summary is available/)).not.toBeInTheDocument();
  });

  it('switches to program trends, and back to the roster from Dashboard', async () => {
    renderScreen();
    fireEvent.click(await screen.findByTestId('oversight-nav-trends'));
    expect(await screen.findByText('Leader leaderboard')).toBeInTheDocument();
    expect(screen.getByText('Dimension heat map')).toBeInTheDocument();
    expect(screen.getByTestId('oversight-nav-trends')).toHaveAttribute('aria-current', 'page');

    fireEvent.click(screen.getByTestId('oversight-nav-dashboard'));
    expect(await screen.findByText('Bible Leader Coach')).toBeInTheDocument();
  });

  it('still opens the class links view by location state, though the nav no longer offers it', async () => {
    renderScreen({ pathname: '/coach', state: { view: 'links' } });
    expect(await screen.findByText(/The meeting links your notetaker joins/)).toBeInTheDocument();
  });

  it('opens a view that is out of the nav by its address, and ignores one it does not know', async () => {
    const { unmount } = renderScreen('/coach?view=links');
    expect(await screen.findByText(/The meeting links your notetaker joins/)).toBeInTheDocument();
    unmount();
    renderScreen('/coach?view=nope');
    expect(await screen.findByText('Bible Leader Coach')).toBeInTheDocument();
  });

  it('says when each class meets and whether the notetaker can join it, and leads to the class schedule', async () => {
    vi.mocked(coachService.fetchAllCoachClasses).mockResolvedValue([
      ...classes,
      { ...classes[0], id: 'c2', name: 'Thursday — James', classDate: '2026-10-22', startTime: '19:00', timeZone: 'America/Chicago' },
    ]);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        {/* Class links is out of the nav for now; the view itself still opens. */}
        <MemoryRouter initialEntries={[{ pathname: '/coach', state: { view: 'links' } }]}>
          <Routes>
            <Route path="/coach" element={<CoachAdminScreen />} />
            <Route path="/coach/admin/classes" element={<div data-testid="admin-class-schedule-page" />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await screen.findByText('Thursday — James');
    expect(screen.getAllByTestId('oversight-class-when').map((el) => el.textContent)).toEqual([
      'Weekly',
      'Thursdays at 7:00 PM (America/Chicago)',
    ]);
    expect(screen.getAllByTestId('oversight-class-notetaker').map((el) => el.textContent?.trim())).toEqual([
      'Add the date, start time and time zone so the notetaker can join',
      'Notetaker records this class',
    ]);

    fireEvent.click(screen.getByTestId('oversight-links-schedule'));
    expect(await screen.findByTestId('admin-class-schedule-page')).toBeInTheDocument();
  });

  it('reaches the class schedule from the top navigation', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/coach']}>
          <Routes>
            <Route path="/coach" element={<CoachAdminScreen />} />
            <Route path="/coach/admin/classes" element={<div data-testid="admin-class-schedule-page" />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    fireEvent.click(await screen.findByTestId('oversight-nav-schedule'));
    expect(await screen.findByTestId('admin-class-schedule-page')).toBeInTheDocument();
  });

  it('opens a leader page from a clickable leader name in the trends tables', async () => {
    renderScreen();
    fireEvent.click(await screen.findByTestId('oversight-nav-trends'));
    await screen.findByText('Dimension heat map');
    // Every leader name across the trends tables is a button that opens that
    // leader's dedicated page. Clicking one drills into the leader detail view.
    const nameButtons = screen.getAllByTitle("Open Ezra Holt's page");
    expect(nameButtons.length).toBeGreaterThan(0);
    fireEvent.click(nameButtons[0]);
    expect(await screen.findByText('Development · the coaching conversation')).toBeInTheDocument();
  });
});

describe('the oversight nav', () => {
  const navKeys = () =>
    screen
      .getAllByTestId(/^oversight-nav-/)
      .map((el) => el.getAttribute('data-testid'));

  it('offers only what coaches need for now: Dashboard, Trends, Class schedule and My classes', async () => {
    renderScreen();
    await screen.findByTestId('oversight-roster-avery');
    await waitFor(() =>
      expect(navKeys()).toEqual(['oversight-nav-dashboard', 'oversight-nav-trends', 'oversight-nav-schedule', 'oversight-nav-my-classes']),
    );
    // By name too: none of the removed entries is left in the nav.
    expect(screen.getByTestId('oversight-nav-dashboard').closest('nav')).toHaveTextContent(/^DashboardTrendsClass scheduleMy classes$/);
  });

  it('leaves out My classes for an admin who is also a leader', async () => {
    vi.mocked(coachService.fetchCoachMe).mockResolvedValue({ isAdmin: true, isCoach: true } as never);
    renderScreen();
    await screen.findByTestId('oversight-roster-avery');
    await waitFor(() => expect(navKeys()).toEqual(['oversight-nav-dashboard', 'oversight-nav-trends', 'oversight-nav-schedule']));
  });

  it('has no Coach Settings entry: the gear is gone and the avatar is not a control', async () => {
    renderScreen();
    await screen.findByTestId('oversight-roster-avery');
    expect(screen.queryByLabelText(/settings/i)).toBeNull();
    expect(screen.queryByText('⚙')).toBeNull();
  });

  it('opens My classes on the leader-style Sessions page', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/coach']}>
          <Routes>
            <Route path="/coach" element={<CoachAdminScreen />} />
            <Route path="/coach/sessions" element={<div data-testid="own-sessions-page" />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    fireEvent.click(await screen.findByTestId('oversight-nav-my-classes'));
    expect(await screen.findByTestId('own-sessions-page')).toBeInTheDocument();
  });
});

describe('Coach Oversight on a phone', () => {
  let restore: () => void = () => {};
  afterEach(() => restore());

  it('folds the nav into a Menu button that opens it as a list and closes on a choice', async () => {
    restore = foldedNavViewport();
    renderScreen();
    await screen.findByTestId('oversight-roster-avery');
    expect(screen.queryByTestId('oversight-nav-trends')).toBeNull();

    const menu = screen.getByTestId('oversight-menu-button');
    expect(menu).toHaveAccessibleName('Menu');
    expect(menu).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(menu);
    expect(menu).toHaveAttribute('aria-expanded', 'true');
    const list = screen.getByTestId('oversight-menu');
    expect(within(list).getAllByRole('button').map((b) => b.textContent)).toEqual(['Dashboard', 'Trends', 'Class schedule', 'My classes']);
    expect(within(list).getByRole('button', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page');

    fireEvent.click(within(list).getByRole('button', { name: 'Trends' }));
    expect(await screen.findByText('Leader leaderboard')).toBeInTheDocument();
    expect(screen.queryByTestId('oversight-menu')).toBeNull();
  });

  it("stacks a class card's comment count and Deep dive under the session instead of squeezing it", async () => {
    restore = phoneViewport();
    renderScreen();
    fireEvent.click(await screen.findByTestId('oversight-roster-avery'));
    expect(await screen.findByTestId('oversight-class-head-s6')).toHaveAttribute('data-layout', 'stacked');
  });

  it('keeps the dimension names in view while the dates scroll sideways', async () => {
    restore = phoneViewport();
    renderScreen();
    fireEvent.click(await screen.findByTestId('oversight-roster-avery'));
    const names = await screen.findAllByTestId('oversight-dim-name');
    expect(names[0]).toHaveTextContent('Structure & Flow');
    for (const n of names) expect(n).toHaveStyle({ position: 'sticky', left: '0px' });
  });

  it('keeps leader names in view in the trends tables, and stacks the priority matrix', async () => {
    restore = phoneViewport();
    renderScreen();
    fireEvent.click(await screen.findByTestId('oversight-roster-avery'));
    await screen.findByTestId('oversight-class-head-s6');
    fireEvent.click(screen.getByTestId('oversight-menu-button'));
    fireEvent.click(within(screen.getByTestId('oversight-menu')).getByRole('button', { name: 'Trends' }));
    await screen.findByText('Leader leaderboard');

    const ranked = screen.getAllByTestId('oversight-leaderboard-name');
    expect(ranked[0]).toHaveTextContent('1Ezra Holt');
    expect(ranked[0]).toHaveStyle({ position: 'sticky' });
    for (const n of screen.getAllByTestId('oversight-heat-name')) expect(n).toHaveStyle({ position: 'sticky' });
    for (const row of screen.getAllByTestId('oversight-priority-row')) expect(row).toHaveAttribute('data-layout', 'stacked');
  });

  it("gives a class card's session name and comment field the card's whole width, edge to edge", async () => {
    restore = phoneViewport();
    renderScreen();
    fireEvent.click(await screen.findByTestId('oversight-roster-avery'));
    // The session's name, topic and study get a line of their own under the score and date
    expect(await screen.findByTestId('oversight-class-meta-s6')).toHaveTextContent('Lesson 9 · Wealth & Patience · Saturday Morning Study');
    expect(within(screen.getByTestId('oversight-class-head-s6')).getByText('1 comments')).toBeInTheDocument();
    // The field above its button, not squeezed beside it
    expect(screen.getByTestId('oversight-comment-row-s6')).toHaveAttribute('data-layout', 'stacked');
    expect(screen.getByTestId('oversight-comment-s6')).toHaveStyle({ width: '100%' });
    // No card inset in the page on a phone
    expect(screen.getByTestId('coach-frame')).toHaveAttribute('data-layout', 'edge');
  });

  it("names a session once when its topic is its title", async () => {
    restore = phoneViewport();
    const sameTopic = { ...report, topic: report.session };
    vi.mocked(coachService.fetchCoachReportDetail).mockImplementation(async (id) => (id === report.id ? sameTopic : null));
    renderScreen();
    fireEvent.click(await screen.findByTestId('oversight-roster-avery'));
    expect(await screen.findByTestId('oversight-class-meta-s6')).toHaveTextContent(/^Lesson 9 · Saturday Morning Study/);
  });

  it('lays the same tables out as before on a desktop', async () => {
    renderScreen();
    fireEvent.click(await screen.findByTestId('oversight-roster-avery'));
    expect(await screen.findByTestId('oversight-class-head-s6')).toHaveAttribute('data-layout', 'row');
    for (const n of await screen.findAllByTestId('oversight-dim-name')) expect(n).not.toHaveStyle({ position: 'sticky' });
    expect(screen.queryByTestId('oversight-class-meta-s6')).toBeNull();
    expect(screen.getByTestId('oversight-comment-row-s6')).toHaveAttribute('data-layout', 'row');
    expect(screen.getByTestId('coach-frame')).toHaveAttribute('data-layout', 'card');
  });
});

describe("a leader's classes on the oversight page", () => {
  // The notetaker recorded an empty meeting: the report scored nothing
  const empty = { ...report, id: 'empty', date: '2026-07-25', dateLabel: 'Jul 25, 2026', score: 0, base: 0, newcomerBonus: 0, sizeBonus: 0, dimensions: report.dimensions.map((d) => ({ ...d, score: null })) };

  it('leave out a session in which no class was recorded, and do not count it', async () => {
    vi.mocked(coachService.fetchCoachReportSummaries).mockResolvedValue({ items: [empty, report], total: 2, streakWeeks: 1, quarterSessions: 2 });
    vi.mocked(coachService.fetchCoachReportDetail).mockImplementation(async (id) => (id === report.id ? report : id === empty.id ? empty : null));
    renderScreen();
    fireEvent.click(await screen.findByTestId('oversight-roster-avery'));
    expect(await screen.findByTestId('oversight-class-s6')).toBeInTheDocument();
    expect(screen.queryByTestId('oversight-class-empty')).toBeNull();
    expect(screen.queryByTestId('oversight-class-pending-empty')).toBeNull();
    expect(screen.getByText('Saturday Morning Study · 1 session')).toBeInTheDocument();
    // The latest session the page describes is the recorded one
    expect(vi.mocked(coachService.fetchCoachReportDetail).mock.calls.map(([id]) => id)).not.toContain('empty');
  });

  it("leave it off the leader's score trend", async () => {
    vi.mocked(coachService.fetchCoachTrendsFor).mockResolvedValue({
      ...trendsFor,
      scoreSeries: [...trendsFor.scoreSeries, { date: '2026-07-25', dateLabel: 'Jul 25', reportId: 'empty', session: 'L10', score: 0, status: 'Early Stage' }],
    });
    renderScreen();
    fireEvent.click(await screen.findByTestId('oversight-roster-avery'));
    const chart = await screen.findByRole('img', { name: 'Session score over time' });
    // The two recorded classes, not a third point at 0
    expect(chart.querySelectorAll('circle')).toHaveLength(2);
    expect(within(chart as unknown as HTMLElement).queryByText('Jul 25')).toBeNull();
  });
});

describe('adding a leader', () => {
  const fillInvite = async () => {
    fireEvent.click(await screen.findByTestId('oversight-add-leader'));
    fireEvent.change(screen.getByTestId('oversight-invite-name'), { target: { value: 'Ezra Holt' } });
    fireEvent.change(screen.getByTestId('oversight-invite-email'), { target: { value: 'joel2@example.test' } });
    fireEvent.click(screen.getByTestId('oversight-invite-send'));
  };

  it("shows the server's refusal of a name whose id is taken, and keeps the form open", async () => {
    vi.mocked(coachService.addCoachLeader).mockRejectedValue(
      new coachService.CoachApiError(
        'admin/leaders',
        409,
        'Another leader already uses the id "ezra-holt". Enter a different name.',
      ),
    );
    renderScreen();
    await fillInvite();

    expect(await screen.findByTestId('oversight-invite-error')).toHaveTextContent(
      'Another leader already uses the id "ezra-holt". Enter a different name.',
    );
    expect(screen.getByTestId('oversight-invite-modal')).toBeInTheDocument();
    expect(screen.getByTestId('oversight-invite-name')).toHaveValue('Ezra Holt');
  });

  it("shows the server's refusal of a name that contains another leader's keyword, and keeps the form open", async () => {
    const refusal =
      'Name refused: it contains "tuesday night", a keyword of evan-ellis. Their sessions would be routed to that leader. Enter a different name or change that leader\'s keywords first.';
    vi.mocked(coachService.addCoachLeader).mockRejectedValue(new coachService.CoachApiError('admin/leaders', 409, refusal));
    renderScreen();
    await fillInvite();

    expect(await screen.findByTestId('oversight-invite-error')).toHaveTextContent(refusal);
    expect(screen.getByTestId('oversight-invite-modal')).toBeInTheDocument();
    expect(screen.getByTestId('oversight-invite-name')).toHaveValue('Ezra Holt');
  });

  it('holds an address that breaks the rule before it reaches the server, naming the rule', async () => {
    vi.mocked(coachService.addCoachLeader).mockClear();
    renderScreen();
    fireEvent.click(await screen.findByTestId('oversight-add-leader'));
    fireEvent.change(screen.getByTestId('oversight-invite-name'), { target: { value: 'Ezra Holt' } });
    fireEvent.change(screen.getByTestId('oversight-invite-email'), { target: { value: 'ezra.@example.test' } });
    fireEvent.click(screen.getByTestId('oversight-invite-send'));

    expect(await screen.findByTestId('oversight-invite-error')).toHaveTextContent(coachService.EMAIL_RULE);
    expect(coachService.addCoachLeader).not.toHaveBeenCalled();
  });

  it('opens the new leader by the id the server returned', async () => {
    vi.mocked(coachService.addCoachLeader).mockResolvedValue({
      id: 'ezra-holt-2',
      name: 'Ezra Holt',
      group: '',
      coachName: '',
      sessionCount: 0,
      latest: null,
    });
    renderScreen();
    await fillInvite();

    await waitFor(() => expect(screen.queryByTestId('oversight-invite-modal')).toBeNull());
    await waitFor(() =>
      expect(coachService.fetchCoachReportSummaries).toHaveBeenCalledWith(0, 50, 'ezra-holt-2'),
    );
  });
});

describe("a leader's older classes", () => {
  it('offers a retry when the next page fails, and loads it on retry', async () => {
    const row = (i: number) => ({ ...report, id: `s${i}`, date: `2026-07-${String(17 - i).padStart(2, '0')}` });
    const first = [report, row(1), row(2), row(3), row(4)];
    vi.mocked(coachService.fetchCoachReportSummaries).mockClear();
    vi.mocked(coachService.fetchCoachReportSummaries)
      .mockResolvedValueOnce({ items: first, total: 7, streakWeeks: 1, quarterSessions: 1 })
      .mockRejectedValueOnce(new coachService.CoachApiError('admin/coaches/avery/reports/summary', 500, ''))
      .mockResolvedValueOnce({ items: [row(5), row(7)], total: 7, streakWeeks: 1, quarterSessions: 1 });
    renderScreen();
    fireEvent.click(await screen.findByTestId('oversight-roster-avery'));
    fireEvent.click(await screen.findByText('Older →'));

    expect(await screen.findByText('Could not load these classes.')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('oversight-classes-retry'));

    expect(await screen.findByTestId('oversight-class-pending-s5')).toBeInTheDocument();
    expect(coachService.fetchCoachReportSummaries).toHaveBeenCalledTimes(3);
  });
});
