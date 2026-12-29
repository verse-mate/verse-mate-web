/**
 * Smoke tests for the coaching-dashboard screens (Home / Sessions / Trends).
 * They mock the /coach service + AppContext so the screens render against
 * realistic data without a backend, guarding against runtime crashes and
 * confirming the key design elements + real-data wiring land on the page.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import CoachDashboardScreen from './CoachDashboardScreen';
import CoachSessionsScreen from './CoachSessionsScreen';
import CoachTrendsScreen from './CoachTrendsScreen';
import * as coachService from '@/services/coachService';
import { phoneViewport } from '@/test/viewport';
import type {
  CoachReport,
  CoachMe,
  CoachTrends,
  CoachClass,
  LeaderMonthlyResponse,
} from '@/services/coachService';

vi.mock('@/services/coachService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/coachService')>();
  return {
    ...actual,
    fetchCoachMe: vi.fn(),
    fetchCoachReportSummaries: vi.fn(),
    fetchCoachTrends: vi.fn(),
    fetchCoachClasses: vi.fn(),
    fetchNotetakerStatus: vi.fn(),
    fetchNotetakerActivity: vi.fn(),
    fetchMyMonthlySummary: vi.fn(),
    fetchAdminCoaches: vi.fn(),
    fetchCoachTrendsFor: vi.fn(),
    fetchAllCoachClasses: vi.fn(),
    fetchCoachReportDetail: vi.fn(),
    mintRecordingUrl: vi.fn(),
  };
});

vi.mock('@/contexts/AppContext', () => ({
  useApp: () => ({
    state: {
      isSignedIn: true,
      userFirstName: 'Avery',
      userLastName: 'Hollis',
      userEmail: 'avery@example.com',
      userAvatarUrl: '',
    },
  }),
}));

const me: CoachMe = {
  isCoach: true,
  isAdmin: false,
  profile: { id: 'avery', name: 'Avery Hollis', email: 'avery@example.com', group: 'Saturday Morning', coachName: '' },
  zoomLink: '',
  affiliatedChurch: '',
  bibleCoach: '',
  model: 'v3',
  clusters: [],
  statusBands: [],
};

function makeReport(over: Partial<CoachReport> = {}): CoachReport {
  return {
    id: 'L9',
    date: '2026-07-18',
    dateLabel: 'July 18, 2026',
    session: 'James — Lesson 9: Wealth & Patience',
    topic: 'James 4:13–5:12',
    duration: '~2 hr 18 min',
    attendees: 28,
    newcomers: 6,
    score: 87,
    base: 83.7,
    newcomerBonus: 5,
    sizeBonus: 3,
    status: 'Exceptional',
    statusEmoji: '🔷',
    clusters: [
      { name: 'Teaching Craft', weight: 33, scorePct: 92, contribution: 30 },
      { name: 'Being Real', weight: 18, scorePct: 90, contribution: 16 },
    ],
    dimensions: Array.from({ length: 12 }, (_, i) => ({
      n: i + 1,
      name: `Dimension ${i + 1}`,
      score: (i % 5) + 1,
      note: `Coach note for dimension ${i + 1}.`,
    })),
    bigIdeas: ['Faith without works is dead', 'Your riches have already rotted'],
    feedback: {
      headline: 'A newcomer-heavy Saturday with excellent teaching craft.',
      strengths: ['The newcomer multiplication system — nine named pairings'],
      improvements: ['Three monologue stretches exceeded the target'],
      recommendations: ['Break any explanation past 90 seconds with a question'],
      overview: [],
      strengthsProse: [{ title: 'Newcomer multiplication', paragraphs: ['Nine pairings in under two minutes.'] }],
      improvementsProse: [{ title: 'Monologues', paragraphs: ['Three stretches ran long.'] }],
      recommendationsProse: [{ title: 'Break long explanations', paragraphs: ['Pause at 60–90s and ask a question.'] }],
    },
    sections: [
      {
        title: 'Key moments',
        moments: [{ timestamp: '02:07:16', detail: "Mike's heart-attack confession\n\nWhat happened: A disclosure.\n\nMake it bigger: Land it with one forward step." }],
      },
      {
        title: 'Application questions',
        bullets: ['Mike, what are you thinking about your wealth? — Level 4 — apply to life — The session signature moment.'],
      },
    ],
    ...over,
  };
}

const reports: CoachReport[] = [
  makeReport(),
  makeReport({ id: 'L8', date: '2026-07-11', dateLabel: 'July 11, 2026', session: 'James — Lesson 8', score: 82, status: 'Strong' }),
];

const trends: CoachTrends = {
  scoreSeries: [
    { date: '2026-07-11', dateLabel: 'Jul 11', reportId: 'r8', session: 'L8', score: 82, status: 'Strong' },
    { date: '2026-07-18', dateLabel: 'Jul 18', reportId: 'r9', session: 'L9', score: 87, status: 'Exceptional' },
  ],
  clusterSeries: [],
  dimensionSeries: [
    { date: '2026-07-11', dateLabel: 'Jul 11', 'Dimension 1': 4 },
    { date: '2026-07-18', dateLabel: 'Jul 18', 'Dimension 1': 5 },
  ],
  delta: { score: 5, from: 82, to: 87, fromLabel: 'Jul 11', toLabel: 'Jul 18' },
};

const classes: CoachClass[] = [
  { id: 'sat', name: 'James — Riverbend Sunday Group', classDate: null, recurrence: 'weekly', zoomLink: 'https://zoom.us/j/1', startTime: null, timeZone: null, notetaker: true, shareUrl: null },
];

const monthly: LeaderMonthlyResponse = {
  profile: { id: 'avery', name: 'Avery Hollis', group: 'Saturday Morning' },
  availableMonths: ['2026-06'],
  summary: {
    month: '2026-06',
    monthLabel: 'June 2026',
    priorMonthLabel: 'May 2026',
    leaderId: 'avery',
    leaderName: 'Avery Hollis',
    group: 'Saturday Morning',
    sessionsCount: 6,
    composite: 82.4,
    status: { label: 'Strong', emoji: '🟢' },
    priorComposite: 74.9,
    delta: 7.5,
    clusterAvg: { tc: 80, bm: 76, ep: 77, br: 83 },
    glance: {
      rows: [{ date: '2026-06-27', session: 'James L7', bm: 87, tc: 88, ep: 80, br: 90, composite: 92.5, status: 'Exceptional' }],
      avg: { bm: 76, tc: 80, ep: 77, br: 83, composite: 82.4, status: 'Strong' },
    },
    trajectory: [
      { date: '2026-06-13', session: 'James L5', composite: 86.3, status: 'Exceptional', delta: null },
      { date: '2026-06-27', session: 'James L7', composite: 92.5, status: 'Exceptional', delta: 6.2 },
    ],
    clusters: [
      { key: 'TC', name: 'Teaching Craft', weight: 33, avgPct: 80, statusLabel: 'Strong', strongestDim: { name: 'Scripture', val: 5 }, weakestDim: { name: 'Visual Aids', val: 3 }, insight: 'Visual Aids is the bottleneck.' },
    ],
    strengths: [{ text: '22+ cross-references', session: '06-04' }],
    growth: [{ text: 'Visual Aids at 2/5', session: '06-04' }],
    trends: ['Six sessions, a strong within-month arc.'],
    conversationGuide: [],
    focus: { clusterName: 'Building Ministry', clusterPct: 76, goals: ['Name an apprentice for July'] },
    sessions: [
      {
        date: '2026-06-27',
        session: 'James L7',
        composite: 92.5,
        status: 'Exceptional',
        dimensions: [{ n: 1, name: 'Session Structure', cluster: 'Teaching Craft', score: 4, note: 'Blueprint executed.' }],
      },
    ],
  },
};

function renderAt(path: string, element: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/coach" element={element} />
          <Route path="/coach/sessions" element={element} />
          <Route path="/coach/trends" element={element} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(coachService.fetchCoachMe).mockResolvedValue(me);
  vi.mocked(coachService.fetchCoachReportSummaries).mockResolvedValue({
    items: reports,
    total: reports.length,
    streakWeeks: 14,
    quarterSessions: 13,
  });
  vi.mocked(coachService.fetchCoachTrends).mockResolvedValue(trends);
  vi.mocked(coachService.fetchCoachClasses).mockResolvedValue(classes);
  vi.mocked(coachService.fetchNotetakerStatus).mockResolvedValue({ known: false, connected: false, zoomEmail: null, connectUrl: '', portalConnectUrl: '', canManageMeetings: false });
  vi.mocked(coachService.fetchNotetakerActivity).mockResolvedValue({ available: false, classes: {} });
  vi.mocked(coachService.fetchMyMonthlySummary).mockResolvedValue(monthly);
  vi.mocked(coachService.fetchCoachReportDetail).mockImplementation(
    async (id) => reports.find((r) => r.id === id) ?? null,
  );
  vi.mocked(coachService.fetchAdminCoaches).mockResolvedValue([
    { id: 'avery', name: 'Avery Hollis', group: 'Saturday Morning', coachName: '', sessionCount: 2, latest: null },
  ]);
  vi.mocked(coachService.fetchCoachTrendsFor).mockResolvedValue(trends);
  vi.mocked(coachService.fetchAllCoachClasses).mockResolvedValue(
    classes.map((c) => ({ ...c, leader: { id: 'avery', name: 'Avery Hollis', email: 'b@x.com' } })),
  );
});

describe('Coaching dashboard, Home', () => {
  it('renders the greeting, latest score, next class and session detail', async () => {
    renderAt('/coach', <CoachDashboardScreen />);
    // Session detail header (waits for reports to resolve).
    expect((await screen.findAllByText('James — Lesson 9: Wealth & Patience')).length).toBeGreaterThan(0);
    // Latest score shown as a letter grade + real /100 composite (tile + ring).
    expect(screen.getAllByText(/87\/100/).length).toBeGreaterThan(0);
    // Next class band pulls the recurring class.
    expect(screen.getByText('James — Riverbend Sunday Group')).toBeInTheDocument();
    // Session detail header + tabs.
    expect(screen.getByTestId('coach-tab-scorecard')).toBeInTheDocument();
  });

  it('takes the streak and the quarter count from the server, not from the page it holds', async () => {
    renderAt('/coach', <CoachDashboardScreen />);
    expect(await screen.findByText(/14-week streak · 13 sessions this quarter/)).toBeInTheDocument();
  });

  it('clears a failed session detail when Retry is pressed', async () => {
    let fail = true;
    vi.mocked(coachService.fetchCoachReportDetail).mockImplementation(async (id) => {
      if (fail) throw new coachService.CoachApiError(`reports/${id}`, 500, 'boom');
      return reports.find((r) => r.id === id) ?? null;
    });

    renderAt('/coach', <CoachDashboardScreen />);
    await screen.findByTestId('coach-error');
    fail = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByTestId('coach-tab-scorecard', {}, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.queryByTestId('coach-error')).toBeNull();
  });

  it('offers the RECORDING on a session VerseMate ingested', async () => {
    // The component and its endpoint both existed and were tested, and neither
    // was reachable: SessionNotes (which mounts it) renders only on the
    // admin-gated manage screen, so a leader opening their own session saw
    // nothing. Found by driving the real portal against a real backend.
    vi.mocked(coachService.fetchCoachReportDetail).mockImplementation(async (id) => {
      const found = reports.find((r) => r.id === id) ?? null;
      return found && found.id === reports[0].id ? ({ ...found, hasRetainedRecording: true } as CoachReport) : found;
    });

    renderAt('/coach', <CoachDashboardScreen />);
    expect(
      await screen.findByTestId(`coach-recording-play-${reports[0].id}`),
    ).toBeInTheDocument();
    // And nothing is minted just by opening the session.
    expect(coachService.mintRecordingUrl).not.toHaveBeenCalled();
  });

  it('offers NOTHING when the session has no retained recording', async () => {
    renderAt('/coach', <CoachDashboardScreen />);
    await screen.findByText(/Good (morning|afternoon|evening), Avery/);
    expect(
      screen.queryByTestId(`coach-recording-play-${reports[0].id}`),
    ).toBeNull();
  });

  it('switches to the Scorecard tab and expands a dimension', async () => {
    renderAt('/coach', <CoachDashboardScreen />);
    fireEvent.click(await screen.findByTestId('coach-tab-scorecard'));
    fireEvent.click(await screen.findByTestId('coach-dim-1'));
    expect(screen.getByText('COACH FEEDBACK')).toBeInTheDocument();
  });
});

describe('Coaching dashboard, Sessions', () => {
  it('lists recurring classes and past sessions with the view action', async () => {
    renderAt('/coach/sessions', <CoachSessionsScreen />);
    expect(await screen.findByText('James — Riverbend Sunday Group')).toBeInTheDocument();
    expect(screen.getAllByTestId('coach-view-report').length).toBeGreaterThan(0);
    // Add form toggles.
    fireEvent.click(screen.getByTestId('coach-sessions-add'));
    expect(screen.getByTestId('coach-class-form')).toBeInTheDocument();
  });
});

describe('Coaching dashboard, Trends', () => {
  it('renders the monthly summary band and per-session detail', async () => {
    renderAt('/coach/trends', <CoachTrendsScreen />);
    expect(await screen.findByText('MONTHLY COACHING SUMMARY')).toBeInTheDocument();
    // "June 2026" appears in both the month pill and the summary band.
    expect(screen.getAllByText('June 2026').length).toBeGreaterThan(0);
    // Per-session appendix expands.
    fireEvent.click(await screen.findByTestId('coach-appendix-0'));
    expect(screen.getByText('Session Structure')).toBeInTheDocument();
  });
});

describe('Coaching dashboard, top bar', () => {
  it('shows who is signed in without a way into a separate settings page', async () => {
    renderAt('/coach', <CoachDashboardScreen />);
    const avatar = await screen.findByTestId('coach-profile-avatar');
    expect(avatar.tagName).toBe('SPAN');
    expect(avatar).toHaveAttribute('aria-hidden');
    expect(screen.queryByLabelText(/settings/i)).toBeNull();
    expect(screen.getByTestId('coach-nav')).toHaveAttribute('data-layout', 'inline');
    expect(screen.getByTestId('coach-frame')).toHaveAttribute('data-layout', 'card');
  });
});

describe('Coaching dashboard on a phone', () => {
  let restore: () => void = () => {};
  beforeEach(() => {
    restore = phoneViewport();
  });
  afterEach(() => restore());

  it('gives the nav a row of its own under the brand and the avatar', async () => {
    renderAt('/coach', <CoachDashboardScreen />);
    const nav = await screen.findByTestId('coach-nav');
    expect(nav).toHaveAttribute('data-layout', 'own-row');
    expect(within(nav).getAllByRole('link').map((l) => l.textContent)).toEqual(['Home', 'Sessions', 'Trends']);
    expect(within(nav).queryByTestId('coach-profile-avatar')).toBeNull();
    expect(screen.getByTestId('coach-profile-avatar')).toBeInTheDocument();
  });

  it('fills the screen edge to edge rather than insetting a card in the page', async () => {
    renderAt('/coach', <CoachDashboardScreen />);
    await screen.findByTestId('coach-nav');
    expect(screen.getByTestId('coach-frame')).toHaveAttribute('data-layout', 'edge');
  });

  it('stacks the trajectory, gives the facts box two columns, and stacks each scorecard row', async () => {
    renderAt('/coach', <CoachDashboardScreen />);
    expect(await screen.findByTestId('coach-trajectory')).toHaveAttribute('data-layout', 'stacked');
    expect(screen.getByTestId('coach-session-facts')).toHaveStyle({ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' });
    fireEvent.click(screen.getByTestId('coach-tab-scorecard'));
    expect(await screen.findByTestId('coach-dim-1')).toHaveAttribute('data-layout', 'stacked');
    for (const row of screen.getAllByTestId('coach-cluster-row')) expect(row).toHaveAttribute('data-layout', 'stacked');
  });

  it('stacks each past session into a small card', async () => {
    renderAt('/coach/sessions', <CoachSessionsScreen />);
    const rows = await screen.findAllByTestId('coach-past-session');
    for (const row of rows) expect(row).toHaveAttribute('data-layout', 'stacked');
  });

  it('stacks the per-session rows on Trends and keeps the glance table labelled', async () => {
    renderAt('/coach/trends', <CoachTrendsScreen />);
    const row = await screen.findByTestId('coach-appendix-0');
    expect(row).toHaveAttribute('data-layout', 'stacked');
    for (const label of screen.getAllByTestId('coach-glance-label')) expect(label).toHaveStyle({ position: 'sticky' });
    fireEvent.click(row);
    for (const line of screen.getAllByTestId('coach-appendix-dimension')) expect(line).toHaveAttribute('data-layout', 'stacked');
  });
});

describe('Coaching dashboard, admin drill-in', () => {
  it('renders a leader’s dashboard via the per-leader endpoints with the admin context bar', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/coach/leader/avery']}>
          <Routes>
            <Route path="/coach/leader/:coachId" element={<CoachDashboardScreen />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect((await screen.findAllByText('James — Lesson 9: Wealth & Patience')).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/87\/100/).length).toBeGreaterThan(0);
    expect(screen.getByTestId('coach-admin-tools')).toBeInTheDocument();
    expect(screen.getByText(/All leaders/)).toBeInTheDocument();
    expect(await screen.findByText(/Admin view · Avery Hollis/)).toBeInTheDocument();
    expect(screen.getByText(/14-week streak · 13 sessions this quarter/)).toBeInTheDocument();
    expect(vi.mocked(coachService.fetchCoachReportSummaries).mock.calls).toEqual([[0, 50, 'avery']]);
    const details = vi.mocked(coachService.fetchCoachReportDetail).mock.calls;
    expect(details.length).toBeGreaterThan(0);
    expect(details.every(([, coachId]) => coachId === 'avery')).toBe(true);
  });
});
