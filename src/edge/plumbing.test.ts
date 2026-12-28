// @vitest-environment node
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import robotsParser from 'robots-parser';
import { afterEach, describe, expect, it, vi } from 'vitest';

import worker from '../../worker.js';
import { ADMITTED_CRAWLERS, CONTENT_SIGNAL, REFUSED_CRAWLERS } from './testing/crawlerPolicy';
import { context, edgeEnv, installEdgeGlobals } from './testing/fakeEdge';

const publicDir = join(__dirname, '../../public');
const typeOf = (path: string) =>
  path.endsWith('.txt') ? 'text/plain; charset=utf-8' : path.endsWith('.png') ? 'image/png' : 'application/octet-stream';

const assets = {
  fetch: async (request: Request) => {
    const { pathname } = new URL(request.url);
    const file = join(publicDir, pathname);
    if (pathname !== '/' && existsSync(file) && !file.endsWith('/'))
      return new Response(readFileSync(file), { headers: { 'content-type': typeOf(pathname) } });
    return new Response('not found', { status: 404 });
  },
};

const get = (url: string) => worker.fetch(new Request(url), { ASSETS: assets });

describe('app-link verification files', () => {
  it('serves the iOS association as JSON, for the claimed prefixes only', async () => {
    const response = await get('https://app.versemate.org/.well-known/apple-app-site-association');

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('application/json');
    const body = await response.json();
    expect(Object.keys(body)).toEqual(['applinks']);
    expect(body.applinks.details).toHaveLength(1);
    const [detail] = body.applinks.details;
    expect(detail.appIDs).toEqual(['U9SRD4VJPX.org.versemate.app']);
    expect(detail.components.map((c: { '/': string }) => c['/'])).toEqual([
      '/bible*',
      '/topic*',
      '/names-of-god*',
      '/jesus*',
      '/join*',
      '/plans',
      '/plans/*',
    ]);
  });

  it('answers a missing association file with 404, never the app page', async () => {
    const response = await worker.fetch(new Request('https://app.versemate.org/.well-known/assetlinks.json'), {
      ASSETS: { fetch: async () => new Response('not found', { status: 404 }) },
    });

    expect(response.status).toBe(404);
    expect(response.headers.get('content-type')).not.toContain('text/html');
  });

  it('answers a missing association file with 404 where the assets answer every path with the app page', async () => {
    const response = await worker.fetch(new Request('https://app.versemate.org/.well-known/assetlinks.json'), {
      ASSETS: { fetch: async () => new Response('<!doctype html><div id="root"></div>', { headers: { 'content-type': 'text/html; charset=utf-8' } }) },
    });

    expect(response.status).toBe(404);
    expect(response.headers.get('content-type')).not.toContain('text/html');
    expect(await response.text()).not.toContain('<div id="root">');
  });

  it('serves the Android association as JSON, delegating every link to the Play-signed and upload-signed app', async () => {
    const response = await get('https://app.versemate.org/.well-known/assetlinks.json');

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('application/json');
    expect(response.headers.get('location')).toBeNull();
    expect(await response.json()).toEqual([
      {
        relation: ['delegate_permission/common.handle_all_urls'],
        target: {
          namespace: 'android_app',
          package_name: 'org.versemate.app',
          sha256_cert_fingerprints: [
            'C1:CA:A8:D0:9D:BC:55:64:69:43:66:7A:AD:D7:25:33:EA:1D:72:E0:0B:23:D8:A0:16:4F:82:0C:93:4E:89:6D',
            '04:40:0E:CA:EC:A0:2D:49:F2:DA:57:DD:CD:60:7E:FB:9F:AA:C1:D3:C0:FF:AC:59:13:CE:91:80:D6:0C:3E:C6',
          ],
        },
      },
    ]);
  });
});

describe('robots.txt as each crawler reads it', () => {
  const served = readFileSync(join(publicDir, 'robots.txt'), 'utf8');
  const robots = robotsParser('https://app.versemate.org/robots.txt', served);
  const privatePaths = [
    '/notes',
    '/notes/john/3',
    '/bookmarks',
    '/highlights',
    '/memorize',
    '/memorize/abc/write',
    '/menu',
    '/login',
    '/logout',
    '/create-account',
    '/auth/callback/google',
    '/email-verified',
    '/coach',
    '/coach/sessions',
    '/class/0123456789abcdef0123456789abcdef',
  ];

  for (const agent of [...ADMITTED_CRAWLERS, 'SomeNewBot']) {
    it(`keeps ${agent} out of private screens and lets it read chapters`, () => {
      for (const path of privatePaths)
        expect(robots.isDisallowed(`https://app.versemate.org${path}`, agent), `${agent} ${path}`).toBe(true);
      expect(robots.isAllowed('https://app.versemate.org/bible/john/3', agent)).toBe(true);
      expect(robots.isAllowed('https://app.versemate.org/', agent)).toBe(true);
    });
  }

  it('refuses every training crawler and commercial scraper the whole site', () => {
    for (const agent of REFUSED_CRAWLERS) {
      expect(robots.isDisallowed('https://app.versemate.org/', agent), agent).toBe(true);
      expect(robots.isDisallowed('https://app.versemate.org/bible/john/3', agent), agent).toBe(true);
    }
  });

  it('carries one content signal, allowing search and answers but not training', () => {
    const signals = served.split('\n').filter((line) => /^content-signal:/i.test(line.trim()));
    expect(signals).toEqual([CONTENT_SIGNAL]);
    expect(served).not.toMatch(/use=/);
  });

  it('names the sitemap index', () => {
    expect(robots.getSitemaps()).toContain('https://app.versemate.org/sitemap.xml');
  });

  it('gives OAI-SearchBot a group of its own that allows the site first and repeats the private screens', () => {
    const lines = served.split('\n').map((line) => line.trim());
    const start = lines.indexOf('User-agent: OAI-SearchBot');
    const end = lines.indexOf('', start);
    const group = lines.slice(start, end === -1 ? undefined : end);

    expect(start).toBeGreaterThan(-1);
    expect(group[1]).toBe('Allow: /');
    expect(group.filter((line) => /^content-signal:/i.test(line))).toEqual([]);
    const everyone = lines.slice(lines.indexOf('User-agent: *'));
    const disallows = (rules: string[]) => rules.slice(0, rules.indexOf('')).filter((line) => line.startsWith('Disallow:'));
    expect(disallows(group.concat(''))).toEqual(disallows(everyone));
  });

  it('names Google-Extended only in comments, one of which says why it is not blocked', () => {
    const mentions = served.split('\n').filter((line) => line.includes('Google-Extended'));

    expect(mentions.length).toBeGreaterThan(0);
    for (const line of mentions) expect(line.trim().startsWith('#'), line).toBe(true);
    expect(served).toMatch(/^#.*grounding in Gemini/m);
  });
});

describe('private screens', () => {
  it('answer with noindex, matching whole path segments only', async () => {
    const privatePaths = [
      '/notes',
      '/notes/john/3',
      '/bookmarks',
      '/highlights',
      '/memorize',
      '/memorize/abc/write',
      '/menu',
      '/login',
      '/logout',
      '/create-account',
      '/auth/callback/google',
      '/email-verified',
      '/coach',
      '/coach/sessions',
      '/join/k7qm2xtr9a4bcdef',
      '/Join/k7qm2xtr9a4bcdef',
    ];
    for (const path of privatePaths) {
      expect((await get(`https://app.versemate.org${path}`)).headers.get('x-robots-tag'), path).toBe('noindex');
    }
    for (const path of ['/coaching', '/menus', '/bible/john/3', '/']) {
      expect((await get(`https://app.versemate.org${path}`)).headers.get('x-robots-tag'), path).toBeNull();
    }
  });
});

describe('responses rendered at the edge', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('tell browsers not to sniff their type, for every kind of response', async () => {
    installEdgeGlobals();
    const kinds = {
      '/bible/john/3': 'text/html',
      '/bible/john/3.md': 'text/markdown',
      '/sitemap.xml': 'application/xml',
      '/bible/john/999.md': 'text/plain',
      '/og/bible/john/3.png': 'image/png',
    };

    for (const [path, type] of Object.entries(kinds)) {
      const ctx = context();
      const response = await worker.fetch(new Request(`https://app.versemate.org${path}`), edgeEnv(), ctx);
      await ctx.settle();
      expect(response.headers.get('content-type'), path).toContain(type);
      expect(response.headers.get('x-content-type-options'), path).toBe('nosniff');
    }
  }, 30_000);
});

describe('hosts other than app.versemate.org', () => {
  it('answers with noindex on preview and workers.dev hosts', async () => {
    for (const host of ['verse-mate-web-preview.verse-mate.workers.dev', 'verse-mate-web-production.verse-mate.workers.dev']) {
      const response = await get(`https://${host}/robots.txt`);
      expect(response.headers.get('x-robots-tag'), host).toBe('noindex');
    }
  });

  it('leaves app.versemate.org indexable', async () => {
    const response = await get('https://app.versemate.org/robots.txt');
    expect(response.headers.get('x-robots-tag')).toBeNull();
  });
});

describe('IndexNow key', () => {
  it('is a 32-character hex key named after itself, the same as the website key', () => {
    const [keyFile] = readdirSync(publicDir).filter((name) => /^[0-9a-f]{32}\.txt$/.test(name));
    const key = keyFile.replace(/\.txt$/, '');

    expect(readFileSync(join(publicDir, keyFile), 'utf8')).toBe(key);
    expect(key).toBe('0cef9078b0b1b3b32fb3a427739bdc64');
  });
});
