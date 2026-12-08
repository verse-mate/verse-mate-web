// @vitest-environment node
import path from "node:path";
import { createServer, parseAst, type ViteDevServer } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "..");

function importsOf(code: string, pattern: RegExp): string[] {
  const found: string[] = [];
  for (const match of code.matchAll(/(?:import\(|from)\s*["']([^"']+)["']/g)) {
    if (pattern.test(match[1])) found.push(match[1]);
  }
  return found;
}

function resolveUrl(specifier: string, importer: string): string {
  const url = new URL(specifier, `http://dev${importer}`);
  return url.pathname + url.search;
}

describe("vite dev server serves the lexicon", () => {
  let server: ViteDevServer;
  let readerCode = "";

  beforeAll(async () => {
    server = await createServer({
      root,
      configFile: path.join(root, "vite.config.ts"),
      mode: "development",
      logLevel: "silent",
      server: { middlewareMode: true, hmr: false },
    });
  }, 60_000);

  afterAll(async () => {
    const [prebundled] = importsOf(readerCode, /\/\.vite\/deps\//);
    if (prebundled) await server?.transformRequest(prebundled);
    await server?.close();
  }, 60_000);

  it("serves the lemma table as a valid ES module", async () => {
    const reader = "/src/pages/ReadingScreen.tsx";
    readerCode = (await server.transformRequest(reader))?.code ?? "";
    const [lexiconSpecifier] = importsOf(readerCode, /@versemate[/_]lexicon/);
    expect(lexiconSpecifier).toBeDefined();

    const lexiconUrl = resolveUrl(lexiconSpecifier, reader);
    const lexiconCode = (await server.transformRequest(lexiconUrl))?.code ?? "";
    const [lemmasSpecifier] = importsOf(lexiconCode, /_lemmas(?!-light)/);
    expect(lemmasSpecifier).toBeDefined();

    const lemmasUrl = resolveUrl(lemmasSpecifier, lexiconUrl);
    const lemmasCode = (await server.transformRequest(lemmasUrl))?.code ?? "";
    expect(lemmasCode.length).toBeGreaterThan(0);
    expect(() => parseAst(lemmasCode)).not.toThrow();
  }, 240_000);
});
