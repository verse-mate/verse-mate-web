import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import * as coachService from '@/services/coachService';
import type { LikelyDuplicate } from '@/services/coachService';
import LikelyDuplicates from './LikelyDuplicates';

const ROSTER = [{ id: 'leader-a', name: 'Leader A', group: '', coachName: '', sessionCount: 1, latest: null }];

const copy = (over: Partial<LikelyDuplicate>): LikelyDuplicate => ({
  sourceSessionId: 'ff-1',
  coachId: 'leader-a',
  title: 'James, Lesson 3',
  sessionDate: '2026-12-10',
  classKey: 'class:7',
  source: 'bot',
  against: 'another-copy',
  duplicateOf: 'notetaker:nt-1',
  canScoreInstead: true,
  canDismiss: true,
  ...over,
});

function renderView() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LikelyDuplicates />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.spyOn(coachService, 'fetchAdminCoaches').mockResolvedValue(ROSTER);
});

afterEach(() => vi.restoreAllMocks());

describe('another recorder\'s copy of a class meeting', () => {
  it('names the recorder and the copy that stands for the class meeting', async () => {
    vi.spyOn(coachService, 'fetchLikelyDuplicates').mockResolvedValue([
      copy({}),
      copy({ sourceSessionId: 'notetaker:nt-2', source: 'notetaker', duplicateOf: 'ff-9', title: 'James, Lesson 4' }),
    ]);
    renderView();

    expect(await screen.findByTestId('coach-duplicate-ff-1')).toHaveTextContent(
      "The recording bot's session, another recorder's copy of a class meeting that notetaker:nt-1 is the report of",
    );
    expect(screen.getByTestId('coach-duplicate-notetaker:nt-2')).toHaveTextContent(
      "The notetaker's session, another recorder's copy of a class meeting that ff-9 is the report of",
    );
  });

  it('offers dropping a copy as a repeat only once it is superseded', async () => {
    vi.spyOn(coachService, 'fetchLikelyDuplicates').mockResolvedValue([copy({}), copy({ sourceSessionId: 'ff-2', canDismiss: false })]);
    renderView();

    expect(await screen.findByTestId('coach-duplicate-dismiss-ff-1')).toBeInTheDocument();
    expect(screen.queryByTestId('coach-duplicate-dismiss-ff-2')).toBeNull();
  });

  it('offers score instead only while the backend says nobody was shown the report', async () => {
    vi.spyOn(coachService, 'fetchLikelyDuplicates').mockResolvedValue([
      copy({}),
      copy({ sourceSessionId: 'ff-2', canScoreInstead: false }),
    ]);
    const score = vi.spyOn(coachService, 'scoreDuplicateInstead').mockResolvedValue({ queued: true });
    renderView();

    fireEvent.click(await screen.findByTestId('coach-duplicate-score-ff-1'));
    await waitFor(() => expect(score).toHaveBeenCalledWith('ff-1'));
    expect(screen.queryByTestId('coach-duplicate-score-ff-2')).toBeNull();
  });
});
