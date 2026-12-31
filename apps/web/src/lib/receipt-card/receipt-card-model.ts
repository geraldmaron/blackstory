/**
 * Pure request parsing, P-01/P-04 exclusion guards, and flat-matte card view models for
 * `/receipt-card` (1200x630 typographic archival receipt PNGs).
 *
 * Security & policy contracts:
 * - Hard-excludes `/memorial`, `/memorial/*`, `type=memorial`, all 54 entity IDs linked from
 *   `MEMORIAL_ENTITY_LINKS`, and `lynching_*` IDs (P-01).
 * - Never accepts caller-supplied display text; every rendered word derives from published server
 *   records or `@repo/domain/handbook-facts`.
 * - Never embeds remote photos (eliminates SSRF, timeouts, and rights leaks under P-04).
 * - Strips protected metadata fields and internal IDs before any text reaches the PNG canvas.
 */
import {
  BASELINE_FACTS,
  RECORD_CHECKS,
  VERDICT_LANE_META,
  type HandbookFact,
  type RecordCheckItem,
} from '@repo/domain/handbook-facts';
import { stripInternalIds } from '@repo/public-contracts/narrative-text';
import { MEMORIAL_ENTITY_LINKS } from '../../components/patterns/memorial-wall/memorial-entity-links';
import { sanitizePreviewText, stripProtectedFields } from '../seo/protected-fields';

export const DEFAULT_HANDBOOK_RECEIPT_ID = 'rc-income-vs-wealth';

export const RECEIPT_CARD_MEMORIAL_ERROR =
  'Archival receipt cards are not generated for the Memorial.';

export const MEMORIAL_ENTITY_IDS: ReadonlySet<string> = new Set(
  Object.values(MEMORIAL_ENTITY_LINKS).map((id) => id.toLowerCase()),
);

const ALLOWED_ORIGINS = new Set([
  'https://blackstory.app',
  'https://www.blackstory.app',
  'http://localhost:3048',
  'http://127.0.0.1:3048',
]);

const EXTRA_QUIET_HARM_RE =
  /\b(lynch(?:ed|ing)?|murder(?:ed)?|killed|killing|shot|hanged|strangled|chokehold|slain|stabbed|mob\s+violence|drown(?:ed|ing)?|massacre|pogrom|atrocity|plantation|assassinated|executed|bombed|tortured)\b/i;

const SAFE_ID_RE = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,140}$/;

export type ReceiptCardTheme = 'light' | 'dark';

export type ReceiptCardTarget =
  | { readonly type: 'entity'; readonly id: string }
  | { readonly type: 'place'; readonly slug: string }
  | { readonly type: 'invention'; readonly slug: string }
  | { readonly type: 'law'; readonly slug: string }
  | { readonly type: 'book'; readonly slug: string }
  | { readonly type: 'handbook'; readonly id: string };

export type ParsedReceiptCardRequest =
  | {
      readonly ok: true;
      readonly target: ReceiptCardTarget;
      readonly theme: ReceiptCardTheme;
    }
  | {
      readonly ok: false;
      readonly status: 400 | 403;
      readonly error: string;
    };

export type ReceiptCardData = {
  readonly theme: ReceiptCardTheme;
  readonly quiet: boolean;
  readonly kicker: string;
  readonly title: string;
  readonly excerpt: string;
  readonly verdictLabel?: string;
  readonly sourceLine: string;
  readonly limitLine?: string;
  readonly canonicalLabel: string;
  readonly filename: string;
};

export function isMemorialEntityId(id: string | undefined): boolean {
  if (!id) return false;
  const trimmed = id.trim().toLowerCase();
  if (!trimmed) return false;
  return MEMORIAL_ENTITY_IDS.has(trimmed) || /^lynching_/.test(trimmed);
}

export function isExtraQuietHarmText(text: string): boolean {
  return EXTRA_QUIET_HARM_RE.test(text);
}

export function receiptCardHrefForEntity(entityId: string): string | undefined {
  if (isMemorialEntityId(entityId)) return undefined;
  return `/receipt-card?type=entity&id=${encodeURIComponent(entityId)}`;
}

export function receiptCardHrefForLaw(
  slug: string,
  canonicalEntityId?: string,
): string | undefined {
  if (isMemorialEntityId(canonicalEntityId)) return undefined;
  return `/receipt-card?type=law&slug=${encodeURIComponent(slug)}`;
}

export function receiptCardHrefForBook(
  slug: string,
  canonicalEntityId?: string,
): string | undefined {
  if (isMemorialEntityId(canonicalEntityId)) return undefined;
  return `/receipt-card?type=book&slug=${encodeURIComponent(slug)}`;
}

export function receiptCardHrefForHandbook(id: string): string {
  return `/receipt-card?type=handbook&id=${encodeURIComponent(id)}`;
}

function hasControlChar(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code < 0x20 || code === 0x7f) return true;
  }
  return false;
}

function cleanText(raw: string | undefined, fallback: string, maxChars: number): string {
  if (!raw) return fallback;
  const originalTrimmed = raw.trim();
  const endedWithPunctuation = /[.!?]["'”’]?$/.test(originalTrimmed);
  let withoutIds = stripInternalIds(originalTrimmed)
    .replace(/\s*—\s*/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
  // `stripInternalIds` always appends a trailing period for sentence prose; remove that synthetic
  // stop on labels, titles, kickers, and citations that did not end in sentence punctuation.
  if (!endedWithPunctuation && withoutIds.endsWith('.')) {
    withoutIds = withoutIds.slice(0, -1).trim();
  }
  const safe = sanitizePreviewText(withoutIds, fallback);
  if (safe.length <= maxChars) return safe;
  const slice = safe.slice(0, maxChars - 3);
  const lastSpace = slice.lastIndexOf(' ');
  const trimmed = (
    lastSpace > Math.floor(maxChars * 0.45) ? slice.slice(0, lastSpace) : slice
  ).replace(/[.,;:!?-]+$/, '');
  return `${trimmed}...`;
}

function safeFileSlug(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return cleaned || 'record';
}

function parseTheme(raw: string | null): ReceiptCardTheme {
  return raw?.trim().toLowerCase() === 'dark' ? 'dark' : 'light';
}

/**
 * Bounded iterative percent-decoder that fails closed on malformed escapes, residual encoded
 * path separators/dots, backslashes, or control characters.
 */
function normalizeCandidatePath(rawPath: string): { ok: true; pathname: string } | { ok: false } {
  const trimmed = rawPath.trim();
  if (!trimmed || trimmed.length > 300 || hasControlChar(trimmed)) {
    return { ok: false };
  }

  let current = trimmed;
  for (let i = 0; i < 4; i += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return { ok: false };
    }
    if (next === current) break;
    current = next;
  }

  if (/%2f|%5c|%2e|\\/i.test(current) || hasControlChar(current)) {
    return { ok: false };
  }

  if (current.startsWith('//')) {
    if (/^\/{2,}memorial(?:\/|$|\?|#)/i.test(current)) {
      return { ok: true, pathname: '/memorial' };
    }
    return { ok: false };
  }

  let parsed: URL;
  try {
    if (/^[a-z][a-z0-9+.-]*:/i.test(current)) {
      parsed = new URL(current);
      if (!ALLOWED_ORIGINS.has(parsed.origin)) return { ok: false };
    } else {
      if (!current.startsWith('/')) return { ok: false };
      parsed = new URL(current, 'https://blackstory.app');
    }
  } catch {
    return { ok: false };
  }

  // Collapse repeated slashes after URL dot-segment resolution so `//memorial` still matches.
  const collapsed = parsed.pathname.replace(/\/{2,}/g, '/');
  const trimmedSlash =
    collapsed.length > 1 && collapsed.endsWith('/') ? collapsed.slice(0, -1) : collapsed;
  return { ok: true, pathname: trimmedSlash || '/' };
}

function isMemorialPathname(pathname: string): boolean {
  const lower = pathname.toLowerCase();
  return lower === '/memorial' || lower.startsWith('/memorial/');
}

function targetFromPathname(pathname: string): ParsedReceiptCardRequest | null {
  if (isMemorialPathname(pathname)) {
    return { ok: false, status: 403, error: RECEIPT_CARD_MEMORIAL_ERROR };
  }

  const segments = pathname.split('/').filter(Boolean);
  if (segments.length === 1 && segments[0]?.toLowerCase() === 'handbook') {
    return {
      ok: true,
      target: { type: 'handbook', id: DEFAULT_HANDBOOK_RECEIPT_ID },
      theme: 'light',
    };
  }
  if (segments.length !== 2) return null;

  const [prefix, rawKey] = segments as [string, string];
  if (!SAFE_ID_RE.test(rawKey)) return null;

  switch (prefix.toLowerCase()) {
    case 'entity':
      if (isMemorialEntityId(rawKey)) {
        return { ok: false, status: 403, error: RECEIPT_CARD_MEMORIAL_ERROR };
      }
      return { ok: true, target: { type: 'entity', id: rawKey }, theme: 'light' };
    case 'place':
      return { ok: true, target: { type: 'place', slug: rawKey }, theme: 'light' };
    case 'invention':
      return { ok: true, target: { type: 'invention', slug: rawKey }, theme: 'light' };
    case 'law':
      return { ok: true, target: { type: 'law', slug: rawKey }, theme: 'light' };
    case 'books':
      return { ok: true, target: { type: 'book', slug: rawKey }, theme: 'light' };
    case 'handbook':
      return { ok: true, target: { type: 'handbook', id: rawKey }, theme: 'light' };
    default:
      return null;
  }
}

export function parseReceiptCardRequest(searchParams: URLSearchParams): ParsedReceiptCardRequest {
  const theme = parseTheme(searchParams.get('theme'));
  const rawType = searchParams.get('type')?.trim().toLowerCase();
  const rawPath = searchParams.get('path');

  if (rawType === 'memorial') {
    return { ok: false, status: 403, error: RECEIPT_CARD_MEMORIAL_ERROR };
  }

  if (rawPath !== null) {
    const normalized = normalizeCandidatePath(rawPath);
    if (!normalized.ok) {
      return { ok: false, status: 400, error: 'Invalid receipt card path.' };
    }
    const resolved = targetFromPathname(normalized.pathname);
    if (!resolved) {
      return { ok: false, status: 400, error: 'Unsupported receipt card path.' };
    }
    if (!resolved.ok) return resolved;
    return { ok: true, target: resolved.target, theme };
  }

  if (!rawType) {
    return { ok: false, status: 400, error: 'Missing receipt card type or path.' };
  }

  if (rawType === 'handbook') {
    const id = searchParams.get('id')?.trim() || DEFAULT_HANDBOOK_RECEIPT_ID;
    if (!SAFE_ID_RE.test(id)) {
      return { ok: false, status: 400, error: 'Invalid handbook receipt id.' };
    }
    return { ok: true, target: { type: 'handbook', id }, theme };
  }

  if (rawType === 'entity') {
    const id = searchParams.get('id')?.trim() ?? '';
    if (!SAFE_ID_RE.test(id)) {
      return { ok: false, status: 400, error: 'Invalid entity id.' };
    }
    if (isMemorialEntityId(id)) {
      return { ok: false, status: 403, error: RECEIPT_CARD_MEMORIAL_ERROR };
    }
    return { ok: true, target: { type: 'entity', id }, theme };
  }

  if (rawType === 'law' || rawType === 'book') {
    const slug = (searchParams.get('slug') ?? searchParams.get('id') ?? '').trim();
    if (!SAFE_ID_RE.test(slug)) {
      return { ok: false, status: 400, error: 'Invalid record slug.' };
    }
    return { ok: true, target: { type: rawType, slug }, theme };
  }

  return { ok: false, status: 400, error: 'Unsupported receipt card type.' };
}

export function findHandbookReceiptEntry(
  id: string,
):
  | { readonly kind: 'check'; readonly item: RecordCheckItem }
  | { readonly kind: 'fact'; readonly item: HandbookFact }
  | undefined {
  const check = RECORD_CHECKS.find((entry) => entry.id === id);
  if (check) return { kind: 'check', item: check };
  const fact = BASELINE_FACTS.find((entry) => entry.id === id);
  if (fact) return { kind: 'fact', item: fact };
  return undefined;
}

export function buildEntityReceiptCard(input: {
  readonly id: string;
  readonly displayName: string;
  readonly kind: string;
  readonly summary?: string;
  readonly place?: string;
  readonly era?: string;
  readonly sourceCount: number;
  readonly canonicalPath: string;
  readonly quiet: boolean;
  /** Redact summary prose when the record itself carries explicit sensitivity or harm text. */
  readonly redactSummary?: boolean;
  readonly theme: ReceiptCardTheme;
}): ReceiptCardData {
  const safe = stripProtectedFields({
    displayName: input.displayName,
    summary: input.summary,
    kind: input.kind,
    place: input.place,
    era: input.era,
  });
  const title = cleanText(safe.displayName, 'BlackStory archive record', 96);
  const explicitHarm = isExtraQuietHarmText(`${input.displayName} ${input.summary ?? ''}`);
  const quiet = input.quiet || explicitHarm;
  const redactSummary = Boolean(input.redactSummary) || explicitHarm;
  const excerpt = redactSummary
    ? 'Quiet archival citation card. Open the full record for documented context, primary sources, and provenance.'
    : cleanText(
        safe.summary,
        'Published archive record with documented provenance and cited sources.',
        340,
      );
  const kindLabel = cleanText(safe.kind, 'Record', 24).toUpperCase();
  const kickerParts = [
    kindLabel,
    safe.place ? cleanText(safe.place, '', 32).toUpperCase() : '',
    safe.era ? cleanText(safe.era, '', 20).toUpperCase() : '',
  ].filter(Boolean);
  const sources =
    input.sourceCount === 1
      ? '1 cited source'
      : input.sourceCount > 1
        ? `${input.sourceCount} cited sources`
        : 'Source citation on record';

  return {
    theme: input.theme,
    quiet,
    kicker: cleanText(kickerParts.join(' · '), 'ARCHIVE RECORD', 62),
    title,
    excerpt,
    sourceLine: `${sources} · Published BlackStory record`,
    canonicalLabel: `blackstory.app${input.canonicalPath}`,
    filename: `blackstory-receipt-${safeFileSlug(input.id)}.png`,
  };
}

export function buildLawReceiptCard(input: {
  readonly slug: string;
  readonly title: string;
  readonly jurisdiction: string;
  readonly effectiveYear?: number;
  readonly summary: string;
  readonly citation: string;
  readonly sourceCount: number;
  readonly theme: ReceiptCardTheme;
}): ReceiptCardData {
  const safe = stripProtectedFields({
    title: input.title,
    summary: input.summary,
    citation: input.citation,
  });
  const kickerParts = [
    'LAW & RULINGS',
    cleanText(input.jurisdiction, 'UNITED STATES', 36).toUpperCase(),
    input.effectiveYear ? String(input.effectiveYear) : '',
  ].filter(Boolean);
  const sources =
    input.sourceCount === 1
      ? '1 primary source'
      : `${Math.max(1, input.sourceCount)} primary sources`;
  const sourceDetail = cleanText(safe.citation, '', 96);

  const quiet = isExtraQuietHarmText(`${input.title} ${input.summary}`);
  return {
    theme: input.theme,
    quiet,
    kicker: cleanText(kickerParts.join(' · '), 'LAW & RULINGS', 62),
    title: cleanText(safe.title, 'Legal record', 140),
    excerpt: quiet
      ? 'Quiet archival citation card. Open the full legal record for primary text and sources.'
      : cleanText(safe.summary, 'Primary legal record with archived official text.', 320),
    sourceLine: sourceDetail ? `${sources} · ${sourceDetail}` : sources,
    canonicalLabel: `blackstory.app/law/${input.slug}`,
    filename: `blackstory-receipt-law-${safeFileSlug(input.slug)}.png`,
  };
}

export function buildBookReceiptCard(input: {
  readonly slug: string;
  readonly title: string;
  readonly authors: string;
  readonly description: string;
  readonly stateCount: number;
  readonly citationCount: number;
  readonly theme: ReceiptCardTheme;
}): ReceiptCardData {
  const safe = stripProtectedFields({
    title: input.title,
    authors: input.authors,
    description: input.description,
  });
  const where =
    input.stateCount === 1
      ? 'CHALLENGED IN 1 STATE'
      : input.stateCount > 1
        ? `CHALLENGED IN ${input.stateCount} STATES`
        : 'BOOK RECORD';
  const sources =
    input.citationCount === 1 ? '1 cited report' : `${input.citationCount} cited reports`;

  const quiet = isExtraQuietHarmText(`${input.title} ${input.description}`);
  return {
    theme: input.theme,
    quiet,
    kicker: cleanText(`BANNED BOOKS · ${where}`, 'BANNED BOOKS', 62),
    title: cleanText(safe.title, 'Book record', 140),
    excerpt: quiet
      ? 'Quiet archival citation card. Open the full record for documented challenge reports and citations.'
      : cleanText(
          safe.description,
          'Documented challenge record. BlackStory records challenges without ruling on a book.',
          320,
        ),
    sourceLine: `${cleanText(safe.authors, 'Author on file', 48)} · ${sources}`,
    canonicalLabel: `blackstory.app/books/${input.slug}`,
    filename: `blackstory-receipt-book-${safeFileSlug(input.slug)}.png`,
  };
}

export function buildHandbookCheckReceiptCard(
  item: RecordCheckItem,
  theme: ReceiptCardTheme,
): ReceiptCardData {
  const lane = VERDICT_LANE_META[item.verdictLane];
  return {
    theme,
    quiet: false,
    kicker: `HANDBOOK · ${item.topic.toUpperCase()}`,
    title: cleanText(item.assumption, 'Handbook claim check', 160),
    verdictLabel: lane.label,
    excerpt: cleanText(item.verdict, '', 360),
    limitLine: `Limit: ${cleanText(item.whatItDoesNotProve, '', 385)}`,
    sourceLine: cleanText(item.source, 'Primary source on record', 140),
    canonicalLabel: `blackstory.app/handbook#${item.id}`,
    filename: `blackstory-receipt-${safeFileSlug(item.id)}.png`,
  };
}

export function buildHandbookFactReceiptCard(
  fact: HandbookFact,
  theme: ReceiptCardTheme,
): ReceiptCardData {
  return {
    theme,
    quiet: false,
    kicker: cleanText(fact.kicker, 'HANDBOOK FACT', 62),
    title: cleanText(fact.headline, 'Handbook fact', 220),
    excerpt: cleanText(fact.body, '', 360),
    sourceLine: cleanText(fact.source, 'Primary source on record', 140),
    canonicalLabel: `blackstory.app/handbook#${fact.id}`,
    filename: `blackstory-receipt-${safeFileSlug(fact.id)}.png`,
  };
}
