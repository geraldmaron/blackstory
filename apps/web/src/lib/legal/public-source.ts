/**
 * Legal read routing for the public `/law` surface. Reads the frozen projection in
 * published.release_legal_snapshots for the active release; otherwise falls back to
 * the curated seed, mirroring apps/web/src/lib/banned-books/public-source.ts.
 *
 * The projection payload is the same document shape the seed exposes, so callers
 * get one type either way.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cache } from 'react';
import { getLegalCatalogEntry, listLegalSnapshots } from '../../data/legal-seed';
import type { SEED_LEGAL_SNAPSHOTS } from '../../data/legal-seed';
import { listPublicLegalSnapshots as fetchReleaseLegalSnapshots } from '../public-data/public-readers';
import { createReleaseScopedCache } from '../public-data/release-scoped-cache';
import { getPublicActiveReleaseMeta } from '../public-data/source';

export type LegalSnapshotDocument = (typeof SEED_LEGAL_SNAPSHOTS)[number];

export type LegalCatalogSource = {
  readonly snapshots: readonly LegalSnapshotDocument[];
  /** Explainer for a snapshot id, or undefined when the document carries none. */
  readonly explainerFor: (
    snapshotId: string,
  ) => NonNullable<ReturnType<typeof getLegalCatalogEntry>>['explainer'] | undefined;
};

/** Seed-backed source. Also the fixture for tests that must not touch postgres. */
export function seedLegalCatalog(): LegalCatalogSource {
  return {
    snapshots: listLegalSnapshots(),
    explainerFor: (snapshotId) => getLegalCatalogEntry(snapshotId)?.explainer,
  };
}

function isSnapshotDocument(value: unknown): value is LegalSnapshotDocument {
  if (value === null || typeof value !== 'object') return false;
  const row = value as Record<string, unknown>;
  return (
    typeof row.id === 'string' &&
    typeof row.slug === 'string' &&
    typeof row.title === 'string' &&
    row.citation !== null &&
    typeof row.citation === 'object'
  );
}

type ExplainerOf = ReturnType<LegalCatalogSource['explainerFor']>;

const releaseLegalSnapshotsCache = createReleaseScopedCache<readonly unknown[]>({
  kind: 'release-legal-snapshots-v1',
});

/**
 * Shares the active release's frozen legal snapshots across requests for the release-scoped
 * cache window.
 */
const listReleaseLegalSnapshotsCached = cache(async (): Promise<readonly unknown[]> => {
  const release = await getPublicActiveReleaseMeta();
  if (!release) return fetchReleaseLegalSnapshots();
  return (await releaseLegalSnapshotsCache.get(release, fetchReleaseLegalSnapshots)) ?? [];
});

/** Staged entries are read before release: dev-only `.local/legal-preview.json`, read on every call. */
function readStagedSnapshots(): readonly unknown[] {
  if (process.env.NODE_ENV !== 'development') return [];
  try {
    const staged: unknown = JSON.parse(
      readFileSync(join(process.cwd(), '.local', 'legal-preview.json'), 'utf8'),
    );
    return Array.isArray(staged) ? staged : [];
  } catch {
    return []; // missing or malformed: ignored
  }
}

/** Valid staged documents replace release snapshots with the same id, or join them. */
export function mergeStagedSnapshots(
  release: readonly unknown[],
  staged: readonly unknown[],
): readonly LegalSnapshotDocument[] {
  const stagedDocs = staged.filter(isSnapshotDocument);
  const stagedIds = new Set(stagedDocs.map((doc) => doc.id));
  return [
    ...release.filter(isSnapshotDocument).filter((doc) => !stagedIds.has(doc.id)),
    ...stagedDocs,
  ];
}

function sourceFor(snapshots: readonly LegalSnapshotDocument[]): LegalCatalogSource {
  const explainers = new Map<string, ExplainerOf>();
  for (const snapshot of snapshots) {
    const explainer =
      (snapshot as { explainer?: ExplainerOf }).explainer ??
      getLegalCatalogEntry(snapshot.id)?.explainer;
    if (explainer) explainers.set(snapshot.id, explainer);
  }
  return { snapshots, explainerFor: (snapshotId) => explainers.get(snapshotId) };
}

/**
 * Overlays curated seed snapshots not yet present in the active release's `release_legal_snapshots`
 * rows while preserving every released snapshot payload verbatim.
 */
export function overlayMissingSeedSnapshots(
  released: readonly LegalSnapshotDocument[],
  seed: readonly LegalSnapshotDocument[] = listLegalSnapshots(),
): readonly LegalSnapshotDocument[] {
  const releasedIds = new Set(released.map((doc) => doc.id));
  const releasedSlugs = new Set(released.map((doc) => doc.slug));
  const missing = seed.filter((doc) => !releasedIds.has(doc.id) && !releasedSlugs.has(doc.slug));
  return missing.length > 0 ? [...released, ...missing] : released;
}

export async function loadLegalCatalog(): Promise<LegalCatalogSource> {
  try {
    const payloads = await listReleaseLegalSnapshotsCached();
    const snapshots = mergeStagedSnapshots(payloads, readStagedSnapshots());
    if (snapshots.length > 0) return sourceFor(overlayMissingSeedSnapshots(snapshots));
  } catch {
    // Fall back to the curated seed when postgres is unavailable or the payload is invalid.
  }
  return seedLegalCatalog();
}
