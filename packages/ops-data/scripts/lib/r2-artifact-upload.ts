/**
 * Zero-dependency S3-compatible AWS SigV4 uploader for Cloudflare R2 (`$0` egress).
 *
 * When `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, and
 * `R2_PUBLIC_BASE_URL` are set in the publisher environment, `publish-release-catalog-artifacts.ts`
 * uploads `entities.json` and `search-index.json` to R2 instead of Supabase Storage so Vercel
 * cold-start artifact fetches cost `$0` in egress.
 */
import { createHash, createHmac } from 'node:crypto';
import { ArtifactUploadError, describeFetchFailure } from './release-catalog-publish-upload.ts';

export type R2UploadConfig = {
  readonly accountId: string;
  readonly accessKeyId: string;
  readonly secretAccessKey: string;
  readonly bucket: string;
  readonly publicBaseUrl: string;
  readonly cacheControl: string;
  readonly contentType?: string;
  readonly endpointOverride?: string;
  readonly fetchImpl?: typeof fetch;
  /** Injectable clock for deterministic SigV4 tests. */
  readonly now?: () => Date;
};

const REQUIRED_R2_ENV_KEYS = [
  'R2_ACCOUNT_ID',
  'R2_ACCESS_KEY_ID',
  'R2_SECRET_ACCESS_KEY',
  'R2_BUCKET',
  'R2_PUBLIC_BASE_URL',
] as const;

function trimTrailingSlashes(value: string): string {
  let end = value.length;
  while (end > 0 && value.charCodeAt(end - 1) === 47) {
    end -= 1;
  }
  return end === value.length ? value : value.slice(0, end);
}

/**
 * Resolves R2 upload config from environment variables.
 * Returns `undefined` when no R2 variables are configured (publisher stays on Supabase Storage).
 * Throws when R2 is partially configured so a misconfigured publish never silently falls back.
 */
export function resolveR2UploadConfig(
  environment: Readonly<Record<string, string | undefined>>,
  cacheControl: string,
): R2UploadConfig | undefined {
  const present = REQUIRED_R2_ENV_KEYS.filter((key) => Boolean(environment[key]?.trim()));
  if (present.length === 0) return undefined;

  const missing = REQUIRED_R2_ENV_KEYS.filter((key) => !environment[key]?.trim());
  if (missing.length > 0) {
    throw new Error(
      `Incomplete Cloudflare R2 configuration: missing ${missing.join(', ')} (set all of ${REQUIRED_R2_ENV_KEYS.join(', ')} or unset all to use Supabase Storage)`,
    );
  }

  return {
    accountId: environment.R2_ACCOUNT_ID!.trim(),
    accessKeyId: environment.R2_ACCESS_KEY_ID!.trim(),
    secretAccessKey: environment.R2_SECRET_ACCESS_KEY!.trim(),
    bucket: environment.R2_BUCKET!.trim(),
    publicBaseUrl: trimTrailingSlashes(environment.R2_PUBLIC_BASE_URL!.trim()),
    cacheControl,
    ...(environment.R2_ENDPOINT?.trim()
      ? { endpointOverride: trimTrailingSlashes(environment.R2_ENDPOINT.trim()) }
      : {}),
  };
}

function sha256Hex(value: string | Uint8Array): string {
  return createHash('sha256').update(value).digest('hex');
}

function hmacSha256(key: string | Buffer, data: string): Buffer {
  return createHmac('sha256', key).update(data, 'utf8').digest();
}

/** RFC 3986 percent-encoding required for AWS SigV4 canonical URI segments. */
function encodeRfc3986Segment(segment: string): string {
  return encodeURIComponent(segment).replace(
    /[!'()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

function canonicalObjectUri(bucket: string, objectPath: string): string {
  const cleanPath = objectPath.replace(/^\/+/, '');
  const segments = [bucket, ...cleanPath.split('/').filter((segment) => segment.length > 0)];
  return `/${segments.map(encodeRfc3986Segment).join('/')}`;
}

function formatAmzDate(date: Date): { readonly amzDate: string; readonly dateStamp: string } {
  const iso = date.toISOString().replace(/[:-]|\.\d{3}/g, '');
  return { amzDate: iso, dateStamp: iso.slice(0, 8) };
}

export type SignedR2PutRequest = {
  readonly url: string;
  readonly headers: Readonly<Record<string, string>>;
};

/**
 * Computes AWS Signature Version 4 headers for a Cloudflare R2 S3 `PutObject` request.
 * Region is `'auto'` and service is `'s3'` per Cloudflare R2 S3 API specification.
 */
export function signR2PutRequest(
  objectPath: string,
  body: string | Uint8Array,
  config: R2UploadConfig,
): SignedR2PutRequest {
  const endpoint = config.endpointOverride
    ? trimTrailingSlashes(config.endpointOverride)
    : `https://${config.accountId}.r2.cloudflarestorage.com`;
  const endpointUrl = new URL(endpoint);
  const canonicalUri = canonicalObjectUri(config.bucket, objectPath);
  const url = `${endpointUrl.origin}${canonicalUri}`;
  const host = endpointUrl.host;
  const contentType = config.contentType ?? 'application/json; charset=utf-8';
  const payloadHash = sha256Hex(body);
  const { amzDate, dateStamp } = formatAmzDate((config.now ?? (() => new Date()))());
  const region = 'auto';
  const service = 's3';

  const canonicalHeaders: readonly (readonly [string, string])[] = [
    ['cache-control', config.cacheControl.trim()],
    ['content-type', contentType.trim()],
    ['host', host],
    ['x-amz-content-sha256', payloadHash],
    ['x-amz-date', amzDate],
  ];
  const signedHeaders = canonicalHeaders.map(([name]) => name).join(';');
  const canonicalHeadersBlock = canonicalHeaders
    .map(([name, value]) => `${name}:${value}\n`)
    .join('');

  const canonicalRequest = [
    'PUT',
    canonicalUri,
    '',
    canonicalHeadersBlock,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const kDate = hmacSha256(`AWS4${config.secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, service);
  const kSigning = hmacSha256(kService, 'aws4_request');
  const signature = createHmac('sha256', kSigning).update(stringToSign, 'utf8').digest('hex');

  const authorization =
    `AWS4-HMAC-SHA256 Credential=${config.accessKeyId}/${credentialScope}, ` +
    `SignedHeaders=${signedHeaders}, Signature=${signature}`;

  return {
    url,
    headers: {
      'cache-control': config.cacheControl.trim(),
      'content-type': contentType.trim(),
      'x-amz-content-sha256': payloadHash,
      'x-amz-date': amzDate,
      authorization,
    },
  };
}

/**
 * Uploads one JSON (or binary) object to Cloudflare R2 using S3-compatible SigV4 PUT.
 * Always throws `ArtifactUploadError` on failure so retry bookkeeping matches Supabase Storage.
 */
export async function uploadArtifactToR2(
  objectPath: string,
  body: string | Uint8Array,
  config: R2UploadConfig,
): Promise<void> {
  const signed = signR2PutRequest(objectPath, body, config);
  const fetchImpl = config.fetchImpl ?? fetch;
  let response: Response;
  try {
    response = await fetchImpl(signed.url, {
      method: 'PUT',
      headers: signed.headers,
      body: typeof body === 'string' ? body : Buffer.from(body),
      signal: AbortSignal.timeout(60000),
    });
  } catch (error) {
    throw new ArtifactUploadError(
      `R2 upload failed for ${objectPath} at ${signed.url}: ${describeFetchFailure(error)}`,
      { objectPath, url: signed.url },
      { cause: error },
    );
  }
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new ArtifactUploadError(
      `R2 upload failed (${response.status}) for ${objectPath} at ${signed.url}: ${detail.slice(0, 300)}`,
      { objectPath, url: signed.url, status: response.status },
    );
  }
}
