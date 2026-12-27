import { render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from './App';

// The separate Coach Settings page went: its church and Bible-coach settings
// are Class settings on Sessions, and the account's details are the app's.
describe('the old Coach Settings address', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_POSTHOG_KEY', '');
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => {})));
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    window.history.replaceState({}, '', '/');
  });

  it('lands on Class settings, replacing the old address rather than stacking on it', async () => {
    window.history.pushState({}, '', '/coach/settings');
    const entries = window.history.length;
    render(<App />);
    await waitFor(() => expect(`${window.location.pathname}${window.location.hash}`).toBe('/coach/sessions#class-settings'));
    expect(window.history.length).toBe(entries);
  });
});
