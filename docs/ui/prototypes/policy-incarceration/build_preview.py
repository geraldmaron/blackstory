"""Build the interactive 3-beat Policy & Incarceration visual-essay prototype.

Follows BlackStory's `docs/ui/patterns-visual-essay.md` contract:
  - Pure flat-matte Blender Cycles geometry leaves `render_plates.py` (`beat-1..3.png`).
  - Browser renders accessible HTML labels at exact 3D-projected coordinates (`beats.json`),
    in-frame evidence-lane badges (STATUTORY RULE / OBSERVED / ARCHIVAL GAP), an interactive
    deterministic 21 U.S.C. 841 calculator, a structured source-conflict card (BJS 2012/2013
    vintage seam), light/dark theme toggle, and reduced-motion step controls.

Writes:
  - out/policy-incarceration-preview.html
"""

from __future__ import annotations

import base64
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "out"
DATA = json.loads((OUT / "beats.json").read_text(encoding="utf-8"))
ANCHORS = DATA["anchors"]


def b64_png(filename: str) -> str:
    raw = (OUT / filename).read_bytes()
    return "data:image/png;base64," + base64.b64encode(raw).decode("ascii")


BEATS = [
    {
        "id": "beat_1_statute",
        "step": "1",
        "lane": "STATUTORY RULE",
        "laneClass": "lane-rule",
        "kicker": "21 U.S.C. 841(b)(1) · 1986 & 2010",
        "title": "What the law wrote: 5 grams vs. 500 grams on the same 5-year trigger",
        "body": (
            "Under the Anti-Drug Abuse Act of 1986 (Pub. L. 99-570), 5 grams of cocaine base "
            "(crack) triggered the same 60-month federal mandatory minimum as 500 grams of powder "
            "cocaine: a 100-to-1 weight ratio. The Fair Sentencing Act of 2010 (Pub. L. 111-220) "
            "raised the crack trigger to 28 grams against an unchanged 500-gram powder slab (18:1). "
            "A 28-gram crack offense still hit the 60-month statutory floor under both laws, and "
            "retroactivity waited eight more years for Section 404 of the First Step Act (2018)."
        ),
        "img": "beat-1-statute.png",
        "inFrameKey": "Ruled Brass on Blueprint = Statutory rule on paper (not observed receipt)",
        "sourceLine": "Pub. L. 99-570 (100 Stat. 3207); Pub. L. 111-220 (124 Stat. 2372); Pub. L. 115-391 sec. 404",
        "pins": [
            {"key": "crack_1986", "label": "1986: 5g crack = 60 mo floor", "tone": "copper", "dx": 82, "dy": -30},
            {"key": "powder_1986", "label": "1986: 500g powder = 60 mo floor (100:1)", "tone": "ink", "dx": 0, "dy": -26},
            {"key": "crack_2010", "label": "2010: 28g crack = still 60 mo floor", "tone": "copper", "dx": 96, "dy": -28},
            {"key": "powder_2010", "label": "2010: 500g powder unchanged (18:1)", "tone": "ink", "dx": 0, "dy": 26},
            {"key": "bench_28g", "label": "28g cut: 60m crack vs 0m powder in both eras", "tone": "rule", "dx": 105, "dy": 26},
        ],
    },
    {
        "id": "beat_2_enforcement",
        "step": "2",
        "lane": "OBSERVED · USSC",
        "laneClass": "lane-observed",
        "kicker": "U.S. Sentencing Commission · FY2013 to FY2025",
        "title": "Who faced the federal crack docket after the 2010 and 2018 reforms",
        "body": (
            "Average federal crack trafficking sentences fell from 96 months in FY2013 to 60 months "
            "in FY2023 (briefly below powder's 68 months), then rose back to 70 months in FY2025 "
            "versus 68 months for powder. Across every reported year from FY2016 through FY2025, "
            "Black defendants made up 73% to 82.6% of federal crack trafficking offenders. Years "
            "absent from the published USSC Quick Facts fixture (FY2015 sentences; FY2019 race share) "
            "stay visibly recessed rather than interpolated."
        ),
        "img": "beat-2-enforcement.png",
        "inFrameKey": "Solid Copper / Ink / Bank = Observed USSC records · Recessed slot = Unrecorded year",
        "sourceLine": "USSC Quick Facts: Crack & Powder Cocaine Trafficking Offenses, FY2013-FY2025 (verified CSV fixture)",
        "pins": [
            {"key": "crack_2013", "label": "FY2013 crack avg: 96 mo", "tone": "copper", "dx": 32, "dy": -34},
            {"key": "crack_2023", "label": "FY2023: 60 mo (powder 68)", "tone": "bank", "dx": -12, "dy": -36},
            {"key": "crack_2025", "label": "FY2025: 70 mo (powder 68)", "tone": "copper", "dx": -18, "dy": 32},
            {"key": "gap_2015", "label": "FY2015: gap (not interpolated)", "tone": "gap", "dx": 8, "dy": 22},
            {"key": "share_2016", "label": "FY2016: 82.6% Black", "tone": "ink", "dx": 28, "dy": -32},
            {"key": "share_2025", "label": "FY2025: 73% Black", "tone": "copper", "dx": -24, "dy": -32},
            {"key": "gap_2019", "label": "FY2019: unrecorded", "tone": "gap", "dx": 0, "dy": 22},
        ],
    },
    {
        "id": "beat_3_system_scale",
        "step": "3",
        "lane": "OBSERVED + GAP · BJS",
        "laneClass": "lane-observed",
        "kicker": "Bureau of Justice Statistics · System Scale & Coverage Seam",
        "title": "Why one federal statute cannot explain the whole prison system",
        "body": (
            "In 2023, state prisons held 405 sentenced adults per 100,000 US adults compared to 54 "
            "in federal prisons (~88% state, ~12% federal). Placing federal statute mechanics beside "
            "national imprisonment rates keeps scale honest: Black adult imprisonment fell 33% from "
            "1,818 (2013) to 1,218 (2023) per 100,000, yet stayed 5.27x the white adult rate (231). "
            "The 1987-2009 national per-race rate gap stays carved into the table, and a brass blade "
            "marks the 2012/2013 BJS denominator seam."
        ),
        "img": "beat-3-system-scale.png",
        "inFrameKey": "Solid Ink / Copper / Bank = Observed BJS · Recessed Trough = 1987-2009 Gap · Brass Blade = 2012/2013 Seam",
        "sourceLine": "BJS NCJ-125618 (1926-1986 admissions); BJS NCJ 310197 Table 6 (2013-2023 adult rates)",
        "pins": [
            {"key": "state_2023", "label": "2023 State: 405 / 100k (~88%)", "tone": "ink", "dx": 18, "dy": -34},
            {"key": "federal_2023", "label": "2023 Federal: 54 / 100k (~12%)", "tone": "copper", "dx": 16, "dy": -26},
            {"key": "adm_1926", "label": "1926: 21% Black adm.", "tone": "ink", "dx": 10, "dy": -30},
            {"key": "adm_1986", "label": "1986: 44% Black adm.", "tone": "copper", "dx": -6, "dy": -32},
            {"key": "gap_trough", "label": "1987-2009: unverified annual rate gap", "tone": "gap", "dx": 0, "dy": 0},
            {"key": "vintage_seam", "label": "2012/2013 denominator seam", "tone": "rule", "dx": -10, "dy": -16},
            {"key": "bjs_black_2013", "label": "2013 Black: 1,818 / 100k", "tone": "copper", "dx": -14, "dy": -32},
            {"key": "bjs_black_2023", "label": "2023 Black: 1,218 (5.27x white 231)", "tone": "copper", "dx": -64, "dy": -30},
        ],
    },
]


def render_html() -> str:
    beats_payload = []
    for beat in BEATS:
        beats_payload.append(
            {
                **beat,
                "imgData": b64_png(beat["img"]),
                "anchors": ANCHORS[beat["id"]],
            }
        )

    beats_json = json.dumps(beats_payload)

    return f"""<!DOCTYPE html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>BlackStory Visual Essay Prototype — Policy &amp; Incarceration</title>
<style>
  :root {{
    --paper: #F7F3EE;
    --surface: #FFFCF6;
    --ink: #272520;
    --muted: #676054;
    --rule: #DCD4C6;
    --copper: #984824;
    --bank: #50716F;
    --brass: #B88338;
    --brass-bg: #F3E5CD;
    --gap-bg: #E5DDD0;
    --font-sans: "Outfit", -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif;
    --font-serif: "Newsreader", Georgia, "Times New Roman", serif;
    --font-mono: ui-monospace, SFMono-Regular, Menlo, monospace;
  }}
  [data-theme="dark"] {{
    --paper: #141311;
    --surface: #201E1A;
    --ink: #ECE6DC;
    --muted: #B6AEA0;
    --rule: #343028;
    --copper: #E0875C;
    --bank: #8CB5B2;
    --brass: #E9BF85;
    --brass-bg: #2C251A;
    --gap-bg: #28251F;
  }}
  * {{ box-sizing: border-box; }}
  body {{
    margin: 0;
    background: var(--paper);
    color: var(--ink);
    font-family: var(--font-sans);
    line-height: 1.5;
  }}
  header {{
    max-width: 1180px;
    margin: 0 auto;
    padding: 28px 24px 16px;
    border-bottom: 1px solid var(--rule);
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    gap: 16px;
    flex-wrap: wrap;
  }}
  .kicker {{
    font-size: 12px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--copper);
    font-weight: 600;
  }}
  h1 {{
    margin: 6px 0 4px;
    font-family: var(--font-serif);
    font-size: clamp(24px, 3vw, 34px);
    font-weight: 500;
    line-height: 1.15;
  }}
  .subtitle {{
    margin: 0;
    color: var(--muted);
    font-size: 14px;
    max-width: 720px;
  }}
  .controls {{
    display: flex;
    gap: 8px;
    align-items: center;
  }}
  button {{
    font: inherit;
    font-size: 13px;
    padding: 7px 12px;
    background: var(--surface);
    color: var(--ink);
    border: 1px solid var(--rule);
    cursor: pointer;
  }}
  button[aria-pressed="true"], button.active {{
    border-color: var(--copper);
    color: var(--copper);
    font-weight: 600;
  }}
  main {{
    max-width: 1180px;
    margin: 0 auto;
    padding: 20px 24px 48px;
    display: grid;
    grid-template-columns: minmax(0, 1.55fr) minmax(300px, 0.95fr);
    gap: 24px;
    align-items: start;
  }}
  @media (max-width: 960px) {{
    main {{ grid-template-columns: 1fr; }}
  }}
  .stage-card {{
    background: var(--surface);
    border: 1px solid var(--rule);
  }}
  .stage-bar {{
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 10px 14px;
    border-bottom: 1px solid var(--rule);
    gap: 10px;
    flex-wrap: wrap;
  }}
  .lane-badge {{
    font-family: var(--font-mono);
    font-size: 11px;
    font-weight: 700;
    padding: 3px 8px;
    letter-spacing: 0.05em;
    border: 1px solid currentColor;
  }}
  .lane-rule {{ color: var(--brass); background: var(--brass-bg); }}
  .lane-observed {{ color: var(--copper); background: transparent; }}
  .frame-wrap {{
    position: relative;
    width: 100%;
    aspect-ratio: 16 / 9;
    overflow: hidden;
    background: #EFE8DD;
  }}
  .frame-wrap img {{
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }}
  .pin {{
    position: absolute;
    transform: translate(-50%, -50%);
    font-size: 11px;
    font-weight: 600;
    padding: 3px 7px;
    background: rgba(255, 252, 246, 0.94);
    color: #272520;
    border: 1px solid #746C5E;
    white-space: nowrap;
    pointer-events: none;
  }}
  .pin.copper {{ border-color: #984824; color: #7C3718; }}
  .pin.bank {{ border-color: #50716F; color: #314C4A; }}
  .pin.rule {{ border-color: #B88338; background: #FBF1DF; color: #5E3F0F; }}
  .pin.gap {{ border-style: dashed; border-color: #746C5E; background: #EAE2D6; color: #4A443A; }}
  .in-frame-key {{
    position: absolute;
    left: 10px;
    bottom: 10px;
    right: 10px;
    display: flex;
    justify-content: space-between;
    gap: 12px;
    font-family: var(--font-mono);
    font-size: 10.5px;
    padding: 5px 9px;
    background: rgba(247, 243, 238, 0.92);
    color: #272520;
    border: 1px solid #B9AE9B;
  }}
  .step-tabs {{
    display: flex;
    border-top: 1px solid var(--rule);
  }}
  .step-tabs button {{
    flex: 1;
    border: 0;
    border-right: 1px solid var(--rule);
    text-align: left;
    padding: 12px 14px;
  }}
  .step-tabs button:last-child {{ border-right: 0; }}
  .rail {{
    display: flex;
    flex-direction: column;
    gap: 16px;
  }}
  .panel {{
    background: var(--surface);
    border: 1px solid var(--rule);
    padding: 16px 18px;
  }}
  .panel h2 {{
    margin: 6px 0 10px;
    font-family: var(--font-serif);
    font-size: 21px;
    font-weight: 500;
    line-height: 1.25;
  }}
  .panel p {{
    margin: 0 0 10px;
    font-size: 14px;
  }}
  .source-line {{
    font-family: var(--font-mono);
    font-size: 11px;
    color: var(--muted);
    border-top: 1px solid var(--rule);
    padding-top: 10px;
    margin-top: 12px;
  }}
  .calc-grid {{
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
    margin-top: 10px;
  }}
  .calc-box {{
    border: 1px solid var(--rule);
    padding: 10px;
    background: var(--paper);
  }}
  .calc-val {{
    font-family: var(--font-mono);
    font-size: 20px;
    font-weight: 700;
    margin-top: 4px;
  }}
  .calc-presets {{
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
    margin: 10px 0 8px;
  }}
  .conflict-box {{
    border-left: 3px solid var(--brass);
    padding-left: 12px;
    font-size: 13px;
  }}
  .disclaimer {{
    font-size: 12px;
    color: var(--muted);
    border: 1px solid var(--rule);
    padding: 12px 14px;
    background: var(--paper);
  }}
</style>
</head>
<body>
<header>
  <div>
    <div class="kicker">BlackStory Visual Essay Prototype · Four-Lane Evidence Grammar</div>
    <h1>Five Grams, One Hundred to One, and the Scale of the System</h1>
    <p class="subtitle">
      Separating written statutory mechanics (21 U.S.C. 841) from observed federal sentencing
      dockets (USSC) and national imprisonment scale (BJS), with archival gaps left visible.
    </p>
  </div>
  <div class="controls">
    <button id="themeBtn" type="button">Toggle Dark Theme</button>
  </div>
</header>

<main>
  <section class="stage-card" aria-label="Blender visual essay stage">
    <div class="stage-bar">
      <span id="laneBadge" class="lane-badge lane-rule">STATUTORY RULE</span>
      <span id="kickerTop" style="font-size:12px;color:var(--muted);"></span>
    </div>
    <div class="frame-wrap" id="frameWrap">
      <img id="plateImg" alt="Blender archival plate" />
      <div id="pinsLayer"></div>
      <div class="in-frame-key">
        <span id="keyText"></span>
        <span>BlackStory · Juxtaposition != Causation</span>
      </div>
    </div>
    <div class="step-tabs" role="tablist">
      <button type="button" data-idx="0" class="active">1 · Statute on Paper<br><small style="color:var(--muted)">21 U.S.C. 841 (1986/2010)</small></button>
      <button type="button" data-idx="1">2 · Federal Docket<br><small style="color:var(--muted)">USSC FY2013-FY2025</small></button>
      <button type="button" data-idx="2">3 · System Scale &amp; Gap<br><small style="color:var(--muted)">BJS 1926-2023</small></button>
    </div>
  </section>

  <aside class="rail">
    <article class="panel">
      <div class="kicker" id="beatKicker"></div>
      <h2 id="beatTitle"></h2>
      <p id="beatBody"></p>
      <div class="source-line" id="beatSource"></div>
    </article>

    <section class="panel" aria-label="Deterministic 21 U.S.C. 841 statutory calculator">
      <div class="kicker">Interactive Statutory Mechanic (status: statutory_rule)</div>
      <p style="font-size:13px;color:var(--muted);margin-top:4px;">
        Test any cocaine quantity against written federal mandatory-minimum triggers (baseline first offense).
      </p>
      <div class="calc-presets">
        <button type="button" data-g="5">5g</button>
        <button type="button" data-g="28" class="active">28g</button>
        <button type="button" data-g="50">50g</button>
        <button type="button" data-g="280">280g</button>
        <button type="button" data-g="500">500g</button>
      </div>
      <div class="calc-grid">
        <div class="calc-box">
          <div style="font-size:11px;color:var(--muted);">1986 Law (100:1) · Crack</div>
          <div class="calc-val" id="c1986" style="color:var(--copper);">60 mo</div>
          <div style="font-size:11px;color:var(--muted);" id="p1986">Powder: 0 mo</div>
        </div>
        <div class="calc-box">
          <div style="font-size:11px;color:var(--muted);">2010/2018 Law (18:1) · Crack</div>
          <div class="calc-val" id="c2010" style="color:var(--brass);">60 mo</div>
          <div style="font-size:11px;color:var(--muted);" id="p2010">Powder: 0 mo</div>
        </div>
      </div>
      <p style="font-size:11.5px;color:var(--muted);margin-top:8px;">
        Scope: Written federal statutory floor only. Excludes Sentencing Guidelines, judicial departures, safety-valve relief, and state systems.
      </p>
    </section>

    <section class="panel">
      <div class="kicker">Source Conflict Record (us:bjs-nps-2012-2013-seam)</div>
      <div class="conflict-box" style="margin-top:8px;">
        <strong>Adopted reading:</strong> Keep an explicit brass vintage seam between 2012 and 2013; compute imprisonment trends inside 2013-2023 only.<br />
        <strong>Why:</strong> BJS <code>p20st</code> (2010-2012) uses an all-age resident denominator; BJS <code>p23st</code> Table 6 (2013-2023) uses an adult 18+ resident denominator.
      </div>
    </section>

    <div class="disclaimer">
      Context indicators are published measurements from named custodians. Showing them with a law or place does not establish that the law caused the indicator values. Causal statements require separately evidenced claims.
    </div>
  </aside>
</main>

<script>
const BEATS = {beats_json};
let activeIdx = 0;

function renderBeat(idx) {{
  activeIdx = idx;
  const b = BEATS[idx];
  document.getElementById('plateImg').src = b.imgData;
  const badge = document.getElementById('laneBadge');
  badge.textContent = b.lane;
  badge.className = 'lane-badge ' + b.laneClass;
  document.getElementById('kickerTop').textContent = b.kicker;
  document.getElementById('keyText').textContent = b.inFrameKey;
  document.getElementById('beatKicker').textContent = 'Beat ' + b.step + ' · ' + b.lane;
  document.getElementById('beatTitle').textContent = b.title;
  document.getElementById('beatBody').textContent = b.body;
  document.getElementById('beatSource').textContent = 'Sources: ' + b.sourceLine;

  const layer = document.getElementById('pinsLayer');
  layer.innerHTML = '';
  for (const pin of b.pins) {{
    const pos = b.anchors[pin.key];
    if (!pos) continue;
    const el = document.createElement('div');
    el.className = 'pin ' + pin.tone;
    el.textContent = pin.label;
    el.style.left = `calc(${{pos[0]}}% + ${{pin.dx}}px)`;
    el.style.top = `calc(${{pos[1]}}% + ${{pin.dy}}px)`;
    layer.appendChild(el);
  }}

  document.querySelectorAll('.step-tabs button').forEach((btn, i) => {{
    btn.classList.toggle('active', i === idx);
  }});
}}

function floorMonths(grams, t5, t10) {{
  if (grams >= t10) return '120 mo (10 yr)';
  if (grams >= t5) return '60 mo (5 yr)';
  return '0 mo floor';
}}

function updateCalc(grams) {{
  document.getElementById('c1986').textContent = floorMonths(grams, 5, 50);
  document.getElementById('p1986').textContent = 'Powder (' + grams + 'g): ' + floorMonths(grams, 500, 5000);
  document.getElementById('c2010').textContent = floorMonths(grams, 28, 280);
  document.getElementById('p2010').textContent = 'Powder (' + grams + 'g): ' + floorMonths(grams, 500, 5000);
  document.querySelectorAll('.calc-presets button').forEach((b) => {{
    b.classList.toggle('active', Number(b.dataset.g) === grams);
  }});
}}

document.querySelectorAll('.step-tabs button').forEach((btn) => {{
  btn.addEventListener('click', () => renderBeat(Number(btn.dataset.idx)));
}});
document.querySelectorAll('.calc-presets button').forEach((btn) => {{
  btn.addEventListener('click', () => updateCalc(Number(btn.dataset.g)));
}});
document.getElementById('themeBtn').addEventListener('click', () => {{
  const html = document.documentElement;
  html.setAttribute('data-theme', html.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
}});
document.addEventListener('keydown', (e) => {{
  if (e.key === 'ArrowRight') renderBeat((activeIdx + 1) % BEATS.length);
  if (e.key === 'ArrowLeft') renderBeat((activeIdx + BEATS.length - 1) % BEATS.length);
}});

renderBeat(0);
updateCalc(28);
</script>
</body>
</html>
"""


def main() -> None:
    out_html = OUT / "policy-incarceration-preview.html"
    out_html.write_text(render_html(), encoding="utf-8")
    print(f"Wrote {out_html}")


if __name__ == "__main__":
    main()
