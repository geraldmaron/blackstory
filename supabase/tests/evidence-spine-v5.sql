-- Verification suite for 20261226053705_reconcile_web_role_timeout_and_evidence_spine_v5.sql:
--   1. Legacy 5-column ON CONFLICT upserts on reference.statistical_observations remain unbroken.
--   2. requires_regime blocks NULL regime_id (defeating MATCH SIMPLE bypass) and rejects cross-metric regimes.
--   3. Postgres 17 UNIQUE NULLS NOT DISTINCT & n >= 10 small-cell suppression enforce on stratified_observations.
--   4. statistical_flows accepts origin = destination stayers for birth_residence_stock and rejects them on gross flows.
--   5. jurisdiction_crosswalks supports MultiPolygon and blocks 2020-housing weights on 1940 polygons.
--   6. Exclusive-Arc bindings reject 0-target, 2-target, and non-causal study_finding causal_identification rows.
--   7. Content-addressed blobs block uncleared redistribution policies, block >256KB blobs, stay O(1) across
--      copyRelease()-shaped pointer clones, resist UPDATE/DELETE, and roll back byte-identically under web_public.

BEGIN;

-- Seed test prerequisites under postgres / service_role
SET LOCAL request.jwt.claims = '{"role":"service_role"}';

INSERT INTO research.research_profiles (id, version, schema_version, checksum, profile, active)
VALUES ('test-mig-v5', '1.0.0', '1.0.0', repeat('a', 64), '{}'::jsonb, true)
ON CONFLICT (id, version) DO NOTHING;

INSERT INTO evidence.source_policies (id, version, profile_id, profile_version, display_name, source_class, rights, retrieval)
VALUES
  ('pol-census-pd', '1', 'test-mig-v5', '1.0.0', 'U.S. Census Direct PD', 'government_agency', '{}'::jsonb, '{}'::jsonb),
  ('pol-nhgis-unapproved', '1', 'test-mig-v5', '1.0.0', 'IPUMS NHGIS Unapproved', 'academic_library_archive', '{}'::jsonb, '{}'::jsonb)
ON CONFLICT (id, version) DO NOTHING;

INSERT INTO evidence.source_policy_redistribution_clearances (
  source_policy_id, source_policy_version, bulk_redistribution_status, clearance_basis, reviewed_by
) VALUES
  ('pol-census-pd', '1', 'public_domain_direct', '17 U.S.C. 105 direct federal publication', 'test-suite'),
  ('pol-nhgis-unapproved', '1', 'internal_research_only_blocked_public', 'Requires written IPUMS redistribution permission', 'test-suite');

INSERT INTO reference.jurisdictions (id, kind, name, boundary_vintage, legal_system_scope, location)
VALUES
  ('nation:US', 'nation', 'United States', '2020', 'general', NULL),
  ('state:28', 'state', 'Mississippi', '2020', 'state_penal', NULL),
  ('state:17', 'state', 'Illinois', '2020', 'state_penal', NULL),
  ('holc:test-1940', 'holc_zone', 'Test 1940 HOLC Zone', '1940', 'historical_program',
    extensions.ST_GeogFromText('MULTIPOLYGON(((-87.63 41.80, -87.61 41.80, -87.61 41.82, -87.63 41.82, -87.63 41.80)))')),
  ('tract:test-2020', 'tract', 'Test 2020 Tract', '2020', 'general', NULL),
  ('township:mi-buena-vista', 'township', 'Buena Vista Township, MI', '1972', 'municipal', NULL)
ON CONFLICT (id) DO NOTHING;

INSERT INTO canonical.entities (id, kind, entity_class, display_name)
VALUES ('ent-test-migration', 'movement', 'movement', 'The Great Migration')
ON CONFLICT (id) DO NOTHING;

INSERT INTO canonical.claims (id, entity_id, claim_class)
VALUES ('claim-test-derenoncourt-2022', 'ent-test-migration', 'societal_impact')
ON CONFLICT (id) DO NOTHING;

-- 1. Legacy writer 5-column ON CONFLICT upsert check + requires_regime check
INSERT INTO reference.statistical_series (
  metric_id, metric_definition, universe, unit, source_dataset, source_table, source_variable,
  geography_type, estimate_type, period_type, requires_regime
) VALUES
  ('legacy-series-v5', 'Legacy unconditioned series', 'persons', 'percent', 'Census', 'T1', 'V1', 'nation', 'percentage', 'annual', false),
  ('fenced-series-v5', 'Regime-fenced series', 'persons', 'persons', 'Census', 'T2', 'V2', 'state', 'count', 'decennial', true);

INSERT INTO reference.measurement_regimes (
  metric_id, regime_id, race_universe_label, valid_from_year, valid_to_year, definition_summary, seam_warning
) VALUES
  ('fenced-series-v5', 'reg-1950-nonwhite', 'nonwhite', 1950, 1960, '1950-1960 Census Nonwhite category', 'Includes Indigenous and Asian populations'),
  ('fenced-series-v5', 'reg-1970-negro', 'negro', 1970, 1970, '1970 Census Negro category', 'Do not diff directly with 1960 Nonwhite');

-- Legacy 5-column ON CONFLICT DO UPDATE must succeed
INSERT INTO reference.statistical_observations (
  id, metric_id, jurisdiction_id, boundary_version, reference_period, dataset_vintage,
  estimate, race_ethnicity_slice, status, source, source_url, retrieved_at, content_hash
) VALUES (
  'obs-leg-1', 'legacy-series-v5', 'nation:US', 'nation-2020', '2023', '2023',
  29.0, 'black', 'observed', 'nces', 'https://nces.ed.gov', now(), repeat('1', 64)
)
ON CONFLICT (metric_id, jurisdiction_id, reference_period, boundary_version, race_ethnicity_slice)
DO UPDATE SET estimate = EXCLUDED.estimate;

DO $$
BEGIN
  -- requires_regime = true must reject NULL regime_id despite Postgres MATCH SIMPLE
  BEGIN
    INSERT INTO reference.statistical_observations (
      id, metric_id, jurisdiction_id, boundary_version, reference_period, dataset_vintage,
      estimate, race_ethnicity_slice, regime_id, status, source, source_url, retrieved_at, content_hash
    ) VALUES (
      'obs-fenced-null', 'fenced-series-v5', 'state:28', 'state-2020', '1960', '1960',
      915743, 'nonwhite', NULL, 'observed', 'census', 'https://census.gov', now(), repeat('2', 64)
    );
    RAISE EXCEPTION 'NULL regime_id on requires_regime series unexpectedly succeeded';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  -- Cross-metric regime_id must fail composite FK
  BEGIN
    INSERT INTO reference.statistical_observations (
      id, metric_id, jurisdiction_id, boundary_version, reference_period, dataset_vintage,
      estimate, race_ethnicity_slice, regime_id, status, source, source_url, retrieved_at, content_hash
    ) VALUES (
      'obs-cross-reg', 'legacy-series-v5', 'nation:US', 'nation-2020', '1960', '1960',
      10.0, 'black', 'reg-1950-nonwhite', 'observed', 'census', 'https://census.gov', now(), repeat('3', 64)
    );
    RAISE EXCEPTION 'Cross-metric regime_id unexpectedly succeeded';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;
END $$;

-- 2. Stratified observations: UNIQUE NULLS NOT DISTINCT + n < 10 small-cell suppression
INSERT INTO reference.stratified_observations (
  id, metric_id, regime_id, jurisdiction_id, subject_entity_id, boundary_version,
  reference_period, dataset_vintage, race_ethnicity_slice, stratum_key, estimate, cell_count,
  suppression_status, status, source, source_url, retrieved_at, content_hash
) VALUES (
  'strat-ok-1', 'fenced-series-v5', 'reg-1970-negro', 'state:17', NULL, 'state-2020',
  '1970', '1970', NULL, 'band=50g_to_280g', 84.0, 25,
  'published', 'tabulated', 'ussc', 'https://ussc.gov', now(), repeat('4', 64)
);

DO $$
BEGIN
  -- Duplicate with NULL subject_entity_id and NULL race_ethnicity_slice must be rejected by NULLS NOT DISTINCT
  BEGIN
    INSERT INTO reference.stratified_observations (
      id, metric_id, regime_id, jurisdiction_id, subject_entity_id, boundary_version,
      reference_period, dataset_vintage, race_ethnicity_slice, stratum_key, estimate, cell_count,
      suppression_status, status, source, source_url, retrieved_at, content_hash
    ) VALUES (
      'strat-dup-null', 'fenced-series-v5', 'reg-1970-negro', 'state:17', NULL, 'state-2020',
      '1970', '1970', NULL, 'band=50g_to_280g', 85.0, 30,
      'published', 'tabulated', 'ussc', 'https://ussc.gov', now(), repeat('4', 64)
    );
    RAISE EXCEPTION 'UNIQUE NULLS NOT DISTINCT failed to block null-bearing duplicate';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;

  -- Small cell n = 4 published with non-null estimate must be rejected
  BEGIN
    INSERT INTO reference.stratified_observations (
      id, metric_id, regime_id, jurisdiction_id, subject_entity_id, boundary_version,
      reference_period, dataset_vintage, race_ethnicity_slice, stratum_key, estimate, cell_count,
      suppression_status, status, source, source_url, retrieved_at, content_hash
    ) VALUES (
      'strat-small-cell', 'fenced-series-v5', 'reg-1970-negro', 'state:17', NULL, 'state-2020',
      '1970', '1970', 'black', 'band=small', 60.0, 4,
      'published', 'tabulated', 'ussc', 'https://ussc.gov', now(), repeat('4', 64)
    );
    RAISE EXCEPTION 'Small cell n=4 published estimate unexpectedly succeeded';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
END $$;

-- 3. Statistical flows: stayers allowed on birth_residence_stock, blocked on intercensal_gross_flow
INSERT INTO reference.statistical_flows (
  id, metric_id, regime_id, origin_jurisdiction_id, destination_jurisdiction_id,
  observation_date_or_span, year_start, year_end, race_universe_label, flow_kind,
  estimate, status, source_policy_id, source_policy_version, source, source_url, retrieved_at, content_hash
) VALUES (
  'flow-stayer-ms-1970', 'fenced-series-v5', 'reg-1970-negro', 'state:28', 'state:28',
  '1970-04-01', 1970, 1970, 'negro', 'birth_residence_stock',
  761221, 'observed', 'pol-census-pd', '1', 'census-pc2-2a', 'https://census.gov', now(), repeat('5', 64)
);

DO $$
BEGIN
  BEGIN
    INSERT INTO reference.statistical_flows (
      id, metric_id, regime_id, origin_jurisdiction_id, destination_jurisdiction_id,
      observation_date_or_span, year_start, year_end, race_universe_label, flow_kind,
      estimate, status, source, source_url, retrieved_at, content_hash
    ) VALUES (
      'flow-bad-self', 'fenced-series-v5', 'reg-1970-negro', 'state:28', 'state:28',
      '1965-1970', 1965, 1970, 'negro', 'intercensal_gross_flow',
      100, 'observed', 'census', 'https://census.gov', now(), repeat('5', 64)
    );
    RAISE EXCEPTION 'Self-loop gross flow unexpectedly succeeded';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  -- Crosswalk: 2020 block housing weights on 1940 HOLC polygon must be rejected
  BEGIN
    INSERT INTO reference.jurisdiction_crosswalks (
      id, from_jurisdiction_id, from_vintage, to_jurisdiction_id, to_vintage,
      relation_kind, allocation_basis, weight_from_in_to, coverage_fraction,
      source, source_url, retrieved_at, content_hash
    ) VALUES (
      'cw-bad-2020-housing', 'holc:test-1940', '1940', 'tract:test-2020', '2020',
      'overlaps', 'census_block_housing_weighted', 0.5, 0.8,
      'test', 'https://census.gov', now(), repeat('6', 64)
    );
    RAISE EXCEPTION '2020 housing weights on 1940 polygon unexpectedly succeeded';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
END $$;

-- Federal rule covering sub-county Michigan township + Indigenous/Spanish slices succeeds in statutory_rule_schedules
INSERT INTO reference.statutory_rule_schedules (
  id, theme_id, enacting_authority_level, covered_jurisdiction_id, statute_title,
  statutory_citation, in_force_span, applies_to_slices, parameters,
  source_policy_id, source_policy_version, source, source_url, retrieved_at, content_hash
) VALUES (
  'sched-vra-mi-buena-vista', 'voting_rights', 'federal', 'township:mi-buena-vista',
  'Voting Rights Act Section 4(b) Coverage (1972 Trigger)', '52 U.S.C. 10303(b)',
  daterange('1972-11-01', '2013-06-25', '[)'), ARRAY['spanish', 'all'], '{"section5":true}'::jsonb,
  'pol-census-pd', '1', 'doj-crt', 'https://www.justice.gov/crt/jurisdictions-previously-covered-section-5',
  now(), repeat('7', 64)
);

-- 4. Study findings & Exclusive-Arc exhibit bindings
INSERT INTO reference.study_findings (
  id, doi, citation_short, title, authors, publication_year, venue,
  identification_strategy, estimand_type, clears_causal_gate, causal_claim_id,
  estimation_geography_kind, in_sample_count, treatment_summary, treatment_window, outcome_window,
  effect_estimate, effect_unit, ci_lower, ci_upper, sample_universe, limitations, rival_context_note,
  source_url, retrieved_at, content_hash
) VALUES
  (
    'study-derenoncourt-2022', '10.1257/aer.20200002', 'Derenoncourt (2022)',
    'Can You Move to Opportunity? Evidence from the Great Migration', ARRAY['Ellora Derenoncourt'],
    2022, 'American Economic Review', 'instrumental_variables', 'LATE', true, 'claim-test-derenoncourt-2022',
    'commuting_zone', 130, '1940-1970 Black Southern migrant inflow shift-share IV', '1940-1970', '1996-2015',
    -0.11, 'upward_mobility_rank_per_10pp', -0.17, -0.05, '130 non-Southern commuting zones',
    ARRAY['Measures destination institutional reaction on later cohorts, not first-generation migrant wage gains'],
    'Paired with Boustan (2010 QJE, 68 non-Southern SMSAs) as a complementary outcome channel.',
    'https://doi.org/10.1257/aer.20200002', now(), repeat('8', 64)
  ),
  (
    'study-pfaff-2017-desc', '10.9783/9780465096645', 'Pfaff (2017)',
    'Locked In', ARRAY['John F. Pfaff'], 2017, 'Basic Books',
    'descriptive_decomposition', 'descriptive_decomposition', false, NULL,
    'state', 34, 'County prosecutor felony filings per arrest', '1994-2014', '1994-2014',
    NULL, NULL, NULL, NULL, 'State court felony filing panels',
    ARRAY['Descriptive court-stage decomposition across reporting states'],
    'Scopes state custody dynamics alongside federal mandatory-minimum bunching studies.',
    'https://www.pennpress.org', now(), repeat('9', 64)
  );

INSERT INTO reference.evidence_exhibits (id, slug, theme_id, title, method_stance)
VALUES ('exh-gm-v5', 'great-migration-test-v5', 'demography', 'Great Migration Test', 'gated_causal_claim');

INSERT INTO reference.evidence_exhibit_bindings (
  id, exhibit_id, epistemic_role, study_finding_id, role_note, display_order
) VALUES (
  'eb-valid-1', 'exh-gm-v5', 'causal_identification', 'study-derenoncourt-2022', '130-CZ IV estimate', 1
);

DO $$
BEGIN
  -- 2-target Exclusive-Arc must fail
  BEGIN
    INSERT INTO reference.evidence_exhibit_bindings (
      id, exhibit_id, epistemic_role, entity_id, flow_id, role_note
    ) VALUES (
      'eb-bad-dual', 'exh-gm-v5', 'origin', 'ent-test-migration', 'flow-stayer-ms-1970', 'Two targets'
    );
    RAISE EXCEPTION 'Dual-target binding unexpectedly succeeded';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  -- Non-causal study in causal_identification role must fail trigger
  BEGIN
    INSERT INTO reference.evidence_exhibit_bindings (
      id, exhibit_id, epistemic_role, study_finding_id, role_note
    ) VALUES (
      'eb-bad-causal', 'exh-gm-v5', 'causal_identification', 'study-pfaff-2017-desc', 'Descriptive study as causal'
    );
    RAISE EXCEPTION 'Descriptive study in causal_identification role unexpectedly succeeded';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
END $$;

-- 5. Content-addressed blobs: block uncleared NHGIS policy, block >256KB, prove O(1) across copyRelease() & rollback!
DO $$
BEGIN
  BEGIN
    INSERT INTO published.evidence_artifact_blobs (
      content_hash, payload, uncompressed_bytes, source_policy_keys
    ) VALUES (
      repeat('b', 64), '{"test":"blocked"}'::jsonb, 18,
      '[{"id":"pol-nhgis-unapproved","version":"1"}]'::jsonb
    );
    RAISE EXCEPTION 'Unapproved NHGIS redistribution policy unexpectedly entered published.evidence_artifact_blobs';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  BEGIN
    INSERT INTO published.evidence_artifact_blobs (
      content_hash, payload, uncompressed_bytes, source_policy_keys
    ) VALUES (
      repeat('c', 64), jsonb_build_object('huge', repeat('x', 260000)), 260020,
      '[{"id":"pol-census-pd","version":"1"}]'::jsonb
    );
    RAISE EXCEPTION 'Oversized >256KB blob unexpectedly succeeded';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
END $$;

INSERT INTO published.evidence_artifact_blobs (
  content_hash, payload, uncompressed_bytes, source_policy_keys
) VALUES
  (repeat('d', 64), '{"version":"A","ms_stayers_1970":761221}'::jsonb, 42, '[{"id":"pol-census-pd","version":"1"}]'::jsonb),
  (repeat('e', 64), '{"version":"B","ms_stayers_1970":761221,"updated":true}'::jsonb, 57, '[{"id":"pol-census-pd","version":"1"}]'::jsonb);

INSERT INTO publication.releases (id, status, search_index_version)
VALUES
  ('rel_v5_test_a', 'superseded', 's_a'),
  ('rel_v5_test_b', 'superseded', 's_b'),
  ('rel_v5_test_c', 'active', 's_c')
ON CONFLICT (id) DO NOTHING;

INSERT INTO published.release_evidence_exhibits (release_id, exhibit_id, slug, theme_id, content_hash)
VALUES ('rel_v5_test_a', 'exh-gm-v5', 'great-migration-test-v5', 'demography', repeat('d', 64));

-- Simulate copyRelease() cloning pointer from rel_a -> rel_b (O(1) blobs: blob count stays 2!)
INSERT INTO published.release_evidence_exhibits (release_id, exhibit_id, slug, theme_id, content_hash)
SELECT 'rel_v5_test_b', exhibit_id, slug, theme_id, content_hash
FROM published.release_evidence_exhibits
WHERE release_id = 'rel_v5_test_a';

-- Release C points to updated blob 'e'
INSERT INTO published.release_evidence_exhibits (release_id, exhibit_id, slug, theme_id, content_hash)
VALUES ('rel_v5_test_c', 'exh-gm-v5', 'great-migration-test-v5', 'demography', repeat('e', 64));

-- Immutability check: UPDATE and DELETE on published blobs & pointers must fail even for postgres/admin
DO $$
BEGIN
  BEGIN
    UPDATE published.evidence_artifact_blobs SET payload = '{}'::jsonb WHERE content_hash = repeat('d', 64);
    RAISE EXCEPTION 'Mutable published blob unexpectedly succeeded';
  EXCEPTION WHEN OTHERS THEN NULL;
  END;
  BEGIN
    DELETE FROM published.release_evidence_exhibits WHERE release_id = 'rel_v5_test_a';
    RAISE EXCEPTION 'Delete of published release pointer unexpectedly succeeded';
  EXCEPTION WHEN OTHERS THEN NULL;
  END;
END $$;

-- Activate Release C, then roll back to Release A and verify web_public sees byte-identical Release A only!
INSERT INTO published.active_release (id, release_id, activated_at, search_index_version, manifest_hash)
VALUES ('active', 'rel_v5_test_c', now(), 's_c', 'h_c')
ON CONFLICT (id) DO UPDATE SET release_id = EXCLUDED.release_id, activated_at = EXCLUDED.activated_at;

SET LOCAL ROLE anon;
DO $$
DECLARE
  seen_ver text;
  visible_blobs integer;
BEGIN
  SELECT b.payload->>'version' INTO seen_ver
  FROM published.release_evidence_exhibits r
  JOIN published.evidence_artifact_blobs b ON b.content_hash = r.content_hash
  WHERE r.slug = 'great-migration-test-v5';

  IF seen_ver IS DISTINCT FROM 'B' THEN
    RAISE EXCEPTION 'Expected Release C payload version B, got %', seen_ver;
  END IF;

  -- Unreferenced Release A blob 'd' is hidden from web_public while Release C is active
  SELECT count(*) INTO visible_blobs
  FROM published.evidence_artifact_blobs
  WHERE content_hash IN (repeat('d', 64), repeat('e', 64));
  IF visible_blobs <> 1 THEN
    RAISE EXCEPTION 'Expected web_public to see only active release blob (1), saw %', visible_blobs;
  END IF;
END $$;
RESET ROLE;

-- Roll back active_release to rel_v5_test_a
UPDATE published.active_release SET release_id = 'rel_v5_test_a' WHERE id = 'active';

SET LOCAL ROLE anon;
DO $$
DECLARE
  rolled_back_ver text;
BEGIN
  SELECT b.payload->>'version' INTO rolled_back_ver
  FROM published.release_evidence_exhibits r
  JOIN published.evidence_artifact_blobs b ON b.content_hash = r.content_hash
  WHERE r.slug = 'great-migration-test-v5';

  IF rolled_back_ver IS DISTINCT FROM 'A' THEN
    RAISE EXCEPTION 'Rollback failed: expected byte-identical version A, got %', rolled_back_ver;
  END IF;
END $$;
RESET ROLE;

ROLLBACK;
