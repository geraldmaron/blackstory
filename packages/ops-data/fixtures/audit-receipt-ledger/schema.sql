-- Deliberate prototype: not a migration. Apply only in a clean disposable database.
CREATE ROLE fixture_audit_validator NOLOGIN;
CREATE ROLE fixture_audit_loader NOLOGIN;
CREATE ROLE fixture_agent NOLOGIN;

CREATE SCHEMA audit_receipt_fixture;
REVOKE ALL ON SCHEMA audit_receipt_fixture FROM PUBLIC;
GRANT USAGE ON SCHEMA audit_receipt_fixture TO fixture_audit_validator, fixture_audit_loader;

CREATE TABLE audit_receipt_fixture.receipts (
  scope_id text NOT NULL CHECK (scope_id <> ''),
  target_id text NOT NULL CHECK (target_id <> ''),
  check_id text NOT NULL CHECK (check_id <> ''),
  -- Allocated by the authority before validation, independently of source revisions.
  generation bigint NOT NULL CHECK (generation > 0),
  check_version text NOT NULL CHECK (check_version <> ''),
  policy_version text NOT NULL CHECK (policy_version <> ''),
  policy_tier text NOT NULL CHECK (policy_tier <> ''),
  input_digest bytea NOT NULL CHECK (octet_length(input_digest) = 32),
  evidence_digest bytea NOT NULL CHECK (octet_length(evidence_digest) = 32),
  outcome text NOT NULL CHECK (outcome IN ('passed', 'failed', 'blocked', 'error')),
  checked_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL CHECK (expires_at > checked_at),
  PRIMARY KEY (scope_id, target_id, check_id, generation)
);

REVOKE ALL ON TABLE audit_receipt_fixture.receipts FROM PUBLIC;
ALTER TABLE audit_receipt_fixture.receipts ENABLE ROW LEVEL SECURITY;
CREATE POLICY insert_receipt ON audit_receipt_fixture.receipts FOR INSERT
  TO fixture_audit_validator WITH CHECK (true);
CREATE POLICY read_receipt ON audit_receipt_fixture.receipts FOR SELECT
  TO fixture_audit_loader USING (true);
GRANT INSERT ON TABLE audit_receipt_fixture.receipts TO fixture_audit_validator;
GRANT SELECT ON TABLE audit_receipt_fixture.receipts TO fixture_audit_loader;
