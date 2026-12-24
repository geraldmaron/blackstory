"""Convert the verbatim Nolan Wells Notion page + 5 verified Supabase Storage Blender plates
into a validated BlackStory StoryAuthoring JSON draft.

Reads:  /Users/geralddagher/.gemini/antigravity/brain/c93cf50f-a0d7-4904-9593-dd81a0174017/.system_generated/steps/346/output.txt
Writes: packages/ops-data/drafts/nolan-wells-and-the-weight-of-no-foul-play.story.json
"""

from __future__ import annotations

import json
import re
from pathlib import Path

NOTION_FETCH = Path(
    "/Users/geralddagher/.gemini/antigravity/brain/c93cf50f-a0d7-4904-9593-dd81a0174017/.system_generated/steps/346/output.txt"
)
OUT_JSON = Path("packages/ops-data/drafts/nolan-wells-and-the-weight-of-no-foul-play.story.json")
OUT_JSON.parent.mkdir(parents=True, exist_ok=True)

BASE = "https://twykhihqkcldpreuovay.supabase.co/storage/v1/object/public/public-media/public/stories/nolan-wells"

IMAGE_BLOCKS = {
    "nolan-wells-horn-island-relief.png": {
        "type": "image",
        "image": {
            "url": f"{BASE}/horn-island-relief.png",
            "alt": "Orthographic coastal relief of the Mississippi Sound and Horn Island with six numbered markers for dated events from July 4 to 6, 2026.",
            "credit": "BlackStory",
            "rightsStatus": "licensed",
            "width": 1600,
            "height": 1340,
            "caption": "Where the recorded events took place. Shorelines, depths, and marker zones are approximate; no source locates where Nolan Wells was last seen on the island.",
        },
    },
    "nolan-wells-timeline-silence.png": {
        "type": "image",
        "image": {
            "url": f"{BASE}/timeline-silence.png",
            "alt": "Archival timeline tablet showing verified July 4 to 6 timestamps separated by a carved six-hour, thirty-six-minute blank recess with two unseated disputed accounts on the rim.",
            "credit": "BlackStory",
            "rightsStatus": "licensed",
            "width": 1600,
            "height": 1020,
            "caption": "What the record fixes from July 4 to 6, 2026, the six-and-a-half-hour gap left blank, and the conflicting accounts that remain unverified.",
        },
    },
    "nolan-wells-baseline-trust.png": {
        "type": "image",
        "image": {
            "url": f"{BASE}/baseline-trust.png",
            "alt": "Isometric architectural schematic comparing 2024 Gallup police confidence (64 percent Black vs. 77 percent white), 2024 Pew system skepticism (68 to 74 percent), and four recent Mississippi cases from 2021 to 2023.",
            "credit": "BlackStory",
            "rightsStatus": "licensed",
            "width": 1600,
            "height": 1080,
            "caption": "National polling reflects baseline skepticism before any single case opens; no equivalent poll exists for Mississippi coroners specifically.",
        },
    },
    "nolan-wells-audit-reclassification.png": {
        "type": "image",
        "image": {
            "url": f"{BASE}/audit-reclassification.png",
            "alt": "Three comparative archival trays showing Maryland's 2025 audit of 87 restraint deaths with 36 unanimous homicide reclassifications raised in copper, the 2025 JAMA national study of 940 custody deaths, and an empty recessed tray for Mississippi where no equivalent state audit exists.",
            "credit": "BlackStory",
            "rightsStatus": "licensed",
            "width": 1600,
            "height": 1080,
            "caption": "What outside audits find when states review death classifications, paired with mixed national findings and the absence of an equivalent Mississippi state audit.",
        },
    },
    "nolan-wells-two-layer-timeline.png": {
        "type": "image",
        "image": {
            "url": f"{BASE}/two-layer-timeline.png",
            "alt": "Two-layer isometric timeline linking four 2026 milestones in Nolan Wells's case vertically to Mississippi precedents from 1955 to 2025, with a separate counterweight platform in front for Raynard Johnson (2000) and Otis Byrd (2015).",
            "credit": "BlackStory",
            "rightsStatus": "licensed",
            "width": 1600,
            "height": 1080,
            "caption": "How 2026 milestones collide with 71 years of Mississippi precedent, set beside cases where outside federal reviews did not overturn local rulings.",
        },
    },
}


def convert_inline(s: str) -> str:
    if "Learn more about Neo" in s:
        return (
            "_Written by Gerald Dagher with AI assistance under BlackStory's editorial standard. "
            "[Learn more about Neo](https://blackstory.app/about#neo)._"
        )
    s = re.sub(r"\\\[(\d+)\\\]", r"[ref:source-\1]", s)
    return s.strip()


def main() -> None:
    raw = json.loads(NOTION_FETCH.read_text())
    text = raw["text"]
    m_props = re.search(r"<properties>\n(.*?)\n</properties>", text, flags=re.S)
    m_content = re.search(r"<content>\n(.*?)\n</content>", text, flags=re.S)
    assert m_props and m_content
    props = json.loads(m_props.group(1))
    md = m_content.group(1)

    parts = md.split("## Sources")
    assert len(parts) == 2
    body_md, sources_md = parts[0], parts[1]

    body = []
    for block in [b.strip() for b in re.split(r"\n\s*\n", body_md) if b.strip()]:
        if block.startswith("<image "):
            matched = False
            for fname, img_block in IMAGE_BLOCKS.items():
                if fname in block:
                    body.append(img_block)
                    matched = True
                    break
            if not matched:
                raise RuntimeError(f"Unmatched image block: {block[:120]}")
        elif block.startswith("## "):
            body.append({"type": "heading", "level": 2, "text": block[3:].strip()})
        else:
            body.append({"type": "paragraph", "text": convert_inline(block)})

    references = []
    for line in sources_md.splitlines():
        sm = re.match(r"^(\d+)\.\s+\[(.*?)\]\((.*?)\)\s*$", line.strip())
        if sm:
            num, label, url = sm.group(1), sm.group(2), sm.group(3)
            references.append({"id": f"source-{num}", "label": label, "url": url})

    story = {
        "id": "story_notion_432997b726a4817abb82d1f5bdbd316f",
        "slug": "nolan-wells-and-the-weight-of-no-foul-play",
        "format": "chapter",
        "title": props["Title"],
        "summary": props["Summary"],
        "eraLabel": props["Era"],
        "placeLabel": props["Place"],
        "publishedAt": "2026-12-21",
        "status": "draft",
        "tags": [],
        "relatedEntityIds": [],
        "contributors": [
            {
                "id": "gerald-dagher",
                "name": "Gerald Dagher",
                "kind": "person",
                "roles": ["author"],
            }
        ],
        "body": body,
        "references": references,
    }

    OUT_JSON.write_text(json.dumps(story, indent=2, ensure_ascii=False) + "\n")
    img_count = sum(1 for b in body if b["type"] == "image")
    print(f"WROTE {OUT_JSON} ({len(body)} blocks, {img_count} images, {len(references)} references)")


if __name__ == "__main__":
    main()
