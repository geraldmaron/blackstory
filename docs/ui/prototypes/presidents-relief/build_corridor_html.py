"""Build a self-contained interactive HTML prototype for the 237-Year Presidents Time Corridor.

Reads `out/corridor-proto/corridor-presidents.json` and pairs it with the 90 Cycles WebP frames
in `out/corridor-proto/seq/f00.webp .. f89.webp` to produce `out/corridor-proto/index.html`.
Works cleanly over both `http://localhost` and direct `file://` opening.
"""

from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PROTO_DIR = ROOT / "out" / "corridor-proto"
DATA_PATH = PROTO_DIR / "corridor-presidents.json"
OUT_HTML = PROTO_DIR / "index.html"

DATA_JSON = DATA_PATH.read_text(encoding="utf-8")

HTML_TEMPLATE = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>BlackStory · Presidents: The Passage of 237 Years (Interactive Prototype)</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;1,6..72,400&family=Outfit:wght@500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap" rel="stylesheet" />
<style>
  :root {
    --obsidian: #0d0c0a;
    --glass: rgba(17, 15, 13, 0.82);
    --glass-strong: rgba(15, 13, 11, 0.92);
    --hairline: rgba(236, 228, 216, 0.14);
    --hairline-strong: rgba(236, 228, 216, 0.24);
    --ink: #f3ede3;
    --muted: #b5aa9a;
    --dim: #83796c;
    --copper: #d4824c;
    --copper-soft: rgba(212, 130, 76, 0.18);
    --adv: #56a895;
    --adv-bg: rgba(54, 126, 111, 0.20);
    --harm: #d66858;
    --harm-bg: rgba(158, 52, 40, 0.24);
    --mixed: #d49054;
    --font-display: 'Outfit', system-ui, -apple-system, sans-serif;
    --font-serif: 'Newsreader', Georgia, serif;
    --font-sans: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    --font-mono: 'JetBrains Mono', ui-monospace, SFMono-Regular, monospace;
  }

  * { box-sizing: border-box; }

  html, body {
    margin: 0;
    padding: 0;
    background: var(--obsidian);
    color: var(--ink);
    font-family: var(--font-sans);
    -webkit-font-smoothing: antialiased;
    overflow-x: hidden;
  }

  /* ---- SCROLL TRACK THAT DRIVES THE 237-YEAR TIME WALK ---- */
  .scroll-track {
    position: relative;
    height: 1100vh; /* Smooth ~24vh per presidency across all 45 bays */
  }

  .stage {
    position: fixed;
    inset: 0;
    width: 100vw;
    height: 100vh;
    overflow: hidden;
    background: var(--obsidian);
    z-index: 1;
  }

  canvas#corridor {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    display: block;
    object-fit: cover;
  }

  /* Subtle atmospheric vignette keeping center perspective completely clear while anchoring Night Glass edges */
  .stage-vignette {
    position: absolute;
    inset: 0;
    pointer-events: none;
    background:
      linear-gradient(90deg, rgba(11,10,8,0.72) 0%, rgba(11,10,8,0.16) 28%, rgba(11,10,8,0.0) 50%, rgba(11,10,8,0.14) 76%, rgba(11,10,8,0.68) 100%),
      linear-gradient(180deg, rgba(11,10,8,0.68) 0%, rgba(11,10,8,0.0) 18%, rgba(11,10,8,0.0) 76%, rgba(11,10,8,0.88) 100%);
  }

  /* ---- TOP BAR: BRAND, ERA CHAPTERS & MODE SWITCH ---- */
  .topbar {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    z-index: 20;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 14px 24px;
    pointer-events: none;
  }
  .topbar > * { pointer-events: auto; }

  .brand-pill {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 7px 12px;
    background: var(--glass);
    backdrop-filter: blur(18px);
    -webkit-backdrop-filter: blur(18px);
    border: 1px solid var(--hairline);
    border-radius: 6px;
    white-space: nowrap;
  }
  .brand-kicker {
    font-family: var(--font-mono);
    font-size: 11px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--copper);
  }
  .brand-title {
    font-family: var(--font-display);
    font-size: 14px;
    font-weight: 600;
    color: var(--ink);
  }

  .era-bar {
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 4px;
    background: var(--glass);
    backdrop-filter: blur(18px);
    -webkit-backdrop-filter: blur(18px);
    border: 1px solid var(--hairline);
    border-radius: 6px;
  }
  .era-btn {
    border: 1px solid transparent;
    background: transparent;
    color: var(--muted);
    font-family: var(--font-sans);
    font-size: 12px;
    font-weight: 500;
    padding: 6px 11px;
    border-radius: 4px;
    cursor: pointer;
    white-space: nowrap;
    transition: color 140ms ease, background 140ms ease, border-color 140ms ease;
  }
  .era-btn:hover { color: var(--ink); background: rgba(255,255,255,0.05); }
  .era-btn.is-active {
    color: var(--ink);
    background: var(--copper-soft);
    border-color: rgba(212, 130, 76, 0.55);
  }
  .era-btn .yr {
    font-family: var(--font-mono);
    font-size: 10px;
    color: var(--copper);
    margin-right: 5px;
  }

  .top-actions {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .ctrl-btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 7px 12px;
    background: var(--glass);
    backdrop-filter: blur(18px);
    -webkit-backdrop-filter: blur(18px);
    border: 1px solid var(--hairline);
    border-radius: 6px;
    color: var(--ink);
    font-family: var(--font-sans);
    font-size: 12px;
    font-weight: 600;
    white-space: nowrap;
    cursor: pointer;
    transition: border-color 140ms ease, background 140ms ease;
  }
  .ctrl-btn:hover { border-color: var(--copper); }
  .ctrl-btn.is-primary {
    background: var(--copper-soft);
    border-color: rgba(212, 130, 76, 0.6);
    color: var(--ink);
  }

  /* ---- LEFT NIGHT GLASS PRESIDENT DOSSIER (ALWAYS SYNCED TO CURRENT BAY) ---- */
  .dossier {
    position: fixed;
    left: 24px;
    top: 78px;
    bottom: 98px;
    width: 368px;
    z-index: 15;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    pointer-events: none;
  }

  .dossier-card {
    pointer-events: auto;
    background: var(--glass);
    backdrop-filter: blur(22px);
    -webkit-backdrop-filter: blur(22px);
    border: 1px solid var(--hairline);
    border-left: 2px solid var(--copper);
    border-radius: 8px;
    padding: 18px 20px;
    display: flex;
    flex-direction: column;
    gap: 14px;
    max-height: 100%;
    overflow-y: auto;
  }

  .dossier-head {
    display: flex;
    gap: 14px;
    align-items: flex-start;
  }
  .portrait-frame {
    width: 68px;
    height: 84px;
    flex: 0 0 68px;
    border-radius: 4px;
    overflow: hidden;
    border: 1px solid var(--hairline-strong);
    background: #1a1714;
    position: relative;
  }
  .portrait-frame img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: center 20%;
    display: block;
  }
  .portrait-fallback {
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: var(--font-mono);
    font-size: 18px;
    color: var(--muted);
  }

  .era-tag {
    font-family: var(--font-mono);
    font-size: 10.5px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--copper);
    margin: 0 0 4px;
  }
  .pres-name {
    font-family: var(--font-display);
    font-size: 25px;
    font-weight: 700;
    line-height: 1.08;
    margin: 0;
    color: var(--ink);
  }
  .pres-term {
    font-family: var(--font-mono);
    font-size: 12px;
    color: var(--muted);
    margin: 5px 0 0;
  }

  .enslave-banner {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 6px 10px;
    background: rgba(8, 7, 6, 0.85);
    border: 1px solid rgba(212, 130, 76, 0.35);
    border-radius: 4px;
    font-size: 11.5px;
    color: #e8dccb;
  }
  .enslave-dot {
    width: 8px;
    height: 8px;
    background: #0d0c0a;
    border: 1.5px solid var(--copper);
    flex: 0 0 8px;
  }

  .score-strip {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 12px;
    align-items: center;
    padding: 10px 12px;
    background: rgba(255, 255, 255, 0.03);
    border: 1px solid var(--hairline);
    border-radius: 6px;
  }
  .score-big {
    font-family: var(--font-mono);
    font-size: 24px;
    font-weight: 600;
    line-height: 1;
    font-variant-numeric: tabular-nums;
  }
  .score-big.adv { color: var(--adv); }
  .score-big.harm { color: var(--harm); }
  .score-big.mixed { color: var(--mixed); }

  .score-detail {
    display: flex;
    flex-direction: column;
    gap: 3px;
    font-size: 12px;
  }
  .score-split {
    font-family: var(--font-mono);
    font-size: 11.5px;
  }
  .score-split .a { color: var(--adv); font-weight: 600; }
  .score-split .h { color: var(--harm); font-weight: 600; }
  .score-areas { color: var(--muted); font-size: 11.5px; }

  .arch-reading {
    padding: 9px 11px;
    background: rgba(212, 130, 76, 0.08);
    border: 1px solid rgba(212, 130, 76, 0.22);
    border-radius: 5px;
    font-size: 12px;
    line-height: 1.45;
    color: #e6dac8;
  }
  .arch-reading strong {
    display: block;
    font-family: var(--font-mono);
    font-size: 10px;
    letter-spacing: 0.07em;
    text-transform: uppercase;
    color: var(--copper);
    margin-bottom: 3px;
  }

  .acts-list {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .acts-label {
    font-family: var(--font-mono);
    font-size: 10px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--dim);
    margin: 0;
  }
  .act-item {
    display: flex;
    gap: 9px;
    align-items: flex-start;
    padding: 7px 9px;
    background: rgba(255, 255, 255, 0.025);
    border: 1px solid rgba(236, 228, 216, 0.08);
    border-radius: 5px;
    cursor: pointer;
    text-align: left;
    color: inherit;
    transition: border-color 140ms ease, background 140ms ease;
  }
  .act-item:hover {
    border-color: rgba(212, 130, 76, 0.45);
    background: rgba(255, 255, 255, 0.05);
  }
  .act-badge {
    font-family: var(--font-mono);
    font-size: 10.5px;
    font-weight: 600;
    padding: 2px 6px;
    border-radius: 3px;
    flex: 0 0 auto;
    margin-top: 1px;
  }
  .act-badge.pos { background: var(--adv-bg); color: var(--adv); }
  .act-badge.neg { background: var(--harm-bg); color: var(--harm); }
  .act-badge.mix { background: var(--copper-soft); color: var(--copper); }

  .act-body {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }
  .act-title {
    font-size: 12.5px;
    font-weight: 600;
    color: var(--ink);
    line-height: 1.3;
  }
  .act-meta {
    font-family: var(--font-mono);
    font-size: 10.5px;
    color: var(--muted);
  }

  .dossier-actions {
    display: flex;
    gap: 8px;
    padding-top: 4px;
  }
  .dossier-actions button {
    flex: 1;
    padding: 9px 12px;
    border-radius: 5px;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    border: 1px solid var(--hairline-strong);
    background: rgba(255, 255, 255, 0.05);
    color: var(--ink);
    transition: border-color 140ms ease, background 140ms ease;
  }
  .dossier-actions button:hover {
    border-color: var(--copper);
    background: var(--copper-soft);
  }
  .dossier-actions button.primary {
    background: var(--copper);
    border-color: var(--copper);
    color: #130f0b;
  }
  .dossier-actions button.primary:hover {
    background: #e2925c;
  }

  /* ---- RIGHT EDGE: SYNCED LIVE CHRONOLOGICAL INDEX RAIL (ALL 45 PRESIDENTS) ---- */
  .index-rail {
    position: fixed;
    right: 24px;
    top: 78px;
    bottom: 98px;
    width: 242px;
    z-index: 15;
    background: var(--glass);
    backdrop-filter: blur(20px);
    -webkit-backdrop-filter: blur(20px);
    border: 1px solid var(--hairline);
    border-radius: 8px;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
  .index-rail-head {
    padding: 11px 14px;
    border-bottom: 1px solid var(--hairline);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .index-rail-head span {
    font-family: var(--font-mono);
    font-size: 10.5px;
    letter-spacing: 0.07em;
    text-transform: uppercase;
    color: var(--muted);
  }
  .index-rail-search {
    padding: 8px 10px;
    border-bottom: 1px solid var(--hairline);
  }
  .index-rail-search input {
    width: 100%;
    background: rgba(255,255,255,0.04);
    border: 1px solid var(--hairline);
    border-radius: 4px;
    padding: 6px 9px;
    color: var(--ink);
    font-size: 12px;
    outline: none;
  }
  .index-rail-search input:focus { border-color: var(--copper); }

  .index-rail-list {
    flex: 1;
    overflow-y: auto;
    padding: 6px;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .rail-row {
    display: grid;
    grid-template-columns: 38px 1fr auto;
    align-items: center;
    gap: 7px;
    padding: 6px 8px;
    border-radius: 4px;
    border: 1px solid transparent;
    background: transparent;
    color: var(--muted);
    text-align: left;
    cursor: pointer;
    font-size: 12px;
    transition: background 120ms ease, color 120ms ease, border-color 120ms ease;
  }
  .rail-row:hover {
    background: rgba(255,255,255,0.05);
    color: var(--ink);
  }
  .rail-row.is-active {
    background: var(--copper-soft);
    border-color: rgba(212, 130, 76, 0.55);
    color: var(--ink);
  }
  .rail-yr {
    font-family: var(--font-mono);
    font-size: 10.5px;
    color: var(--dim);
  }
  .rail-row.is-active .rail-yr { color: var(--copper); font-weight: 600; }
  .rail-name {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    font-weight: 500;
  }
  .rail-score {
    font-family: var(--font-mono);
    font-size: 10.5px;
    font-variant-numeric: tabular-nums;
  }
  .rail-score.adv { color: var(--adv); }
  .rail-score.harm { color: var(--harm); }
  .rail-score.mixed { color: var(--muted); }

  /* ---- CENTER QUIET SCROLL HINT (FADES OUT ONCE USER MOVES) ---- */
  .center-hint {
    position: fixed;
    left: calc(50% + 62px);
    bottom: 106px;
    transform: translateX(-50%);
    z-index: 12;
    padding: 6px 14px;
    background: rgba(14, 12, 10, 0.78);
    backdrop-filter: blur(12px);
    border: 1px solid var(--hairline);
    border-radius: 999px;
    font-family: var(--font-mono);
    font-size: 11px;
    color: var(--muted);
    letter-spacing: 0.03em;
    white-space: nowrap;
    pointer-events: none;
    transition: opacity 400ms ease;
  }
  .center-hint.is-hidden { opacity: 0; }

  /* ---- BOTTOM ARCHITECTURAL TIME RAIL (1789 -> 2025) ---- */
  .timebar {
    position: fixed;
    left: 24px;
    right: 24px;
    bottom: 18px;
    z-index: 20;
    background: var(--glass-strong);
    backdrop-filter: blur(22px);
    -webkit-backdrop-filter: blur(22px);
    border: 1px solid var(--hairline);
    border-radius: 8px;
    padding: 10px 18px 12px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .timebar-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-family: var(--font-mono);
    font-size: 11px;
    color: var(--muted);
  }
  .timebar-current {
    color: var(--ink);
    font-weight: 600;
  }
  .timebar-current span { color: var(--copper); margin-right: 8px; }

  .ticks-wrap {
    position: relative;
    height: 28px;
    display: flex;
    align-items: center;
    cursor: ew-resize;
    user-select: none;
  }
  .ticks-track {
    position: absolute;
    left: 0;
    right: 0;
    top: 50%;
    height: 2px;
    background: rgba(236, 228, 216, 0.16);
    transform: translateY(-50%);
  }
  .ticks-fill {
    position: absolute;
    left: 0;
    top: 50%;
    height: 2px;
    background: var(--copper);
    transform: translateY(-50%);
    width: 0%;
  }
  .ticks-dots {
    position: relative;
    z-index: 2;
    width: 100%;
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .tick {
    width: 10px;
    height: 24px;
    border: none;
    background: transparent;
    padding: 0;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    position: relative;
  }
  .tick::after {
    content: '';
    width: 2px;
    height: 8px;
    background: rgba(236, 228, 216, 0.28);
    transition: height 120ms ease, background 120ms ease, transform 120ms ease;
  }
  .tick.is-major::after {
    height: 15px;
    background: rgba(212, 130, 76, 0.72);
  }
  .tick.is-active::after {
    width: 4px;
    height: 22px;
    background: var(--copper);
  }
  .tick:hover::after {
    height: 18px;
    background: var(--ink);
  }

  /* ---- SLIDE-OVER EVIDENCE INSPECTOR DRAWER ---- */
  .drawer-backdrop {
    position: fixed;
    inset: 0;
    z-index: 40;
    background: rgba(7, 6, 5, 0.65);
    backdrop-filter: blur(6px);
    opacity: 0;
    pointer-events: none;
    transition: opacity 200ms ease;
  }
  .drawer-backdrop.is-open { opacity: 1; pointer-events: auto; }

  .drawer {
    position: fixed;
    top: 0;
    right: 0;
    bottom: 0;
    width: min(560px, 94vw);
    z-index: 45;
    background: #141210;
    border-left: 1px solid var(--hairline-strong);
    transform: translateX(100%);
    transition: transform 240ms cubic-bezier(0.22, 1, 0.36, 1);
    display: flex;
    flex-direction: column;
  }
  .drawer.is-open { transform: translateX(0); }

  .drawer-head {
    padding: 18px 22px;
    border-bottom: 1px solid var(--hairline);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }
  .drawer-body {
    flex: 1;
    overflow-y: auto;
    padding: 20px 22px 32px;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  .drawer-summary {
    font-family: var(--font-serif);
    font-size: 16px;
    line-height: 1.58;
    color: #e4dacb;
    margin: 0;
  }
  .drawer-act {
    padding: 13px 14px;
    background: rgba(255,255,255,0.03);
    border: 1px solid var(--hairline);
    border-radius: 6px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .drawer-act-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .drawer-act-title { font-weight: 600; font-size: 14px; color: var(--ink); }
  .drawer-act-note { font-size: 13px; line-height: 1.52; color: var(--muted); margin: 0; }
  .drawer-tier {
    font-family: var(--font-mono);
    font-size: 10.5px;
    color: var(--copper);
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }

  /* ---- FULL EXPANDED INDEX OVERLAY (WHEN READER WANTS TABLE/FILTER SCANNING) ---- */
  .full-index-modal {
    position: fixed;
    inset: 0;
    z-index: 35;
    background: rgba(13, 12, 10, 0.94);
    backdrop-filter: blur(22px);
    display: none;
    flex-direction: column;
    padding: 24px 32px;
    overflow-y: auto;
  }
  .full-index-modal.is-open { display: flex; }

  .full-index-inner {
    max-width: 1120px;
    width: 100%;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  .full-index-top {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding-bottom: 14px;
    border-bottom: 1px solid var(--hairline);
  }
  .full-index-controls {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    align-items: center;
  }
  .full-index-controls input,
  .full-index-controls select {
    background: rgba(255,255,255,0.05);
    border: 1px solid var(--hairline-strong);
    border-radius: 5px;
    padding: 8px 11px;
    color: var(--ink);
    font-size: 13px;
  }

  .full-ledger {
    display: flex;
    flex-direction: column;
  }
  .full-ledger-row {
    display: grid;
    grid-template-columns: 44px 1.4fr 110px 1fr auto;
    align-items: center;
    gap: 14px;
    padding: 12px 10px;
    border-bottom: 1px solid rgba(236, 228, 216, 0.09);
  }
  .full-ledger-row:hover { background: rgba(255,255,255,0.03); }
  .full-ledger-thumb {
    width: 40px;
    height: 48px;
    border-radius: 3px;
    object-fit: cover;
    object-position: center 20%;
    border: 1px solid var(--hairline);
    background: #1b1815;
  }

  @media (max-width: 1020px) {
    .era-bar { display: none; }
    .index-rail { display: none; }
    .dossier {
      left: 14px;
      right: 14px;
      top: auto;
      bottom: 92px;
      width: auto;
      max-height: 46vh;
    }
    .full-ledger-row {
      grid-template-columns: 40px 1fr auto;
    }
    .full-ledger-row .hide-sm { display: none; }
  }
</style>
</head>
<body>

<div class="stage" aria-hidden="true">
  <canvas id="corridor" width="1280" height="720"></canvas>
  <div class="stage-vignette"></div>
</div>

<!-- TOP CHROME -->
<header class="topbar">
  <div class="brand-pill">
    <span class="brand-kicker">BlackStory</span>
    <span class="brand-title">Presidents</span>
  </div>

  <nav class="era-bar" aria-label="Jump to historical era">
    <button type="button" class="era-btn" data-era-idx="0"><span class="yr">1789</span>Founding</button>
    <button type="button" class="era-btn" data-era-idx="15"><span class="yr">1861</span>Reconstruction</button>
    <button type="button" class="era-btn" data-era-idx="19"><span class="yr">1877</span>Jim Crow</button>
    <button type="button" class="era-btn" data-era-idx="30"><span class="yr">1933</span>Modern Era</button>
    <button type="button" class="era-btn" data-era-idx="34"><span class="yr">1964</span>Civil Rights</button>
    <button type="button" class="era-btn" data-era-idx="38"><span class="yr">1981</span>Pendulum</button>
  </nav>

  <div class="top-actions">
    <button type="button" class="ctrl-btn" id="btn-autoplay" title="Gentle walk through time (Space)">Play walk</button>
    <button type="button" class="ctrl-btn is-primary" id="btn-open-index">All 45 Index</button>
  </div>
</header>

<!-- LEFT: ACTIVE PRESIDENT NIGHT GLASS FOLIO -->
<aside class="dossier" aria-live="polite">
  <div class="dossier-card" id="dossier-card"></div>
</aside>

<!-- RIGHT: SYNCED LIVE CHRONOLOGICAL INDEX RAIL -->
<aside class="index-rail" aria-label="Chronological president index">
  <div class="index-rail-head">
    <span>45 Presidencies</span>
    <span id="rail-order-label">1789 &rarr; 2025</span>
  </div>
  <div class="index-rail-search">
    <input type="search" id="rail-search" placeholder="Jump to president or year..." />
  </div>
  <div class="index-rail-list" id="rail-list"></div>
</aside>

<div class="center-hint" id="center-hint">Scroll, drag the timeline, or press &larr; / &rarr; to walk through 237 years</div>

<!-- BOTTOM: ARCHITECTURAL TIME RAIL -->
<footer class="timebar">
  <div class="timebar-top">
    <div class="timebar-current" id="timebar-current"></div>
    <div id="timebar-progress">Bay 01 / 45</div>
  </div>
  <div class="ticks-wrap" id="ticks-wrap" role="slider" aria-label="Chronological timeline 1789 to present" aria-valuemin="1" aria-valuemax="45" aria-valuenow="1" tabindex="0">
    <div class="ticks-track"></div>
    <div class="ticks-fill" id="ticks-fill"></div>
    <div class="ticks-dots" id="ticks-dots"></div>
  </div>
</footer>

<!-- SCROLL TRACK (DRIVES CORRIDOR POSITION NATURALLY ON PAGE SCROLL) -->
<main class="scroll-track" id="scroll-track" aria-label="Scroll through 45 U.S. presidencies"></main>

<!-- EVIDENCE INSPECTOR DRAWER -->
<div class="drawer-backdrop" id="drawer-backdrop"></div>
<section class="drawer" id="drawer" role="dialog" aria-modal="true" aria-label="Presidential evidence inspector">
  <div class="drawer-head">
    <div>
      <div class="era-tag" id="drawer-kicker"></div>
      <h2 class="pres-name" id="drawer-title" style="font-size:22px;"></h2>
    </div>
    <button type="button" class="ctrl-btn" id="drawer-close">Close</button>
  </div>
  <div class="drawer-body" id="drawer-body"></div>
</section>

<!-- FULL EXPANDED INDEX MODAL -->
<section class="full-index-modal" id="full-index-modal" aria-label="Full searchable presidents index">
  <div class="full-index-inner">
    <div class="full-index-top">
      <div>
        <div class="era-tag">Unified Archive Index</div>
        <h2 class="pres-name" style="font-size:28px;">All 45 Presidencies</h2>
      </div>
      <div class="full-index-controls">
        <input type="search" id="full-search" placeholder="Search president, law, year..." />
        <select id="full-filter">
          <option value="all">All 45 presidents</option>
          <option value="enslaved">Enslaved people (12)</option>
          <option value="founding_antebellum">Founding &amp; Slavery</option>
          <option value="civil_war_reconstruction">Civil War &amp; Reconstruction</option>
          <option value="jim_crow">Jim Crow</option>
          <option value="modern">Modern Era</option>
        </select>
        <select id="full-sort">
          <option value="oldest">Chronological (1789 &rarr; Present)</option>
          <option value="newest">Most recent first</option>
          <option value="highest">Highest structural score</option>
          <option value="lowest">Lowest structural score</option>
        </select>
        <button type="button" class="ctrl-btn is-primary" id="btn-close-index">Return to Corridor</button>
      </div>
    </div>
    <div class="full-ledger" id="full-ledger"></div>
  </div>
</section>

<script>
const PAYLOAD = __PAYLOAD_JSON__;
const PRESIDENTS = PAYLOAD.presidents;
const TOTAL_FRAMES = 90;
const MAJOR_INDICES = new Set([0, 15, 19, 30, 34, 38, 44]);

const ERA_NAMES = {
  founding_antebellum: 'Founding & Slavery · 1789-1860',
  civil_war_reconstruction: 'Civil War & Reconstruction · 1861-1877',
  jim_crow: 'Jim Crow Corridor · 1877-1933',
  modern: 'Modern Federal Era · 1933-Present',
};

const TIER_LABELS = {
  constitutional: 'Constitutional (2.0x)',
  statutory_judicial: 'Statutory / Judicial (1.5x)',
  executive_admin: 'Executive / Admin (0.75x)',
  symbolic_conduct: 'Symbolic / Conduct (0.4x)',
};

function fmtSigned(n) { return n > 0 ? '+' + n : String(n); }
function scoreClass(n) { return n >= 10 ? 'adv' : n <= -10 ? 'harm' : 'mixed'; }

function architecturalNote(p) {
  const parts = [];
  if (p.enslavementFlag === 'enslaved_in_office') {
    parts.push('Raised obsidian floor slab marks personal enslavement in office (outside score arithmetic)');
  } else if (p.enslavementFlag === 'enslaved_before_office') {
    parts.push('Weathered dark basalt floor slab marks prior enslavement');
  }
  if ((p.tierAdv?.constitutional ?? 0) > 1) {
    parts.push('full-height serpentine stone piers + open skylight shaft for durable Constitutional advances');
  } else if ((p.tierAdv?.statutory_judicial ?? 0) > 1) {
    parts.push('grounded statutory stone pilasters');
  }
  if ((p.tierAdv?.executive_admin ?? 0) > 0.8) {
    parts.push('thin suspended copper blades for reversible Executive Orders');
  }
  if (p.structuralHarm >= 7.5) {
    parts.push('heavy lowered oxblood-Corten lintel constricting the passage for structural harms');
  } else if (p.structuralHarm > 1.2) {
    parts.push('inward oxblood stone wall baffles marking documented rollbacks');
  }
  if (parts.length === 0) {
    parts.push('compressed, quiet stone bay reflecting sparse federal civil-rights action');
  }
  const sentence = parts.join('; ');
  return sentence.charAt(0).toUpperCase() + sentence.slice(1) + '.';
}

// ---- CANVAS & 90-FRAME CYCLES IMAGE BUFFER ----
const canvas = document.getElementById('corridor');
const ctx = canvas.getContext('2d');
const frames = new Array(TOTAL_FRAMES).fill(null);
let loadedCount = 0;

let targetFrame = 0;
let currentFrame = 0;
let activePresIdx = 0;
let lastDrawnIdx = -1;
let isProgrammaticScroll = false;
let autoplay = false;

function drawFrame(idx) {
  const clamped = Math.max(0, Math.min(TOTAL_FRAMES - 1, Math.round(idx)));
  const img = frames[clamped];
  if (!img || !img.complete || img.naturalWidth === 0) return;
  if (clamped === lastDrawnIdx) return;
  lastDrawnIdx = clamped;

  const cw = canvas.width;
  const ch = canvas.height;
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  const scale = Math.max(cw / iw, ch / ih);
  const dw = iw * scale;
  const dh = ih * scale;
  const dx = (cw - dw) * 0.5;
  const dy = (ch - dh) * 0.5;
  ctx.drawImage(img, dx, dy, dw, dh);
}

function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  lastDrawnIdx = -1;
  drawFrame(currentFrame);
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// Load key landmark frames first, then fill all 90 frames cleanly
const loadOrder = [0, 30, 32, 34, 44, 68, 76, 84, 88];
for (let i = 0; i < TOTAL_FRAMES; i++) {
  if (!loadOrder.includes(i)) loadOrder.push(i);
}
for (const i of loadOrder) {
  const img = new Image();
  img.src = `seq/f${String(i).padStart(2, '0')}.webp`;
  img.onload = () => {
    frames[i] = img;
    loadedCount++;
    if (Math.round(currentFrame) === i || lastDrawnIdx === -1) {
      lastDrawnIdx = -1;
      drawFrame(currentFrame);
    }
  };
}

// ---- UI RENDERERS ----
const dossierEl = document.getElementById('dossier-card');
const timebarCurrent = document.getElementById('timebar-current');
const timebarProgress = document.getElementById('timebar-progress');
const ticksFill = document.getElementById('ticks-fill');
const ticksDots = document.getElementById('ticks-dots');
const railList = document.getElementById('rail-list');
const centerHint = document.getElementById('center-hint');

function renderDossier(idx) {
  const p = PRESIDENTS[idx];
  const sc = scoreClass(p.structuralNet);
  const portraitHtml = p.portraitUrl
    ? `<img src="${p.portraitUrl}" alt="${p.title}" loading="eager" />`
    : `<div class="portrait-fallback">${String(p.position).padStart(2, '0')}</div>`;

  const enslaveHtml =
    p.enslavementFlag === 'enslaved_in_office'
      ? `<div class="enslave-banner"><span class="enslave-dot"></span><span>Enslaved people in office · flagged outside score</span></div>`
      : p.enslavementFlag === 'enslaved_before_office'
        ? `<div class="enslave-banner"><span class="enslave-dot"></span><span>Enslaved people prior to office · flagged outside score</span></div>`
        : '';

  const topActs = p.acts.slice(0, 3);
  const actsHtml = topActs.length
    ? topActs
        .map((a) => {
          const cls = a.state > 0 ? 'pos' : a.state < 0 ? 'neg' : 'mix';
          const badge = a.state > 0 ? `+${a.state}` : String(a.state);
          return `
            <button type="button" class="act-item" onclick="openDrawer(${idx})">
              <span class="act-badge ${cls}">${badge}</span>
              <span class="act-body">
                <span class="act-title">${a.act}</span>
                <span class="act-meta">${a.shortLabel} · ${a.year} · ${TIER_LABELS[a.tier] ?? a.tier}</span>
              </span>
            </button>
          `;
        })
        .join('')
    : `<p style="margin:0;font-size:12px;color:var(--muted);">No major documented acts in the 12 core areas.</p>`;

  dossierEl.innerHTML = `
    <div class="dossier-head">
      <div class="portrait-frame">${portraitHtml}</div>
      <div>
        <p class="era-tag">${ERA_NAMES[p.era] ?? p.era}</p>
        <h1 class="pres-name">${p.title}</h1>
        <p class="pres-term">${p.positionLabel} · ${p.eraLabel}</p>
      </div>
    </div>
    ${enslaveHtml}
    <div class="score-strip">
      <div class="score-big ${sc}">${fmtSigned(p.structuralNet)}</div>
      <div class="score-detail">
        <div class="score-split"><span class="a">+${p.structuralAdv} adv</span> / <span class="h">-${p.structuralHarm} harm</span></div>
        <div class="score-areas">${p.documentedCount} of ${p.eraApplicableCount} era areas · Equal weight ${fmtSigned(p.equalNet)}</div>
      </div>
    </div>
    <div class="arch-reading">
      <strong>Reading this chamber</strong>
      ${architecturalNote(p)}
    </div>
    <div class="acts-list">
      <p class="acts-label">Landmark documented acts (${p.acts.length})</p>
      ${actsHtml}
    </div>
    <div class="dossier-actions">
      <button type="button" onclick="jumpToPresident(${Math.max(0, idx - 1)})">&larr; Prev</button>
      <button type="button" class="primary" onclick="openDrawer(${idx})">Inspect evidence</button>
      <button type="button" onclick="jumpToPresident(${Math.min(PRESIDENTS.length - 1, idx + 1)})">Next &rarr;</button>
    </div>
  `;

  timebarCurrent.innerHTML = `<span>${p.eraLabel}</span>${p.title} (${fmtSigned(p.structuralNet)})`;
  timebarProgress.textContent = `Bay ${String(idx + 1).padStart(2, '0')} / ${PRESIDENTS.length}`;
  ticksFill.style.width = `${(idx / (PRESIDENTS.length - 1)) * 100}%`;

  // Sync era pills
  const eraStarts = [0, 15, 19, 30, 34, 38];
  let activeEraStart = 0;
  for (const s of eraStarts) {
    if (idx >= s) activeEraStart = s;
  }
  document.querySelectorAll('.era-btn').forEach((btn) => {
    btn.classList.toggle('is-active', Number(btn.dataset.eraIdx) === activeEraStart);
  });

  // Sync ticks
  document.querySelectorAll('.tick').forEach((t, ti) => {
    t.classList.toggle('is-active', ti === idx);
  });

  // Sync right-hand live index rail and gently keep active row visible
  document.querySelectorAll('.rail-row').forEach((row) => {
    const match = Number(row.dataset.idx) === idx;
    row.classList.toggle('is-active', match);
    if (match) {
      row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  });
}

// Build bottom timeline ticks
PRESIDENTS.forEach((p, i) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'tick' + (MAJOR_INDICES.has(i) ? ' is-major' : '');
  btn.title = `${p.title} (${p.eraLabel})`;
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    jumpToPresident(i);
  });
  ticksDots.appendChild(btn);
});

// Build right-hand live chronological rail
function renderRail(filterText = '') {
  const q = filterText.trim().toLowerCase();
  railList.innerHTML = '';
  PRESIDENTS.forEach((p, i) => {
    if (q && !`${p.title} ${p.eraLabel} ${p.startYear}`.toLowerCase().includes(q)) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'rail-row' + (i === activePresIdx ? ' is-active' : '');
    btn.dataset.idx = String(i);
    btn.innerHTML = `
      <span class="rail-yr">${p.startYear}</span>
      <span class="rail-name">${p.title}</span>
      <span class="rail-score ${scoreClass(p.structuralNet)}">${fmtSigned(p.structuralNet)}</span>
    `;
    btn.addEventListener('click', () => jumpToPresident(i));
    railList.appendChild(btn);
  });
}
renderRail();
document.getElementById('rail-search').addEventListener('input', (e) => renderRail(e.target.value));

// Era header jump buttons
document.querySelectorAll('.era-btn').forEach((btn) => {
  btn.addEventListener('click', () => jumpToPresident(Number(btn.dataset.eraIdx)));
});

// ---- SCROLL <-> CORRIDOR SYNCHRONIZATION ----
const scrollTrack = document.getElementById('scroll-track');

function scrollProgressToFrame() {
  const maxScroll = Math.max(1, scrollTrack.offsetHeight - window.innerHeight);
  const progress = Math.min(1, Math.max(0, window.scrollY / maxScroll));
  return progress * (TOTAL_FRAMES - 1);
}

function jumpToPresident(idx) {
  autoplay = false;
  updateAutoplayBtn();
  const clamped = Math.max(0, Math.min(PRESIDENTS.length - 1, idx));
  const maxScroll = Math.max(1, scrollTrack.offsetHeight - window.innerHeight);
  const targetY = (clamped / (PRESIDENTS.length - 1)) * maxScroll;
  centerHint.classList.add('is-hidden');
  window.scrollTo({ top: targetY, behavior: 'smooth' });
}

window.addEventListener('scroll', () => {
  if (window.scrollY > 40) centerHint.classList.add('is-hidden');
  targetFrame = scrollProgressToFrame();
}, { passive: true });

// Dragging the bottom timeline rail
const ticksWrap = document.getElementById('ticks-wrap');
let draggingRail = false;
function scrubFromPointer(clientX) {
  const rect = ticksWrap.getBoundingClientRect();
  const frac = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
  const maxScroll = Math.max(1, scrollTrack.offsetHeight - window.innerHeight);
  window.scrollTo({ top: frac * maxScroll, behavior: 'auto' });
  centerHint.classList.add('is-hidden');
}
ticksWrap.addEventListener('pointerdown', (e) => {
  draggingRail = true;
  autoplay = false;
  updateAutoplayBtn();
  ticksWrap.setPointerCapture(e.pointerId);
  scrubFromPointer(e.clientX);
});
ticksWrap.addEventListener('pointermove', (e) => {
  if (draggingRail) scrubFromPointer(e.clientX);
});
ticksWrap.addEventListener('pointerup', () => { draggingRail = false; });

// Keyboard traversal
window.addEventListener('keydown', (e) => {
  if (document.activeElement && ['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
  if (e.key === 'Escape') {
    closeDrawer();
    closeFullIndex();
    return;
  }
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
    e.preventDefault();
    jumpToPresident(activePresIdx + 1);
  } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
    e.preventDefault();
    jumpToPresident(activePresIdx - 1);
  } else if (e.key === ' ') {
    e.preventDefault();
    toggleAutoplay();
  }
});

// Gentle Auto-Walk
const btnAutoplay = document.getElementById('btn-autoplay');
function updateAutoplayBtn() {
  btnAutoplay.textContent = autoplay ? 'Pause walk' : 'Play walk';
  btnAutoplay.classList.toggle('is-primary', autoplay);
}
function toggleAutoplay() {
  autoplay = !autoplay;
  centerHint.classList.add('is-hidden');
  updateAutoplayBtn();
}
btnAutoplay.addEventListener('click', toggleAutoplay);

// ---- EVIDENCE INSPECTOR DRAWER ----
const drawer = document.getElementById('drawer');
const drawerBackdrop = document.getElementById('drawer-backdrop');
function openDrawer(idx) {
  const p = PRESIDENTS[idx];
  document.getElementById('drawer-kicker').textContent = `${ERA_NAMES[p.era]} · ${p.positionLabel} (${p.eraLabel})`;
  document.getElementById('drawer-title').textContent = p.title;
  const body = document.getElementById('drawer-body');
  body.innerHTML = `
    <p class="drawer-summary">${p.summary || 'Documented federal record across 12 impact domains.'}</p>
    <div class="score-strip">
      <div class="score-big ${scoreClass(p.structuralNet)}">${fmtSigned(p.structuralNet)}</div>
      <div class="score-detail">
        <div class="score-split"><span class="a">+${p.structuralAdv} adv</span> / <span class="h">-${p.structuralHarm} harm</span></div>
        <div class="score-areas">${p.documentedCount} of ${p.eraApplicableCount} era areas · Equal weight ${fmtSigned(p.equalNet)}</div>
      </div>
    </div>
    ${p.acts
      .map((a) => {
        const cls = a.state > 0 ? 'pos' : a.state < 0 ? 'neg' : 'mix';
        const badge = a.state > 0 ? `+${a.state}` : String(a.state);
        return `
          <article class="drawer-act">
            <div class="drawer-act-top">
              <span class="drawer-act-title">${a.act} (${a.year})</span>
              <span class="act-badge ${cls}">${a.shortLabel} ${badge}</span>
            </div>
            <div class="drawer-tier">${TIER_LABELS[a.tier] ?? a.tierLabel ?? a.tier}</div>
            <p class="drawer-act-note">${a.note}</p>
            ${a.sourceLabel ? `<a href="${a.sourceUrl || '#'}" target="_blank" rel="noopener noreferrer" style="font-family:var(--font-mono);font-size:11px;color:var(--copper);text-decoration:none;margin-top:2px;">Source: ${a.sourceLabel} &nearr;</a>` : ''}
          </article>
        `;
      })
      .join('')}
  `;
  drawer.classList.add('is-open');
  drawerBackdrop.classList.add('is-open');
}
function closeDrawer() {
  drawer.classList.remove('is-open');
  drawerBackdrop.classList.remove('is-open');
}
document.getElementById('drawer-close').addEventListener('click', closeDrawer);
drawerBackdrop.addEventListener('click', closeDrawer);

// ---- FULL SEARCHABLE INDEX OVERLAY ----
const fullModal = document.getElementById('full-index-modal');
const fullLedger = document.getElementById('full-ledger');
const fullSearch = document.getElementById('full-search');
const fullFilter = document.getElementById('full-filter');
const fullSort = document.getElementById('full-sort');

function renderFullIndex() {
  const q = fullSearch.value.trim().toLowerCase();
  const f = fullFilter.value;
  const s = fullSort.value;
  let rows = PRESIDENTS.filter((p) => {
    if (f === 'enslaved' && !p.enslavementFlag.startsWith('enslaved_')) return false;
    if (f !== 'all' && f !== 'enslaved' && p.era !== f) return false;
    if (q) {
      const hay = `${p.title} ${p.eraLabel} ${p.acts.map((a) => a.act).join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  rows = [...rows].sort((a, b) => {
    if (s === 'newest') return b.index - a.index;
    if (s === 'highest') return b.structuralNet - a.structuralNet;
    if (s === 'lowest') return a.structuralNet - b.structuralNet;
    return a.index - b.index;
  });

  fullLedger.innerHTML = rows
    .map(
      (p) => `
      <div class="full-ledger-row">
        ${p.portraitUrl ? `<img class="full-ledger-thumb" src="${p.portraitUrl}" alt="${p.title}" loading="lazy" />` : `<div class="full-ledger-thumb"></div>`}
        <div>
          <strong style="font-size:15px;">${p.title}</strong>
          <div style="font-family:var(--font-mono);font-size:11.5px;color:var(--muted);margin-top:2px;">
            ${p.positionLabel} · ${p.eraLabel}${p.enslavementFlag === 'enslaved_in_office' ? ' · Enslaved in office' : p.enslavementFlag === 'enslaved_before_office' ? ' · Enslaved prior' : ''}
          </div>
        </div>
        <div class="hide-sm" style="font-family:var(--font-mono);font-weight:600;font-size:16px;" >
          <span class="rail-score ${scoreClass(p.structuralNet)}">${fmtSigned(p.structuralNet)}</span>
        </div>
        <div class="hide-sm" style="font-size:12.5px;color:var(--muted);">
          ${p.acts[0] ? `${p.acts[0].act} (${p.acts[0].year})` : 'No major documented act'}
        </div>
        <button type="button" class="ctrl-btn is-primary" onclick="enterBayFromIndex(${p.index})">
          Enter ${p.startYear} bay &rarr;
        </button>
      </div>
    `,
    )
    .join('');
}

function openFullIndex() {
  autoplay = false;
  updateAutoplayBtn();
  renderFullIndex();
  fullModal.classList.add('is-open');
}
function closeFullIndex() { fullModal.classList.remove('is-open'); }
window.enterBayFromIndex = function (idx) {
  closeFullIndex();
  jumpToPresident(idx);
};
window.openDrawer = openDrawer;
window.jumpToPresident = jumpToPresident;

document.getElementById('btn-open-index').addEventListener('click', openFullIndex);
document.getElementById('btn-close-index').addEventListener('click', closeFullIndex);
fullSearch.addEventListener('input', renderFullIndex);
fullFilter.addEventListener('change', renderFullIndex);
fullSort.addEventListener('change', renderFullIndex);

// ---- ANIMATION LOOP (SILKY SPRING GLIDE THROUGH 90 CYCLES FRAMES) ----
renderDossier(0);

function tick() {
  if (autoplay) {
    const maxScroll = Math.max(1, scrollTrack.offsetHeight - window.innerHeight);
    const nextY = window.scrollY + maxScroll / 1600;
    if (nextY >= maxScroll) {
      autoplay = false;
      updateAutoplayBtn();
    } else {
      window.scrollTo({ top: nextY, behavior: 'auto' });
    }
  }

  const diff = targetFrame - currentFrame;
  if (Math.abs(diff) > 0.015) {
    currentFrame += diff * 0.16;
  } else {
    currentFrame = targetFrame;
  }

  drawFrame(currentFrame);

  const presFloat = (currentFrame / (TOTAL_FRAMES - 1)) * (PRESIDENTS.length - 1);
  const nearest = Math.max(0, Math.min(PRESIDENTS.length - 1, Math.round(presFloat)));
  if (nearest !== activePresIdx) {
    activePresIdx = nearest;
    renderDossier(activePresIdx);
  }

  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
</script>
</body>
</html>
"""

OUT_HTML.write_text(HTML_TEMPLATE.replace("__PAYLOAD_JSON__", DATA_JSON), encoding="utf-8")
print("Wrote standalone interactive corridor prototype to", OUT_HTML)
