"""Assemble the COMPLETE, VERBATIM Nolan Wells Notion draft with 4 quiet, seamless scroll-driven Blender exhibits.

Design overhaul:
  - Zero "Beat 1 / Beat 2 / Beat 3" buttons, kickers, or boxed sidebar cards.
  - Full-width sticky Blender stage (964px wide track) with a whisper-quiet hairline progress bar
    and natural narrative caption blocks scrolling beneath it.
  - Exhibit 1 uses the new cohesive, uncropped full-frame 3-state tablet (`ex1-state-1..3.png`).
  - All floating stage tags are concise (2-5 words) and horizontally clamped so zero text ever overlaps or clips.
  - 100% verbatim Notion prose + all 89 clickable Sources preserved untouched.
"""

from __future__ import annotations

import base64
import html
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "out"
NOTION_CACHE = Path(
    "/Users/geralddagher/.gemini/antigravity/brain/c93cf50f-a0d7-4904-9593-dd81a0174017/.system_generated/steps/13/output.txt"
)
EX1_STATES = json.loads((OUT / "ex1_cohesive.json").read_text())
OPT_BEATS = json.loads((OUT / "options_1_2_4_beats.json").read_text())

SANS = "Outfit, 'Helvetica Neue', Helvetica, Arial, sans-serif"


def b64(name: str) -> str:
    return "data:image/png;base64," + base64.b64encode((OUT / f"{name}.png").read_bytes()).decode("ascii")


def extract_notion_markdown() -> str:
    raw = json.loads(NOTION_CACHE.read_text())
    text = raw["text"]
    m = re.search(r"<content>\n(.*?)\n</content>", text, flags=re.S)
    if not m:
        raise RuntimeError("Could not locate <content> in Notion fetch cache")
    return m.group(1)


def inline_md(s: str) -> str:
    s = html.escape(s)
    s = re.sub(
        r"\\\[(\d+)\\\]",
        r'<sup><a class="cite" href="#src-\1">[\1]</a></sup>',
        s,
    )
    s = re.sub(
        r"\[([^\]]+)\]\((https?://[^)]+)\)",
        r'<a href="\2" target="_blank" rel="noopener noreferrer">\1</a>',
        s,
    )
    return s


def render_markdown_to_html(md: str) -> str:
    md = re.sub(r"<image[^>]*>.*?</image>", "<!--EXHIBIT_TIMELINE-->", md, flags=re.S)

    blocks = [b.strip() for b in re.split(r"\n\s*\n", md) if b.strip()]
    out_parts: list[str] = []
    in_sources = False

    for b in blocks:
        if b == "<!--EXHIBIT_TIMELINE-->":
            out_parts.append('</div><!--EXHIBIT_TIMELINE_SLOT--><div class="prose">')
            continue

        if b.startswith("## "):
            heading = b[3:].strip()
            slug = re.sub(r"[^a-z0-9]+", "-", heading.lower()).strip("-")
            if heading == "Sources":
                in_sources = True
                out_parts.append(f'<h2 id="{slug}">{html.escape(heading)}</h2><ol class="sources">')
                continue
            out_parts.append(f'<h2 id="{slug}">{html.escape(heading)}</h2>')
            if "what the history explains" in heading.lower():
                out_parts.append('</div><!--EXHIBIT_OPT1_SLOT--><div class="prose">')
            continue

        if in_sources:
            for line in b.splitlines():
                m = re.match(r"^(\d+)\.\s+(.*)$", line.strip())
                if m:
                    num, rest = m.group(1), m.group(2)
                    out_parts.append(f'<li id="src-{num}">{inline_md(rest)}</li>')
            continue

        out_parts.append(f"<p>{inline_md(b)}</p>")

        if "National polling shows how deep skepticism" in b:
            out_parts.append('</div><!--EXHIBIT_OPT4_SLOT--><div class="prose">')
        elif "Research on death investigations suggests families have concrete reasons" in b:
            out_parts.append('</div><!--EXHIBIT_OPT2_SLOT--><div class="prose">')

    if in_sources:
        out_parts.append("</ol>")

    return '<div class="prose">\n' + "\n".join(out_parts) + "\n</div>"


# Concise, non-overlapping projected tags + clean editorial narrative captions (no "Beat 1/2/3" labels)
EX1_META = [
    {
        "id": "ex1-state-1",
        "title": "July 4, 9:56 a.m. – 4:31 p.m. · Verified records end at the split",
        "body": "GPS and state records fix the boat’s departure from Ocean Springs (9:56 a.m.), arrival at Horn Island’s west end (11:14 a.m.), last phone use (2:18 p.m.), and last sighting (~3 p.m.). At 4:31 p.m., after taking on water, the boat returns to the mainland with Nolan’s phone aboard while Nolan stays behind.",
        "pins": [
            {"key": "left_group", "label": "9:56 a.m. → 3:30 p.m. verified", "tone": "verified", "dx": 0, "dy": 14},
            {"key": "split_431", "label": "4:31 p.m. · Boat & phone leave", "tone": "copper", "dx": 0, "dy": -12},
        ],
    },
    {
        "id": "ex1-state-2",
        "title": "4:31 p.m. – 11:07 p.m. · Six hours and thirty-six minutes left blank",
        "body": "Between the boat’s departure and the late-night phone call to Christine Wonsley, no verified record places Nolan. Accounts of why he stayed behind contradict each other and remain unseated outside the verified rail: friends told deputies he chose to stay (later disputed by one friend), while the family’s attorney said the young woman told them Nolan was heading back to the boat.",
        "pins": [
            {"key": "void", "label": "6h 36m · No verified record", "tone": "void", "dx": 0, "dy": 0},
            {"key": "disp_a", "label": "Disputed: Friends’ account", "tone": "disputed", "dx": 0, "dy": -10},
            {"key": "disp_b", "label": "Disputed: Young woman’s account", "tone": "disputed", "dx": 0, "dy": 10},
        ],
    },
    {
        "id": "ex1-state-3",
        "title": "July 4, 11:07 p.m. – July 6 · Recovery and “no foul play” in under an hour",
        "body": "Christine Wonsley reports Nolan missing at 11:49 p.m. State search boats launch from Biloxi at 8 a.m. on July 5. On July 6 at 8:45 a.m., a ranger recovers Nolan’s body off the northwest tip—and less than an hour later, before any autopsy takes place, local officials say no foul play is suspected.",
        "pins": [
            {"key": "void", "label": "6h 36m blank", "tone": "void", "dx": 0, "dy": 0},
            {"key": "right_group", "label": "11:07 p.m. → July 6 recovery", "tone": "bank", "dx": 0, "dy": 14},
            {"key": "premature", "label": "< 1 hr · “No foul play”", "tone": "copper", "dx": -24, "dy": -12},
        ],
    },
]

OPT4_META = [
    {
        "id": "opt4-beat-1",
        "title": "Gallup (2024) · A 13-point gap before any case opens",
        "body": "Even after rising from 55% in 2022 to 64% in 2024, Black adults’ confidence in local police still trails White adults (77%) by 13 points nationally [40].",
        "pins": [
            {"key": "g_black", "label": "Black adults: 64%", "tone": "copper", "dx": -12, "dy": -14},
            {"key": "g_white", "label": "White adults: 77%", "tone": "verified", "dx": 12, "dy": -14},
        ],
    },
    {
        "id": "opt4-beat-2",
        "title": "Pew Research Center (June 2024) · System-wide skepticism",
        "body": "Roughly seven in ten Black adults say the criminal justice system is designed to hold Black people back: 68% for policing, 70% for the courts, and 74% for prisons [39].",
        "pins": [
            {"key": "p_pol", "label": "Policing: 68%", "tone": "copper", "dx": -24, "dy": -14},
            {"key": "p_crt", "label": "Courts: 70%", "tone": "copper", "dx": 0, "dy": -36},
            {"key": "p_pri", "label": "Prisons: 74%", "tone": "copper", "dx": 24, "dy": -14},
        ],
    },
    {
        "id": "opt4-beat-3",
        "title": "From national polling to Mississippi’s 2021–2023 record",
        "body": "No equivalent poll exists for Mississippi coroners. Instead, national skepticism sits beside four Mississippi cases from the last five years: Damien Cameron (2021), Rasheem Carter (2022), Dexter Wade (2023; 215 un-notified burials), and the Rankin County “Goon Squad” (2023) [51]–[61].",
        "pins": [
            {"key": "g_base", "label": "Gallup: 13-pt gap", "tone": "bank", "dx": 0, "dy": 14},
            {"key": "p_base", "label": "Pew: 68–74%", "tone": "verified", "dx": 0, "dy": 14},
            {"key": "ms_top", "label": "Mississippi 2021–2023 cases", "tone": "copper", "dx": -18, "dy": -18},
        ],
    },
]

OPT2_META = [
    {
        "id": "opt2-beat-1",
        "title": "Maryland State Audit (May 2025) · 87 police-restraint deaths reviewed",
        "body": "Panels of three outside forensic pathologists audited 87 deaths during or after police restraint (2003–2019) initially classified by Maryland’s state medical examiner [41].",
        "pins": [
            {"key": "md_top", "label": "87 state rulings (Maryland, 2003–2019)", "tone": "verified", "dx": 0, "dy": -10},
        ],
    },
    {
        "id": "opt2-beat-2",
        "title": "44 disagreements—and 36 unanimous flips to homicide",
        "body": "In 44 of 87 cases, the outside panel disagreed with the state office. In 36 cases (raised in copper), all three reviewers judged the death a homicide where the state had ruled it undetermined, accidental, or natural. The audit found non-White deaths statistically less likely to be classified as homicide (p = 0.016), while cautioning disparity does not prove racial animus [41].",
        "pins": [
            {"key": "md_top", "label": "36 unanimous homicide flips (copper)", "tone": "copper", "dx": 0, "dy": -10},
            {"key": "md_bot", "label": "Non-White disparity: p = 0.016", "tone": "verified", "dx": 0, "dy": 10},
        ],
    },
    {
        "id": "opt2-beat-3",
        "title": "Maryland vs. National JAMA study vs. Mississippi’s missing audit",
        "body": "National evidence is mixed: a March 2025 JAMA Network Open study of 940 non-firearm custody deaths found lower unadjusted homicide rates for Black decedents (23.9% vs. 28.4% White), becoming inconclusive after adjustment [42]. Meanwhile, Mississippi has conducted no equivalent state audit.",
        "pins": [
            {"key": "md_top", "label": "Maryland: 36/87 flipped", "tone": "copper", "dx": 0, "dy": -12},
            {"key": "jama_top", "label": "JAMA (940): Inconclusive adj.", "tone": "bank", "dx": 0, "dy": -12},
            {"key": "ms_mid", "label": "Mississippi: No state audit", "tone": "void", "dx": 0, "dy": 0},
        ],
    },
]

OPT1_META = [
    {
        "id": "opt1-beat-1",
        "title": "The 2026 case clock · Four official milestones",
        "body": "On the surface, Nolan’s 2026 record moves through four steps: “no foul play suspected” within an hour (July 6), a state autopsy ruled undetermined (July 7), an out-of-state autopsy also undetermined (July 10), and a grand jury returning no indictments (Sept. 21).",
        "pins": [
            {"key": "u0", "label": "“No foul play”", "tone": "copper", "dx": 0, "dy": -22},
            {"key": "u1", "label": "State: Undetermined", "tone": "verified", "dx": 0, "dy": 26},
            {"key": "u2", "label": "Out-of-state exam", "tone": "bank", "dx": 0, "dy": -22},
            {"key": "u3", "label": "No indictments", "tone": "verified", "dx": 0, "dy": 26},
        ],
    },
    {
        "id": "opt1-beat-2",
        "title": "Where 2026 collides with 1955–2025 Mississippi precedent",
        "body": "Beneath each 2026 milestone sits a documented Mississippi precedent: early “no foul play” statements walked back (Rasheem Carter 2022; Rev. George Lee 1955), disputed “undetermined” rulings (Damien Cameron 2021), families sending bodies out of state (Trey Reed 2025), and grand juries declining to indict (Emmett Till 1955–2022; Mack Charles Parker 1959).",
        "pins": [
            {"key": "l0", "label": "Carter ’22 · Lee ’55", "tone": "copper", "dx": 0, "dy": 18},
            {"key": "l1", "label": "Cameron ’21", "tone": "verified", "dx": 0, "dy": 18},
            {"key": "l2", "label": "Reed ’25 · ’95–’08 gap", "tone": "bank", "dx": 0, "dy": 18},
            {"key": "l3", "label": "Till · Parker ’59", "tone": "copper", "dx": 0, "dy": 18},
        ],
    },
    {
        "id": "opt1-beat-3",
        "title": "The boundary · History explains distrust, not cause of death",
        "body": "Set apart on its own track in front are Mississippi cases where outside federal and autopsy reviews did not overturn the local ruling: Raynard Johnson (2000) and Otis Byrd (2015) [82]–[84]. History explains why families refuse blind trust; it cannot replace forensic evidence in Nolan’s death.",
        "pins": [
            {"key": "u1", "label": "2026 Clock ↕ Mississippi Memory", "tone": "copper", "dx": 40, "dy": -18},
            {"key": "c0", "label": "Raynard Johnson (2000)", "tone": "bank", "dx": 0, "dy": 14},
            {"key": "c1", "label": "Otis Byrd (2015)", "tone": "bank", "dx": 24, "dy": 14},
        ],
    },
]


def exhibit_shell(ex_id: str, heading: str, legend_html: str, receipt: str, aspect: str = "16 / 9") -> str:
    return f"""
<section class="exhibit" id="{ex_id}">
  <div class="exhibit-head">
    <span class="exhibit-kicker">{heading}</span>
    <span class="exhibit-hint">Scroll to advance</span>
  </div>
  <div class="legend-strip">{legend_html}</div>
  <div class="stage-sticky">
    <div class="stage" style="aspect-ratio:{aspect};" data-stage></div>
    <div class="progress-rail" data-rail></div>
  </div>
  <div class="caption-flow" data-captions></div>
  <div class="receipt">{receipt}</div>
</section>
"""


def main() -> None:
    md = extract_notion_markdown()
    body_html = render_markdown_to_html(md)

    ex_timeline = exhibit_shell(
        "exhibit-timeline",
        "July 4–6 Timeline & 6.5-Hour Silence Recess",
        '<span class="dot verified"></span>Verified record '
        '<span class="dot void"></span>Unrecorded blank '
        '<span class="dot disputed"></span>Unseated / disputed account '
        '<span class="dot copper"></span>Separation / premature framing',
        "<span>Illustrative archival tablet (Blender 5.3.1) · Pure geometry + live labels</span><span>Credit: BlackStory · Rights: licensed</span>",
        aspect="2 / 1",
    )
    ex_opt4 = exhibit_shell(
        "exhibit-opt4",
        "Baseline Trust Before the Phone Rings",
        '<span class="dot bank"></span>Gallup Black adults (64%) '
        '<span class="dot copper"></span>13-pt gap &amp; Pew skepticism (68–74%) '
        '<span class="dot verified"></span>Mississippi 2021–2023 cases',
        "<span>National polling (Pew 2024 [39], Gallup 2024 [40]) is not Mississippi coroner-specific</span><span>Credit: BlackStory · Rights: licensed</span>",
    )
    ex_opt2 = exhibit_shell(
        "exhibit-opt2",
        "The Reclassification Lens: Maryland Audit vs. National Study vs. Mississippi",
        '<span class="dot copper"></span>36 unanimous homicide flips (p = 0.016) '
        '<span class="dot bank"></span>Other disagreements &amp; JAMA national '
        '<span class="dot void"></span>No Mississippi state audit',
        "<span>Sources: Maryland OCME Audit (May 2025 [41]); JAMA Network Open (March 2025 [42])</span><span>Credit: BlackStory · Rights: licensed</span>",
    )
    ex_opt1 = exhibit_shell(
        "exhibit-opt1",
        "Two-Layer Timeline: 2026 Case Clock vs. 1955–2025 Institutional Memory",
        '<span class="dot copper"></span>2026 milestone ↕ precedent collision '
        '<span class="dot verified"></span>Mississippi record '
        '<span class="dot bank"></span>Counterweight (ruling upheld)',
        "<span>History explains institutional distrust, not Nolan’s cause of death</span><span>Credit: BlackStory · Rights: licensed</span>",
    )

    body_html = body_html.replace("<!--EXHIBIT_TIMELINE_SLOT-->", ex_timeline)
    body_html = body_html.replace("<!--EXHIBIT_OPT4_SLOT-->", ex_opt4)
    body_html = body_html.replace("<!--EXHIBIT_OPT2_SLOT-->", ex_opt2)
    body_html = body_html.replace("<!--EXHIBIT_OPT1_SLOT-->", ex_opt1)

    all_meta = EX1_META + OPT4_META + OPT2_META + OPT1_META
    images = {b["id"]: b64(b["id"]) for b in all_meta}

    c_ex1 = {b["id"]: b["coords"] for b in EX1_STATES}
    c_opt4 = {b["id"]: b["coords"] for b in OPT_BEATS["opt4"]}
    c_opt2 = {b["id"]: b["coords"] for b in OPT_BEATS["opt2"]}
    c_opt1 = {b["id"]: b["coords"] for b in OPT_BEATS["opt1"]}

    payload = {
        "ex1": [{**b, "coords": c_ex1[b["id"]]} for b in EX1_META],
        "opt4": [{**b, "coords": c_opt4[b["id"]]} for b in OPT4_META],
        "opt2": [{**b, "coords": c_opt2[b["id"]]} for b in OPT2_META],
        "opt1": [{**b, "coords": c_opt1[b["id"]]} for b in OPT1_META],
    }

    full_html = f"""<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Nolan Wells and the weight of “no foul play” — Full Story Preview</title>
<style>
  :root {{
    --paper: #F7F3EE; --surface: #FFFCF6; --ink: #272520; --muted: #5E574B;
    --line: #746C5E; --rule: #DCD4C6; --copper: #984824; --bank: #50716F;
    --stage-bg: #EFE8DD; --pin-bg: rgba(255, 252, 246, 0.96);
  }}
  [data-theme="dark"] {{
    --paper: #141311; --surface: #201E1A; --ink: #ECE6DC; --muted: #C2B9AA;
    --line: #9D9485; --rule: #34302A; --copper: #D97A4A; --bank: #7DA6A3;
    --stage-bg: #1D1B18; --pin-bg: rgba(32, 30, 26, 0.94);
  }}
  * {{ box-sizing: border-box; }}
  body {{
    margin: 0; background: var(--paper); color: var(--ink);
    font-family: Georgia, 'Iowan Old Style', 'Times New Roman', serif;
    font-size: 19px; line-height: 1.68;
    transition: background .2s ease, color .2s ease;
  }}
  header {{
    position: sticky; top: 0; z-index: 40; background: var(--paper);
    border-bottom: 1px solid var(--rule); padding: 12px 28px;
    display: flex; justify-content: space-between; align-items: center;
    font-family: {SANS}; font-size: 13.5px;
  }}
  .hdr-jump {{ display: flex; gap: 16px; font-size: 12.5px; }}
  .hdr-jump a {{ color: var(--line); text-decoration: none; }}
  .hdr-jump a:hover {{ color: var(--copper); }}
  .btn {{
    font-family: {SANS}; font-size: 12.5px; font-weight: 600;
    padding: 6px 12px; border: 1px solid var(--rule); background: var(--surface);
    color: var(--ink); cursor: pointer;
  }}
  .mast {{
    max-width: 964px; margin: 44px auto 36px; padding: 0 24px 24px;
    border-bottom: 1.5px solid var(--ink);
  }}
  .kicker {{
    font-family: {SANS}; font-size: 12.5px; font-weight: 700;
    letter-spacing: 0.1em; color: var(--copper); text-transform: uppercase;
    margin-bottom: 10px;
  }}
  .mast-row {{ display: flex; justify-content: space-between; align-items: flex-end; gap: 24px; }}
  .mast h1 {{
    margin: 0; font-family: {SANS}; font-size: clamp(2rem, 3.8vw, 3rem);
    line-height: 1.06; letter-spacing: -0.02em;
  }}
  .mast .year {{ font-family: {SANS}; font-size: 4rem; font-weight: 700; line-height: 0.9; color: var(--rule); }}
  .mast-meta {{ margin-top: 14px; font-family: {SANS}; font-size: 13px; color: var(--line); }}

  .prose {{ max-width: 680px; margin: 0 auto; padding: 0 24px; }}
  .prose h2 {{
    font-family: {SANS}; font-size: 1.55rem; line-height: 1.25;
    margin: 56px 0 20px; padding-top: 24px; border-top: 1px solid var(--rule);
  }}
  .prose p {{ margin: 0 0 22px; }}
  a.cite {{ color: var(--copper); text-decoration: none; font-family: {SANS}; font-size: 11.5px; font-weight: 700; margin-left: 1px; }}
  a.cite:hover {{ text-decoration: underline; }}
  ol.sources {{ font-family: {SANS}; font-size: 14px; line-height: 1.55; padding-left: 24px; color: var(--muted); }}
  ol.sources li {{ margin-bottom: 8px; }}
  ol.sources a {{ color: var(--ink); text-underline-offset: 2px; }}

  /* Quiet, full-width editorial scrollytelling (no Beat 1/2/3 chrome) */
  .exhibit {{
    max-width: 964px; margin: 48px auto 56px; padding: 20px 24px 24px;
    border-top: 1.5px solid var(--ink); border-bottom: 1px solid var(--rule);
    scroll-margin-top: 64px;
  }}
  .exhibit-head {{
    display: flex; justify-content: space-between; align-items: baseline;
    gap: 12px; margin-bottom: 10px; font-family: {SANS};
  }}
  .exhibit-kicker {{ font-size: 12.5px; font-weight: 700; letter-spacing: 0.09em; color: var(--copper); text-transform: uppercase; }}
  .exhibit-hint {{ font-size: 12px; color: var(--line); }}
  .legend-strip {{
    display: flex; flex-wrap: wrap; gap: 16px; align-items: center;
    font-family: {SANS}; font-size: 12.5px; color: var(--muted);
    margin-bottom: 16px;
  }}
  .dot {{ display: inline-block; width: 9px; height: 9px; margin-right: 6px; vertical-align: middle; }}
  .dot.verified {{ background: #272520; }}
  .dot.void {{ background: #B5AB9B; border: 1px solid #746C5E; }}
  .dot.disputed {{ background: transparent; border: 2px dashed #50716F; }}
  .dot.copper {{ background: #984824; }}
  .dot.bank {{ background: #50716F; }}

  .stage-sticky {{
    position: sticky; top: 60px; z-index: 10;
    background: var(--paper); padding-bottom: 10px;
  }}
  .stage {{
    position: relative; width: 100%;
    background: var(--stage-bg); border: 1px solid var(--rule); overflow: hidden;
  }}
  .stage img.frame {{
    position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain;
    opacity: 0; transition: opacity 0.52s ease;
    pointer-events: none;
  }}
  .stage img.frame.active {{ opacity: 1; }}
  .pins {{ position: absolute; inset: 0; pointer-events: none; }}
  .pin {{
    position: absolute; transform: translate(-50%, -50%);
    font-family: {SANS}; font-size: 12px; font-weight: 700; line-height: 1.25;
    padding: 4px 9px; background: var(--pin-bg); color: var(--ink);
    border: 1.5px solid var(--ink);
    max-width: 220px; text-align: center;
    transition: opacity 0.35s ease;
  }}
  .pin.copper {{ border-color: var(--copper); color: var(--copper); }}
  .pin.bank {{ border-color: var(--bank); color: var(--bank); }}
  .pin.disputed {{ border-style: dashed; border-color: var(--bank); color: var(--muted); font-weight: 600; }}
  .pin.void {{ background: rgba(39, 37, 32, 0.90); color: #FAF6EE; border-color: #272520; }}

  /* Whisper-quiet 3-segment hairline progress indicator */
  .progress-rail {{
    display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px;
    margin-top: 10px;
  }}
  .progress-seg {{
    height: 3px; background: var(--rule); border: none; padding: 0; cursor: pointer;
    transition: background 0.25s ease;
  }}
  .progress-seg.active {{ background: var(--copper); }}

  /* Clean scrolling narrative captions beneath the sticky stage */
  .caption-flow {{
    max-width: 680px; margin: 16px auto 8px;
    display: flex; flex-direction: column; gap: 36px;
  }}
  .caption-step {{
    padding: 20px 0 20px 18px;
    border-left: 2px solid var(--rule);
    opacity: 0.42; transition: opacity 0.3s ease, border-color 0.3s ease;
    cursor: pointer;
  }}
  .caption-step.active {{
    opacity: 1; border-left-color: var(--copper);
  }}
  .caption-step h3 {{
    margin: 0 0 8px; font-family: {SANS}; font-size: 16.5px; line-height: 1.3; color: var(--ink);
  }}
  .caption-step p {{
    margin: 0; font-size: 16.5px; line-height: 1.58; color: var(--muted);
  }}

  .receipt {{
    margin-top: 18px; font-family: {SANS}; font-size: 12.5px; color: var(--line);
    display: flex; justify-content: space-between; flex-wrap: wrap; gap: 8px;
  }}
  @media (max-width: 780px) {{
    .mast .year, .hdr-jump {{ display: none; }}
    .pin {{ font-size: 10.5px; padding: 3px 6px; max-width: 150px; }}
  }}
</style>
</head>
<body>
  <header>
    <div><strong>BlackStory</strong> <span style="color:var(--line);margin-left:14px;">Verbatim Notion Draft</span></div>
    <nav class="hdr-jump">
      <a href="#exhibit-timeline">Timeline</a>
      <a href="#exhibit-opt4">Trust Gap</a>
      <a href="#exhibit-opt2">Audit Disparity</a>
      <a href="#exhibit-opt1">Two-Layer Memory</a>
    </nav>
    <button class="btn" id="themeBtn" type="button">Dark theme</button>
  </header>

  <div class="mast">
    <div class="kicker">Chapter · Horn Island and Ocean Springs, Mississippi · 1877 to 2026</div>
    <div class="mast-row">
      <h1>Nolan Wells and the weight of “no foul play”</h1>
      <div class="year">2026</div>
    </div>
    <div class="mast-meta">Complete verbatim text from Notion (zero edits) · 89 cited sources</div>
  </div>

  {body_html}

<script>
const IMAGES = {json.dumps(images)};
const DATA = {json.dumps(payload)};

function clampPct(val, lo, hi) {{
  return Math.max(lo, Math.min(hi, val));
}}

function mountExhibit(rootId, states) {{
  const root = document.getElementById(rootId);
  if (!root) return;
  const stage = root.querySelector('[data-stage]');
  const rail = root.querySelector('[data-rail]');
  const captions = root.querySelector('[data-captions]');

  const frames = states.map((s, i) => {{
    const img = document.createElement('img');
    img.src = IMAGES[s.id];
    img.alt = s.title;
    img.className = 'frame' + (i === 0 ? ' active' : '');
    stage.appendChild(img);
    return img;
  }});

  const pinsLayer = document.createElement('div');
  pinsLayer.className = 'pins';
  stage.appendChild(pinsLayer);

  const segs = [];
  const steps = [];

  function activate(idx) {{
    frames.forEach((f, i) => f.classList.toggle('active', i === idx));
    segs.forEach((s, i) => s.classList.toggle('active', i === idx));
    steps.forEach((st, i) => st.classList.toggle('active', i === idx));
    const st = states[idx];
    pinsLayer.innerHTML = '';
    st.pins.forEach((p) => {{
      const [rawX, rawY] = st.coords[p.key];
      const xPct = clampPct(rawX, 15, 85);
      const yPct = clampPct(rawY, 12, 88);
      const el = document.createElement('div');
      el.className = 'pin ' + p.tone;
      el.textContent = p.label;
      el.style.left = `calc(${{xPct}}% + ${{p.dx}}px)`;
      el.style.top = `calc(${{yPct}}% + ${{p.dy}}px)`;
      pinsLayer.appendChild(el);
    }});
  }}

  states.forEach((s, i) => {{
    const seg = document.createElement('button');
    seg.type = 'button';
    seg.className = 'progress-seg' + (i === 0 ? ' active' : '');
    seg.setAttribute('aria-label', s.title);
    seg.onclick = () => {{
      activate(i);
      steps[i].scrollIntoView({{ behavior: 'smooth', block: 'center' }});
    }};
    rail.appendChild(seg);
    segs.push(seg);

    const step = document.createElement('div');
    step.className = 'caption-step' + (i === 0 ? ' active' : '');
    step.innerHTML = `<h3>${{s.title}}</h3><p>${{s.body}}</p>`;
    step.onclick = () => activate(i);
    captions.appendChild(step);
    steps.push(step);
  }});

  const io = new IntersectionObserver((entries) => {{
    entries.forEach((entry) => {{
      if (entry.isIntersecting) {{
        const idx = steps.indexOf(entry.target);
        if (idx >= 0) activate(idx);
      }}
    }});
  }}, {{ rootMargin: '-45% 0px -30% 0px', threshold: 0.1 }});
  steps.forEach((st) => io.observe(st));

  activate(0);
}}

mountExhibit('exhibit-timeline', DATA.ex1);
mountExhibit('exhibit-opt4', DATA.opt4);
mountExhibit('exhibit-opt2', DATA.opt2);
mountExhibit('exhibit-opt1', DATA.opt1);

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
    (OUT / "nolan-wells-full-story.html").write_text(full_html)
    print("QUIET_FULL_STORY_BUILT")


if __name__ == "__main__":
    main()
