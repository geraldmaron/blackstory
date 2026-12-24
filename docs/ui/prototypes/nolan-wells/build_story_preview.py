"""Build a visual preview of the Nolan Wells BlackStory chapter with both Blender plates embedded.

Generates:
  - out/story-preview.html      : Self-contained interactive BlackStory chapter preview (full layout + both plates)
  - out/article-spread-1.png    : Editorial page spread showing Masthead + Section 2 + Plate 1 (Horn Island)
  - out/article-spread-2.png    : Editorial page spread showing Section 4 + Plate 2 (Death-Investigation System)
"""

from __future__ import annotations

import base64
import html
import subprocess
import textwrap
from pathlib import Path

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "out"

PLATE_1 = OUT / "horn-island-relief.png"
PLATE_2 = OUT / "death-investigation-system.png"

PAPER = "#F7F3EE"
SURFACE = "#FFFCF6"
INK = "#272520"
MUTED = "#5E574B"
LINE = "#746C5E"
RULE = "#DCD4C6"
COPPER = "#984824"
BANK = "#50716F"

SANS = "Outfit, 'Helvetica Neue', Helvetica, Arial, sans-serif"
SERIF = "Georgia, 'Iowan Old Style', 'Times New Roman', serif"


def data_uri(path: Path) -> str:
    return "data:image/png;base64," + base64.b64encode(path.read_bytes()).decode("ascii")


def wrap_svg_paragraphs(
    paragraphs: list[str],
    x: float,
    y_start: float,
    chars_per_line: int = 76,
    font_size: float = 18.5,
    line_height: float = 30.0,
    para_gap: float = 18.0,
    fill: str = INK,
) -> tuple[str, float]:
    out: list[str] = []
    y = y_start
    for p in paragraphs:
        lines = textwrap.wrap(p, width=chars_per_line, break_long_words=False, break_on_hyphens=False)
        for line in lines:
            out.append(
                f'<text x="{x}" y="{y:.1f}" font-family="{SERIF}" font-size="{font_size}" fill="{fill}">'
                f"{html.escape(line)}</text>"
            )
            y += line_height
        y += para_gap
    return "\n  ".join(out), y


def build_spread_1(p1_uri: str) -> None:
    W = 1360
    # 680px reading column centered with a clear gutter after the left chapter rail
    BODY_X = 390
    WIDE_X = 276
    WIDE_W = 964

    opening_svg, y = wrap_svg_paragraphs(
        [
            "On July 6, 2026, a National Park Service ranger recovered the body of 18-year-old Nolan Wells from the water off Horn Island, Mississippi [1][2], two days after he went out there for the Fourth of July with a mostly white group of friends [6][7][18]. According to his mother, Christine Wonsley, local officials told the family he had drowned and no foul play was suspected less than an hour after his body was removed, before an autopsy had taken place [4]. That premature assurance ran headfirst into two realities Black families in Mississippi live with every day: a documented distrust of local death investigators and grand juries, and the constant work of trying to get Black children safely to adulthood.",
            "Two autopsies and a grand jury have since reviewed Nolan's death, and none of them has established how he died or found evidence of a crime [3][10][11]. History cannot prove that anyone harmed him. What it does explain is why \"no foul play suspected\" was never going to settle anything for his parents, or for the Black parents watching from across the country who recognized their own worst fear in a late-night phone call.",
        ],
        x=BODY_X,
        y_start=328,
        chars_per_line=74,
    )

    sec2_heading_y = y + 14
    sec2_intro_svg, y2 = wrap_svg_paragraphs(
        [
            "Horn Island is a federal wilderness barrier island about ten miles long, less than a mile wide, and eight to ten miles off the Mississippi coast [5][6][12]. It has no drinking water or shelter, and the only way out there is by boat [12].",
            "Marine Resources GPS records, reported by Gulf Coast station WLOX, show the boat Nolan rode left a private dock in the Ocean Springs area at 9:56 a.m. on July 4 and reached the island's west end at 11:14 a.m. [1][5]. Around 4 p.m., the boat began taking on water off the northwest tip, was towed part of the way, and left Horn Island at 4:31 p.m. with Nolan's phone aboard while Nolan stayed behind [1][13][14].",
        ],
        x=BODY_X,
        y_start=sec2_heading_y + 42,
        chars_per_line=74,
    )

    # Plate 1 breaks out onto the 980px wide track (1600x1340 -> 980x821)
    plate_y = y2 + 10
    plate_h = round(WIDE_W * (1340 / 1600))
    cap_y = plate_y + plate_h + 26

    after_svg, y_end = wrap_svg_paragraphs(
        [
            "Jackson County Coroner Bruce Lynd said he saw no immediate signs of injury or foul play and requested a full state autopsy [5]. Sheriff John Ledbetter said no foul play was suspected. Reports differ on whether Ledbetter made that statement on July 6 or July 7, but either way it came before an autopsy could establish a cause of death [5][15].",
        ],
        x=BODY_X,
        y_start=cap_y + 56,
        chars_per_line=74,
    )

    H = int(y_end + 48)

    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">
  <rect width="{W}" height="{H}" fill="{PAPER}"/>

  <!-- Top BlackStory navigation chrome -->
  <text x="56" y="42" font-family="{SANS}" font-size="16" font-weight="700" letter-spacing="0.4" fill="{INK}">BlackStory</text>
  <text x="210" y="42" font-family="{SANS}" font-size="13.5" fill="{LINE}">Explore</text>
  <text x="290" y="42" font-family="{SANS}" font-size="13.5" font-weight="700" fill="{COPPER}">Stories</text>
  <text x="366" y="42" font-family="{SANS}" font-size="13.5" fill="{LINE}">Memorial</text>
  <text x="456" y="42" font-family="{SANS}" font-size="13.5" fill="{LINE}">Methodology</text>
  <text x="{W - 56}" y="42" text-anchor="end" font-family="{SANS}" font-size="12.5" letter-spacing="1.2" fill="{LINE}">CHAPTER PREVIEW · SPREAD 1 OF 2</text>
  <line x1="0" y1="62" x2="{W}" y2="62" stroke="{RULE}" stroke-width="1"/>

  <!-- Left chapter rail (desktop >= 64rem) -->
  <g font-family="{SANS}" font-size="12.5">
    <text x="56" y="138" font-size="11" font-weight="700" letter-spacing="1.5" fill="{LINE}">IN THIS CHAPTER</text>
    <line x1="56" y1="152" x2="176" y2="152" stroke="{RULE}" stroke-width="1"/>
    <text x="56" y="180" font-weight="700" fill="{COPPER}">Opening</text>
    <text x="56" y="208" font-weight="700" fill="{INK}">What happened on Horn Island</text>
    <text x="68" y="226" font-size="11.5" fill="{COPPER}">↳ Plate 1: Coastal relief</text>
    <text x="56" y="256" fill="{LINE}">Raising Black children</text>
    <text x="56" y="284" fill="{LINE}">Why Black Americans distrust</text>
    <text x="68" y="302" font-size="11.5" fill="{LINE}">↳ Plate 2: Investigation system</text>
    <text x="56" y="332" fill="{LINE}">Two autopsies and a grand jury</text>
    <text x="56" y="360" fill="{LINE}">What the history cannot prove</text>
    <text x="56" y="388" fill="{LINE}">Five months later</text>
  </g>

  <!-- Chapter Masthead (wide track) -->
  <text x="{WIDE_X}" y="122" font-family="{SANS}" font-size="13" font-weight="700" letter-spacing="1.3" fill="{COPPER}">CHAPTER  ·  HORN ISLAND AND OCEAN SPRINGS, MISSISSIPPI  ·  1877 TO 2026</text>
  <text x="{WIDE_X}" y="176" font-family="{SANS}" font-size="44" font-weight="700" letter-spacing="-0.8" fill="{INK}">Nolan Wells and the weight</text>
  <text x="{WIDE_X}" y="224" font-family="{SANS}" font-size="44" font-weight="700" letter-spacing="-0.8" fill="{INK}">of “no foul play”</text>
  <text x="{WIDE_X + WIDE_W}" y="222" text-anchor="end" font-family="{SANS}" font-size="64" font-weight="700" fill="{RULE}">2026</text>
  <line x1="{WIDE_X}" y1="252" x2="{WIDE_X + WIDE_W}" y2="252" stroke="{INK}" stroke-width="1.5"/>
  <text x="{WIDE_X}" y="278" font-family="{SANS}" font-size="13.5" fill="{LINE}">88 cited sources  ·  Status: Staged draft  ·  2 Blender orthographic exhibits</text>

  <!-- Opening prose (680px reading measure) -->
  {opening_svg}

  <!-- Section 2 heading -->
  <line x1="{BODY_X}" y1="{sec2_heading_y - 26:.1f}" x2="{BODY_X + 680}" y2="{sec2_heading_y - 26:.1f}" stroke="{RULE}" stroke-width="1"/>
  <text x="{BODY_X}" y="{sec2_heading_y:.1f}" font-family="{SANS}" font-size="22.5" font-weight="700" fill="{INK}">What happened on Horn Island, and what the record leaves blank</text>
  {sec2_intro_svg}

  <!-- WIDE TRACK BREAKOUT: Blender Plate 1 -->
  <rect x="{WIDE_X}" y="{plate_y:.1f}" width="{WIDE_W}" height="{plate_h}" fill="{PAPER}" stroke="{RULE}" stroke-width="1.2"/>
  <image x="{WIDE_X + 1}" y="{plate_y + 1:.1f}" width="{WIDE_W - 2}" height="{plate_h - 2}" href="{p1_uri}"/>
  <text x="{WIDE_X}" y="{cap_y:.1f}" font-family="{SANS}" font-size="12.5" font-weight="700" letter-spacing="0.8" fill="{COPPER}">ILLUSTRATIVE RELIEF · BLENDER EXHIBIT</text>
  <text x="{WIDE_X + WIDE_W}" y="{cap_y:.1f}" text-anchor="end" font-family="{SANS}" font-size="12.5" fill="{LINE}">Credit: BlackStory  ·  Rights: licensed</text>
  <text x="{WIDE_X}" y="{cap_y + 20:.1f}" font-family="{SANS}" font-size="13.5" fill="{MUTED}">Where the recorded events took place. Shorelines, depths, and marker zones are approximate; no source locates where Nolan was last seen.</text>
  <line x1="{WIDE_X}" y1="{cap_y + 34:.1f}" x2="{WIDE_X + WIDE_W}" y2="{cap_y + 34:.1f}" stroke="{RULE}" stroke-width="1"/>

  <!-- Continuing prose after Plate 1 -->
  {after_svg}
</svg>
"""
    svg_path = OUT / "article-spread-1.svg"
    png_path = OUT / "article-spread-1.png"
    svg_path.write_text(svg)
    subprocess.run(["rsvg-convert", "-o", str(png_path), str(svg_path)], check=True)


def build_spread_2(p2_uri: str) -> None:
    W = 1360
    BODY_X = 340
    WIDE_X = 210
    WIDE_W = 980

    sec4_intro_svg, y = wrap_svg_paragraphs(
        [
            "Only the Goon Squad case produced a court record proving officers lied, and nothing in Nolan Wells's case shows that Jackson County officials fabricated evidence. Yet every one of those cases shapes how Black residents hear an official who rules out foul play before the autopsy begins.",
            "The structure of Mississippi's death-investigation system adds its own weight. County coroners are elected officials whose statutory qualifications are age 21, a high school diploma or equivalent, and a training course [62]. Forensic autopsies belong to the State Medical Examiner's Office, which must be led by a board-certified forensic pathologist [62]. From 1995 to 2008, Mississippi left that post empty. Today's office is not Hayne's office, and nothing in the public record links past backlogs to Nolan's July 7 autopsy. Still, the institutional memory lingers.",
        ],
        x=BODY_X,
        y_start=170,
        chars_per_line=74,
    )

    plate_y = y + 8
    plate_h = round(WIDE_W * (1170 / 1600))
    cap_y = plate_y + plate_h + 26

    sec5_heading_y = cap_y + 74
    sec5_svg, y_end = wrap_svg_paragraphs(
        [
            "A death investigation is meant to establish two things: the cause (what killed the person) and the manner (natural, accident, suicide, homicide, or undetermined, used when the evidence does not clearly support one of the other categories) [73].",
            "The state performed Nolan's autopsy on July 7 [74]. Its report, released by the family's lawyers in September, listed both cause and manner as undetermined and stated that the circumstances of death were unknown [11]. The Wonsleys had already arranged a second examination with Dr. Roger A. Mitchell, who also listed cause and manner as undetermined pending investigation and documented limits on what he could examine: neck structures had not accompanied the body, and organs needed to check for water had been removed in the first autopsy [74][75].",
        ],
        x=BODY_X,
        y_start=sec5_heading_y + 42,
        chars_per_line=74,
    )

    H = int(y_end + 48)

    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">
  <rect width="{W}" height="{H}" fill="{PAPER}"/>

  <!-- Top BlackStory navigation chrome -->
  <text x="56" y="42" font-family="{SANS}" font-size="16" font-weight="700" letter-spacing="0.4" fill="{INK}">BlackStory</text>
  <text x="210" y="42" font-family="{SANS}" font-size="13.5" fill="{LINE}">Explore</text>
  <text x="290" y="42" font-family="{SANS}" font-size="13.5" font-weight="700" fill="{COPPER}">Stories</text>
  <text x="366" y="42" font-family="{SANS}" font-size="13.5" fill="{LINE}">Memorial</text>
  <text x="456" y="42" font-family="{SANS}" font-size="13.5" fill="{LINE}">Methodology</text>
  <text x="{W - 56}" y="42" text-anchor="end" font-family="{SANS}" font-size="12.5" letter-spacing="1.2" fill="{LINE}">CHAPTER PREVIEW · SPREAD 2 OF 2</text>
  <line x1="0" y1="62" x2="{W}" y2="62" stroke="{RULE}" stroke-width="1"/>

  <!-- Left chapter rail -->
  <g font-family="{SANS}" font-size="12.5">
    <text x="56" y="138" font-size="11" font-weight="700" letter-spacing="1.5" fill="{LINE}">IN THIS CHAPTER</text>
    <line x1="56" y1="152" x2="176" y2="152" stroke="{RULE}" stroke-width="1"/>
    <text x="56" y="180" fill="{LINE}">Opening</text>
    <text x="56" y="208" fill="{LINE}">What happened on Horn Island</text>
    <text x="56" y="236" fill="{LINE}">Raising Black children</text>
    <text x="56" y="264" font-weight="700" fill="{INK}">Why Black Americans distrust</text>
    <text x="68" y="282" font-size="11.5" fill="{COPPER}">↳ Plate 2: Investigation system</text>
    <text x="56" y="312" font-weight="700" fill="{COPPER}">Two autopsies and a grand jury</text>
    <text x="56" y="340" fill="{LINE}">What the history cannot prove</text>
    <text x="56" y="368" fill="{LINE}">Five months later</text>
  </g>

  <!-- Section 4 heading -->
  <text x="{BODY_X}" y="128" font-family="{SANS}" font-size="25" font-weight="700" fill="{INK}">Why Black Americans distrust death investigators</text>
  {sec4_intro_svg}

  <!-- WIDE TRACK BREAKOUT: Blender Plate 2 -->
  <rect x="{WIDE_X}" y="{plate_y:.1f}" width="{WIDE_W}" height="{plate_h}" fill="{PAPER}" stroke="{RULE}" stroke-width="1.2"/>
  <image x="{WIDE_X + 1}" y="{plate_y + 1:.1f}" width="{WIDE_W - 2}" height="{plate_h - 2}" href="{p2_uri}"/>
  <text x="{WIDE_X}" y="{cap_y:.1f}" font-family="{SANS}" font-size="12.5" font-weight="700" letter-spacing="0.8" fill="{COPPER}">ARCHITECTURAL SCHEMATIC · BLENDER EXHIBIT</text>
  <text x="{WIDE_X + WIDE_W}" y="{cap_y:.1f}" text-anchor="end" font-family="{SANS}" font-size="12.5" fill="{LINE}">Credit: BlackStory  ·  Rights: licensed</text>
  <text x="{WIDE_X}" y="{cap_y + 20:.1f}" font-family="{SANS}" font-size="13.5" fill="{MUTED}">How Mississippi separates scene framing, forensic pathology, and grand jury review. Nothing links past state backlogs to Nolan’s July 7 autopsy.</text>
  <line x1="{WIDE_X}" y1="{cap_y + 34:.1f}" x2="{WIDE_X + WIDE_W}" y2="{cap_y + 34:.1f}" stroke="{RULE}" stroke-width="1"/>

  <!-- Section 5 heading + prose -->
  <text x="{BODY_X}" y="{sec5_heading_y:.1f}" font-family="{SANS}" font-size="25" font-weight="700" fill="{INK}">What two autopsies and a grand jury found in Nolan’s case</text>
  {sec5_svg}
</svg>
"""
    svg_path = OUT / "article-spread-2.svg"
    png_path = OUT / "article-spread-2.png"
    svg_path.write_text(svg)
    subprocess.run(["rsvg-convert", "-o", str(png_path), str(svg_path)], check=True)


def build_html_preview(p1_uri: str, p2_uri: str) -> None:
    doc = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Nolan Wells and the weight of “no foul play” — BlackStory Preview</title>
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
  }}
  * {{ box-sizing: border-box; }}
  body {{
    margin: 0;
    background: var(--paper);
    color: var(--ink);
    font-family: Georgia, 'Iowan Old Style', 'Times New Roman', serif;
    font-size: 19px;
    line-height: 1.65;
    -webkit-font-smoothing: antialiased;
  }}
  header {{
    position: sticky;
    top: 0;
    z-index: 10;
    background: var(--paper);
    border-bottom: 1px solid var(--rule);
    padding: 14px 32px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-family: Outfit, 'Helvetica Neue', Helvetica, Arial, sans-serif;
    font-size: 14px;
  }}
  header nav {{ display: flex; gap: 24px; color: var(--line); }}
  header nav .active {{ color: var(--copper); font-weight: 700; }}
  .shell {{
    max-width: 1240px;
    margin: 0 auto;
    padding: 48px 24px 96px;
    display: grid;
    grid-template-columns: 200px minmax(0, 1fr);
    gap: 40px;
  }}
  aside {{
    position: sticky;
    top: 84px;
    align-self: start;
    font-family: Outfit, 'Helvetica Neue', Helvetica, Arial, sans-serif;
    font-size: 13px;
    color: var(--line);
  }}
  aside .kicker {{
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.12em;
    border-bottom: 1px solid var(--rule);
    padding-bottom: 8px;
    margin-bottom: 12px;
  }}
  aside a {{
    display: block;
    color: inherit;
    text-decoration: none;
    padding: 5px 0;
  }}
  aside a.plate {{ color: var(--copper); padding-left: 12px; font-size: 12px; }}
  aside a:hover {{ color: var(--ink); }}
  main {{ max-width: 964px; }}
  .mast {{
    border-bottom: 1.5px solid var(--ink);
    padding-bottom: 20px;
    margin-bottom: 36px;
  }}
  .mast .meta {{
    font-family: Outfit, 'Helvetica Neue', Helvetica, Arial, sans-serif;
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
    font-family: Outfit, 'Helvetica Neue', Helvetica, Arial, sans-serif;
    font-size: clamp(2rem, 3.6vw, 2.85rem);
    line-height: 1.08;
    letter-spacing: -0.02em;
  }}
  .mast .year {{
    font-family: Outfit, 'Helvetica Neue', Helvetica, Arial, sans-serif;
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
    font-family: Outfit, 'Helvetica Neue', Helvetica, Arial, sans-serif;
    font-size: 1.55rem;
    line-height: 1.25;
    margin: 48px 0 18px;
    padding-top: 24px;
    border-top: 1px solid var(--rule);
  }}
  .prose p {{ margin: 0 0 20px; }}
  figure.wide {{
    margin: 36px 0 40px;
    padding: 0;
  }}
  figure.wide img {{
    display: block;
    width: 100%;
    height: auto;
    border: 1px solid var(--rule);
  }}
  figure.wide figcaption {{
    font-family: Outfit, 'Helvetica Neue', Helvetica, Arial, sans-serif;
    padding: 12px 0 14px;
    border-bottom: 1px solid var(--rule);
  }}
  figure.wide .cap-bar {{
    display: flex;
    justify-content: space-between;
    font-size: 12px;
    margin-bottom: 6px;
  }}
  figure.wide .cap-label {{ font-weight: 700; letter-spacing: 0.08em; color: var(--copper); }}
  figure.wide .cap-credit {{ color: var(--line); }}
  figure.wide .cap-text {{ font-size: 13.5px; color: var(--muted); line-height: 1.45; }}
  @media (max-width: 960px) {{
    .shell {{ grid-template-columns: 1fr; }}
    aside {{ display: none; }}
    .mast .year {{ display: none; }}
  }}
</style>
</head>
<body>
  <header>
    <div style="display:flex;align-items:center;gap:36px;">
      <strong>BlackStory</strong>
      <nav><span>Explore</span><span class="active">Stories</span><span>Memorial</span><span>Methodology</span></nav>
    </div>
    <span style="color:var(--line);font-size:12px;letter-spacing:0.1em;">STAGED CHAPTER PREVIEW</span>
  </header>
  <div class="shell">
    <aside>
      <div class="kicker">IN THIS CHAPTER</div>
      <a href="#opening">Opening</a>
      <a href="#horn-island">What happened on Horn Island</a>
      <a class="plate" href="#plate-1">↳ Plate 1: Coastal relief</a>
      <a href="#parents">Raising Black children</a>
      <a href="#distrust">Why Black Americans distrust</a>
      <a class="plate" href="#plate-2">↳ Plate 2: Investigation system</a>
      <a href="#autopsies">Two autopsies and a grand jury</a>
      <a href="#closing">Five months later</a>
    </aside>
    <main>
      <div class="mast" id="opening">
        <div class="meta">Chapter · Horn Island and Ocean Springs, Mississippi · 1877 to 2026</div>
        <div class="mast-row">
          <h1>Nolan Wells and the weight of “no foul play”</h1>
          <div class="year">2026</div>
        </div>
      </div>

      <div class="prose">
        <p>On July 6, 2026, a National Park Service ranger recovered the body of 18-year-old Nolan Wells from the water off Horn Island, Mississippi [1][2], two days after he went out there for the Fourth of July with a mostly white group of friends [6][7][18]. According to his mother, Christine Wonsley, local officials told the family he had drowned and no foul play was suspected less than an hour after his body was removed, before an autopsy had taken place [4]. That premature assurance ran headfirst into two realities Black families in Mississippi live with every day: a documented distrust of local death investigators and grand juries, and the constant work of trying to get Black children safely to adulthood.</p>
        <p>Two autopsies and a grand jury have since reviewed Nolan’s death, and none of them has established how he died or found evidence of a crime [3][10][11]. History cannot prove that anyone harmed him. What it does explain is why “no foul play suspected” was never going to settle anything for his parents, or for the Black parents watching from across the country who recognized their own worst fear in a late-night phone call.</p>

        <h2 id="horn-island">What happened on Horn Island, and what the record leaves blank</h2>
        <p>Horn Island is a federal wilderness barrier island about ten miles long, less than a mile wide, and eight to ten miles off the Mississippi coast [5][6][12]. It has no drinking water or shelter, and the only way out there is by boat [12].</p>
        <p>Marine Resources GPS records, reported by Gulf Coast station WLOX, show the boat Nolan rode left a private dock in the Ocean Springs area at 9:56 a.m. on July 4 and reached the island’s west end at 11:14 a.m. [1][5]. Around 4 p.m., the boat began taking on water off the northwest tip; a teenager aboard called a towing service, another boat towed it part of the way, and state records show it leaving Horn Island at 4:31 p.m. with Nolan’s phone aboard while Nolan stayed behind [1][13][14].</p>
      </div>

      <figure class="wide" id="plate-1">
        <img src="{p1_uri}" alt="Orthographic relief schematic of the Mississippi coast, Mississippi Sound, and Horn Island with six numbered markers for dated events from July 4 to 6, 2026." />
        <figcaption>
          <div class="cap-bar">
            <span class="cap-label">ILLUSTRATIVE RELIEF · BLENDER EXHIBIT</span>
            <span class="cap-credit">Credit: BlackStory · Rights: licensed</span>
          </div>
          <div class="cap-text">Where the recorded events took place. Shorelines, depths, and marker zones are approximate; no source locates where Nolan Wells was last seen on the island.</div>
        </figcaption>
      </figure>

      <div class="prose">
        <p>Jackson County Coroner Bruce Lynd said he saw no immediate signs of injury or foul play and requested a full state autopsy [5]. Sheriff John Ledbetter said no foul play was suspected. Reports differ on whether Ledbetter made that statement on July 6 or July 7, but either way it came before an autopsy could establish a cause of death [5][15].</p>

        <h2 id="parents">Raising Black children to adulthood carries a different set of rules</h2>
        <p>For Black parents in Mississippi, the worry is two-layered. First comes the fear that a child will not make it home. Right behind it comes the fear that if something happens to them, the people with badges and death certificates will close the book before the family knows why. <em>[Full section prose from Notion draft continues here.]</em></p>

        <h2 id="distrust">Why Black Americans distrust death investigators</h2>
        <p>Only the Goon Squad case produced a court record proving officers lied, and nothing in Nolan Wells’s case shows that Jackson County officials fabricated evidence. Yet every one of those cases shapes how Black residents hear an official who rules out foul play before the autopsy begins.</p>
        <p>The structure of Mississippi’s death-investigation system adds its own weight. County coroners are elected officials whose statutory qualifications are age 21, a high school diploma or equivalent, and a training course [62]. Forensic autopsies belong to the State Medical Examiner’s Office, which must be led by a board-certified forensic pathologist [62]. From 1995 to 2008, Mississippi left that post empty. Today’s office is not Hayne’s office, and nothing in the public record links past backlogs to Nolan’s July 7 autopsy. Still, the institutional memory lingers.</p>
      </div>

      <figure class="wide" id="plate-2">
        <img src="{p2_uri}" alt="Isometric architectural schematic showing the stages of a Mississippi death investigation." />
        <figcaption>
          <div class="cap-bar">
            <span class="cap-label">ARCHITECTURAL SCHEMATIC · BLENDER EXHIBIT</span>
            <span class="cap-credit">Credit: BlackStory · Rights: licensed</span>
          </div>
          <div class="cap-text">How Mississippi separates scene framing, forensic pathology, and grand jury review. Nothing in the public record links the 1995–2008 vacancy or past backlogs to Nolan Wells’s July 7 autopsy.</div>
        </figcaption>
      </figure>

      <div class="prose">
        <h2 id="autopsies">What two autopsies and a grand jury found in Nolan’s case</h2>
        <p>A death investigation is meant to establish two things: the cause (what killed the person) and the manner (natural, accident, suicide, homicide, or undetermined, used when the evidence does not clearly support one of the other categories) [73].</p>
        <p>The state performed Nolan’s autopsy on July 7 [74]. Its report listed both cause and manner as undetermined [11]. The Wonsleys had already arranged a second examination with Dr. Roger A. Mitchell, who also listed cause and manner as undetermined pending investigation and documented limits on what he could examine: neck structures had not accompanied the body, and organs needed to check for water had been removed in the first autopsy [74][75].</p>

        <h2 id="closing">Five months later, Nolan Wells still has no cause of death</h2>
        <p>What remains unresolved goes past one summer weekend on the Gulf Coast. His parents are asking for real answers for Nolan Wells, and for a country where Black children get the chance to grow up without their families having to fight the state to learn how they died.</p>
      </div>
    </main>
  </div>
</body>
</html>
"""
    (OUT / "story-preview.html").write_text(doc)


if __name__ == "__main__":
    p1 = data_uri(PLATE_1)
    p2 = data_uri(PLATE_2)
    build_spread_1(p1)
    build_spread_2(p2)
    build_html_preview(p1, p2)
    print("SPREADS_DONE")
