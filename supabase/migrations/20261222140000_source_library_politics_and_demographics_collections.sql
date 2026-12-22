-- Curated Source Library organizations, domains, and versioned collection guidance for
-- Black political history, congressional representation, voting rights, and economic/demographic data.
-- Collection membership records provenance and research routing only; document-level review still governs every claim.

-- 1. Register missing recurring organizations and bare/www domain aliases idempotently.

DO $$ DECLARE org text; BEGIN
  SELECT id INTO org FROM evidence.source_organizations WHERE merged_into_organization_id IS NULL
    AND (name = 'Joint Center for Political and Economic Studies' OR evidence.citation_host(homepage) = 'jointcenter.org')
    ORDER BY id LIMIT 1;
  IF org IS NULL THEN
    org := extensions.gen_random_uuid()::text;
    INSERT INTO evidence.source_organizations(id, name, homepage, publisher_kind, summary, limitations, profile_sources, profile_review_status)
    VALUES (
      org,
      'Joint Center for Political and Economic Studies',
      'https://jointcenter.org',
      'nonprofit_heritage',
      'Nonpartisan Black public-policy research institute publishing congressional representation trackers, Hill staff diversity audits, and historical voting-behavior data.',
      ARRAY['Separate primary staff/representation counts from policy recommendations and inspect survey cut-off dates.'],
      ARRAY['https://jointcenter.org/black-representation-in-the-2026-midterm-elections/'],
      'reviewed'
    );
  END IF;
  INSERT INTO evidence.source_domains(id, organization_id, hostname)
  VALUES (extensions.gen_random_uuid()::text, org, 'jointcenter.org') ON CONFLICT (hostname) DO NOTHING;
  INSERT INTO evidence.source_domains(id, organization_id, hostname)
  VALUES (extensions.gen_random_uuid()::text, org, 'www.jointcenter.org') ON CONFLICT (hostname) DO NOTHING;
END $$;

DO $$ DECLARE org text; BEGIN
  SELECT id INTO org FROM evidence.source_organizations WHERE merged_into_organization_id IS NULL
    AND (name = 'Pew Research Center' OR evidence.citation_host(homepage) = 'pewresearch.org')
    ORDER BY id LIMIT 1;
  IF org IS NULL THEN
    org := extensions.gen_random_uuid()::text;
    INSERT INTO evidence.source_organizations(id, name, homepage, publisher_kind, summary, limitations, profile_sources, profile_review_status)
    VALUES (
      org,
      'Pew Research Center',
      'https://www.pewresearch.org',
      'nonprofit_heritage',
      'Nonpartisan research center publishing validated-voter analyses, partisan identification trends, and congressional demographic comparisons against Census benchmarks.',
      ARRAY['Check survey methodology, validated-voter vs. registered-voter denominators, and whether racial categories are single-race or alone-or-in-combination.'],
      ARRAY['https://www.pewresearch.org/short-reads/2025/03/03/the-changing-face-of-congress-in-7-charts/'],
      'reviewed'
    );
  END IF;
  INSERT INTO evidence.source_domains(id, organization_id, hostname)
  VALUES (extensions.gen_random_uuid()::text, org, 'pewresearch.org') ON CONFLICT (hostname) DO NOTHING;
  INSERT INTO evidence.source_domains(id, organization_id, hostname)
  VALUES (extensions.gen_random_uuid()::text, org, 'www.pewresearch.org') ON CONFLICT (hostname) DO NOTHING;
END $$;

DO $$ DECLARE org text; BEGIN
  SELECT id INTO org FROM evidence.source_organizations WHERE merged_into_organization_id IS NULL
    AND (name = 'U.S. Commission on Civil Rights' OR evidence.citation_host(homepage) = 'usccr.gov')
    ORDER BY id LIMIT 1;
  IF org IS NULL THEN
    org := extensions.gen_random_uuid()::text;
    INSERT INTO evidence.source_organizations(id, name, homepage, publisher_kind, summary, limitations, profile_sources, profile_review_status)
    VALUES (
      org,
      'U.S. Commission on Civil Rights',
      'https://www.usccr.gov',
      'government_agency',
      'Independent federal fact-finding commission publishing hearings, state voting-registration counts, and civil-rights enforcement reports since 1957.',
      ARRAY['Distinguish empirical findings and hearing testimony from majority or dissenting commissioner statements.'],
      ARRAY['https://www.usccr.gov/files/pubs/msdelta/ch3.htm'],
      'reviewed'
    );
  END IF;
  INSERT INTO evidence.source_domains(id, organization_id, hostname)
  VALUES (extensions.gen_random_uuid()::text, org, 'usccr.gov') ON CONFLICT (hostname) DO NOTHING;
  INSERT INTO evidence.source_domains(id, organization_id, hostname)
  VALUES (extensions.gen_random_uuid()::text, org, 'www.usccr.gov') ON CONFLICT (hostname) DO NOTHING;
END $$;

DO $$ DECLARE org text; BEGIN
  SELECT id INTO org FROM evidence.source_organizations WHERE merged_into_organization_id IS NULL
    AND (name = 'Urban Institute' OR evidence.citation_host(homepage) = 'urban.org')
    ORDER BY id LIMIT 1;
  IF org IS NULL THEN
    org := extensions.gen_random_uuid()::text;
    INSERT INTO evidence.source_organizations(id, name, homepage, publisher_kind, summary, limitations, profile_sources, profile_review_status)
    VALUES (
      org,
      'Urban Institute',
      'https://www.urban.org',
      'nonprofit_heritage',
      'Economic and social policy research institute publishing long-run housing, racial homeownership gap, and household wealth analyses.',
      ARRAY['Trace historical series back to underlying Decennial Census, ACS, or SCF tables and note definition changes over time.'],
      ARRAY['https://www.urban.org/policy-centers/housing-finance-policy-center/projects/reducing-racial-homeownership-gap'],
      'reviewed'
    );
  END IF;
  INSERT INTO evidence.source_domains(id, organization_id, hostname)
  VALUES (extensions.gen_random_uuid()::text, org, 'urban.org') ON CONFLICT (hostname) DO NOTHING;
  INSERT INTO evidence.source_domains(id, organization_id, hostname)
  VALUES (extensions.gen_random_uuid()::text, org, 'www.urban.org') ON CONFLICT (hostname) DO NOTHING;
END $$;

DO $$ DECLARE org text; BEGIN
  SELECT id INTO org FROM evidence.source_organizations WHERE merged_into_organization_id IS NULL
    AND (name = 'U.S. Department of the Treasury' OR evidence.citation_host(homepage) = 'treasury.gov')
    ORDER BY id LIMIT 1;
  IF org IS NULL THEN
    org := extensions.gen_random_uuid()::text;
    INSERT INTO evidence.source_organizations(id, name, homepage, publisher_kind, summary, limitations, profile_sources, profile_review_status)
    VALUES (
      org,
      'U.S. Department of the Treasury',
      'https://home.treasury.gov',
      'government_agency',
      'Federal cabinet department publishing economic security, racial housing gap, and credit-access research memos.',
      ARRAY['Distinguish empirical data citations from departmental policy framing; verify underlying Census or Federal Reserve tables.'],
      ARRAY['https://home.treasury.gov/policy-issues/economic-policy/economic-policy-archive/news/racial-differences-in-economic-security-housing'],
      'reviewed'
    );
  END IF;
  INSERT INTO evidence.source_domains(id, organization_id, hostname)
  VALUES (extensions.gen_random_uuid()::text, org, 'home.treasury.gov') ON CONFLICT (hostname) DO NOTHING;
  INSERT INTO evidence.source_domains(id, organization_id, hostname)
  VALUES (extensions.gen_random_uuid()::text, org, 'treasury.gov') ON CONFLICT (hostname) DO NOTHING;
END $$;

-- Ensure bare/www aliases resolve cleanly for existing organizations referenced below.
DO $$ DECLARE org text; BEGIN
  SELECT organization_id INTO org FROM evidence.source_domains WHERE hostname = 'www.senate.gov' LIMIT 1;
  IF org IS NOT NULL THEN
    INSERT INTO evidence.source_domains(id, organization_id, hostname) VALUES (extensions.gen_random_uuid()::text, org, 'senate.gov') ON CONFLICT (hostname) DO NOTHING;
  END IF;
  SELECT organization_id INTO org FROM evidence.source_domains WHERE hostname = 'www.georgiaencyclopedia.org' LIMIT 1;
  IF org IS NOT NULL THEN
    INSERT INTO evidence.source_domains(id, organization_id, hostname) VALUES (extensions.gen_random_uuid()::text, org, 'georgiaencyclopedia.org') ON CONFLICT (hostname) DO NOTHING;
  END IF;
  SELECT organization_id INTO org FROM evidence.source_domains WHERE hostname = 'www.brennancenter.org' LIMIT 1;
  IF org IS NOT NULL THEN
    INSERT INTO evidence.source_domains(id, organization_id, hostname) VALUES (extensions.gen_random_uuid()::text, org, 'brennancenter.org') ON CONFLICT (hostname) DO NOTHING;
  END IF;
  SELECT organization_id INTO org FROM evidence.source_domains WHERE hostname = 'www.justice.gov' LIMIT 1;
  IF org IS NOT NULL THEN
    INSERT INTO evidence.source_domains(id, organization_id, hostname) VALUES (extensions.gen_random_uuid()::text, org, 'justice.gov') ON CONFLICT (hostname) DO NOTHING;
  END IF;
  SELECT organization_id INTO org FROM evidence.source_domains WHERE hostname = 'federalreserve.gov' LIMIT 1;
  IF org IS NOT NULL THEN
    INSERT INTO evidence.source_domains(id, organization_id, hostname) VALUES (extensions.gen_random_uuid()::text, org, 'www.federalreserve.gov') ON CONFLICT (hostname) DO NOTHING;
  END IF;
  SELECT organization_id INTO org FROM evidence.source_domains WHERE hostname = 'census.gov' LIMIT 1;
  IF org IS NOT NULL THEN
    INSERT INTO evidence.source_domains(id, organization_id, hostname) VALUES (extensions.gen_random_uuid()::text, org, 'www.census.gov') ON CONFLICT (hostname) DO NOTHING;
  END IF;
END $$;

-- 2. Versioned curated collection policies for political history, voting rights, and economic/demographic benchmarks.

INSERT INTO evidence.source_policies(id, version, profile_id, profile_version, display_name, source_class, rights, retrieval, organization_id, collection_guidance)
VALUES (
  'collection-house-historian-baic',
  '1',
  'black-history',
  '1.2.0',
  'U.S. House Historian: Black Americans in Congress',
  'historical_compilation',
  '{}',
  '{}',
  evidence.resolve_citation_host_organization('history.house.gov'),
  '{
    "schemaVersion": "1.0.0",
    "subjects": ["Black political history", "U.S. Congress", "Reconstruction", "Federal officeholders", "Voting rights", "Congressional Black Caucus"],
    "geography": ["United States"],
    "periods": ["Reconstruction", "Jim Crow", "Civil Rights", "Contemporary", "All periods"],
    "documentTypes": ["historical_compilation", "institutional_biography"],
    "searchMethods": [
      "Check the Black Americans in Congress historical data tables (41st Congress forward) for exact Congress-by-Congress seat counts, non-voting delegates vs. voting members, and dual-chamber service.",
      "Inspect individual Biographical Directory profiles for exact service dates, district numbers, party affiliations, and committee assignments."
    ],
    "suitableEvidenceNeeds": ["record_fact", "biographical_fact", "chronology", "community_identity", "superlative"],
    "limitations": [
      "Historical tables stop at the last published Congress update; verify incoming or newly certified Congress counts against current official or research updates.",
      "Distinguish non-voting delegates from voting representatives when calculating chamber shares."
    ],
    "provenance": ["https://history.house.gov/Exhibitions-and-Publications/BAIC/Historical-Data/Black-American-Representatives-and-Senators-by-Congress/"],
    "accessConditions": "Public federal historical resource; open HTML tables and biographies.",
    "preservationConditions": "U.S. federal government work; check embedded archival photographs separately for third-party rights.",
    "reviewStatus": "reviewed",
    "reviewedAt": "2026-12-22T14:00:00Z",
    "reviewedBy": "source-library-politics-curation"
  }'::jsonb
) ON CONFLICT (id, version) DO NOTHING;

INSERT INTO evidence.source_policy_claim_fitness(source_policy_id, source_policy_version, claim_class, fitness, limitations, assessment_basis) VALUES
  ('collection-house-historian-baic', '1', 'record_fact', 'authoritative', ARRAY['Distinguish voting members from non-voting delegates and verify current-Congress cut-off dates.'], 'qualitative_review'),
  ('collection-house-historian-baic', '1', 'biographical_fact', 'authoritative', ARRAY['Cross-check non-congressional biographical details with local or archival sources.'], 'qualitative_review'),
  ('collection-house-historian-baic', '1', 'chronology', 'authoritative', ARRAY['Service dates reflect congressional oaths and terms; verify election certification dates separately.'], 'qualitative_review'),
  ('collection-house-historian-baic', '1', 'community_identity', 'strong', ARRAY['Maintains curated Black Americans in Congress roster; verify contested or boundary cases separately.'], 'qualitative_review'),
  ('collection-house-historian-baic', '1', 'superlative', 'strong', ARRAY['Strong for federal congressional firsts; does not adjudicate state or municipal firsts.'], 'qualitative_review'),
  ('collection-house-historian-baic', '1', 'historical_synthesis', 'strong', ARRAY['Official institutional overview; pair with independent scholarship for contested political interpretation.'], 'qualitative_review')
ON CONFLICT DO NOTHING;

INSERT INTO evidence.source_policies(id, version, profile_id, profile_version, display_name, source_class, rights, retrieval, organization_id, collection_guidance)
VALUES (
  'collection-senate-historical-office',
  '1',
  'black-history',
  '1.2.0',
  'U.S. Senate Historical Office biographies and institutional records',
  'historical_compilation',
  '{}',
  '{}',
  evidence.resolve_citation_host_organization('www.senate.gov'),
  '{
    "schemaVersion": "1.0.0",
    "subjects": ["Black political history", "U.S. Senate", "Reconstruction", "Federal officeholders"],
    "geography": ["United States"],
    "periods": ["Reconstruction", "Civil Rights", "Contemporary", "All periods"],
    "documentTypes": ["historical_compilation", "institutional_biography"],
    "searchMethods": [
      "Inspect Senate Historical Office featured biographies, cumulative senator counts since 1789, and African American Senators chronological tables.",
      "Verify seating disputes, Reconstruction credentials battles, and exact oath dates."
    ],
    "suitableEvidenceNeeds": ["record_fact", "biographical_fact", "chronology", "superlative"],
    "limitations": [
      "Institutional biographies emphasize Senate tenure; pair with local and archival records for pre- and post-Senate life.",
      "Verify newly elected senators not yet sworn in against state certification records."
    ],
    "provenance": ["https://www.senate.gov/senators/featured-biographies.htm"],
    "accessConditions": "Public federal historical website; open HTML and PDF resources.",
    "preservationConditions": "U.S. federal government work; inspect third-party archival portraits individually.",
    "reviewStatus": "reviewed",
    "reviewedAt": "2026-12-22T14:00:00Z",
    "reviewedBy": "source-library-politics-curation"
  }'::jsonb
) ON CONFLICT (id, version) DO NOTHING;

INSERT INTO evidence.source_policy_claim_fitness(source_policy_id, source_policy_version, claim_class, fitness, limitations, assessment_basis) VALUES
  ('collection-senate-historical-office', '1', 'record_fact', 'authoritative', ARRAY['Authoritative for Senate tenure, seating, and cumulative totals since 1789.'], 'qualitative_review'),
  ('collection-senate-historical-office', '1', 'biographical_fact', 'strong', ARRAY['Institutional summary; corroborate non-Senate claims externally.'], 'qualitative_review'),
  ('collection-senate-historical-office', '1', 'chronology', 'authoritative', ARRAY['Verify pending or newly certified elections against state returns.'], 'qualitative_review'),
  ('collection-senate-historical-office', '1', 'superlative', 'strong', ARRAY['Strong for U.S. Senate institutional firsts and totals.'], 'qualitative_review')
ON CONFLICT DO NOTHING;

INSERT INTO evidence.source_policies(id, version, profile_id, profile_version, display_name, source_class, rights, retrieval, organization_id, collection_guidance)
VALUES (
  'collection-joint-center-representation',
  '1',
  'black-history',
  '1.2.0',
  'Joint Center for Political and Economic Studies representation and Hill staff studies',
  'nonprofit_heritage',
  '{}',
  '{}',
  evidence.resolve_citation_host_organization('jointcenter.org'),
  '{
    "schemaVersion": "1.0.0",
    "subjects": ["Black political history", "U.S. Congress", "Governors", "State legislatures", "Congressional staff", "Voting behavior"],
    "geography": ["United States"],
    "periods": ["Civil Rights", "Contemporary"],
    "documentTypes": ["historical_compilation", "peer_reviewed_scholarship"],
    "searchMethods": [
      "Search election-cycle representation trackers for Black governors, senators, House members, state legislators, and statewide officials.",
      "Inspect House and Senate senior-staff diversity reports for exact denominators, cut-off dates, and personal-office vs. committee distinctions."
    ],
    "suitableEvidenceNeeds": ["record_fact", "societal_impact", "historical_synthesis", "chronology"],
    "limitations": [
      "Check update timestamps on post-election trackers when runoffs or recounts are pending.",
      "Distinguish personal-office top staff from committee staff directors and preserve exact report cut-off dates."
    ],
    "provenance": [
      "https://jointcenter.org/black-representation-in-the-2026-midterm-elections/",
      "https://jointcenter.org/unrepresented-black-and-latino-leadership-among-senate-committee-top-staff/"
    ],
    "accessConditions": "Publicly accessible web reports and PDF trackers.",
    "preservationConditions": "Copyrighted nonprofit research; use bounded cited statistics and attributed short quotations.",
    "reviewStatus": "reviewed",
    "reviewedAt": "2026-12-22T14:00:00Z",
    "reviewedBy": "source-library-politics-curation"
  }'::jsonb
) ON CONFLICT (id, version) DO NOTHING;

INSERT INTO evidence.source_policy_claim_fitness(source_policy_id, source_policy_version, claim_class, fitness, limitations, assessment_basis) VALUES
  ('collection-joint-center-representation', '1', 'record_fact', 'strong', ARRAY['Check exact cut-off and update dates on election and Hill staff datasets.'], 'qualitative_review'),
  ('collection-joint-center-representation', '1', 'societal_impact', 'strong', ARRAY['Separate measured staff/office counts from policy recommendations.'], 'qualitative_review'),
  ('collection-joint-center-representation', '1', 'historical_synthesis', 'strong', ARRAY['Corroborate historical pre-1970 figures with federal or archival records.'], 'qualitative_review'),
  ('collection-joint-center-representation', '1', 'chronology', 'strong', ARRAY['Verify pending certifications against state election authorities.'], 'qualitative_review')
ON CONFLICT DO NOTHING;

INSERT INTO evidence.source_policies(id, version, profile_id, profile_version, display_name, source_class, rights, retrieval, organization_id, collection_guidance)
VALUES (
  'collection-federal-reserve-scf',
  '1',
  'black-history',
  '1.2.0',
  'Federal Reserve Survey of Consumer Finances (SCF)',
  'government_agency',
  '{}',
  '{}',
  evidence.resolve_citation_host_organization('federalreserve.gov'),
  '{
    "schemaVersion": "1.0.0",
    "subjects": ["Household wealth", "Economic history", "Homeownership", "Racial wealth gap", "Consumer debt"],
    "geography": ["United States"],
    "periods": ["Contemporary"],
    "documentTypes": ["government_technical_report"],
    "searchMethods": [
      "Inspect the triennial Federal Reserve Bulletin SCF PDF and summary tables for inflation-adjusted median and mean net worth by race/ethnicity.",
      "Compare both median and mean figures and record the exact interview window and dollar-adjustment year."
    ],
    "suitableEvidenceNeeds": ["record_fact", "societal_impact", "chronology"],
    "limitations": [
      "Triennial survey measures net worth change across a three-year window; it does not isolate the causal effect of a single statute or administration.",
      "Always distinguish median from mean net worth and keep race/ethnicity definitions exact."
    ],
    "provenance": ["https://www.federalreserve.gov/publications/files/scf26.pdf"],
    "accessConditions": "Public federal PDF reports and downloadable microdata.",
    "preservationConditions": "U.S. federal government publication; retain exact release date and inflation-adjustment basis.",
    "reviewStatus": "reviewed",
    "reviewedAt": "2026-12-22T14:00:00Z",
    "reviewedBy": "source-library-politics-curation"
  }'::jsonb
) ON CONFLICT (id, version) DO NOTHING;

INSERT INTO evidence.source_policy_claim_fitness(source_policy_id, source_policy_version, claim_class, fitness, limitations, assessment_basis) VALUES
  ('collection-federal-reserve-scf', '1', 'record_fact', 'authoritative', ARRAY['Preserve inflation-adjustment year, median vs. mean distinction, and race definitions.'], 'qualitative_review'),
  ('collection-federal-reserve-scf', '1', 'societal_impact', 'strong', ARRAY['Descriptive survey data; does not by itself establish single-policy causation.'], 'qualitative_review'),
  ('collection-federal-reserve-scf', '1', 'chronology', 'strong', ARRAY['Note exact field-interview months vs. publication date.'], 'qualitative_review')
ON CONFLICT DO NOTHING;

INSERT INTO evidence.source_policies(id, version, profile_id, profile_version, display_name, source_class, rights, retrieval, organization_id, collection_guidance)
VALUES (
  'collection-census-housing-demographics',
  '1',
  'black-history',
  '1.2.0',
  'U.S. Census Bureau Housing Vacancy Survey (HVS) and demographic tables',
  'government_agency',
  '{}',
  '{}',
  evidence.resolve_citation_host_organization('census.gov'),
  '{
    "schemaVersion": "1.0.0",
    "subjects": ["Demographics", "Homeownership", "Population share", "Housing"],
    "geography": ["United States"],
    "periods": ["All periods"],
    "documentTypes": ["government_technical_report", "census_or_vital_record"],
    "searchMethods": [
      "Read quarterly Housing Vacancy Survey (HVS) press releases for Black Alone and Non-Hispanic White Alone homeownership rates and published margins of error.",
      "Check American Community Survey (ACS) and Decennial Census tables for national and state Black population shares, distinguishing alone vs. alone-or-in-combination."
    ],
    "suitableEvidenceNeeds": ["record_fact", "societal_impact", "chronology"],
    "limitations": [
      "Quarterly HVS estimates carry sampling margins of error (typically +/- 0.8 to 1.0 points for Black Alone); report margins where small quarter-to-quarter shifts are cited.",
      "Do not mix alone and alone-or-in-combination racial denominators across time series without noting the change."
    ],
    "provenance": ["https://www.census.gov/housing/hvs/files/currenthvspress.pdf"],
    "accessConditions": "Public federal statistical releases and data tables.",
    "preservationConditions": "U.S. federal government data; preserve release identifier (e.g., CB26-161) and survey quarter.",
    "reviewStatus": "reviewed",
    "reviewedAt": "2026-12-22T14:00:00Z",
    "reviewedBy": "source-library-politics-curation"
  }'::jsonb
) ON CONFLICT (id, version) DO NOTHING;

INSERT INTO evidence.source_policy_claim_fitness(source_policy_id, source_policy_version, claim_class, fitness, limitations, assessment_basis) VALUES
  ('collection-census-housing-demographics', '1', 'record_fact', 'authoritative', ARRAY['Preserve race-category definition and sampling margin of error.'], 'qualitative_review'),
  ('collection-census-housing-demographics', '1', 'societal_impact', 'strong', ARRAY['Measures demographic/housing rates; does not alone establish causal mechanisms.'], 'qualitative_review'),
  ('collection-census-housing-demographics', '1', 'chronology', 'authoritative', ARRAY['Note release quarter and historical definition breaks across Decennial/ACS/HVS series.'], 'qualitative_review')
ON CONFLICT DO NOTHING;

INSERT INTO evidence.source_policies(id, version, profile_id, profile_version, display_name, source_class, rights, retrieval, organization_id, collection_guidance)
VALUES (
  'collection-pew-demographics-voting',
  '1',
  'black-history',
  '1.2.0',
  'Pew Research Center validated voter and congressional demographic series',
  'nonprofit_heritage',
  '{}',
  '{}',
  evidence.resolve_citation_host_organization('pewresearch.org'),
  '{
    "schemaVersion": "1.0.0",
    "subjects": ["Voting behavior", "Partisan realignment", "U.S. Congress", "Demographics", "Black political history"],
    "geography": ["United States"],
    "periods": ["Contemporary"],
    "documentTypes": ["historical_compilation", "peer_reviewed_scholarship"],
    "searchMethods": [
      "Use validated-voter reports (not exit polls alone) for presidential vote shares across 2016, 2020, and 2024.",
      "Use Pew Congress-vs-U.S.-population series (97th Congress onward) for consistent non-Hispanic White vs. people-of-color representation benchmarks."
    ],
    "suitableEvidenceNeeds": ["record_fact", "societal_impact", "historical_synthesis", "chronology"],
    "limitations": [
      "Distinguish validated voters, registered voters, and all adults.",
      "Pew Congress demographic charts typically cover voting members only (535 seats), excluding non-voting delegates."
    ],
    "provenance": [
      "https://www.pewresearch.org/short-reads/2017/01/24/115th-congress-sets-new-high-for-racial-ethnic-diversity/",
      "https://www.pewresearch.org/short-reads/2025/03/03/the-changing-face-of-congress-in-7-charts/"
    ],
    "accessConditions": "Publicly accessible reports and methodology appendices.",
    "preservationConditions": "Copyrighted research; cite exact report date, sample universe, and bounded figures.",
    "reviewStatus": "reviewed",
    "reviewedAt": "2026-12-22T14:00:00Z",
    "reviewedBy": "source-library-politics-curation"
  }'::jsonb
) ON CONFLICT (id, version) DO NOTHING;

INSERT INTO evidence.source_policy_claim_fitness(source_policy_id, source_policy_version, claim_class, fitness, limitations, assessment_basis) VALUES
  ('collection-pew-demographics-voting', '1', 'record_fact', 'strong', ARRAY['Preserve exact universe (voting members vs. delegates; validated vs. registered voters).'], 'qualitative_review'),
  ('collection-pew-demographics-voting', '1', 'societal_impact', 'strong', ARRAY['Survey and CRS/Census synthesis; pair with primary Census/election returns where available.'], 'qualitative_review'),
  ('collection-pew-demographics-voting', '1', 'historical_synthesis', 'strong', ARRAY['Strong comparative series from 1981 onward.'], 'qualitative_review')
ON CONFLICT DO NOTHING;

INSERT INTO evidence.source_policies(id, version, profile_id, profile_version, display_name, source_class, rights, retrieval, organization_id, collection_guidance)
VALUES (
  'collection-new-georgia-encyclopedia',
  '1',
  'black-history',
  '1.2.0',
  'New Georgia Encyclopedia',
  'encyclopedia_reference',
  '{}',
  '{}',
  evidence.resolve_citation_host_organization('www.georgiaencyclopedia.org'),
  '{
    "schemaVersion": "1.0.0",
    "subjects": ["Georgia history", "Reconstruction", "Civil Rights", "Black political history", "Biography", "Historic places"],
    "geography": ["Georgia", "United States"],
    "periods": ["Antebellum", "Reconstruction", "Jim Crow", "Civil Rights", "Contemporary", "All periods"],
    "documentTypes": ["institutional_biography", "historical_compilation"],
    "searchMethods": [
      "Search signed scholarly entries by Georgia historians for Reconstruction legislators, municipal leaders, institutions, and county-level history.",
      "Follow the Further Reading bibliography to locate underlying state archives and monographs."
    ],
    "suitableEvidenceNeeds": ["biographical_fact", "chronology", "place", "community_identity", "historical_synthesis"],
    "limitations": [
      "Secondary state encyclopedia synthesis; corroborate high-impact statistics, superlatives, or disputed events with primary records.",
      "Check last-edited dates for contemporary figures."
    ],
    "provenance": ["https://www.georgiaencyclopedia.org/articles/history-archaeology/black-legislators-during-reconstruction/"],
    "accessConditions": "Publicly accessible scholarly state encyclopedia.",
    "preservationConditions": "Copyrighted by Georgia Humanities and University of Georgia Press; attribute author and entry date.",
    "reviewStatus": "reviewed",
    "reviewedAt": "2026-12-22T14:00:00Z",
    "reviewedBy": "source-library-politics-curation"
  }'::jsonb
) ON CONFLICT (id, version) DO NOTHING;

INSERT INTO evidence.source_policy_claim_fitness(source_policy_id, source_policy_version, claim_class, fitness, limitations, assessment_basis) VALUES
  ('collection-new-georgia-encyclopedia', '1', 'biographical_fact', 'strong', ARRAY['Signed scholarly secondary synthesis; corroborate primary dates when contested.'], 'qualitative_review'),
  ('collection-new-georgia-encyclopedia', '1', 'community_identity', 'strong', ARRAY['Scholarly Georgia history reference.'], 'qualitative_review'),
  ('collection-new-georgia-encyclopedia', '1', 'chronology', 'strong', ARRAY['Check entry revision date for recent decades.'], 'qualitative_review'),
  ('collection-new-georgia-encyclopedia', '1', 'place', 'strong', ARRAY['Strong county and city context; verify exact site coordinates separately.'], 'qualitative_review'),
  ('collection-new-georgia-encyclopedia', '1', 'historical_synthesis', 'strong', ARRAY['Signed scholarly synthesis; pair with primary documentation for high-impact claims.'], 'qualitative_review'),
  ('collection-new-georgia-encyclopedia', '1', 'superlative', 'conditional', ARRAY['Corroborate firstness claims against primary or national institutional sources.'], 'qualitative_review')
ON CONFLICT DO NOTHING;

INSERT INTO evidence.source_policies(id, version, profile_id, profile_version, display_name, source_class, rights, retrieval, organization_id, collection_guidance)
VALUES (
  'collection-usccr-voting-rights',
  '1',
  'black-history',
  '1.2.0',
  'U.S. Commission on Civil Rights voting-rights and state reports',
  'government_agency',
  '{}',
  '{}',
  evidence.resolve_citation_host_organization('usccr.gov'),
  '{
    "schemaVersion": "1.0.0",
    "subjects": ["Voting rights", "Mississippi", "Civil Rights", "Disfranchisement", "State election law"],
    "geography": ["United States", "Mississippi", "South"],
    "periods": ["Civil Rights", "Contemporary"],
    "documentTypes": ["government_technical_report"],
    "searchMethods": [
      "Search USCCR regional and statutory reports (e.g., Mississippi Delta report, Voting Rights Act evaluations) for county-level voter registration counts before and after 1965.",
      "Document statutory countermeasures enacted by state legislatures (e.g., at-large/countywide shifts)."
    ],
    "suitableEvidenceNeeds": ["record_fact", "legal_status", "chronology", "societal_impact"],
    "limitations": [
      "Distinguish commission empirical tables and hearing records from partisan commissioner statements.",
      "Cross-check exact statutory language against enacted state or federal texts."
    ],
    "provenance": ["https://www.usccr.gov/files/pubs/msdelta/ch3.htm"],
    "accessConditions": "Public federal commission reports in HTML and PDF.",
    "preservationConditions": "U.S. federal government publication; preserve report title, chapter, and publication year.",
    "reviewStatus": "reviewed",
    "reviewedAt": "2026-12-22T14:00:00Z",
    "reviewedBy": "source-library-politics-curation"
  }'::jsonb
) ON CONFLICT (id, version) DO NOTHING;

INSERT INTO evidence.source_policy_claim_fitness(source_policy_id, source_policy_version, claim_class, fitness, limitations, assessment_basis) VALUES
  ('collection-usccr-voting-rights', '1', 'record_fact', 'authoritative', ARRAY['Authoritative for federal commission registration counts and hearing findings.'], 'qualitative_review'),
  ('collection-usccr-voting-rights', '1', 'legal_status', 'strong', ARRAY['Cross-check enacted statutes or court rulings directly when citing legal text.'], 'qualitative_review'),
  ('collection-usccr-voting-rights', '1', 'chronology', 'strong', ARRAY['Preserve report publication window and underlying county census year.'], 'qualitative_review'),
  ('collection-usccr-voting-rights', '1', 'societal_impact', 'strong', ARRAY['Separate empirical tables from commissioner commentary.'], 'qualitative_review')
ON CONFLICT DO NOTHING;

INSERT INTO evidence.source_policies(id, version, profile_id, profile_version, display_name, source_class, rights, retrieval, organization_id, collection_guidance)
VALUES (
  'collection-brennan-voting-rights',
  '1',
  'black-history',
  '1.2.0',
  'Brennan Center for Justice voting-rights law tracking and analysis',
  'nonprofit_heritage',
  '{}',
  '{}',
  evidence.resolve_citation_host_organization('www.brennancenter.org'),
  '{
    "schemaVersion": "1.0.0",
    "subjects": ["Voting rights", "Shelby County v. Holder", "Redistricting", "State election law"],
    "geography": ["United States"],
    "periods": ["Contemporary"],
    "documentTypes": ["historical_compilation", "peer_reviewed_scholarship"],
    "searchMethods": [
      "Consult Brennan Center voting-laws roundup and Shelby County longitudinal trackers for counts of enacted restrictive state voting laws.",
      "Verify individual Supreme Court holdings and state statutes against official court opinions or DOJ releases."
    ],
    "suitableEvidenceNeeds": ["societal_impact", "historical_synthesis", "chronology", "legal_status"],
    "limitations": [
      "Policy advocacy and legal-research institute; attribute tallies of restrictive laws explicitly to Brennan Center criteria and corroborate court holdings with primary legal records."
    ],
    "provenance": ["https://www.brennancenter.org/our-work/research-reports/effects-shelby-county-v-holder-voting-rights-act"],
    "accessConditions": "Publicly accessible reports and trackers.",
    "preservationConditions": "Copyrighted nonprofit legal research; attribute classifications and tallies explicitly.",
    "reviewStatus": "reviewed",
    "reviewedAt": "2026-12-22T14:00:00Z",
    "reviewedBy": "source-library-politics-curation"
  }'::jsonb
) ON CONFLICT (id, version) DO NOTHING;

INSERT INTO evidence.source_policy_claim_fitness(source_policy_id, source_policy_version, claim_class, fitness, limitations, assessment_basis) VALUES
  ('collection-brennan-voting-rights', '1', 'societal_impact', 'strong', ARRAY['Attribute restrictive-law definitions and counts explicitly to the Brennan Center.'], 'qualitative_review'),
  ('collection-brennan-voting-rights', '1', 'legal_status', 'conditional', ARRAY['Corroborate statutory or Supreme Court holdings directly against primary legal text or DOJ summaries.'], 'qualitative_review'),
  ('collection-brennan-voting-rights', '1', 'historical_synthesis', 'strong', ARRAY['Note institutional perspective when framing policy impact.'], 'qualitative_review')
ON CONFLICT DO NOTHING;

INSERT INTO evidence.source_policies(id, version, profile_id, profile_version, display_name, source_class, rights, retrieval, organization_id, collection_guidance)
VALUES (
  'collection-doj-civil-rights',
  '1',
  'black-history',
  '1.2.0',
  'U.S. Department of Justice Civil Rights Division voting and legal records',
  'government_agency',
  '{}',
  '{}',
  evidence.resolve_citation_host_organization('www.justice.gov'),
  '{
    "schemaVersion": "1.0.0",
    "subjects": ["Voting rights", "Civil Rights", "Federal law", "Shelby County v. Holder", "Preclearance"],
    "geography": ["United States"],
    "periods": ["Civil Rights", "Contemporary"],
    "documentTypes": ["enacted_legal_record", "government_technical_report"],
    "searchMethods": [
      "Inspect DOJ Civil Rights Division Voting Section pages for Section 4(b)/Section 5 preclearance coverage history, Shelby County v. Holder legal effect, and federal enforcement timelines."
    ],
    "suitableEvidenceNeeds": ["legal_status", "record_fact", "chronology"],
    "limitations": [
      "Official federal enforcement summary; check Supreme Court opinions and statutory code for verbatim legal holdings."
    ],
    "provenance": ["https://www.justice.gov/crt/shelby-county-decision"],
    "accessConditions": "Public federal agency web pages and legal summaries.",
    "preservationConditions": "U.S. federal government publication.",
    "reviewStatus": "reviewed",
    "reviewedAt": "2026-12-22T14:00:00Z",
    "reviewedBy": "source-library-politics-curation"
  }'::jsonb
) ON CONFLICT (id, version) DO NOTHING;

INSERT INTO evidence.source_policy_claim_fitness(source_policy_id, source_policy_version, claim_class, fitness, limitations, assessment_basis) VALUES
  ('collection-doj-civil-rights', '1', 'legal_status', 'authoritative', ARRAY['Authoritative for federal enforcement status and preclearance history; pair with court text for verbatim holdings.'], 'qualitative_review'),
  ('collection-doj-civil-rights', '1', 'record_fact', 'authoritative', ARRAY['Reflects federal administrative/legal record.'], 'qualitative_review'),
  ('collection-doj-civil-rights', '1', 'chronology', 'authoritative', ARRAY['Verify state-level enforcement responses separately.'], 'qualitative_review')
ON CONFLICT DO NOTHING;

INSERT INTO evidence.source_policies(id, version, profile_id, profile_version, display_name, source_class, rights, retrieval, organization_id, collection_guidance)
VALUES (
  'collection-uva-miller-center',
  '1',
  'black-history',
  '1.2.0',
  'Miller Center (University of Virginia) presidential and Cabinet essays',
  'academic_library_archive',
  '{}',
  '{}',
  evidence.resolve_citation_host_organization('millercenter.org'),
  '{
    "schemaVersion": "1.0.0",
    "subjects": ["U.S. Presidents", "Cabinet history", "Black political history", "Civil Rights", "Federal policy"],
    "geography": ["United States"],
    "periods": ["Reconstruction", "Jim Crow", "Civil Rights", "Contemporary", "All periods"],
    "documentTypes": ["institutional_biography", "historical_compilation"],
    "searchMethods": [
      "Consult Miller Center essays and biographical entries for Cabinet appointments (such as Robert C. Weaver), executive orders, and presidential civil-rights records."
    ],
    "suitableEvidenceNeeds": ["biographical_fact", "chronology", "historical_synthesis", "superlative"],
    "limitations": [
      "Scholarly secondary essays; verify exact statutory dates, executive order numbers, and confirmation dates against primary records when contested."
    ],
    "provenance": ["https://millercenter.org/president/lbjohnson/essays/weaver-1966-secretary-of-housing-and-urban-development"],
    "accessConditions": "Publicly accessible university historical resource.",
    "preservationConditions": "Copyrighted by the Rector and Visitors of the University of Virginia; attribute essay title and Miller Center.",
    "reviewStatus": "reviewed",
    "reviewedAt": "2026-12-22T14:00:00Z",
    "reviewedBy": "source-library-politics-curation"
  }'::jsonb
) ON CONFLICT (id, version) DO NOTHING;

INSERT INTO evidence.source_policy_claim_fitness(source_policy_id, source_policy_version, claim_class, fitness, limitations, assessment_basis) VALUES
  ('collection-uva-miller-center', '1', 'biographical_fact', 'strong', ARRAY['Scholarly university synthesis; corroborate primary dates where contested.'], 'qualitative_review'),
  ('collection-uva-miller-center', '1', 'chronology', 'strong', ARRAY['Verify executive-order and confirmation dates with NARA or Federal Register if disputed.'], 'qualitative_review'),
  ('collection-uva-miller-center', '1', 'historical_synthesis', 'strong', ARRAY['Academic synthesis; pair with primary documents for high-impact claims.'], 'qualitative_review'),
  ('collection-uva-miller-center', '1', 'superlative', 'conditional', ARRAY['Corroborate federal firsts with NARA or official departmental history.'], 'qualitative_review')
ON CONFLICT DO NOTHING;

-- Seal newly inserted curated collection policies so they become queryable and immutable.
UPDATE evidence.source_policies
SET sealed_at = clock_timestamp()
WHERE collection_guidance IS NOT NULL
  AND sealed_at IS NULL;
