// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import worker from '../../worker.js';
import { context, edgeEnv, fakeData, installEdgeGlobals, SHELL, type FakeData } from './testing/fakeEdge';

const HOUR = 60 * 60 * 1000;
let now = Date.UTC(2026, 10, 9, 12);

beforeEach(() => {
  now = Date.UTC(2026, 10, 9, 12);
  vi.spyOn(Date, 'now').mockImplementation(() => now);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function get(path: string, env: Record<string, unknown> = {}) {
  const ctx = context();
  const response = await worker.fetch(new Request(`https://app.versemate.org${path}`), edgeEnv(env), ctx);
  return { response, body: await response.text(), ctx };
}

const pageEntries = (entries: Map<string, Response>) => [...entries.keys()].filter((key) => !key.includes('/__edge-cache/api/'));

describe('the edge cache', () => {
  it('serves the second visit from the cache without calling the API', async () => {
    const { api } = installEdgeGlobals();

    const first = await get('/bible/john/3');
    await first.ctx.settle();
    const callsAfterFirst = api.calls.length;
    const second = await get('/bible/john/3?utm_source=newsletter');

    expect(callsAfterFirst).toBeGreaterThan(0);
    expect(api.calls.length).toBe(callsAfterFirst);
    expect(second.body).toBe(first.body);
    expect(second.response.headers.get('content-type')).toBe('text/html; charset=utf-8');
  });

  it('keeps languages apart', async () => {
    installEdgeGlobals();

    const english = await get('/bible/john/3');
    await english.ctx.settle();
    const spanish = await get('/bible/john/3?lang=es-MX');

    expect(spanish.body).not.toBe(english.body);
    expect(spanish.body).toContain('lang="es-MX"');
  });

  it('serves the shell with 200 and stores nothing when the API fails', async () => {
    const { cache, data } = installEdgeGlobals(fakeData({ down: true }));

    const outage = await get('/bible/john/3');
    await outage.ctx.settle();

    expect(outage.response.status).toBe(200);
    expect(outage.body).toBe(SHELL);
    expect(pageEntries(cache.entries)).toEqual([]);

    data.down = false;
    const recovered = await get('/bible/john/3');
    expect(recovered.body).toContain('For God so loved the world');
  });

  it('serves a stale page at once and renders it again in the background', async () => {
    const data = fakeData();
    const { api } = installEdgeGlobals(data);
    await (await get('/bible/john/3')).ctx.settle();

    now += 25 * HOUR;
    data.explanations['43:3:summary:en-US'] = '## Overview\nA corrected summary of John 3.';
    const calls = api.calls.length;
    const stale = await get('/bible/john/3');

    expect(stale.body).toContain('nighttime talk');

    await stale.ctx.settle();
    expect(api.calls.length).toBeGreaterThan(calls);
    expect((await get('/bible/john/3')).body).toContain('A corrected summary of John 3.');
  });

  it('keeps serving the stale page when the background render fails', async () => {
    const data = fakeData();
    installEdgeGlobals(data);
    await (await get('/bible/john/3')).ctx.settle();

    now += 25 * HOUR;
    data.down = true;
    await (await get('/bible/john/3')).ctx.settle();

    expect((await get('/bible/john/3')).body).toContain('nighttime talk');
  });

  it('renders again before answering once a page is older than its stale window', async () => {
    const data = fakeData();
    installEdgeGlobals(data);
    await (await get('/bible/john/3')).ctx.settle();

    now += 9 * 24 * HOUR;
    data.explanations['43:3:summary:en-US'] = '## Overview\nA rewritten summary.';

    expect((await get('/bible/john/3')).body).toContain('A rewritten summary.');
  });

  it('starts fresh for a new build', async () => {
    const { api } = installEdgeGlobals();
    await (await get('/bible/john/3')).ctx.settle();
    const calls = api.calls.length;

    await get('/bible/john/3', { CF_VERSION_METADATA: { id: 'build-2' } });

    expect(api.calls.length).toBeGreaterThan(calls);
  });

  const addFallOfMan = (data: FakeData) => {
    data.topics[1].summary['en-US'] = '# Summary of The Fall of Man\n\n## Overview\nThe serpent deceives Eve (Genesis 3:1).';
  };
  const generated: [string, (data: FakeData) => void][] = [
    ['/llms.txt', addFallOfMan],
    ['/sitemaps/topics-en-US.xml', addFallOfMan],
    ['/sitemaps/jesus-en-US.xml', (data) => data.events.push({ ...data.events[0], slug: 'event-temptation', title: 'The temptation of Jesus' })],
    ['/sitemaps/bible-en-US.xml', (data) => (data.coverage as Record<string, { bookId: number; chapters: number[] }[]>)['en-US'][1].chapters.push(5)],
  ];

  const dropApiCache = (entries: Map<string, Response>) => {
    for (const key of entries.keys()) if (key.includes('/__edge-cache/api/')) entries.delete(key);
  };
  const build2 = { CF_VERSION_METADATA: { id: 'build-2' } };

  for (const [path, change] of generated) {
    it(`answers ${path} from the previous build's copy after a deploy, without waiting on the API`, async () => {
      const data = fakeData();
      const { api, cache } = installEdgeGlobals(data);
      const before = await get(path);
      await before.ctx.settle();
      dropApiCache(cache.entries);
      now += 2 * 60 * 1000;

      data.down = true;
      const after = await get(path, build2);
      await after.ctx.settle();

      expect(after.response.status).toBe(200);
      expect(after.body).toBe(before.body);
      expect(after.response.headers.get('cache-control')).toBe('public, max-age=3600');

      data.down = false;
      change(data);
      now += 2 * 60 * 1000;
      await (await get(path, build2)).ctx.settle();
      const calls = api.calls.length;
      const rendered = await get(path, build2);
      expect(api.calls.length).toBe(calls);
      expect(rendered.body).not.toBe(before.body);
    });
  }

  it('renders the sitemap index again for a new build', async () => {
    const { api } = installEdgeGlobals();
    await (await get('/sitemap.xml')).ctx.settle();
    const calls = api.calls.length;

    const index = await get('/sitemap.xml', { ...build2, INDEXED_LANGUAGES: ['en-US', 'es-MX'] });

    expect(api.calls.length).toBeGreaterThan(calls);
    expect(index.body).toContain('/sitemaps/bible-es-MX.xml');
  });

  it('answers 404 for a sitemap whose language a new build no longer publishes, even with a copy kept', async () => {
    installEdgeGlobals();
    const published = await get('/sitemaps/bible-es-MX.xml', { INDEXED_LANGUAGES: ['en-US', 'es-MX'] });
    await published.ctx.settle();
    expect(published.response.status).toBe(200);

    const dropped = await get('/sitemaps/bible-es-MX.xml', { ...build2, INDEXED_LANGUAGES: ['en-US'] });

    expect(dropped.response.status).toBe(404);
  });

  it('renders a copy from another build at most once per lease while two builds serve together', async () => {
    const { api, cache } = installEdgeGlobals();
    await (await get('/llms.txt')).ctx.settle();
    dropApiCache(cache.entries);
    now += 2 * 60 * 1000;

    await (await get('/llms.txt', build2)).ctx.settle();
    dropApiCache(cache.entries);
    const afterNewBuild = api.calls.length;
    await (await get('/llms.txt')).ctx.settle();
    await (await get('/llms.txt', build2)).ctx.settle();

    expect(api.calls.length).toBe(afterNewBuild);
  });

  it('keeps a page rendered without coverage only briefly', async () => {
    const data = fakeData({ coverage: 'missing' });
    const { api } = installEdgeGlobals(data);
    await (await get('/bible/john/3')).ctx.settle();

    now += 11 * 60 * 1000;
    const calls = api.calls.length;
    await get('/bible/john/3');

    expect(api.calls.length).toBeGreaterThan(calls);
  });
});

describe('one render per page at a time', () => {
  const PARALLEL = 6;

  async function callsForOneColdRender() {
    const { api } = installEdgeGlobals();
    await (await get('/bible/john/3')).ctx.settle();
    vi.unstubAllGlobals();
    return api.calls.length;
  }

  async function together(path: string) {
    const visits = await Promise.all(Array.from({ length: PARALLEL }, () => get(path)));
    await Promise.all(visits.map((visit) => visit.ctx.settle()));
    return visits;
  }

  it('merges parallel requests for a page nobody has rendered yet', async () => {
    const single = await callsForOneColdRender();
    const { api } = installEdgeGlobals();

    const visits = await together('/bible/john/3');

    expect(api.calls.length).toBe(single);
    for (const visit of visits) expect(visit.body).toContain('For God so loved the world');
  });

  it('renders a stale page again once for parallel requests', async () => {
    const single = await callsForOneColdRender();
    const { api } = installEdgeGlobals();
    await (await get('/bible/john/3')).ctx.settle();

    now += 25 * HOUR;
    const calls = api.calls.length;
    const visits = await together('/bible/john/3');

    expect(api.calls.length - calls).toBe(single);
    for (const visit of visits) expect(visit.body).toContain('nighttime talk');
  });

  it('retries a failing background render at most once per lease, whichever isolate asks', async () => {
    const data = fakeData();
    const { api } = installEdgeGlobals(data);
    await (await get('/bible/john/3')).ctx.settle();

    now += 25 * HOUR;
    data.down = true;
    await (await get('/bible/john/3')).ctx.settle();
    const afterFirstRetry = api.calls.length;

    now += 30 * 1000;
    const again = await get('/bible/john/3');
    await again.ctx.settle();

    expect(again.body).toContain('nighttime talk');
    expect(api.calls.length).toBe(afterFirstRetry);

    now += 2 * 60 * 1000;
    await (await get('/bible/john/3')).ctx.settle();
    expect(api.calls.length).toBeGreaterThan(afterFirstRetry);
  });

  it('reports a background render that fails for a reason other than the API', async () => {
    const data = fakeData();
    installEdgeGlobals(data);
    await (await get('/bible/john/3')).ctx.settle();
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    now += 25 * HOUR;
    data.verses['43:3'] = 'not a verse list' as unknown as FakeData['verses'][string];
    const stale = await get('/bible/john/3');
    await stale.ctx.settle();

    expect(stale.body).toContain('nighttime talk');
    expect(errors).toHaveBeenCalledWith('edge render failed', expect.any(TypeError));
  });
});

describe('the EDGE_RENDER switch', () => {
  it('serves the plain shell and calls no API when it is off', async () => {
    const { api } = installEdgeGlobals();

    for (const value of [false, 'false']) {
      const page = await get('/bible/john/3', { EDGE_RENDER: value });
      expect(page.response.status).toBe(200);
      expect(page.body).toBe(SHELL);
    }
    expect((await get('/bible/john/999', { EDGE_RENDER: false })).response.status).toBe(200);
    expect(api.calls).toEqual([]);
  });
});
