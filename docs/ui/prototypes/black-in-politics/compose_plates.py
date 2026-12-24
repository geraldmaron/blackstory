"""Compose 4 crisp 1600x1080 labeled editorial PNG plates for Notion & blackstory.app.

Matches BlackStory's Nolan Wells plate architecture (`compose_publish_plates.py`):
  - Archive Paper ground (#F7F3EE), Outfit display/body typography, Copper Pin (#984824),
    Bank Teal (#50716F), Ink (#272520), Rule (#DCD4C6)
  - Zero em dashes in user-facing copy
  - Every figure, denominator, and method limit printed visibly beside the data
"""

from __future__ import annotations

import base64
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "out"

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


def compose_ex1() -> Path:
    raw = OUT / "ex1-beat-3.png"
    W, H = 1600, 1080
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">
  <rect width="{W}" height="{H}" fill="{PAPER}"/>
  <text x="56" y="52" font-family="{SANS}" font-size="28" font-weight="700" fill="{INK}">157 years in Congress, and why statewide seats stayed shut</text>
  <text x="56" y="82" font-family="{SANS}" font-size="17" fill="{LINE}">From Reconstruction through the 120th Congress, a 28-year silence sits beside record 2027 peaks that still trail population share.</text>
  <line x1="56" y1="100" x2="{W - 56}" y2="100" stroke="{RULE}" stroke-width="1.5"/>

  <image x="160" y="122" width="1280" height="720" href="{b64(raw)}"/>

  <!-- Top timeline callouts -->
  <text x="342" y="176" text-anchor="middle" font-family="{SANS}" font-size="13" font-weight="700" letter-spacing="1.1" fill="{BANK}">RECONSTRUCTION (1870–1901)</text>
  <text x="342" y="198" text-anchor="middle" font-family="{SANS}" font-size="14.5" font-weight="700" fill="{INK}">Peak of 8 in 1875; 0 in 1887–89</text>

  <text x="598" y="218" text-anchor="middle" font-family="{SANS}" font-size="13" font-weight="700" letter-spacing="1.1" fill="{COPPER}">28-YEAR SILENCE (1901–1929)</text>
  <text x="598" y="240" text-anchor="middle" font-family="{SANS}" font-size="14" font-weight="700" fill="{INK}">14 consecutive Congresses with zero</text>
  <text x="598" y="258" text-anchor="middle" font-family="{SANS}" font-size="13" fill="{MUTED}">George H. White exits 1901 · De Priest 1929</text>

  <text x="935" y="176" text-anchor="middle" font-family="{SANS}" font-size="13" font-weight="700" letter-spacing="1.1" fill="{BANK}">VRA (1965) · CBC (1971)</text>
  <text x="935" y="198" text-anchor="middle" font-family="{SANS}" font-size="14.5" font-weight="700" fill="{INK}">6 in 1965 · 14 in 1971</text>

  <text x="1310" y="162" text-anchor="middle" font-family="{SANS}" font-size="13" font-weight="700" letter-spacing="1.1" fill="{COPPER}">120TH CONGRESS (JAN. 2027)</text>
  <text x="1310" y="186" text-anchor="middle" font-family="{SANS}" font-size="16" font-weight="700" fill="{INK}">69 Black members</text>
  <text x="1310" y="206" text-anchor="middle" font-family="{SANS}" font-size="13.5" fill="{MUTED}">60 voting House · 2 delegates · 7 Senate (copper)</text>

  <!-- Bottom front tray callouts -->
  <text x="485" y="758" text-anchor="middle" font-family="{SANS}" font-size="13" font-weight="700" letter-spacing="1.1" fill="{COPPER}">U.S. SENATE (100 SEATS) · RECORD 7 IN 2027</text>
  <text x="485" y="782" text-anchor="middle" font-family="{SANS}" font-size="15" font-weight="700" fill="{INK}">7% of Senate vs. 14.5% U.S. population bar (ink)</text>
  <text x="485" y="802" text-anchor="middle" font-family="{SANS}" font-size="13" fill="{MUTED}">16 Black senators out of more than 2,000 since 1789</text>

  <text x="1038" y="772" text-anchor="middle" font-family="{SANS}" font-size="13" font-weight="700" letter-spacing="1.1" fill="{COPPER}">U.S. GOVERNORS (50 STATES) · 5 CONCURRENT IN 2027</text>
  <text x="1038" y="796" text-anchor="middle" font-family="{SANS}" font-size="15" font-weight="700" fill="{INK}">1 re-elected (Moore, teal) + 4 newly elected (copper)</text>
  <text x="1038" y="816" text-anchor="middle" font-family="{SANS}" font-size="13" fill="{MUTED}">Bottoms (GA) · Donalds (FL) · Ford (NV) · Crowley (WI)</text>

  <line x1="56" y1="862" x2="{W - 56}" y2="862" stroke="{RULE}" stroke-width="1.2"/>
  <rect x="56" y="882" width="1488" height="92" rx="3" fill="{SURFACE}" stroke="{RULE}" stroke-width="1.2"/>
  <text x="80" y="914" font-family="{SANS}" font-size="15" font-weight="700" fill="{INK}">Counting note</text>
  <text x="80" y="940" font-family="{SANS}" font-size="14.5" fill="{MUTED}">Bars for the 41st through 119th Congresses reflect the U.S. House Historian dataset, which counts every Black member who served at any point in a Congress (including</text>
  <text x="80" y="960" font-family="{SANS}" font-size="14.5" fill="{MUTED}">special-election replacements). The 120th Congress bar reflects the Joint Center's Dec. 12, 2026 opening-seat count of 69. Population share: 2025 Census ACS (alone or in combination).</text>

  <text x="56" y="1028" font-family="{SANS}" font-size="13.5" fill="{LINE}">Archival schematic by BlackStory. Sources: U.S. House Office of the Historian; U.S. Senate Historical Office; Joint Center for Political and Economic Studies (Dec. 12, 2026).</text>
</svg>
"""
    return render_svg("ex1-congress-arc-labeled", svg)


def compose_ex2() -> Path:
    raw = OUT / "ex2-beat-3.png"
    W, H = 1600, 1080
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">
  <rect width="{W}" height="{H}" fill="{PAPER}"/>
  <text x="56" y="52" font-family="{SANS}" font-size="28" font-weight="700" fill="{INK}">Who holds the pen behind Congress</text>
  <text x="56" y="82" font-family="{SANS}" font-size="17" fill="{LINE}">Electing 69 Black lawmakers changes who sits on the dais; senior House and Senate staff trays show how few Black advisers run the rooms behind them.</text>
  <line x1="56" y1="100" x2="{W - 56}" y2="100" stroke="{RULE}" stroke-width="1.5"/>

  <image x="160" y="114" width="1280" height="720" href="{b64(raw)}"/>

  <!-- Tray 1: House -->
  <text x="385" y="164" text-anchor="middle" font-family="{SANS}" font-size="13" font-weight="700" letter-spacing="1.2" fill="{COPPER}">U.S. HOUSE TOP STAFF (MARCH 2025)</text>
  <text x="385" y="190" text-anchor="middle" font-family="{SANS}" font-size="16" font-weight="700" fill="{INK}">6.2% Black (77 of 1,244 roles)</text>
  <text x="385" y="212" text-anchor="middle" font-family="{SANS}" font-size="13.5" fill="{MUTED}">Personal-office share fell 6.7% (2018) to 6.0% (2025)</text>
  <text x="385" y="746" text-anchor="middle" font-family="{SANS}" font-size="14" font-weight="700" fill="{INK}">Only 5.3% of non-Black members</text>
  <text x="385" y="766" text-anchor="middle" font-family="{SANS}" font-size="13" fill="{MUTED}">employ a Black top staffer (4% White Dem · 0.5% White GOP)</text>

  <!-- Tray 2: Senate Staff Directors -->
  <text x="800" y="164" text-anchor="middle" font-family="{SANS}" font-size="13" font-weight="700" letter-spacing="1.2" fill="{COPPER}">SENATE COMMITTEE STAFF DIRECTORS (2026)</text>
  <text x="800" y="190" text-anchor="middle" font-family="{SANS}" font-size="16" font-weight="700" fill="{INK}">2.7% Black across 36 committees</text>
  <text x="800" y="212" text-anchor="middle" font-family="{SANS}" font-size="13.5" fill="{MUTED}">1 of 19 Democratic (left) · 0 of 17 Republican (right)</text>
  <text x="800" y="758" text-anchor="middle" font-family="{SANS}" font-size="14" font-weight="700" fill="{COPPER}">One Black staff director across 36 partisan committees</text>
  <text x="800" y="778" text-anchor="middle" font-family="{SANS}" font-size="13" fill="{MUTED}">White staffers hold 81.1% of Senate staff director roles</text>

  <!-- Tray 3: Senate Other Top Staff -->
  <text x="1218" y="164" text-anchor="middle" font-family="{SANS}" font-size="13" font-weight="700" letter-spacing="1.2" fill="{COPPER}">SENATE COMMITTEE OTHER TOP STAFF (2026)</text>
  <text x="1218" y="190" text-anchor="middle" font-family="{SANS}" font-size="16" font-weight="700" fill="{INK}">2.3% Black across 88 top roles</text>
  <text x="1218" y="212" text-anchor="middle" font-family="{SANS}" font-size="13.5" fill="{MUTED}">1 of 48 Democratic (left) · 1 of 40 Republican (right)</text>
  <text x="1218" y="770" text-anchor="middle" font-family="{SANS}" font-size="14" font-weight="700" fill="{COPPER}">Two copper tiles out of 88 top committee advisers</text>
  <text x="1218" y="790" text-anchor="middle" font-family="{SANS}" font-size="13" fill="{MUTED}">Deputy directors, general counsels, policy directors</text>

  <line x1="56" y1="862" x2="{W - 56}" y2="862" stroke="{RULE}" stroke-width="1.2"/>
  <rect x="56" y="882" width="1488" height="92" rx="3" fill="{SURFACE}" stroke="{RULE}" stroke-width="1.2"/>
  <text x="80" y="914" font-family="{SANS}" font-size="15" font-weight="700" fill="{INK}">How to read these three trays</text>
  <text x="80" y="940" font-family="{SANS}" font-size="14.5" fill="{MUTED}">The left tray shows U.S. House top staff on a 100-tile percentage grid (6 copper tiles representing 6.2% Black). The center and right trays represent every individual</text>
  <text x="80" y="960" font-family="{SANS}" font-size="14.5" fill="{MUTED}">U.S. Senate committee post tracked as of March 31, 2026 (Democratic committees in soft teal on the left of each divider, Republican committees in stone on the right).</text>

  <text x="56" y="1028" font-family="{SANS}" font-size="13.5" fill="{LINE}">Archival schematic by BlackStory. Sources: Joint Center for Political and Economic Studies (March 2025, June 2025 via JBHE, and June 18, 2026 Senate report).</text>
</svg>
"""
    return render_svg("ex2-staff-rooms-labeled", svg)


def compose_ex3() -> Path:
    raw = OUT / "ex3-beat-3.png"
    W, H = 1600, 1080
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">
  <rect width="{W}" height="{H}" fill="{PAPER}"/>
  <text x="56" y="52" font-family="{SANS}" font-size="28" font-weight="700" fill="{INK}">How Black voters moved between the two parties (1936 to 2026)</text>
  <text x="56" y="82" font-family="{SANS}" font-size="17" fill="{LINE}">A contested mid-century vote snapped Democratic in 1964, drifted slightly in 2024, rebounded in 2026, and left a split inside the GOP.</text>
  <line x1="56" y1="100" x2="{W - 56}" y2="100" stroke="{RULE}" stroke-width="1.5"/>

  <image x="160" y="114" width="1280" height="720" href="{b64(raw)}"/>

  <!-- Group headers -->
  <text x="410" y="160" text-anchor="middle" font-family="{SANS}" font-size="13" font-weight="700" letter-spacing="1.2" fill="{BANK}">CONTESTED REALIGNMENT (1936–1960)</text>
  <text x="410" y="184" text-anchor="middle" font-family="{SANS}" font-size="14.5" font-weight="700" fill="{INK}">FDR 71% · Truman 77% · Ike 39% · Nixon 32%</text>
  <text x="410" y="204" text-anchor="middle" font-family="{SANS}" font-size="13" fill="{MUTED}">Teal = Democratic share · Copper = Republican share</text>

  <text x="845" y="160" text-anchor="middle" font-family="{SANS}" font-size="13" font-weight="700" letter-spacing="1.2" fill="{INK}">1964 BREAK TO 2026 REBOUND</text>
  <text x="845" y="184" text-anchor="middle" font-family="{SANS}" font-size="14.5" font-weight="700" fill="{INK}">1964 LBJ 94% · 2024 83% D / 15% R · 2026 85%–93% D</text>
  <text x="845" y="204" text-anchor="middle" font-family="{SANS}" font-size="13" fill="{MUTED}">Trump rose 6% (2016) to 15% (2024); 2026 snapped back</text>

  <text x="1252" y="160" text-anchor="middle" font-family="{SANS}" font-size="13" font-weight="700" letter-spacing="1.2" fill="{COPPER}">NOV. 3, 2026 GOP PARADOX</text>
  <text x="1252" y="184" text-anchor="middle" font-family="{SANS}" font-size="14.5" font-weight="700" fill="{INK}">FL Governor +1 · House 4 to 0</text>
  <text x="1252" y="204" text-anchor="middle" font-family="{SANS}" font-size="13" fill="{MUTED}">Donalds elected (copper) · Scott sole Black GOP in Congress</text>

  <!-- Bottom year labels aligned beneath bars -->
  <text x="315" y="720" text-anchor="middle" font-family="{SANS}" font-size="13" font-weight="700" fill="{INK}">1936</text>
  <text x="315" y="738" text-anchor="middle" font-family="{SANS}" font-size="12" fill="{BANK}">71% D</text>

  <text x="418" y="727" text-anchor="middle" font-family="{SANS}" font-size="13" font-weight="700" fill="{INK}">1948</text>
  <text x="418" y="745" text-anchor="middle" font-family="{SANS}" font-size="12" fill="{BANK}">77% D</text>

  <text x="522" y="734" text-anchor="middle" font-family="{SANS}" font-size="13" font-weight="700" fill="{INK}">1956</text>
  <text x="522" y="752" text-anchor="middle" font-family="{SANS}" font-size="12" fill="{COPPER}">39% R</text>

  <text x="625" y="741" text-anchor="middle" font-family="{SANS}" font-size="13" font-weight="700" fill="{INK}">1960</text>
  <text x="625" y="759" text-anchor="middle" font-family="{SANS}" font-size="12" fill="{COPPER}">32% R</text>

  <text x="728" y="748" text-anchor="middle" font-family="{SANS}" font-size="13" font-weight="700" fill="{INK}">1964</text>
  <text x="728" y="766" text-anchor="middle" font-family="{SANS}" font-size="12" fill="{BANK}">94% D</text>

  <text x="832" y="756" text-anchor="middle" font-family="{SANS}" font-size="13" font-weight="700" fill="{INK}">2024</text>
  <text x="832" y="774" text-anchor="middle" font-family="{SANS}" font-size="12" fill="{MUTED}">83% D · 15% R</text>

  <text x="944" y="764" text-anchor="middle" font-family="{SANS}" font-size="13" font-weight="700" fill="{INK}">2026 House</text>
  <text x="944" y="782" text-anchor="middle" font-family="{SANS}" font-size="12" fill="{BANK}">85–86% M · 92–93% W</text>

  <text x="1220" y="774" text-anchor="middle" font-family="{SANS}" font-size="13" font-weight="700" fill="{INK}">4 empty House slots</text>
  <text x="1220" y="792" text-anchor="middle" font-family="{SANS}" font-size="12" fill="{MUTED}">1 Sen. (ink) · 1 FL Gov. (copper)</text>

  <line x1="56" y1="862" x2="{W - 56}" y2="862" stroke="{RULE}" stroke-width="1.2"/>
  <rect x="56" y="882" width="1488" height="92" rx="3" fill="{SURFACE}" stroke="{RULE}" stroke-width="1.2"/>
  <text x="80" y="914" font-family="{SANS}" font-size="15" font-weight="700" fill="{INK}">Measurement note</text>
  <text x="80" y="940" font-family="{SANS}" font-size="14.5" fill="{MUTED}">1936–1964 track presidential vote share (Joint Center via FactCheck.org; pre-1965 shares reflect voters outside the disenfranchised South); 2024 is Pew validated presidential voters</text>
  <text x="80" y="960" font-family="{SANS}" font-size="14.5" fill="{MUTED}">(Harris 83%, Trump 15%, 21% of Black men); 2026 is preliminary midterm House AP Voter Poll share (92%–93% Black women, 85%–86% Black men), not turnout rate.</text>

  <text x="56" y="1028" font-family="{SANS}" font-size="13.5" fill="{LINE}">Archival schematic by BlackStory. Sources: Joint Center; FactCheck.org; Pew Research Center (June 2025); AEI and The CrossCheck analyses of 2026 AP Voter Poll.</text>
</svg>
"""
    return render_svg("ex3-party-shift-labeled", svg)


def compose_ex4() -> Path:
    raw = OUT / "ex4-beat-3.png"
    W, H = 1600, 1080
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">
  <rect width="{W}" height="{H}" fill="{PAPER}"/>
  <text x="56" y="52" font-family="{SANS}" font-size="28" font-weight="700" fill="{INK}">What political power moved, and what stayed stubbornly wide</text>
  <text x="56" y="82" font-family="{SANS}" font-size="17" fill="{LINE}">Federal voting law transformed registration in two years, yet 2026 housing and Federal Reserve wealth gaps remain wider than decades ago.</text>
  <line x1="56" y1="100" x2="{W - 56}" y2="100" stroke="{RULE}" stroke-width="1.5"/>

  <image x="160" y="114" width="1280" height="720" href="{b64(raw)}"/>

  <!-- Plinth 1: Voting -->
  <text x="382" y="162" text-anchor="middle" font-family="{SANS}" font-size="13" font-weight="700" letter-spacing="1.2" fill="{BANK}">MISSISSIPPI BLACK REGISTRATION</text>
  <text x="382" y="188" text-anchor="middle" font-family="{SANS}" font-size="16" font-weight="700" fill="{INK}">6.7% (1964) to 59.8% (1967)</text>
  <text x="382" y="210" text-anchor="middle" font-family="{SANS}" font-size="13.5" fill="{COPPER}">2013 Shelby ruling ended preclearance</text>
  <text x="382" y="726" text-anchor="middle" font-family="{SANS}" font-size="13" fill="{MUTED}">1964 (ink) · 1967 post-VRA (teal) · 2013 rollback (copper)</text>

  <!-- Plinth 2: Homeownership -->
  <text x="782" y="162" text-anchor="middle" font-family="{SANS}" font-size="13" font-weight="700" letter-spacing="1.2" fill="{COPPER}">BLACK-WHITE HOMEOWNERSHIP GAP</text>
  <text x="782" y="188" text-anchor="middle" font-family="{SANS}" font-size="16" font-weight="700" fill="{INK}">27.0 pts (1960) to 30.7 pts (Q3 2026)</text>
  <text x="782" y="210" text-anchor="middle" font-family="{SANS}" font-size="13.5" fill="{MUTED}">1960: 38% vs. 65% · Q3 2026: 44.4% vs. 75.1%</text>
  <text x="782" y="758" text-anchor="middle" font-family="{SANS}" font-size="13.5" font-weight="700" fill="{COPPER}">Wider gap today than before 1968 Fair Housing Act</text>

  <!-- Plinth 3: Wealth -->
  <text x="1205" y="162" text-anchor="middle" font-family="{SANS}" font-size="13" font-weight="700" letter-spacing="1.2" fill="{COPPER}">FED 2025 SCF MEDIAN WEALTH (OCT. 2026)</text>
  <text x="1205" y="188" text-anchor="middle" font-family="{SANS}" font-size="16" font-weight="700" fill="{INK}">$36,800 Black vs. $332,100 White (9-to-1)</text>
  <text x="1205" y="210" text-anchor="middle" font-family="{SANS}" font-size="13.5" fill="{MUTED}">Black fell 25% from $49.1k · Hispanic $79.6k (+18%)</text>
  <text x="1205" y="788" text-anchor="middle" font-family="{SANS}" font-size="13" fill="{MUTED}">Black -$12.3k loss slab (copper) · Hispanic (teal) · White (stone)</text>

  <line x1="56" y1="862" x2="{W - 56}" y2="862" stroke="{RULE}" stroke-width="1.2"/>
  <rect x="56" y="882" width="1488" height="92" rx="3" fill="{SURFACE}" stroke="{RULE}" stroke-width="1.2"/>
  <text x="80" y="914" font-family="{SANS}" font-size="15" font-weight="700" fill="{INK}">Causation and scope note</text>
  <text x="80" y="940" font-family="{SANS}" font-size="14.5" fill="{MUTED}">The Federal Reserve 2025 Survey of Consumer Finances measures 2022 to 2025 in 2025 dollars across inflation, rates, and two administrations (Black mean net worth rose 5% to</text>
  <text x="80" y="960" font-family="{SANS}" font-size="14.5" fill="{MUTED}">$242,400 while median fell 25%). Census Q3 2026 Black Alone homeownership carries a 0.9-point margin of error. Policy choices shape outcomes without acting as their sole cause.</text>

  <text x="56" y="1028" font-family="{SANS}" font-size="13.5" fill="{LINE}">Archival schematic by BlackStory. Sources: U.S. Commission on Civil Rights; Brennan Center; Urban Institute; U.S. Census Bureau (Oct. 28, 2026); Federal Reserve SCF (Oct. 2026).</text>
</svg>
"""
    return render_svg("ex4-household-ledger-labeled", svg)


def compose_ex5() -> Path:
    raw = OUT / "ex5-beat-3.png"
    W, H = 1600, 1080
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">
  <rect width="{W}" height="{H}" fill="{PAPER}"/>
  <text x="56" y="52" font-family="{SANS}" font-size="28" font-weight="700" fill="{INK}">Why Congress still looks mostly white (1981 to 2027)</text>
  <text x="56" y="82" font-family="{SANS}" font-size="17" fill="{LINE}">Congress grew 23 percentage points less white over 46 years, yet the U.S. population diversified 24 points over the same span, keeping the gap nearly unchanged.</text>
  <line x1="56" y1="100" x2="{W - 56}" y2="100" stroke="{RULE}" stroke-width="1.5"/>

  <image x="160" y="114" width="1280" height="720" href="{b64(raw)}"/>

  <!-- Legend bar -->
  <rect x="330" y="132" width="14" height="14" fill="{COPPER}"/>
  <text x="352" y="144" font-family="{SANS}" font-size="13.5" font-weight="700" fill="{INK}">Black voting members</text>
  <rect x="540" y="132" width="14" height="14" fill="{BANK}"/>
  <text x="562" y="144" font-family="{SANS}" font-size="13.5" font-weight="700" fill="{INK}">Hispanic, AAPI &amp; Native voting members</text>
  <rect x="862" y="132" width="14" height="14" fill="#DCD4C6" stroke="{LINE}" stroke-width="1"/>
  <text x="884" y="144" font-family="{SANS}" font-size="13.5" font-weight="700" fill="{INK}">Non-Hispanic White seats</text>
  <rect x="1095" y="132" width="14" height="14" fill="{INK}"/>
  <text x="1117" y="144" font-family="{SANS}" font-size="13.5" font-weight="700" fill="{INK}">U.S. Population: people of color</text>

  <!-- 4 Era Top Headers (100-seat Congress floors) -->
  <text x="366" y="182" text-anchor="middle" font-family="{SANS}" font-size="13" font-weight="700" letter-spacing="1.1" fill="{LINE}">1981 · 97TH CONGRESS</text>
  <text x="366" y="204" text-anchor="middle" font-family="{SANS}" font-size="15.5" font-weight="700" fill="{INK}">94% White · 6% POC</text>
  <text x="366" y="222" text-anchor="middle" font-family="{SANS}" font-size="12.5" fill="{MUTED}">~3% Black (18 seats) · ~3% other POC</text>

  <text x="652" y="182" text-anchor="middle" font-family="{SANS}" font-size="13" font-weight="700" letter-spacing="1.1" fill="{LINE}">2001 · 107TH CONGRESS</text>
  <text x="652" y="204" text-anchor="middle" font-family="{SANS}" font-size="15.5" font-weight="700" fill="{INK}">88% White · 12% POC</text>
  <text x="652" y="222" text-anchor="middle" font-family="{SANS}" font-size="12.5" fill="{MUTED}">~7% Black (37 seats) · ~5% other POC</text>

  <text x="938" y="182" text-anchor="middle" font-family="{SANS}" font-size="13" font-weight="700" letter-spacing="1.1" fill="{LINE}">2017 · 115TH CONGRESS</text>
  <text x="938" y="204" text-anchor="middle" font-family="{SANS}" font-size="15.5" font-weight="700" fill="{INK}">81% White · 19% POC</text>
  <text x="938" y="222" text-anchor="middle" font-family="{SANS}" font-size="12.5" fill="{MUTED}">~10% Black (51 seats) · ~9% other POC</text>

  <text x="1224" y="182" text-anchor="middle" font-family="{SANS}" font-size="13" font-weight="700" letter-spacing="1.1" fill="{COPPER}">2027 · 120TH CONGRESS</text>
  <text x="1224" y="204" text-anchor="middle" font-family="{SANS}" font-size="15.5" font-weight="700" fill="{INK}">71% White · 29% POC</text>
  <text x="1224" y="222" text-anchor="middle" font-family="{SANS}" font-size="12.5" fill="{MUTED}">12.3% Black (66) · 16.3% other POC (87)*</text>

  <!-- 4 Era Bottom Labels (U.S. Population bars & gap) -->
  <text x="348" y="728" text-anchor="middle" font-family="{SANS}" font-size="13.5" font-weight="700" fill="{INK}">U.S. Pop: 80% W / 20% POC</text>
  <text x="348" y="748" text-anchor="middle" font-family="{SANS}" font-size="13" font-weight="700" fill="{COPPER}">Congress +14 pts whiter</text>

  <text x="634" y="742" text-anchor="middle" font-family="{SANS}" font-size="13.5" font-weight="700" fill="{INK}">U.S. Pop: 69% W / 31% POC</text>
  <text x="634" y="762" text-anchor="middle" font-family="{SANS}" font-size="13" font-weight="700" fill="{COPPER}">Congress +19 pts whiter</text>

  <text x="922" y="756" text-anchor="middle" font-family="{SANS}" font-size="13.5" font-weight="700" fill="{INK}">U.S. Pop: 62% W / 38% POC</text>
  <text x="922" y="776" text-anchor="middle" font-family="{SANS}" font-size="13" font-weight="700" fill="{COPPER}">Congress +19 pts whiter</text>

  <text x="1212" y="770" text-anchor="middle" font-family="{SANS}" font-size="13.5" font-weight="700" fill="{INK}">U.S. Pop: ~56% W / ~44% POC</text>
  <text x="1212" y="790" text-anchor="middle" font-family="{SANS}" font-size="13" font-weight="700" fill="{COPPER}">~+15 pts whiter (Senate: 82% W)</text>

  <line x1="56" y1="862" x2="{W - 56}" y2="862" stroke="{RULE}" stroke-width="1.2"/>
  <rect x="56" y="882" width="1488" height="92" rx="3" fill="{SURFACE}" stroke="{RULE}" stroke-width="1.2"/>
  <text x="80" y="914" font-family="{SANS}" font-size="15" font-weight="700" fill="{INK}">How to read the chamber floors against the country</text>
  <text x="80" y="940" font-family="{SANS}" font-size="14.5" fill="{MUTED}">Each 100-tile floor scales the 535 voting seats of Congress to 100 seats (copper = Black voting members, teal = Hispanic, AAPI, and Native voting members, limestone = non-Hispanic</text>
  <text x="80" y="960" font-family="{SANS}" font-size="14" fill="{MUTED}">White). Front bars show U.S. population; copper strips mark the gap. *2027 uses DemList Dec. 4 (all 100 Senate seats incl. Peltola; LA's 2 Dec. 12 runoffs went to white GOP; JC: 67 Black).</text>

  <text x="56" y="1028" font-family="{SANS}" font-size="13.5" fill="{LINE}">Archival schematic by BlackStory. Sources: Pew Research Center (2017, March 2025); U.S. House Historian; U.S. Census Bureau; Joint Center (Dec. 12, 2026) and DemList (Dec. 4, 2026).</text>
</svg>
"""
    return render_svg("ex5-chamber-mirror-labeled", svg)


if __name__ == "__main__":
    for fn in (compose_ex1, compose_ex2, compose_ex3, compose_ex4, compose_ex5):
        p = fn()
        print(f"PLATE: {p.name} ({p.stat().st_size // 1024} KB)")
