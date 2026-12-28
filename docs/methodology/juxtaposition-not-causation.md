<!--
  Methodology: juxtaposition of law/policy entities with place-time indicators is not
  automated causal inference. Binds research UI and MCP language.
-->

# Juxtaposition is not causation

**Status:** Binding product methodology (amended 2026-12-26 by owner decision)  
**Date:** 2026-07-21 (amended 2026-12-26)  
**Related:** [context-data-source-matrix.md](../research/context-data-source-matrix.md), [confidence-lineage.md](../research/confidence-lineage.md), [scholarship-principles.md](./scholarship-principles.md), [patterns-visual-essay.md](../ui/patterns-visual-essay.md), `../decisions-carryover.md`, constitution `policy.v1.json`, `reference.entity_context_bindings`

## Problem

Users (and MCP clients) will ask: *What was the impact of this law on Black communities here?* Academic-grade answers require evidence. Automated pipelines that emit "Policy Z caused incarceration to rise X%" invent causation BlackStory must not publish. At the same time, banning all deterministic rule calculation lumps **what a statute mathematically prescribes on paper** together with **unfounded empirical causation**.

## Allowed product shapes (four evidence lanes + normative rubrics)

| Shape | Where it lives | Allowed language |
|---|---|---|
| Law / case **entity** with evidenced claims | Heritage lane -> release entities | "Enacted", "amended", "overturned", "challenged" — constitution legal vocabulary |
| Place-time **indicator** (`observed` \| `tabulated`) | `StatisticalObservation` | "In year Y, the published imprisonment rate for Black adults was R (source...)" |
| **Statutory mechanic** (`statutory_rule`) | `DerivedMeasurement` / `ThemeImpactPacketDerived` with `status: 'statutory_rule'` | "Under 21 U.S.C. 841(b)(1) as enacted in 1986, 28g of cocaine base triggered a 60-month mandatory minimum while 28g of powder triggered 0 months." Deterministic arithmetic from primary statute/rule text only; must cite statute version and inputs, never claim observed receipt or empirical causation, and pair with observed outcomes where enforcement diverged from text |
| **Derived** ratio / gap (`derived`) | `DerivedMeasurement` with `status: 'derived'` | "Black-White imprisonment rate ratio was 5.27 in 2023" — formula + input observation ids required |
| **Modeled** scenario (`modeled`) | `DerivedMeasurement` with `status: 'modeled'` | Either a reproduced peer-reviewed simulation (with author citation, scope, and uncertainty bounds) or a bounded contemporary policy model (e.g., PolicyEngine US on 2020s+ tax/benefit rules). Never back-cast contemporary microdata onto historical eras; always label assumptions and bounds in-frame |
| **Juxtaposition** binding | `entity_context_bindings` + story / research packet | "This law entity is shown beside these indicators for the same jurisdiction and era — for context, not as proof of effect" |
| **Gated causal claim** (`gated_causal_claim`) | Heritage **claim** + packet `causalClaimIds` | Allowed on **any theme** backed by peer-reviewed quasi-experimental identification (boundary discontinuity, difference-in-differences, instrumental variables, or equivalent consensus scholarship); never auto-generated from indicator deltas |
| **Normative action rubric** (non-causal) | Curated exhibits such as `/presidents` (`presidential-scoring.ts`) | Scores documented official acts weighted by legal-instrument durability. Must be labeled as a documented-action rubric, never as a measured population-level causal effect |

## Four Modeling Modes (Relational Evidence Spine v5)

| Mode | Status | Exact Scope & Postgres / Domain Enforcement |
|---|---|---|
| **Mode 1. Enumerated Stocks & Birthplace Matrices** | **Allowed (`observed` / `tabulated`)** | Direct public-domain enumerations in `reference.statistical_observations` and `reference.statistical_flows` (including `origin = destination` stayer cells for `birth_residence_stock`), fenced by `reference.measurement_regimes` (`negro`, `nonwhite`, `black`, `black_alone`) so incompatible race universes or price bases cannot be subtracted in `computeGrowthRecord`. |
| **Mode 2. Survival-Ratio Net Migration & Statutory Exposure Mechanics** | **Allowed (`modeled` / `reconstructed_scholarly` / `statutory_rule`)** | Census-survival-ratio net-migration estimates (`reference.derived_measurements`, labeled `modeled` and `White / Nonwhite` through `1979`) and deterministic multi-jurisdiction rule schedules (`reference.statutory_rule_schedules` + `statutory-sentencing-rule.ts`), paired with `reference.stratified_observations` enforcing `cell_count >= 10` small-cell suppression and separating `STATMIN` statutory floors from `USSG 1B1.3` relevant-conduct weight. |
| **Mode 3. Scope-Matched Quasi-Experimental Study Overlays** | **Allowed (`gated_causal_claim`)** | Peer-reviewed causal estimates in `reference.study_findings` (`instrumental_variables`, `boundary_discontinuity`, `difference_in_differences`, `regression_discontinuity_bunching`) locked to the exact geography, period, and sample count estimated in the paper (`130` non-Southern CZs, `68` non-Southern SMSAs, federal threshold windows) and anchored to a reviewed `canonical.claims` row. |
| **Mode 4. Live Aggregate Regressions or Local `beta * pop` Transfer** | **FORBIDDEN** | Never run regressions across warehouse tables and never multiply a multi-CZ/MSA/national coefficient onto a finer neighborhood, city, or campus (`evaluateStudyDisplayEligibility` forces `allowLocalEffectAttribution: false`), nor chain 2-hop area crosswalks or modern housing weights onto pre-1970 polygons (`assertDirectSingleHopCrosswalk`). |

### Bulk Redistribution & Release Immutability

Every external source entering `published.evidence_artifact_blobs` (content-addressed, `<= 256 KB` uncompressed UTF-8, `O(1)` storage across `copyRelease()`) must hold an explicit `evidence.source_policy_redistribution_clearances` status (`public_domain_direct`, `cc_by_open_replication`, or `written_permission_granted`). Restricted intermediary extracts (unapproved bulk IPUMS NHGIS, ICPSR, or noncommercial `CC BY-NC-SA` polygons) remain `internal_research_only_blocked_public` or cite-only.

## Source conflicts (statute vs. manual vs. enforcement)

When primary authorities disagree (statute text vs. agency manual, competing federal vintages, or statutory eligibility vs. documented administrative exclusion), preserve the conflict as structured data (`sourceConflicts` on `ThemeImpactPacket` or claim review records): record the question, verbatim excerpts pinned to capture `contentHash`, the adopted reading, and named alternatives rather than silently smoothing the disagreement away.

## Forbidden

- Auto-promoting "impact" claims from co-moving time series
- Presenting a `statutory_rule` calculation (what the law wrote on paper) as observed historical receipt or empirical causation
- Back-casting contemporary tax/benefit microsimulation datasets (e.g., 2020s PolicyEngine/CPS microdata) onto pre-modern historical eras
- Map heat of crime or incarceration as spectacle (see P-04)
- Presenting modeled Opportunity Atlas cohort outcomes as jurisdiction imprisonment rates
- Omitting provenance quartet on any published statistic or statutory calculation
- Binding an entity to an indicator without matching geography vintage / `boundary_version` (or an explicit crosswalk step)
- Hiding modeled/statutory status in a footer disclaimer on visual essays or Blender renders (evidence-tier material encoding must appear in-frame per `docs/ui/patterns-visual-essay.md`)

## `entity_context_bindings`

Postgres table `reference.entity_context_bindings` (see migration `statistical_series_observations`):

| Column | Role |
|--------|------|
| `entity_id` | Canonical / release entity id (law, place, movement, …) |
| `metric_id` | `StatisticalSeries.metric_id` |
| `purpose` | `map_panel` \| `story` \| `mcp` \| `research` |
| `jurisdiction_id` | Optional override; else resolve from entity location → jurisdiction |
| `notes` | Human rationale for the binding (not a causal claim) |

Bindings are **curatorial**. Research cases and story packets remain the place for narrative synthesis that cites both the law and the indicators.

## UI / MCP copy requirements

When surfacing a binding, include a fixed disclaimer pattern:

> Context indicators are published measurements from named custodians. Showing them with a law or place does not establish that the law caused the indicator values. Causal statements require separately evidenced claims.

Operator MCP tools (`get_entity_context`) must return this disclaimer field on every juxtaposition payload.

## Implementation checklist

- [x] Source matrix documents store vs cite for justice/wealth sources  
- [x] Registry entries for BJS / Vera / SCF / SIPP / voting (disabled)  
- [x] Normalized `statistical_*` tables + `entity_context_bindings`  
- [ ] Phase 1 loaders populate observations with provenance  
- [ ] Story templates require indicator + law citations when discussing “impact”  
- [ ] Public MCP deferred until unlock criteria  
