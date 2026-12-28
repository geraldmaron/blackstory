"""Build standalone interactive HTML prototype for the Presidential Archival Exhibition Table.

Combines:
  - 90 smooth Cycles WebP frames (`out/table-proto/seq/f00.webp .. f89.webp`) with all 45 real
    UV-mapped presidential portraits, bound hardcover sealed statutes, loose angled copper-clipped
    executive slips, carved 55-year Jim Crow recess, and riveted dark-iron enslavement channel.
  - Exact 3D-to-2D projected callout coordinates (`out/table-proto/table-coords.json`) so quiet
    museum-grade act callouts float directly beside the physical volumes and carved recesses.
  - Warm Archival Parchment & Ink chrome matching BlackStory's house editorial exhibition voice.
"""

from __future__ import annotations

from pathlib import Path

ROOT = Path(__file__).resolve().parent
PRES_JSON = (ROOT / "out" / "corridor-proto" / "corridor-presidents.json").read_text(encoding="utf-8")
TABLE_DIR = ROOT / "out" / "table-proto"
COORDS_JSON = (TABLE_DIR / "table-coords.json").read_text(encoding="utf-8")
OUT_HTML = TABLE_DIR / "index.html"

HTML = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>BlackStory · Presidents: 237 Years on the Archival Table (Interactive Prototype)</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;1,6..72,400&family=Outfit:wght@500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap" rel="stylesheet" />
<style>
  :root {
    --paper: #f3ede2;
    --card: rgba(250, 246, 238, 0.90);
    --card-solid: #faf6ee;
    --ink: #221f1b;
    --muted: #645c52;
    --dim: #8a8073;
    --hairline: rgba(34, 31, 27, 0.14);
    --hairline-strong: rgba(34, 31, 27, 0.26);
    --copper: #9c4b23;
    --copper-soft: rgba(156, 75, 35, 0.12);
    --adv: #1f544a;
    --adv-bg: rgba(31, 84, 74, 0.11);
    --harm: #7c241c;
    --harm-bg: rgba(124, 36, 28, 0.11);
    --iron: #1d1a17;
    --font-display: 'Outfit', system-ui, -apple-system, sans-serif;
    --font-serif: 'Newsreader', Georgia, serif;
    --font-sans: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    --font-mono: 'JetBrains Mono', ui-monospace, SFMono-Regular, monospace;
  }

  * { box-sizing: border-box; }

  html, body {
    margin: 0;
    padding: 0;
    background: var(--paper);
    color: var(--ink);
    font-family: var(--font-sans);
    -webkit-font-smoothing: antialiased;
    overflow-x: hidden;
  }

  .scroll-track {
    position: relative;
    height: 1150vh;
  }

  .stage {
    position: fixed;
    inset: 0;
    width: 100vw;
    height: 100vh;
    overflow: hidden;
    background: var(--paper);
    z-index: 1;
  }

  canvas#table-canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    display: block;
  }

  /* Exact 3D-tracked museum artifact callouts right on the table surface */
  .callout-layer {
    position: absolute;
    inset: 0;
    pointer-events: none;
    z-index: 5;
  }

  .callout-svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }

  .table-callout {
    position: absolute;
    transform: translate(-50%, -50%);
    pointer-events: auto;
    background: rgba(250, 246, 238, 0.94);
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
    border: 1px solid var(--hairline-strong);
    border-radius: 4px;
    padding: 6px 10px;
    max-width: 245px;
    cursor: pointer;
    text-align: left;
    transition: border-color 140ms ease, transform 140ms ease;
    box-shadow: 0 2px 10px rgba(34, 31, 27, 0.08);
  }
  .table-callout:hover {
    border-color: var(--copper);
    z-index: 8;
  }
  .table-callout--adv { border-left: 3px solid var(--adv); }
  .table-callout--harm { border-left: 3px solid var(--harm); }
  .table-callout--iron {
    background: rgba(29, 26, 23, 0.92);
    color: #f3ede2;
    border-color: rgba(156, 75, 35, 0.55);
    border-left: 3px solid #c97542;
  }
  .table-callout--void {
    background: rgba(235, 226, 211, 0.90);
    border: 1px dashed rgba(34, 31, 27, 0.35);
    pointer-events: none;
    text-align: center;
  }

  .tc-kicker {
    display: block;
    font-family: var(--font-mono);
    font-size: 9.5px;
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--copper);
    margin-bottom: 2px;
  }
  .table-callout--adv .tc-kicker { color: var(--adv); }
  .table-callout--harm .tc-kicker { color: var(--harm); }
  .table-callout--iron .tc-kicker { color: #e2965e; }

  .tc-title {
    display: block;
    font-size: 12px;
    font-weight: 600;
    line-height: 1.25;
    color: inherit;
  }
  .tc-sub {
    display: block;
    font-size: 10.5px;
    color: var(--muted);
    margin-top: 2px;
  }
  .table-callout--iron .tc-sub { color: #c7bdb0; }

  /* Subtle floating name plate over each visible portrait easel */
  .easel-tag {
    position: absolute;
    transform: translate(-50%, -100%);
    pointer-events: auto;
    padding: 3px 8px;
    background: rgba(250, 246, 238, 0.88);
    border: 1px solid var(--hairline);
    border-radius: 3px;
    font-family: var(--font-display);
    font-size: 11.5px;
    font-weight: 600;
    color: var(--ink);
    white-space: nowrap;
    cursor: pointer;
    transition: border-color 120ms ease, background 120ms ease;
  }
  .easel-tag:hover { border-color: var(--copper); background: var(--card-solid); }
  .easel-tag.is-active {
    background: var(--ink);
    color: #faf6ee;
    border-color: var(--ink);
  }

  /* ---- TOP BAR (ARCHIVAL MUSEUM CHROME) ---- */
  .topbar {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    z-index: 20;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 12px 22px;
    pointer-events: none;
  }
  .topbar > * { pointer-events: auto; }

  .brand-pill {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 7px 13px;
    background: var(--card);
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    border: 1px solid var(--hairline);
    border-radius: 6px;
    white-space: nowrap;
  }
  .brand-kicker {
    font-family: var(--font-mono);
    font-size: 10.5px;
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--copper);
  }
  .brand-title {
    font-family: var(--font-display);
    font-size: 14px;
    font-weight: 700;
    color: var(--ink);
  }

  .era-bar {
    display: flex;
    align-items: center;
    gap: 3px;
    padding: 4px;
    background: var(--card);
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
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
    padding: 5px 10px;
    border-radius: 4px;
    cursor: pointer;
    white-space: nowrap;
    transition: all 140ms ease;
  }
  .era-btn:hover { color: var(--ink); background: rgba(34, 31, 27, 0.05); }
  .era-btn.is-active {
    color: var(--ink);
    background: var(--copper-soft);
    border-color: rgba(156, 75, 35, 0.45);
    font-weight: 600;
  }
  .era-btn .yr {
    font-family: var(--font-mono);
    font-size: 10px;
    color: var(--copper);
    margin-right: 4px;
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
    background: var(--card);
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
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
    background: var(--ink);
    border-color: var(--ink);
    color: #faf6ee;
  }
  .ctrl-btn.is-primary:hover { background: var(--copper); border-color: var(--copper); }

  /* ---- COMPACT MUSEUM EXHIBIT PLACARD (TOP-LEFT, NEVER BLOCKS THE DIAGONAL TABLE!) ---- */
  .placard {
    position: fixed;
    left: 22px;
    top: 68px;
    width: 326px;
    z-index: 15;
    background: var(--card);
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    border: 1px solid var(--hairline);
    border-top: 3px solid var(--copper);
    border-radius: 6px;
    padding: 15px 17px;
    display: flex;
    flex-direction: column;
    gap: 10px;
    box-shadow: 0 4px 20px rgba(34, 31, 27, 0.06);
  }

  .placard-era {
    font-family: var(--font-mono);
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.07em;
    text-transform: uppercase;
    color: var(--copper);
    margin: 0;
  }
  .placard-name {
    font-family: var(--font-display);
    font-size: 24px;
    font-weight: 700;
    line-height: 1.08;
    margin: 2px 0 0;
    color: var(--ink);
  }
  .placard-term {
    font-family: var(--font-mono);
    font-size: 11.5px;
    color: var(--muted);
    margin: 3px 0 0;
  }

  .placard-enslave {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 5px 9px;
    background: var(--iron);
    color: #f3ede2;
    border-radius: 4px;
    font-size: 11px;
    font-weight: 500;
  }
  .placard-enslave-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #d4824c;
    flex: 0 0 7px;
  }

  .placard-metrics {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 10px;
    padding: 8px 10px;
    background: rgba(34, 31, 27, 0.04);
    border: 1px solid var(--hairline);
    border-radius: 5px;
  }
  .pm-score {
    font-family: var(--font-mono);
    font-size: 21px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }
  .pm-score.adv { color: var(--adv); }
  .pm-score.harm { color: var(--harm); }
  .pm-score.mixed { color: var(--copper); }

  .pm-split {
    font-family: var(--font-mono);
    font-size: 11px;
    color: var(--muted);
    text-align: right;
  }
  .pm-split .a { color: var(--adv); font-weight: 600; }
  .pm-split .h { color: var(--harm); font-weight: 600; }

  .placard-summary {
    margin: 0;
    font-family: var(--font-serif);
    font-size: 13.5px;
    line-height: 1.48;
    color: #3b352e;
    display: -webkit-box;
    -webkit-line-clamp: 3;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .placard-actions {
    display: flex;
    gap: 7px;
    padding-top: 2px;
  }
  .placard-actions button {
    flex: 1;
    padding: 7px 10px;
    border-radius: 4px;
    font-size: 11.5px;
    font-weight: 600;
    cursor: pointer;
    border: 1px solid var(--hairline-strong);
    background: var(--card-solid);
    color: var(--ink);
    transition: all 140ms ease;
  }
  .placard-actions button:hover { border-color: var(--copper); color: var(--copper); }
  .placard-actions button.primary {
    background: var(--ink);
    border-color: var(--ink);
    color: #faf6ee;
  }
  .placard-actions button.primary:hover { background: var(--copper); border-color: var(--copper); color: #fff; }

  /* ---- COMPACT VISUAL KEY (TOP-RIGHT, TELLS YOU THE ARTIFACTS AT A GLANCE) ---- */
  .table-key {
    position: fixed;
    right: 22px;
    top: 68px;
    z-index: 15;
    background: var(--card);
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    border: 1px solid var(--hairline);
    border-radius: 6px;
    padding: 10px 13px;
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 11px;
    color: var(--muted);
    max-width: 248px;
  }
  .key-row {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .key-swatch {
    width: 14px;
    height: 10px;
    border-radius: 2px;
    flex: 0 0 14px;
  }
  .key-swatch--book-adv { background: var(--adv); border-bottom: 2px solid #e6dec8; }
  .key-swatch--book-harm { background: var(--harm); border-top: 2px solid var(--ink); }
  .key-swatch--slip { background: #e8efec; border: 1px solid var(--adv); transform: rotate(-10deg); }
  .key-swatch--iron { background: var(--iron); border-bottom: 2px solid var(--copper); }
  .key-swatch--void { background: #cfc3b0; border: 1px dashed rgba(34,31,27,0.35); }
  .key-row strong { color: var(--ink); font-weight: 600; }

  /* ---- BOTTOM ARCHITECTURAL TIME RAIL ---- */
  .timebar {
    position: fixed;
    left: 22px;
    right: 22px;
    bottom: 16px;
    z-index: 20;
    background: var(--card);
    backdrop-filter: blur(18px);
    -webkit-backdrop-filter: blur(18px);
    border: 1px solid var(--hairline);
    border-radius: 8px;
    padding: 9px 18px 11px;
    display: flex;
    flex-direction: column;
    gap: 7px;
    box-shadow: 0 4px 20px rgba(34, 31, 27, 0.08);
  }
  .timebar-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-family: var(--font-mono);
    font-size: 11px;
    color: var(--muted);
  }
  .timebar-current { color: var(--ink); font-weight: 600; }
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
    background: rgba(34, 31, 27, 0.16);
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
  }
  .tick::after {
    content: '';
    width: 2px;
    height: 8px;
    background: rgba(34, 31, 27, 0.25);
    transition: all 120ms ease;
  }
  .tick.is-enslaver::after { background: var(--iron); height: 10px; }
  .tick.is-major::after { height: 15px; background: var(--copper); }
  .tick.is-active::after { width: 4px; height: 22px; background: var(--copper); }
  .tick:hover::after { height: 18px; background: var(--ink); }

  /* ---- EVIDENCE INSPECTOR DRAWER ---- */
  .drawer-backdrop {
    position: fixed;
    inset: 0;
    z-index: 40;
    background: rgba(24, 21, 18, 0.42);
    backdrop-filter: blur(4px);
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
    background: var(--card-solid);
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
    gap: 14px;
  }
  .drawer-summary {
    font-family: var(--font-serif);
    font-size: 16px;
    line-height: 1.58;
    color: var(--ink);
    margin: 0;
  }
  .drawer-act {
    padding: 13px 15px;
    background: #f4eee4;
    border: 1px solid var(--hairline);
    border-radius: 6px;
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  .drawer-act-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .drawer-act-title { font-weight: 700; font-size: 14px; color: var(--ink); }
  .drawer-act-note { font-size: 13px; line-height: 1.5; color: var(--muted); margin: 0; }
  .drawer-tier {
    font-family: var(--font-mono);
    font-size: 10.5px;
    font-weight: 600;
    color: var(--copper);
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }
  .act-badge {
    font-family: var(--font-mono);
    font-size: 10.5px;
    font-weight: 700;
    padding: 2px 6px;
    border-radius: 3px;
    white-space: nowrap;
  }
  .act-badge.pos { background: var(--adv-bg); color: var(--adv); }
  .act-badge.neg { background: var(--harm-bg); color: var(--harm); }
  .act-badge.mix { background: var(--copper-soft); color: var(--copper); }

  /* ---- FULL SEARCHABLE INDEX OVERLAY ---- */
  .full-index-modal {
    position: fixed;
    inset: 0;
    z-index: 35;
    background: rgba(243, 237, 226, 0.96);
    backdrop-filter: blur(18px);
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
    border-bottom: 1px solid var(--hairline-strong);
  }
  .full-index-controls {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
  }
  .full-index-controls input,
  .full-index-controls select {
    background: var(--card-solid);
    border: 1px solid var(--hairline-strong);
    border-radius: 5px;
    padding: 7px 10px;
    color: var(--ink);
    font-size: 12.5px;
  }
  .full-ledger-row {
    display: grid;
    grid-template-columns: 44px 1.4fr 90px 1.1fr auto;
    align-items: center;
    gap: 14px;
    padding: 11px 8px;
    border-bottom: 1px solid var(--hairline);
  }
  .full-ledger-row:hover { background: rgba(34, 31, 27, 0.03); }
  .full-ledger-thumb {
    width: 38px;
    height: 46px;
    border-radius: 3px;
    object-fit: cover;
    object-position: center 20%;
    border: 1px solid var(--hairline-strong);
    background: #e3dacb;
  }

  @media (max-width: 1020px) {
    .era-bar, .table-key { display: none; }
    .placard { width: calc(100vw - 28px); left: 14px; top: auto; bottom: 86px; }
    .full-ledger-row { grid-template-columns: 40px 1fr auto; }
    .full-ledger-row .hide-sm { display: none; }
  }
</style>
</head>
<body>

<div class="stage">
  <canvas id="table-canvas" width="1280" height="720"></canvas>
  <div class="callout-layer" id="callout-layer">
    <svg class="callout-svg" id="callout-svg" viewBox="0 0 1000 562.5" preserveAspectRatio="xMidYMid slice"></svg>
    <div id="callout-dom"></div>
  </div>
</div>

<header class="topbar">
  <div class="brand-pill">
    <span class="brand-kicker">BlackStory</span>
    <span class="brand-title">Presidents · Archival Table</span>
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
    <button type="button" class="ctrl-btn" id="btn-autoplay" title="Glide along the archival table (Space)">Play walk</button>
    <button type="button" class="ctrl-btn is-primary" id="btn-open-index">All 45 Index</button>
  </div>
</header>

<aside class="placard" id="placard" aria-live="polite"></aside>

<aside class="table-key" aria-label="How to read the archival table">
  <div class="key-row"><span class="key-swatch key-swatch--book-adv"></span><span><strong>Bound teal volumes</strong> · Durable statutes &amp; amendments</span></div>
  <div class="key-row"><span class="key-swatch key-swatch--book-harm"></span><span><strong>Redacted oxblood</strong> · Structural harms</span></div>
  <div class="key-row"><span class="key-swatch key-swatch--slip"></span><span><strong>Clipped loose slips</strong> · Reversible executive orders</span></div>
  <div class="key-row"><span class="key-swatch key-swatch--iron"></span><span><strong>Iron ledger channel</strong> · Enslavement (breaks 1865)</span></div>
  <div class="key-row"><span class="key-swatch key-swatch--void"></span><span><strong>Carved north recess</strong> · 55-year Jim Crow trough</span></div>
</aside>

<footer class="timebar">
  <div class="timebar-top">
    <div class="timebar-current" id="timebar-current"></div>
    <div id="timebar-progress">Station 01 / 45</div>
  </div>
  <div class="ticks-wrap" id="ticks-wrap" role="slider" aria-label="Chronological timeline 1789 to present" aria-valuemin="1" aria-valuemax="45" aria-valuenow="1" tabindex="0">
    <div class="ticks-track"></div>
    <div class="ticks-fill" id="ticks-fill"></div>
    <div class="ticks-dots" id="ticks-dots"></div>
  </div>
</footer>

<main class="scroll-track" id="scroll-track" aria-label="Scroll along the 237-year presidential archival table"></main>

<div class="drawer-backdrop" id="drawer-backdrop"></div>
<section class="drawer" id="drawer" role="dialog" aria-modal="true" aria-label="Presidential evidence inspector">
  <div class="drawer-head">
    <div>
      <p class="placard-era" id="drawer-kicker"></p>
      <h2 class="placard-name" id="drawer-title" style="font-size:21px;"></h2>
    </div>
    <button type="button" class="ctrl-btn" id="drawer-close">Close</button>
  </div>
  <div class="drawer-body" id="drawer-body"></div>
</section>

<section class="full-index-modal" id="full-index-modal" aria-label="Full searchable presidents index">
  <div class="full-index-inner">
    <div class="full-index-top">
      <div>
        <p class="placard-era">Unified Presidential Archive</p>
        <h2 class="placard-name" style="font-size:28px;">All 45 Presidencies</h2>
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
        <button type="button" class="ctrl-btn is-primary" id="btn-close-index">Return to Table</button>
      </div>
    </div>
    <div id="full-ledger"></div>
  </div>
</section>

<script>
const PRESIDENTS = __PRES_JSON__.presidents;
const COORDS = __COORDS_JSON__.frames;
const TOTAL_FRAMES = COORDS.length;
const MAJOR_INDICES = new Set([0, 15, 19, 30, 34, 38, 44]);

const ERA_NAMES = {
  founding_antebellum: 'Founding & Slavery · 1789-1860',
  civil_war_reconstruction: 'Civil War & Reconstruction · 1861-1877',
  jim_crow: 'Jim Crow Recess · 1877-1933',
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

// Canvas & 90-frame Cycles buffer
const canvas = document.getElementById('table-canvas');
const ctx = canvas.getContext('2d');
const frames = new Array(TOTAL_FRAMES).fill(null);

let targetFrame = 0;
let currentFrame = 0;
let activePresIdx = 0;
let lastDrawnIdx = -1;
let autoplay = false;

let coverRect = { dx: 0, dy: 0, dw: 1280, dh: 720 };

function computeCover(iw, ih) {
  const cw = window.innerWidth;
  const ch = window.innerHeight;
  const scale = Math.max(cw / iw, ch / ih);
  const dw = iw * scale;
  const dh = ih * scale;
  return { dx: (cw - dw) * 0.5, dy: (ch - dh) * 0.5, dw, dh };
}

function normToScreen(nx, ny) {
  return [coverRect.dx + nx * coverRect.dw, coverRect.dy + ny * coverRect.dh];
}

function drawFrame(idx) {
  const clamped = Math.max(0, Math.min(TOTAL_FRAMES - 1, Math.round(idx)));
  const img = frames[clamped];
  if (!img || !img.complete || img.naturalWidth === 0) return;
  if (clamped === lastDrawnIdx) return;
  lastDrawnIdx = clamped;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  coverRect = computeCover(img.naturalWidth, img.naturalHeight);
  ctx.drawImage(
    img,
    coverRect.dx * dpr,
    coverRect.dy * dpr,
    coverRect.dw * dpr,
    coverRect.dh * dpr,
  );
  renderTableCallouts(clamped);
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

const loadOrder = [0, 30, 32, 34, 44, 68, 76, 84, 88];
for (let i = 0; i < TOTAL_FRAMES; i++) if (!loadOrder.includes(i)) loadOrder.push(i);
for (const i of loadOrder) {
  const img = new Image();
  img.src = `seq/f${String(i).padStart(2, '0')}.webp`;
  img.onload = () => {
    frames[i] = img;
    if (Math.round(currentFrame) === i || lastDrawnIdx === -1) {
      lastDrawnIdx = -1;
      drawFrame(currentFrame);
    }
  };
}

// ---- ON-TABLE 3D-TRACKED STORY CALLOUTS ----
const calloutDom = document.getElementById('callout-dom');
const calloutSvg = document.getElementById('callout-svg');

function renderTableCallouts(frameIdx) {
  const fc = COORDS[frameIdx];
  if (!fc) return;
  const cw = window.innerWidth;
  const ch = window.innerHeight;
  calloutSvg.setAttribute('viewBox', `0 0 ${cw} ${ch}`);
  calloutSvg.setAttribute('preserveAspectRatio', 'none');

  let domHtml = '';
  let svgHtml = '';

  // 1. Subtle portrait easel name tags for the active + next 2 stations cleanly on screen
  for (const [kStr, pts] of Object.entries(fc.pts)) {
    const k = Number(kStr);
    const p = PRESIDENTS[k];
    if (!p) continue;
    const [ex, ey] = normToScreen(pts.easel[0], pts.easel[1]);
    if (ex < 355 || ex > cw - 80 || ey < 75 || ey > ch - 110) continue;
    const isAct = k === activePresIdx;
    if (!isAct && Math.abs(k - activePresIdx) > 2) continue;
    domHtml += `
      <button type="button" class="easel-tag ${isAct ? 'is-active' : ''}"
        style="left:${ex.toFixed(1)}px;top:${(ey - 8).toFixed(1)}px;"
        onclick="${isAct ? `openDrawer(${k})` : `jumpToPresident(${k})`}">
        ${p.title}
      </button>
    `;
  }

  // 2. Active president's top North Advance artifact & top South Harm artifact callouts!
  const actPts = fc.pts[String(activePresIdx)];
  const p = PRESIDENTS[activePresIdx];
  if (actPts && p) {
    const topAdv = p.acts.find((a) => a.state > 0);
    const topHarm = p.acts.find((a) => a.state < 0);

    if (topAdv) {
      const [ax, ay] = normToScreen(actPts.adv[0], actPts.adv[1]);
      if (ax > 340 && ax < cw - 120 && ay > 95 && ay < ch - 130) {
        const lx = Math.max(390, Math.min(cw - 150, ax - 35));
        const ly = Math.max(105, ay - 62);
        svgHtml += `<line x1="${ax}" y1="${ay}" x2="${lx}" y2="${ly + 16}" stroke="#1f544a" stroke-width="1.25" stroke-opacity="0.65" />`;
        svgHtml += `<circle cx="${ax}" cy="${ay}" r="3.5" fill="#1f544a" />`;
        domHtml += `
          <button type="button" class="table-callout table-callout--adv"
            style="left:${lx.toFixed(1)}px;top:${ly.toFixed(1)}px;"
            onclick="openDrawer(${activePresIdx})">
            <span class="tc-kicker">${topAdv.shortLabel} · ${topAdv.year} · ${TIER_LABELS[topAdv.tier] ?? topAdv.tier}</span>
            <span class="tc-title">${topAdv.act}</span>
          </button>
        `;
      }
    }

    if (topHarm) {
      const [hx, hy] = normToScreen(actPts.harm[0], actPts.harm[1]);
      if (hx > 330 && hx < cw - 120 && hy > 95 && hy < ch - 135) {
        const lx = Math.max(410, Math.min(cw - 150, hx + 65));
        const ly = Math.min(ch - 145, hy + 58);
        svgHtml += `<line x1="${hx}" y1="${hy}" x2="${lx}" y2="${ly - 16}" stroke="#7c241c" stroke-width="1.25" stroke-opacity="0.65" />`;
        svgHtml += `<circle cx="${hx}" cy="${hy}" r="3.5" fill="#7c241c" />`;
        domHtml += `
          <button type="button" class="table-callout table-callout--harm"
            style="left:${lx.toFixed(1)}px;top:${ly.toFixed(1)}px;"
            onclick="openDrawer(${activePresIdx})">
            <span class="tc-kicker">${topHarm.shortLabel} · ${topHarm.year} · ${TIER_LABELS[topHarm.tier] ?? topHarm.tier}</span>
            <span class="tc-title">${topHarm.act}</span>
          </button>
        `;
      }
    }
  }

  // 3. Historical landscape markers when visible in frame: 1865 Abolition Break & 55-Year Jim Crow Carved Void!
  if (fc.break1865 && activePresIdx >= 12 && activePresIdx <= 19) {
    const [bx, by] = normToScreen(fc.break1865[0], fc.break1865[1]);
    if (bx > 360 && bx < cw - 120 && by > 100 && by < ch - 125) {
      domHtml += `
        <div class="table-callout table-callout--iron" style="left:${bx.toFixed(1)}px;top:${(by - 28).toFixed(1)}px;pointer-events:none;">
          <span class="tc-kicker">1865 · 13th Amendment Break</span>
          <span class="tc-title">Enslavement channel terminates</span>
        </div>
      `;
    }
  }

  if (fc.jcVoid && activePresIdx >= 18 && activePresIdx <= 29) {
    const [vx, vy] = normToScreen(fc.jcVoid[0], fc.jcVoid[1]);
    if (vx > 380 && vx < cw - 120 && vy > 110 && vy < ch - 140) {
      domHtml += `
        <div class="table-callout table-callout--void" style="left:${vx.toFixed(1)}px;top:${vy.toFixed(1)}px;">
          <span class="tc-kicker">1877 to 1933 · Carved Recess</span>
          <span class="tc-title">55-Year Jim Crow Trough</span>
          <span class="tc-sub">Federal retreat from civil-rights statutes</span>
        </div>
      `;
    }
  }

  calloutSvg.innerHTML = svgHtml;
  calloutDom.innerHTML = domHtml;
}

// ---- PLACARD & TIME RAIL ----
const placardEl = document.getElementById('placard');
const timebarCurrent = document.getElementById('timebar-current');
const timebarProgress = document.getElementById('timebar-progress');
const ticksFill = document.getElementById('ticks-fill');
const ticksDots = document.getElementById('ticks-dots');

function renderPlacard(idx) {
  const p = PRESIDENTS[idx];
  const sc = scoreClass(p.structuralNet);
  const enslaveHtml =
    p.enslavementFlag === 'enslaved_in_office'
      ? `<div class="placard-enslave"><span class="placard-enslave-dot"></span><span>Enslaved people in office · iron foundation channel</span></div>`
      : p.enslavementFlag === 'enslaved_before_office'
        ? `<div class="placard-enslave"><span class="placard-enslave-dot"></span><span>Enslaved people prior to office · outside score</span></div>`
        : '';

  placardEl.innerHTML = `
    <div>
      <p class="placard-era">${ERA_NAMES[p.era] ?? p.era}</p>
      <h1 class="placard-name">${p.title}</h1>
      <p class="placard-term">${p.positionLabel} · ${p.eraLabel}</p>
    </div>
    ${enslaveHtml}
    <div class="placard-metrics">
      <span class="pm-score ${sc}">${fmtSigned(p.structuralNet)}</span>
      <div class="pm-split">
        <div><span class="a">+${p.structuralAdv} adv</span> / <span class="h">-${p.structuralHarm} harm</span></div>
        <div>${p.documentedCount}/${p.eraApplicableCount} era areas · Equal ${fmtSigned(p.equalNet)}</div>
      </div>
    </div>
    <p class="placard-summary">${p.summary || ''}</p>
    <div class="placard-actions">
      <button type="button" onclick="jumpToPresident(${Math.max(0, idx - 1)})">&larr; Prev</button>
      <button type="button" class="primary" onclick="openDrawer(${idx})">Inspect (${p.acts.length})</button>
      <button type="button" onclick="jumpToPresident(${Math.min(PRESIDENTS.length - 1, idx + 1)})">Next &rarr;</button>
    </div>
  `;

  timebarCurrent.innerHTML = `<span>${p.eraLabel}</span>${p.title} (${fmtSigned(p.structuralNet)})`;
  timebarProgress.textContent = `Station ${String(idx + 1).padStart(2, '0')} / ${PRESIDENTS.length}`;
  ticksFill.style.width = `${(idx / (PRESIDENTS.length - 1)) * 100}%`;

  const eraStarts = [0, 15, 19, 30, 34, 38];
  let activeEraStart = 0;
  for (const s of eraStarts) if (idx >= s) activeEraStart = s;
  document.querySelectorAll('.era-btn').forEach((btn) => {
    btn.classList.toggle('is-active', Number(btn.dataset.eraIdx) === activeEraStart);
  });
  document.querySelectorAll('.tick').forEach((t, ti) => {
    t.classList.toggle('is-active', ti === idx);
  });
}

PRESIDENTS.forEach((p, i) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className =
    'tick' +
    (MAJOR_INDICES.has(i) ? ' is-major' : '') +
    (p.enslavementFlag.startsWith('enslaved_') ? ' is-enslaver' : '');
  btn.title = `${p.title} (${p.eraLabel})`;
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    jumpToPresident(i);
  });
  ticksDots.appendChild(btn);
});

document.querySelectorAll('.era-btn').forEach((btn) => {
  btn.addEventListener('click', () => jumpToPresident(Number(btn.dataset.eraIdx)));
});

// ---- SCROLL & SCRUB ----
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
  window.scrollTo({ top: (clamped / (PRESIDENTS.length - 1)) * maxScroll, behavior: 'smooth' });
}

window.addEventListener('scroll', () => { targetFrame = scrollProgressToFrame(); }, { passive: true });

const ticksWrap = document.getElementById('ticks-wrap');
let draggingRail = false;
function scrubFromPointer(clientX) {
  const rect = ticksWrap.getBoundingClientRect();
  const frac = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
  const maxScroll = Math.max(1, scrollTrack.offsetHeight - window.innerHeight);
  window.scrollTo({ top: frac * maxScroll, behavior: 'auto' });
}
ticksWrap.addEventListener('pointerdown', (e) => {
  draggingRail = true;
  autoplay = false;
  updateAutoplayBtn();
  ticksWrap.setPointerCapture(e.pointerId);
  scrubFromPointer(e.clientX);
});
ticksWrap.addEventListener('pointermove', (e) => { if (draggingRail) scrubFromPointer(e.clientX); });
ticksWrap.addEventListener('pointerup', () => { draggingRail = false; });

window.addEventListener('keydown', (e) => {
  if (document.activeElement && ['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
  if (e.key === 'Escape') { closeDrawer(); closeFullIndex(); return; }
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); jumpToPresident(activePresIdx + 1); }
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); jumpToPresident(activePresIdx - 1); }
  else if (e.key === ' ') { e.preventDefault(); toggleAutoplay(); }
});

const btnAutoplay = document.getElementById('btn-autoplay');
function updateAutoplayBtn() {
  btnAutoplay.textContent = autoplay ? 'Pause walk' : 'Play walk';
  btnAutoplay.classList.toggle('is-primary', autoplay);
}
function toggleAutoplay() { autoplay = !autoplay; updateAutoplayBtn(); }
btnAutoplay.addEventListener('click', toggleAutoplay);

// ---- EVIDENCE DRAWER ----
const drawer = document.getElementById('drawer');
const drawerBackdrop = document.getElementById('drawer-backdrop');
function openDrawer(idx) {
  const p = PRESIDENTS[idx];
  document.getElementById('drawer-kicker').textContent = `${ERA_NAMES[p.era]} · ${p.positionLabel} (${p.eraLabel})`;
  document.getElementById('drawer-title').textContent = p.title;
  document.getElementById('drawer-body').innerHTML = `
    <p class="drawer-summary">${p.summary || ''}</p>
    <div class="placard-metrics">
      <span class="pm-score ${scoreClass(p.structuralNet)}">${fmtSigned(p.structuralNet)}</span>
      <div class="pm-split">
        <div><span class="a">+${p.structuralAdv} adv</span> / <span class="h">-${p.structuralHarm} harm</span></div>
        <div>${p.documentedCount}/${p.eraApplicableCount} era areas · Equal ${fmtSigned(p.equalNet)}</div>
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
function closeDrawer() { drawer.classList.remove('is-open'); drawerBackdrop.classList.remove('is-open'); }
document.getElementById('drawer-close').addEventListener('click', closeDrawer);
drawerBackdrop.addEventListener('click', closeDrawer);

// ---- FULL INDEX OVERLAY ----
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
    if (q && !`${p.title} ${p.eraLabel} ${p.acts.map((a) => a.act).join(' ')}`.toLowerCase().includes(q)) return false;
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
          <div style="font-family:var(--font-mono);font-size:11px;color:var(--muted);margin-top:2px;">
            ${p.positionLabel} · ${p.eraLabel}${p.enslavementFlag === 'enslaved_in_office' ? ' · Enslaved in office' : p.enslavementFlag === 'enslaved_before_office' ? ' · Enslaved prior' : ''}
          </div>
        </div>
        <div class="hide-sm" style="font-family:var(--font-mono);font-weight:700;font-size:15px;color:${p.structuralNet >= 10 ? 'var(--adv)' : p.structuralNet <= -10 ? 'var(--harm)' : 'var(--copper)'};">
          ${fmtSigned(p.structuralNet)}
        </div>
        <div class="hide-sm" style="font-size:12.5px;color:var(--muted);">
          ${p.acts[0] ? `${p.acts[0].act} (${p.acts[0].year})` : 'No major documented act'}
        </div>
        <button type="button" class="ctrl-btn is-primary" onclick="glideToFromIndex(${p.index})">
          Glide to ${p.startYear} &rarr;
        </button>
      </div>
    `,
    )
    .join('');
}

function openFullIndex() { autoplay = false; updateAutoplayBtn(); renderFullIndex(); fullModal.classList.add('is-open'); }
function closeFullIndex() { fullModal.classList.remove('is-open'); }
window.glideToFromIndex = function (idx) { closeFullIndex(); jumpToPresident(idx); };
window.openDrawer = openDrawer;
window.jumpToPresident = jumpToPresident;

document.getElementById('btn-open-index').addEventListener('click', openFullIndex);
document.getElementById('btn-close-index').addEventListener('click', closeFullIndex);
fullSearch.addEventListener('input', renderFullIndex);
fullFilter.addEventListener('change', renderFullIndex);
fullSort.addEventListener('change', renderFullIndex);

renderPlacard(0);

function tick() {
  if (autoplay) {
    const maxScroll = Math.max(1, scrollTrack.offsetHeight - window.innerHeight);
    const nextY = window.scrollY + maxScroll / 1600;
    if (nextY >= maxScroll) { autoplay = false; updateAutoplayBtn(); }
    else { window.scrollTo({ top: nextY, behavior: 'auto' }); }
  }
  const diff = targetFrame - currentFrame;
  currentFrame = Math.abs(diff) > 0.015 ? currentFrame + diff * 0.16 : targetFrame;

  const presFloat = (currentFrame / (TOTAL_FRAMES - 1)) * (PRESIDENTS.length - 1);
  const nearest = Math.max(0, Math.min(PRESIDENTS.length - 1, Math.round(presFloat)));
  if (nearest !== activePresIdx) {
    activePresIdx = nearest;
    renderPlacard(activePresIdx);
    lastDrawnIdx = -1;
  }
  drawFrame(currentFrame);
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
</script>
</body>
</html>
"""

OUT_HTML.write_text(HTML.replace("__PRES_JSON__", PRES_JSON).replace("__COORDS_JSON__", COORDS_JSON), encoding="utf-8")
print("Wrote Archival Exhibition Table HTML prototype to", OUT_HTML)
