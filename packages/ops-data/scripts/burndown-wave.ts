/**
 * The per-wave steps of the backlog burn-down, in one place. A wave is a batch of history records
 * that moves from pending landscape candidates to published records.
 *
 *   duplicates   --file=<wave json/jsonl: {id, displayName, kind}> [--namesakes=<regex>]
 *     Reads published.release_entities. Lists live records that share the name tokens of each wave
 *     row (names and aliases), and with --namesakes every live record whose name matches the
 *     case-insensitive regex. Writes nothing.
 *   evidence     --file=<wave json/jsonl: {id}> [--out=<json>]
 *     Reads research.entity_evidence for each wave id and splits it into ok (host has a standing
 *     capture decision), no (it has none) and q (quarantined). --out saves the split with the
 *     captured text. Writes nothing to the database.
 *   decide       --file=<json {rowId: {status, ...}}> --wave=<label> [--apply]
 *     Updates research.landscape_candidates rows that are still pending: sets status and stamps
 *     payload.burndown (the rest of the entry, the wave label, priorStatus, at). One transaction;
 *     rolls back when any row is missing or not pending, or when a merged row of this wave points
 *     at a record that is not live in published.release_entities.
 *   names        --file=<json {rowId: [displayName, kind]}> [--apply]
 *     Renames pending rows and corrects their kind, keeping the originals in provenance. One
 *     transaction; rolls back unless every row changed.
 *   living-review --file=<json {rowId: {ev, quote, status?, why?, death?}}> --approved-by=<text> [--apply]
 *     Records payload.personReview on pending rows once the quote is found in the captured text of
 *     evidence row ev. status is living, presumed_deceased or deceased (default). One transaction;
 *     rolls back unless every row was approved.
 *   live-check   --file=<answers jsonl: {entityId, rawContent}> [--published=<json list of ids>]
 *                [--base-url=https://blackstory.app] [--attempts=20] [--interval-seconds=240]
 *     Fetches each record's live page and confirms it carries the whole summary in rawContent.
 *     Exits 1 when a page still lacks it after the last attempt. A corrected record's page can
 *     stay on its old text for up to an hour at the edge cache unless the zone is purged.
 *
 * decide, names and living-review are dry-run unless --apply is passed; a dry run does the same
 * work and rolls back. The writers and readers need DATABASE_URL, and the writers need the
 * blackstory_admin login (the web role cannot write research.*; see docs/research/agent-local-env.md).
 *
 *   set -a && source apps/web/.env.local && set +a && DATABASE_URL="$ADMIN_DATABASE_URL" \
 *   node --conditions development --import tsx packages/ops-data/scripts/burndown-wave.ts \
 *     decide --file=/path/to/decisions.json --wave=2026-12-07 [--apply]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { normalizePgConnectionString } from './lib/pg-connection.ts';
import { standingDecisions } from './research-batch.ts';

const USAGE = `usage: burndown-wave.ts <subcommand> --file=<path> [options]
  duplicates    --file=<wave> [--namesakes=<regex>]
  evidence      --file=<wave> [--out=<json>]
  decide        --file=<decisions.json> --wave=<label> [--apply]
  names         --file=<names.json> [--apply]
  living-review --file=<reviews.json> --approved-by=<text> [--apply]
  live-check    --file=<answers.jsonl> [--published=<ids.json>] [--base-url=<url>] [--attempts=20] [--interval-seconds=240]`;

function readArg(name: string, argv: readonly string[] = process.argv): string | undefined {
  const prefix = `--${name}=`;
  const hit = argv.find((entry) => entry.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : undefined;
}

function requireArg(name: string): string {
  const value = readArg(name);
  if (!value) throw new Error(`--${name}=<value> is required\n${USAGE}`);
  return value;
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

// ---- input parsing -------------------------------------------------------------------------

/** A JSON array, or one JSON value per line. */
export function parseRows(text: string): unknown[] {
  try {
    const whole: unknown = JSON.parse(text);
    return Array.isArray(whole) ? whole : [whole];
  } catch {
    return text
      .split('\n')
      .filter((line) => line.trim())
      .map((line, i) => {
        try {
          return JSON.parse(line) as unknown;
        } catch {
          throw new Error(`line ${i + 1} is not JSON`);
        }
      });
  }
}

export type WaveRow = { id: string; displayName: string; kind: string };

export function parseWaveRows(text: string): WaveRow[] {
  const rows = parseRows(text);
  if (rows.length === 0) throw new Error('wave file has no rows');
  return rows.map((row, i) => {
    if (!isObject(row) || typeof row.id !== 'string' || !row.id)
      throw new Error(`wave row ${i + 1} needs a string id`);
    return {
      id: row.id,
      displayName: typeof row.displayName === 'string' ? row.displayName : '',
      kind: typeof row.kind === 'string' ? row.kind : '',
    };
  });
}

function parseMap(text: string, what: string): [string, unknown][] {
  const value: unknown = JSON.parse(text);
  if (!isObject(value)) throw new Error(`${what} must be a JSON object keyed by row id`);
  const entries = Object.entries(value);
  if (entries.length === 0) throw new Error(`${what} is empty`);
  return entries;
}

export type Decision = { status: string; [k: string]: unknown };

export function parseDecisions(text: string): [string, Decision][] {
  return parseMap(text, 'decisions').map(([id, d]) => {
    if (!isObject(d) || typeof d.status !== 'string' || !d.status)
      throw new Error(`decision for ${id} needs a string status`);
    return [id, d as Decision];
  });
}

export function parseNames(text: string): [string, [string, string]][] {
  return parseMap(text, 'names').map(([id, v]) => {
    if (!Array.isArray(v) || typeof v[0] !== 'string' || typeof v[1] !== 'string')
      throw new Error(`names entry for ${id} must be [displayName, kind]`);
    return [id, [v[0], v[1]]];
  });
}

export type Review = { ev: string; quote: string; status?: string; why?: string; death?: string };
const REVIEW_STATUSES = ['living', 'presumed_deceased', 'deceased'];

export function parseReviews(text: string): [string, Review][] {
  return parseMap(text, 'reviews').map(([id, r]) => {
    if (!isObject(r) || typeof r.ev !== 'string' || typeof r.quote !== 'string')
      throw new Error(`review for ${id} needs string ev and quote`);
    const status = typeof r.status === 'string' ? r.status : 'deceased';
    if (!REVIEW_STATUSES.includes(status))
      throw new Error(`review for ${id}: bad status ${status}`);
    // Each basis sentence interpolates one field; refuse a missing one rather than write "undefined".
    const need = status === 'deceased' ? 'death' : 'why';
    if (typeof r[need] !== 'string' || !r[need])
      throw new Error(`review for ${id} (${status}) needs ${need}`);
    return [id, r as Review];
  });
}

// ---- duplicates ----------------------------------------------------------------------------

const STOP = new Set(
  'the of and for in a an jr sr st black african american negro national association school church club league county laws era center education research colored women s war'.split(
    ' ',
  ),
);

export function nameTokens(s: string): string[] {
  return s
    .normalize('NFD')
    .replace(/[^\w\s]/g, ' ')
    .toLowerCase()
    .split(/\s+/)
    .filter((x) => x && !STOP.has(x) && x.length > 1);
}

export type LiveRef = { i: string; n: string; k: string; a: unknown };

export function liveNames(l: LiveRef): string[] {
  const aliases = Array.isArray(l.a)
    ? l.a.map((y: unknown) =>
        typeof y === 'string' ? y : ((y as { name?: string } | null)?.name ?? ''),
      )
    : [];
  return [l.n, ...aliases];
}

/** Live records that share enough name tokens with a wave row to be a duplicate or a namesake. */
export function findNameMatches(w: WaveRow, live: readonly LiveRef[]): LiveRef[] {
  const q = nameTokens(w.displayName);
  if (!q.length) return [];
  return live.filter((x) =>
    liveNames(x).some((n) => {
      const m = new Set(nameTokens(n));
      const k = q.filter((z) => m.has(z)).length;
      if (q.length < 2) return k === 1;
      return w.kind === 'person' ? m.has(q[q.length - 1]!) && k >= 2 : k / q.length >= 0.6;
    }),
  );
}

// ---- evidence ------------------------------------------------------------------------------

export type EvidenceRow = {
  id: string;
  entity_id: string;
  u: string | null;
  status: string;
  n: number;
  t: string | null;
};
export type EvidenceBuckets = Record<string, { ok: object[]; no: object[]; q: object[] }>;

export function bucketEvidence(
  ids: readonly string[],
  rows: readonly EvidenceRow[],
  hasStanding: (url: string) => boolean,
): EvidenceBuckets {
  const out: EvidenceBuckets = {};
  for (const i of ids) out[i] = { ok: [], no: [], q: [] };
  for (const x of rows) {
    const k = x.status === 'quarantined' ? 'q' : x.u && hasStanding(x.u) ? 'ok' : 'no';
    // Quarantined text is not carried forward.
    out[x.entity_id]?.[k].push({ id: x.id, u: x.u, n: x.n, ...(k !== 'q' ? { t: x.t } : {}) });
  }
  return out;
}

export function hosts(a: readonly object[]): string {
  return [
    ...new Set(a.map((y) => new URL((y as { u: string }).u).host.replace(/^www\./, ''))),
  ].join(' ');
}

// ---- living-review -------------------------------------------------------------------------

const squash = (s: string) => s.replace(/\s+/g, ' ').replace(/[‘’]/g, "'");

export function quoteInText(text: string, quote: string): boolean {
  return squash(text).includes(squash(quote));
}

export function personReviewPayload(
  r: Review,
  e: { source_url: string },
  approvedBy: string,
  now: Date,
): Record<string, unknown> {
  const status = r.status ?? 'deceased';
  const tail = `quote verified in the captured text: "${r.quote}"`;
  const basis =
    status === 'living'
      ? `living public figure (${r.why}), public role and city-level place only: ${e.source_url}, ${tail}`
      : status === 'presumed_deceased'
        ? `historical figure who could not still be alive (${r.why}): ${e.source_url}, ${tail}`
        : `deceased historical figure: death (${r.death}) stated by ${e.source_url}, ${tail}`;
  return {
    approved: true,
    approvedAt: now.toISOString(),
    approvedBy,
    livingStatus: status,
    basis,
  };
}

// ---- live-check ----------------------------------------------------------------------------

export function parseAnswers(text: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const row of parseRows(text)) {
    if (!isObject(row) || typeof row.entityId !== 'string' || typeof row.rawContent !== 'string')
      throw new Error('each answers row needs entityId and rawContent');
    const summary = (JSON.parse(row.rawContent) as { summary?: unknown }).summary;
    if (typeof summary !== 'string' || !summary) throw new Error(`${row.entityId}: no summary`);
    out.set(row.entityId, summary);
  }
  return out;
}

const NAMED: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

// shortcut: only the common named entities plus numeric ones; Python's html.unescape knows all
// of HTML5, and the app's pages use only these.
export function unescapeHtml(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, g: string) => {
    if (g[0] === '#') {
      const code =
        g[1]!.toLowerCase() === 'x' ? parseInt(g.slice(2), 16) : parseInt(g.slice(1), 10);
      return code <= 0x10ffff ? String.fromCodePoint(code) : m;
    }
    return NAMED[g.toLowerCase()] ?? m;
  });
}

// The whole summary: a correction often leaves the opening sentence alone, so a prefix match
// passes a page that an edge cache is still serving from before the correction.
export function pageCarriesSummary(html: string, summary: string): boolean {
  return unescapeHtml(html).includes(summary);
}

// ---- subcommands ---------------------------------------------------------------------------

async function connect(): Promise<pg.Client> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is required');
  const { connectionString, ssl } = normalizePgConnectionString(url);
  const client = new pg.Client({ connectionString, ssl });
  await client.connect();
  return client;
}

async function duplicates(): Promise<void> {
  const wave = parseWaveRows(readFileSync(requireArg('file'), 'utf8'));
  const namesakes = readArg('namesakes');
  const c = await connect();
  try {
    const live = (
      await c.query(
        // The live release only: an older release's row can carry a name the record no longer has.
        `select re.entity_id i,re.projection->>'displayName' n,re.projection->>'kind' k,re.projection->'aliases' a from published.release_entities re join published.active_release ar on ar.release_id=re.release_id`,
      )
    ).rows as LiveRef[];
    for (const w of wave) {
      if (!nameTokens(w.displayName).length) {
        console.log('##', w.id, '(all stopwords)');
        continue;
      }
      const h = findNameMatches(w, live).slice(0, 9);
      console.log(
        '##',
        w.displayName,
        h.map((x) => `${x.i} = ${x.n} (${x.k})`),
      );
    }
    if (namesakes) {
      const terms = namesakes
        .split('|')
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean);
      for (const r of live.filter((x) => {
        const lower = (x.n ?? '').toLowerCase();
        return terms.some((t) => lower.includes(t));
      }))
        console.log('live', r.i, '|', r.n, '|', r.k);
    }
  } finally {
    await c.end();
  }
}

async function evidence(): Promise<void> {
  const ids = parseWaveRows(readFileSync(requireArg('file'), 'utf8')).map((w) => w.id);
  const out = readArg('out');
  const c = await connect();
  try {
    const r = await c.query(
      `select id,entity_id,source_url u,status,length(content_text) n,content_text t from research.entity_evidence where entity_id=any($1)`,
      [ids],
    );
    const now = new Date();
    const b = bucketEvidence(
      ids,
      r.rows as EvidenceRow[],
      (u) => standingDecisions([u], now).length > 0,
    );
    if (out) writeFileSync(out, JSON.stringify(b));
    for (const i of ids)
      console.log(
        i.slice(0, 48),
        '| OK',
        hosts(b[i]!.ok),
        '| NO',
        hosts(b[i]!.no),
        '| Q',
        hosts(b[i]!.q),
      );
  } finally {
    await c.end();
  }
}

async function decide(): Promise<void> {
  const d = parseDecisions(readFileSync(requireArg('file'), 'utf8'));
  const wave = requireArg('wave');
  const apply = process.argv.includes('--apply');
  const c = await connect();
  try {
    await c.query('BEGIN');
    const n: Record<string, number> = {};
    const miss: string[] = [];
    for (let i = 0; i < d.length; i += 100) {
      const ch = d.slice(i, i + 100).map(([id, { status, ...b }]) => ({
        id: id.normalize('NFC'),
        status,
        b: { ...b, wave, priorStatus: 'pending' },
      }));
      const r = await c.query(
        `UPDATE research.landscape_candidates lc SET status=x.status, payload=lc.payload||jsonb_build_object('burndown',x.b||jsonb_build_object('at',now())), updated_at=now()
  FROM jsonb_to_recordset($1::jsonb) AS x(id text,status text,b jsonb) WHERE normalize(lc.id,NFC)=x.id AND lc.status='pending' RETURNING x.id,x.status`,
        [JSON.stringify(ch)],
      );
      for (const x of r.rows) n[x.status] = (n[x.status] ?? 0) + 1;
      const got = new Set(r.rows.map((x) => x.id));
      miss.push(...ch.filter((x) => !got.has(x.id)).map((x) => x.id));
    }
    console.log(
      apply ? 'APPLY' : 'DRY RUN',
      d.length,
      n,
      'not pending or missing:',
      miss.length,
      miss.slice(0, 5),
    );
    const bad = (
      await c.query(
        `select id,payload->'burndown'->>'liveEntityId' l from research.landscape_candidates lc where payload->'burndown'->>'wave'=$1 and status='merged' and payload->'burndown' ? 'liveEntityId' and not exists(select 1 from published.release_entities r where r.entity_id=lc.payload->'burndown'->>'liveEntityId')`,
        [wave],
      )
    ).rows;
    console.log('merges to a record that is not live:', bad.length);
    await c.query(apply && miss.length === 0 && bad.length === 0 ? 'COMMIT' : 'ROLLBACK');
    if (apply && (miss.length || bad.length)) process.exitCode = 1;
  } finally {
    await c.end();
  }
}

async function names(): Promise<void> {
  const m = parseNames(readFileSync(requireArg('file'), 'utf8'));
  const apply = process.argv.includes('--apply');
  const c = await connect();
  try {
    await c.query('BEGIN');
    let n = 0;
    for (const [id, [name, kind]] of m)
      n +=
        (
          await c.query(
            `UPDATE research.landscape_candidates SET provenance=provenance||jsonb_build_object('originalDisplayName',display_name,'originalKind',kind), display_name=$2, kind=$3, payload=payload||jsonb_build_object('displayName',$2::text,'kind',$3::text), updated_at=now() WHERE id=$1 AND status='pending'`,
            [id, name, kind],
          )
        ).rowCount ?? 0;
    const all = n === m.length;
    await c.query(apply && all ? 'COMMIT' : 'ROLLBACK');
    console.log(
      apply ? (all ? 'COMMITTED' : 'ROLLED BACK') : 'DRY RUN (rolled back)',
      n,
      '/',
      m.length,
    );
    if (!all) process.exitCode = 1;
  } finally {
    await c.end();
  }
}

async function livingReview(): Promise<void> {
  const m = parseReviews(readFileSync(requireArg('file'), 'utf8'));
  const approvedBy = requireArg('approved-by');
  const apply = process.argv.includes('--apply');
  const c = await connect();
  try {
    await c.query('BEGIN');
    let ok = 0;
    for (const [id, r] of m) {
      const e = (
        await c.query(
          `select source_url,content_text,status from research.entity_evidence where id=$1 and entity_id=$2`,
          [r.ev, id],
        )
      ).rows[0];
      if (e && e.status !== 'captured') {
        console.log('REFUSED: evidence is', e.status, 'not captured', id);
        continue;
      }
      if (!e || !quoteInText(e.content_text ?? '', r.quote)) {
        console.log('NO QUOTE', id, e?.status);
        continue;
      }
      const p = personReviewPayload(r, e, approvedBy, new Date());
      ok +=
        (
          await c.query(
            `update research.landscape_candidates set payload=payload||jsonb_build_object('personReview',$2::jsonb),updated_at=now() where id=$1 and status='pending'`,
            [id, JSON.stringify(p)],
          )
        ).rowCount ?? 0;
    }
    const all = ok === m.length;
    await c.query(apply && all ? 'COMMIT' : 'ROLLBACK');
    console.log(
      apply ? (all ? 'COMMITTED' : 'ROLLED BACK') : 'DRY RUN (rolled back)',
      ok,
      m.length,
    );
    if (!all) process.exitCode = 1;
  } finally {
    await c.end();
  }
}

async function liveCheck(): Promise<void> {
  const answers = parseAnswers(readFileSync(requireArg('file'), 'utf8'));
  const publishedFile = readArg('published');
  const ids = publishedFile
    ? (() => {
        const p: unknown = JSON.parse(readFileSync(publishedFile, 'utf8'));
        return Array.isArray(p) ? (p as string[]) : Object.keys(p as object);
      })()
    : [...answers.keys()];
  const base = (readArg('base-url') ?? 'https://blackstory.app').replace(/\/$/, '');
  const attempts = Number(readArg('attempts') ?? 20);
  const wait = Number(readArg('interval-seconds') ?? 240);
  let bad: string[] = [];
  for (let t = 0; t < attempts; t++) {
    bad = [];
    for (const i of ids) {
      const summary = answers.get(i);
      if (summary === undefined) throw new Error(`${i} has no row in the answers file`);
      let code = '000';
      let body = '';
      try {
        const res = await fetch(`${base}/entity/${encodeURIComponent(i)}`, {
          redirect: 'follow',
          headers: { 'user-agent': 'Mozilla/5.0' },
          signal: AbortSignal.timeout(30_000),
        });
        code = String(res.status);
        body = await res.text();
      } catch {
        /* counts as missing */
      }
      if (code !== '200' || !pageCarriesSummary(body, summary)) bad.push(`${i}:${code}`);
    }
    console.log(
      new Date().toTimeString().slice(0, 5),
      ids.length - bad.length,
      'of',
      ids.length,
      'show their new summary; missing',
      bad,
    );
    if (!bad.length) break;
    if (t < attempts - 1) await new Promise((r) => setTimeout(r, wait * 1000));
  }
  if (bad.length) process.exitCode = 1;
}

const COMMANDS: Record<string, () => Promise<void>> = {
  duplicates,
  evidence,
  decide,
  names,
  'living-review': livingReview,
  'live-check': liveCheck,
};

async function main(): Promise<void> {
  const run = COMMANDS[process.argv[2] ?? ''];
  if (!run) {
    console.error(USAGE);
    process.exitCode = 1;
    return;
  }
  await run();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(`STOPPED: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  });
}
