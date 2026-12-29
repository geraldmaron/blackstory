/**
 * Integration tests for `POST /support/api` (`handleSupportMessageRequest`).
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSubmissionCampaignDetector, type QuarantinedSubmissionRecord } from '@repo/security';
import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from '../../../lib/web-security/csrf';
import { createSubmitLeadRequestIntegrityGuard } from '../../submit/request-integrity-guard';
import { createSubmitLeadRateLimitGuard } from '../../submit/rate-limit-guard';
import { handleSupportMessageRequest, type SupportRouteDependencies } from './handler';

const INTEGRITY_TOKEN = 'b'.repeat(64);

function makeDeps(overrides: Partial<SupportRouteDependencies> = {}) {
  const saved: QuarantinedSubmissionRecord[] = [];
  const sent: unknown[] = [];
  const deps: SupportRouteDependencies = {
    integrityGuard: createSubmitLeadRequestIntegrityGuard({
      mode: 'enforce',
      telemetry: { record: () => {} },
    }),
    rateLimitGuard: createSubmitLeadRateLimitGuard(),
    campaignDetector: createSubmissionCampaignDetector({ windowMs: 60_000 }),
    privacyPepper: 'test-only-pepper-for-support-route',
    saveRecord: async (record) => {
      saved.push(record);
    },
    notify: (event) => {
      sent.push(event);
    },
    now: () => 1_700_000_000_000,
    ...overrides,
  };
  return { deps, saved, sent };
}

function makeRequest(
  body: unknown,
  {
    includeIntegrity = true,
    headers = {},
  }: { includeIntegrity?: boolean; headers?: Record<string, string> } = {},
) {
  return new Request('https://blackstory.app/support/api', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-forwarded-for': '203.0.113.42',
      ...(includeIntegrity
        ? {
            cookie: `${CSRF_COOKIE_NAME}=${INTEGRITY_TOKEN}`,
            [CSRF_HEADER_NAME]: INTEGRITY_TOKEN,
          }
        : {}),
      ...headers,
    },
    body: JSON.stringify(body),
  });
}

test('accepts a valid contact message into quarantine as kind=contact and returns 202', async () => {
  const { deps, saved, sent } = makeDeps();
  const res = await handleSupportMessageRequest(
    makeRequest({
      topic: 'feedback',
      name: 'Reader',
      replyEmail: 'reader@example.org',
      message: 'Found a helpful local archive link for this church record.',
    }),
    deps,
  );
  assert.equal(res.status, 202);
  const json = (await res.json()) as { accepted: boolean; messageId: string };
  assert.equal(json.accepted, true);
  assert.ok(json.messageId.length > 0);
  assert.equal(saved.length, 1);
  assert.equal(saved[0]!.normalized.kind, 'contact');
  assert.deepEqual(saved[0]!.normalized.sourceUrls, []);
  assert.equal(saved[0]!.privacy.contactPresent, true);
  assert.equal(sent.length, 1);
});

test('marks duplicate contact messages via shared campaignDetector', async () => {
  const { deps, saved } = makeDeps();
  const payload = {
    topic: 'general',
    message: 'Repeating the exact same note to confirm duplicate detection.',
  };
  const first = await handleSupportMessageRequest(makeRequest(payload), deps);
  const second = await handleSupportMessageRequest(makeRequest(payload), deps);
  assert.equal(first.status, 202);
  assert.equal(second.status, 202);
  assert.equal(saved[0]!.moderationState, 'pending_review');
  assert.equal(saved[1]!.moderationState, 'duplicate');
});

test('rejects missing request-integrity token with 401 in enforce mode', async () => {
  const { deps, saved } = makeDeps();
  const res = await handleSupportMessageRequest(
    makeRequest(
      {
        topic: 'general',
        message: 'This request has no CSRF token header or cookie.',
      },
      { includeIntegrity: false },
    ),
    deps,
  );
  assert.equal(res.status, 401);
  assert.equal(saved.length, 0);
});

test('rejects invalid payloads with 400', async () => {
  const { deps, saved } = makeDeps();
  const shortMsg = await handleSupportMessageRequest(
    makeRequest(
      { topic: 'general', message: 'short' },
      { headers: { 'x-forwarded-for': '203.0.113.101' } },
    ),
    deps,
  );
  assert.equal(shortMsg.status, 400);

  const badEmail = await handleSupportMessageRequest(
    makeRequest(
      {
        topic: 'general',
        replyEmail: 'not-an-email',
        message: 'Long enough message body.',
      },
      { headers: { 'x-forwarded-for': '203.0.113.102' } },
    ),
    deps,
  );
  assert.equal(badEmail.status, 400);

  const arrayBody = await handleSupportMessageRequest(
    makeRequest(['bad'], { headers: { 'x-forwarded-for': '203.0.113.103' } }),
    deps,
  );
  assert.equal(arrayBody.status, 400);
  assert.equal(saved.length, 0);
});

test('returns 429 when rateLimitGuard denies the request', async () => {
  const deniedGuard = {
    evaluate: () => ({
      allowed: false as const,
      key: 'anon:support:ip',
      retryAfterSec: 30,
      reason: 'bucket_exhausted' as const,
    }),
    formatDeniedResponse: () => ({
      status: 429,
      headers: { 'Retry-After': '30' },
      body: { error: 'rate_limit_exceeded', retryAfterSec: 30 },
    }),
    release: () => {},
  } as unknown as SupportRouteDependencies['rateLimitGuard'];

  const { deps } = makeDeps({ rateLimitGuard: deniedGuard });
  const res = await handleSupportMessageRequest(
    makeRequest({ topic: 'general', message: 'Rate limited test message body.' }),
    deps,
  );
  assert.equal(res.status, 429);
  assert.equal(res.headers.get('Retry-After'), '30');
});
