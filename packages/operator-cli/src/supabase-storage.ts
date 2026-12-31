/** Private, content-addressed extracted-text storage. Raw-source and text hashes stay distinct. */
import { createHash } from 'node:crypto';
import { redactSecretText } from '@repo/security';
import type { CaptureStorage } from './source-capture.js';

export type SupabaseStorageConfig = {
  /** Project base URL, e.g. https://<ref>.supabase.co (no trailing slash needed). */
  readonly url: string;
  /** Service-role / secret key. Never logged; only sent as the Authorization header. */
  readonly secretKey: string;
  /** Private bucket name holding capture snapshots. */
  readonly bucket: string;
  /** Authorization revision isolates renewed retention from pending deletions. */
  readonly retentionRevision?: string;
  /** Injected transport for tests; defaults to global fetch. */
  readonly transport?: typeof fetch;
};

/** Read the sink config from env; null when not configured (caller falls back to metadata-only). */
export function supabaseStorageConfigFromEnv(
  env: Record<string, string | undefined>,
): Omit<SupabaseStorageConfig, 'transport'> | null {
  const url = env.SUPABASE_URL?.trim();
  const secretKey = (env.SUPABASE_SECRET_KEY ?? env.SUPABASE_SERVICE_ROLE_KEY)?.trim();
  if (!url || !secretKey) return null;
  return { url, secretKey, bucket: env.SUPABASE_CAPTURE_BUCKET?.trim() || 'raw-sources' };
}

/** True when Storage rejected the write because that content-addressed key is already there. */
async function isAlreadyExistsResponse(response: Response): Promise<boolean> {
  if (response.status === 409) return true;
  const detail = await response
    .clone()
    .text()
    .catch(() => '');
  if (!detail) return false;
  try {
    const body = JSON.parse(detail) as { code?: unknown; statusCode?: unknown };
    return body.code === 'KeyAlreadyExists' || String(body.statusCode) === '409';
  } catch {
    return /KeyAlreadyExists|already exists/i.test(detail);
  }
}

function assertValidStorageConfig(config: SupabaseStorageConfig): string {
  if (!config.bucket || !/^[a-z0-9._-]+$/iu.test(config.bucket) || config.bucket.includes('..')) {
    throw new Error(`Invalid Supabase storage bucket name: ${config.bucket}`);
  }
  let parsed: URL;
  try {
    parsed = new URL(config.url);
  } catch {
    throw new Error('Invalid Supabase storage URL');
  }
  const isLoopback =
    parsed.hostname === '127.0.0.1' ||
    parsed.hostname === 'localhost' ||
    parsed.hostname === '[::1]';
  if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && isLoopback)) {
    throw new Error('Supabase storage URL must use https: (http: allowed only on loopback)');
  }
  return config.url.replace(/\/+$/, '');
}

export function createSupabaseStorage(config: SupabaseStorageConfig): CaptureStorage {
  if (config.retentionRevision && !/^[a-f0-9]{64}$/.test(config.retentionRevision))
    throw new Error('Invalid retention revision');
  const base = assertValidStorageConfig(config);
  const encodedBucket = encodeURIComponent(config.bucket);
  const transport = config.transport ?? fetch;
  return {
    kind: 'supabase-storage',
    async store({ url, sha256, contentType, byteLength, text }) {
      const snapshotSha256 = createHash('sha256').update(text, 'utf8').digest('hex');
      const path = `captures/${config.retentionRevision ? `${config.retentionRevision}/` : ''}${snapshotSha256}.txt`;
      const send = () =>
        transport(`${base}/storage/v1/object/${encodedBucket}/${path}`, {
          method: 'POST',
          headers: {
            authorization: `Bearer ${config.secretKey}`,
            apikey: config.secretKey,
            'content-type': 'text/plain; charset=utf-8',
            'x-upsert': 'false',
          },
          body: text,
          redirect: 'error',
          signal: AbortSignal.timeout(30_000),
        });
      // A large first upload can finish while its response is dropped ("other side closed").
      // The path is the content hash, so a retry is safe: a stored object answers as a duplicate.
      let response: Response;
      try {
        response = await send();
      } catch {
        response = await send();
      }
      // Duplicate is success: same hash, same object. Storage may send HTTP 409,
      // or HTTP 400 with a JSON body `{ statusCode: "409", code: "KeyAlreadyExists" }`.
      const alreadyExists = response.status === 409 || (await isAlreadyExistsResponse(response));
      if (!response.ok && !alreadyExists) {
        const detail = await response.text().catch(() => '');
        const safeDetail = redactSecretText(detail).slice(0, 200);
        throw new Error(
          `supabase storage upload failed (${response.status}) for ${path}: ${safeDetail}`,
        );
      }
      return {
        stored: 'supabase-storage',
        bucket: config.bucket,
        path,
        sourceUrl: url,
        sha256,
        contentType,
        byteLength,
        snapshotBytes: Buffer.byteLength(text, 'utf8'),
        snapshotSha256,
        representation: 'extracted-text',
        deduplicated: alreadyExists,
      };
    },
  };
}
