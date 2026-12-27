import { render, waitFor } from '@testing-library/react';
import posthog, { type CaptureResult } from 'posthog-js';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';

const CODE = 'k7qm2xtr9a4bcdef';

it('says nothing of who invited whom, nor the code that lets anyone in', async () => {
  vi.stubEnv('VITE_POSTHOG_KEY', 'test-key');
  vi.stubEnv('DEV', false);
  vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } })));
  window.history.pushState({}, '', `/join/${CODE}`);
  document.title = 'Ana invited you to read Hope · VerseMate';
  const captured: CaptureResult[] = [];
  posthog.on('eventCaptured', (event) => captured.push(event));

  const { PostHogProvider } = await import('./PostHogProvider');
  const { captureRequestError } = await import('@/lib/errorFilters');
  render(
    <MemoryRouter initialEntries={[`/join/${CODE}`]}>
      <PostHogProvider>
        <div />
      </PostHogProvider>
    </MemoryRouter>,
  );
  captureRequestError(new Error(`API GET /plan-groups/invitations/${CODE} failed: 503`), {
    query_key: ['plan-invitation', `/join/${CODE}`],
  });

  await waitFor(() =>
    expect(captured.map((event) => event.event)).toEqual(
      expect.arrayContaining(['acquisition_first_touch', '$pageview', '$exception']),
    ),
  );
  expect(JSON.stringify(captured)).not.toMatch(new RegExp(`${CODE}|Ana`));
  expect(captured.find(({ event }) => event === 'acquisition_first_touch')?.properties.landing_path).toBe('/join');
});
