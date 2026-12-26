/**
 * Fetches the pages a web check will judge from, for a reviewer that cannot open pages itself.
 * The runner fetches, so a page's text is what the site served and not what a model remembers.
 *
 *   ... fetch-outside-pages.ts --leads=<{entityId: [url]} json> --out=<abs path> [--base=<earlier out>]
 *
 * --base keeps every page an earlier run fetched and adds to it.
 *
 * The output is what research-batch.ts takes as --web-check-pages. Writes no database rows.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { isAbsolute } from 'node:path';
import { mapPool } from '../../operator-cli/src/map-pool.ts';
import { LEAD_PAGE_OPTIONS, safeFetchPageResult } from './lib/safe-fetch.ts';
import { isWikipediaHost } from './lib/tier1-sources.ts';

const flag = (name: string): string =>
  process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? '';
const out = flag('out');
if (!isAbsolute(out)) throw new Error('--leads and an absolute --out are required');
const leads = JSON.parse(readFileSync(flag('leads'), 'utf8')) as Record<string, string[]>;

const base = flag('base');
const pages: Record<string, { url: string; text: string }[]> = base
  ? (JSON.parse(readFileSync(base, 'utf8')) as Record<string, { url: string; text: string }[]>)
  : {};
const failed: Record<string, string> = {};
await mapPool(
  Object.entries(leads).flatMap(([id, urls]) => {
    const have = new Set((pages[id] ??= []).map((page) => page.url));
    return [...new Set(urls)]
      .filter((url) => !isWikipediaHost(url) && !have.has(url))
      .map((url) => ({ id, url }));
  }),
  async ({ id, url }) => {
    try {
      const result = await safeFetchPageResult(url, LEAD_PAGE_OPTIONS);
      if (!result.ok) failed[url] = result.reason;
      else if (result.page.text.length < 400) failed[url] = 'too_short';
      else pages[id]!.push({ url, text: result.page.text });
    } catch (error) {
      failed[url] = String(error).slice(0, 120);
    }
  },
  { concurrency: 6 },
);
writeFileSync(out, JSON.stringify(pages));
console.log(
  JSON.stringify({
    out,
    perRecord: Object.fromEntries(Object.entries(pages).map(([id, list]) => [id, list.length])),
    failed,
  }),
);
