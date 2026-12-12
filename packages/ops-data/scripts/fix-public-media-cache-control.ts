/**
 * Audits and repairs `cache_control: "no-cache"` metadata on public entity images in Supabase
 * Storage (`public-media/public/entities/*`), and reports oversized (>1 MB) source scans that
 * should be downscaled before serving public traffic.
 *
 * Uses the Supabase Storage REST API (`SUPABASE_URL` + `SUPABASE_SECRET_KEY` /
 * `SUPABASE_SERVICE_ROLE_KEY`) so it does not require direct SQL privileges on `storage.objects`.
 *
 * Usage (repo root):
 *   # Dry-run (lists affected objects and size breakdown)
 *   SUPABASE_URL=https://... SUPABASE_SECRET_KEY=... \
 *     node --conditions development --import tsx \
 *     packages/ops-data/scripts/fix-public-media-cache-control.ts
 *
 *   # Apply cache-control header update via Supabase Storage REST API
 *   DRY_RUN=0 APPLY_MEDIA_CACHE_FIX=1 SUPABASE_URL=https://... SUPABASE_SECRET_KEY=... \
 *     node --conditions development --import tsx \
 *     packages/ops-data/scripts/fix-public-media-cache-control.ts
 */
import {
  PUBLIC_MEDIA_CACHE_CONTROL,
  PUBLIC_MEDIA_MAX_BYTES,
  SUPABASE_PUBLIC_MEDIA_BUCKET,
} from '../src/records/entity-media.ts';

type StorageObjectRow = {
  readonly name: string;
  readonly size_bytes: number;
  readonly mimetype: string | null;
  readonly cache_control: string | null;
};

type StorageListEntry = {
  readonly name: string;
  readonly id?: string | null;
  readonly metadata?: {
    readonly size?: number;
    readonly mimetype?: string;
    readonly cacheControl?: string;
  } | null;
};

function requireEnv(...names: readonly string[]): string {
  for (const name of names) {
    const value = process.env[name]?.trim();
    if (value) return value;
  }
  throw new Error(`Missing required env: ${names.join(' or ')}`);
}

async function listPrefixEntries(params: {
  readonly supabaseUrl: string;
  readonly secretKey: string;
  readonly bucket: string;
  readonly prefix: string;
}): Promise<readonly StorageListEntry[]> {
  const base = params.supabaseUrl.replace(/\/+$/, '');
  const all: StorageListEntry[] = [];
  const limit = 1000;
  let offset = 0;
  while (true) {
    const res = await fetch(`${base}/storage/v1/object/list/${params.bucket}`, {
      method: 'POST',
      headers: {
        apikey: params.secretKey,
        authorization: `Bearer ${params.secretKey}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        prefix: params.prefix,
        limit,
        offset,
        sortBy: { column: 'name', order: 'asc' },
      }),
    });
    if (!res.ok) {
      throw new Error(`storage list failed for ${params.prefix}: HTTP ${res.status}`);
    }
    const batch = (await res.json()) as StorageListEntry[];
    all.push(...batch);
    if (batch.length < limit) break;
    offset += limit;
  }
  return all;
}

async function listEntityMediaObjects(params: {
  readonly supabaseUrl: string;
  readonly secretKey: string;
  readonly bucket: string;
}): Promise<readonly StorageObjectRow[]> {
  const topEntries = await listPrefixEntries({ ...params, prefix: 'public/entities' });
  const objects: StorageObjectRow[] = [];
  for (const entry of topEntries) {
    if (!entry.id) {
      // Subfolder `public/entities/<entityId>`
      const children = await listPrefixEntries({
        ...params,
        prefix: `public/entities/${entry.name}`,
      });
      for (const child of children) {
        if (!child.id) continue;
        objects.push({
          name: `public/entities/${entry.name}/${child.name}`,
          size_bytes: Number(child.metadata?.size ?? 0),
          mimetype: child.metadata?.mimetype ?? null,
          cache_control: child.metadata?.cacheControl ?? null,
        });
      }
    } else {
      objects.push({
        name: `public/entities/${entry.name}`,
        size_bytes: Number(entry.metadata?.size ?? 0),
        mimetype: entry.metadata?.mimetype ?? null,
        cache_control: entry.metadata?.cacheControl ?? null,
      });
    }
  }
  return objects.sort((a, b) => b.size_bytes - a.size_bytes);
}

async function reuploadWithCacheControl(params: {
  readonly supabaseUrl: string;
  readonly secretKey: string;
  readonly bucket: string;
  readonly objectName: string;
  readonly contentType: string;
  readonly cacheControl: string;
}): Promise<void> {
  const base = params.supabaseUrl.replace(/\/+$/, '');
  const encodedPath = params.objectName
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  const downloadUrl = `${base}/storage/v1/object/${params.bucket}/${encodedPath}`;
  const headers = {
    apikey: params.secretKey,
    authorization: `Bearer ${params.secretKey}`,
  };

  const getRes = await fetch(downloadUrl, { headers });
  if (!getRes.ok) {
    throw new Error(`download failed for ${params.objectName}: HTTP ${getRes.status}`);
  }
  const bytes = await getRes.arrayBuffer();

  const putRes = await fetch(downloadUrl, {
    method: 'PUT',
    headers: {
      ...headers,
      'content-type': params.contentType,
      'cache-control': params.cacheControl,
      'x-upsert': 'true',
    },
    body: bytes,
  });
  if (!putRes.ok) {
    throw new Error(`upload failed for ${params.objectName}: HTTP ${putRes.status}`);
  }
}

async function main(): Promise<void> {
  const apply = process.env.APPLY_MEDIA_CACHE_FIX === '1' && process.env.DRY_RUN !== '1';
  const supabaseUrl = requireEnv('SUPABASE_URL');
  const secretKey = requireEnv('SUPABASE_SECRET_KEY', 'SUPABASE_SERVICE_ROLE_KEY');

  const rows = await listEntityMediaObjects({
    supabaseUrl,
    secretKey,
    bucket: SUPABASE_PUBLIC_MEDIA_BUCKET,
  });

  const noCacheObjects = rows.filter(
    (row) => !row.cache_control || /no-cache|no-store/i.test(row.cache_control),
  );
  const oversized = rows.filter((row) => row.size_bytes > PUBLIC_MEDIA_MAX_BYTES);
  const totalBytes = rows.reduce((sum, row) => sum + row.size_bytes, 0);

  console.log(
    JSON.stringify(
      {
        bucket: SUPABASE_PUBLIC_MEDIA_BUCKET,
        totalObjects: rows.length,
        totalMB: Number((totalBytes / 1e6).toFixed(1)),
        noCacheCount: noCacheObjects.length,
        oversizedOver1MBCount: oversized.length,
        targetCacheControl: PUBLIC_MEDIA_CACHE_CONTROL,
        dryRun: !apply,
        largest5: oversized.slice(0, 5).map((row) => ({
          name: row.name,
          mb: Number((row.size_bytes / 1e6).toFixed(2)),
          cacheControl: row.cache_control,
        })),
      },
      null,
      2,
    ),
  );

  if (!apply) return;

  let updated = 0;
  for (const row of noCacheObjects) {
    await reuploadWithCacheControl({
      supabaseUrl,
      secretKey,
      bucket: SUPABASE_PUBLIC_MEDIA_BUCKET,
      objectName: row.name,
      contentType: row.mimetype || 'image/jpeg',
      cacheControl: PUBLIC_MEDIA_CACHE_CONTROL,
    });
    updated += 1;
    if (updated % 25 === 0 || updated === noCacheObjects.length) {
      console.log(`updated ${updated}/${noCacheObjects.length} objects`);
    }
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
