/**
 * Server feature flags (GET /features for an account, GET /features/public
 * signed out). The last answer is remembered per account in localStorage, so
 * a reload while offline keeps the same features.
 */
import { useQuery } from '@tanstack/react-query';
import { apiClient, publicClient } from '@/api/client';
import { getFeatures, getFeaturesPublic } from '@/api/generated/sdk.gen';
import { useApp } from '@/contexts/AppContext';

export const FEATURES = {
  memorize: 'memorize',
} as const;

export type FeatureKey = (typeof FEATURES)[keyof typeof FEATURES];
type Flags = Record<string, boolean>;

const STALE_MS = 60_000;
const SEEN = 'versemate-feature-flags:';

function recall(owner: string): Flags | undefined {
  try {
    const value = JSON.parse(localStorage.getItem(SEEN + owner) ?? 'null') as unknown;
    return value && typeof value === 'object' ? (value as Flags) : undefined;
  } catch {
    return undefined;
  }
}

function remember(owner: string, flags: Flags) {
  try {
    localStorage.setItem(SEEN + owner, JSON.stringify(flags));
  } catch {
    // Storage the browser refuses: the flags are asked again next visit.
  }
}

/**
 * Whether a flag is on. `whenUnknown` is the answer before the server has
 * ever answered (or while it can't be reached): true for a feature that is
 * live and only has a flag to turn it off.
 */
export function useFeature(key: FeatureKey, { whenUnknown = false }: { whenUnknown?: boolean } = {}): boolean {
  const { state } = useApp();
  const owner = state.isSignedIn ? (state.userId ?? 'account') : 'guest';
  const query = useQuery({
    queryKey: ['features', owner],
    queryFn: async () => {
      const { data } =
        owner === 'guest'
          ? await getFeaturesPublic({ client: publicClient })
          : await getFeatures({ client: apiClient });
      if (!data) throw new Error('feature flags unavailable');
      remember(owner, data);
      return data;
    },
    staleTime: STALE_MS,
    retry: 1,
    placeholderData: () => recall(owner),
  });
  const flags = query.data;
  if (!flags || typeof flags[key] !== 'boolean') return whenUnknown;
  return flags[key];
}

/** Memorize is live and its flag only turns it off, so it shows until the server says otherwise. */
export const useMemorizeEnabled = () => useFeature(FEATURES.memorize, { whenUnknown: true });
