---
name: blackstory-entity-complete
description: Fills gaps on a public entity record (image, related, historical context, topics) without publishing. Use when asking what is missing on this record, finding a primary image, adding related entities, filling historicalContext, or running a completeness pass.
---

# Entity complete

Judgment playbook for the fields the public entity page actually renders. Do not publish.
Stage, then stop.

Rendered anatomy (web + mobile) is the checklist. Source the audit
[`docs/research/entity-completeness-audit.md`](../../../docs/research/entity-completeness-audit.md)
and the view-models: `apps/web/src/app/entity/[id]/entity-anatomy-facts.ts`,
`apps/mobile/src/features/entity/entity-anatomy-facts.ts`.

## What a reader sees

| Field                    | If blank                                                                 | Lane                                                                                 |
| ------------------------ | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| `whereLabel` / geo       | Place withheld or missing pin                                            | [`blackstory-entity-verify`](../blackstory-entity-verify/SKILL.md)                   |
| `eraLabel`               | Era undocumented                                                         | `blackstory-entity-verify` (designation years are not era)                           |
| `evidenceLabel`          | Unrated / zero sources                                                   | [`blackstory-claim-corroborate`](../blackstory-claim-corroborate/SKILL.md)           |
| `summary`                | Should not be blank on a released record                                 | [`editorial-enrichment`](../../../docs/research/research-operations.md#editorial-enrichment-editorial-run--enrichment-run) (`backfill-entity` / `prose-run`)                  |
| `historicalContext`      | Missing era/place paragraph                                              | `prose-run` / `backfill-entity`, citation-gated                                      |
| `topicTags` / `topicIds` | Topics missing                                                           | Canonical classification, then re-publish. Do not invent a parallel taxonomy column. |
| `primaryImage`           | Optional; inspect current coverage rather than reusing an old percentage | Image lane below                                                                     |
| `related`                | Related rail empty                                                       | `propose-edge` (see below). `expand` finds candidates; it does not make edges.       |

Minimum publishable _case_ (identity, relevance, source citation, public summary, rights
clearance) is [`case-drafting`](../../../docs/research/research-operations.md#case-drafting). Geography, dates,
corroboration beyond the support needed for each assertion, and context are enrichment.
Factual support is never optional. The public anatomy still shows Where and Era
first, so treat those as verify work even when the case is technically minimum.

## Images

There is no bulk image-sourcing adapter. Rights clearance is a minimum-case field. Do not
hot-link a search result.

Contract: [`docs/ui/learning-index-entity.md`](../../../docs/ui/learning-index-entity.md).
For Commons media, use the rights-reviewed plan accepted by
`packages/ops-data/scripts/pin-commons-primary-images.ts`; inspect its dry-run before applying.
Local file upload is not provided by that command. Incomplete images are dropped at write (`preparePublicEntityProjectionForWrite`).

People in images need PERSON / ROLE / PLACE / YEAR. No anonymous decoration, no generic
"Black history" stock, no AI image presented as documentary.

**Never:** ship a portrait without rights; present a brand mark as the person's photograph;
scrape Wikimedia and assume public domain.

## Related entities

`propose-edge` is the verb that proposes an edge. `expand` is a different job: it traverses
Wikidata from the entity's QID and stages neighbors in `research.landscape_candidates` as
pending candidates, which a reviewer still has to turn into edges. It fills the research queue,
not the related rail. See `docs/research/research-operations.md` for its flags and its two
current wiring gaps.

- `--from-entity-id` / `--to-entity-id` / `--type` / `--source-url`
- Caused or enabled edges require `--causal-scope` (`systemic_consensus` with a consensus
  basis, or `contested_or_single_incident`). The CLI rejects a causal edge with no scope
  before quarantine.
- Juxtaposition is the default for theme/context data. Do not assert causation because two
  pins sit in the same county.

Dry-run default. `--commit` only after review. See
[`docs/research/research-operations.md`](../../../docs/research/research-operations.md)
and `packages/operator-cli/src/cli.ts` (`propose-edge`).

## Backfill copy

Short-form `historicalContext` / summary drafts: `prose-run` or `backfill-entity` under
[`editorial-enrichment`](../../../docs/research/research-operations.md#editorial-enrichment-editorial-run--enrichment-run). Linked prose uses
`[[ent_id|Display Name]]`. Citation rules stay `blackstory-claim-corroborate`. Never call
this ready to publish. Use `blackstory-neo-voice`, `blackstory-prose-review` and the
proportionate `blackstory-ringer-review` pass for summary/context as well as longform.
Map every factual clause to reviewed evidence; a bibliography about the person is
not support for new career totals, date inferences or praise. Completeness is not a
quota: leave a field absent rather than invent detail or repeat the summary.

## Bulk grading, operational tags, and staging (MCP)

Use the `blackstory-operator` MCP server (host-launched via `scripts/start-operator-mcp-op.sh`,
no credentials exposed to the agent) for bulk grading and staging waves:

- `research_audit` — grades the active release (`tier:T0-stub`, `tier:T1-thin`,
  `tier:T2-corroborated`), computes `gap:*` tags, and bulk-upserts merged operational tags into
  `research.entity_enrichment.notes.tags` (`state:skip-stable` skips clean records on future waves).
  Operational tags are internal-only and never projected to `published.release_entities`.
- `research_select_wave` — returns the next N eligible entity IDs from Postgres, skipping
  `state:skip-stable`, active holds, escalations, and exhausted rows in 180-day cooldown.
- `research_enrich_prepare` — call **before** sweeping to reuse already-captured evidence and
  emit evidence-bound prompts (`160-1200` char summary bounds, 2–4 topics).
- `research_sweep` — fetches deterministic sources (`nrhp`, `dc-hpo`, `wikipedia` reference-hops,
  optional `websearchLeadsPath`) for rows missing evidence (keep NRHP PDF chunks ≤5 to stay under
  the 3-minute MCP timeout).
- `research_enrich_apply` — validates verbatim-cited drafts into `research.entity_enrichment`.
- `research_apply_landscape` — stages validated drafts + single-fact `summaryClaims` onto
  `research.landscape_candidates`.
- `research_stage_batch` — runs capture, independent Sol claim/text review, ledgers, and publisher
  dry-run. Defaults to `--stage-only` (writes eligible IDs to `<workDir>/staged-ready-ids.txt`
  without touching live release or CDN until cutover).

## Output

Per entity: field checklist (present / blank / blocked), proposed fills with source URLs,
and what still blocks publication.
