/**
 * Integration tests for correction intake routes quarantine entry, rate limits,
 * receipt lookup, appeals, abuse reports, and non-enumerable status surfaces.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from '../../../lib/web-security/csrf';
import { createSubmissionCampaignDetector } from '@repo/security';
import { createCorrectionRequestIntegrityGuard } from '../request-integrity-guard';
import { createCorrectionRateLimitGuard } from '../rate-limit-guard';
import { createCorrectionSubmissionStore, type InMemoryCorrectionSubmissionStore } from '../store';
import type { Notification } from '../../../lib/notify/notify';
import {
  buildDefaultCorrectionRouteDependencies,
  handleCorrectionAbuseReportRequest,
  handleCorrectionAppealRequest,
  handleCorrectionStatusRequest,
  handleCorrectionSubmitRequest,
  type CorrectionRouteDependencies,
} from './handler';

const PEPPER = 'route-test-pepper';
const INTEGRITY_TOKEN = 'a'.repeat(64);

type TestDeps = CorrectionRouteDependencies & { store: InMemoryCorrectionSubmissionStore };

async function buildDeps(overrides: Partial<TestDeps> = {}): Promise<TestDeps> {
  const integrityGuard = createCorrectionRequestIntegrityGuard({
    mode: 'enforce',
    telemetry: { record: () => {} },
  });
  return {
    integrityGuard,
    rateLimitGuard: createCorrectionRateLimitGuard({ now: () => 0 }),
    store: createCorrectionSubmissionStore(),
    privacyPepper: PEPPER,
    campaignDetector: createSubmissionCampaignDetector({
      coordinatedNetworkThreshold: 2,
      coordinatedActorThreshold: 2,
    }),
    now: () => 0,
    // Route-level test: substitutes the real Postgres writer the same way `store` above
    // substitutes the in-memory one for `createPostgresCorrectionSubmissionStore` — persistence
    // itself is covered separately, not by hitting the network from every route test.
    saveAbuseReport: async () => {},
    ...overrides,
  };
}

function postJson(path: string, body: unknown, ip = '203.0.113.20'): Request {
  return new Request(`http://localhost${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      cookie: `${CSRF_COOKIE_NAME}=${INTEGRITY_TOKEN}`,
      [CSRF_HEADER_NAME]: INTEGRITY_TOKEN,
      'sec-fetch-site': 'same-origin',
      'x-forwarded-for': ip,
    },
    body: JSON.stringify(body),
  });
}

const VALID_CORRECTION = {
  targetType: 'entity',
  targetRecordId: 'entity-rosewood',
  category: 'factual_error',
  statement:
    'The published opening year should be 1924 according to the county superintendent ledger.',
  sourceUrl: 'https://example.org/ledger',
  privacyConsent: true,
};

test('accepts a correction into quarantine and returns a receipt code (AC1)', async () => {
  const deps = await buildDeps();
  const response = await handleCorrectionSubmitRequest(
    postJson('/corrections/api', VALID_CORRECTION),
    deps,
  );
  assert.equal(response.status, 202);
  const body = (await response.json()) as { receiptCode: string; statusHref: string };
  assert.match(body.receiptCode, /^BB-COR-/);
  assert.match(body.statusHref, /\/corrections\/status\//);
});

test('tight anonymous rate limits block correction floods (AC2)', async () => {
  const deps = await buildDeps();
  const first = await handleCorrectionSubmitRequest(
    postJson('/corrections/api', VALID_CORRECTION, '203.0.113.21'),
    deps,
  );
  const second = await handleCorrectionSubmitRequest(
    postJson(
      '/corrections/api',
      { ...VALID_CORRECTION, targetRecordId: 'entity-2' },
      '203.0.113.21',
    ),
    deps,
  );
  const third = await handleCorrectionSubmitRequest(
    postJson(
      '/corrections/api',
      { ...VALID_CORRECTION, targetRecordId: 'entity-3' },
      '203.0.113.21',
    ),
    deps,
  );
  assert.equal(first.status, 202);
  assert.equal(second.status, 202);
  assert.equal(third.status, 429);
});

test('coordinated duplicate corrections stay quarantined without public brigading signals (AC3)', async () => {
  const deps = await buildDeps();
  const first = await handleCorrectionSubmitRequest(
    postJson('/corrections/api', VALID_CORRECTION, '203.0.113.22'),
    deps,
  );
  const second = await handleCorrectionSubmitRequest(
    postJson('/corrections/api', VALID_CORRECTION, '203.0.113.22'),
    deps,
  );
  assert.equal(first.status, 202);
  assert.equal(second.status, 202);

  const secondBody = (await second.json()) as { receiptCode: string };
  const stored = await deps.store.getByReceiptCode(secondBody.receiptCode, PEPPER);
  assert.ok(stored);
  assert.notEqual(stored.record.moderationState, 'pending_review');

  const statusResponse = await handleCorrectionStatusRequest(
    new Request(
      `http://localhost/corrections/status/api?receipt=${encodeURIComponent(secondBody.receiptCode)}`,
    ),
    deps,
  );
  assert.equal(statusResponse.status, 200);
  const status = (await statusResponse.json()) as { status: Record<string, unknown> };
  assert.equal(status.status.phase, 'under_review');
  assert.equal('campaign' in status.status, false);
  assert.equal('moderationState' in status.status, false);
  assert.equal(stored.record.canonicalWriteAllowed, false);
});

test('status lookup requires an exact receipt code and cannot enumerate others (AC4)', async () => {
  const deps = await buildDeps();
  const accepted = await handleCorrectionSubmitRequest(
    postJson('/corrections/api', VALID_CORRECTION, '203.0.113.23'),
    deps,
  );
  const body = (await accepted.json()) as { receiptCode: string };

  const missing = await handleCorrectionStatusRequest(
    new Request('http://localhost/corrections/status/api?receipt=BB-COR-0000000000000000'),
    deps,
  );
  assert.equal(missing.status, 404);

  const found = await handleCorrectionStatusRequest(
    new Request(
      `http://localhost/corrections/status/api?receipt=${encodeURIComponent(body.receiptCode)}`,
    ),
    deps,
  );
  assert.equal(found.status, 200);
});

test('appeals re-enter review for rejected closures without exposing moderation details', async () => {
  const deps = await buildDeps();
  const accepted = await handleCorrectionSubmitRequest(
    postJson('/corrections/api', VALID_CORRECTION, '203.0.113.24'),
    deps,
  );
  const body = (await accepted.json()) as { receiptCode: string };
  const stored = await deps.store.getByReceiptCode(body.receiptCode, PEPPER);
  assert.ok(stored);
  await deps.store.markClosed(stored.record.id, 'rejected');

  const appeal = await handleCorrectionAppealRequest(
    postJson(
      '/corrections/appeal/api',
      {
        receiptCode: body.receiptCode,
        statement: 'The county ledger clearly shows 1924 and the rejection should be reconsidered.',
        sourceUrl: 'https://example.org/ledger-copy',
        privacyConsent: true,
      },
      '203.0.113.24',
    ),
    deps,
  );
  assert.equal(appeal.status, 202);
  const reopened = await deps.store.getByReceiptCode(body.receiptCode, PEPPER);
  assert.ok(reopened);
  assert.equal(reopened.closureReason, undefined);
  assert.equal(reopened.intakeStatus, 'quarantined');
  assert.deepEqual(reopened.appeals[0]?.record?.normalized.sourceUrls, [
    'https://example.org/ledger-copy',
  ]);
  const statusResponse = await handleCorrectionStatusRequest(
    new Request(`http://localhost/corrections/status/api?receipt=${body.receiptCode}`),
    deps,
  );
  const status = (await statusResponse.json()).status;
  assert.equal(status.phase, 'received');
  assert.equal(status.appealAvailable, false);
  assert.equal(status.outcomeReason, undefined);
});

test('a declined correction carries a plain outcomeReason on its public status', async () => {
  const deps = await buildDeps();
  const accepted = await handleCorrectionSubmitRequest(
    postJson('/corrections/api', VALID_CORRECTION, '203.0.113.26'),
    deps,
  );
  const body = (await accepted.json()) as { receiptCode: string };
  const stored = await deps.store.getByReceiptCode(body.receiptCode, PEPPER);
  assert.ok(stored);
  await deps.store.markClosed(stored.record.id, 'rejected');

  const statusResponse = await handleCorrectionStatusRequest(
    new Request(
      `http://localhost/corrections/status/api?receipt=${encodeURIComponent(body.receiptCode)}`,
    ),
    deps,
  );
  assert.equal(statusResponse.status, 200);
  const status = (await statusResponse.json()) as { status: Record<string, unknown> };
  assert.equal(status.status.phase, 'closed');
  assert.equal(status.status.outcomeReason, 'The record was not changed after review.');
});

test('abuse reports enter quarantine as abuse_report submissions', async () => {
  const deps = await buildDeps();
  const response = await handleCorrectionAbuseReportRequest(
    postJson(
      '/corrections/abuse/api',
      {
        statement:
          'Multiple near-identical corrections are targeting the same entity in bad faith.',
        privacyConsent: true,
      },
      '203.0.113.25',
    ),
    deps,
  );
  assert.equal(response.status, 202);
  const body = (await response.json()) as { reportId: string };
  assert.ok(body.reportId);
});

test('default route dependencies retain quotas across requests', async () => {
  const statuses: number[] = [];
  for (let n = 0; n < 3; n += 1) {
    const defaults = await buildDefaultCorrectionRouteDependencies();
    const response = await handleCorrectionSubmitRequest(
      postJson(
        '/corrections/api',
        { ...VALID_CORRECTION, targetRecordId: `quota-${n}` },
        '203.0.113.250',
      ),
      { ...defaults, store: createCorrectionSubmissionStore() },
    );
    statuses.push(response.status);
  }
  assert.deepEqual(statuses, [202, 202, 429]);
});

test('a correction with an email mails its receipt; every correction alerts the owner', async () => {
  const sent: Notification[] = [];
  const deps = await buildDeps({ notify: (n) => sent.push(n) });
  const withEmail = await handleCorrectionSubmitRequest(
    postJson(
      '/corrections/api',
      { ...VALID_CORRECTION, contact: 'reader@example.org' },
      '203.0.113.40',
    ),
    deps,
  );
  const { receiptCode } = (await withEmail.json()) as { receiptCode: string };
  await handleCorrectionSubmitRequest(
    postJson(
      '/corrections/api',
      { ...VALID_CORRECTION, targetRecordId: 'entity-9' },
      '203.0.113.41',
    ),
    deps,
  );
  assert.deepEqual(
    sent.map((n) => [n.event, n.to]),
    [
      ['correction.received', 'reader@example.org'],
      ['owner.new_submission', 'owner'],
      ['owner.new_submission', 'owner'],
    ],
  );
  assert.deepEqual(sent[0]?.data, { receiptCode });
});

test('status lookup enforces rate limits and sets private no-store when statusRateLimitGuard is wired', async () => {
  const { createPublicRateLimitGuard } = await import('@/lib/web-security/public-rate-limit-guard');
  const deps = await buildDeps();
  const statusGuard = createPublicRateLimitGuard('sourceInspection', {
    now: () => 1_700_000_000_000,
  });
  const guardedDeps = { ...deps, statusRateLimitGuard: statusGuard };

  for (let i = 0; i < 30; i += 1) {
    const res = await handleCorrectionStatusRequest(
      new Request('http://localhost/corrections/status/api?receipt=BB-COR-0000000000000000', {
        headers: { 'x-forwarded-for': '198.51.100.77' },
      }),
      guardedDeps,
    );
    assert.equal(res.status, 404);
    assert.equal(res.headers.get('cache-control'), 'private, no-store');
  }

  const limited = await handleCorrectionStatusRequest(
    new Request('http://localhost/corrections/status/api?receipt=BB-COR-0000000000000000', {
      headers: { 'x-forwarded-for': '198.51.100.77' },
    }),
    guardedDeps,
  );
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get('cache-control'), 'private, no-store');
});

test('correction POST rejects oversized JSON body with 413 payload_too_large', async () => {
  const deps = await buildDeps();
  const oversized = {
    ...VALID_CORRECTION,
    statement: 'a'.repeat(70_000),
  };
  const res = await handleCorrectionSubmitRequest(
    postJson('/corrections/api', oversized, '198.51.100.78'),
    deps,
  );
  assert.equal(res.status, 413);
});
