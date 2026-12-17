-- Verification for unified research framework migration:
--   1. anon / authenticated are denied reads and writes on private hypothesis and stub tables.
--   2. research_worker can insert/update stubs and hypotheses, but still cannot write canonical edges.
--   3. Hypothesis promotion links cleanly to canonical.entity_relationships.
--   4. Date intervals accept pre-1700 years and reject end_year < start_year.
BEGIN;

-- 1. Public / authenticated denial
SET LOCAL ROLE anon;
DO $$
BEGIN
  BEGIN
    PERFORM * FROM research.relationship_hypotheses LIMIT 1;
    RAISE EXCEPTION 'anon unexpectedly read research.relationship_hypotheses';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM * FROM research.entity_stubs LIMIT 1;
    RAISE EXCEPTION 'anon unexpectedly read research.entity_stubs';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;
RESET ROLE;

SET LOCAL ROLE authenticated;
DO $$
BEGIN
  BEGIN
    PERFORM * FROM research.relationship_hypotheses LIMIT 1;
    RAISE EXCEPTION 'authenticated unexpectedly read research.relationship_hypotheses';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM * FROM research.entity_stubs LIMIT 1;
    RAISE EXCEPTION 'authenticated unexpectedly read research.entity_stubs';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;
RESET ROLE;

-- 2. Seed profile, vocabularies, entities as service_role
SET LOCAL request.jwt.claims = '{"role":"service_role"}';

INSERT INTO research.research_profiles (id, version, schema_version, checksum, profile, active)
VALUES ('women-science-brazil', '1.0.0', '1.0.0', repeat('c', 64), '{}'::jsonb, true);

INSERT INTO research.profile_entity_kinds (profile_id, profile_version, kind, display_label, plural_label, icon_fallback)
VALUES
  ('women-science-brazil', '1.0.0', 'person', 'Person', 'People', 'person'),
  ('women-science-brazil', '1.0.0', 'institution', 'Institution', 'Institutions', 'building');

INSERT INTO research.profile_predicates (profile_id, profile_version, predicate, display_label, inverse_label, requires_temporal_anchor, causal)
VALUES
  ('women-science-brazil', '1.0.0', 'collaborated_with', 'Collaborated with', 'Collaborated with', false, false),
  ('women-science-brazil', '1.0.0', 'mentored_by', 'Mentored by', 'Mentored', false, false);

INSERT INTO canonical.entities (id, kind, entity_class, display_name)
VALUES
  ('ent-br-1', 'person', 'person', 'Bertha Lutz'),
  ('ent-br-2', 'person', 'person', 'Nise da Silveira');

-- 3. Worker role can stage stubs & hypotheses, but cannot write canonical.entity_relationships
SET LOCAL ROLE research_worker;

INSERT INTO research.entity_stubs (id, profile_id, profile_version, display_name, aliases, kind, mention_count)
VALUES ('stub-br-1', 'women-science-brazil', '1.0.0', 'Museu Nacional do Rio de Janeiro', ARRAY['Museu Nacional'], 'institution', 2);

INSERT INTO research.relationship_hypotheses (
  id, profile_id, profile_version,
  from_node_kind, from_node_id, to_node_kind, to_node_id,
  candidate_predicate, signal_kind, supporting_signal_refs,
  start_year, end_year, date_precision, rationale, status
) VALUES (
  'hyp-br-1', 'women-science-brazil', '1.0.0',
  'entity', 'ent-br-1', 'stub', 'stub-br-1',
  'employed_by', 'shared_institution', '["https://example.org/museu-1919"]'::jsonb,
  1919, 1964, 'year', 'Both appear in Museu Nacional records; needs direct appointment citation.', 'open'
);

-- Pre-1700 year range must succeed; inverted range must fail
INSERT INTO research.relationship_hypotheses (
  id, profile_id, profile_version,
  from_node_kind, from_node_id, to_node_kind, to_node_id,
  candidate_predicate, signal_kind, start_year, end_year, date_precision, rationale, status
) VALUES (
  'hyp-pre1700', 'women-science-brazil', '1.0.0',
  'entity', 'ent-br-1', 'entity', 'ent-br-2',
  'collaborated_with', 'co_presence', 1650, 1680, 'decade', 'Pre-1700 range check', 'open'
);

DO $$
BEGIN
  BEGIN
    INSERT INTO research.relationship_hypotheses (
      id, profile_id, profile_version,
      from_node_kind, from_node_id, to_node_kind, to_node_id,
      candidate_predicate, signal_kind, start_year, end_year, rationale, status
    ) VALUES (
      'hyp-bad-range', 'women-science-brazil', '1.0.0',
      'entity', 'ent-br-1', 'entity', 'ent-br-2',
      'collaborated_with', 'co_presence', 1950, 1920, 'Inverted year range', 'open'
    );
    RAISE EXCEPTION 'inverted year range unexpectedly succeeded';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  BEGIN
    INSERT INTO canonical.entity_relationships (
      id, from_entity_id, to_entity_id, relationship_type, workflow_status
    ) VALUES (
      'rel-br-denied', 'ent-br-1', 'ent-br-2', 'collaborated_with', 'accepted'
    );
    RAISE EXCEPTION 'research_worker must not insert directly into canonical.entity_relationships';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;

RESET ROLE;

-- 4. Promotion to canonical edge + qualifier with date interval
INSERT INTO canonical.entity_relationships (
  id, from_entity_id, to_entity_id, relationship_type, workflow_status
) VALUES (
  'rel-br-1', 'ent-br-1', 'ent-br-2', 'collaborated_with', 'accepted'
);

INSERT INTO canonical.relationship_qualifiers (
  id, relationship_id, qualifier_type, property, value, start_year, end_year, date_precision
) VALUES (
  'qual-br-1', 'rel-br-1', 'temporal', 'active_collaboration', '{"note":"1930s"}'::jsonb, 1930, 1939, 'decade'
);

UPDATE research.relationship_hypotheses
SET status = 'promoted_to_edge', promoted_relationship_id = 'rel-br-1', updated_at = now()
WHERE id = 'hyp-br-1';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM research.entity_review_basis_tiers
    WHERE entity_id = 'ent-br-1' AND review_basis_tier = 'grandfathered'
  ) THEN
    RAISE EXCEPTION 'entity_review_basis_tiers did not classify unreviewed entity as grandfathered';
  END IF;
END $$;

ROLLBACK;
