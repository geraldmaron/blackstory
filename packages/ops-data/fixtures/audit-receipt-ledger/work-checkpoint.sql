-- Synthetic test bridge to the already deployed Work column contract, not a migration.
-- The Work row is the serialization boundary. Fixture setup acts as the trusted
-- allocator; a production allocator is a separate implementation and rollout gate.
CREATE SCHEMA research;
ALTER TABLE audit_receipt_fixture.receipts SET SCHEMA research;
ALTER TABLE research.receipts RENAME TO management_audit_receipts;

CREATE TABLE research.management_work (
  id uuid PRIMARY KEY,
  owner_id uuid NOT NULL,
  version integer NOT NULL CHECK (version >= 0),
  state text NOT NULL,
  lease_token uuid,
  lease_until timestamptz
);

CREATE TABLE research.management_audit_heads (
  work_id uuid NOT NULL REFERENCES research.management_work(id),
  work_version integer NOT NULL CHECK (work_version >= 0),
  scope_id text NOT NULL,
  target_id text NOT NULL,
  check_id text NOT NULL,
  generation bigint NOT NULL CHECK (generation > 0),
  reopened_at timestamptz,
  PRIMARY KEY (work_id, work_version, scope_id, target_id, check_id)
);

REVOKE ALL ON SCHEMA research FROM PUBLIC;
REVOKE ALL ON TABLE research.management_work, research.management_audit_heads FROM PUBLIC;
GRANT USAGE ON SCHEMA research TO fixture_audit_loader, fixture_audit_validator;
GRANT SELECT ON TABLE research.management_work, research.management_audit_heads TO fixture_audit_loader;
-- PostgreSQL requires UPDATE on at least one column for SELECT FOR SHARE.
-- Allow row-lock visibility; the actual UPDATE check still denies every new row.
GRANT UPDATE (version) ON TABLE research.management_work TO fixture_audit_loader;
ALTER TABLE research.management_work ENABLE ROW LEVEL SECURITY;
CREATE POLICY fixture_work_read ON research.management_work FOR SELECT TO fixture_audit_loader USING (true);
CREATE POLICY fixture_work_lock ON research.management_work FOR UPDATE TO fixture_audit_loader
  USING (true) WITH CHECK (false);
ALTER TABLE research.management_audit_heads ENABLE ROW LEVEL SECURITY;
CREATE POLICY fixture_head_read ON research.management_audit_heads FOR SELECT TO fixture_audit_loader USING (true);
