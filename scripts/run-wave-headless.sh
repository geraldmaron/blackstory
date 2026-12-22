#!/usr/bin/env bash
# Headless Claude Code wave runner (500-record batched burn-down, 10 waves x 50, <=10 subagents).
#
# Uses explicit --allowedTools (never --dangerously-skip-permissions) and closes stdin cleanly.
# Must be run from a macOS terminal with network + 1Password access (1Password prompts Touch ID
# once when Claude Code spawns the `blackstory-operator` MCP server from .mcp.json).
#
# Usage:
#   scripts/run-wave-headless.sh batch-500        # Run up to 500 records (10 waves x 50), auto-promote clean passes, 2-cycle secondary review on holds
#   scripts/run-wave-headless.sh next-100         # Run 2 waves (100 records) and stop for tuning check-in
#   scripts/run-wave-headless.sh secondary-holds  # Run secondary review on held rows (hold_cycles < 2)
#
# Environment overrides:
#   CLAUDE_WAVE_MODEL=opus                        # Orchestrator model (default: opus)
#   REVIEWER_BACKEND=auto                         # auto | codex | agy | claude (default: auto)
#   REVIEWER_UNAVAILABLE_BACKENDS=codex           # Set when Sol/GPT is unavailable
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
MODE="${1:-batch-500}"
MODEL="${CLAUDE_WAVE_MODEL:-opus}"
REVIEWER_BACKEND="${REVIEWER_BACKEND:-auto}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
WAVE_DIR="${HOME}/.cache/blackstory/waves/batch-${STAMP}"
mkdir -p "$WAVE_DIR/stage"

PROMPT_FILE="$WAVE_DIR/prompt-${MODE}.txt"
LOG_FILE="$WAVE_DIR/headless-${MODE}.log"

case "$MODE" in
  batch-500)
    cat << EOF > "$PROMPT_FILE"
Read docs/research/wave-enrichment-loop.md and follow it strictly using the blackstory-operator MCP tools. Never read .env files or secrets. Never spawn more than 10 concurrent subagents (peak target: <=6 drafting/correcting + <=4 research/audit).

Run a 500-record burn-down batch using workDir="${WAVE_DIR}/stage" and reviewerBackend="${REVIEWER_BACKEND}":
1. Call research_select_wave({ limit: 500, waveSize: 50 }) to get up to 10 prioritized 50-record waves (verified-good floor:v4 records, holds at >=2 cycles, and listing-only greenbook rows are automatically skipped).
2. Process each 50-record wave in order:
   - research_enrich_prepare -> research_sweep only missing rows (<=5 NRHP PDFs/call) + <=4 fresh Sonnet web-lead subagents for rows still lacking a non-Wikipedia source.
   - Draft in parallel with <=6 fresh Sonnet subagents (8-10 rows each, never resumed; include impactStatement and extendedNarrative for law/case/invention/movement).
   - research_enrich_apply({ apply: true }) -> research_apply_landscape({ apply: true }) (enforces live non-regression and seeds curated live records).
   - research_stage_batch({ entityIds, workDir: "${WAVE_DIR}/stage", drafterActor: "claude-sonnet-wave", drafterFamily: "anthropic", reviewerBackend: "${REVIEWER_BACKEND}", apply: true, correct: true, allowPublish: true, deferCatalogRepublish: true }).
   - For held records (claim/text/web findings or high-risk holdbacks): run up to 2 secondary-review correction cycles using fresh subagents, then stamp persistent holds via research_record_verification({ eligibility: "hold", incrementHoldCycles: true, apply: true }).
   - Append wave metrics to ${WAVE_DIR}/wave-log.jsonl.
   - Every 100 records (2 waves), check the tuning triggers (validator pass <85%, misattached/thin >15%, review hold >15%); pause and report if any fires.
3. After the final wave, print the full batch summary (selected, auto-promoted, cleared on secondary review, held with reasons, and whether catalog artifact republish + Cloudflare purge is ready to dispatch).
EOF
    ;;
  next-100)
    cat << EOF > "$PROMPT_FILE"
Read docs/research/wave-enrichment-loop.md and run the next 2 waves (100 records total) using the blackstory-operator MCP tools with workDir="${WAVE_DIR}/stage" and reviewerBackend="${REVIEWER_BACKEND}", then STOP for a tuning check-in.

Rules:
- Never read .env files or secrets. Never exceed 10 concurrent subagents.
- Call research_select_wave({ limit: 100, waveSize: 50 }).
- Use fresh Sonnet subagents (8-10 rows each) for drafting and corrections.
- Run research_stage_batch with allowPublish=true, correct=true, deferCatalogRepublish=true, reviewerBackend="${REVIEWER_BACKEND}".
- Run up to 2 fresh-subagent secondary review cycles on held rows; record persistent holds with research_record_verification.
- Append one JSON summary line per wave to ${WAVE_DIR}/wave-log.jsonl and report all metrics.
EOF
    ;;
  secondary-holds)
    cat << EOF > "$PROMPT_FILE"
Read docs/research/wave-enrichment-loop.md and run a secondary-review pass over held records (hold_cycles < 2) using the blackstory-operator MCP tools with workDir="${WAVE_DIR}/stage" and reviewerBackend="${REVIEWER_BACKEND}".

Rules:
- Call research_select_wave({ limit: 100, waveSize: 25, onlyHeld: true }).
- Never exceed 10 concurrent subagents. Use fresh Sonnet correctors + cross-vendor audit.
- Re-stage and promote passing records via research_stage_batch(allowPublish=true, correct=true, deferCatalogRepublish=true); increment hold_cycles via research_record_verification for anything still failing.
EOF
    ;;
  *)
    echo "Usage: scripts/run-wave-headless.sh [batch-500|next-100|secondary-holds]" >&2
    exit 2
    ;;
esac

cd "$ROOT"
echo "Starting headless Claude Code ($MODEL, mode=$MODE, reviewer=$REVIEWER_BACKEND). Log: $LOG_FILE"
claude -p \
  --model "$MODEL" \
  --permission-mode acceptEdits \
  --allowedTools "mcp__blackstory-operator__*" "Read" "Write" "Agent" "WebSearch" "WebFetch" \
  < "$PROMPT_FILE" \
  2>&1 | tee "$LOG_FILE"
