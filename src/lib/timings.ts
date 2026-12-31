import type { Client } from '@/api/generated/client';
import { analytics } from '@/lib/analytics';

const PER_PAGE_LOAD = 50;
const RELEASE = (import.meta.env.VITE_RELEASE as string | undefined)?.slice(0, 8) || 'dev';
const TIMED_METHODS = ['get', 'post', 'put', 'patch', 'delete'] as const;

let sent = 0;

function recordAnswer(route: string, method: string, status: number, ms: number) {
  if (sent >= PER_PAGE_LOAD || !analytics.isEnabled()) return;
  sent += 1;
  analytics.track('app_timing', { name: 'api', route, method, status, ms: Math.round(ms), release: RELEASE });
}

type Call = (options: { url: string; fetch?: typeof fetch }) => Promise<unknown>;

export function timeAnswers(client: Client) {
  const methods = client as unknown as Record<(typeof TIMED_METHODS)[number], Call>;
  for (const method of TIMED_METHODS) {
    const call = methods[method];
    methods[method] = (options) => {
      const send = options.fetch ?? client.getConfig().fetch ?? globalThis.fetch;
      let sentAt: number | undefined;
      let status = 0;
      const pending = call({
        ...options,
        fetch: (async (request: Request) => {
          sentAt = performance.now();
          const response = await send(request);
          status = response.status;
          return response;
        }) as typeof fetch,
      });
      const record = (finalStatus: number) => {
        if (sentAt !== undefined) {
          recordAnswer(options.url, method.toUpperCase(), finalStatus, performance.now() - sentAt);
        }
      };
      pending.then(
        () => record(status),
        (error: unknown) => {
          if ((error as Error)?.name !== 'AbortError') record(status >= 400 ? status : 0);
        },
      );
      return pending;
    };
  }
}
