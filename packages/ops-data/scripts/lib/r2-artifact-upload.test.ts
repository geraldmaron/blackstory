import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  resolveR2UploadConfig,
  signR2PutRequest,
  uploadArtifactToR2,
} from './r2-artifact-upload.ts';
import { ArtifactUploadError } from './release-catalog-publish-upload.ts';

const SAMPLE_CONFIG = {
  accountId: 'acct1234567890',
  accessKeyId: 'AKIAEXAMPLEKEY',
  secretAccessKey: 'super-secret-r2-signing-key',
  bucket: 'blackstory-public-media',
  publicBaseUrl: 'https://media.blackstory.app',
  cacheControl: 'max-age=300, s-maxage=31536000, stale-while-revalidate=86400',
  now: () => new Date('2026-12-12T18:00:00.000Z'),
} as const;

test('resolveR2UploadConfig returns undefined when unset and throws on partial configuration', () => {
  assert.equal(resolveR2UploadConfig({}, 'max-age=60'), undefined);

  assert.throws(
    () =>
      resolveR2UploadConfig(
        {
          R2_ACCOUNT_ID: 'acct123',
          R2_BUCKET: 'media',
        },
        'max-age=60',
      ),
    /Incomplete Cloudflare R2 configuration.*R2_ACCESS_KEY_ID/,
  );

  const resolved = resolveR2UploadConfig(
    {
      R2_ACCOUNT_ID: 'acct123',
      R2_ACCESS_KEY_ID: 'key1',
      R2_SECRET_ACCESS_KEY: 'sec1',
      R2_BUCKET: 'media',
      R2_PUBLIC_BASE_URL: 'https://media.blackstory.app///',
    },
    'max-age=60',
  );
  assert.equal(resolved?.publicBaseUrl, 'https://media.blackstory.app');
  assert.equal(resolved?.bucket, 'media');
});

test('signR2PutRequest builds a deterministic AWS4-HMAC-SHA256 PUT signature for R2', () => {
  const signedA = signR2PutRequest(
    'public/releases/rel_2026/entities.json',
    '{"ok":true}\n',
    SAMPLE_CONFIG,
  );
  const signedB = signR2PutRequest(
    'public/releases/rel_2026/entities.json',
    '{"ok":true}\n',
    SAMPLE_CONFIG,
  );
  assert.equal(
    signedA.url,
    'https://acct1234567890.r2.cloudflarestorage.com/blackstory-public-media/public/releases/rel_2026/entities.json',
  );
  assert.equal(signedA.headers['x-amz-date'], '20261212T180000Z');
  assert.match(
    signedA.headers.authorization ?? '',
    /^AWS4-HMAC-SHA256 Credential=AKIAEXAMPLEKEY\/20261212\/auto\/s3\/aws4_request, SignedHeaders=cache-control;content-type;host;x-amz-content-sha256;x-amz-date, Signature=[0-9a-f]{64}$/,
  );
  assert.equal(signedA.headers.authorization, signedB.headers.authorization);

  const differentBody = signR2PutRequest(
    'public/releases/rel_2026/entities.json',
    '{"ok":false}\n',
    SAMPLE_CONFIG,
  );
  assert.notEqual(signedA.headers.authorization, differentBody.headers.authorization);
});

test('uploadArtifactToR2 issues a signed PUT and wraps non-2xx responses in ArtifactUploadError', async () => {
  const calls: Array<{ url: string; method: string | undefined; auth: string | undefined }> = [];
  await uploadArtifactToR2('public/releases/rel_2026/search-index.json', '{"docs":[]}\n', {
    ...SAMPLE_CONFIG,
    fetchImpl: (async (input, init) => {
      const headers = new Headers(init?.headers);
      calls.push({
        url: String(input),
        method: init?.method,
        auth: headers.get('authorization') ?? undefined,
      });
      return new Response(null, { status: 200 });
    }) as typeof fetch,
  });

  assert.equal(calls.length, 1);
  assert.equal(calls[0]?.method, 'PUT');
  assert.match(calls[0]?.auth ?? '', /^AWS4-HMAC-SHA256 /);

  await assert.rejects(
    uploadArtifactToR2('public/releases/rel_2026/search-index.json', '{"docs":[]}\n', {
      ...SAMPLE_CONFIG,
      fetchImpl: (async () => new Response('AccessDenied', { status: 403 })) as typeof fetch,
    }),
    (error: unknown) =>
      error instanceof ArtifactUploadError &&
      error.details.status === 403 &&
      error.details.objectPath === 'public/releases/rel_2026/search-index.json',
  );
});
