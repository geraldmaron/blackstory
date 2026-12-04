import assert from 'node:assert/strict';
import { test } from 'node:test';
import { publicPoolSettings } from './postgres-client';

const HOST = 'postgres://role.ref:pw@aws-0-us-west-2.pooler.supabase.com';

test('session-mode URL keeps the statement_timeout startup option', () => {
  const settings = publicPoolSettings(`${HOST}:5432/postgres`, {});
  assert.equal(settings.statement_timeout, 10_000);
});

test('transaction-mode URL drops the startup option and keeps the client-side cap', () => {
  const settings = publicPoolSettings(`${HOST}:6543/postgres?sslmode=require`, {});
  assert.equal('statement_timeout' in settings, false);
  assert.equal(settings.query_timeout, 12_000);
  assert.equal(settings.max, 4);
});
