-- Read-only cohort screening. Returns aggregate metadata only; never classifies individual records.
-- Run against the intended BlackStory database with a read-only role/connector.
-- Change the seed only when starting a new audit; save the seed and as_of from each run.
-- Source evidence shape and URL presence are diagnostic signals, not publication gates.
WITH
parameters AS (
  SELECT '2026-12-03-baseline-v1'::text AS intake_seed,
         '2026-12-03-live-v1'::text AS public_seed,
         24 AS per_source, 60 AS public_limit, statement_timestamp() AS as_of
),
pending AS (
  SELECT id, source_program_id, lane, canonical_url, research_lane_only, payload::jsonb AS payload,
         provenance::jsonb AS provenance
  FROM research.landscape_candidates
  WHERE status = 'pending'
),
ranked AS (
  SELECT p.*,
         row_number() OVER (
           PARTITION BY source_program_id ORDER BY md5(intake_seed || ':' || id), id
         ) AS sample_rank
  FROM pending p CROSS JOIN parameters
),
intake_sample AS (
  SELECT source_program_id, count(*) AS sampled,
         count(*) FILTER (WHERE nullif(btrim(canonical_url), '') IS NOT NULL) AS with_direct_url,
         count(*) FILTER (
           WHERE CASE WHEN jsonb_typeof(payload->'evidenceCitations') = 'array'
                      THEN jsonb_array_length(payload->'evidenceCitations') > 0 ELSE false END
              OR CASE WHEN jsonb_typeof(payload->'summaryClaims') = 'array'
                      THEN jsonb_array_length(payload->'summaryClaims') > 0 ELSE false END
         ) AS with_nonempty_claim_or_citation_array,
         count(*) FILTER (
           WHERE nullif(btrim(provenance->>'historicAddress'), '') IS NOT NULL
         ) AS with_historic_address,
         count(*) FILTER (WHERE research_lane_only) AS research_only
  FROM ranked CROSS JOIN parameters WHERE sample_rank <= per_source
  GROUP BY source_program_id
),
intake_counts AS (
  SELECT source_program_id, count(*) AS pending, count(*) FILTER (WHERE research_lane_only) AS research_only
  FROM pending GROUP BY source_program_id
),
published_sample AS (
  SELECT e.entity_id, e.kind
  FROM public.published_entities e
  JOIN published.v_active_release_id active USING (release_id)
  CROSS JOIN parameters
  ORDER BY md5(public_seed || ':' || e.entity_id), e.entity_id
  LIMIT (SELECT public_limit FROM parameters)
),
published_check AS (
  SELECT kind, count(*) AS sampled,
         count(*) FILTER (WHERE EXISTS (
           SELECT 1 FROM research.entity_enrichment x
           WHERE x.entity_id = e.entity_id AND x.evidence_digest IS NOT NULL
         )) AS with_enrichment_digest,
         count(*) FILTER (WHERE EXISTS (
           SELECT 1 FROM canonical.claims c
           JOIN canonical.claim_confidence_assessments a ON a.claim_version_id = c.current_version_id
           WHERE c.entity_id = e.entity_id
         )) AS with_any_assessed_current_claim
  FROM published_sample e GROUP BY kind
)
SELECT to_jsonb(parameters) AS sample_parameters,
       (SELECT release_id FROM published.v_active_release_id) AS sampled_release,
       (SELECT coalesce(jsonb_agg(to_jsonb(i) ORDER BY pending DESC, source_program_id), '[]'::jsonb)
        FROM intake_counts i) AS intake_counts,
       (SELECT coalesce(jsonb_agg(to_jsonb(s) ORDER BY source_program_id), '[]'::jsonb)
        FROM intake_sample s) AS intake_metadata_sample,
       (SELECT coalesce(jsonb_agg(to_jsonb(c) ORDER BY kind), '[]'::jsonb)
        FROM published_check c) AS published_metadata_sample
FROM parameters;
