/**
 * A class's recordings page (/class/:token), opened from its link without
 * signing in (ThorSPB/notetaker D33).
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import ClassRecordingsScreen from './ClassRecordingsScreen';
import { recordingLength, recordingWhen } from '@/lib/classRecordings';
import * as coachService from '@/services/coachService';

vi.mock('@/services/coachService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/coachService')>();
  return { ...actual, fetchPublicClassPage: vi.fn(), fetchPublicRecordingUrl: vi.fn() };
});

const TOKEN = '0123456789abcdef0123456789abcdef';

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[`/class/${TOKEN}`]}>
        <Routes>
          <Route path="/class/:token" element={<ClassRecordingsScreen />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
});

afterEach(() => {
  vi.clearAllMocks();
});

describe('class recordings page', () => {
  it('lists the class recordings newest first, in the class time zone', async () => {
    vi.mocked(coachService.fetchPublicClassPage).mockResolvedValue({
      className: 'Saturday OT Big Ideas',
      timeZone: 'America/Chicago',
      recordings: [
        { id: 'r2', startedAt: '2026-12-12T13:00:00.000Z', durationS: 4520 },
        { id: 'r1', startedAt: '2026-12-05T13:00:00.000Z', durationS: 2880 },
      ],
    });
    renderPage();

    expect(await screen.findByTestId('class-recordings-title')).toHaveTextContent('Saturday OT Big Ideas');
    expect(coachService.fetchPublicClassPage).toHaveBeenCalledWith(TOKEN);
    const rows = screen.getAllByTestId('class-recording');
    expect(rows[0]).toHaveTextContent('Saturday, December 12, 2026 at 7:00 AM');
    expect(rows[0]).toHaveTextContent('LATEST');
    expect(rows[0]).toHaveTextContent('1 h 15 min');
    expect(rows[1]).toHaveTextContent('Saturday, December 5, 2026 at 7:00 AM');
    expect(rows[1]).not.toHaveTextContent('LATEST');
    expect(rows[1]).toHaveTextContent('48 min');
  });

  it('plays a recording from the short-lived address it asks for', async () => {
    vi.mocked(coachService.fetchPublicClassPage).mockResolvedValue({
      className: 'Thursday study',
      timeZone: 'America/Chicago',
      recordings: [{ id: 'r1', startedAt: '2026-12-11T01:00:00.000Z', durationS: 3600 }],
    });
    vi.mocked(coachService.fetchPublicRecordingUrl).mockResolvedValue({
      url: 'https://spaces.example/get/r1.mp4?sig=x',
      expiresAt: '2026-12-11T05:00:00.000Z',
    });
    renderPage();

    fireEvent.click(await screen.findByTestId('class-recording'));
    await waitFor(() => expect(screen.getByTestId('class-recordings-player')).toBeInTheDocument());
    expect(coachService.fetchPublicRecordingUrl).toHaveBeenCalledWith(TOKEN, 'r1');
    expect(screen.getByTestId('class-recordings-player').querySelector('video')).toHaveAttribute(
      'src',
      'https://spaces.example/get/r1.mp4?sig=x',
    );
    expect(screen.getByTestId('class-recording')).toHaveAttribute('aria-current', 'true');
  });

  it('says so when a recording cannot be opened', async () => {
    vi.mocked(coachService.fetchPublicClassPage).mockResolvedValue({
      className: 'Thursday study',
      timeZone: null,
      recordings: [{ id: 'r1', startedAt: '2026-12-11T01:00:00.000Z', durationS: null }],
    });
    vi.mocked(coachService.fetchPublicRecordingUrl).mockRejectedValue(new Error('gone'));
    renderPage();

    fireEvent.click(await screen.findByTestId('class-recording'));
    expect(await screen.findByRole('alert')).toHaveTextContent('could not be opened');
    expect(screen.queryByTestId('class-recordings-player')).toBeNull();
  });

  it('explains an inactive link and an empty class', async () => {
    vi.mocked(coachService.fetchPublicClassPage).mockResolvedValueOnce(null);
    const { unmount } = renderPage();
    expect(await screen.findByTestId('class-recordings-missing')).toHaveTextContent('Ask your class leader for the current link');
    unmount();

    vi.mocked(coachService.fetchPublicClassPage).mockResolvedValueOnce({
      className: 'New class',
      timeZone: 'America/New_York',
      recordings: [],
    });
    renderPage();
    expect(await screen.findByTestId('class-recordings-empty')).toHaveTextContent('No recordings yet');
  });
});

describe('class recording labels', () => {
  it('says when and how long, in words', () => {
    expect(recordingWhen('2026-12-11T01:00:00.000Z', 'America/Chicago')).toBe('Thursday, December 10, 2026 at 7:00 PM');
    expect(recordingLength(4520)).toBe('1 h 15 min');
    expect(recordingLength(3600)).toBe('1 h');
    expect(recordingLength(2880)).toBe('48 min');
    expect(recordingLength(null)).toBe('');
    expect(recordingLength(30)).toBe('');
  });
});
