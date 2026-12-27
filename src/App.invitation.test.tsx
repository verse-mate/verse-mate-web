import { render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import App from './App';
import { CODE } from './invitation/testing/fixtures';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  window.history.replaceState({}, '', '/');
});

it.each([
  [`/join/${CODE}`, 'Loading the invitation'],
  [`/Join/${CODE}`, null],
])('shows an invitation only at its own address: %s', async (path, loading) => {
  vi.stubEnv('VITE_POSTHOG_KEY', '');
  vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => {})));
  window.history.pushState({}, '', path);
  render(<App />);

  if (loading) expect(await screen.findByRole('img', { name: loading })).toBeInTheDocument();
  else expect(await screen.findByText('404')).toBeInTheDocument();
});
