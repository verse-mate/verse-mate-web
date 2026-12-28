import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.unmock('@/lib/featureFlags');

const sdk = vi.hoisted(() => ({ getFeatures: vi.fn(), getFeaturesPublic: vi.fn() }));
vi.mock('@/api/generated/sdk.gen', () => sdk);
vi.mock('@/api/client', () => ({ apiClient: { name: 'account' }, publicClient: { name: 'public' } }));
const app = vi.hoisted(() => ({ state: { isSignedIn: false, userId: null as string | null } }));
vi.mock('@/contexts/AppContext', () => ({ useApp: () => app }));

const { useFeature, useMemorizeEnabled } = await import('./featureFlags');

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {children}
  </QueryClientProvider>
);

beforeEach(() => {
  localStorage.clear();
  sdk.getFeatures.mockReset();
  sdk.getFeaturesPublic.mockReset();
  app.state = { isSignedIn: false, userId: null };
});

describe('server feature flags', () => {
  it('asks the public flags for a signed-out reader', async () => {
    sdk.getFeaturesPublic.mockResolvedValue({ data: { memorize: false } });
    const { result } = renderHook(() => useMemorizeEnabled(), { wrapper });
    await waitFor(() => expect(result.current).toBe(false));
    expect(sdk.getFeatures).not.toHaveBeenCalled();
  });

  it("asks the account's flags when signed in", async () => {
    app.state = { isSignedIn: true, userId: 'user-1' };
    sdk.getFeatures.mockResolvedValue({ data: { memorize: true } });
    const { result } = renderHook(() => useFeature('memorize'), { wrapper });
    await waitFor(() => expect(result.current).toBe(true));
    expect(sdk.getFeaturesPublic).not.toHaveBeenCalled();
  });

  it('gives the chosen default until the server answers, and when it can not', async () => {
    sdk.getFeaturesPublic.mockResolvedValue({ data: undefined });
    const shown = renderHook(() => useMemorizeEnabled(), { wrapper });
    const hidden = renderHook(() => useFeature('memorize'), { wrapper });
    expect(shown.result.current).toBe(true);
    expect(hidden.result.current).toBe(false);
    await waitFor(() => expect(sdk.getFeaturesPublic).toHaveBeenCalled());
    expect(shown.result.current).toBe(true);
  });

  it("remembers the last answer, so a reload offline keeps the server's choice", async () => {
    sdk.getFeaturesPublic.mockResolvedValue({ data: { memorize: false } });
    const first = renderHook(() => useMemorizeEnabled(), { wrapper });
    await waitFor(() => expect(first.result.current).toBe(false));
    sdk.getFeaturesPublic.mockRejectedValue(new TypeError('Failed to fetch'));
    const again = renderHook(() => useMemorizeEnabled(), { wrapper });
    expect(again.result.current).toBe(false);
  });
});
