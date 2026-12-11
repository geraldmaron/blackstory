# Handoff: Unified Research Framework (`feat/unified-research-framework`)

**Branch:** `feat/unified-research-framework` (branched off `staging` at `fdc8a2368`)  
**Worktree:** `.claude/worktrees/unified-research-framework`  
**Main workspace status:** `redesign/2026-12-ground-up` was left untouched.

## What Landed (Logical Commits)
1. **Schema & entity-merge foundation:** `supabase/migrations/20261211060500_unified_research_hypotheses_and_profiles.sql` adds private `research.relationship_hypotheses`, `research.entity_stubs`, `research.profile_entity_kinds`, `research.profile_predicates`, pre-1700 date-interval columns on `canonical.relationship_qualifiers`, `research.entity_review_basis_tiers`, and least-privilege RLS/grants. `apps/web/src/admin/lib/entity-merge.ts`, `entity-merge-plan.ts`, and `packages/ops-data/scripts/merge-duplicate-hubs.ts` repoint and reverse hypotheses/stubs on entity merge.
2. **Profile contract & vocabulary parity:** Extended `ResearchProfile` in `@repo/research-kernel` (`languages`, `geocoder`, `eras`, `standingCaptureHosts`, `reviewer`, `wikidataProperties`), added `loadResearchProfile` + `isHostAllowedByProfile`, replaced the hard throw in `validateExecutionPlan` with an explicit `admittedModes` option, synced `black-history.v1.json` predicates with `RELATIONSHIP_TYPES`, and regenerated TS/Python contracts.
3. **Single execution spine & `@repo/research-harness` retirement:** Absorbed `@repo/research-harness` into `packages/operator-cli/src/harness/` (with pre-1700/BCE + profile eras and `buildEntityDossier` multi-source lineage gate), removed `packages/research-harness/`, and wired `packages/ops-data/scripts/research-batch.ts` to `--profile=<id|path>`.
4. **Tiered AI funnel, pluggable geocoder & multilingual chain discovery:** Added `packages/operator-cli/src/geocoder.ts` (US Census + Nominatim P-03 precision), `packages/operator-cli/src/validation-funnel.ts` (deterministic lineage/host/quote gate → cheap/free worker with quarantine + failover → blind cross-vendor reviewer packets), and multilingual stub/hypothesis staging in `entity-network-expansion.ts`.
5. **Second-domain acceptance smoke test:** Added `packages/research-kernel/profiles/women-science-brazil.v1.json` and `packages/operator-cli/src/second-domain-smoke.test.ts` proving all 6 domain-portability gates with zero code changes.
6. **Frontend/API/mobile handoff contracts:** Added bounded, watermark-keyed `apps/api-public/src/http/constellation.ts` (`attestedOnly: true`, never projects `research.relationship_hypotheses`) and `labelForEntityKind` fallback in `apps/mobile/src/features/search/browse-categories.ts`.

## Frontend Coordination Contract (`redesign/2026-12-ground-up`)
- **P-02 Evidence honesty preserved:** `RecordConnections` stays strictly attested (`canonical.entity_relationships`). Private "may have existed" leads live only in `research.relationship_hypotheses` and are never returned by public endpoints.
- **Bounded chains without catalog bloat:** Mount `buildConstellationResponse` (`apps/api-public/src/http/constellation.ts`) behind `GET /v1/entities/:id/constellation?depth=2&limit=25` in `apps/api-public/src/http/handlers.ts` once the frontend route/OpenAPI contract is finalized. Its ETag keys on `releaseWatermark` to avoid 30-minute cache staleness and keeps `entities.json` / `/atlas/catalog` unchanged.
- **Mobile compatibility:** Built-in `ENTITY_KINDS` remains exhaustive in `browse-categories.ts`; use `labelForEntityKind(kind, profileLabels)` when rendering profile-defined kinds.

## Remaining Verification Before Merging to `staging`
1. Run `supabase/migrations/20261211060500_unified_research_hypotheses_and_profiles.sql` and `supabase/tests/unified-research-hypotheses.sql` against a live local Postgres/Supabase instance (`psql` was unavailable in the sandbox).
2. Run `fnm exec --using=22 -- ./scripts/ci-local.sh --base origin/staging` (exercises full lint, typecheck, and Python `pytest` for `packages/research-kernel/python`).
3. Run `cd apps/mobile && npm run lint && npm run typecheck && npm test`.
4. Optionally run a live networked smoke test with `--profile=women-science-brazil` once DB and reviewer credentials are attached.
