import assert from 'node:assert/strict';
import test from 'node:test';
import {
  extractStructuredJson,
  resolveCrossVendorReviewer,
  reviewerActorIdFor,
} from './reviewer-exec.ts';

test('auto reviewer skips drafter provider and unavailable backends', () => {
  const withCodexDown = resolveCrossVendorReviewer({
    drafterFamily: 'anthropic',
    requestedBackend: 'auto',
    excludeBackends: ['codex'],
    isInstalled: (b) => b === 'agy' || b === 'claude',
  });
  assert.equal(withCodexDown.backend, 'agy');
  assert.equal(withCodexDown.family, 'google');
  assert.equal(withCodexDown.model, 'gemini-4-neon-medium');
  assert.equal(withCodexDown.actorId, 'agy-review:gemini-4-neon-medium');
  assert.equal(withCodexDown.supportsNativeWebSearch, false);

  const geminiDraftCodexDown = resolveCrossVendorReviewer({
    drafterFamily: 'google',
    requestedBackend: 'auto',
    excludeBackends: ['codex'],
    isInstalled: (b) => b === 'agy' || b === 'claude',
  });
  assert.equal(geminiDraftCodexDown.backend, 'claude');
  assert.equal(geminiDraftCodexDown.family, 'anthropic');
  assert.equal(geminiDraftCodexDown.supportsNativeWebSearch, true);
});

test('explicit same-vendor reviewer is rejected fail-closed', () => {
  assert.throws(
    () =>
      resolveCrossVendorReviewer({
        drafterFamily: 'claude-sonnet-5-5',
        requestedBackend: 'claude',
      }),
    /cross-vendor review required/u,
  );
  assert.throws(
    () =>
      resolveCrossVendorReviewer({
        drafterFamily: 'gemini-4-neon',
        requestedBackend: 'agy',
      }),
    /cross-vendor review required/u,
  );
});

test('extractStructuredJson validates agy status/denied_actions and claude structured_output', () => {
  assert.equal(
    extractStructuredJson(
      JSON.stringify({ status: 'SUCCESS', denied_actions: null, response: '{"ok":true}' }),
      'agy',
    ),
    '{"ok":true}',
  );
  assert.equal(
    extractStructuredJson(
      JSON.stringify({ status: 'SUCCESS', denied_actions: ['shell'], response: '{"ok":true}' }),
      'agy',
    ),
    null,
  );
  assert.equal(
    extractStructuredJson(
      JSON.stringify({ is_error: false, structured_output: { ok: true, count: 2 } }),
      'claude',
    ),
    '{"ok":true,"count":2}',
  );
  assert.equal(
    extractStructuredJson(JSON.stringify({ is_error: true, result: '{"ok":true}' }), 'claude'),
    null,
  );
});

test('reviewerActorIdFor distinguishes review and web-check actors', () => {
  assert.equal(
    reviewerActorIdFor('agy', 'gemini-4-neon-medium'),
    'agy-review:gemini-4-neon-medium',
  );
  assert.equal(
    reviewerActorIdFor('claude', 'claude-sonnet-5-5', 'web-check'),
    'claude-web-check:claude-sonnet-5-5',
  );
});
