-- Standing per-entity verification state (live-catalog-gate-tribunal-2026-12.md).
-- Answers "does this live record need enrichment or re-verification?" without relying on
-- unverified deterministic tags (`state:skip-stable`) or fixed 30-day re-churn.

CREATE TABLE IF NOT EXISTS research.entity_verification_state (
  entity_id text PRIMARY KEY,
  truth text NOT NULL DEFAULT 'unchecked'
    CHECK (truth IN ('unchecked', 'wrong', 'unresolved', 'supported')),
  depth text NOT NULL DEFAULT 'unchecked'
    CHECK (depth IN ('unchecked', 'listing_only', 'hollow', 'adequate')),
  eligibility text NOT NULL DEFAULT 'unchecked'
    CHECK (eligibility IN ('unchecked', 'hold', 'eligible')),
  content_hash text,
  evidence_hash text,
  floor_version text NOT NULL DEFAULT 'floor:v4',
  policy_version text NOT NULL DEFAULT 'web-check/2',
  reviewer_actors text[] NOT NULL DEFAULT '{}',
  reviewer_families text[] NOT NULL DEFAULT '{}',
  hold_reason text,
  hold_cycles integer NOT NULL DEFAULT 0 CHECK (hold_cycles >= 0),
  verified_at timestamptz,
  expires_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_entity_verification_state_skip
  ON research.entity_verification_state (truth, depth, eligibility, floor_version, expires_at);

CREATE INDEX IF NOT EXISTS idx_entity_verification_state_holds
  ON research.entity_verification_state (eligibility, hold_cycles)
  WHERE eligibility = 'hold' OR hold_cycles > 0;

ALTER TABLE research.entity_verification_state ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON research.entity_verification_state FROM PUBLIC, anon, authenticated;

GRANT SELECT ON research.entity_verification_state TO research_worker;
GRANT SELECT, INSERT, UPDATE, DELETE ON research.entity_verification_state TO admin_app, service_role;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'blackstory_admin') THEN
    EXECUTE 'GRANT SELECT, INSERT, UPDATE ON research.entity_verification_state TO blackstory_admin';
    EXECUTE 'DROP POLICY IF EXISTS blackstory_admin_rw_entity_verification_state ON research.entity_verification_state';
    EXECUTE 'CREATE POLICY blackstory_admin_rw_entity_verification_state ON research.entity_verification_state FOR ALL TO blackstory_admin USING (true) WITH CHECK (true)';
  END IF;
END $$;

DROP POLICY IF EXISTS worker_ro_entity_verification_state ON research.entity_verification_state;
CREATE POLICY worker_ro_entity_verification_state
  ON research.entity_verification_state
  FOR SELECT TO research_worker
  USING (true);

DROP POLICY IF EXISTS admin_rw_entity_verification_state ON research.entity_verification_state;
CREATE POLICY admin_rw_entity_verification_state
  ON research.entity_verification_state
  FOR ALL TO admin_app
  USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS service_rw_entity_verification_state ON research.entity_verification_state;
CREATE POLICY service_rw_entity_verification_state
  ON research.entity_verification_state
  FOR ALL TO service_role
  USING (true) WITH CHECK (true);

COMMENT ON TABLE research.entity_verification_state IS
  'Standing per-entity verification verdicts (truth, depth, eligibility) bound to content/evidence hashes and floor version so periodic enrichment waves skip verified-good records until something changes.';
