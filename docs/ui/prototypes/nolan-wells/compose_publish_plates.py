"""Compose crisp static labeled PNGs for Options 4, 2, and 1 (Notion-upload ready, <1 MB each).

Also runs a local `to-story.ts` pre-flight check on the Nolan Wells Notion markdown to catch
any citation, source-length (>240 chars), or URL issues before triggering publish.
"""

from __future__ import annotations

import base64
import json
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "out"
NOTION_CACHE = Path(
    "/Users/geralddagher/.gemini/antigravity/brain/c93cf50f-a0d7-4904-9593-dd81a0174017/.system_generated/steps/13/output.txt"
)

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


def render_svg(name: str, svg: str) -> Path:
    svg_path = OUT / f"{name}.svg"
    png_path = OUT / f"{name}.png"
    svg_path.write_text(svg)
    subprocess.run(["rsvg-convert", "-o", str(png_path), str(svg_path)], check=True)
    return png_path


def compose_opt4() -> Path:
    raw = OUT / "opt4-beat-3.png"
    W, H = 1600, 1080
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">
  <rect width="{W}" height="{H}" fill="{PAPER}"/>
  <text x="56" y="52" font-family="{SANS}" font-size="28" font-weight="700" fill="{INK}">Baseline trust before any single case opens</text>
  <text x="56" y="82" font-family="{SANS}" font-size="17" fill="{LINE}">National polling shows wide skepticism of the justice system—and in Mississippi, four local cases from 2021 to 2023 sit right beside it.</text>
  <line x1="56" y1="100" x2="{W - 56}" y2="100" stroke="{RULE}" stroke-width="1.5"/>

  <image x="160" y="114" width="1280" height="720" href="{b64(raw)}"/>

  <!-- Top column labels cleanly aligned above the 3 plinths -->
  <text x="345" y="160" text-anchor="middle" font-family="{SANS}" font-size="13" font-weight="700" letter-spacing="1.2" fill="{BANK}">GALLUP (2024) · LOCAL POLICE CONFIDENCE</text>
  <text x="345" y="186" text-anchor="middle" font-family="{SANS}" font-size="16" font-weight="700" fill="{INK}">64% Black vs. 77% White</text>
  <text x="345" y="208" text-anchor="middle" font-family="{SANS}" font-size="14" font-weight="700" fill="{COPPER}">13-point gap (copper)</text>

  <text x="795" y="160" text-anchor="middle" font-family="{SANS}" font-size="13" font-weight="700" letter-spacing="1.2" fill="{COPPER}">PEW (JUNE 2024) · “DESIGNED TO HOLD BLACK PEOPLE BACK”</text>
  <text x="795" y="186" text-anchor="middle" font-family="{SANS}" font-size="16" font-weight="700" fill="{INK}">68% Policing · 70% Courts · 74% Prisons</text>
  <text x="795" y="208" text-anchor="middle" font-family="{SANS}" font-size="13.5" fill="{LINE}">National survey of Black adults</text>

  <text x="1255" y="160" text-anchor="middle" font-family="{SANS}" font-size="13" font-weight="700" letter-spacing="1.2" fill="{INK}">MISSISSIPPI LOCAL RECORD (2021–2023)</text>
  <text x="1255" y="186" text-anchor="middle" font-family="{SANS}" font-size="15.5" font-weight="700" fill="{INK}">Four recent cases in five years</text>
  <text x="1255" y="208" text-anchor="middle" font-family="{SANS}" font-size="13.5" fill="{LINE}">Damien Cameron · Rasheem Carter · Dexter Wade · Rankin Co.</text>

  <!-- Bottom summary strip -->
  <line x1="56" y1="862" x2="{W - 56}" y2="862" stroke="{RULE}" stroke-width="1.2"/>
  <rect x="56" y="882" width="1488" height="92" rx="3" fill="{SURFACE}" stroke="{RULE}" stroke-width="1.2"/>
  <text x="80" y="914" font-family="{SANS}" font-size="15" font-weight="700" fill="{INK}">Jurisdiction note</text>
  <text x="80" y="940" font-family="{SANS}" font-size="14.5" fill="{MUTED}">No equivalent public polling exists for Mississippi coroners or medical examiners specifically. National polling reflects baseline skepticism before any single</text>
  <text x="80" y="960" font-family="{SANS}" font-size="14.5" fill="{MUTED}">case opens; in Mississippi, local cases from 2021 to 2023 (including 215 disputed un-notified burials in Hinds County) shape how early assurances are heard.</text>

  <text x="56" y="1028" font-family="{SANS}" font-size="13.5" fill="{LINE}">Illustrative architectural schematic by BlackStory. Sources: Pew Research Center (June 2024); Gallup (2024/2025); DOJ; Mississippi Free Press; NBC News.</text>
</svg>
"""
    return render_svg("opt4-labeled", svg)


def compose_opt2() -> Path:
    raw = OUT / "opt2-beat-3.png"
    W, H = 1600, 1080
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">
  <rect width="{W}" height="{H}" fill="{PAPER}"/>
  <text x="56" y="52" font-family="{SANS}" font-size="28" font-weight="700" fill="{INK}">What outside audits find when states review death classifications</text>
  <text x="56" y="82" font-family="{SANS}" font-size="17" fill="{LINE}">Maryland’s 2025 state audit found significant reclassification disparities; national evidence is mixed; Mississippi has run no equivalent audit.</text>
  <line x1="56" y1="100" x2="{W - 56}" y2="100" stroke="{RULE}" stroke-width="1.5"/>

  <image x="160" y="114" width="1280" height="720" href="{b64(raw)}"/>

  <!-- Tray 1: Maryland -->
  <text x="372" y="160" text-anchor="middle" font-family="{SANS}" font-size="13" font-weight="700" letter-spacing="1.2" fill="{COPPER}">MARYLAND OCME AUDIT (MAY 2025)</text>
  <text x="372" y="186" text-anchor="middle" font-family="{SANS}" font-size="16" font-weight="700" fill="{INK}">87 restraint deaths reviewed (2003–2019)</text>
  <text x="372" y="208" text-anchor="middle" font-family="{SANS}" font-size="13.5" fill="{MUTED}">44 disagreements · 36 unanimous flips to homicide (copper)</text>
  <text x="372" y="766" text-anchor="middle" font-family="{SANS}" font-size="14" font-weight="700" fill="{COPPER}">Non-White deaths less likely ruled homicide (p = 0.016)</text>
  <text x="372" y="786" text-anchor="middle" font-family="{SANS}" font-size="12.5" fill="{LINE}">Audit cautioned disparity does not prove racial animus</text>

  <!-- Tray 2: JAMA National -->
  <text x="815" y="160" text-anchor="middle" font-family="{SANS}" font-size="13" font-weight="700" letter-spacing="1.2" fill="{BANK}">NATIONAL JAMA STUDY (MARCH 2025)</text>
  <text x="815" y="186" text-anchor="middle" font-family="{SANS}" font-size="16" font-weight="700" fill="{INK}">940 non-firearm custody deaths (2012–2021)</text>
  <text x="815" y="208" text-anchor="middle" font-family="{SANS}" font-size="13.5" fill="{MUTED}">Unadjusted homicide: 23.9% Black vs. 28.4% White</text>
  <text x="815" y="766" text-anchor="middle" font-family="{SANS}" font-size="14" font-weight="700" fill="{BANK}">Inconclusive after statistical adjustment</text>
  <text x="815" y="786" text-anchor="middle" font-family="{SANS}" font-size="12.5" fill="{LINE}">Shows national evidence remains mixed</text>

  <!-- Tray 3: Mississippi Empty Tray -->
  <text x="1235" y="160" text-anchor="middle" font-family="{SANS}" font-size="13" font-weight="700" letter-spacing="1.2" fill="{INK}">MISSISSIPPI</text>
  <text x="1235" y="186" text-anchor="middle" font-family="{SANS}" font-size="16" font-weight="700" fill="{INK}">No equivalent state audit exists</text>
  <text x="1235" y="208" text-anchor="middle" font-family="{SANS}" font-size="13.5" fill="{MUTED}">No statewide independent panel review of ME rulings</text>
  <text x="1235" y="520" text-anchor="middle" font-family="{SANS}" font-size="15" font-weight="700" letter-spacing="1.2" fill="{INK}">NO AUDIT DATA</text>
  <text x="1235" y="544" text-anchor="middle" font-family="{SANS}" font-size="13" fill="{MUTED}">Empty tray reflects absence</text>
  <text x="1235" y="562" text-anchor="middle" font-family="{SANS}" font-size="13" fill="{MUTED}">of comparable state review</text>

  <line x1="56" y1="862" x2="{W - 56}" y2="862" stroke="{RULE}" stroke-width="1.2"/>
  <rect x="56" y="882" width="1488" height="92" rx="3" fill="{SURFACE}" stroke="{RULE}" stroke-width="1.2"/>
  <text x="80" y="914" font-family="{SANS}" font-size="15" font-weight="700" fill="{INK}">How to read these three trays</text>
  <text x="80" y="940" font-family="{SANS}" font-size="14.5" fill="{MUTED}">Each tile on the left represents one of 87 deaths reviewed by three outside pathologists in Maryland (36 unanimous homicide reclassifications in copper, 8 partial</text>
  <text x="80" y="960" font-family="{SANS}" font-size="14.5" fill="{MUTED}">disagreements in teal, 43 unchanged in stone). Maryland is one state, not Mississippi; national findings in JAMA are mixed after statistical adjustment.</text>

  <text x="56" y="1028" font-family="{SANS}" font-size="13.5" fill="{LINE}">Illustrative schematic by BlackStory. Sources: Maryland Office of the Attorney General Final OCME Audit Report (May 15, 2025); Feldman, Lloyd &amp; Solomon, JAMA Network Open (March 28, 2025).</text>
</svg>
"""
    return render_svg("opt2-labeled", svg)


def compose_opt1() -> Path:
    raw = OUT / "opt1-beat-3.png"
    W, H = 1600, 1080
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">
  <rect width="{W}" height="{H}" fill="{PAPER}"/>
  <text x="56" y="52" font-family="{SANS}" font-size="28" font-weight="700" fill="{INK}">Two timelines at once: 2026 milestones and 71 years of precedent</text>
  <text x="56" y="82" font-family="{SANS}" font-size="17" fill="{LINE}">Every official step in Nolan Wells’s case lands directly on top of Mississippi’s local record—set beside cases where outside review upheld the ruling.</text>
  <line x1="56" y1="100" x2="{W - 56}" y2="100" stroke="{RULE}" stroke-width="1.5"/>

  <image x="160" y="120" width="1280" height="720" href="{b64(raw)}"/>

  <!-- Top plane: 2026 Case Clock -->
  <text x="56" y="158" font-family="{SANS}" font-size="13" font-weight="700" letter-spacing="1.2" fill="{COPPER}">TOP PLANE · NOLAN WELLS 2026 CASE CLOCK</text>
  <text x="415" y="218" text-anchor="middle" font-family="{SANS}" font-size="14.5" font-weight="700" fill="{COPPER}">&lt; 1 hr: “No foul play”</text>
  <text x="670" y="242" text-anchor="middle" font-family="{SANS}" font-size="14.5" font-weight="700" fill="{INK}">July 7: “Undetermined”</text>
  <text x="920" y="264" text-anchor="middle" font-family="{SANS}" font-size="14.5" font-weight="700" fill="{BANK}">July 10: Out-of-state exam</text>
  <text x="1165" y="286" text-anchor="middle" font-family="{SANS}" font-size="14.5" font-weight="700" fill="{INK}">Sept. 21: No indictments</text>

  <!-- Lower plane callouts (right margin & lower left) -->
  <text x="1280" y="538" font-family="{SANS}" font-size="13" font-weight="700" letter-spacing="1.1" fill="{INK}">LOWER PLANE · PRECEDENT</text>
  <text x="1280" y="562" font-family="{SANS}" font-size="13" fill="{MUTED}">1 · Rasheem Carter (2022) &amp;</text>
  <text x="1280" y="580" font-family="{SANS}" font-size="13" fill="{MUTED}">    Rev. George Lee (1955)</text>
  <text x="1280" y="604" font-family="{SANS}" font-size="13" fill="{MUTED}">2 · Damien Cameron (2021)</text>
  <text x="1280" y="628" font-family="{SANS}" font-size="13" fill="{MUTED}">3 · Trey Reed (2025) &amp;</text>
  <text x="1280" y="646" font-family="{SANS}" font-size="13" fill="{MUTED}">    1995–2008 ME vacancy</text>
  <text x="1280" y="670" font-family="{SANS}" font-size="13" fill="{MUTED}">4 · Emmett Till (1955–2022) &amp;</text>
  <text x="1280" y="688" font-family="{SANS}" font-size="13" fill="{MUTED}">    Mack Charles Parker (1959)</text>

  <!-- Front Counterweight platform -->
  <text x="580" y="758" text-anchor="middle" font-family="{SANS}" font-size="13" font-weight="700" letter-spacing="1.2" fill="{BANK}">SEPARATE COUNTERWEIGHT TRACK · OUTSIDE REVIEW UPHELD LOCAL RULING</text>
  <text x="470" y="784" text-anchor="middle" font-family="{SANS}" font-size="14" font-weight="700" fill="{INK}">2000 · Raynard Johnson</text>
  <text x="690" y="784" text-anchor="middle" font-family="{SANS}" font-size="14" font-weight="700" fill="{INK}">2015 · Otis Byrd</text>

  <line x1="56" y1="862" x2="{W - 56}" y2="862" stroke="{RULE}" stroke-width="1.2"/>
  <rect x="56" y="882" width="1488" height="92" rx="3" fill="{SURFACE}" stroke="{RULE}" stroke-width="1.2"/>
  <text x="80" y="914" font-family="{SANS}" font-size="15" font-weight="700" fill="{INK}">What the history explains, and what it cannot prove</text>
  <text x="80" y="940" font-family="{SANS}" font-size="14.5" fill="{MUTED}">Vertical copper links show why official statements in 2026 collide with Mississippi’s documented history of premature dismissals and delayed accountability.</text>
  <text x="80" y="960" font-family="{SANS}" font-size="14.5" fill="{MUTED}">History explains why families refuse blind trust; it cannot establish how Nolan Wells died. Raynard Johnson and Otis Byrd sit apart as federal-review counter-cases.</text>

  <text x="56" y="1028" font-family="{SANS}" font-size="13.5" fill="{LINE}">Illustrative two-layer timeline by BlackStory. Sources: DOJ; National Archives; PBS NewsHour; Mississippi Today; Mississippi Free Press; CBS News.</text>
</svg>
"""
    return render_svg("opt1-labeled", svg)


def run_preflight() -> None:
    raw = json.loads(NOTION_CACHE.read_text())
    text = raw["text"]
    m = re.search(r"<content>\n(.*?)\n</content>", text, flags=re.S)
    assert m, "No <content> block"
    md = m.group(1)

    parts = md.split("## Sources")
    assert len(parts) == 2, "Expected exactly one ## Sources section"
    body, sources_md = parts[0], parts[1]

    sources = []
    for line in sources_md.splitlines():
        sm = re.match(r"^(\d+)\.\s+\[(.*?)\]\((.*?)\)\s*$", line.strip())
        if sm:
            sources.append((int(sm.group(1)), sm.group(2), sm.group(3)))

    cited = {int(x) for x in re.findall(r"\\\[(\d+)\\\]", body)}
    source_nums = {num for num, _, _ in sources}
    uncited = sorted(source_nums - cited)
    dangling = sorted(cited - source_nums)
    long_labels = [(num, len(lbl), lbl[:60]) for num, lbl, _ in sources if len(lbl) > 240]
    bad_urls = [(num, url) for num, _, url in sources if not url.startswith("https://")]

    print(f"PREFLIGHT: {len(sources)} sources, {len(cited)} cited")
    print(f"  uncited={uncited}")
    print(f"  dangling={dangling}")
    print(f"  long_labels(>240)={long_labels}")
    print(f"  bad_urls={bad_urls}")


if __name__ == "__main__":
    p4 = compose_opt4()
    p2 = compose_opt2()
    p1 = compose_opt1()
    for p in (p4, p2, p1, OUT / "archival-silence-labeled.png", OUT / "horn-island-relief.png"):
        print(f"PLATE: {p.name} ({p.stat().st_size // 1024} KB)")
    run_preflight()
