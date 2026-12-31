import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getBibleBookByBookIdByChapterNumber, getBibleSearch } from '@/api/generated/sdk.gen';

const track = vi.fn();
let enabled = true;
vi.mock('@/lib/analytics', () => ({ analytics: { isEnabled: () => enabled, track } }));

let client: typeof import('@/api/client');

const chapter = (options: { signal?: AbortSignal; throwOnError?: boolean } = {}) =>
  getBibleBookByBookIdByChapterNumber({
    client: client.apiClient,
    path: { bookId: '43', chapterNumber: '3' },
    ...options,
  });

const respond = (answer: (request: Request) => Promise<Response>) => vi.stubGlobal('fetch', vi.fn(answer));

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const untilAborted = ({ signal }: Request) =>
  new Promise<Response>((_, reject) => signal.addEventListener('abort', () => reject(new DOMException('left', 'AbortError'))));

const sent = () => track.mock.calls.map(([event, properties]) => ({ event, ...properties }));

beforeEach(async () => {
  vi.resetModules();
  vi.stubEnv('VITE_RELEASE', '0123456789abcdef');
  track.mockClear();
  enabled = true;
  client = await import('@/api/client');
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('how long an API answer took', () => {
  it('names the route by its pattern, with the status, the time and the release', async () => {
    respond(async () => json({}));
    await chapter();
    respond(async () => json({ message: 'broken' }, 500));
    await chapter();
    await chapter({ throwOnError: true }).catch(() => {});
    expect(sent()).toMatchObject(
      [200, 500, 500].map((status) => ({
        event: 'app_timing',
        name: 'api',
        route: '/bible/book/{bookId}/{chapterNumber}',
        method: 'GET',
        status,
        release: '01234567',
      })),
    );
    expect(sent()[0].ms).toBeGreaterThanOrEqual(0);
  });

  it('counts until the whole answer arrived', async () => {
    respond(async () => {
      const body = new ReadableStream({
        async start(controller) {
          controller.enqueue(new TextEncoder().encode('{"a":'));
          await new Promise((resolve) => setTimeout(resolve, 120));
          controller.enqueue(new TextEncoder().encode('1}'));
          controller.close();
        },
      });
      return new Response(body, { headers: { 'Content-Type': 'application/json' } });
    });
    await chapter();
    expect(sent()[0].ms).toBeGreaterThanOrEqual(110);
  });

  it('records a failure once when no answer comes, or it breaks off half way', async () => {
    respond(async () => {
      throw new TypeError('Failed to fetch');
    });
    await expect(chapter()).rejects.toThrow('Network error');
    respond(async () => new Response('{"cut', { headers: { 'Content-Type': 'application/json' } }));
    await expect(chapter()).rejects.toThrow();
    expect(sent().map(({ status }) => status)).toEqual([0, 0]);
  });

  it('records a failure when the time limit passes, and nothing when the person moved on', async () => {
    respond(async () => {
      throw new DOMException('took too long', 'TimeoutError');
    });
    await expect(chapter()).rejects.toThrow();
    respond(untilAborted);
    const left = new AbortController();
    const pending = chapter({ signal: left.signal });
    setTimeout(() => left.abort(), 10);
    await expect(pending).rejects.toThrow();
    expect(sent()).toMatchObject([{ status: 0 }]);
  });

  it('never carries a searched word', async () => {
    respond(async () => json({}));
    await getBibleSearch({ client: client.publicClient, query: { q: 'secretword', bible_version: 'NASB1995' } });
    expect(sent()).toMatchObject([{ route: '/bible/search' }]);
    expect(JSON.stringify(sent())).not.toContain('secretword');
  });

  it('stops after 50 in one page load', async () => {
    respond(async () => json({}));
    for (let i = 0; i < 51; i += 1) await chapter();
    expect(sent()).toHaveLength(50);
  });

  it('sends nothing while analytics is off, as when the browser refuses storage', async () => {
    enabled = false;
    respond(async () => json({}));
    await chapter();
    expect(sent()).toEqual([]);
  });
});
