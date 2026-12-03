# Audit receipt ledger proof

This is a synthetic PostgreSQL fixture, **not a migration**. It does not open
a runtime endpoint, change Work, or grant approval or release authority.

Run against a clean, disposable local PostgreSQL instance only. With that
instance already running on a local Unix socket, use:

```sh
createdb -h "$FIXTURE_SOCKET" blackstory_audit_fixture
psql -X -h "$FIXTURE_SOCKET" -d blackstory_audit_fixture -f packages/ops-data/fixtures/audit-receipt-ledger/proof.sql
```

Set `FIXTURE_SOCKET` to the isolated instance's socket directory, never an
application database. The script creates fixture-only roles and tables inside
a transaction and rolls them back. It requires a local setup role that can
create roles and switch into them.

## Integration boundary

- The Work authority allocates the next generation for a validation attempt
  or a reopen under the same transaction lock used for the authoritative
  target. Allocate before running checks; do not use completion timestamps
  or an insertion sequence as precedence. Bind this generation to the
  server-derived scope, target, control, current content and evidence.
- The trusted validator writes the exact assigned generation and approved
  outcome vocabulary. Persist no source text or personal details. A duplicate
  generation cannot replace its outcome; treat a conflict as success only
  after an authorized readback confirms the same result and binding.
- The reader selects the exact current generation, never the last successful
  one, then applies the [reuse checks](../../src/management/audit-reuse.ts).
  A missing generation, mismatch or failure means rerun or hold. Before
  advancing Work on a reused result, repeat the generation and binding check
  inside the authoritative state transaction. Never use the ledger for approval.
- Fixture privileges show the intended split. Production role selection,
  generation allocation, digest provenance, expiry/retention, and stale-worker
  transaction behavior still need integration and independent review.
  Database owners and administrators are outside the append-only guarantee.
