"""Build the interactive multi-beat BlackStory chapter preview + visual storyboard.

Follows BlackStory's `atlas.py` + `SchematicExhibit` contract:
  - Pure geometry leaves Blender (`horn-beat-1..4.png`, `sys-beat-1..3.png`).
  - The browser renders live, theme-aware, accessible HTML labels using `out/beats.json`.
  - Scroll-driven sticky framing + explicit step buttons + reduced-motion `Steps` view.
  - Light (`#F7F3EE`) and Dark (`#141311`) theme toggle.

Writes:
  - out/story-preview.html
  - out/blender-beats-storyboard.png
"""

from __future__ import annotations

import base64
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "out"
BEATS = json.loads((OUT / "beats.json").read_text())

PAPER = "#F7F3EE"
SURFACE = "#FFFCF6"
INK = "#272520"
LINE = "#746C5E"
RULE = "#DCD4C6"
COPPER = "#984824"
BANK = "#50716F"
SANS = "Outfit, 'Helvetica Neue', Helvetica, Arial, sans-serif"


def b64_uri(name: str) -> str:
    data = (OUT / f"{name}.png").read_bytes()
    return "data:image/png;base64," + base64.b64encode(data).decode("ascii")


HORN_BEATS = [
    {
        "id": "horn-beat-1",
        "step": "1",
        "time": "July 4 · 9:56–11:14 a.m.",
        "title": "Outbound across the Mississippi Sound",
        "body": "Marine Resources GPS records show the boat Nolan rode left a private dock in the Ocean Springs area at 9:56 a.m. and reached the west end of Horn Island—8 to 10 miles offshore—at 11:14 a.m. [1][5]. Three boats traveled in the group [3].",
        "pins": [
            {"key": "ocean_springs", "label": "Ocean Springs · 9:56 a.m.", "tone": "ink", "dx": 0, "dy": -34},
            {"key": "sound", "label": "Mississippi Sound · 8–10 mi", "tone": "bank", "dx": 0, "dy": 0},
            {"key": "west_end", "label": "West end · 11:14 a.m.", "tone": "ink", "dx": 18, "dy": 28},
            {"key": "horn_island", "label": "Horn Island (unmarked interior)", "tone": "muted", "dx": 0, "dy": 32},
        ],
    },
    {
        "id": "horn-beat-2",
        "step": "2",
        "time": "July 4 · ~4:00–4:31 p.m.",
        "title": "The split: boat and phone return to land",
        "body": "Around 4 p.m., the boat began taking on water off the northwest tip, was towed part of the way, and left Horn Island at 4:31 p.m. [1]. By both the family examiner’s findings and the grand jury’s summary, Nolan’s phone returned to the mainland aboard that boat while Nolan stayed behind [1][13][14].",
        "pins": [
            {"key": "ocean_springs", "label": "Phone returns to mainland", "tone": "copper", "dx": 0, "dy": -34},
            {"key": "nw_zone", "label": "NW tip · takes on water (~4 p.m.)", "tone": "copper", "dx": -90, "dy": -26},
            {"key": "horn_island", "label": "No source locates last sighting", "tone": "muted", "dx": 0, "dy": 32},
        ],
    },
    {
        "id": "horn-beat-3",
        "step": "3",
        "time": "July 5 · ~8:00 a.m.",
        "title": "First state search launches from Biloxi",
        "body": "After Christine Wonsley’s 11:49 p.m. report, the first state search on record began the next morning when a Marine Resources patrol boat left Biloxi around 8 a.m. to check the shoreline and dunes before searching off the northwest tip, where Elmore Wonsley and Nolan’s coach were already looking [1][2].",
        "pins": [
            {"key": "biloxi", "label": "Biloxi · patrol launch ~8 a.m.", "tone": "bank", "dx": 0, "dy": -34},
            {"key": "nw_zone", "label": "NW tip search zone", "tone": "bank", "dx": -80, "dy": 28},
            {"key": "horn_island", "label": "Horn Island wilderness", "tone": "muted", "dx": 0, "dy": 32},
        ],
    },
    {
        "id": "horn-beat-4",
        "step": "4",
        "time": "July 6 · ~8:45–11:00 a.m.",
        "title": "Recovery off the northwest tip and Pascagoula",
        "body": "Around 8:45 a.m. on July 6, the sheriff confirmed a National Park Service ranger had found a body in the water off the northwest tip. Just after 11 a.m., it was taken to the coroner’s office in Pascagoula [2]. Officials said no foul play was suspected before an autopsy took place [4][5].",
        "pins": [
            {"key": "nw_zone", "label": "Recovery zone · ~8:45 a.m.", "tone": "copper", "dx": -78, "dy": -26},
            {"key": "pascagoula", "label": "Pascagoula coroner · 11 a.m.", "tone": "ink", "dx": 0, "dy": -34},
            {"key": "horn_island", "label": "Horn Island (~10 mi long)", "tone": "muted", "dx": 0, "dy": 32},
        ],
    },
]

SYS_BEATS = [
    {
        "id": "sys-beat-1",
        "step": "1",
        "time": "Stage 1 · County Coroner (Scene)",
        "title": "Early framing happens before pathology",
        "body": "Mississippi county coroners are elected officials whose statutory floor is age 21, a high school diploma, and a training course [62]. Initial visual checks and early statements (“no foul play suspected”) happen here—before any forensic autopsy begins [4][5].",
        "pins": [
            {"key": "coroner", "label": "“No foul play suspected” · before autopsy", "tone": "copper", "dx": 18, "dy": -24},
            {"key": "gap", "label": "Structural handoff gap", "tone": "copper", "dx": 30, "dy": 34},
        ],
    },
    {
        "id": "sys-beat-2",
        "step": "2",
        "time": "Stage 2 · State Medical Examiner",
        "title": "Forensic autopsy and institutional memory",
        "body": "Forensic autopsies belong to the State Medical Examiner’s Office (vacant 1995–2008; 1,600-case backlog by 2021, cleared by late 2023) [62][66][67]. Nothing links past backlogs to Nolan’s July 7 state autopsy, which listed both cause and manner as undetermined [11].",
        "pins": [
            {"key": "me_hist", "label": "1995–2008 vacant · 2021 backlog · 2023 cleared", "tone": "bank", "dx": 0, "dy": -32},
            {"key": "me_slab", "label": "July 7 state autopsy: Undetermined", "tone": "ink", "dx": 0, "dy": 66},
        ],
    },
    {
        "id": "sys-beat-3",
        "step": "3",
        "time": "Stage 3 · Separate Outside Paths",
        "title": "Independent autopsy vs. Grand Jury threshold",
        "body": "Dr. Roger Mitchell’s July 10 independent exam faced physical limits—neck structures and key organs were retained from the first exam—and also ruled undetermined [74][75]. On Sept. 21, a grand jury (43 witnesses, 132 subpoenas) declined charges—answering criminal conduct, not medical cause [3][10].",
        "pins": [
            {"key": "me_slab", "label": "State ME: Undetermined", "tone": "ink", "dx": -10, "dy": 64},
            {"key": "ind_autopsy", "label": "Independent ME: Undetermined", "tone": "bank", "dx": 0, "dy": -36},
            {"key": "grand_jury", "label": "Grand Jury: No indictments", "tone": "muted", "dx": 0, "dy": 42},
        ],
    },
]


def build_storyboard() -> None:
    W, H = 1600, 1080
    horn_coords = {b["id"]: b["coords"] for b in BEATS["horn_island"]}
    sys_coords = {b["id"]: b["coords"] for b in BEATS["death_investigation"]}

    cards = []
    # Row 1: 4 Horn Island beats (356x200 each)
    cw1, ch1 = 356, 200
    for i, beat in enumerate(HORN_BEATS):
        x = 56 + i * (cw1 + 21)
        y = 148
        uri = b64_uri(beat["id"])
        coords = horn_coords[beat["id"]]
        pin_dots = []
        for p in beat["pins"]:
            px, py = coords[p["key"]]
            cx = x + (px / 100.0) * cw1
            cy = y + (py / 100.0) * ch1
            col = COPPER if p["tone"] == "copper" else (BANK if p["tone"] == "bank" else INK)
            if p["tone"] != "muted":
                pin_dots.append(f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="4.5" fill="{col}" stroke="{SURFACE}" stroke-width="1.5"/>')
        cards.append(
            f'<g>'
            f'<rect x="{x}" y="{y}" width="{cw1}" height="{ch1}" fill="{PAPER}" stroke="{RULE}" stroke-width="1.2"/>'
            f'<image x="{x + 1}" y="{y + 1}" width="{cw1 - 2}" height="{ch1 - 2}" href="{uri}"/>'
            f'{"".join(pin_dots)}'
            f'<text x="{x}" y="{y + ch1 + 24}" font-family="{SANS}" font-size="12" font-weight="700" letter-spacing="0.8" fill="{COPPER}">BEAT {beat["step"]} · {beat["time"].upper()}</text>'
            f'<text x="{x}" y="{y + ch1 + 46}" font-family="{SANS}" font-size="15" font-weight="700" fill="{INK}">{beat["title"]}</text>'
            f'</g>'
        )

    # Row 2: 3 Death-Investigation beats (480x270 each)
    cw2, ch2 = 480, 270
    for i, beat in enumerate(SYS_BEATS):
        x = 56 + i * (cw2 + 24)
        y = 548
        uri = b64_uri(beat["id"])
        coords = sys_coords[beat["id"]]
        pin_dots = []
        for p in beat["pins"]:
            px, py = coords[p["key"]]
            cx = x + (px / 100.0) * cw2
            cy = y + (py / 100.0) * ch2
            col = COPPER if p["tone"] == "copper" else (BANK if p["tone"] == "bank" else INK)
            pin_dots.append(f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="5" fill="{col}" stroke="{SURFACE}" stroke-width="1.5"/>')
        cards.append(
            f'<g>'
            f'<rect x="{x}" y="{y}" width="{cw2}" height="{ch2}" fill="{PAPER}" stroke="{RULE}" stroke-width="1.2"/>'
            f'<image x="{x + 1}" y="{y + 1}" width="{cw2 - 2}" height="{ch2 - 2}" href="{uri}"/>'
            f'{"".join(pin_dots)}'
            f'<text x="{x}" y="{y + ch2 + 24}" font-family="{SANS}" font-size="12" font-weight="700" letter-spacing="0.8" fill="{COPPER}">BEAT {beat["step"]} · {beat["time"].upper()}</text>'
            f'<text x="{x}" y="{y + ch2 + 46}" font-family="{SANS}" font-size="16" font-weight="700" fill="{INK}">{beat["title"]}</text>'
            f'</g>'
        )

    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">
  <rect width="{W}" height="{H}" fill="{PAPER}"/>
  <text x="56" y="54" font-family="{SANS}" font-size="28" font-weight="700" fill="{INK}">Nolan Wells Chapter — Multi-Beat Blender Camera &amp; State Storyboard</text>
  <text x="56" y="84" font-family="{SANS}" font-size="16.5" fill="{LINE}">Pure geometry from Blender 5.3.1 (7 Cycles frames) + camera-projected live HTML callouts (`atlas.py` pattern). Scroll-driven with static Steps fallback.</text>
  <line x1="56" y1="104" x2="{W - 56}" y2="104" stroke="{RULE}" stroke-width="1.5"/>

  <text x="56" y="134" font-family="{SANS}" font-size="13" font-weight="700" letter-spacing="1.4" fill="{INK}">EXHIBIT 1 · HORN ISLAND &amp; MISSISSIPPI SOUND (4 CAMERA + STATE BEATS)</text>
  <line x1="56" y1="472" x2="{W - 56}" y2="472" stroke="{RULE}" stroke-width="1"/>
  <text x="56" y="528" font-family="{SANS}" font-size="13" font-weight="700" letter-spacing="1.4" fill="{INK}">EXHIBIT 2 · MISSISSIPPI DEATH-INVESTIGATION ARCHITECTURE (3 CAMERA + STATE BEATS)</text>

  {''.join(cards)}

  <line x1="56" y1="964" x2="{W - 56}" y2="964" stroke="{RULE}" stroke-width="1"/>
  <text x="56" y="998" font-family="{SANS}" font-size="14.5" font-weight="700" fill="{INK}">What changed from static PNGs</text>
  <text x="56" y="1024" font-family="{SANS}" font-size="14" fill="{LINE}">1. Time &amp; separation are visible: Beat 2 isolates the 4:31 p.m. split (phone returning while Horn Island sits bare offshore).  2. Camera pans across the plinth in Exhibit 2 as history bars rise.</text>
  <text x="56" y="1046" font-family="{SANS}" font-size="14" fill="{LINE}">3. Zero baked text in Blender: live HTML labels project from `beats.json`, stay crisp at all widths, support light/dark mode, and degrade to static Steps under `prefers-reduced-motion`.</text>
</svg>
"""
    svg_path = OUT / "blender-beats-storyboard.svg"
    png_path = OUT / "blender-beats-storyboard.png"
    svg_path.write_text(svg)
    subprocess.run(["rsvg-convert", "-o", str(png_path), str(svg_path)], check=True)


def build_interactive_html() -> None:
    images_map = {b["id"]: b64_uri(b["id"]) for b in HORN_BEATS + SYS_BEATS}
    horn_coords = {b["id"]: b["coords"] for b in BEATS["horn_island"]}
    sys_coords = {b["id"]: b["coords"] for b in BEATS["death_investigation"]}

    payload = {
        "horn": [{**b, "coords": horn_coords[b["id"]]} for b in HORN_BEATS],
        "sys": [{**b, "coords": sys_coords[b["id"]]} for b in SYS_BEATS],
    }

    html_doc = f"""<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Nolan Wells and the weight of “no foul play” — Interactive Blender Preview</title>
<style>
  :root {{
    --paper: #F7F3EE;
    --surface: #FFFCF6;
    --ink: #272520;
    --muted: #5E574B;
    --line: #746C5E;
    --rule: #DCD4C6;
    --copper: #984824;
    --bank: #50716F;
    --pin-bg: rgba(255, 252, 246, 0.94);
    --stage-bg: #EFE9DF;
  }}
  [data-theme="dark"] {{
    --paper: #141311;
    --surface: #201E1A;
    --ink: #ECE6DC;
    --muted: #C2B9AA;
    --line: #9D9485;
    --rule: #34302A;
    --copper: #D97A4A;
    --bank: #7DA6A3;
    --pin-bg: rgba(32, 30, 26, 0.92);
    --stage-bg: #1B1916;
  }}
  * {{ box-sizing: border-box; }}
  body {{
    margin: 0;
    background: var(--paper);
    color: var(--ink);
    font-family: Georgia, 'Iowan Old Style', 'Times New Roman', serif;
    font-size: 19px;
    line-height: 1.66;
    transition: background 0.25s ease, color 0.25s ease;
  }}
  header {{
    position: sticky;
    top: 0;
    z-index: 30;
    background: var(--paper);
    border-bottom: 1px solid var(--rule);
    padding: 12px 28px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-family: {SANS};
    font-size: 13.5px;
  }}
  .hdr-left {{ display: flex; align-items: center; gap: 28px; }}
  .hdr-nav {{ display: flex; gap: 20px; color: var(--line); }}
  .hdr-nav .active {{ color: var(--copper); font-weight: 700; }}
  .controls {{ display: flex; gap: 10px; align-items: center; }}
  .btn {{
    font-family: {SANS};
    font-size: 12.5px;
    font-weight: 600;
    padding: 6px 12px;
    border: 1px solid var(--rule);
    background: var(--surface);
    color: var(--ink);
    cursor: pointer;
  }}
  .btn[aria-pressed="true"], .btn.active {{
    border-color: var(--copper);
    color: var(--copper);
  }}
  .wrap {{
    max-width: 1120px;
    margin: 0 auto;
    padding: 48px 24px 96px;
  }}
  .mast {{
    max-width: 964px;
    margin: 0 auto 44px;
    border-bottom: 1.5px solid var(--ink);
    padding-bottom: 22px;
  }}
  .kicker {{
    font-family: {SANS};
    font-size: 12.5px;
    font-weight: 700;
    letter-spacing: 0.1em;
    color: var(--copper);
    text-transform: uppercase;
    margin-bottom: 10px;
  }}
  .mast-row {{
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    gap: 24px;
  }}
  .mast h1 {{
    margin: 0;
    font-family: {SANS};
    font-size: clamp(2rem, 3.8vw, 2.9rem);
    line-height: 1.06;
    letter-spacing: -0.02em;
  }}
  .mast .year {{
    font-family: {SANS};
    font-size: 4rem;
    font-weight: 700;
    line-height: 0.9;
    color: var(--rule);
  }}
  .prose {{
    max-width: 680px;
    margin: 0 auto;
  }}
  .prose h2 {{
    font-family: {SANS};
    font-size: 1.55rem;
    line-height: 1.25;
    margin: 56px 0 18px;
    padding-top: 24px;
    border-top: 1px solid var(--rule);
  }}
  .prose p {{ margin: 0 0 20px; }}

  /* Multi-beat Blender scrolly / scrubber exhibit */
  .exhibit {{
    max-width: 1040px;
    margin: 40px auto 52px;
    border-top: 1.5px solid var(--ink);
    border-bottom: 1px solid var(--rule);
    padding: 20px 0 24px;
  }}
  .exhibit-head {{
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: baseline;
    gap: 12px;
    margin-bottom: 16px;
    font-family: {SANS};
  }}
  .exhibit-title {{ font-size: 13px; font-weight: 700; letter-spacing: 0.08em; color: var(--copper); text-transform: uppercase; }}
  .scrolly {{
    display: grid;
    grid-template-columns: minmax(0, 1.55fr) minmax(280px, 0.85fr);
    gap: 28px;
    align-items: start;
  }}
  .stage-col {{
    position: sticky;
    top: 76px;
  }}
  .stage {{
    position: relative;
    width: 100%;
    aspect-ratio: 16 / 9;
    background: var(--stage-bg);
    border: 1px solid var(--rule);
    overflow: hidden;
  }}
  .stage img.frame {{
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: contain;
    opacity: 0;
    transition: opacity 0.42s ease;
    pointer-events: none;
  }}
  .stage img.frame.active {{ opacity: 1; }}
  .pins {{
    position: absolute;
    inset: 0;
    pointer-events: none;
  }}
  .pin {{
    position: absolute;
    transform: translate(-50%, -50%);
    font-family: {SANS};
    font-size: 12px;
    font-weight: 600;
    line-height: 1.2;
    padding: 4px 8px;
    background: var(--pin-bg);
    border: 1px solid var(--rule);
    color: var(--ink);
    white-space: nowrap;
    transition: left 0.4s ease, top 0.4s ease, opacity 0.3s ease;
  }}
  .pin.copper {{ border-color: var(--copper); color: var(--copper); }}
  .pin.bank {{ border-color: var(--bank); color: var(--bank); }}
  .pin.muted {{ color: var(--line); font-style: italic; font-weight: 500; }}
  .step-bar {{
    display: flex;
    gap: 8px;
    margin-top: 12px;
    font-family: {SANS};
  }}
  .beat-list {{
    display: flex;
    flex-direction: column;
    gap: 14px;
  }}
  .beat-card {{
    padding: 16px 18px;
    border: 1px solid var(--rule);
    background: var(--surface);
    cursor: pointer;
    transition: border-color 0.2s ease, opacity 0.2s ease;
    opacity: 0.62;
  }}
  .beat-card.active {{
    border-color: var(--copper);
    border-left-width: 4px;
    opacity: 1;
  }}
  .beat-time {{
    font-family: {SANS};
    font-size: 11.5px;
    font-weight: 700;
    letter-spacing: 0.08em;
    color: var(--copper);
    text-transform: uppercase;
    margin-bottom: 4px;
  }}
  .beat-card h3 {{
    margin: 0 0 8px;
    font-family: {SANS};
    font-size: 16px;
    line-height: 1.3;
  }}
  .beat-card p {{
    margin: 0;
    font-size: 15px;
    line-height: 1.5;
    color: var(--muted);
  }}
  .receipt {{
    margin-top: 14px;
    font-family: {SANS};
    font-size: 12.5px;
    color: var(--line);
    display: flex;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
  }}
  /* Reduced-motion / All-steps fallback grid */
  .steps-grid {{
    display: none;
    grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
    gap: 20px;
  }}
  .exhibit[data-mode="steps"] .scrolly {{ display: none; }}
  .exhibit[data-mode="steps"] .steps-grid {{ display: grid; }}
  .step-tile {{
    border: 1px solid var(--rule);
    background: var(--surface);
    padding: 12px;
  }}
  .step-tile img {{ width: 100%; height: auto; display: block; background: var(--stage-bg); margin-bottom: 10px; }}
  .step-tile h3 {{ margin: 4px 0 6px; font-family: {SANS}; font-size: 15px; }}
  .step-tile p {{ margin: 0; font-size: 14px; line-height: 1.45; color: var(--muted); }}
  @media (max-width: 860px) {{
    .scrolly {{ grid-template-columns: 1fr; }}
    .stage-col {{ position: static; }}
    .mast .year {{ display: none; }}
  }}
</style>
</head>
<body>
  <header>
    <div class="hdr-left">
      <strong>BlackStory</strong>
      <nav class="hdr-nav"><span>Explore</span><span class="active">Stories</span><span>Memorial</span><span>Methodology</span></nav>
    </div>
    <div class="controls">
      <button class="btn" id="themeBtn" type="button">Dark theme</button>
    </div>
  </header>

  <div class="wrap">
    <div class="mast">
      <div class="kicker">Chapter · Horn Island and Ocean Springs, Mississippi · 1877 to 2026</div>
      <div class="mast-row">
        <h1>Nolan Wells and the weight of “no foul play”</h1>
        <div class="year">2026</div>
      </div>
    </div>

    <div class="prose">
      <p>On July 6, 2026, a National Park Service ranger recovered the body of 18-year-old Nolan Wells from the water off Horn Island, Mississippi [1][2], two days after he went out there for the Fourth of July with a mostly white group of friends [6][7][18]. According to his mother, Christine Wonsley, local officials told the family he had drowned and no foul play was suspected less than an hour after his body was removed, before an autopsy had taken place [4].</p>
      <p>Two autopsies and a grand jury have since reviewed Nolan’s death, and none of them has established how he died or found evidence of a crime [3][10][11]. History cannot prove that anyone harmed him. What it does explain is why “no foul play suspected” was never going to settle anything for his parents.</p>

      <h2>What happened on Horn Island, and what the record leaves blank</h2>
      <p>Horn Island is a federal wilderness barrier island about ten miles long, less than a mile wide, and eight to ten miles off the Mississippi coast [5][6][12]. Scroll or step through the four beats below to see how the boat, the phone, and the search separated across the Sound.</p>
    </div>

    <!-- EXHIBIT 1: Multi-beat Horn Island Blender sequence -->
    <section class="exhibit" id="exhibit-horn" data-mode="interactive">
      <div class="exhibit-head">
        <span class="exhibit-title">Blender Exhibit 1 · Horn Island &amp; Mississippi Sound (4 camera beats)</span>
        <div class="controls">
          <button class="btn active" data-toggle="interactive" type="button">Interactive</button>
          <button class="btn" data-toggle="steps" type="button">All steps</button>
        </div>
      </div>
      <div class="scrolly">
        <div class="stage-col">
          <div class="stage" data-stage></div>
          <div class="step-bar" data-stepbar></div>
        </div>
        <div class="beat-list" data-beats></div>
      </div>
      <div class="steps-grid" data-stepsgrid></div>
      <div class="receipt">
        <span>Illustrative orthographic relief · Pure Blender geometry + live projected HTML labels</span>
        <span>Credit: BlackStory · Rights: licensed · P-03 interior unmarked</span>
      </div>
    </section>

    <div class="prose">
      <p>Jackson County Coroner Bruce Lynd said he saw no immediate signs of injury or foul play and requested a full state autopsy [5]. Sheriff John Ledbetter said no foul play was suspected before an autopsy could establish a cause of death [5][15].</p>

      <h2>Why Black Americans distrust death investigators</h2>
      <p>The structure of Mississippi’s death-investigation system adds its own weight. County coroners are elected officials whose statutory qualifications are age 21, a high school diploma or equivalent, and a training course [62]. Forensic autopsies belong to the State Medical Examiner’s Office, which must be led by a board-certified forensic pathologist [62].</p>
    </div>

    <!-- EXHIBIT 2: Multi-beat Death-Investigation Blender sequence -->
    <section class="exhibit" id="exhibit-sys" data-mode="interactive">
      <div class="exhibit-head">
        <span class="exhibit-title">Blender Exhibit 2 · Mississippi Death-Investigation System (3 camera beats)</span>
        <div class="controls">
          <button class="btn active" data-toggle="interactive" type="button">Interactive</button>
          <button class="btn" data-toggle="steps" type="button">All steps</button>
        </div>
      </div>
      <div class="scrolly">
        <div class="stage-col">
          <div class="stage" data-stage></div>
          <div class="step-bar" data-stepbar></div>
        </div>
        <div class="beat-list" data-beats></div>
      </div>
      <div class="steps-grid" data-stepsgrid></div>
      <div class="receipt">
        <span>Illustrative architectural schematic · Pure Blender geometry + live projected HTML labels</span>
        <span>Credit: BlackStory · Rights: licensed · Nothing links past backlogs to July 7 autopsy</span>
      </div>
    </section>

    <div class="prose">
      <h2>Five months later, Nolan Wells still has no cause of death</h2>
      <p>What remains unresolved goes past one summer weekend on the Gulf Coast. His parents are asking for real answers for Nolan Wells, and for a country where Black children get the chance to grow up without their families having to fight the state to learn how they died.</p>
    </div>
  </div>

<script>
const IMAGES = {json.dumps(images_map)};
const DATA = {json.dumps(payload)};

function mountExhibit(rootId, beats) {{
  const root = document.getElementById(rootId);
  const stage = root.querySelector('[data-stage]');
  const stepbar = root.querySelector('[data-stepbar]');
  const beatList = root.querySelector('[data-beats]');
  const stepsGrid = root.querySelector('[data-stepsgrid]');

  const frames = beats.map((b, i) => {{
    const img = document.createElement('img');
    img.src = IMAGES[b.id];
    img.alt = b.title;
    img.className = 'frame' + (i === 0 ? ' active' : '');
    stage.appendChild(img);
    return img;
  }});

  const pinsLayer = document.createElement('div');
  pinsLayer.className = 'pins';
  stage.appendChild(pinsLayer);

  const cards = [];
  const buttons = [];

  function activate(idx) {{
    frames.forEach((f, i) => f.classList.toggle('active', i === idx));
    cards.forEach((c, i) => c.classList.toggle('active', i === idx));
    buttons.forEach((b, i) => b.classList.toggle('active', i === idx));
    const beat = beats[idx];
    pinsLayer.innerHTML = '';
    beat.pins.forEach((p) => {{
      const [xPct, yPct] = beat.coords[p.key];
      const el = document.createElement('div');
      el.className = 'pin ' + p.tone;
      el.textContent = p.label;
      el.style.left = `calc(${{xPct}}% + ${{p.dx}}px)`;
      el.style.top = `calc(${{yPct}}% + ${{p.dy}}px)`;
      pinsLayer.appendChild(el);
    }});
  }}

  beats.forEach((b, i) => {{
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn' + (i === 0 ? ' active' : '');
    btn.textContent = `Beat ${{b.step}}`;
    btn.onclick = () => activate(i);
    stepbar.appendChild(btn);
    buttons.push(btn);

    const card = document.createElement('article');
    card.className = 'beat-card' + (i === 0 ? ' active' : '');
    card.innerHTML = `<div class="beat-time">${{b.time}}</div><h3>${{b.title}}</h3><p>${{b.body}}</p>`;
    card.onclick = () => activate(i);
    beatList.appendChild(card);
    cards.push(card);

    const tile = document.createElement('div');
    tile.className = 'step-tile';
    tile.innerHTML = `<img src="${{IMAGES[b.id]}}" alt="${{b.title}}"><div class="beat-time">Beat ${{b.step}} · ${{b.time}}</div><h3>${{b.title}}</h3><p>${{b.body}}</p>`;
    stepsGrid.appendChild(tile);
  }});

  // Scroll-driven beat switching via IntersectionObserver
  const io = new IntersectionObserver((entries) => {{
    entries.forEach((entry) => {{
      if (entry.isIntersecting) {{
        const idx = cards.indexOf(entry.target);
        if (idx >= 0) activate(idx);
      }}
    }});
  }}, {{ rootMargin: '-35% 0px -45% 0px', threshold: 0.1 }});
  cards.forEach((c) => io.observe(c));

  // Mode toggle (Interactive vs. All steps)
  root.querySelectorAll('[data-toggle]').forEach((t) => {{
    t.onclick = () => {{
      root.dataset.mode = t.dataset.toggle;
      root.querySelectorAll('[data-toggle]').forEach((x) => x.classList.toggle('active', x === t));
    }};
  }});

  activate(0);
}}

mountExhibit('exhibit-horn', DATA.horn);
mountExhibit('exhibit-sys', DATA.sys);

const themeBtn = document.getElementById('themeBtn');
themeBtn.onclick = () => {{
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  themeBtn.textContent = next === 'dark' ? 'Light theme' : 'Dark theme';
}};
</script>
</body>
</html>
"""
    (OUT / "story-preview.html").write_text(html_doc)


if __name__ == "__main__":
    build_storyboard()
    build_interactive_html()
    print("INTERACTIVE_PREVIEW_DONE")
