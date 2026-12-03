# Work continuity and owner approval

Status: proposed, not implemented or authorized for production. Baseline: main
`1c721f21009f`, December 3, 2026. This plan owns sequencing and proof, not policy.

## Start or resume

Read the [authority map](../architecture.md#authority-and-entry-points) and open the persisted work
ID and exact revision. Check actual capabilities, the last committed checkpoint, evidence links,
pending checks, blockers, and the next authorized action. If an outcome has no receipt, report it
as unverified. Use the [audit method](../research/README.md#resuming-work-and-reusing-audits).
One orchestrator integrates changes; the coordinator owns scope, risks and signoff. Separate
producer and independent reviewer for load-bearing work. Do not share credentials across clients.

## Voice and purpose

Keep the site's purpose and interface voice in [site voice](../ui/story.md) and its design and
brand in [DESIGN](../ui/DESIGN.md) and [brand](../ui/brand.md). [Neo's voice](../content/neo-voice.md)
already defines the narrative soul: fidelity and dignity before craft, no invented recollection
or personhood. No competing SOUL file. Link from any harness-specific entrypoint. Test voice
with evidence-linked examples and read-aloud checks. Voice cannot certify facts or decide
publication; public byline/disclosure is a separate owner decision.

## Delivery gates

| Gate | Scope | Required proof |
|---|---|---|
| 0: Data and access | Broad read-only sample and queue reconciliation; test actual native model and isolated database access. | Reproducible scope/seed, candidate-risk and evidence classes, overlap, limitations and explicit next actions. No record-specific dispositions before this gate. |
| 1: Continuity | Reuse Work, frontiers, audit events and receipts. Version new checks and bind reuse to exact inputs. | Different authorized harness resumes with no repeated completed checks; stale worker cannot commit. Compare same fixtures across harnesses and explain disagreement. |
| 2: Owner decision | Private Work inbox; frozen selection of up to 500 eligible revisions, separate high-risk actions. | Real iPhone journey and exact decision receipt; no approval through a notification or free text. |
| 3: Release | Reuse outbox and signed publisher with shared release protection; isolate new topics from historical backlog. | Full-catalog cost measured; controlled retries, no duplicate activation, and recoverable verification without unsafe rollback. |
| 4: Pilot | Isolated 1/25/100/500 and 501 refusal, then exact owner signoff for a supported real add, correction and non-public outcome. | Per-item receipts and public readback; failure keeps rollout disabled. Report verified exits separately from holds or proposals. |

500 approvals are not 500 simultaneous writes. Benchmark whole-catalog artifact preparation
before sizing release units. The week target is audit, measured burndown and pilot evidence,
not a promise of terminal dispositions for every source lead.

## Current verification

The reproducible [cohort audit](../research/audits/work-continuity-2026-12-03.md) is read-only.
The focused audit-reuse helper and fixtures establish a deterministic decision for one trusted
receipt. The [isolated ledger proof](../../packages/ops-data/fixtures/audit-receipt-ledger/README.md)
defines a private append-only receipt store and executable PostgreSQL assertions, not an
application migration. On December 3, 2026, the SQL schema and assertions passed on a new,
local PostgreSQL 17.12 cluster with synthetic data. A second backend process read back the
committed pass and subsequent failure. This run used the standalone backend, not the `psql`
wrapper or simultaneous connections.

The advisory Work lookup now pins owner, Work revision and the active research
lease before reading the exact server-selected receipt generation. Ten focused
tests cover decision and lookup boundaries. A two-process synthetic run on
an embedded PostgreSQL 17.5 engine showed readback after restart, new-lease
reuse, denial of wrong owner, wrong version and expired/superseded lease,
input-change invalidation, and no fallback after reopen or failure. It used a
minimal Work table with matching columns, not hosted Supabase or the native
Claude/Codex sessions. No route calls the helper, no production migration has
run, and no approval, publication or checklist skip is enabled. Still required:
an authoritative generation allocator, checked role grants and concurrent
native Postgres proof, and a real cross-harness session. Do not use the cohort
sample as individual clearance.

## Prevent drift

Follow [Diátaxis](https://diataxis.fr/start-here/) to separate instructions, reference and
rationale. Keep requirement, design, decision and operational command in their owning artifacts.
Use [public](../ui/experience-standard.md#2-critical-user-journeys) and
[private](../ui/patterns-work-review.md#critical-journeys-and-failure-checks) journey IDs to link
requirements to test evidence. PRs should record affected routes, controls and artifacts,
proof or exceptions, and the next owner. Proposed CI: check active links/anchors and journey
references; select affected tests by changed contracts and routes. Keep dated findings out of
stable requirements, mark superseded plans by link, and review when evidence or policy changes.
No CI implementation is claimed.

Architecture references: [W3C PROV](https://www.w3.org/TR/prov-dm/), [Google SRE journey measurement](https://sre.google/workbook/implementing-slos/),
[AWS transactional outbox](https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html),
and [WCAG 2.2](https://www.w3.org/TR/WCAG22/).
