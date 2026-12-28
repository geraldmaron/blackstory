-- Cross-referenceable relational evidence spine (v5):
--   1. Reconcile role-level 10s statement_timeout on blackstory_web (and blackstory_web_runtime if present)
--      for Supavisor transaction-mode pools, and widen reference.jurisdictions.location to MultiPolygon.
--   2. Add sidecar evidence.source_policy_redistribution_clearances so sealed source_policies are never
--      mutated in place while public/commercial release builds fail closed on redistribution rights.
--   3. Add reference.measurement_regimes and extend reference.statistical_series / statistical_observations /
--      derived_measurements non-destructively (preserving the 5-column legacy UNIQUE key for existing writers).
--   4. Add reference.stratified_observations (Postgres 17 UNIQUE NULLS NOT DISTINCT + n >= 10 cell suppression),
--      reference.statistical_flows (origin-destination matrices including birthplace stayers),
--      reference.statutory_rule_schedules (decoupling enacting authority from covered jurisdiction + offense span),
--      reference.jurisdiction_crosswalks (direct single-hop overlays with unmapped_fraction),
--      reference.study_findings + study_relations (scope-locked empirical estimates),
--      and reference.evidence_exhibits + evidence_exhibit_bindings (Exclusive-Arc FKs).
--   5. Add content-addressed published.evidence_artifact_blobs (no release_id -> O(1) across copyRelease(),
--      <= 256 KB uncompressed cap, redistribution-clearance check, append-only trigger) paired with thin
--      published.release_evidence_exhibits pointers.

-- ---------------------------------------------------------------------------
-- 1. Role timeout hygiene & MultiPolygon jurisdiction geometry
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'blackstory_web') THEN
    ALTER ROLE blackstory_web SET statement_timeout = '10s';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'blackstory_web_runtime') THEN
    ALTER ROLE blackstory_web_runtime SET statement_timeout = '10s';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_attribute a
    WHERE a.attrelid = 'reference.jurisdictions'::regclass
      AND a.attname = 'location'
      AND NOT a.attisdropped
      AND format_type(a.atttypid, a.atttypmod) NOT LIKE '%MultiPolygon%'
  ) THEN
    ALTER TABLE reference.jurisdictions
      ALTER COLUMN location TYPE extensions.geography(MultiPolygon, 4326)
      USING (
        CASE
          WHEN location IS NULL THEN NULL
          ELSE extensions.ST_Multi(location::extensions.geometry)::extensions.geography(MultiPolygon, 4326)
        END
      );
  END IF;
END $$;

ALTER TABLE reference.jurisdictions
  ADD COLUMN IF NOT EXISTS boundary_vintage text,
  ADD COLUMN IF NOT EXISTS legal_system_scope text NOT NULL DEFAULT 'general';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'jurisdictions_legal_system_scope_check'
      AND conrelid = 'reference.jurisdictions'::regclass
  ) THEN
    ALTER TABLE reference.jurisdictions
      ADD CONSTRAINT jurisdictions_legal_system_scope_check
      CHECK (legal_system_scope IN (
        'general',
        'federal_judicial',
        'state_penal',
        'municipal',
        'historical_program',
        'transport_corridor'
      ));
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 2. Sidecar redistribution clearances (never mutates sealed source_policies)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS evidence.source_policy_redistribution_clearances (
  source_policy_id text NOT NULL,
  source_policy_version text NOT NULL,
  bulk_redistribution_status text NOT NULL CHECK (bulk_redistribution_status IN (
    'public_domain_direct',
    'cc_by_open_replication',
    'written_permission_granted',
    'internal_research_only_blocked_public'
  )),
  clearance_basis text NOT NULL CHECK (btrim(clearance_basis) <> ''),
  reviewed_by text NOT NULL CHECK (btrim(reviewed_by) <> ''),
  reviewed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (source_policy_id, source_policy_version),
  FOREIGN KEY (source_policy_id, source_policy_version)
    REFERENCES evidence.source_policies (id, version) ON DELETE CASCADE
);

ALTER TABLE evidence.source_policy_redistribution_clearances ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'evidence'
      AND tablename = 'source_policy_redistribution_clearances'
      AND policyname = 'source_policy_redistribution_clearances_select'
  ) THEN
    CREATE POLICY source_policy_redistribution_clearances_select
      ON evidence.source_policy_redistribution_clearances
      FOR SELECT TO authenticated
      USING (access_control.has_any_role('admin', 'research', 'publication'));
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 3. Measurement regimes & non-breaking statistical_series / observations extensions
-- ---------------------------------------------------------------------------
ALTER TABLE reference.statistical_series
  ADD COLUMN IF NOT EXISTS requires_regime boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS unit_of_analysis text,
  ADD COLUMN IF NOT EXISTS price_basis text,
  ADD COLUMN IF NOT EXISTS system_scope text,
  ADD COLUMN IF NOT EXISTS source_policy_id text,
  ADD COLUMN IF NOT EXISTS source_policy_version text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'statistical_series_geography_type_check'
      AND conrelid = 'reference.statistical_series'::regclass
      AND pg_get_constraintdef(oid) LIKE '%federal_district%'
  ) THEN
    ALTER TABLE reference.statistical_series
      DROP CONSTRAINT IF EXISTS statistical_series_geography_type_check;
    ALTER TABLE reference.statistical_series
      ADD CONSTRAINT statistical_series_geography_type_check
      CHECK (geography_type IN (
        'tract',
        'county',
        'block',
        'blockgroup',
        'address',
        'city',
        'township',
        'municipality',
        'school',
        'facility',
        'federal_district',
        'commuting_zone',
        'cbsa',
        'holc_zone',
        'project_footprint',
        'corridor',
        'state',
        'nation',
        'region'
      ));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'statistical_series_price_basis_check'
      AND conrelid = 'reference.statistical_series'::regclass
  ) THEN
    ALTER TABLE reference.statistical_series
      ADD CONSTRAINT statistical_series_price_basis_check
      CHECK (price_basis IS NULL OR price_basis IN (
        'not_monetary', 'nominal_usd', 'real_2019_usd', 'real_2024_usd', 'real_2025_usd'
      ));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'statistical_series_system_scope_check'
      AND conrelid = 'reference.statistical_series'::regclass
  ) THEN
    ALTER TABLE reference.statistical_series
      ADD CONSTRAINT statistical_series_system_scope_check
      CHECK (system_scope IS NULL OR system_scope IN (
        'not_applicable', 'federal_only', 'state_only', 'combined_federal_state', 'local_jail'
      ));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'statistical_series_source_policy_pair_check'
      AND conrelid = 'reference.statistical_series'::regclass
  ) THEN
    ALTER TABLE reference.statistical_series
      ADD CONSTRAINT statistical_series_source_policy_pair_check
      CHECK ((source_policy_id IS NULL) = (source_policy_version IS NULL));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'statistical_series_source_policy_fkey'
      AND conrelid = 'reference.statistical_series'::regclass
  ) THEN
    ALTER TABLE reference.statistical_series
      ADD CONSTRAINT statistical_series_source_policy_fkey
      FOREIGN KEY (source_policy_id, source_policy_version)
      REFERENCES evidence.source_policies (id, version);
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS reference.measurement_regimes (
  metric_id text NOT NULL REFERENCES reference.statistical_series (metric_id) ON DELETE CASCADE,
  regime_id text NOT NULL CHECK (btrim(regime_id) <> ''),
  race_universe_label text NOT NULL CHECK (race_universe_label IN (
    'all',
    'negro',
    'nonwhite',
    'black',
    'black_alone',
    'black_nh',
    'white',
    'white_nh',
    'hispanic',
    'asian',
    'indigenous',
    'multiracial'
  )),
  valid_from_year integer NOT NULL,
  valid_to_year integer,
  definition_summary text NOT NULL CHECK (btrim(definition_summary) <> ''),
  seam_warning text NOT NULL CHECK (btrim(seam_warning) <> ''),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (metric_id, regime_id),
  CHECK (valid_to_year IS NULL OR valid_to_year >= valid_from_year)
);

ALTER TABLE reference.measurement_regimes ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'reference'
      AND tablename = 'measurement_regimes'
      AND policyname = 'measurement_regimes_select'
  ) THEN
    CREATE POLICY measurement_regimes_select
      ON reference.measurement_regimes
      FOR SELECT TO anon, authenticated
      USING (true);
  END IF;
END $$;

ALTER TABLE reference.statistical_observations
  ADD COLUMN IF NOT EXISTS regime_id text,
  ADD COLUMN IF NOT EXISTS reporting_caveat text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'statistical_observations_status_check'
      AND conrelid = 'reference.statistical_observations'::regclass
      AND pg_get_constraintdef(oid) LIKE '%reconstructed_scholarly%'
  ) THEN
    ALTER TABLE reference.statistical_observations
      DROP CONSTRAINT IF EXISTS statistical_observations_status_check;
    ALTER TABLE reference.statistical_observations
      ADD CONSTRAINT statistical_observations_status_check
      CHECK (status IN ('observed', 'tabulated', 'reconstructed_scholarly'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'statistical_observations_reporting_caveat_check'
      AND conrelid = 'reference.statistical_observations'::regclass
  ) THEN
    ALTER TABLE reference.statistical_observations
      ADD CONSTRAINT statistical_observations_reporting_caveat_check
      CHECK (reporting_caveat IS NULL OR reporting_caveat IN (
        'hispanic_folded_into_race',
        'nonwhite_proxy_for_black',
        'nonblack_proxy_for_white',
        'partial_period_coverage',
        'partial_geographic_coverage',
        'preliminary'
      ));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'statistical_observations_metric_regime_fkey'
      AND conrelid = 'reference.statistical_observations'::regclass
  ) THEN
    ALTER TABLE reference.statistical_observations
      ADD CONSTRAINT statistical_observations_metric_regime_fkey
      FOREIGN KEY (metric_id, regime_id)
      REFERENCES reference.measurement_regimes (metric_id, regime_id);
  END IF;
END $$;

-- Guard against Postgres MATCH SIMPLE skipping composite FK when regime_id IS NULL
-- on series that explicitly require a measurement regime.
CREATE OR REPLACE FUNCTION reference.enforce_series_requires_regime()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO ''
AS $function$
DECLARE
  must_have_regime boolean;
BEGIN
  SELECT s.requires_regime INTO must_have_regime
  FROM reference.statistical_series s
  WHERE s.metric_id = NEW.metric_id;

  IF must_have_regime IS TRUE AND NEW.regime_id IS NULL THEN
    RAISE EXCEPTION 'Series "%" requires a non-null regime_id', NEW.metric_id
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $function$;

CREATE OR REPLACE TRIGGER statistical_observations_require_regime
  BEFORE INSERT OR UPDATE ON reference.statistical_observations
  FOR EACH ROW EXECUTE FUNCTION reference.enforce_series_requires_regime();

-- Keep statistical_observations_select RLS synchronized with widened geography_type values.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'reference'
      AND tablename = 'statistical_observations'
      AND policyname = 'statistical_observations_select'
  ) THEN
    ALTER POLICY statistical_observations_select
      ON reference.statistical_observations
      TO anon, authenticated
      USING (
        EXISTS (
          SELECT 1 FROM reference.statistical_series s
          WHERE s.metric_id = statistical_observations.metric_id
            AND s.geography_type IN (
              'county', 'state', 'nation', 'region', 'federal_district', 'commuting_zone', 'cbsa'
            )
        )
        OR (
          access_control.has_any_role('admin', 'research', 'publication')
          AND EXISTS (
            SELECT 1 FROM reference.statistical_series s
            WHERE s.metric_id = statistical_observations.metric_id
              AND s.geography_type IN (
                'tract', 'block', 'blockgroup', 'address', 'city', 'township', 'municipality',
                'school', 'facility', 'holc_zone', 'project_footprint', 'corridor'
              )
          )
        )
      );
  ELSE
    CREATE POLICY statistical_observations_select
      ON reference.statistical_observations
      FOR SELECT TO anon, authenticated
      USING (
        EXISTS (
          SELECT 1 FROM reference.statistical_series s
          WHERE s.metric_id = statistical_observations.metric_id
            AND s.geography_type IN (
              'county', 'state', 'nation', 'region', 'federal_district', 'commuting_zone', 'cbsa'
            )
        )
        OR (
          access_control.has_any_role('admin', 'research', 'publication')
          AND EXISTS (
            SELECT 1 FROM reference.statistical_series s
            WHERE s.metric_id = statistical_observations.metric_id
              AND s.geography_type IN (
                'tract', 'block', 'blockgroup', 'address', 'city', 'township', 'municipality',
                'school', 'facility', 'holc_zone', 'project_footprint', 'corridor'
              )
          )
        )
      );
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 4. Statutory rule schedules (decoupled from Lives law_applicability) & derived_measurements
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS reference.statutory_rule_schedules (
  id text PRIMARY KEY CHECK (btrim(id) <> ''),
  theme_id text NOT NULL CHECK (btrim(theme_id) <> ''),
  enacting_authority_level text NOT NULL CHECK (enacting_authority_level IN (
    'federal', 'state', 'local', 'constitutional'
  )),
  covered_jurisdiction_id text NOT NULL REFERENCES reference.jurisdictions (id),
  law_entity_id text REFERENCES canonical.entities (id),
  statute_title text NOT NULL CHECK (btrim(statute_title) <> ''),
  statutory_citation text NOT NULL CHECK (btrim(statutory_citation) <> ''),
  in_force_span daterange NOT NULL CHECK (NOT isempty(in_force_span)),
  applies_to_offense_span daterange CHECK (
    applies_to_offense_span IS NULL OR NOT isempty(applies_to_offense_span)
  ),
  bailout_date date,
  applies_to_slices text[] NOT NULL CHECK (cardinality(applies_to_slices) >= 1),
  parameters jsonb NOT NULL DEFAULT '{}'::jsonb,
  source_policy_id text,
  source_policy_version text,
  source text NOT NULL CHECK (btrim(source) <> ''),
  source_url text NOT NULL CHECK (btrim(source_url) <> ''),
  retrieved_at timestamptz NOT NULL,
  content_hash text NOT NULL CHECK (btrim(content_hash) <> ''),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((source_policy_id IS NULL) = (source_policy_version IS NULL)),
  FOREIGN KEY (source_policy_id, source_policy_version)
    REFERENCES evidence.source_policies (id, version)
);

CREATE INDEX IF NOT EXISTS statutory_rule_schedules_jurisdiction_idx
  ON reference.statutory_rule_schedules (covered_jurisdiction_id, theme_id);

ALTER TABLE reference.statutory_rule_schedules ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'reference'
      AND tablename = 'statutory_rule_schedules'
      AND policyname = 'statutory_rule_schedules_select_staff'
  ) THEN
    CREATE POLICY statutory_rule_schedules_select_staff
      ON reference.statutory_rule_schedules
      FOR SELECT TO authenticated
      USING (access_control.has_any_role('admin', 'research', 'publication'));
  END IF;
END $$;

ALTER TABLE reference.derived_measurements
  ADD COLUMN IF NOT EXISTS statutory_schedule_id text REFERENCES reference.statutory_rule_schedules (id),
  ADD COLUMN IF NOT EXISTS statutory_citation text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'derived_measurements_status_check'
      AND conrelid = 'reference.derived_measurements'::regclass
      AND pg_get_constraintdef(oid) LIKE '%statutory_rule%'
  ) THEN
    ALTER TABLE reference.derived_measurements
      DROP CONSTRAINT IF EXISTS derived_measurements_status_check;
    ALTER TABLE reference.derived_measurements
      ADD CONSTRAINT derived_measurements_status_check
      CHECK (status IN ('derived', 'modeled', 'statutory_rule'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'derived_measurements_inputs_or_statute_check'
      AND conrelid = 'reference.derived_measurements'::regclass
  ) THEN
    ALTER TABLE reference.derived_measurements
      ADD CONSTRAINT derived_measurements_inputs_or_statute_check
      CHECK (
        (
          status = 'statutory_rule'
          AND (
            statutory_schedule_id IS NOT NULL
            OR (statutory_citation IS NOT NULL AND btrim(statutory_citation) <> '')
            OR cardinality(input_observation_ids) >= 1
          )
        )
        OR (
          status IN ('derived', 'modeled')
          AND cardinality(input_observation_ids) >= 1
        )
      );
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 5. Stratified observations (Postgres 17 UNIQUE NULLS NOT DISTINCT + n >= 10 suppression)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS reference.stratified_observations (
  id text PRIMARY KEY CHECK (btrim(id) <> ''),
  metric_id text NOT NULL REFERENCES reference.statistical_series (metric_id),
  regime_id text NOT NULL,
  jurisdiction_id text REFERENCES reference.jurisdictions (id),
  subject_entity_id text REFERENCES canonical.entities (id),
  boundary_version text NOT NULL CHECK (btrim(boundary_version) <> ''),
  reference_period text NOT NULL CHECK (btrim(reference_period) <> ''),
  dataset_vintage text NOT NULL CHECK (btrim(dataset_vintage) <> ''),
  race_ethnicity_slice text,
  stratum_key text NOT NULL CHECK (btrim(stratum_key) <> ''),
  strata jsonb NOT NULL DEFAULT '{}'::jsonb,
  estimate double precision,
  margin_of_error double precision,
  cell_count integer CHECK (cell_count IS NULL OR cell_count >= 0),
  suppression_status text NOT NULL DEFAULT 'published' CHECK (suppression_status IN (
    'published', 'suppressed_small_cell', 'withheld_by_custodian'
  )),
  status text NOT NULL CHECK (status IN ('observed', 'tabulated', 'reconstructed_scholarly')),
  reporting_caveat text CHECK (reporting_caveat IS NULL OR reporting_caveat IN (
    'hispanic_folded_into_race',
    'nonwhite_proxy_for_black',
    'nonblack_proxy_for_white',
    'partial_period_coverage',
    'partial_geographic_coverage',
    'preliminary'
  )),
  source_policy_id text,
  source_policy_version text,
  source text NOT NULL CHECK (btrim(source) <> ''),
  source_url text NOT NULL CHECK (btrim(source_url) <> ''),
  retrieved_at timestamptz NOT NULL,
  content_hash text NOT NULL CHECK (btrim(content_hash) <> ''),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (num_nonnulls(jurisdiction_id, subject_entity_id) >= 1),
  CHECK (
    (suppression_status = 'published' AND estimate IS NOT NULL AND (cell_count IS NULL OR cell_count >= 10))
    OR (suppression_status <> 'published' AND estimate IS NULL)
  ),
  CHECK ((source_policy_id IS NULL) = (source_policy_version IS NULL)),
  FOREIGN KEY (metric_id, regime_id)
    REFERENCES reference.measurement_regimes (metric_id, regime_id),
  FOREIGN KEY (source_policy_id, source_policy_version)
    REFERENCES evidence.source_policies (id, version),
  UNIQUE NULLS NOT DISTINCT (
    metric_id,
    regime_id,
    jurisdiction_id,
    subject_entity_id,
    reference_period,
    boundary_version,
    race_ethnicity_slice,
    stratum_key
  )
);

CREATE INDEX IF NOT EXISTS stratified_observations_metric_period_idx
  ON reference.stratified_observations (metric_id, regime_id, reference_period);

ALTER TABLE reference.stratified_observations ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'reference'
      AND tablename = 'stratified_observations'
      AND policyname = 'stratified_observations_select_staff'
  ) THEN
    CREATE POLICY stratified_observations_select_staff
      ON reference.stratified_observations
      FOR SELECT TO authenticated
      USING (access_control.has_any_role('admin', 'research', 'publication'));
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 6. Bilateral statistical flows (permits origin = destination for birth_residence_stock stayers)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS reference.statistical_flows (
  id text PRIMARY KEY CHECK (btrim(id) <> ''),
  metric_id text NOT NULL REFERENCES reference.statistical_series (metric_id),
  regime_id text NOT NULL,
  origin_jurisdiction_id text NOT NULL REFERENCES reference.jurisdictions (id),
  destination_jurisdiction_id text NOT NULL REFERENCES reference.jurisdictions (id),
  observation_date_or_span text NOT NULL CHECK (btrim(observation_date_or_span) <> ''),
  year_start integer NOT NULL,
  year_end integer NOT NULL,
  race_universe_label text NOT NULL CHECK (race_universe_label IN (
    'all', 'negro', 'nonwhite', 'black', 'black_alone', 'black_nh', 'white', 'white_nh', 'hispanic'
  )),
  flow_kind text NOT NULL CHECK (flow_kind IN (
    'birth_residence_stock',
    'intercensal_net_survival',
    'intercensal_gross_flow',
    'project_displacement_flow',
    'forced_arrival_flow'
  )),
  estimate double precision NOT NULL,
  margin_of_error double precision,
  status text NOT NULL CHECK (status IN ('observed', 'tabulated', 'reconstructed_scholarly', 'modeled')),
  source_policy_id text,
  source_policy_version text,
  source text NOT NULL CHECK (btrim(source) <> ''),
  source_url text NOT NULL CHECK (btrim(source_url) <> ''),
  retrieved_at timestamptz NOT NULL,
  content_hash text NOT NULL CHECK (btrim(content_hash) <> ''),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (year_end >= year_start),
  CHECK (flow_kind = 'birth_residence_stock' OR origin_jurisdiction_id <> destination_jurisdiction_id),
  CHECK ((source_policy_id IS NULL) = (source_policy_version IS NULL)),
  FOREIGN KEY (metric_id, regime_id)
    REFERENCES reference.measurement_regimes (metric_id, regime_id),
  FOREIGN KEY (source_policy_id, source_policy_version)
    REFERENCES evidence.source_policies (id, version),
  UNIQUE (
    metric_id,
    regime_id,
    origin_jurisdiction_id,
    destination_jurisdiction_id,
    observation_date_or_span,
    race_universe_label,
    flow_kind
  )
);

CREATE INDEX IF NOT EXISTS statistical_flows_origin_dest_idx
  ON reference.statistical_flows (origin_jurisdiction_id, destination_jurisdiction_id, year_start);

ALTER TABLE reference.statistical_flows ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'reference'
      AND tablename = 'statistical_flows'
      AND policyname = 'statistical_flows_select_staff'
  ) THEN
    CREATE POLICY statistical_flows_select_staff
      ON reference.statistical_flows
      FOR SELECT TO authenticated
      USING (access_control.has_any_role('admin', 'research', 'publication'));
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 7. Direct single-hop jurisdiction crosswalks (with unmapped_fraction)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS reference.jurisdiction_crosswalks (
  id text PRIMARY KEY CHECK (btrim(id) <> ''),
  from_jurisdiction_id text NOT NULL REFERENCES reference.jurisdictions (id),
  from_vintage text NOT NULL CHECK (btrim(from_vintage) <> ''),
  to_jurisdiction_id text NOT NULL REFERENCES reference.jurisdictions (id),
  to_vintage text NOT NULL CHECK (btrim(to_vintage) <> ''),
  relation_kind text NOT NULL CHECK (relation_kind IN (
    'within', 'coterminous', 'overlaps', 'vintage_successor'
  )),
  valid_from_year integer,
  valid_to_year integer,
  allocation_basis text NOT NULL CHECK (allocation_basis IN (
    'exact_containment',
    'land_area_only',
    'contemporaneous_enumeration_weighted',
    'census_block_pop_weighted',
    'census_block_housing_weighted'
  )),
  weight_from_in_to double precision CHECK (
    weight_from_in_to IS NULL OR (weight_from_in_to >= 0.0 AND weight_from_in_to <= 1.0)
  ),
  weight_to_in_from double precision CHECK (
    weight_to_in_from IS NULL OR (weight_to_in_from >= 0.0 AND weight_to_in_from <= 1.0)
  ),
  coverage_fraction double precision CHECK (
    coverage_fraction IS NULL OR (coverage_fraction >= 0.0 AND coverage_fraction <= 1.0)
  ),
  unmapped_fraction double precision GENERATED ALWAYS AS (
    CASE WHEN coverage_fraction IS NULL THEN NULL ELSE GREATEST(0.0, 1.0 - coverage_fraction) END
  ) STORED,
  source text NOT NULL CHECK (btrim(source) <> ''),
  source_url text NOT NULL CHECK (btrim(source_url) <> ''),
  retrieved_at timestamptz NOT NULL,
  content_hash text NOT NULL CHECK (btrim(content_hash) <> ''),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (
    NOT (from_jurisdiction_id = to_jurisdiction_id AND from_vintage = to_vintage)
  ),
  CHECK (valid_to_year IS NULL OR valid_from_year IS NULL OR valid_to_year >= valid_from_year),
  -- Never weight pre-1970 polygons by modern 2020 housing counts (erases razed Grade D blocks)
  CHECK (
    NOT (
      allocation_basis = 'census_block_housing_weighted'
      AND from_vintage ~ '^(17|18|19[0-6])[0-9]'
    )
  )
);

CREATE INDEX IF NOT EXISTS jurisdiction_crosswalks_from_idx
  ON reference.jurisdiction_crosswalks (from_jurisdiction_id, from_vintage, relation_kind);

CREATE INDEX IF NOT EXISTS jurisdiction_crosswalks_to_idx
  ON reference.jurisdiction_crosswalks (to_jurisdiction_id, to_vintage, relation_kind);

ALTER TABLE reference.jurisdiction_crosswalks ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'reference'
      AND tablename = 'jurisdiction_crosswalks'
      AND policyname = 'jurisdiction_crosswalks_select_staff'
  ) THEN
    CREATE POLICY jurisdiction_crosswalks_select_staff
      ON reference.jurisdiction_crosswalks
      FOR SELECT TO authenticated
      USING (access_control.has_any_role('admin', 'research', 'publication'));
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 8. Empirical study findings & study relations (scope-locked, claim-anchored)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS reference.study_findings (
  id text PRIMARY KEY CHECK (btrim(id) <> ''),
  doi text NOT NULL CHECK (btrim(doi) <> ''),
  citation_short text NOT NULL CHECK (btrim(citation_short) <> ''),
  title text NOT NULL CHECK (btrim(title) <> ''),
  authors text[] NOT NULL CHECK (cardinality(authors) >= 1),
  publication_year integer NOT NULL CHECK (publication_year BETWEEN 1800 AND 2100),
  venue text NOT NULL CHECK (btrim(venue) <> ''),
  identification_strategy text NOT NULL CHECK (identification_strategy IN (
    'boundary_discontinuity',
    'difference_in_differences',
    'instrumental_variables',
    'regression_discontinuity_bunching',
    'natural_experiment',
    'historical_reconstruction',
    'descriptive_decomposition'
  )),
  estimand_type text NOT NULL CHECK (estimand_type IN (
    'ATE',
    'ATT',
    'LATE',
    'local_RDD',
    'bunching_excess',
    'historical_reconstruction',
    'descriptive_decomposition'
  )),
  clears_causal_gate boolean NOT NULL DEFAULT false,
  causal_claim_id text REFERENCES canonical.claims (id),
  estimation_geography_kind text NOT NULL CHECK (estimation_geography_kind IN (
    'nation', 'region', 'state', 'commuting_zone', 'cbsa', 'federal_district', 'county',
    'city', 'tract', 'border_band', 'statutory_threshold_window'
  )),
  in_sample_count integer CHECK (in_sample_count IS NULL OR in_sample_count >= 1),
  in_sample_jurisdiction_ids text[] NOT NULL DEFAULT '{}',
  treatment_summary text NOT NULL CHECK (btrim(treatment_summary) <> ''),
  treatment_window text NOT NULL CHECK (btrim(treatment_window) <> ''),
  outcome_window text NOT NULL CHECK (btrim(outcome_window) <> ''),
  outcome_metric_id text REFERENCES reference.statistical_series (metric_id),
  effect_estimate double precision,
  effect_unit text,
  ci_lower double precision,
  ci_upper double precision,
  sample_universe text NOT NULL CHECK (btrim(sample_universe) <> ''),
  limitations text[] NOT NULL CHECK (cardinality(limitations) >= 1),
  rival_context_note text NOT NULL CHECK (length(btrim(rival_context_note)) >= 15),
  source_policy_id text,
  source_policy_version text,
  source_url text NOT NULL CHECK (btrim(source_url) <> ''),
  retrieved_at timestamptz NOT NULL,
  content_hash text NOT NULL CHECK (btrim(content_hash) <> ''),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (
    NOT clears_causal_gate
    OR (
      causal_claim_id IS NOT NULL
      AND identification_strategy IN (
        'boundary_discontinuity',
        'difference_in_differences',
        'instrumental_variables',
        'regression_discontinuity_bunching',
        'natural_experiment'
      )
    )
  ),
  CHECK (ci_lower IS NULL OR ci_upper IS NULL OR ci_upper >= ci_lower),
  CHECK ((source_policy_id IS NULL) = (source_policy_version IS NULL)),
  FOREIGN KEY (source_policy_id, source_policy_version)
    REFERENCES evidence.source_policies (id, version)
);

CREATE TABLE IF NOT EXISTS reference.study_relations (
  finding_id text NOT NULL REFERENCES reference.study_findings (id) ON DELETE CASCADE,
  related_finding_id text NOT NULL REFERENCES reference.study_findings (id) ON DELETE CASCADE,
  relation_type text NOT NULL CHECK (relation_type IN (
    'competing_estimate_same_estimand',
    'complementary_outcome_channel',
    'scope_boundary',
    'null_replication'
  )),
  summary_note text NOT NULL CHECK (btrim(summary_note) <> ''),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (finding_id, related_finding_id),
  CHECK (finding_id <> related_finding_id)
);

ALTER TABLE reference.study_findings ENABLE ROW LEVEL SECURITY;
ALTER TABLE reference.study_relations ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'reference'
      AND tablename = 'study_findings'
      AND policyname = 'study_findings_select_staff'
  ) THEN
    CREATE POLICY study_findings_select_staff
      ON reference.study_findings
      FOR SELECT TO authenticated
      USING (access_control.has_any_role('admin', 'research', 'publication'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'reference'
      AND tablename = 'study_relations'
      AND policyname = 'study_relations_select_staff'
  ) THEN
    CREATE POLICY study_relations_select_staff
      ON reference.study_relations
      FOR SELECT TO authenticated
      USING (access_control.has_any_role('admin', 'research', 'publication'));
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 9. Authoring exhibits & Exclusive-Arc bindings
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS reference.evidence_exhibits (
  id text PRIMARY KEY CHECK (btrim(id) <> ''),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  theme_id text NOT NULL CHECK (btrim(theme_id) <> ''),
  title text NOT NULL CHECK (btrim(title) <> ''),
  method_stance text NOT NULL CHECK (method_stance IN (
    'juxtaposition', 'statutory_vs_observed', 'gated_causal_claim'
  )),
  disclaimer_key text NOT NULL DEFAULT 'juxtaposition-v1' CHECK (btrim(disclaimer_key) <> ''),
  synthesis_summary text NOT NULL DEFAULT '',
  coverage_manifest jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'review', 'published')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS reference.evidence_exhibit_bindings (
  id text PRIMARY KEY CHECK (btrim(id) <> ''),
  exhibit_id text NOT NULL REFERENCES reference.evidence_exhibits (id) ON DELETE CASCADE,
  epistemic_role text NOT NULL CHECK (epistemic_role IN (
    'heritage_anchor',
    'enacted_by',
    'administered_by',
    'origin',
    'infrastructure_context',
    'destination',
    'primary_statute',
    'comparator_statute',
    'pre_trend_baseline',
    'observed_outcome',
    'reconstructed_outcome',
    'derived_rule_calculation',
    'system_scale_boundary',
    'causal_identification',
    'competing_explanation',
    'complementary_channel',
    'environmental_exposure'
  )),
  -- Exclusive-Arc foreign keys: exactly one target must be non-null.
  entity_id text REFERENCES canonical.entities (id),
  claim_id text REFERENCES canonical.claims (id),
  jurisdiction_id text REFERENCES reference.jurisdictions (id),
  observation_id text REFERENCES reference.statistical_observations (id),
  stratified_observation_id text REFERENCES reference.stratified_observations (id),
  flow_id text REFERENCES reference.statistical_flows (id),
  statutory_schedule_id text REFERENCES reference.statutory_rule_schedules (id),
  derived_measurement_id text REFERENCES reference.derived_measurements (id),
  study_finding_id text REFERENCES reference.study_findings (id),
  role_note text NOT NULL CHECK (btrim(role_note) <> ''),
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (
    num_nonnulls(
      entity_id,
      claim_id,
      jurisdiction_id,
      observation_id,
      stratified_observation_id,
      flow_id,
      statutory_schedule_id,
      derived_measurement_id,
      study_finding_id
    ) = 1
  )
);

CREATE INDEX IF NOT EXISTS evidence_exhibit_bindings_exhibit_idx
  ON reference.evidence_exhibit_bindings (exhibit_id, display_order);

CREATE INDEX IF NOT EXISTS evidence_exhibit_bindings_entity_idx
  ON reference.evidence_exhibit_bindings (entity_id)
  WHERE entity_id IS NOT NULL;

CREATE OR REPLACE FUNCTION reference.enforce_exhibit_causal_binding()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO ''
AS $function$
DECLARE
  study_cleared boolean;
BEGIN
  IF NEW.epistemic_role = 'causal_identification' THEN
    IF NEW.study_finding_id IS NULL THEN
      RAISE EXCEPTION 'causal_identification binding must target a study_finding_id'
        USING ERRCODE = '23514';
    END IF;
    SELECT clears_causal_gate INTO study_cleared
    FROM reference.study_findings
    WHERE id = NEW.study_finding_id;
    IF study_cleared IS NOT TRUE THEN
      RAISE EXCEPTION 'Study "%" does not clear the quasi-experimental causal gate', NEW.study_finding_id
        USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END $function$;

CREATE OR REPLACE TRIGGER evidence_exhibit_bindings_causal_gate
  BEFORE INSERT OR UPDATE ON reference.evidence_exhibit_bindings
  FOR EACH ROW EXECUTE FUNCTION reference.enforce_exhibit_causal_binding();

ALTER TABLE reference.evidence_exhibits ENABLE ROW LEVEL SECURITY;
ALTER TABLE reference.evidence_exhibit_bindings ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'reference'
      AND tablename = 'evidence_exhibits'
      AND policyname = 'evidence_exhibits_select_staff'
  ) THEN
    CREATE POLICY evidence_exhibits_select_staff
      ON reference.evidence_exhibits
      FOR SELECT TO authenticated
      USING (access_control.has_any_role('admin', 'research', 'publication'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'reference'
      AND tablename = 'evidence_exhibit_bindings'
      AND policyname = 'evidence_exhibit_bindings_select_staff'
  ) THEN
    CREATE POLICY evidence_exhibit_bindings_select_staff
      ON reference.evidence_exhibit_bindings
      FOR SELECT TO authenticated
      USING (access_control.has_any_role('admin', 'research', 'publication'));
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 10. Content-addressed published blobs (O(1) across copyRelease()) & release pointers
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS published.evidence_artifact_blobs (
  content_hash text PRIMARY KEY CHECK (content_hash ~ '^[a-f0-9]{64}$'),
  payload jsonb NOT NULL,
  uncompressed_bytes integer NOT NULL CHECK (uncompressed_bytes > 0 AND uncompressed_bytes <= 256000),
  source_policy_keys jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(source_policy_keys) = 'array'),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION published.verify_evidence_blob_redistribution_and_size()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO ''
AS $function$
DECLARE
  measured_bytes integer;
  policy_entry jsonb;
  p_id text;
  p_ver text;
  clearance text;
BEGIN
  measured_bytes := octet_length(NEW.payload::text);
  IF measured_bytes > 256000 THEN
    RAISE EXCEPTION 'Evidence artifact blob exceeds 256,000 uncompressed UTF-8 byte ceiling (% bytes)', measured_bytes
      USING ERRCODE = '23514';
  END IF;
  NEW.uncompressed_bytes := GREATEST(NEW.uncompressed_bytes, measured_bytes);
  IF NEW.uncompressed_bytes > 256000 THEN
    RAISE EXCEPTION 'Evidence artifact blob uncompressed_bytes (%) exceeds 256,000 ceiling', NEW.uncompressed_bytes
      USING ERRCODE = '23514';
  END IF;

  FOR policy_entry IN SELECT jsonb_array_elements(NEW.source_policy_keys) LOOP
    p_id := policy_entry->>'id';
    p_ver := policy_entry->>'version';
    IF p_id IS NULL OR p_ver IS NULL THEN
      RAISE EXCEPTION 'Each source_policy_keys entry must carry "id" and "version"'
        USING ERRCODE = '23514';
    END IF;
    SELECT c.bulk_redistribution_status INTO clearance
    FROM evidence.source_policy_redistribution_clearances c
    WHERE c.source_policy_id = p_id AND c.source_policy_version = p_ver;

    IF clearance IS NULL OR clearance NOT IN (
      'public_domain_direct', 'cc_by_open_replication', 'written_permission_granted'
    ) THEN
      RAISE EXCEPTION 'Source policy "%@%" lacks public bulk redistribution clearance (status=%)'
        , p_id, p_ver, COALESCE(clearance, 'unregistered')
        USING ERRCODE = '23514';
    END IF;
  END LOOP;

  RETURN NEW;
END $function$;

CREATE OR REPLACE TRIGGER evidence_artifact_blobs_validate
  BEFORE INSERT ON published.evidence_artifact_blobs
  FOR EACH ROW EXECUTE FUNCTION published.verify_evidence_blob_redistribution_and_size();

CREATE OR REPLACE FUNCTION published.prevent_evidence_publication_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO ''
AS $function$
BEGIN
  RAISE EXCEPTION 'Published evidence artifacts and release pointers are immutable';
END $function$;

CREATE OR REPLACE TRIGGER evidence_artifact_blobs_immutable
  BEFORE UPDATE OR DELETE ON published.evidence_artifact_blobs
  FOR EACH ROW EXECUTE FUNCTION published.prevent_evidence_publication_mutation();

CREATE TABLE IF NOT EXISTS published.release_evidence_exhibits (
  release_id text NOT NULL REFERENCES publication.releases (id),
  exhibit_id text NOT NULL CHECK (btrim(exhibit_id) <> ''),
  slug text NOT NULL CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  theme_id text NOT NULL CHECK (btrim(theme_id) <> ''),
  content_hash text NOT NULL REFERENCES published.evidence_artifact_blobs (content_hash),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (release_id, exhibit_id),
  UNIQUE (release_id, slug)
);

CREATE INDEX IF NOT EXISTS release_evidence_exhibits_theme_idx
  ON published.release_evidence_exhibits (release_id, theme_id);

CREATE OR REPLACE TRIGGER release_evidence_exhibits_immutable
  BEFORE UPDATE OR DELETE ON published.release_evidence_exhibits
  FOR EACH ROW EXECUTE FUNCTION published.prevent_evidence_publication_mutation();

ALTER TABLE published.evidence_artifact_blobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE published.release_evidence_exhibits ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'published'
      AND tablename = 'release_evidence_exhibits'
      AND policyname = 'release_evidence_exhibits_select_active'
  ) THEN
    CREATE POLICY release_evidence_exhibits_select_active
      ON published.release_evidence_exhibits
      FOR SELECT TO anon, authenticated
      USING (
        release_id = (SELECT release_id FROM published.active_release WHERE id = 'active')
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'published'
      AND tablename = 'evidence_artifact_blobs'
      AND policyname = 'evidence_artifact_blobs_select_active'
  ) THEN
    CREATE POLICY evidence_artifact_blobs_select_active
      ON published.evidence_artifact_blobs
      FOR SELECT TO anon, authenticated
      USING (
        EXISTS (
          SELECT 1
          FROM published.release_evidence_exhibits re
          WHERE re.content_hash = evidence_artifact_blobs.content_hash
            AND re.release_id = (SELECT release_id FROM published.active_release WHERE id = 'active')
        )
      );
  END IF;
END $$;

-- Least-privilege role grants: web_public reads active release pointers & blobs;
-- research_worker reads/stages authoring tables; UPDATE/DELETE revoked on published tables.
REVOKE UPDATE, DELETE ON published.evidence_artifact_blobs,
                         published.release_evidence_exhibits
  FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'web_public') THEN
    EXECUTE 'GRANT USAGE ON SCHEMA published, reference TO web_public';
    EXECUTE 'GRANT SELECT ON published.evidence_artifact_blobs, published.release_evidence_exhibits, reference.measurement_regimes TO web_public';
    EXECUTE 'REVOKE UPDATE, DELETE ON published.evidence_artifact_blobs, published.release_evidence_exhibits FROM web_public';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'admin_app') THEN
    EXECUTE 'REVOKE UPDATE, DELETE ON published.evidence_artifact_blobs, published.release_evidence_exhibits FROM admin_app';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'research_worker') THEN
    EXECUTE 'GRANT USAGE ON SCHEMA reference, evidence TO research_worker';
    EXECUTE 'GRANT SELECT ON evidence.source_policy_redistribution_clearances TO research_worker';
    EXECUTE 'GRANT SELECT, INSERT, UPDATE ON reference.measurement_regimes, reference.statutory_rule_schedules, reference.stratified_observations, reference.statistical_flows, reference.jurisdiction_crosswalks, reference.study_findings, reference.study_relations, reference.evidence_exhibits, reference.evidence_exhibit_bindings TO research_worker';
  END IF;
END $$;

GRANT SELECT ON reference.measurement_regimes,
                published.evidence_artifact_blobs,
                published.release_evidence_exhibits
  TO anon, authenticated;
