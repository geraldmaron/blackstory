/**
 * Evidence capture core: turn a cited URL into a persisted evidence.source_capture
 * (+ retrieval_event), through the SSRF-safe fetch path. Anti-rot, anti-spoof: a
 * capture proves what a source said, and its sha256, when we cited it.
 *
 * Everything with a side effect — the fetch, the blob store, the DB writes — is an
 * injected dependency, so the orchestration is unit-testable with fakes and the CLI
 * wires the real safe-fetch + Postgres + (optional) Supabase Storage/Wayback implementations.
 *
 * Storage note: executeSafeFetch never exposes raw bytes (it hashes then sandbox-parses
 * them), so a capture snapshot is the sanitized extracted text plus the sha256 of the
 * raw bytes. When no blob store is configured we persist metadata only. A rights-authorized storage writer can retain extracted text.
 */
import { createHash } from 'node:crypto';
import type { SafeFetchResult } from '@repo/security/url-safety';
import { normalizeCitationUrl } from '@repo/domain';
import type { WaybackAnchor } from './wayback-anchor.js';
import type { WaybackLookup } from './wayback-lookup.js';

/**
 * The cited-URL surfaces the backfill walks. `landscape` is opt-in only: URLs cited by named,
 * unpublished landscape rows, so their claims can be reviewed against a capture before publish.
 */
export type CaptureSurface = 'entity' | 'packet' | 'article' | 'landscape';

/**
 * retrieval_events.source_id is a foreign key into evidence.evidence_sources — a
 * registry keyed per citing *hostname*, not per citing record. Derive a stable id from
 * the URL's host so every capture from the same domain converges on one registry row,
 * instead of the citing entity/packet/article id (which evidence_sources never contains).
 */
export function sourceIdForUrl(
  url: string,
): { readonly id: string; readonly hostname: string } | null {
  let hostname: string;
  try {
    hostname = new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
  const id = `src_web_${createHash('sha256').update(hostname).digest('hex').slice(0, 32)}`;
  return { id, hostname };
}

export type CitedUrl = {
  readonly url: string;
  readonly surface: CaptureSurface;
  /** Stable id of the citing record (entity_id, packet observationId, article ref index). */
  readonly refId: string;
};

/**
 * Normalize a URL for dedup: lowercase scheme+host, drop the fragment. Preserve the exact path, including its trailing slash. Query is significant (it selects a table/download) so it is kept.
 * Returns null for anything that is not an http(s) URL.
 */
export const normalizeCaptureUrl = normalizeCitationUrl;

export type SurfaceTally = { readonly cited: number; readonly unique: number };

export type CaptureInventory = {
  /** Deduped by normalized URL; the first-seen surface/refId wins. */
  readonly urls: readonly CitedUrl[];
  readonly bySurface: Readonly<Record<CaptureSurface, SurfaceTally>>;
};

const EMPTY_SURFACES: Record<CaptureSurface, { cited: number; unique: number }> = {
  entity: { cited: 0, unique: 0 },
  packet: { cited: 0, unique: 0 },
  article: { cited: 0, unique: 0 },
  landscape: { cited: 0, unique: 0 },
};

/** Collapse raw cited URLs from every surface into a deduped inventory with per-surface tallies. */
export function buildCaptureInventory(refs: readonly CitedUrl[]): CaptureInventory {
  const tally: Record<CaptureSurface, { cited: number; unique: number }> = {
    entity: { ...EMPTY_SURFACES.entity },
    packet: { ...EMPTY_SURFACES.packet },
    article: { ...EMPTY_SURFACES.article },
    landscape: { ...EMPTY_SURFACES.landscape },
  };
  const seen = new Set<string>();
  const bySurface = {
    entity: new Set<string>(),
    packet: new Set<string>(),
    article: new Set<string>(),
    landscape: new Set<string>(),
  };
  const urls: CitedUrl[] = [];
  for (const ref of refs) {
    const normalized = normalizeCaptureUrl(ref.url);
    if (normalized === null) continue;
    tally[ref.surface].cited += 1;
    if (!bySurface[ref.surface].has(normalized)) {
      tally[ref.surface].unique += 1;
      bySurface[ref.surface].add(normalized);
    }
    if (seen.has(normalized)) continue;
    seen.add(normalized);
    urls.push({ url: normalized, surface: ref.surface, refId: ref.refId });
  }
  return { urls, bySurface: tally };
}

// ---- persistence row shapes (mirror evidence column shapes exactly) ----

export type SourceCaptureRow = {
  readonly id: string;
  readonly sourceItemId: string | null;
  readonly contentHashAlgorithm: 'sha256';
  readonly contentHashDigest: string;
  readonly parserVersion: string;
  readonly snapshotMode: 'selective';
  readonly dedupOfCaptureId: string | null;
  readonly storageObject: Record<string, unknown>;
  readonly capturedAt: string;
  /** Transient parsed text; persisted only when its retention decision permits indexing. */
  readonly extractedText?: string;
};

export type RetrievalEventRow = {
  readonly id: string;
  readonly sourceId: string;
  readonly adapterId: string;
  readonly status: 'success' | 'failure' | 'skipped_duplicate';
  readonly httpStatus: number | null;
  readonly detail: Record<string, unknown>;
  readonly occurredAt: string;
};

export type CaptureStorageObject = Record<string, unknown>;

/** Injected blob sink. Returns the jsonb value stored in source_captures.storage_object. */
export type CaptureStorage = {
  readonly kind: string;
  store(input: {
    readonly url: string;
    readonly sha256: string;
    readonly contentType: string;
    readonly byteLength: number;
    readonly text: string;
  }): Promise<CaptureStorageObject>;
};

/** Default sink retains only retrieval metadata, never source text. */
export function createMetadataOnlyStorage(): CaptureStorage {
  return {
    kind: 'metadata-only',
    async store({ url, sha256, contentType, byteLength }) {
      return {
        stored: 'metadata-only',
        sourceUrl: url,
        sha256,
        contentType,
        byteLength,
      };
    },
  };
}

export type CaptureDeps = {
  readonly fetchUrl: (url: string) => Promise<SafeFetchResult>;
  readonly storage: CaptureStorage;
  readonly parserVersion: string;
  /** Deterministic id + clock for reproducible tests. */
  readonly newId: (prefix: string, seed: string) => string;
  readonly now: () => string;
  /** Optional SPN2 secondary anchor; absent means --wayback skipped (no keys or not requested). */
  readonly waybackAnchor?: WaybackAnchor;
  /**
   * Optional read-existing-captures lookup. Unlike the anchor this needs no credentials, so
   * production wires it unconditionally; absent means the lane simply has no fallback.
   */
  readonly waybackLookup?: WaybackLookup;
};

export type CaptureOutcome = {
  readonly url: string;
  readonly surface: CaptureSurface;
  readonly refId: string;
  readonly status: 'success' | 'failure';
  readonly capture: SourceCaptureRow | null;
  readonly retrievalEvent: RetrievalEventRow;
};

/**
 * Capture one cited URL: safe-fetch it, and on success build a capture row (sha256 of
 * raw bytes, snapshot stored via the injected sink) plus a success retrieval event; on
 * failure, build only a failure retrieval event carrying the reason. No I/O beyond the
 * injected fetch + storage — the caller owns DB writes and dedup.
 */
export async function captureCitedUrl(ref: CitedUrl, deps: CaptureDeps): Promise<CaptureOutcome> {
  const occurredAt = deps.now();
  const result = await deps.fetchUrl(ref.url);

  if (!result.ok) {
    return {
      url: ref.url,
      surface: ref.surface,
      refId: ref.refId,
      status: 'failure',
      capture: null,
      retrievalEvent: {
        id: deps.newId('rev', `${ref.url}|fail|${occurredAt}`),
        sourceId: sourceIdForUrl(ref.url)?.id ?? ref.refId,
        adapterId: 'capture-backfill',
        status: 'failure',
        httpStatus: null,
        detail: { url: ref.url, surface: ref.surface, reason: result.reason },
        occurredAt,
      },
    };
  }

  const { capture, retrievalEvent } = await buildCaptureFromFetch(
    ref,
    result,
    deps,
    'capture-backfill',
  );
  return {
    url: ref.url,
    surface: ref.surface,
    refId: ref.refId,
    status: 'success',
    capture,
    retrievalEvent,
  };
}

/**
 * Build the capture + success retrieval-event rows from an already-successful safe-fetch
 * result — no fetch of its own. Shared by the backfill lane (which fetched via captureCitedUrl)
 * and research-intake (which already holds the fetch result), so both persist identical rows.
 */
export async function buildCaptureFromFetch(
  ref: CitedUrl,
  result: Extract<SafeFetchResult, { ok: true }>,
  deps: Pick<CaptureDeps, 'storage' | 'parserVersion' | 'newId' | 'now'>,
  adapterId: string,
): Promise<{ capture: SourceCaptureRow; retrievalEvent: RetrievalEventRow }> {
  const occurredAt = deps.now();
  const storageObject = await deps.storage.store({
    url: ref.url,
    sha256: result.contentHash,
    contentType: result.contentType,
    byteLength: result.byteLength,
    text: result.parser.extractedText,
  });
  return {
    capture: {
      id: deps.newId('cap', result.contentHash),
      sourceItemId: null,
      contentHashAlgorithm: 'sha256',
      contentHashDigest: result.contentHash,
      parserVersion: deps.parserVersion,
      snapshotMode: 'selective',
      dedupOfCaptureId: null,
      storageObject: {
        ...storageObject,
        extractedTextHash: createHash('sha256')
          .update(result.parser.extractedText, 'utf8')
          .digest('hex'),
      },
      extractedText: result.parser.extractedText,
      capturedAt: occurredAt,
    },
    retrievalEvent: {
      id: deps.newId('rev', `${ref.url}|ok|${occurredAt}`),
      sourceId: sourceIdForUrl(ref.url)?.id ?? ref.refId,
      adapterId,
      status: 'success',
      httpStatus: result.status ?? 200,
      detail: {
        url: ref.url,
        surface: ref.surface,
        finalUrl: result.finalUrl,
        byteLength: result.byteLength,
        storage: deps.storage.kind,
      },
      occurredAt,
    },
  };
}
