import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { primeRubricCache } from '@/hooks/useRubric';
import * as coachService from '@/services/coachService';
import type { CoachReport } from '@/services/coachService';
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
    primeRubricCache(null);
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

  it('prints the whole report whichever tab is open, with every dimension note and each recommendation once', () => {
    renderDetail(REPORT, { leaderName: 'Avery Hollis' });
    printNow();
    const region = within(printRegion());

    expect(region.getByRole('heading', { name: 'Obadiah, Lesson 4' })).toBeInTheDocument();
    expect(region.getByText('A strong session.')).toBeInTheDocument();
    expect(region.getByText('Followed the blueprint closely.')).toBeInTheDocument();
    expect(region.getByText('Two cross references, aim for six.')).toBeInTheDocument();
    expect(region.getByText(/^4\/5/)).toBeInTheDocument();
    expect(region.getByText(/What does pride cost you\?/)).toBeInTheDocument();
    expect(region.getAllByText('Hold silence for five seconds')).toHaveLength(1);
  });

  it('prints the report only: no tabs, buttons, prompts or recording, and the screen is unchanged after', () => {
    renderDetail(REPORT);
    printNow();
    const region = within(printRegion());

    expect(region.queryAllByRole('button')).toHaveLength(0);
    expect(region.queryByText(/tap any dimension/i)).toBeNull();
    expect(region.queryByText('Open the full metrics')).toBeNull();
    expect(region.queryByText('Next steps')).toBeNull();
    expect(region.queryByText(/zoom\.us/)).toBeNull();
    expect(region.queryByRole('link')).toBeNull();
    expect(screen.getByTestId('coach-metrics-link')).toBeInTheDocument();
    expect(within(screen.getByTestId('coach-session-detail')).queryByText('Followed the blueprint closely.')).toBeNull();
    act(() => {
      window.dispatchEvent(new Event('afterprint'));
    });
    expect(screen.queryByTestId('coach-print-region')).toBeNull();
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

  it('marks a held pipeline copy as not visible to the leader', () => {
    renderDetail(REPORT, { held: true });
    printNow();
    expect(within(printRegion()).getByText(/not visible to the leader/i)).toBeInTheDocument();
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
