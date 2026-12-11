#!/usr/bin/env bash
# Headless Claude Code wave runner (100-record checkpointed blocks, --stage-only).
#
# Uses explicit --allowedTools (never --dangerously-skip-permissions) and closes stdin cleanly.
# Must be run from a macOS terminal with network + 1Password access (1Password prompts Touch ID
# once when Claude Code spawns the `blackstory-operator` MCP server from .mcp.json).
#
# Usage:
#   scripts/run-wave-headless.sh stage-01-02   # Stage Waves 01-02 (79 drafts) + run Waves 03-04
#   scripts/run-wave-headless.sh next-100      # Run next 2 waves (100 records) and stop for tuning
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
MODE="${1:-stage-01-02}"
MODEL="${CLAUDE_WAVE_MODEL:-opus}"
WAVE_DIR="/tmp/blackstory-waves"
mkdir -p "$WAVE_DIR/stage"

STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
PROMPT_FILE="$WAVE_DIR/prompt-${MODE}-${STAMP}.txt"
LOG_FILE="$WAVE_DIR/headless-${MODE}-${STAMP}.log"

case "$MODE" in
  stage-01-02)
    cat << 'EOF' > "$PROMPT_FILE"
Read docs/research/wave-enrichment-loop.md and follow it strictly using the blackstory-operator MCP tools. Never read .env files or secrets. Always keep --stage-only on research_stage_batch with workDir="/tmp/blackstory-waves/stage".

Phase 1 — Stage Waves 01 & 02 (79 already-validated drafts):
1. Run research_enrich_apply({ inputPath: "/tmp/blackstory-waves/wave-01-ready.jsonl", apply: true }) and research_enrich_apply({ inputPath: "/tmp/blackstory-waves/wave-02-ready.jsonl", apply: true }).
2. Run research_apply_landscape({ entityIds: <all 79 ids>, apply: true }).
3. Run research_stage_batch({ entityIds, workDir: "/tmp/blackstory-waves/stage", drafterActor, drafterFamily: "google", apply: true, correct: true }) in two calls (Wave 01 ids with drafterActor="gemini-flash-wave-01"; Wave 02 ids with drafterActor="gemini-neon-wave-02").
4. Append updated staging counts to /tmp/blackstory-waves/wave-log.jsonl.

Phase 2 — Run Waves 03 & 04 (next 100 records, 2 waves of 50), then STOP for the 100-record tuning check-in:
- Per 50-record wave: research_select_wave -> research_enrich_prepare -> research_sweep (only missing rows, <=5 NRHP PDFs/call) + Sonnet web-lead subagents (max 4 parallel, 6-8 clustered rows each) only for rows still lacking a non-Wikipedia source -> Haiku drafting subagents (max 4 parallel, 10-12 rows each; Sonnet only on retry) -> research_enrich_apply -> research_apply_landscape -> research_stage_batch (--stage-only).
- Append one JSON summary line per wave to /tmp/blackstory-waves/wave-log.jsonl.
- Stop after Wave 04 (or immediately if any of the 4 tuning triggers in docs/research/wave-enrichment-loop.md fires) and print a concise summary of metrics and held/rejected rows.
EOF
    ;;
  next-100)
    cat << 'EOF' > "$PROMPT_FILE"
Read docs/research/wave-enrichment-loop.md and /tmp/blackstory-waves/wave-log.jsonl, then run the next 2 waves (100 records total) using the blackstory-operator MCP tools and STOP for the 100-record tuning check-in.

Rules:
- Never read .env files or secrets.
- Always keep --stage-only on research_stage_batch with workDir="/tmp/blackstory-waves/stage".
- Per 50-record wave: research_select_wave -> research_enrich_prepare -> research_sweep (only missing rows, <=5 NRHP PDFs/call) + Sonnet web-lead subagents (max 4 parallel, 6-8 clustered rows each) only for rows still lacking a non-Wikipedia source -> Haiku drafting subagents (max 4 parallel, 10-12 rows each; Sonnet only on retry) -> research_enrich_apply -> research_apply_landscape -> research_stage_batch (--stage-only).
- Append one JSON summary line per wave to /tmp/blackstory-waves/wave-log.jsonl.
- Stop after 2 waves (or immediately if any of the 4 tuning triggers fires) and report metrics plus any held/rejected rows.
EOF
    ;;
  *)
    echo "Usage: scripts/run-wave-headless.sh [stage-01-02|next-100]" >&2
    exit 2
    ;;
esac

cd "$ROOT"
echo "Starting headless Claude Code ($MODEL, mode=$MODE). Log: $LOG_FILE"
claude -p \
  --model "$MODEL" \
  --permission-mode acceptEdits \
  --allowedTools "mcp__blackstory-operator__*" "Read" "Write" "Agent" "WebSearch" "WebFetch" \
  < "$PROMPT_FILE" \
  2>&1 | tee "$LOG_FILE"
