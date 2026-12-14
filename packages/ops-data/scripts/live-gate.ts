/**
 * Live-record receipt gate: a sample run that asks two reviewers to prove each live record
 * statement by statement, then checks their quotes against stored page text (lib/live-gate.ts).
 * It writes nothing to the database; every artifact lands in --dir. DATA LEAVES THIS MACHINE: the
 * record text goes to OpenAI (codex) and Google (agy), and both search the open web about it.
 *
 *   live-gate.ts select --out=<dir>                       read-only; needs DATABASE_URL
 *   live-gate.ts fetch  --dir=<dir>                       read-only; needs DATABASE_URL; stores cited pages
 *   live-gate.ts check  --dir=<dir> --seat=sol|neon [--concurrency=4] [--ids=a,b]
 *   live-gate.ts report --dir=<dir>
 */
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import pg from 'pg';
import { mapPool } from '../../operator-cli/src/map-pool.ts';
import { runCodexExec } from './lib/codex-exec.ts';
import {
  assessLandscapeDepth,
  buildLiveDepthEntry,
  type LandscapePublishRow,
} from './lib/incremental-publish.ts';
import {
  BLACK_HISTORY_RELEVANCE,
  RECEIPT_SCHEMA,
  gatePrompt,
  slotsFor,
  statementsOf,
  validateReceipt,
  type GateOutcome,
  type GateRecord,
} from './lib/live-gate.ts';
import { normalizePgConnectionString } from './lib/pg-connection.ts';
import { LEAD_PAGE_OPTIONS, parseTextOnly, safeFetchPageResult } from './lib/safe-fetch.ts';

function flag(name: string, fallback: string): string {
  const hit = process.argv.find((arg) => arg.startsWith(`--${name}=`));
  return hit === undefined ? fallback : hit.slice(name.length + 3);
}

type Entry = GateRecord & {
  group: string;
  pool: 'deep' | 'listing';
  depthReason: string | null;
  expect?: 'hold' | 'pass' | 'open';
};

const dir = flag('dir', flag('out', ''));
if (dir === '') throw new Error('--dir=<dir> (or --out=<dir> for select) is required');
const recordsPath = join(dir, 'records.jsonl');
const pagesPath = join(dir, 'pages.json');
const readJsonl = <T>(path: string): T[] =>
  readFileSync(path, 'utf8')
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => JSON.parse(line) as T);
const loadRecords = (): Entry[] => readJsonl<Entry>(recordsPath);
const receiptPath = (seat: string, id: string) => join(dir, 'receipts', seat, `${id}.json`);
const sha1 = (text: string) => createHash('sha1').update(text).digest('hex');
const readPages = (): Record<string, string | null> =>
  existsSync(pagesPath) ? JSON.parse(readFileSync(pagesPath, 'utf8')) : {};
const openPool = () => {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is required (source apps/web/.env.local)');
  return new pg.Pool(normalizePgConnectionString(databaseUrl));
};
/** The urls a sol receipt relied on, if one exists. */
function receiptUrls(id: string): string[] {
  try {
    const sources = JSON.parse(readFileSync(receiptPath('sol', id), 'utf8')).sources;
    return Array.isArray(sources)
      ? sources.map((s: { url?: unknown }) => String(s?.url ?? ''))
      : [];
  } catch {
    return [];
  }
}

const GROUPS: [string, string][] = [
  ['nrhp-', 'nrhp'],
  ['greenbook-', 'greenbook'],
  ['gap_', 'gap'],
  ['disc_', 'disc'],
  ['ent_', 'ent'],
  ['us-ed-hbcu-', 'hbcu'],
  ['dc-', 'dc-sites'],
  ['inv_', 'inventions'],
];
const groupOf = (id: string) => GROUPS.find(([prefix]) => id.startsWith(prefix))?.[1] ?? 'other';

async function select(): Promise<void> {
  const pool = openPool();
  const release = (
    await pool.query<{ release_id: string }>('SELECT release_id FROM published.v_active_release_id')
  ).rows[0]?.release_id;
  if (release === undefined) throw new Error('no active release');
  const { rows } = await pool.query(
    `SELECT re.entity_id, re.display_name, re.summary, re.claims, re.projection,
            lc.lane, lc.canonical_url, lc.kind AS landscape_kind, re.kind, lc.payload
       FROM published.release_entities re
       LEFT JOIN research.landscape_candidates lc ON lc.id = re.entity_id
      WHERE re.release_id = $1
      ORDER BY re.entity_id`,
    [release],
  );
  await pool.end();
  const str = (value: unknown) => (typeof value === 'string' ? value : undefined);
  // exactOptionalPropertyTypes: leave the key out rather than set it to undefined.
  const prose = (key: 'historicalContext' | 'impactStatement', value: unknown) =>
    typeof value === 'string' ? { [key]: value } : {};
  const all = rows.map((row): Entry & { sortKey: string } => {
    const landscapeRow = {
      id: row.entity_id,
      lane: row.lane ?? '(no landscape row)',
      kind: row.landscape_kind ?? 'unknown',
      display_name: row.display_name,
      summary: row.summary,
      lat: null,
      lng: null,
      canonical_url: row.canonical_url,
      source_item_id: '',
      provenance: {},
      payload: row.payload ?? {},
    } satisfies LandscapePublishRow;
    const depth = assessLandscapeDepth(buildLiveDepthEntry(row), landscapeRow);
    const claims = (Array.isArray(row.claims) ? row.claims : []).map(
      (claim: Record<string, unknown>) => ({
        text: str(claim.object) ?? '',
        url: str(claim.citationHref) ?? '',
      }),
    );
    const urls = [...claims.map((c: { url: string }) => c.url), row.canonical_url ?? ''];
    const projection = (row.projection ?? {}) as Record<string, unknown>;
    return {
      id: row.entity_id,
      displayName: row.display_name,
      kind: row.kind ?? 'unknown',
      summary: row.summary ?? '',
      ...prose('historicalContext', projection.historicalContext),
      ...prose('impactStatement', projection.impactStatement),
      claims,
      citedUrls: [...new Set(urls.filter((url) => url !== ''))],
      group: groupOf(row.entity_id),
      pool: depth.deep ? 'deep' : 'listing',
      depthReason: depth.deep ? null : depth.detail,
      sortKey: createHash('md5').update(row.entity_id).digest('hex'),
    };
  });
  all.sort((a, b) => (a.sortKey < b.sortKey ? -1 : 1));
  const take = (pred: (e: Entry) => boolean, n: number) => all.filter(pred).slice(0, n);
  const picked = [
    ...['nrhp', 'ent', 'gap', 'disc', 'dc-sites', 'hbcu', 'inventions', 'other'].flatMap((g) =>
      take((e) => e.group === g && e.pool === 'deep', 20),
    ),
    ...take((e) => e.group === 'nrhp' && e.pool === 'listing', 10),
    ...take((e) => ['greenbook', 'hbcu', 'dc-sites'].includes(e.group) && e.pool === 'listing', 10),
  ];
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    recordsPath,
    picked.map(({ sortKey: _, ...entry }) => JSON.stringify(entry)).join('\n') + '\n',
  );
  const byGroup: Record<string, { total: number; deep: number; listing: number }> = {};
  for (const entry of all) {
    const bucket = (byGroup[entry.group] ??= { total: 0, deep: 0, listing: 0 });
    bucket.total += 1;
    bucket[entry.pool] += 1;
  }
  const inventory = { releaseId: release, total: all.length, byGroup };
  writeFileSync(join(dir, 'inventory.json'), JSON.stringify(inventory, null, 2));
  console.log(JSON.stringify(inventory, null, 2));
  console.log(`selected ${picked.length} record(s)`);
}

async function fetchPages(): Promise<void> {
  const urls = [
    ...new Set(
      loadRecords()
        .flatMap((record) => [...record.citedUrls, ...receiptUrls(record.id)])
        .filter((url) => url !== ''),
    ),
  ];
  const pages = readPages();
  const todo = urls.filter((url) => !pages[url]);
  const pool = openPool();
  const { rows } = await pool.query<{ source_url: string; content_text: string }>(
    `SELECT source_url, content_text FROM research.entity_evidence WHERE status = 'captured' AND source_url = ANY($1)`,
    [todo],
  );
  await pool.end();
  const stored = new Map<string, string>();
  for (const row of rows)
    if ((row.content_text ?? '').length > (stored.get(row.source_url)?.length ?? 0))
      stored.set(row.source_url, row.content_text);
  mkdirSync(join(dir, 'pages'), { recursive: true });
  const counts = { stored: 0, fetched: 0, failed: 0 };
  const failures: Record<string, number> = {};
  await mapPool(
    todo,
    async (url) => {
      let text = stored.get(url);
      const wasStored = text !== undefined;
      let failure = 'threw';
      if (text === undefined) {
        try {
          const result = await safeFetchPageResult(url, LEAD_PAGE_OPTIONS);
          if (!result.ok) failure = result.reason;
          else {
            // The article extractor drops tables and metadata blocks that reviewers quote, so keep
            // the plain tag-stripped text too.
            text = result.page.text;
            if (result.page.html !== '')
              text += `\n${(await parseTextOnly(new TextEncoder().encode(result.page.html), 'text/html')).extractedText}`;
          }
        } catch {
          // a fetch error is a page we could not get
        }
      }
      // A shell page proves nothing either way.
      if (text !== undefined && text.length < 400) {
        text = undefined;
        failure = 'too_short';
      }
      if (text === undefined) {
        counts.failed += 1;
        failures[failure] = (failures[failure] ?? 0) + 1;
      } else {
        counts[wasStored ? 'stored' : 'fetched'] += 1;
        writeFileSync(join(dir, 'pages', `${sha1(url)}.txt`), text);
      }
      pages[url] = text === undefined ? null : `${sha1(url)}.txt`;
    },
    { concurrency: 6 },
  );
  writeFileSync(pagesPath, JSON.stringify(pages, null, 2));
  console.log(`stored ${counts.stored}, fetched ${counts.fetched}, failed ${counts.failed}`);
  for (const [reason, n] of Object.entries(failures).sort((x, y) => y[1] - x[1]))
    console.log(`  ${reason}: ${n}`);
}

/** One `agy` call; plan mode only. Same shape as runCodexExec: prompt on stdin, then stdin closes. */
function runAgy(
  prompt: string,
  cwd: string,
): Promise<{ status: number | null; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    const child = spawn(
      'agy',
      [
        '--mode',
        'plan',
        '--model',
        'gemini-4-neon-high',
        '--output-format',
        'json',
        '--print-timeout',
        '900s',
      ],
      { cwd, stdio: ['pipe', 'pipe', 'pipe'] },
    );
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk: Buffer) => (stdout += chunk.toString('utf8')));
    child.stderr.on(
      'data',
      (chunk: Buffer) => (stderr = (stderr + chunk.toString('utf8')).slice(-4000)),
    );
    const timer = setTimeout(() => child.kill('SIGTERM'), 16 * 60_000);
    child.on('error', (error) => {
      clearTimeout(timer);
      resolve({ status: null, stdout, stderr: `${stderr}\n${String(error)}` });
    });
    child.on('close', (status) => {
      clearTimeout(timer);
      resolve({ status, stdout, stderr });
    });
    child.stdin.end(prompt);
  });
}

async function check(): Promise<void> {
  const seat = flag('seat', '');
  if (seat !== 'sol' && seat !== 'neon') throw new Error('--seat=sol|neon is required');
  const only = flag('ids', '');
  const ids = only === '' ? undefined : new Set(only.split(','));
  const todo = loadRecords().filter(
    (r) => (ids?.has(r.id) ?? true) && !existsSync(receiptPath(seat, r.id)),
  );
  mkdirSync(join(dir, 'receipts', seat), { recursive: true });
  const schemaPath = join(dir, 'receipt-schema.json');
  writeFileSync(schemaPath, JSON.stringify(RECEIPT_SCHEMA));
  const pages = seat === 'neon' ? readPages() : {};
  if (seat === 'neon' && !existsSync(pagesPath))
    throw new Error('pages.json is missing; run fetch first');
  const counts = { ok: 0, failed: 0 };
  await mapPool(
    todo,
    async (record) => {
      const outputPath = receiptPath(seat, record.id);
      const workDir = join(dir, 'work', seat, record.id);
      mkdirSync(workDir, { recursive: true });
      const statements = statementsOf(record);
      const slots = slotsFor(record.kind, BLACK_HISTORY_RELEVANCE);
      let failure: string | undefined;
      if (seat === 'sol') {
        rmSync(outputPath, { force: true });
        const result = await runCodexExec({
          model: 'gpt-6.1-sol',
          workDir,
          schemaPath,
          outputPath,
          prompt: gatePrompt(record, statements, slots),
          timeoutMs: 15 * 60_000,
          config: ['web_search=live', 'model_reasoning_effort=medium'],
          ignoreUserConfig: true,
        });
        try {
          if (result.status !== 0) throw new Error(`codex status ${result.status}`);
          JSON.parse(readFileSync(outputPath, 'utf8'));
        } catch (error) {
          rmSync(outputPath, { force: true });
          failure = `${String(error)}; ${result.stderr.slice(-300)}`;
        }
      } else {
        const evidence = [...new Set([...record.citedUrls, ...receiptUrls(record.id)])].flatMap(
          (url) => {
            const file = pages[url];
            return file
              ? [{ url, text: readFileSync(join(dir, 'pages', file), 'utf8').slice(0, 40_000) }]
              : [];
          },
        );
        const result = await runAgy(gatePrompt(record, statements, slots, evidence), workDir);
        try {
          const reply = JSON.parse(result.stdout) as {
            status?: string;
            denied_actions?: unknown;
            response?: string;
          };
          if (reply.status !== 'SUCCESS' || reply.denied_actions != null)
            throw new Error(
              `agy status ${reply.status}, denied ${JSON.stringify(reply.denied_actions)}`,
            );
          const text = String(reply.response ?? '');
          writeFileSync(
            outputPath,
            JSON.stringify(JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1))),
          );
        } catch (error) {
          failure = `${String(error)}; ${result.stderr.slice(-300)}`;
        }
      }
      if (failure === undefined) counts.ok += 1;
      else {
        counts.failed += 1;
        console.error(`${record.id}: ${seat} failed ${failure}`);
      }
    },
    { concurrency: Number.parseInt(flag('concurrency', '4'), 10) },
  );
  console.log(`done ${counts.ok} ok, ${counts.failed} failed`);
}

const disposition = (o: GateOutcome | null): string | null =>
  o === null
    ? null
    : !o.usable
      ? 'unusable'
      : o.truth === 'wrong'
        ? 'correct'
        : o.truth === 'unresolved'
          ? 'verify'
          : o.eligibility === 'hold'
            ? 'hold'
            : o.depth === 'hollow'
              ? 'enrich'
              : 'good';

function report(): void {
  const pages = readPages();
  const pageText = (url: string): string | undefined => {
    const file = pages[url];
    return file ? readFileSync(join(dir, 'pages', file), 'utf8') : undefined;
  };
  const seats = ['sol', 'neon'] as const;
  const results = loadRecords().map((record) => {
    const outcome = (seat: string): GateOutcome | null => {
      if (!existsSync(receiptPath(seat, record.id))) return null;
      return validateReceipt({
        receipt: JSON.parse(readFileSync(receiptPath(seat, record.id), 'utf8')),
        record,
        statements: statementsOf(record),
        slots: slotsFor(record.kind, BLACK_HISTORY_RELEVANCE),
        pageText,
      });
    };
    const sol = outcome('sol');
    const neon = outcome('neon');
    return {
      id: record.id,
      group: record.group,
      pool: record.pool,
      expect: record.expect,
      depthGate: record.pool === 'listing' ? 'listing_only' : 'deep',
      sol,
      neon,
      solDisposition: disposition(sol),
      neonDisposition: disposition(neon),
    };
  });
  writeFileSync(
    join(dir, 'results.jsonl'),
    results.map((r) => JSON.stringify(r)).join('\n') + '\n',
  );
  const passes = (o: GateOutcome | null) =>
    o !== null && o.usable && o.truth === 'supported' && o.eligibility === 'eligible';
  const tally = (rows: typeof results, label: string) => {
    console.log(`\n== ${label}: ${rows.length} record(s)`);
    for (const seat of seats) {
      const got = rows.flatMap((r) => (r[seat] ? [r[seat]!] : []));
      const count = (pick: (o: GateOutcome) => string) =>
        Object.entries(
          got.reduce<Record<string, number>>(
            (acc, o) => ({ ...acc, [pick(o)]: (acc[pick(o)] ?? 0) + 1 }),
            {},
          ),
        )
          .map(([key, n]) => `${key}=${n}`)
          .join(' ');
      console.log(
        `${seat}: receipts ${got.length}, unusable ${got.filter((o) => !o.usable).length}, ` +
          `pass ${rows.filter((r) => passes(r[seat])).length} | truth ${count((o) => o.truth)} | ` +
          `depth ${count((o) => o.depth)} | eligibility ${count((o) => o.eligibility)} | ` +
          `disposition ${count((o) => disposition(o)!)}`,
      );
    }
    const both = rows.filter((r) => r.sol && r.neon);
    const split = both.filter((r) => passes(r.sol) !== passes(r.neon));
    console.log(
      `both pass ${both.filter((r) => passes(r.sol) && passes(r.neon)).length}, ` +
        `both hold ${both.filter((r) => !passes(r.sol) && !passes(r.neon)).length}, disagree ${split.length}` +
        (split.length > 0 ? `: ${split.map((r) => r.id).join(', ')}` : ''),
    );
  };
  for (const group of [...new Set(results.map((r) => r.group))].sort())
    tally(
      results.filter((r) => r.group === group),
      group,
    );
  tally(results, 'ALL');
  for (const seat of seats) {
    const states: Record<string, number> = {
      verified: 0,
      not_found: 0,
      unfetched: 0,
      wikipedia: 0,
      short: 0,
    };
    for (const r of results)
      for (const s of r[seat]?.sourceStates ?? []) states[s.state] = (states[s.state] ?? 0) + 1;
    console.log(
      `${seat} source states: ${Object.entries(states)
        .map(([k, n]) => `${k}=${n}`)
        .join(' ')}, unconfirmed=${results.reduce((n, r) => n + (r[seat]?.unconfirmed ?? 0), 0)}`,
    );
    const expected = results.filter((r) => (r.expect ?? 'open') !== 'open' && r[seat]);
    if (expected.length > 0) {
      const wrong = expected.filter((r) => (r.expect === 'pass') !== passes(r[seat]));
      console.log(
        `${seat} expectations: ${expected.length - wrong.length}/${expected.length} right` +
          (wrong.length > 0 ? `; wrong: ${wrong.map((r) => r.id).join(', ')}` : ''),
      );
    }
  }
}

const command = process.argv[2];
if (command === 'select') await select();
else if (command === 'fetch') await fetchPages();
else if (command === 'check') await check();
else if (command === 'report') report();
else throw new Error('usage: live-gate.ts select|fetch|check|report --dir=<dir>');
