import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { primeRubricCache } from '@/hooks/useRubric';
import { REPLAY_BLOCK_CLASS } from '@/lib/analyticsPrivacy';
import * as coachService from '@/services/coachService';
import type { CoachReport } from '@/services/coachService';
import type { RubricContract } from '@/services/rubric';
import CoachSessionDetail from './CoachSessionDetail';
import ReportCard from './ReportCard';
import ReportDetail from './ReportDetail';

const REPORT = {
  id: 'r1',
  date: '2026-08-29',
  dateLabel: 'August 29, 2026',
  session: 'Obadiah, Lesson 4',
  topic: 'Obadiah 1',
  score: 84,
  base: 84,
  newcomerBonus: 0,
  sizeBonus: 0,
  status: 'Strong',
  statusEmoji: '🟢',
  clusters: [{ name: 'Teaching Craft', weight: 33, scorePct: 80, contribution: 26.4 }],
  dimensions: [
    { n: 1, name: 'Session Structure', score: 4, note: 'Followed the blueprint closely.' },
    { n: 2, name: 'Scripture Engagement', score: 3, note: 'Two cross references, aim for six.' },
  ],
  bigIdeas: ['Pride blinds the proud'],
  feedback: {
    headline: 'A strong session.',
    strengths: [],
    improvements: [],
    recommendations: [],
    recommendationsProse: [
      { title: 'Hold silence for five seconds', paragraphs: ['Wait before rescuing a quiet room.'] },
    ],
  },
  sections: [
    {
      title: 'Application questions',
      bullets: ['What does pride cost you? — Level 4 — heart level — Asked after a pause.'],
    },
  ],
  attachedRecordingUrl: 'https://zoom.us/rec/abc',
} as unknown as CoachReport;

const RUBRIC: RubricContract = {
  model: 'v3-weighted-100',
  clusters: [{ name: 'Teaching Craft', weight: 33 }],
  dimensions: [
    { n: 1, name: 'Session Structure', cluster: 'Teaching Craft', clusterWeight: 33, what: 'The blueprint.', target: 'All ten steps, well paced' },
    { n: 2, name: 'Scripture Engagement', cluster: 'Teaching Craft', clusterWeight: 33, what: 'Cross references.', target: 'Six or more cross references' },
  ],
  statusBands: [],
  dimensionBands: [
    { min: 5, label: 'Exemplary' },
    { min: 4, label: 'Strong' },
    { min: 3, label: 'On target' },
    { min: 1, label: 'Early stage' },
  ],
};

const WITHOUT_QUESTIONS = { ...REPORT, sections: [] } as unknown as CoachReport;

function renderDetail(
  report: CoachReport,
  props: { coachId?: string; held?: boolean; leaderName?: string } = {},
) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <CoachSessionDetail report={report} delta={2} {...props} />
    </QueryClientProvider>,
  );
}

const printRegion = () => screen.getByTestId('coach-print-region');
const printNow = () => fireEvent.click(printButton());
const printButton = () => screen.getByRole('button', { name: /download pdf/i });

describe('saving a report as a PDF', () => {
  let print: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    primeRubricCache(RUBRIC);
    vi.spyOn(coachService, 'fetchCoachReportDetail').mockResolvedValue(null);
    print = vi.fn();
    vi.stubGlobal('print', print);
  });
  afterEach(() => {
    act(() => {
      window.dispatchEvent(new Event('afterprint'));
    });
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('opens the print dialog for a report with no stored PDF', () => {
    renderDetail(REPORT);
    fireEvent.click(printButton());
    expect(print).toHaveBeenCalledTimes(1);
  });

  it('downloads the stored file, and never opens the print dialog, for a report with a Drive file', () => {
    renderDetail({ ...REPORT, pdfUrl: 'https://drive.google.com/file/d/abc123/view' } as CoachReport);
    const link = screen.getByRole('link', { name: /download pdf/i });
    expect(link).toHaveAttribute('href', 'https://drive.google.com/uc?export=download&id=abc123');
    fireEvent.click(link);
    expect(print).not.toHaveBeenCalled();
  });

  it('prints for a stored link that is a folder, not a file', () => {
    renderDetail({ ...REPORT, pdfUrl: 'https://drive.google.com/drive/folders/xyz' } as CoachReport);
    fireEvent.click(printButton());
    expect(print).toHaveBeenCalledTimes(1);
  });

  it('offers the same button to an admin opening a leader\'s dashboard', () => {
    renderDetail(REPORT, { coachId: 'leader-1' });
    fireEvent.click(printButton());
    expect(print).toHaveBeenCalledTimes(1);
  });

  it('has the print copy on the page, with the report in it, at the moment the dialog opens', () => {
    let atPrint: string | null = null;
    print.mockImplementation(() => {
      atPrint = screen.queryByTestId('coach-print-region')?.textContent ?? null;
    });
    renderDetail(REPORT);
    printNow();
    expect(atPrint).toContain('Followed the blueprint closely.');
  });

  it('prints the whole report with its header, every dimension with score, rating, target and note, and each recommendation once', () => {
    renderDetail(REPORT, { leaderName: 'Avery Hollis' });
    printNow();
    const region = within(printRegion());

    expect(region.getByRole('heading', { name: 'Obadiah, Lesson 4' })).toBeInTheDocument();
    expect(region.getByText('Obadiah 1 · August 29, 2026')).toBeInTheDocument();
    expect(region.getByText(/84\/100/)).toBeInTheDocument();
    expect(region.getByText(/▲ 2 pts vs\. last/)).toBeInTheDocument();
    expect(region.getByText('A strong session.')).toBeInTheDocument();
    expect(region.getByText('4/5 · Strong')).toBeInTheDocument();
    expect(region.getByText('All ten steps, well paced')).toBeInTheDocument();
    expect(region.getByText('Followed the blueprint closely.')).toBeInTheDocument();
    expect(region.getByText('3/5 · On target')).toBeInTheDocument();
    expect(region.getByText('Six or more cross references')).toBeInTheDocument();
    expect(region.getByText('Two cross references, aim for six.')).toBeInTheDocument();
    expect(region.getByText(/Teaching Craft/)).toBeInTheDocument();
    expect(region.getByText(/What does pride cost you\?/)).toBeInTheDocument();
    expect(region.getAllByText('Hold silence for five seconds')).toHaveLength(1);
  });

  it('leaves the change since the last session out of the header when there is none', () => {
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <CoachSessionDetail report={REPORT} delta={null} />
      </QueryClientProvider>,
    );
    printNow();
    expect(within(printRegion()).queryByText(/vs\. last/)).toBeNull();
  });

  it('prints the same report whichever tab is open, and leaves that tab open afterwards', () => {
    renderDetail(REPORT);
    fireEvent.click(screen.getByTestId('coach-tab-scorecard'));
    expect(screen.getByTestId('coach-dim-1')).toBeInTheDocument();
    printNow();
    const region = within(printRegion());
    expect(region.getByText('A strong session.')).toBeInTheDocument();
    expect(region.getByText(/What does pride cost you\?/)).toBeInTheDocument();
    act(() => {
      window.dispatchEvent(new Event('afterprint'));
    });
    expect(screen.getByTestId('coach-dim-1')).toBeInTheDocument();
    expect(screen.queryByTestId('coach-metrics-link')).toBeNull();
  });

  it('prints the report only: no tabs, buttons, prompts or recording link, and the screen is unchanged after', () => {
    renderDetail(REPORT);
    const detail = screen.getByTestId('coach-session-detail');
    expect(detail.querySelector('a[href="https://zoom.us/rec/abc"]')).not.toBeNull();
    printNow();
    const region = within(printRegion());

    expect(region.getAllByRole('heading').length).toBeGreaterThan(0);
    expect(region.queryAllByRole('button')).toHaveLength(0);
    expect(region.queryByText(/tap any dimension/i)).toBeNull();
    expect(region.queryByText('Open the full metrics')).toBeNull();
    expect(region.queryByRole('link')).toBeNull();
    expect(printRegion().querySelector('a')).toBeNull();
    expect(screen.getByTestId('coach-metrics-link')).toBeInTheDocument();
    expect(within(detail).queryByText('Followed the blueprint closely.')).toBeNull();
    act(() => {
      window.dispatchEvent(new Event('afterprint'));
    });
    expect(screen.queryByTestId('coach-print-region')).toBeNull();
  });

  it('keeps the print copy out of session replay', () => {
    renderDetail(REPORT);
    printNow();
    expect(printRegion().classList.contains(REPLAY_BLOCK_CLASS)).toBe(true);
  });

  it('flags the page as printing only while the dialog is open', () => {
    renderDetail(REPORT);
    expect(document.documentElement.classList.contains('coach-printing')).toBe(false);
    printNow();
    expect(document.documentElement.classList.contains('coach-printing')).toBe(true);
    act(() => {
      window.dispatchEvent(new Event('afterprint'));
    });
    expect(document.documentElement.classList.contains('coach-printing')).toBe(false);
  });

  it('opens the dialog once, and keeps the print copy, when the button is pressed twice before it closes', () => {
    renderDetail(REPORT);
    printNow();
    printNow();
    expect(print).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('coach-print-region')).toBeInTheDocument();
  });

  it('takes the print copy down and restores the title when the browser never reports the dialog closing', () => {
    vi.useFakeTimers();
    try {
      document.title = 'VerseMate';
      renderDetail(REPORT, { leaderName: 'Avery Hollis' });
      printNow();
      expect(document.title).toBe('Avery Hollis - Obadiah, Lesson 4 - August 29, 2026');
      act(() => {
        vi.advanceTimersByTime(60_000);
      });
      expect(screen.queryByTestId('coach-print-region')).toBeNull();
      expect(document.title).toBe('VerseMate');
      expect(document.documentElement.classList.contains('coach-printing')).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps the report out of the page until it is being printed', () => {
    renderDetail(REPORT);
    expect(screen.queryByTestId('coach-print-region')).toBeNull();
  });

  it('leaves out question coaching, with no empty message, for a report with no graded questions', () => {
    renderDetail(WITHOUT_QUESTIONS);
    printNow();
    const region = within(printRegion());
    expect(region.queryByText(/question coaching/i)).toBeNull();
    expect(region.queryByText(/no graded big-idea questions/i)).toBeNull();
  });

  it('leaves out the scorecard heading for a report with no dimensions', () => {
    renderDetail({ ...REPORT, dimensions: [] } as unknown as CoachReport);
    printNow();
    expect(within(printRegion()).queryByRole('heading', { name: 'Scorecard' })).toBeNull();
  });

  it('marks a held pipeline copy as not visible to the leader, once', () => {
    renderDetail(REPORT, { held: true });
    printNow();
    expect(within(printRegion()).getByText(/not visible to the leader/i)).toBeInTheDocument();
  });

  it.each([false, undefined])('does not mark a copy that is not held (held: %s)', (held) => {
    renderDetail(REPORT, { held });
    printNow();
    expect(within(printRegion()).queryByText(/not visible to the leader/i)).toBeNull();
  });

  it('names the saved file after the leader, session and date during printing, and restores the title after', () => {
    document.title = 'VerseMate';
    let titleDuringPrint = '';
    print.mockImplementation(() => {
      titleDuringPrint = document.title;
    });
    renderDetail(REPORT, { leaderName: 'Avery Hollis' });
    fireEvent.click(printButton());

    expect(titleDuringPrint).toBe('Avery Hollis - Obadiah, Lesson 4 - August 29, 2026');
    act(() => {
      window.dispatchEvent(new Event('afterprint'));
    });
    expect(document.title).toBe('VerseMate');
  });

  it('leaves out of the file name whatever the report does not have', () => {
    let titleDuringPrint = '';
    print.mockImplementation(() => {
      titleDuringPrint = document.title;
    });
    renderDetail({ ...REPORT, dateLabel: '' } as CoachReport);
    fireEvent.click(printButton());
    expect(titleDuringPrint).toBe('Obadiah, Lesson 4');
  });
});

describe('the admin report cards', () => {
  beforeEach(() => {
    primeRubricCache(RUBRIC);
    vi.spyOn(coachService, 'fetchCoachReportDetail').mockResolvedValue(null);
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const inClient = (ui: React.ReactElement) =>
    render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);

  it('offer no PDF control on a card for a report with no stored PDF', () => {
    inClient(<ReportCard report={REPORT} leaderName="Avery Hollis" />);
    expect(screen.queryByRole('button', { name: /download pdf/i })).toBeNull();
    expect(screen.queryByRole('link', { name: /download pdf/i })).toBeNull();
  });

  it('offer none in the report detail either', () => {
    inClient(<ReportDetail report={REPORT} leaderName="Avery Hollis" />);
    expect(screen.queryByRole('button', { name: /download pdf/i })).toBeNull();
    expect(screen.queryByRole('link', { name: /download pdf/i })).toBeNull();
  });
});
