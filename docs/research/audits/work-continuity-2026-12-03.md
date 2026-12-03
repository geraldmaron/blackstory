# Work continuity cohort audit

Verification date: 2026-12-03 UTC. Read-only. This is dated evidence, not a policy, eligibility
list, automated decision, or record of a release. Current work gates are in the
[delivery plan](../../plans/work-continuity-and-approval.md).

## Reproduce the metadata screen

Run [the SELECT-only cohort report](./work-continuity-cohorts.sql) with a read-only BlackStory
connection. It returns the as-of time, current public release and seeds together with aggregates.
Fixed MD5 order over seed and stable ID is for sampling only, not a security hash. The sample uses
up to 24 rows per source program (164 total across nine programs) and 60 records in the active
public release. Changed cohorts can yield different membership even with the same seed. The
stratified intake sample is not a proportional prevalence estimate.

At 05:45 UTC: 4,358 pending intake rows, all research-only. Green Book (2,379) and catalog-gap
(1,417) dominate. In the sample, catalog-gap and inferred relationship cohorts had no direct URL
or nonempty claim/citation array in the checked fields; a URL or field's absence does not determine
whether the subject exists, whether it is a duplicate, or whether other evidence is stored elsewhere.
Of 60 public records sampled, 48 had an enrichment evidence digest and none matched the current
claim-assessment join. Neither observation establishes a prior pass or a defect; look for the
appropriate receipt before reusing work.

## Source spot checks

Nine checks across three distinct source families: three sampled Green Book directory entries
and one known false-positive control, three National Register candidates, and two catalog-gap
leads. This is diagnostic and intentionally includes a known bad fixture, not an error-rate estimate.

- Green Book: three sampled listings matched the printed business/category/address text; one
  address still needed cross-edition/precision reconciliation. A prose line on 1947 printed p. 10
  was captured as a business in the known negative. Require edition and page/column, classified
  section, and a separately justified map precision. Normalize neither category nor numbering
  across editions without evidence.
- National Register: the three sampled government records supported identity/place/listing date,
  not every descriptor or current use. Prefer stable reference numbers and action-type/date
  validation; check sensitive or restricted locations independently. Source examples:
  [August 2024 final actions](https://www.nps.gov/subjects/nationalregister/weekly-list-2024-08-16.htm),
  [January 2025 final actions](https://www.nps.gov/subjects/nationalregister/weekly-list-2025-01-31.htm),
  and [NPS collection record](https://npgallery.nps.gov/GetAsset/7dc0848a-96a6-4710-b8d6-a752fd766a28).
- Gap fill: two sampled subjects exist, but that is not a standalone-entity eligibility decision.
  One numerical claim needs source and scope reconciliation. Examples:
  [NASA mission record](https://www.nasa.gov/mission/sts-41b/) and
  [Library of Congress](https://www.loc.gov/item/2014645368/).

Screen and report broader cohorts before applying rules. For first review packets, rank
credible public corrections, then verified extraction noise and official-source additions.
Keep leads lacking evidence, sensitive labels, weak relationship inferences and precision
conflicts in separate review queues. No dispositions were recorded in this pass.
