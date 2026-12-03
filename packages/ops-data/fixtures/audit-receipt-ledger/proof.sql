\set ON_ERROR_STOP on
-- No migration or data copy. Execute in a disposable, empty database.
SELECT current_database() = 'blackstory_audit_fixture' AS fixture_db \gset
\if :fixture_db
\else
  \echo Refusing: use a disposable database named blackstory_audit_fixture.
  -- Make accidental use a nonzero result with ON_ERROR_STOP.
  SELECT 1 / 0;
\endif

BEGIN;
\ir schema.sql

SET LOCAL ROLE fixture_audit_validator;
INSERT INTO audit_receipt_fixture.receipts VALUES
  ('fixture', 'target-a', 'source-check', 1, 'v1', 'v1', 'standard',
   decode(repeat('ab', 32), 'hex'), decode(repeat('cd', 32), 'hex'),
   'passed', '2026-12-03T00:00:00Z', '2026-12-04T00:00:00Z');

DO $$
BEGIN
  BEGIN
    UPDATE audit_receipt_fixture.receipts SET outcome = 'failed';
    RAISE EXCEPTION 'validator unexpectedly has UPDATE';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    DELETE FROM audit_receipt_fixture.receipts;
    RAISE EXCEPTION 'validator unexpectedly has DELETE';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    TRUNCATE audit_receipt_fixture.receipts;
    RAISE EXCEPTION 'validator unexpectedly has TRUNCATE';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END
$$;

SET LOCAL ROLE fixture_audit_loader;
DO $$
BEGIN
  IF (SELECT outcome FROM audit_receipt_fixture.receipts
      WHERE scope_id = 'fixture' AND target_id = 'target-a'
      AND check_id = 'source-check' AND generation = 1) IS DISTINCT FROM 'passed' THEN
    RAISE EXCEPTION 'authorized readback failed';
  END IF;
  -- A reopen advances the authoritative generation. No receipt for that generation is a miss.
  IF EXISTS (SELECT FROM audit_receipt_fixture.receipts
      WHERE scope_id = 'fixture' AND target_id = 'target-a'
      AND check_id = 'source-check' AND generation = 2) THEN
    RAISE EXCEPTION 'missing current generation must not reuse an older pass';
  END IF;
END
$$;

SET LOCAL ROLE fixture_audit_validator;
INSERT INTO audit_receipt_fixture.receipts VALUES
  ('fixture', 'target-a', 'source-check', 2, 'v1', 'v1', 'standard',
   decode(repeat('ab', 32), 'hex'), decode(repeat('cd', 32), 'hex'),
   'failed', '2026-12-03T00:10:00Z', '2026-12-04T00:00:00Z');

DO $$
BEGIN
  BEGIN
    INSERT INTO audit_receipt_fixture.receipts VALUES
      ('fixture', 'target-a', 'source-check', 2, 'v1', 'v1', 'standard',
       decode(repeat('ab', 32), 'hex'), decode(repeat('cd', 32), 'hex'),
       'passed', '2026-12-03T00:11:00Z', '2026-12-04T00:00:00Z');
    RAISE EXCEPTION 'receipt was overwritten';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
END
$$;

SET LOCAL ROLE fixture_audit_loader;
DO $$
BEGIN
  IF (SELECT outcome FROM audit_receipt_fixture.receipts
      WHERE scope_id = 'fixture' AND target_id = 'target-a'
      AND check_id = 'source-check' AND generation = 2) IS DISTINCT FROM 'failed' THEN
    RAISE EXCEPTION 'current failure must not reuse an older pass';
  END IF;
END
$$;

SET LOCAL ROLE fixture_agent;
DO $$
BEGIN
  BEGIN
    PERFORM 1 FROM audit_receipt_fixture.receipts;
    RAISE EXCEPTION 'agent unexpectedly has read access';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    INSERT INTO audit_receipt_fixture.receipts DEFAULT VALUES;
    RAISE EXCEPTION 'agent unexpectedly has write access';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END
$$;

ROLLBACK;
\echo Audit receipt fixture passed
