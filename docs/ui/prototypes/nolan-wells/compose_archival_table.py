"""Composite crisp editorial labels over the Archival Table Blender renders and build the full chapter preview.

Reads:
  - out/table-opener.png, out/table-opener-dark.png
  - out/table-silence.png, out/table-scale.png, out/table-undetermined.png
  - out/archival_coords.json

Writes:
  - out/archival-silence-labeled.png
  - out/archival-scale-labeled.png
  - out/archival-undetermined-labeled.png
  - out/archival-table-chapter.html   (full BlackStory chapter mockup with Light/Dark opener swap)
"""

from __future__ import annotations

import base64
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "out"
COORDS = json.loads((OUT / "archival_coords.json").read_text())

PAPER = "#F7F3EE"
SURFACE = "#FFFCF6"
INK = "#272520"
MUTED = "#5E574B"
LINE = "#746C5E"
RULE = "#DCD4C6"
COPPER = "#984824"
BANK = "#50716F"
SANS = "Outfit, 'Helvetica Neue', Helvetica, Arial, sans-serif"


def b64(path: Path) -> str:
    return "data:image/png;base64," + base64.b64encode(path.read_bytes()).decode("ascii")


def compose_silence() -> None:
    raw = OUT / "table-silence.png"
    c = COORDS["silence"]
    W, H = 1600, 1020
    ry = 112

    def pt(k: str) -> tuple[float, float]:
        return c[k][0], c[k][1] + ry

    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">
  <rect width="{W}" height="{H}" fill="{PAPER}"/>
  <text x="56" y="50" font-family="{SANS}" font-size="28" font-weight="700" fill="{INK}">July 4–6, 2026: What the record fixes, and the 6.5 hours left blank</text>
  <text x="56" y="80" font-family="{SANS}" font-size="17" fill="{LINE}">Verified timestamps sit locked on the rail; competing accounts of why Nolan stayed behind remain unseated on the rim.</text>
  <line x1="56" y1="98" x2="{W - 56}" y2="98" stroke="{RULE}" stroke-width="1.5"/>

  <image x="0" y="{ry}" width="1600" height="820" href="{b64(raw)}"/>

  <!-- Left verified cards -->
  <text x="{pt('c_956')[0]:.1f}" y="{pt('c_956')[1] + 58:.1f}" text-anchor="middle" font-family="{SANS}" font-size="14" font-weight="700" fill="{INK}">9:56 a.m.</text>
  <text x="{pt('c_956')[0]:.1f}" y="{pt('c_956')[1] + 76:.1f}" text-anchor="middle" font-family="{SANS}" font-size="12.5" fill="{LINE}">Leaves Ocean Springs</text>

  <text x="{pt('c_1114')[0]:.1f}" y="{pt('c_1114')[1] - 48:.1f}" text-anchor="middle" font-family="{SANS}" font-size="14" font-weight="700" fill="{INK}">11:14 a.m.</text>
  <text x="{pt('c_1114')[0]:.1f}" y="{pt('c_1114')[1] - 30:.1f}" text-anchor="middle" font-family="{SANS}" font-size="12.5" fill="{LINE}">Reaches Horn Island</text>

  <text x="{pt('c_218')[0]:.1f}" y="{pt('c_218')[1] + 58:.1f}" text-anchor="middle" font-family="{SANS}" font-size="14" font-weight="700" fill="{INK}">2:18–3:30 p.m.</text>
  <text x="{pt('c_218')[0]:.1f}" y="{pt('c_218')[1] + 76:.1f}" text-anchor="middle" font-family="{SANS}" font-size="12.5" fill="{LINE}">Phone last used; last seen</text>

  <text x="{pt('c_431')[0]:.1f}" y="{pt('c_431')[1] - 48:.1f}" text-anchor="middle" font-family="{SANS}" font-size="14" font-weight="700" fill="{COPPER}">4:31 p.m.</text>
  <text x="{pt('c_431')[0]:.1f}" y="{pt('c_431')[1] - 30:.1f}" text-anchor="middle" font-family="{SANS}" font-size="12.5" fill="{COPPER}">Boat &amp; phone leave</text>

  <!-- Center silence recess -->
  <text x="{pt('void_center')[0]:.1f}" y="{pt('void_center')[1] - 10:.1f}" text-anchor="middle" font-family="{SANS}" font-size="18" font-weight="700" letter-spacing="1.4" fill="{INK}">6 HOURS, 36 MINUTES</text>
  <text x="{pt('void_center')[0]:.1f}" y="{pt('void_center')[1] + 16:.1f}" text-anchor="middle" font-family="{SANS}" font-size="14" fill="{MUTED}">4:31 p.m. to 11:07 p.m. · no verified record of Nolan’s location</text>

  <!-- Unseated competing accounts -->
  <text x="{pt('dispute_top')[0]:.1f}" y="{pt('dispute_top')[1] - 34:.1f}" text-anchor="middle" font-family="{SANS}" font-size="13" font-weight="700" fill="{BANK}">DISPUTED ACCOUNT A</text>
  <text x="{pt('dispute_top')[0]:.1f}" y="{pt('dispute_top')[1] - 16:.1f}" text-anchor="middle" font-family="{SANS}" font-size="12.5" fill="{LINE}">Friends told deputies he chose to stay; one friend later disputed this</text>

  <text x="{pt('dispute_bot')[0]:.1f}" y="{pt('dispute_bot')[1] + 34:.1f}" text-anchor="middle" font-family="{SANS}" font-size="13" font-weight="700" fill="{LINE}">DISPUTED ACCOUNT B</text>
  <text x="{pt('dispute_bot')[0]:.1f}" y="{pt('dispute_bot')[1] + 52:.1f}" text-anchor="middle" font-family="{SANS}" font-size="12.5" fill="{LINE}">Family attorney: young woman said Nolan was heading back to the boat</text>

  <!-- Right verified cards -->
  <text x="{pt('c_1107')[0]:.1f}" y="{pt('c_1107')[1] - 48:.1f}" text-anchor="middle" font-family="{SANS}" font-size="14" font-weight="700" fill="{INK}">11:07 p.m.</text>
  <text x="{pt('c_1107')[0]:.1f}" y="{pt('c_1107')[1] - 30:.1f}" text-anchor="middle" font-family="{SANS}" font-size="12.5" fill="{LINE}">Friend calls mother</text>

  <text x="{pt('c_july5')[0]:.1f}" y="{pt('c_july5')[1] + 58:.1f}" text-anchor="middle" font-family="{SANS}" font-size="14" font-weight="700" fill="{BANK}">July 5 · 8 a.m.</text>
  <text x="{pt('c_july5')[0]:.1f}" y="{pt('c_july5')[1] + 76:.1f}" text-anchor="middle" font-family="{SANS}" font-size="12.5" fill="{LINE}">State search begins</text>

  <text x="{pt('c_july6')[0]:.1f}" y="{pt('c_july6')[1] - 48:.1f}" text-anchor="middle" font-family="{SANS}" font-size="14" font-weight="700" fill="{INK}">July 6 · 8:45 a.m.</text>
  <text x="{pt('c_july6')[0]:.1f}" y="{pt('c_july6')[1] - 30:.1f}" text-anchor="middle" font-family="{SANS}" font-size="12.5" fill="{LINE}">Body recovered</text>

  <text x="{pt('c_1hr')[0] - 26:.1f}" y="{pt('c_1hr')[1] + 58:.1f}" text-anchor="middle" font-family="{SANS}" font-size="14" font-weight="700" fill="{COPPER}">&lt; 1 hour later</text>
  <text x="{pt('c_1hr')[0] - 26:.1f}" y="{pt('c_1hr')[1] + 76:.1f}" text-anchor="middle" font-family="{SANS}" font-size="12.5" fill="{COPPER}">“No foul play suspected”</text>

  <line x1="56" y1="952" x2="{W - 56}" y2="952" stroke="{RULE}" stroke-width="1"/>
  <text x="56" y="982" font-family="{SANS}" font-size="13.5" fill="{LINE}">Archival table schematic by BlackStory. Unseated slips reflect conflicting public statements; neither is verified as fact. Sources: WLOX; PBS NewsHour; AP.</text>
</svg>
"""
    svg_path = OUT / "archival-silence-labeled.svg"
    png_path = OUT / "archival-silence-labeled.png"
    svg_path.write_text(svg)
    subprocess.run(["rsvg-convert", "-o", str(png_path), str(svg_path)], check=True)


def compose_scale() -> None:
    raw = OUT / "table-scale.png"
    c = COORDS["scale"]
    W, H = 1600, 1040
    ry = 112

    def pt(k: str) -> tuple[float, float]:
        return c[k][0], c[k][1] + ry

    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">
  <rect width="{W}" height="{H}" fill="{PAPER}"/>
  <text x="56" y="50" font-family="{SANS}" font-size="28" font-weight="700" fill="{INK}">The physical scale of institutional memory</text>
  <text x="56" y="80" font-family="{SANS}" font-size="17" fill="{LINE}">Left: autopsy caseloads during Mississippi’s 13-year medical examiner vacancy and 2021 backlog. Right: how fast “no foul play” arrived vs. decades waited for convictions.</text>
  <line x1="56" y1="98" x2="{W - 56}" y2="98" stroke="{RULE}" stroke-width="1.5"/>

  <image x="0" y="{ry}" width="1600" height="860" href="{b64(raw)}"/>

  <!-- Left plinth labels (cleanly above stack caps with hairline leaders) -->
  <text x="56" y="150" font-family="{SANS}" font-size="13" font-weight="700" letter-spacing="1.3" fill="{INK}">AUTOPSY VOLUME (1 LAYER ≈ 50 CASES)</text>

  <line x1="262" y1="396" x2="262" y2="472" stroke="{BANK}" stroke-width="1.2" stroke-dasharray="3 3"/>
  <text x="262" y="366" text-anchor="middle" font-family="{SANS}" font-size="18" font-weight="700" fill="{BANK}">250 / yr</text>
  <text x="262" y="386" text-anchor="middle" font-family="{SANS}" font-size="13" fill="{LINE}">Professional ceiling</text>

  <line x1="452" y1="224" x2="452" y2="270" stroke="{COPPER}" stroke-width="1.2" stroke-dasharray="3 3"/>
  <text x="416" y="194" text-anchor="middle" font-family="{SANS}" font-size="19" font-weight="700" fill="{COPPER}">~1,700 / yr</text>
  <text x="416" y="214" text-anchor="middle" font-family="{SANS}" font-size="13" fill="{LINE}">1 private doctor (vacant 1995–2008)</text>

  <line x1="658" y1="224" x2="658" y2="286" stroke="{INK}" stroke-width="1.2" stroke-dasharray="3 3"/>
  <text x="708" y="194" text-anchor="middle" font-family="{SANS}" font-size="18" font-weight="700" fill="{INK}">1,600</text>
  <text x="708" y="214" text-anchor="middle" font-family="{SANS}" font-size="13" fill="{LINE}">Unfinished reports (2021; cleared 2023)</text>

  <!-- Right plinth labels (clean stacked key above the time bars — zero clipping) -->
  <text x="900" y="150" font-family="{SANS}" font-size="13" font-weight="700" letter-spacing="1.3" fill="{INK}">SPEED OF CLOSURE VS. YEARS TO ACCOUNTABILITY</text>

  <rect x="900" y="176" width="14" height="14" fill="{COPPER}"/>
  <text x="926" y="188" font-family="{SANS}" font-size="15.5" font-weight="700" fill="{COPPER}">&lt; 1 hour — “No foul play suspected” (Nolan Wells, 2026)</text>

  <rect x="900" y="212" width="14" height="14" fill="{INK}"/>
  <text x="926" y="224" font-family="{SANS}" font-size="15" font-weight="700" fill="{INK}">31 years — Medgar Evers (1963 → 1994)</text>

  <rect x="900" y="246" width="14" height="14" fill="{INK}"/>
  <text x="926" y="258" font-family="{SANS}" font-size="15" font-weight="700" fill="{INK}">41 years — Chaney, Goodman &amp; Schwerner (1964 → 2005)</text>

  <rect x="900" y="280" width="14" height="14" fill="{INK}"/>
  <text x="926" y="292" font-family="{SANS}" font-size="15" font-weight="700" fill="{INK}">43 years — Henry Dee &amp; Charles Moore (1964 → 2007)</text>
  <text x="900" y="324" font-family="{SANS}" font-size="13" fill="{LINE}">Bars ordered top to bottom on the stone plinth below (white ticks = 10-year intervals).</text>

  <line x1="56" y1="984" x2="{W - 56}" y2="984" stroke="{RULE}" stroke-width="1"/>
  <text x="56" y="1014" font-family="{SANS}" font-size="13.5" fill="{LINE}">Nothing in the public record links the 1995–2008 vacancy or past backlogs to Nolan Wells’s July 7 autopsy. Sources: Mississippi PEER Report 514 (2008); NPS; DOJ; Mississippi Today.</text>
</svg>
"""
    svg_path = OUT / "archival-scale-labeled.svg"
    png_path = OUT / "archival-scale-labeled.png"
    svg_path.write_text(svg)
    subprocess.run(["rsvg-convert", "-o", str(png_path), str(svg_path)], check=True)


def compose_undetermined() -> None:
    raw = OUT / "table-undetermined.png"
    c = COORDS["undetermined"]
    W, H = 1600, 1020
    ry = 112

    def pt(k: str) -> tuple[float, float]:
        return c[k][0], c[k][1] + ry

    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">
  <rect width="{W}" height="{H}" fill="{PAPER}"/>
  <text x="56" y="50" font-family="{SANS}" font-size="28" font-weight="700" fill="{INK}">Seventy-one years of one word: “undetermined”</text>
  <text x="56" y="80" font-family="{SANS}" font-size="17" fill="{LINE}">Why families hear an unresolved classification through Mississippi’s record—set beside cases where outside review did not overturn the ruling.</text>
  <line x1="56" y1="98" x2="{W - 56}" y2="98" stroke="{RULE}" stroke-width="1.5"/>

  <image x="0" y="{ry}" width="1600" height="820" href="{b64(raw)}"/>

  <!-- Main track labels -->
  <text x="{pt('lee')[0]:.1f}" y="{pt('lee')[1] - 54:.1f}" text-anchor="middle" font-family="{SANS}" font-size="15" font-weight="700" fill="{INK}">1955 · Rev. George Lee</text>
  <text x="{pt('lee')[0]:.1f}" y="{pt('lee')[1] - 34:.1f}" text-anchor="middle" font-family="{SANS}" font-size="13" fill="{LINE}">Coroner’s jury: undetermined</text>

  <text x="{pt('cameron')[0]:.1f}" y="{pt('cameron')[1] - 32:.1f}" text-anchor="middle" font-family="{SANS}" font-size="15" font-weight="700" fill="{INK}">2021 · Damien Cameron</text>
  <text x="{pt('cameron')[0]:.1f}" y="{pt('cameron')[1] - 12:.1f}" text-anchor="middle" font-family="{SANS}" font-size="13" fill="{LINE}">State ME: undetermined (disputed)</text>

  <text x="{pt('carter')[0]:.1f}" y="{pt('carter')[1] - 32:.1f}" text-anchor="middle" font-family="{SANS}" font-size="15" font-weight="700" fill="{COPPER}">2022 · Rasheem Carter</text>
  <text x="{pt('carter')[0]:.1f}" y="{pt('carter')[1] - 12:.1f}" text-anchor="middle" font-family="{SANS}" font-size="13" fill="{LINE}">“No foul play” walked back; undetermined</text>

  <text x="{pt('wells')[0] - 24:.1f}" y="{pt('wells')[1] - 32:.1f}" text-anchor="middle" font-family="{SANS}" font-size="15" font-weight="700" fill="{INK}">2026 · Nolan Wells</text>
  <text x="{pt('wells')[0] - 24:.1f}" y="{pt('wells')[1] - 12:.1f}" text-anchor="middle" font-family="{SANS}" font-size="13" fill="{BANK}">Two autopsies: both undetermined</text>

  <!-- Counterweight parallel track -->
  <text x="{pt('johnson')[0]:.1f}" y="{pt('johnson')[1] + 26:.1f}" text-anchor="middle" font-family="{SANS}" font-size="15" font-weight="700" fill="{BANK}">2000 · Raynard Johnson</text>
  <text x="{pt('johnson')[0]:.1f}" y="{pt('johnson')[1] + 46:.1f}" text-anchor="middle" font-family="{SANS}" font-size="13" fill="{LINE}">Two autopsies &amp; DOJ found no struggle</text>

  <text x="{pt('byrd')[0]:.1f}" y="{pt('byrd')[1] + 26:.1f}" text-anchor="middle" font-family="{SANS}" font-size="15" font-weight="700" fill="{BANK}">2015 · Otis Byrd</text>
  <text x="{pt('byrd')[0]:.1f}" y="{pt('byrd')[1] + 46:.1f}" text-anchor="middle" font-family="{SANS}" font-size="13" fill="{LINE}">FBI &amp; DOJ closed inquiry; no homicide evidence</text>

  <!-- Counterweight callout box on open right table -->
  <rect x="960" y="654" width="560" height="120" rx="3" fill="{SURFACE}" stroke="{BANK}" stroke-width="1.4"/>
  <text x="984" y="686" font-family="{SANS}" font-size="13" font-weight="700" letter-spacing="1.2" fill="{BANK}">SEPARATE TRACK · WHAT HISTORY CANNOT PROVE</text>
  <text x="984" y="714" font-family="{SANS}" font-size="14.5" fill="{INK}">History explains why families demand independent review.</text>
  <text x="984" y="738" font-family="{SANS}" font-size="14.5" fill="{MUTED}">It cannot replace forensic evidence in any single death—and outside</text>
  <text x="984" y="758" font-family="{SANS}" font-size="14.5" fill="{MUTED}">federal inquiries have not always overturned local rulings.</text>

  <line x1="56" y1="952" x2="{W - 56}" y2="952" stroke="{RULE}" stroke-width="1"/>
  <text x="56" y="982" font-family="{SANS}" font-size="13.5" fill="{LINE}">Archival table schematic by BlackStory. Cases are selected by the author to illustrate institutional context, not equated in outcome. Sources: DOJ; NBC; Mississippi Free Press; 6abc; PBS.</text>
</svg>
"""
    svg_path = OUT / "archival-undetermined-labeled.svg"
    png_path = OUT / "archival-undetermined-labeled.png"
    svg_path.write_text(svg)
    subprocess.run(["rsvg-convert", "-o", str(png_path), str(svg_path)], check=True)


def build_chapter_html() -> None:
    opener_l = b64(OUT / "table-opener.png")
    opener_d = b64(OUT / "table-opener-dark.png")
    silence_uri = b64(OUT / "archival-silence-labeled.png")
    scale_uri = b64(OUT / "archival-scale-labeled.png")
    undet_uri = b64(OUT / "archival-undetermined-labeled.png")

    doc = f"""<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Nolan Wells and the weight of “no foul play” — Archival Table Edition</title>
<style>
  :root {{
    --paper: #F7F3EE; --surface: #FFFCF6; --ink: #272520; --muted: #5E574B;
    --line: #746C5E; --rule: #DCD4C6; --copper: #984824; --bank: #50716F;
  }}
  [data-theme="dark"] {{
    --paper: #141311; --surface: #201E1A; --ink: #ECE6DC; --muted: #C2B9AA;
    --line: #9D9485; --rule: #34302A; --copper: #D97A4A; --bank: #7DA6A3;
  }}
  * {{ box-sizing: border-box; }}
  body {{
    margin: 0; background: var(--paper); color: var(--ink);
    font-family: Georgia, 'Iowan Old Style', serif; font-size: 19px; line-height: 1.66;
    transition: background .25s ease, color .25s ease;
  }}
  header {{
    position: sticky; top: 0; z-index: 20; background: var(--paper);
    border-bottom: 1px solid var(--rule); padding: 12px 28px;
    display: flex; justify-content: space-between; align-items: center;
    font-family: {SANS}; font-size: 13.5px;
  }}
  .btn {{
    font-family: {SANS}; font-size: 12.5px; font-weight: 600;
    padding: 6px 12px; border: 1px solid var(--rule); background: var(--surface);
    color: var(--ink); cursor: pointer;
  }}
  .hero {{
    position: relative; width: 100%; max-width: 1160px; margin: 28px auto 0;
    border-bottom: 1.5px solid var(--ink); overflow: hidden;
  }}
  .hero img {{ display: block; width: 100%; height: auto; }}
  .hero .dark-img {{ display: none; }}
  [data-theme="dark"] .hero .light-img {{ display: none; }}
  [data-theme="dark"] .hero .dark-img {{ display: block; }}
  .hero-overlay {{
    position: absolute; inset: 0; display: flex; flex-direction: column;
    justify-content: flex-start; padding: 36px 48px;
    background: linear-gradient(180deg, rgba(247,243,238,0.88) 0%, rgba(247,243,238,0.0) 56%);
  }}
  [data-theme="dark"] .hero-overlay {{
    background: linear-gradient(180deg, rgba(20,19,17,0.88) 0%, rgba(20,19,17,0.0) 56%);
  }}
  .kicker {{
    font-family: {SANS}; font-size: 12.5px; font-weight: 700;
    letter-spacing: 0.1em; color: var(--copper); text-transform: uppercase;
  }}
  h1 {{
    margin: 8px 0 0; font-family: {SANS}; font-size: clamp(2rem, 4vw, 3.1rem);
    line-height: 1.05; letter-spacing: -0.02em; max-width: 780px;
  }}
  .prose {{ max-width: 680px; margin: 40px auto; padding: 0 20px; }}
  .prose h2 {{
    font-family: {SANS}; font-size: 1.55rem; line-height: 1.25;
    margin: 56px 0 18px; padding-top: 24px; border-top: 1px solid var(--rule);
  }}
  .prose p {{ margin: 0 0 20px; }}
  figure.wide {{ max-width: 1040px; margin: 40px auto; padding: 0 20px; }}
  figure.wide img {{ width: 100%; height: auto; display: block; border: 1px solid var(--rule); }}
  figure.wide figcaption {{
    font-family: {SANS}; font-size: 13px; color: var(--line);
    padding: 10px 0 12px; border-bottom: 1px solid var(--rule);
    display: flex; justify-content: space-between; flex-wrap: wrap; gap: 8px;
  }}
</style>
</head>
<body>
  <header>
    <div><strong>BlackStory</strong> <span style="color:var(--line);margin-left:18px;">Stories · Archival Table Prototype</span></div>
    <button class="btn" id="themeBtn" type="button">Dark / Obsidian pass</button>
  </header>

  <div class="hero">
    <img class="light-img" src="{opener_l}" alt="Shallow depth-of-field archival table opener (light theme)" />
    <img class="dark-img" src="{opener_d}" alt="Shallow depth-of-field archival table opener (obsidian dark theme)" />
    <div class="hero-overlay">
      <div class="kicker">Chapter · Horn Island and Ocean Springs, Mississippi · 1877 to 2026</div>
      <h1>Nolan Wells and the weight of “no foul play”</h1>
    </div>
  </div>

  <div class="prose">
    <p>On July 6, 2026, a National Park Service ranger recovered the body of 18-year-old Nolan Wells from the water off Horn Island, Mississippi [1][2], two days after he went out there for the Fourth of July with a mostly white group of friends [6][7][18]. According to his mother, Christine Wonsley, local officials told the family he had drowned and no foul play was suspected less than an hour after his body was removed, before an autopsy had taken place [4].</p>
    <h2>What happened on Horn Island, and what the record leaves blank</h2>
    <p>After midday on July 4, the public record thins out, and most accounts come from people with a stake in how the day is remembered.</p>
  </div>

  <figure class="wide">
    <img src="{silence_uri}" alt="Archival table timeline showing the 6.5-hour silence recess on July 4" />
    <figcaption><span>ARCHIVAL TABLE · PIECE 2 — THE 6.5-HOUR SILENCE RECESS</span><span>Credit: BlackStory · Rights: licensed</span></figcaption>
  </figure>

  <div class="prose">
    <h2>Why Black Americans distrust death investigators</h2>
    <p>In Mississippi, the distrust does not rest on national studies. It rests on the local record of how sheriffs, coroners, medical examiners, and grand juries have handled Black deaths from the mid-twentieth century into the last five years.</p>
  </div>

  <figure class="wide">
    <img src="{scale_uri}" alt="3D physical scale sculpture comparing 1,700 vs. 250 autopsies and <1 hour vs. 31/41/43 years" />
    <figcaption><span>ARCHIVAL TABLE · PIECE 3 — PHYSICAL SCALE SCULPTURE</span><span>Credit: BlackStory · Rights: licensed</span></figcaption>
  </figure>

  <div class="prose">
    <h2>What two autopsies and a grand jury found — and what history cannot prove</h2>
    <p>An undetermined ruling is not an answer. Nor does a lack of proven homicide in one case weaken Black families’ demand for justice across a legal and investigative system that has repeatedly failed their communities.</p>
  </div>

  <figure class="wide">
    <img src="{undet_uri}" alt="Archival table showing 71 years of undetermined rulings alongside the separate counterweight track" />
    <figcaption><span>ARCHIVAL TABLE · PIECE 4 — 71 YEARS OF “UNDETERMINED” &amp; COUNTERWEIGHT</span><span>Credit: BlackStory · Rights: licensed</span></figcaption>
  </figure>

  <div class="prose">
    <h2>Five months later, Nolan Wells still has no cause of death</h2>
    <p>His parents are asking for real answers for Nolan Wells, and for a country where Black children get the chance to grow up without their families having to fight the state to learn how they died.</p>
  </div>

<script>
const btn = document.getElementById('themeBtn');
btn.onclick = () => {{
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  btn.textContent = next === 'dark' ? 'Light / Paper pass' : 'Dark / Obsidian pass';
}};
</script>
</body>
</html>
"""
    (OUT / "archival-table-chapter.html").write_text(doc)


if __name__ == "__main__":
    compose_silence()
    compose_scale()
    compose_undetermined()
    build_chapter_html()
    print("ARCHIVAL_COMPOSED_DONE")
