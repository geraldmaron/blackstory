-- Unified research framework data foundation:
--   1. Private `research.entity_stubs` for uncataloged intermediate chain nodes (A -> stub(B) -> C).
--   2. Private `research.relationship_hypotheses` for "may have existed" / co-presence / model leads,
--      quarantined from `canonical.entity_relationships` to preserve P-02 Evidence honesty.
--   3. Profile-scoped vocabularies (`research.profile_entity_kinds`, `research.profile_predicates`)
--      so domain profiles define kinds and predicates without duplicating static DB CHECK drift.
--   4. Generalized date-interval/precision columns on `canonical.relationship_qualifiers` (supports
--      pre-1700 and approximate intervals without breaking existing rows).
--   5. Read-time `research.entity_review_basis_tiers` view distinguishing ledger-verified entities
--      from grandfathered live rows.
--
-- Security: all new `research.*` tables have RLS enabled, are revoked from PUBLIC/anon/authenticated,
-- and grant narrow DML to `research_worker`, `admin_app`, and `service_role`.
BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Profile-scoped vocabularies
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS research.profile_entity_kinds (
  profile_id text NOT NULL,
  profile_version text NOT NULL,
  kind text NOT NULL CHECK (btrim(kind) <> ''),
  display_label text NOT NULL CHECK (btrim(display_label) <> ''),
  plural_label text NOT NULL CHECK (btrim(plural_label) <> ''),
  icon_fallback text NOT NULL DEFAULT 'book' CHECK (btrim(icon_fallback) <> ''),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (profile_id, profile_version, kind),
  FOREIGN KEY (profile_id, profile_version)
    REFERENCES research.research_profiles (id, version) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS research.profile_predicates (
  profile_id text NOT NULL,
  profile_version text NOT NULL,
  predicate text NOT NULL CHECK (btrim(predicate) <> ''),
  display_label text NOT NULL CHECK (btrim(display_label) <> ''),
  inverse_label text,
  direction text NOT NULL DEFAULT 'directed' CHECK (direction IN ('directed', 'symmetric')),
  requires_temporal_anchor boolean NOT NULL DEFAULT false,
  high_impact_corroboration boolean NOT NULL DEFAULT false,
  causal boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (profile_id, profile_version, predicate),
  FOREIGN KEY (profile_id, profile_version)
    REFERENCES research.research_profiles (id, version) ON DELETE CASCADE
);

-- ---------------------------------------------------------------------------
-- 2. Intermediate entity stubs (preserve uncataloged chain nodes)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS research.entity_stubs (
  id text PRIMARY KEY,
  profile_id text NOT NULL,
  profile_version text NOT NULL,
  display_name text NOT NULL CHECK (btrim(display_name) <> ''),
  aliases text[] NOT NULL DEFAULT '{}',
  kind text NOT NULL CHECK (btrim(kind) <> ''),
  external_ids jsonb NOT NULL DEFAULT '{}'::jsonb,
  mention_count integer NOT NULL DEFAULT 1 CHECK (mention_count >= 1),
  resolved_entity_id text REFERENCES canonical.entities (id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (profile_id, profile_version)
    REFERENCES research.research_profiles (id, version) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS entity_stubs_profile_mentions_idx
  ON research.entity_stubs (profile_id, mention_count DESC)
  WHERE resolved_entity_id IS NULL;

CREATE INDEX IF NOT EXISTS entity_stubs_resolved_entity_idx
  ON research.entity_stubs (resolved_entity_id)
  WHERE resolved_entity_id IS NOT NULL;

-- ---------------------------------------------------------------------------
-- 3. Private relationship hypotheses ("may have existed" / research leads)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS research.relationship_hypotheses (
  id text PRIMARY KEY,
  profile_id text NOT NULL,
  profile_version text NOT NULL,
  case_id text REFERENCES research.cases (id) ON DELETE SET NULL,
  run_id text REFERENCES research.runs (id) ON DELETE SET NULL,
  from_node_kind text NOT NULL CHECK (from_node_kind IN ('entity', 'stub')),
  from_node_id text NOT NULL CHECK (btrim(from_node_id) <> ''),
  to_node_kind text NOT NULL CHECK (to_node_kind IN ('entity', 'stub')),
  to_node_id text NOT NULL CHECK (btrim(to_node_id) <> ''),
  candidate_predicate text NOT NULL CHECK (btrim(candidate_predicate) <> ''),
  signal_kind text NOT NULL CHECK (signal_kind IN (
    'co_presence',
    'shared_archive',
    'shared_institution',
    'citation_chain',
    'temporal_overlap',
    'wikidata_lead',
    'model_inference'
  )),
  supporting_signal_refs jsonb NOT NULL DEFAULT '[]'::jsonb,
  start_year integer,
  end_year integer,
  date_precision text CHECK (date_precision IS NULL OR date_precision IN (
    'day', 'month', 'year', 'decade', 'century', 'circa'
  )),
  calendar_note text,
  rationale text NOT NULL CHECK (btrim(rationale) <> ''),
  status text NOT NULL DEFAULT 'open' CHECK (status IN (
    'open', 'investigating', 'promoted_to_edge', 'disproved', 'unverifiable'
  )),
  promoted_relationship_id text REFERENCES canonical.entity_relationships (id),
  capture_expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (NOT (from_node_kind = to_node_kind AND from_node_id = to_node_id)),
  CHECK (end_year IS NULL OR start_year IS NULL OR end_year >= start_year),
  CHECK (
    (status = 'promoted_to_edge' AND promoted_relationship_id IS NOT NULL)
    OR (status <> 'promoted_to_edge' AND promoted_relationship_id IS NULL)
  ),
  FOREIGN KEY (profile_id, profile_version)
    REFERENCES research.research_profiles (id, version) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS relationship_hypotheses_profile_status_idx
  ON research.relationship_hypotheses (profile_id, status, updated_at DESC);

CREATE INDEX IF NOT EXISTS relationship_hypotheses_from_node_idx
  ON research.relationship_hypotheses (from_node_kind, from_node_id);

CREATE INDEX IF NOT EXISTS relationship_hypotheses_to_node_idx
  ON research.relationship_hypotheses (to_node_kind, to_node_id);

-- ---------------------------------------------------------------------------
-- 4. Generalized date intervals & precision on canonical.relationship_qualifiers
-- ---------------------------------------------------------------------------
ALTER TABLE canonical.relationship_qualifiers
  ADD COLUMN IF NOT EXISTS start_year integer,
  ADD COLUMN IF NOT EXISTS end_year integer,
  ADD COLUMN IF NOT EXISTS date_precision text,
  ADD COLUMN IF NOT EXISTS calendar_note text,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'relationship_qualifiers_date_precision_check'
      AND conrelid = 'canonical.relationship_qualifiers'::regclass
  ) THEN
    ALTER TABLE canonical.relationship_qualifiers
      ADD CONSTRAINT relationship_qualifiers_date_precision_check
      CHECK (date_precision IS NULL OR date_precision IN (
        'day', 'month', 'year', 'decade', 'century', 'circa'
      ));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'relationship_qualifiers_year_range_check'
      AND conrelid = 'canonical.relationship_qualifiers'::regclass
  ) THEN
    ALTER TABLE canonical.relationship_qualifiers
      ADD CONSTRAINT relationship_qualifiers_year_range_check
      CHECK (end_year IS NULL OR start_year IS NULL OR end_year >= start_year);
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 5. Grandfathered vs. ledger-verified entity tier view
-- ---------------------------------------------------------------------------
CREATE OR REPLACE VIEW research.entity_review_basis_tiers
WITH (security_invoker = true) AS
SELECT
  e.id AS entity_id,
  CASE
    WHEN EXISTS (
      SELECT 1
      FROM canonical.claims c
      JOIN canonical.claim_versions cv ON cv.claim_id = c.id
      JOIN research.artifact_claims ac ON ac.claim_version_id = cv.id
      JOIN research.review_decisions rd ON rd.artifact_id = ac.artifact_id
      WHERE c.entity_id = e.id
        AND rd.decision = 'approve'
    ) THEN 'ledger_verified'
    ELSE 'grandfathered'
  END AS review_basis_tier
FROM canonical.entities e;

-- ---------------------------------------------------------------------------
-- 6. Row-level security & least-privilege grants
-- ---------------------------------------------------------------------------
ALTER TABLE research.profile_entity_kinds ENABLE ROW LEVEL SECURITY;
ALTER TABLE research.profile_predicates ENABLE ROW LEVEL SECURITY;
ALTER TABLE research.entity_stubs ENABLE ROW LEVEL SECURITY;
ALTER TABLE research.relationship_hypotheses ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON research.profile_entity_kinds FROM PUBLIC, anon, authenticated;
REVOKE ALL ON research.profile_predicates FROM PUBLIC, anon, authenticated;
REVOKE ALL ON research.entity_stubs FROM PUBLIC, anon, authenticated;
REVOKE ALL ON research.relationship_hypotheses FROM PUBLIC, anon, authenticated;
REVOKE ALL ON research.entity_review_basis_tiers FROM PUBLIC, anon, authenticated;

-- research_worker: read profile vocabularies; create/update stubs and private hypotheses.
-- It still cannot promote directly into canonical.entity_relationships.
GRANT SELECT, INSERT ON research.profile_entity_kinds, research.profile_predicates
  TO research_worker;
GRANT SELECT, INSERT, UPDATE ON research.entity_stubs, research.relationship_hypotheses
  TO research_worker;
GRANT SELECT ON research.entity_review_basis_tiers TO research_worker;

-- admin_app & service_role: full DML on private research tables.
GRANT SELECT, INSERT, UPDATE, DELETE
  ON research.profile_entity_kinds, research.profile_predicates,
     research.entity_stubs, research.relationship_hypotheses
  TO admin_app, service_role;
GRANT SELECT ON research.entity_review_basis_tiers TO admin_app, service_role;

DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'profile_entity_kinds',
    'profile_predicates',
    'entity_stubs',
    'relationship_hypotheses'
  ] LOOP
    EXECUTE format('DROP POLICY IF EXISTS worker_rw_%s ON research.%I', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY worker_rw_%s ON research.%I FOR ALL TO research_worker USING (true) WITH CHECK (true)',
      tbl, tbl
    );
    EXECUTE format('DROP POLICY IF EXISTS service_rw_%s ON research.%I', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY service_rw_%s ON research.%I FOR ALL TO service_role USING (true) WITH CHECK (true)',
      tbl, tbl
    );
  END LOOP;
END $$;

COMMENT ON TABLE research.entity_stubs IS
  'Private staging nodes for uncataloged people/orgs/places discovered in chains before canonical promotion.';
COMMENT ON TABLE research.relationship_hypotheses IS
  'Private research leads for relationships that may have existed; never auto-projected to public surfaces (P-02).';
COMMENT ON TABLE research.profile_entity_kinds IS
  'Domain-profile entity kinds and display labels; replaces hardcoded BlackStory-only kind lists.';
COMMENT ON TABLE research.profile_predicates IS
  'Domain-profile relationship predicates and guardrails; replaces static BlackStory-only predicate lists.';
COMMENT ON VIEW research.entity_review_basis_tiers IS
  'Read-time classification of canonical entities into ledger_verified vs grandfathered rows.';

COMMIT;
