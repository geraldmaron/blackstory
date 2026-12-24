"""Composite crisp BlackStory editorial typography over the Blender raw plates.

Reads:
  - docs/ui/prototypes/nolan-wells/out/horn-island-raw.png
  - docs/ui/prototypes/nolan-wells/out/death-investigation-raw.png
  - docs/ui/prototypes/nolan-wells/out/coords.json

Writes (via rsvg-convert):
  - docs/ui/prototypes/nolan-wells/out/horn-island-relief.png
  - docs/ui/prototypes/nolan-wells/out/death-investigation-system.png
"""

from __future__ import annotations

import base64
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "out"
COORDS = json.loads((OUT / "coords.json").read_text())

PAPER = "#F7F3EE"
INK = "#272520"
LINE = "#746C5E"
STONE = "#B9AE9B"
FAINT = "#DCD4C6"
COPPER = "#984824"
BANK = "#50716F"
LIGHT = "#FFFCF6"

FONT = "Outfit, 'Helvetica Neue', Helvetica, Arial, sans-serif"


def png_data_uri(path: Path) -> str:
    b64 = base64.b64encode(path.read_bytes()).decode("ascii")
    return f"data:image/png;base64,{b64}"


def badge(x: float, y: float, num: str, fill: str = INK) -> str:
    return (
        f'<g transform="translate({x:.1f},{y:.1f})">'
        f'<circle r="15" fill="{fill}" stroke="{LIGHT}" stroke-width="2.5"/>'
        f'<text y="5.5" text-anchor="middle" font-family="{FONT}" font-size="16" '
        f'font-weight="700" fill="{LIGHT}">{num}</text>'
        f"</g>"
    )


def build_horn_island_plate() -> None:
    raw = OUT / "horn-island-raw.png"
    c = COORDS["horn_island"]

    W, H = 1600, 1340
    render_y = 116

    def pt(key: str) -> tuple[float, float]:
        return c[key][0], c[key][1] + render_y

    os_x, os_y = pt("ocean_springs")
    we_x, we_y = pt("west_end")
    nw_x, nw_y = pt("nw_zone")
    bi_x, bi_y = pt("biloxi")
    pa_x, pa_y = pt("pascagoula")
    ga_x, ga_y = pt("gautier")
    ms_x, ms_y = pt("mississippi")
    so_x, so_y = pt("sound_label")
    gu_x, gu_y = pt("gulf_label")
    ho_x, ho_y = pt("horn_label")
    sc_x, sc_y = pt("scale_mid")

    legend_items = [
        ("1", INK, "July 4, 9:56 a.m.", ["Boat leaves a private dock in the Ocean Springs area."]),
        ("2", INK, "July 4, 11:14 a.m.", ["Reaches the west end of Horn Island. Last sighting around 3 p.m.", "(exact spot on the island is not recorded)."]),
        ("3", COPPER, "July 4, ~4:00–4:31 p.m.", ["Boat takes on water off the northwest tip, is partially towed, and leaves", "at 4:31 p.m. with Nolan’s phone aboard; Nolan stays behind."]),
        ("4", BANK, "July 5, ~8:00 a.m.", ["First state search on record: a Marine Resources patrol boat", "launches from Biloxi."]),
        ("5", COPPER, "July 6, ~8:45 a.m.", ["Sheriff confirms a National Park Service ranger found a body", "in the water off the northwest tip."]),
        ("6", INK, "July 6, after 11:00 a.m.", ["Body taken to the Jackson County Coroner’s office in Pascagoula."]),
    ]

    legend_svg = []
    y0 = 1004
    for idx, (num, color, dt, lines) in enumerate(legend_items):
        col = idx % 2
        row = idx // 2
        lx = 56 + col * 760
        ly = y0 + row * 82
        desc_lines = "".join(
            f'<text x="38" y="{34 + i * 20}" font-family="{FONT}" font-size="14.5" fill="{LINE}">{line}</text>'
            for i, line in enumerate(lines)
        )
        legend_svg.append(
            f'<g transform="translate({lx},{ly})">'
            f'<circle cx="14" cy="14" r="13" fill="{color}"/>'
            f'<text x="14" y="19" text-anchor="middle" font-family="{FONT}" font-size="14" font-weight="700" fill="{LIGHT}">{num}</text>'
            f'<text x="38" y="13" font-family="{FONT}" font-size="16" font-weight="700" fill="{INK}">{dt}</text>'
            f"{desc_lines}"
            f"</g>"
        )

    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">
  <rect width="{W}" height="{H}" fill="{PAPER}"/>

  <!-- Header -->
  <text x="56" y="54" font-family="{FONT}" font-size="30" font-weight="700" fill="{INK}">Horn Island and the Mississippi Sound, July 4–6, 2026</text>
  <text x="56" y="86" font-family="{FONT}" font-size="18" fill="{LINE}">An undeveloped federal wilderness barrier island 8 to 10 miles offshore, reachable only by boat.</text>
  <line x1="56" y1="106" x2="{W - 56}" y2="106" stroke="{FAINT}" stroke-width="1.5"/>

  <!-- Blender 3D orthographic coastal relief -->
  <image x="0" y="{render_y}" width="1600" height="860" href="{png_data_uri(raw)}"/>

  <!-- Geographic labels projected from Blender camera -->
  <text x="{ms_x:.1f}" y="{ms_y:.1f}" font-family="{FONT}" font-size="14" font-weight="700" letter-spacing="2.2" fill="{LINE}">MISSISSIPPI</text>
  <text x="{bi_x - 36:.1f}" y="{bi_y - 38:.1f}" font-family="{FONT}" font-size="20" font-weight="600" fill="{INK}">Biloxi</text>
  <text x="{os_x - 16:.1f}" y="{os_y - 42:.1f}" font-family="{FONT}" font-size="20" font-weight="600" fill="{INK}">Ocean Springs</text>
  <text x="{ga_x:.1f}" y="{ga_y - 12:.1f}" font-family="{FONT}" font-size="18" fill="{LINE}">Gautier</text>
  <text x="{pa_x - 42:.1f}" y="{pa_y - 36:.1f}" font-family="{FONT}" font-size="20" font-weight="600" fill="{INK}">Pascagoula</text>

  <text x="{so_x:.1f}" y="{so_y:.1f}" font-family="{FONT}" font-size="19" font-style="italic" fill="{BANK}">Mississippi Sound</text>
  <text x="{so_x:.1f}" y="{so_y + 24:.1f}" font-family="{FONT}" font-size="14" fill="{LINE}">8–10 miles offshore</text>
  <text x="{gu_x:.1f}" y="{gu_y:.1f}" font-family="{FONT}" font-size="19" font-style="italic" fill="{BANK}">Gulf of Mexico</text>

  <text x="{ho_x:.1f}" y="{ho_y + 22:.1f}" text-anchor="middle" font-family="{FONT}" font-size="19" font-weight="700" letter-spacing="1.2" fill="{INK}">HORN ISLAND</text>
  <text x="{ho_x:.1f}" y="{ho_y + 44:.1f}" text-anchor="middle" font-family="{FONT}" font-size="14.5" fill="{LINE}">federal wilderness · ~10 mi long · &lt;1 mi wide</text>
  <text x="{ho_x:.1f}" y="{ho_y + 64:.1f}" text-anchor="middle" font-family="{FONT}" font-size="13.5" font-style="italic" fill="{LINE}">interior unmarked: no source locates last sighting</text>

  <text x="{sc_x:.1f}" y="{sc_y - 8:.1f}" text-anchor="middle" font-family="{FONT}" font-size="15" font-weight="600" fill="{INK}">about 5 miles</text>

  <!-- Numbered event badges -->
  {badge(os_x + 28, os_y - 6, "1", INK)}
  {badge(we_x + 26, we_y + 24, "2", INK)}
  {badge(nw_x - 58, nw_y - 24, "3", COPPER)}
  {badge(bi_x - 28, bi_y + 2, "4", BANK)}
  {badge(nw_x - 58, nw_y + 22, "5", COPPER)}
  {badge(pa_x + 30, pa_y + 2, "6", INK)}

  <!-- Divider + Legend -->
  <line x1="56" y1="984" x2="{W - 56}" y2="984" stroke="{FAINT}" stroke-width="1.5"/>
  {''.join(legend_svg)}

  <!-- Footer -->
  <line x1="56" y1="1262" x2="{W - 56}" y2="1262" stroke="{FAINT}" stroke-width="1"/>
  <text x="56" y="1290" font-family="{FONT}" font-size="13.5" fill="{LINE}">Illustrative orthographic relief by BlackStory. Shorelines, depths, and marker zones are approximate; dashed lines indicate direction, not recorded GPS tracks.</text>
  <text x="56" y="1312" font-family="{FONT}" font-size="13.5" fill="{LINE}">Sources: Mississippi Department of Marine Resources records and sheriff’s office statements via WLOX; grand jury summary via AP; National Park Service.</text>
</svg>
"""

    svg_path = OUT / "horn-island-relief.svg"
    png_path = OUT / "horn-island-relief.png"
    svg_path.write_text(svg)
    subprocess.run(["rsvg-convert", "-o", str(png_path), str(svg_path)], check=True)


def build_death_investigation_plate() -> None:
    raw = OUT / "death-investigation-raw.png"
    c = COORDS["death_investigation"]

    W, H = 1600, 1170
    render_y = 128

    def pt(key: str) -> tuple[float, float]:
        return c[key][0], c[key][1] + render_y

    cor_t = pt("coroner_top")
    gap_m = pt("gap_mid")
    me_t = pt("me_top")
    ind_t = pt("ind_top")
    gj_b = pt("gj_bot")

    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">
  <rect width="{W}" height="{H}" fill="{PAPER}"/>

  <!-- Header -->
  <text x="56" y="54" font-family="{FONT}" font-size="30" font-weight="700" fill="{INK}">How a death investigation moves in Mississippi</text>
  <text x="56" y="86" font-family="{FONT}" font-size="18" fill="{LINE}">Early scene statements, forensic autopsies, and grand juries sit in separate offices and answer different questions.</text>
  <line x1="56" y1="106" x2="{W - 56}" y2="106" stroke="{FAINT}" stroke-width="1.5"/>

  <!-- Blender 3D sculptural architectural maquette -->
  <image x="0" y="{render_y}" width="1600" height="760" href="{png_data_uri(raw)}"/>

  <!-- Stage 1 callout: County Coroner (top left) -->
  <g>
    <polyline points="{cor_t[0]:.1f},{cor_t[1] - 8:.1f} {cor_t[0]:.1f},148 395,148" fill="none" stroke="{COPPER}" stroke-width="1.5" stroke-dasharray="4 4"/>
    <circle cx="{cor_t[0]:.1f}" cy="{cor_t[1] - 8:.1f}" r="4" fill="{COPPER}"/>
    <text x="56" y="152" font-family="{FONT}" font-size="13" font-weight="700" letter-spacing="1.4" fill="{COPPER}">1 · COUNTY CORONER (SCENE)</text>
    <text x="56" y="176" font-family="{FONT}" font-size="16" font-weight="700" fill="{INK}">Early framing happens before pathology</text>
    <text x="56" y="198" font-family="{FONT}" font-size="14.5" fill="{LINE}">Elected county official (statutory floor: age 21,</text>
    <text x="56" y="218" font-family="{FONT}" font-size="14.5" fill="{LINE}">high school diploma, training course). “No foul play”</text>
    <text x="56" y="238" font-family="{FONT}" font-size="14.5" fill="{LINE}">was stated before any autopsy took place.</text>
  </g>

  <!-- Gap callout (bottom left) -->
  <g>
    <line x1="{gap_m[0]:.1f}" y1="{gap_m[1] + 8:.1f}" x2="{gap_m[0] - 85:.1f}" y2="812" stroke="{COPPER}" stroke-width="1.5"/>
    <circle cx="{gap_m[0]:.1f}" cy="{gap_m[1] + 8:.1f}" r="4" fill="{COPPER}"/>
    <text x="56" y="838" font-family="{FONT}" font-size="13" font-weight="700" letter-spacing="1.4" fill="{COPPER}">THE STRUCTURAL GAP</text>
    <text x="56" y="862" font-family="{FONT}" font-size="15.5" font-weight="700" fill="{INK}">Public assurance outruns the forensic record</text>
    <text x="56" y="884" font-family="{FONT}" font-size="14.5" fill="{LINE}">Coroner scene checks do not establish medical cause of death.</text>
  </g>

  <!-- Stage 2 callout: State Medical Examiner + institutional timeline (top center) -->
  <g>
    <line x1="{me_t[0]:.1f}" y1="{me_t[1] - 12:.1f}" x2="{me_t[0]:.1f}" y2="232" stroke="{INK}" stroke-width="1.5" stroke-dasharray="4 4"/>
    <circle cx="{me_t[0]:.1f}" cy="{me_t[1] - 12:.1f}" r="4" fill="{INK}"/>
    <text x="610" y="152" font-family="{FONT}" font-size="13" font-weight="700" letter-spacing="1.4" fill="{INK}">2 · STATE MEDICAL EXAMINER (AUTOPSY)</text>
    <text x="610" y="176" font-family="{FONT}" font-size="16" font-weight="700" fill="{INK}">Board-certified pathologist · institutional history</text>
    <text x="610" y="198" font-family="{FONT}" font-size="14.5" fill="{LINE}">Post vacant 1995–2008; 1,600-case backlog by 2021 (cleared 2023).</text>
    <text x="610" y="218" font-family="{FONT}" font-size="14.5" fill="{LINE}">Nolan Wells’s July 7 state autopsy: cause &amp; manner undetermined.</text>
  </g>

  <!-- Stage 3A callout: Independent Autopsy (top right) -->
  <g>
    <line x1="{ind_t[0]:.1f}" y1="{ind_t[1] - 6:.1f}" x2="{ind_t[0] + 22:.1f}" y2="348" stroke="{BANK}" stroke-width="1.5" stroke-dasharray="4 4"/>
    <circle cx="{ind_t[0]:.1f}" cy="{ind_t[1] - 6:.1f}" r="4" fill="{BANK}"/>
    <text x="1150" y="246" font-family="{FONT}" font-size="13" font-weight="700" letter-spacing="1.4" fill="{BANK}">3A · INDEPENDENT AUTOPSY</text>
    <text x="1150" y="270" font-family="{FONT}" font-size="16" font-weight="700" fill="{INK}">Second exam faces physical limits</text>
    <text x="1150" y="292" font-family="{FONT}" font-size="14.5" fill="{LINE}">Dr. Roger Mitchell (July 10): neck structures</text>
    <text x="1150" y="312" font-family="{FONT}" font-size="14.5" fill="{LINE}">and key organs retained from first exam.</text>
    <text x="1150" y="332" font-family="{FONT}" font-size="14.5" fill="{LINE}">Also ruled undetermined pending review.</text>
  </g>

  <!-- Stage 3B callout: County Grand Jury (bottom right, cleanly below leader) -->
  <g>
    <line x1="{gj_b[0]:.1f}" y1="{gj_b[1] + 6:.1f}" x2="{gj_b[0] + 30:.1f}" y2="814" stroke="{LINE}" stroke-width="1.5"/>
    <circle cx="{gj_b[0]:.1f}" cy="{gj_b[1] + 6:.1f}" r="4" fill="{LINE}"/>
    <text x="980" y="838" font-family="{FONT}" font-size="13" font-weight="700" letter-spacing="1.4" fill="{LINE}">3B · COUNTY GRAND JURY (LEGAL THRESHOLD)</text>
    <text x="980" y="862" font-family="{FONT}" font-size="15.5" font-weight="700" fill="{INK}">Tests criminal conduct, not medical cause</text>
    <text x="980" y="884" font-family="{FONT}" font-size="14.5" fill="{LINE}">43 witnesses, 132 subpoenas (Sept. 21): no indictments; noted</text>
    <text x="980" y="904" font-family="{FONT}" font-size="14.5" fill="{LINE}">body’s condition was consistent with drowning, left door open.</text>
  </g>

  <!-- Summary strip -->
  <line x1="56" y1="946" x2="{W - 56}" y2="946" stroke="{FAINT}" stroke-width="1.5"/>
  <rect x="56" y="968" width="1488" height="94" rx="4" fill="{LIGHT}" stroke="{FAINT}" stroke-width="1.2"/>
  <text x="80" y="1000" font-family="{FONT}" font-size="15" font-weight="700" fill="{INK}">Why “no indictments” does not close the medical question</text>
  <text x="80" y="1026" font-family="{FONT}" font-size="14.5" fill="{LINE}">Both the state autopsy and the family’s independent autopsy list cause and manner of death as undetermined. A grand jury declining charges answers only whether credible</text>
  <text x="80" y="1046" font-family="{FONT}" font-size="14.5" fill="{LINE}">evidence of a crime was presented. Nothing in the public record links Mississippi’s 1995–2008 vacancy or past backlogs to Nolan Wells’s July 7 autopsy.</text>

  <!-- Footer -->
  <text x="56" y="1108" font-family="{FONT}" font-size="13.5" fill="{LINE}">Illustrative architectural schematic by BlackStory. Institutional history bars behind Stage 2 summarize documented eras (vacant post, backlog, board-certified office) and are not to scale.</text>
  <text x="56" y="1130" font-family="{FONT}" font-size="13.5" fill="{LINE}">Sources: CDC summary of Mississippi coroner/ME statutes; Mississippi PEER Report 514 (2008); Mississippi Today; 6abc; PBS NewsHour / AP.</text>
</svg>
"""

    svg_path = OUT / "death-investigation-system.svg"
    png_path = OUT / "death-investigation-system.png"
    svg_path.write_text(svg)
    subprocess.run(["rsvg-convert", "-o", str(png_path), str(svg_path)], check=True)


if __name__ == "__main__":
    build_horn_island_plate()
    build_death_investigation_plate()
    print("COMPOSED_DONE")
