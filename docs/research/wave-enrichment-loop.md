# Extensible Wave Enrichment & Staging Loop

Vendor-neutral operating procedure for strengthening weak live records in 50-record waves, staging
all reviewed work without touching `published.release_entities` or CDN (`--stage-only`), and
running a tuning checkpoint every **100 records (2 waves)**.

Works identically in **Claude Code** (`.mcp.json`), **Codex** (`.codex/config.toml`), and
**Antigravity** (`~/.gemini/config/mcp_config.json`) via the `blackstory-operator` MCP server
(`scripts/start-operator-mcp-op.sh`). Credentials stay inside the MCP server process; agents never
read `.env` files or secret values.

## Shared State (No Harness Lock-In)

| Store | Purpose |
|---|---|
| `research.entity_enrichment.notes.tags` | Operational tags (`tier:*`, `gap:*`, `state:*`, `wave:*`, `rubric:v3`). Internal only; never projected to `published.release_entities`. |
| `/tmp/blackstory-waves/wave-log.jsonl` | Append-only metrics, one JSON line per wave, read at every 100-record tuning check-in. |
| `/tmp/blackstory-waves/stage/verdict-cache.jsonl` | Persistent Sol verdict cache keyed by `packetHash` + reviewer so retries skip unchanged claims. |
| `/tmp/blackstory-waves/stage/staged-ready-ids.txt` | Deduplicated cutover manifest of publisher-verified IDs waiting for site rollout. |

## Model Routing

| Stage | Model / Tool | Concurrency & Batch Size |
|---|---|---|
| Grade, select, prepare, sweep, validate, stage | `blackstory-operator` MCP scripts (`$0`) | 1 call/step (keep NRHP PDF sweeps `<=5` rows/call to stay under 3m MCP timeout) |
| Draft from captured evidence (~85–90% of rows) | **Haiku** (Claude Code) or **Gemini Flash** (Antigravity) | Max 4 parallel workers, 10–12 rows/worker |
| Web lead discovery (missing / `gap:bridge-only` / bad capture) | **Sonnet** | Max 4 parallel workers, 6–8 clustered rows/worker (URLs + identity note only; never draft directly) |
| Independent claim & public-text review | **Codex `gpt-6.1-sol`** (via `research_stage_batch`) | 4 parallel calls (built-in) |
| Escalations & 100-record tuning review | **Opus** or **Gemini 4 Neon** | Bounded to held rows & `wave-log.jsonl` |

## One 50-Record Wave (7 MCP Verbs)

Run **2 waves (100 records) per orchestrator session**, then stop for a tuning check-in.

1. **Select:** `research_select_wave({ tiers: ["tier:T0-stub", "tier:T1-thin"], limit: 50 })`
   - Automatically excludes `state:skip-stable`, active holds (`state:held-*`, `state:needs-opus`), and `state:exhausted` within 180-day cooldown.
2. **Reuse captured evidence first:** `research_enrich_prepare({ entityIds })`
   - Separates rows that already have captured evidence (typically 85–90% of NRHP/DC/HBCU) from rows missing evidence.
3. **Sweep only missing rows:**
   - Deterministic sweep: `research_sweep({ entityIds: missingIds, apply: true })` (chunks of `<=5` for NRHP PDFs, `<=15` for HTML).
   - For rows still missing a non-Wikipedia source, dispatch Sonnet web-lead workers (6–8 clustered rows each) returning `{ [entityId]: string[] }` leads, then re-run `research_sweep({ entityIds, websearchLeadsPath, apply: true })`.
   - Rows that still yield no second citable source after sweep + 1 Sonnet pass get `state:exhausted` (180-day cooldown).
4. **Draft in parallel (fresh subagents, never resumed):**
   - Split prompts into up to 4 shards of 10–12 rows.
   - Rules enforced by `validateEnrichmentResponse`: 160–1200 char summary (target 250–650), verbatim quotes never spanning `…`, 2–4 `topicIds` from `allowedTopicIds`, historical names containing `"Negro"`/`"Colored"` wrapped in double quotes, `historicalContext: null` when evidence doesn't support a distinct paragraph, `bestEffort: true` + reason if stored evidence omits the subject or is a wrong-place namesake (hold those out of staging).
5. **Apply validated drafts:** `research_enrich_apply({ inputPath, apply: true })`
6. **Stage onto landscape:** `research_apply_landscape({ entityIds: readyIds, apply: true })`
7. **Capture, Sol review, and stage for cutover:**
   `research_stage_batch({ entityIds: readyIds, workDir: "/tmp/blackstory-waves/stage", drafterActor, drafterFamily, apply: true, correct: true })`
   - Defaults to `--stage-only`: writes both ledgers, verifies the publisher dry-run gate, and appends eligible IDs to `/tmp/blackstory-waves/stage/staged-ready-ids.txt` without touching live release or CDN.

## `wave-log.jsonl` Schema

Append one JSON line per wave to `/tmp/blackstory-waves/wave-log.jsonl`:

```json
{
  "waveId": "wave-2026-12-03",
  "date": "2026-12-11",
  "harness": "claude-code",
  "drafterModel": "claude-haiku-4-5",
  "selected": 50,
  "alreadyEvidenced": 44,
  "sweptNew": 3,
  "drafted": 47,
  "firstPassValid": 45,
  "bestEffortHeldOut": 3,
  "stagedReady": 41,
  "solClaimRejected": 1,
  "solTextHeld": 2,
  "notes": "2 non-registry topic hits (rosenwald-schools); 1 namesake quarantined"
}
```

## 100-Record Tuning Checkpoint

After every **2 waves (100 records)**, stop and inspect the last 2 lines of `wave-log.jsonl` plus held/rejected rows. Pause and tune before continuing if **any** trigger fires:

1. **First-pass validator pass rate `< 85%`** → fix prompt or schema drift.
2. **`bestEffort` / bad-evidence holdout `> 15%`** → fix upstream collector/namesake filter before sweeping more of that lane.
3. **Sol claim or public-text rejection rate `> 10%`** → tighten drafting-to-review alignment (single-fact claims, dated-source tense).
4. **Recurring missing `TOPIC_REGISTRY` tag** → log for `TOPIC_REGISTRY` v2 cleanup.

## Single Cutover (At Site Rollout)

Once all desired waves are staged in `/tmp/blackstory-waves/stage/staged-ready-ids.txt`:

1. Run `publish-release-entities-incremental.ts --republish --correct` dry-run over `staged-ready-ids.txt` to catch any row that drifted while staged, then apply once.
2. Dispatch `publish-release-catalog-artifacts.yml` once.
3. Purge Cloudflare once alongside the frontend deploy.
