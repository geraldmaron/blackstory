# Extensible Wave Enrichment & Auto-Promote Loop (500-Record Batches)

Vendor-flexible operating procedure for strengthening and verifying live records in **500-record
batches** (executed as ten 50-record waves with automatic tuning checkpoints every 100 records),
auto-promoting high-confidence passes, running held records through a bounded 2-cycle secondary
review with fresh subagents, and never revisiting verified-good records until content, evidence,
floor version (`floor:v4`), or expiry changes.

Works identically in **Claude Code** (`.mcp.json`), **Antigravity** (`~/.gemini/config/mcp_config.json`),
and **Codex** (`.codex/config.toml`) via the `blackstory-operator` MCP server
(`scripts/start-operator-mcp-op.sh`). Credentials stay inside the MCP server process; agents never
read `.env` files or secret values.

## Shared State (No Harness Lock-In)

| Store | Purpose |
|---|---|
| `research.entity_verification_state` | Standing 3-axis verdict (`truth`, `depth`, `eligibility`) bound to `content_hash`, `evidence_hash`, `floor_version`, `reviewer_actors`, `hold_cycles`, and `expires_at`. Replaces unverified `state:skip-stable` for skip decisions. |
| `research.entity_enrichment.notes.tags` | Operational tags (`tier:*`, `gap:*`, `state:*`, `wave:*`, `rubric:v4`). Internal only; never projected to `published.release_entities`. |
| `~/.cache/blackstory/waves/<batch-id>/wave-log.jsonl` | Append-only wave metrics outside the repo (persists across reboots). |
| `~/.cache/blackstory/waves/<batch-id>/verdict-cache.jsonl` | Persistent claim-review cache keyed by `packetHash` + reviewer actor so retries skip unchanged claims. |
| `~/.cache/blackstory/waves/<batch-id>/web-check.jsonl` | Persistent web-check cache keyed by `webCheckKey(textHash)`. |

## Vendor-Flexible Model Routing (<= 10 Subagents Active)

Never lock to a single vendor. When Sol/GPT (`codex`) is unavailable, set
`REVIEWER_UNAVAILABLE_BACKENDS=codex` (or pass `--reviewer-backend=agy` / `--reviewer-backend=claude`).
Cross-vendor independence (`providerOf(drafter) !== providerOf(reviewer)`) is enforced mechanically
in `lib/reviewer-exec.ts`, `claim-review-ledger.ts`, and `session-public-text-review.ts`.

| Stage | When Codex/Sol is available | When Sol/GPT is unavailable | Concurrency cap |
|---|---|---|---|
| Select, sweep, prepare, validate, non-regression, stage | `blackstory-operator` MCP / scripts (`$0`) | Same (`$0`) | 1 call/step (<=5 NRHP PDFs/call) |
| Web lead discovery (missing / bridge-only / misattached) | **Sonnet** subagents (URLs + identity note only) | **Sonnet** subagents (URLs + identity note only) | <= 4 parallel subagents (6–8 clustered rows each) |
| Drafting & corrections (fresh subagents, never resumed) | **Sonnet** (`anthropic`) | **Sonnet** (`anthropic`) or **Gemini Neon** (`google`) | <= 6 parallel subagents (8–10 rows each) |
| Claim & public-text review (`research-batch.ts`) | `codex` (`gpt-6.1-sol`, `openai`) | `agy` (`gemini-4-neon-medium`, `google`) for Claude drafts; `claude` (`claude-sonnet-5-5`, `anthropic`) for Gemini drafts | **1** `research-batch.ts` process at a time (4 internal parallel calls) |
| Open-web fact check (`research-batch.ts`) | `codex` (`web_search=live`) | `claude` (`WebSearch`+`WebFetch`) for Gemini drafts; OR runner-fetched outside pages + `agy` (`--web-check-pages=...`) for Claude drafts | Inside `research-batch.ts` |
| Secondary review & blind audit before publish | Fresh **Sonnet** corrector + **Opus** / **Neon** blind audit | Fresh **Sonnet** corrector + cross-vendor **Neon** / **Opus** audit | <= 4 correctors + <= 2 auditors (**peak <= 10 subagents total**) |

## Raised Quality Floor (`floor:v4`)

Two tiers prevent both thin stubs and LLM padding:

- **Thin / Listing (`>= 160` chars):** may remain live if labeled, never earns a skip-until-changed stamp, stays queued for future evidence.
- **Verified Known-Good (`floor:v4`, earns auto-promote + skip-until-changed):**
  - `summary >= 300` chars (target `400–800`), `historicalContext >= 180` chars.
  - For `law`, `case`, `invention`: `impactStatement >= 40` chars; for `law`, `case`, `invention`, `movement`: `>= 2` narrative paragraphs (`historicalContext` + `extendedNarrative`).
  - `>= 2` independent non-Wikipedia/non-Wikidata publishers (except uncontradicted facts from a cited official primary record).
  - Passes `checkLiveNonRegression` against `published.release_entities` (no silent shrinkage or context/source drop).
  - Full cross-vendor claim review + public-text review + open-web fact check (0 high/medium/name/unconfirmed holds).
  - Valid `eraBuckets` and 2–4 valid `TOPIC_REGISTRY` tags.
  - **Auto-promote holdbacks (routed to secondary review even if Sol/Gemini passes):** living or unknown-status persons, superlatives (`first`/`only`/`largest`), single-host-only rows, or any contradiction against existing live prose.

## Who Resolves What

Owner decision, 2026-12-23: AI resolves the bulk of every wave in the session. A person sees only
the closed list below. Fewer holds come from finishing the work, never from a weaker check.

| Pass | Who | Does |
|---|---|---|
| Primary | fresh drafter; another vendor reviews | claim review, text review, web check |
| Secondary | fresh corrector, at most 2 cycles | fixes each finding; the same gates run again |
| Tertiary | fresh Opus resolver, 1 cycle | for each blocked statement: correct it, state the disagreement with both sources, or cut it; the same gates run again |
| Audit | fresh auditor that saw no earlier pass | compares each gate-passing draft with the live text: publish, fix first, or keep live |

- **No model can vote a finding away.** Only changed text or new evidence clears one. Each web check
  receives every earlier contradiction for that record and must answer it, so rewording a wrong
  statement does not get it a fresh draw. One answer is `settled`: the text states the value a
  higher-standing source gives, and the checker quotes that source from a page it opened. A bare
  `settled` voids the review.
- **A text verdict stands until the text changes.** `research_stage_batch` does not ask for a second
  text review of text that already has one on file. A second draw on unchanged text once rejected
  a record its first review had approved, and a rejection binds the exact text for good.
- **Unconfirmed statements are confirmed or cut, not excused.** Attribution does not clear one. The
  corrector first looks for a page the record does not cite that states the fact, and hands it to
  the next web check (`research_fetch_pages`, then `webCheckPagesPath`). It cuts the statement
  only when no such page exists. In the eval every wrong reviewer finding was an "unconfirmed"
  hold on a true statement, so cutting first loses true facts. The text does not have to change
  for that second check: a hold made only of unconfirmed statements is a gap in the pages, and a
  later pass that was given pages stands over it. A hold with a finding still binds the text.
- **Passing the gates is not improvement.** The gates stop false statements. They do not notice a
  true one that went missing. In the 2026-12-26 eval, 15 gate-passing drafts held no false
  statement and only 3 were better than the live text. So nothing publishes on gate results alone:
  the auditor checks the riskiest facts on pages it opens, lists every true and material live fact
  the draft drops, and returns `publish`, `fix_first` (exact old and new words) or `keep_live`. A
  `fix_first` goes to a corrector and back through the gates. A `keep_live` is stamped `kept_live:`.
- **Sources are weighted.** `lib/contested-fact-rule.ts` ranks them: the record of the fact and
  research on the subject, then news and reference works, then pages for children, tourism or
  commemoration. Only sources of equal standing make a fact contested. A lower-standing outlier
  is left out, not reported, and it is no reason to cut a specific. A count the authorities made at
  the time does not outrank later research that disputes it.
- **A slight gap between top sources is not contested** (owner decision 2026-12-26). A year or two
  apart, or a few in a count of dozens: the record states the one value its best cited source
  gives, with no range and no "about". The web check notes the other value and does not hold. A
  wider gap, or a disagreement about a name, a place, a cause or a "first", is still contested.
- **A later web check holds a passed sentence only when it is false.** Each check files the
  sentences it passed. When an edited record is checked again, a new "contested" or "unconfirmed"
  reading of one of those sentences is a note, and a high finding still holds. A prior finding
  called still present must name the sentence of the current text that makes the claim.
- **A contradiction with live text is corrected in the session,** because a hold leaves the wrong
  text live. Replace the live value only when its own source does not say it or an official record
  of the subject settles it. Otherwise state both values. An auditor that did not draft it must
  agree, and the old text, new text and sources are saved before publishing
  (`research_export_live`).
- **A cut may shorten a summary** for records named in `allowShrinkIds`. It may not drop context,
  impact or independent sources.
- **Use `historicalContext` for all narrative.** `extendedNarrative` is not reviewed or published.

Every record ends in one of three states:

| State | Recorded as | Next |
|---|---|---|
| Published | `supported`, `eligible`, depth graded from the served record | reopens on change or expiry |
| Kept live | hold reason `kept_live:` (the draft is no better and no finding contradicts live text) or `retry:` (a technical block) | AI retries on new evidence or after 180 days |
| Human | hold reason `human:privacy`, `human:identity`, `human:wrongdoing` or `human:unresolved-contradiction` | waits for the owner |

`human:unresolved-contradiction` needs a failed tertiary pass. `record-verification-state.ts` refuses
any other hold reason. Report when more than 10% of a wave is `human:unresolved-contradiction` or
more than 20% is kept live: that is a fault in the rules or the evidence, and it never forces a
publish.

The web check runs for every record that clears claim review, including one held at text review, so
a corrector gets both sets of findings in one pass.

When the web checker cannot open pages (`agy`), give it pages with `research_fetch_pages`. A checker
that can search (`codex`, `claude`) reads supplied pages and keeps searching. Pages from
a site the record already cites, and Wikipedia, are dropped. A record with no page left is not checked.
When that checker finds nothing wrong but cannot confirm a statement, the pages fell short, not the
text: look for pages on those exact statements, add them with `basePath`, and check again. Pages are
only ever added. Cut a statement after two such rounds.

## Draft From The Live Text

The live text is the base. A draft keeps every live statement unless a source contradicts it or its
own source does not say it, then adds what the evidence supports. Give drafters the live text and
its citations as a checklist: each live fact is kept with a quote, corrected with a quote, or
named as dropped with the reason. A draft written from scratch loses true facts no gate notices.

- State what makes the record matter: who was harmed or who acted, what happened, and what came of
  it. A draft on a racist attack says who the victims were.
- A specific from the record of the fact, or from research on the subject, stands on that one
  source. Other specifics need two independent publishers.
- State facts directly. Attribute in the sentence only for a contested fact. A range that covers the
  values the best sources give is better than a list of who said which number. Use a range only
  for a wide gap: when top sources are a year or two apart, or a few apart in a count of dozens,
  state the value your best captured source gives and cite it.
- Stop when the sourced facts run out. The floor is 300 characters.
- A range or looser wording for a contested fact cites a captured passage for each end. Text
  review sees only the record's own sources: with one source cited, it asks for that source's
  exact value and the web check then asks for the range again.
- A citation quote names its subject. A quote that opens with "It" or "He" has been rejected as
  being about something else, even when it is verbatim.
- Cite only pages the review can keep a copy of. `research_enrich_prepare` shows every captured
  page, but claim review reads only hosts with a capture decision (tier 1, the reputable secondary
  list, the source register). A run prints `No capture decision for:` and blocks those claims as
  `no_retained_capture_text`. Cite another page for the fact, or assess the host
  ([source-assessment.md](source-assessment.md)) before drafting on it.

## New People

`research_stage_person` stages a deceased person the owner asked for, from a file with two or more
quoted sources. Pin the documented birthplace city, not a museum or hall of fame. The record then
goes through the same claim, text and web review as any other.

## Dates, Tags and Score

Each question has one field that answers it. Do not infer one from another.

| Question | Field | Set by |
|---|---|---|
| When did readers last see a change? | `projection.recordUpdatedAt` | the publisher |
| When was it last drafted? | `entity_enrichment.last_enriched_at` | `research_enrich_apply`, published or not |
| When was it last graded? | `entity_enrichment.notes.triage.auditedAt` | `research_audit`; publishing regrades the record |
| When was it last verified, and until when? | `entity_verification_state.verified_at`, `expires_at` | `record-verification-state.ts` |
| Which wave touched it? | the `wave:YYYY-MM-label` tag | `waveTag` on `research_audit` or `research_stage_batch` |

- **Depth score:** `notes.triage.depthScore`, 0 to 100, with `depthScoreVersion`. Sources 40,
  narrative 35, classification 15, connections and image 10. No independent publisher caps it at 25
  and one publisher at 59. Hosts of one agency (`nps.gov`, `npgallery.nps.gov`) are one publisher.
  Weights and caps are in `lib/served-record-assessment.ts`; bump the version when one changes.
- **Thresholds:** `research_select_wave({ minScore, maxScore })`. Unscored records do not match a
  bound, so run `research_audit({ apply: true })` over the catalog after a version change.
- **The score is not a truth measure.** It orders work. It never clears a hold, publishes a record
  or stands in for the reviewed axes.
- **Verified-good is graded, not assumed.** After publishing, depth and expiry come from the served
  record (`--from-served`). A published record under `floor:v4` is stamped `hollow` and stays queued.
- **Changes reopen a record.** The selector compares the stored content and evidence hashes with
  what is live and reopens a mismatch before its expiry.

## Running a 500-Record Batch (10 Waves x 50)

1. **Select 500 prioritized records:**
   `research_select_wave({ limit: 500, waveSize: 50 })`
   - Automatically skips records verified good at `floor:v4` (unexpired), holds at `hold_cycles >= 2`, `state:exhausted` in 180-day cooldown, and listing-only `greenbook` rows.
   - Prioritizes high-impact kinds first: `law/case/invention/movement` -> `hbcu/divine-nine` -> curated live (`ent_*`/`gap_*`) -> `nrhp-black-heritage` -> `dc-sites` -> `other`.
2. **Per 50-record wave (repeat up to 10 waves per batch):**
   - **Reuse captured evidence first:** `research_enrich_prepare({ entityIds })` (now supports curated live records with no prior `landscape_candidates` row).
   - **Sweep only missing rows:** `research_sweep({ entityIds: missingIds, apply: true })`, then <=4 Sonnet web-lead subagents for rows still lacking a citable non-Wikipedia source; assess new hosts (`source-register.ts` / `source-assess.ts`) before drafting.
   - **Draft in parallel (<=6 fresh Sonnet subagents, 8–10 rows each):** self-check with `session-enrich-apply.ts --check-only`, then `research_enrich_apply({ inputPath, apply: true })`.
   - **Stage with non-regression guard:** `research_apply_landscape({ entityIds: readyIds, apply: true })` (automatically seeds curated live entities and blocks regressions against live prose).
   - **Review & auto-promote clean passes:**
     `research_stage_batch({ entityIds: readyIds, workDir, drafterActor, drafterFamily, reviewerBackend: "auto", apply: true, correct: true })`
     - Run it through a runner subagent that writes the findings to a file; the raw output is about 20k tokens.
     - **Audit, then publish:** `research_export_live` for the gate-passing ids, one fresh auditor per 5 to 10 records, then the same call with `allowPublish: true, deferCatalogRepublish: true` for the ids the auditor returned as `publish`. These publish to `published.release_entities` and stamp `research.entity_verification_state` as `supported / adequate / eligible` (730d historical, 180d living/active).
     - A correction retires live claims that have no independent review on file (they predate the review ledger). The publisher lists them in the audit event.
   - **Secondary review loop on held rows (max 2 cycles, fresh subagents):**
     - Hand each held record's exact findings + evidence to a fresh correcting subagent (never the orchestrator, never resumed).
     - Re-run `research_enrich_apply` -> `research_apply_landscape` -> `research_stage_batch` reusing the same `workDir` (`verdict-cache.jsonl` skips unchanged claims).
     - Any row still held after 2 cycles goes to the tertiary resolver. What it cannot settle is stamped via `research_record_verification({ entityIds, truth: "unresolved", fromServed: true, eligibility: "hold", holdReason, incrementHoldCycles: true, apply: true })` with a reason from "Who Resolves What".
3. **Checkpoint every 100 records (2 waves):**
   Stop and tune if first-pass validator pass rate `< 85%`, misattached/thin holdout `> 15%`, or review hold rate `> 15%`.
4. **Single session-end cutover (once per 500-record batch):**
   - Dispatch `publish-release-catalog-artifacts.yml` once (`gh workflow run publish-release-catalog-artifacts.yml --ref main -f force=true`).
   - Purge Cloudflare once so readers see all newly promoted records.
