# Burn-down wave runbook

One wave publishes about 30 to 50 history records from the pending backlog. Stage design and
numbers are in [backlog-burndown.md](backlog-burndown.md); this page is the order of commands and what
stops a record at each step. Flags below were read from each script's header. Steps that had no repo command on 2026-12-08 now run through `burndown-wave.ts`.

Shell prefix for every script (repo root): `fnm exec --using=22 -- node --conditions development --import tsx packages/ops-data/scripts/<script>`.
Database scripts need `apps/web/.env.local` sourced and `DATABASE_SSL=1`; scripts that write need the
admin login (`DATABASE_URL="$ADMIN_DATABASE_URL"`, see [agent-local-env.md](agent-local-env.md)).
Writes are dry-run until the script's own apply variable is set.

## Operating rules

1. One wave per orchestrator session. Context from a previous wave's scripts and findings is a
   source of copied mistakes; start fresh and hand the new session only the id list.
2. A correction is made by a fresh small agent given the reviewer's finding and the evidence, never
   by the orchestrator editing text itself. The orchestrator checks the result.
3. `--drafter-actor` names the model that wrote the final text, including the correcting agent.
4. Coordinates come from a gazetteer or the source, never from memory. A row with no sourced point
   stays unstaged (new records cannot publish without one).
5. Drafting agents get small batches (about 10 rows) and run the self-check before replying.
6. Keep each wave's work dir somewhere a reboot does not clear, outside the repo (for example
   `~/.cache/blackstory/waves/<label>`). `verdict-cache.jsonl` and `web-check.jsonl` in it are what
   let a later correction skip reviews already paid for. A correction run from a fresh work dir
   sends every claim to Sol again, and a claim that passed before can be rejected the second time.

## Order of one wave

| # | Stage | Command | Reads | Writes | Stops a record when |
|---|-------|---------|-------|--------|---------------------|
| 1 | Duplicate check | `burndown-wave.ts duplicates --file=wave.jsonl [--namesakes=<regex>]` | live names and aliases in `published.release_entities` | an id list | the subject is already live, or a namesake needs a city to tell it apart |
| 2 | Source leads | `find-source-leads.ts --rows=rows.jsonl --out=<abs dir> [--judge=<cmd>] [--concurrency=6] [--no-web-search] [--search-results=<jsonl>]` | rows `{id, displayName, kind?, aliases?, city?, state?, note?, canonicalUrl?, leadUrls?}`; `EXA_API_KEY` if set (`op run`) | `<out>/packets/<id>.json`, `<out>/leads.json` | no page passes the identity and text gates; packet grade is not solid |
| 3 | Evidence sweep | `DRY_RUN=0 EVIDENCE_SWEEP_APPLY=1 sweep-entity-evidence.ts --entity-ids=a,b --limit=60 --refetch --websearch-leads=<out>/leads.json` | `leads.json`, candidate rows | `research.entity_evidence` | identity check fails (quarantined), or nothing fetched (no-evidence row) |
| 4 | Source-host assessment | `source-register.ts propose --hosts h1,h2 --out proposals.json`, then for `review`/`reject` hosts `source-assess.ts brief --host <h>` (Claude agent) and `sol --hosts=... --out=<jsonl> --work-dir=<outside repo>`, `combine --claude <jsonl> --sol <jsonl> --out <json>`, `source-register.ts apply-assessment --file <json> [--dry-run]` | captured evidence hosts | `lib/source-register.json` | both assessors do not recommend the host; its claims stay blocked |
| 5 | Stage locations, person reviews, names | `stage-landscape-evidence.ts --file=<json> [--lane=<lane>]`, apply with `DRY_RUN=0 APPLY=1 APPENDED_BY="<who>"` | `{records:[{id,newEvidence,proseCorrections,location}]}` | landscape candidate rows | row already has a point, or the precision rule refuses the pin. Living-person review records and renames: no repo command |
| 6 | Prompts | `session-enrich-prepare.ts --entity-ids=a,b > prompts.jsonl` | evidence in the database | `prompts.jsonl` (one prompt per line) | no captured evidence (skipped with a message) |
| 7 | Drafting agents | agent writes `answers.jsonl` rows `{entityId, rawContent}` (or drafts for `session-enrich-collect.ts --prompts=<f> --drafts=<dir> --out=<f>`) | `prompts.jsonl` only; no web | `answers.jsonl` | self-check below fails; refuse instead of padding when evidence has no significance |
| 8 | Self-check (per batch, read-only database) | `session-enrich-apply.ts --check-only --answers-file=answers.jsonl` | answers, stored evidence (whole text, real restrictedAddress; the apply validation) | stdout: one line per failing entry, then `OK` or `N to fix`; exit 1 on failures | any entry fails; the agent fixes and reruns |
| 9 | Apply | `SESSION_ENRICH_MODEL_ID=<model> session-enrich-apply.ts --answers-file=answers.jsonl` (dry run), then `DRY_RUN=0 ENRICH_ENTITIES_LLM_APPLY=1` | answers, stored evidence (whole text) | enrichment ledger | quarantined by the same validator against the whole evidence |
| 10 | Stage on candidates | `apply-enrichment-to-landscape.ts --entity-ids=a,b` (`DRY_RUN=0 APPLY_ENRICHMENT_TO_LANDSCAPE_APPLY=1`) | ledger drafts | landscape candidates | summary out of bounds without `bestEffort` |
| 11 | Review and publish | `research-batch.ts --ids=a,b --work-dir=<outside repo> --drafter-actor=<model> --drafter-family=anthropic [--preservation-decisions=<file>] [--max=50] [--apply] [--correct]` (admin login) | candidates, evidence | claim-review ledger, `web-check.jsonl`, published records, catalog republish | `preReviewTextCheck`, a blocked or rejected claim, a missing verdict, a text-review change request, a web-check finding (high or medium, or any finding on the record's name, with a quote from a page outside the record's own sources), an unconfirmed statement, a publisher gate. Holds that record alone. Low findings are printed as `note` lines and kept in the run log |
| 12 | Live-page check | `burndown-wave.ts live-check --file=answers.jsonl --published=ids.json` | the live site | a pass or fail list | the page does not carry the whole summary just published. After a correction the edge cache can serve the old page for up to an hour unless the Cloudflare zone is purged |

Notes:
- A record held at the web check prints each finding with the outside source's quote and URL. Hand
  that to a correcting agent (rule 2), rerun stages 9 to 11 for that record alone and keep the
  work dir. The fix is to drop the detail or state the disagreement with each value and its
  source, not to pick a side or name one source for one value
  (`lib/contested-fact-rule.ts`, the wording all three gates quote).
- A usable web-check verdict stands for the exact name, text and claims it covered, pass or hold. A
  held record is not sent again until it changes. Only a failed review (no verdict, no page opened,
  a finding with no quote) is repeated.
- Stage 11 files each web-check verdict in the research ledger (`--step=web-apply`). The publisher
  reads the ledger and refuses a new record, or a republish that changes the live name or prose,
  with no pass on file (`web_fact_check_required`). `web-check.jsonl` is a cache and authorizes
  nothing.
- `research-batch.ts --ids=... --work-dir=<dir> --drafter-actor=<x> --drafter-family=<y> --web-check-only`
  runs the web check alone on records that are already live and writes nothing to the database.
- Stage 11 sends claim and source text to OpenAI through Codex. Keep the same `--work-dir` across a
  correction loop so unchanged claims skip Sol (`verdict-cache.jsonl`).
- Stage 8 checks against the evidence in the prompt. Stage 9 checks against the whole stored
  evidence, so a quote past the prompt's truncation passes only at stage 9.
- Writes to `published.*` outside the publisher need the CDN republish in `CLAUDE.md`.
- After each wave refresh the live-name snapshot so the next wave's duplicate check sees it.

## Temp scripts and their repo replacements

| Temp script (`d8/` unless noted) | Repo command |
|----------------------------------|--------------|
| `sweep.sh`, `sweep2.sh`, `sweep3.sh`, `sweepg.sh` | `sweep-entity-evidence.ts ... --websearch-leads` (stage 3); the retry loop and 5-row grouping are not in the repo |
| `find2.py`, `../mk.py` (build rows from finder packets) | `find-source-leads.ts` writes packets; building the wave file from them: none |
| `hosts.sh`, `hosts1.sh`, `prop.sh`, `regap.sh` | `source-register.ts propose` / `apply`; `source-assess.ts` |
| `lc.sh`, `stage.sh` (the location step) | `stage-landscape-evidence.ts` |
| `setup.py`, `read.py`, `g.py`, `show.py` | `session-enrich-prepare.ts` produces the prompts; reading helpers have no equivalent |
| `check.py`, `overlap.py` | `session-enrich-apply.ts --check-only` |
| `draft-agent.md`, `system.txt` | `ENTITY_ENRICHMENT_SYSTEM_PROMPT` in `lib/entity-enrichment-llm.ts` (per-record rules are not carried over) |
| `apply.sh` | `session-enrich-apply.ts` |
| `dry.sh`, `pub.sh` | `research-batch.ts` runs the publisher; `publish-release-entities-incremental.ts` exists for a direct run |
| `pass.sh`, `go2.sh`, `puball.sh`, `../retry.sh` | `research-batch.ts`, which now retries a step that dies on a dropped connection and publishes in threes when the publish step still fails that way |

Ported to `burndown-wave.ts` on 2026-12-08 (writers are dry-run until `--apply`):

| Temp script | Repo command |
|-------------|--------------|
| `dup.sh`, `q.sh` | `burndown-wave.ts duplicates` (the fixed phrase search in `q.sh` was not ported) |
| `ev.sh` | `burndown-wave.ts evidence --file=wave.jsonl [--out=evidence.json]` |
| `../decide.mts`, `dec2.sh` | `burndown-wave.ts decide --file=decisions.json --wave=<label> [--apply]` |
| `../d2/names.mts` | `burndown-wave.ts names --file=names.json [--apply]` |
| `_rev.mts` | `burndown-wave.ts living-review --file=reviews.json --approved-by="<who, under which owner decision>" [--apply]` |
| `live.py` | `burndown-wave.ts live-check` |

Still ad hoc: `fix.py` (bulk edits to answers after review; rule 2 replaces it with a correcting
agent) and the `published.json` bookkeeping of which ids are already live (`live-check --published`
takes the list; nothing writes it).
