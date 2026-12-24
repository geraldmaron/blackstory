"""Assemble the full interactive scroll-driven HTML story for "Black in Politics".

Embeds all 5 progressive 3-beat architectural exhibits inline inside the complete chapter:
as the reader scrolls through each exhibit's narrative beats, the sticky visual stage
cross-fades smoothly from beat 1 -> beat 2 -> beat 3 with a quiet hairline progress bar.
"""

from __future__ import annotations

import base64
import html
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "out"
DRAFT = ROOT.parents[3] / ".tmp/black-in-politics/draft.md"
AUTHOR_HEADSHOT = Path("/Users/geralddagher/Developer/Projects/geralddagher-site/public/Dagher_Headshot_Avatar.png")


def b64(filename: str) -> str:
    return "data:image/png;base64," + base64.b64encode((OUT / filename).read_bytes()).decode("ascii")


def b64_path(path: Path) -> str:
    return "data:image/png;base64," + base64.b64encode(path.read_bytes()).decode("ascii")


EXHIBITS = {
    "EX1": {
        "title": "157 years in Congress, and why statewide seats stayed shut",
        "subtitle": "Scroll to trace 1870 to 2027 across 80 Congresses, the 28-year silence, and the statewide Senate and governor bottleneck.",
        "source": "Sources: U.S. House Office of the Historian (41st–119th Congresses); U.S. Senate Historical Office; Joint Center (Dec. 12, 2026).",
        "beats": [
            {
                "img": "ex1-beat-1.png",
                "kicker": "1870 to 1929",
                "heading": "Reconstruction opened the doors, then a 28-year void shut them",
                "copy": "Black service began in 1870 with Hiram Revels, Joseph Rainey, and Jefferson Franklin Long, peaking at eight members in 1875. After George Henry White left in 1901, 14 consecutive Congresses passed with zero Black members.",
            },
            {
                "img": "ex1-beat-2.png",
                "kicker": "1929 to 2027",
                "heading": "From Oscar De Priest to 69 members in the 120th Congress",
                "copy": "Oscar De Priest broke the silence from Chicago in 1929. Only six Black members sat in Congress when the Voting Rights Act passed in 1965, rising to 14 across the 92nd Congress in 1971 (when the CBC formed) and 69 entering January 2027 (67 voting members plus 2 non-voting delegates).",
            },
            {
                "img": "ex1-beat-3.png",
                "kicker": "Statewide math · Jan. 2027",
                "heading": "Record statewide wins still trail population share",
                "copy": "Seven Black U.S. senators (7%) sit at less than half of the 14.5% Black population share (alone or in combination, 2025 ACS), and only 16 have ever served out of more than 2,000. In statehouses, four newly elected governors pushed the all-time elected total from three to seven in one night, and with Maryland's Wes Moore re-elected, five will serve concurrently in January 2027.",
            },
        ],
    },
    "EX5": {
        "title": "Congress beside the country it governs (1981 to 2027)",
        "subtitle": "Scroll across four eras comparing the 535 voting seats of Congress (Black, Hispanic/AAPI/Native, and non-Hispanic White) directly against U.S. population shares.",
        "source": "Sources: Pew Research Center (Jan. 2017, March 2025); U.S. House Office of the Historian; U.S. Census Bureau; Joint Center (Dec. 12, 2026) and DemList preliminary count (Dec. 4, 2026).",
        "beats": [
            {
                "img": "ex5-beat-1.png",
                "kicker": "1981 to 2001",
                "heading": "Nine in ten seats were White while the country moved from 20% to 31% people of color",
                "copy": "In 1981, non-Hispanic White lawmakers held 94% of Congress against 80% of the U.S. population (+14 pts). By 2001, Congress moved to 88% White while the U.S. population dropped to 69% White, widening the gap to 19 points.",
            },
            {
                "img": "ex5-beat-2.png",
                "kicker": "2017 · 115th Congress",
                "heading": "Congress diversified to 19% people of color, yet the population had already reached 38%",
                "copy": "Even as lawmakers of color reached 19% of voting seats (led by 51 Black voting members, roughly 9.5%), the U.S. population stood at 62% non-Hispanic White versus 81% in Congress, holding the gap at 19 points.",
            },
            {
                "img": "ex5-beat-3.png",
                "kicker": "2027 · 120th Congress",
                "heading": "46 years of progress, and the representation gap barely budged",
                "copy": "In DemList's December 4, 2026 tally (compiled before Louisiana's two December 12 House runoffs, both subsequently won by white Republicans, with all 100 Senate seats already counted including Alaska Native Senator-elect Mary Peltola), non-Hispanic White lawmakers still hold roughly 71% of voting seats (and 82% of the Senate) against roughly 56% of the U.S. population, with 153 lawmakers of color (28.6%) against roughly 44% of the country.",
            },
        ],
    },
    "EX2": {
        "title": "Senior staff behind Congress",
        "subtitle": "Scroll across three trays comparing elected representation against senior staff in House and Senate offices.",
        "source": "Sources: Joint Center for Political and Economic Studies (March 2025, June 2025 via JBHE, and June 18, 2026 Senate committee report).",
        "beats": [
            {
                "img": "ex2-beat-1.png",
                "kicker": "U.S. House top staff · March 2025",
                "heading": "6.2% Black across 1,244 top House staff roles",
                "copy": "Only 77 top House positions were held by Black staffers, and personal-office share slipped from 6.7% in 2018 to 6.0% in 2025. Only 5.3% of non-Black House members employed at least one Black top staffer; Black staffers held 4% of top staff roles for White Democrats and 0.5% for White Republicans (Joint Center, via JBHE).",
            },
            {
                "img": "ex2-beat-2.png",
                "kicker": "Senate committee staff directors · March 2026",
                "heading": "One Black staff director across 36 partisan committees",
                "copy": "Across 19 Democratic Senate committees, one committee staff director was Black; across 17 Republican Senate committees, zero were Black. Across the Joint Center's full Senate staff-director pool, Black staffers held 2.7% and White staffers held 81.1%.",
            },
            {
                "img": "ex2-beat-3.png",
                "kicker": "Senate committee other top staff · March 2026",
                "heading": "Two copper tiles out of 88 top committee advisers",
                "copy": "Among deputy staff directors, general counsels, chief counsels, and policy directors, both parties sat near zero: one Black top staffer out of 48 for Democrats and one out of 40 for Republicans (2.3% combined).",
            },
        ],
    },
    "EX3": {
        "title": "How Black voters moved between the two parties (1936 to 2026)",
        "subtitle": "Scroll through 90 years of verified vote shares, the 1964 break, the 2026 snapback, and the November 2026 Republican paradox.",
        "source": "Sources: Joint Center historical tables via FactCheck.org; Pew Research Center (June 2025); AEI and The CrossCheck analyses of the 2026 AP Voter Poll.",
        "beats": [
            {
                "img": "ex3-beat-1.png",
                "kicker": "1936 to 1960",
                "heading": "A slow, contested shift before 1964",
                "copy": "Roosevelt won 71% of the Black vote in 1936 and Truman won 77% in 1948, yet Republican nominees still competed hard: Dwight Eisenhower took 39% in 1956 and Richard Nixon won 32% in 1960.",
            },
            {
                "img": "ex3-beat-2.png",
                "kicker": "1964 to 2024",
                "heading": "The 1964 break, followed by a modest 2024 GOP uptick",
                "copy": "After Lyndon Johnson signed the Civil Rights Act and Barry Goldwater opposed it, 94% of Black voters backed Johnson. Six decades later, Donald Trump climbed from 6% (2016) to 8% (2020) to 15% (2024), while 83% still backed Kamala Harris.",
            },
            {
                "img": "ex3-beat-3.png",
                "kicker": "November 3, 2026",
                "heading": "A Democratic rebound and a Republican split",
                "copy": "In preliminary 2026 AP Voter Poll U.S. House estimates (a smaller, more partisan midterm electorate without Trump on the ballot), Black voters backed Democrats heavily again (92% to 93% of Black women, 85% to 86% of Black men). On the same night Byron Donalds became the first Black Republican elected governor (Florida), Black House Republicans dropped from four to zero, leaving Tim Scott alone in Congress.",
            },
        ],
    },
    "EX4": {
        "title": "What political power moved, and what stayed stubbornly wide",
        "subtitle": "Scroll from Mississippi's 1965 registration surge to 2026 homeownership and the October 2026 Federal Reserve wealth report.",
        "source": "Sources: U.S. Commission on Civil Rights; Brennan Center; Urban Institute; U.S. Census Bureau (Oct. 28, 2026); Federal Reserve 2025 SCF (Oct. 9, 2026).",
        "beats": [
            {
                "img": "ex4-beat-1.png",
                "kicker": "Voting access · 1964 to 2013",
                "heading": "Federal law moved registration fast; court rollbacks stripped enforcement",
                "copy": "After the 1965 Voting Rights Act, Mississippi Black voter registration jumped from 6.7% (1964) to 59.8% (1967). In 2013, Shelby County v. Holder struck down Section 4(b)'s coverage formula, halting routine Section 5 preclearance, and the Brennan Center documented nearly 100 restrictive state voting laws enacted over the next decade.",
            },
            {
                "img": "ex4-beat-2.png",
                "kicker": "Homeownership · 1960 vs. Q3 2026",
                "heading": "A wider racial housing gap than before the Fair Housing Act",
                "copy": "In 1960, Black homeownership trailed White homeownership by 27 points (38% vs. 65%, Urban Institute). In Q3 2026, Census HVS data showed a 30.7-point gap (44.4% ± 0.9 Black Alone vs. 75.1% ± 0.4 Non-Hispanic White Alone), after hitting 31.0 points in Q1 2026.",
            },
            {
                "img": "ex4-beat-3.png",
                "kicker": "Household wealth · Oct. 2026 Fed SCF (2025 dollars)",
                "heading": "The only racial or ethnic group whose median net worth fell",
                "copy": "In the 2025 Federal Reserve SCF (inflation-adjusted), non-Hispanic White median wealth rose 6% to $332,100, Hispanic rose 18% to $79,600, and Asian rose 16% to $677,600. Non-Hispanic Black median wealth fell 25% from $49,100 to $36,800, widening the White-to-Black ratio to 9-to-1 ($295,300 gap) even as Black mean net worth rose 5%.",
            },
        ],
    },
}


def inline_md(s: str) -> str:
    s = html.escape(s)
    s = re.sub(r"\*([^*]+)\*", r"<em>\1</em>", s)
    s = re.sub(r"\[(\d+)\]", r'<sup><a class="cite" href="#src-\1">[\1]</a></sup>', s)
    s = re.sub(
        r"\[([^\]]+)\]\((https?://[^)]+)\)",
        r'<a href="\2" target="_blank" rel="noopener noreferrer">\1</a>',
        s,
    )
    return s


def render_exhibit_html(key: str) -> str:
    ex = EXHIBITS[key]
    imgs = "\n".join(
        f'<img class="stage-img{" active" if i == 0 else ""}" data-beat="{i}" src="{b64(b["img"])}" alt="{html.escape(b["heading"])}"/>'
        for i, b in enumerate(ex["beats"])
    )
    steps = "\n".join(
        f"""<div class="beat-card" data-beat="{i}">
  <div class="beat-kicker">{html.escape(b["kicker"])}</div>
  <div class="beat-heading">{html.escape(b["heading"])}</div>
  <p>{html.escape(b["copy"])}</p>
</div>"""
        for i, b in enumerate(ex["beats"])
    )
    return f"""
<section class="exhibit" data-exhibit="{key}">
  <div class="exhibit-head">
    <h3>{html.escape(ex["title"])}</h3>
    <p class="exhibit-sub">{html.escape(ex["subtitle"])}</p>
  </div>
  <div class="exhibit-stage-wrap">
    <div class="exhibit-stage">
      {imgs}
      <div class="progress-track"><div class="progress-fill"></div></div>
    </div>
  </div>
  <div class="exhibit-steps">
    {steps}
  </div>
  <p class="exhibit-source">{html.escape(ex["source"])}</p>
</section>
"""


def build():
    md = DRAFT.read_text()
    body_md, sources_md = md.split("## Sources", 1)
    blocks = [b.strip() for b in re.split(r"\n\s*\n", body_md.strip()) if b.strip()]
    if blocks and blocks[0].startswith("*Written by "):
        blocks = blocks[1:]
    author_avatar = b64_path(AUTHOR_HEADSHOT)

    parts = ['<div class="prose">']
    for b in blocks:
        if b.startswith("## "):
            heading = b[3:].strip()
            parts.append(f"<h2>{html.escape(heading)}</h2>")
        else:
            parts.append(f"<p>{inline_md(b)}</p>")
            # Insert exhibits right after their natural narrative anchor paragraphs
            if b.startswith("And even district-based power stays exposed"):
                parts.append("</div>" + render_exhibit_html("EX1") + '<div class="prose">')
            elif b.startswith("For the incoming 120th Congress, a December 4, 2026 count"):
                parts.append("</div>" + render_exhibit_html("EX5") + '<div class="prose">')
            elif b.startswith("In the U.S. Senate, the numbers were thinner still."):
                parts.append("</div>" + render_exhibit_html("EX2") + '<div class="prose">')
            elif b.startswith("Inside the Republican Party, November 3, 2026 left an irony"):
                parts.append("</div>" + render_exhibit_html("EX3") + '<div class="prose">')
            elif b.startswith("Putting Black officials on the ballot and in office"):
                parts.append("</div>" + render_exhibit_html("EX4") + '<div class="prose">')

    parts.append("</div>")

    # Sources
    src_items = []
    for line in sources_md.splitlines():
        m = re.match(r"^(\d+)\.\s+\[([^\]]+)\]\((https?://[^)]+)\)\s*$", line.strip())
        if m:
            num, label, url = m.groups()
            src_items.append(
                f'<li id="src-{num}"><a href="{html.escape(url)}" target="_blank" rel="noopener noreferrer">{html.escape(label)}</a></li>'
            )

    page = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>Black in Politics | BlackStory</title>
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
    font-family: Newsreader, Georgia, 'Times New Roman', serif;
    line-height: 1.72;
    font-size: 19px;
  }}
  header {{
    max-width: 780px;
    margin: 0 auto;
    padding: 64px 24px 28px;
    border-bottom: 1px solid var(--rule);
  }}
  .eyebrow {{
    font-family: Outfit, 'Helvetica Neue', sans-serif;
    font-size: 12px;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: var(--copper);
    font-weight: 700;
    margin-bottom: 12px;
  }}
  h1 {{
    font-family: Outfit, 'Helvetica Neue', sans-serif;
    font-size: clamp(34px, 5vw, 52px);
    line-height: 1.08;
    letter-spacing: -0.02em;
    margin: 0 0 16px;
  }}
  .dek {{
    font-size: 20px;
    color: var(--muted);
    margin: 0;
    line-height: 1.5;
  }}
  .byline {{
    display: flex;
    align-items: center;
    gap: 14px;
    margin-top: 22px;
    padding-top: 18px;
    border-top: 1px solid var(--rule);
    font-family: Outfit, 'Helvetica Neue', sans-serif;
  }}
  .byline-avatar {{
    width: 44px;
    height: 44px;
    border-radius: 50%;
    object-fit: cover;
    object-position: center top;
    border: 1px solid var(--rule);
    flex: none;
    display: block;
    background: var(--surface);
  }}
  .byline-body {{
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
  }}
  .byline-primary {{
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 5px;
    font-size: 15px;
    line-height: 1.35;
    color: var(--ink);
  }}
  .byline-icon {{
    color: var(--copper);
    flex: none;
  }}
  .byline-label {{
    color: var(--muted);
  }}
  .byline-author {{
    font-weight: 700;
    color: var(--ink);
    text-decoration: none;
  }}
  .byline-author:hover {{
    color: var(--copper);
    text-decoration: underline;
    text-underline-offset: 3px;
  }}
  .byline-coauthor {{
    color: var(--muted);
  }}
  .byline-coauthor a {{
    color: var(--ink);
    text-decoration: underline;
    text-decoration-color: var(--rule);
    text-underline-offset: 3px;
  }}
  .byline-coauthor a:hover {{
    color: var(--copper);
    text-decoration-color: var(--copper);
  }}
  .byline-meta {{
    font-size: 13px;
    line-height: 1.4;
    color: var(--muted);
  }}
  .byline-learn {{
    color: var(--copper);
    text-decoration: underline;
    text-decoration-color: rgba(152, 72, 36, 0.45);
    text-underline-offset: 3px;
  }}
  .byline-learn:hover {{
    text-decoration-color: var(--copper);
  }}
  .byline a:focus-visible {{
    outline: 2px solid var(--copper);
    outline-offset: 2px;
  }}
  .prose {{
    max-width: 740px;
    margin: 0 auto;
    padding: 20px 24px;
  }}
  .prose h2 {{
    font-family: Outfit, 'Helvetica Neue', sans-serif;
    font-size: 28px;
    line-height: 1.22;
    margin: 44px 0 18px;
    letter-spacing: -0.01em;
  }}
  .prose p {{ margin: 0 0 22px; }}
  .cite {{
    font-family: Outfit, 'Helvetica Neue', sans-serif;
    font-size: 11px;
    color: var(--copper);
    text-decoration: none;
    margin-left: 1px;
  }}
  .exhibit {{
    max-width: 1020px;
    margin: 36px auto 48px;
    padding: 28px 24px 24px;
    border-top: 1px solid var(--rule);
    border-bottom: 1px solid var(--rule);
    background: var(--surface);
  }}
  .exhibit-head h3 {{
    font-family: Outfit, 'Helvetica Neue', sans-serif;
    font-size: 24px;
    margin: 0 0 6px;
    line-height: 1.2;
  }}
  .exhibit-sub {{
    font-family: Outfit, 'Helvetica Neue', sans-serif;
    font-size: 15px;
    color: var(--line);
    margin: 0 0 20px;
  }}
  .exhibit-stage-wrap {{
    position: sticky;
    top: 16px;
    z-index: 4;
    background: var(--paper);
    border: 1px solid var(--rule);
  }}
  .exhibit-stage {{
    position: relative;
    width: 100%;
    aspect-ratio: 16 / 9;
    overflow: hidden;
  }}
  .stage-img {{
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: contain;
    opacity: 0;
    transition: opacity 0.45s ease;
  }}
  .stage-img.active {{ opacity: 1; }}
  .progress-track {{
    position: absolute;
    left: 0; right: 0; bottom: 0;
    height: 3px;
    background: var(--rule);
  }}
  .progress-fill {{
    height: 100%;
    width: 33.3%;
    background: var(--copper);
    transition: width 0.35s ease;
  }}
  .exhibit-steps {{
    max-width: 720px;
    margin: 24px auto 8px;
  }}
  .beat-card {{
    padding: 20px 22px;
    margin: 26vh 0;
    background: var(--paper);
    border-left: 3px solid var(--rule);
    transition: border-color 0.25s ease;
  }}
  .beat-card:first-child {{ margin-top: 28px; }}
  .beat-card:last-child {{ margin-bottom: 24px; }}
  .beat-card.is-active {{ border-left-color: var(--copper); }}
  .beat-kicker {{
    font-family: Outfit, 'Helvetica Neue', sans-serif;
    font-size: 12px;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--copper);
    font-weight: 700;
    margin-bottom: 4px;
  }}
  .beat-heading {{
    font-family: Outfit, 'Helvetica Neue', sans-serif;
    font-size: 19px;
    font-weight: 700;
    margin-bottom: 8px;
    line-height: 1.3;
  }}
  .beat-card p {{ margin: 0; font-size: 17px; color: var(--muted); }}
  .exhibit-source {{
    font-family: Outfit, 'Helvetica Neue', sans-serif;
    font-size: 13px;
    color: var(--line);
    margin: 14px 0 0;
  }}
  .sources-wrap {{
    max-width: 740px;
    margin: 24px auto 80px;
    padding: 24px;
    border-top: 1px solid var(--rule);
  }}
  .sources-wrap h2 {{
    font-family: Outfit, 'Helvetica Neue', sans-serif;
    font-size: 22px;
  }}
  .sources-wrap ol {{
    font-family: Outfit, 'Helvetica Neue', sans-serif;
    font-size: 14px;
    line-height: 1.65;
    padding-left: 22px;
  }}
  .sources-wrap a {{ color: var(--copper); }}
</style>
</head>
<body>
<header>
  <div class="eyebrow">BlackStory Chapter · 1860 to 2027 · Crawfordville, Atlanta &amp; Washington, D.C.</div>
  <h1>Black in Politics</h1>
  <p class="dek">From an 1860 Crawfordville property inventory to five concurrent Black governors, seven Black senators, and what Black households actually own.</p>
  <div class="byline" aria-label="Article attribution">
    <img class="byline-avatar" src="{author_avatar}" alt="Gerald Dagher" width="44" height="44"/>
    <div class="byline-body">
      <div class="byline-primary">
        <svg class="byline-icon" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M11.7 2.3a1.6 1.6 0 0 1 2.3 2.3L5.6 13l-3.1.8.8-3.1 8.4-8.4z"/>
          <path d="M9.8 4.2l2 2"/>
        </svg>
        <span class="byline-label">Written by</span>
        <a class="byline-author" href="https://blackstory.app/authors/gerald-dagher" target="_blank" rel="noopener noreferrer">Gerald Dagher</a>
        <span class="byline-coauthor">(co-authored by <a href="https://blackstory.app/authors/neo" target="_blank" rel="noopener noreferrer">Neo</a>)</span>
      </div>
      <div class="byline-meta">
        <a class="byline-learn" href="https://blackstory.app/about#neo" target="_blank" rel="noopener noreferrer">Learn more about BlackStory’s AI-assisted editorial writing</a>
      </div>
    </div>
  </div>
</header>
<main>
{''.join(parts)}
<section class="sources-wrap">
  <h2>Sources</h2>
  <ol>{''.join(src_items)}</ol>
</section>
</main>
<script>
document.querySelectorAll('.exhibit').forEach((ex) => {{
  const imgs = ex.querySelectorAll('.stage-img');
  const cards = ex.querySelectorAll('.beat-card');
  const fill = ex.querySelector('.progress-fill');
  const activate = (idx) => {{
    imgs.forEach((im, i) => im.classList.toggle('active', i === idx));
    cards.forEach((c, i) => c.classList.toggle('is-active', i === idx));
    fill.style.width = (((idx + 1) / imgs.length) * 100).toFixed(1) + '%';
  }};
  activate(0);
  const obs = new IntersectionObserver((entries) => {{
    entries.forEach((e) => {{
      if (e.isIntersecting) activate(Number(e.target.dataset.beat));
    }});
  }}, {{ rootMargin: '-38% 0px -38% 0px', threshold: 0.1 }});
  cards.forEach((c) => obs.observe(c));
}});
</script>
</body>
</html>
"""
    out_file = OUT / "black-in-politics-story.html"
    out_file.write_text(page)
    print(f"STORY_HTML: {out_file} ({out_file.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    build()
