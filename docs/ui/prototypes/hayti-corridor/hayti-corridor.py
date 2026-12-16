"""Blender 5.3.1. Illustrative orthographic schematic of Hayti and the Durham Freeway cut.

Run from repository root:
  /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup \
    --python-exit-code 1 --python docs/ui/prototypes/hayti-corridor/hayti-corridor.py

This is a flat-matte spatial schematic illustrating the documented disruption of Durham's
Hayti district by 1960s urban renewal and the Durham Freeway (NC-147), with St. Joseph's AME
Church (1891, preserved since 1975 as the Hayti Heritage Center) marked as the surviving
landmark. Street grid and lots are illustrative, not a parcel survey (P-03 / P-04).
"""

from __future__ import annotations

import sys
from pathlib import Path
from random import Random

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from bs_blender_kit import FlatPlateCanvas, build_emission_inks, digest_folder, reset_flat_scene

web = Path.cwd() / "apps/web"
staging_dir = web / "public/exhibits/hayti-corridor-staging"
staging_dir.mkdir(parents=True, exist_ok=True)

scene, camera = reset_flat_scene(camera_name="Hayti Rostrum")
inks = build_emission_inks()
c = FlatPlateCanvas(scene, camera, inks)

W, H = 480, 270

# Freeway centerline runs east-west slightly angled across the middle of the district.
def freeway_y(x: float) -> float:
    return 146.0 + 0.08 * (x - 240.0)


def in_clearance_zone(x: float, y: float, half_band: float = 42.0) -> bool:
    return abs(y - freeway_y(x)) < half_band


def draw_rail_line():
    # Southern Railway corridor along the northern edge of Hayti.
    pts = [(0, 238), (480, 224)]
    c.line(pts, 7.0, "faint")
    c.line(pts, 2.2, "ink")
    for x in range(12, 476, 14):
        t = x / 480.0
        y = 238.0 + (224.0 - 238.0) * t
        c.line([(x, y - 3.5), (x, y + 3.5)], 1.2, "line")


def draw_landmark():
    # St. Joseph's AME Church (1891) / Hayti Heritage Center, south of the cut.
    lx, ly, lw, lh = 266, 56, 36, 26
    c.rect(lx - 4, ly - 4, lw + 8, lh + 8, "light")
    c.rect(lx, ly, lw, lh, "copper")
    c.line([(lx, ly), (lx + lw, ly), (lx + lw, ly + lh), (lx, ly + lh), (lx, ly)], 1.6, "ink")


def draw_scene(stage: str):
    rng = Random(1891)
    c.rect(0, 0, W, H, "paper")

    # Illustrative street grid: east-west avenues + north-south spines (Fayetteville / Pine).
    ns_streets = [58, 126, 198, 252, 322, 392, 444]
    ew_streets = [38, 96, 152, 204]

    # City blocks and lots.
    col_edges = [8] + ns_streets + [W - 8]
    row_edges = [8] + ew_streets + [222]

    for ci in range(len(col_edges) - 1):
        x0, x1 = col_edges[ci] + 4, col_edges[ci + 1] - 4
        if x1 - x0 < 16:
            continue
        for ri in range(len(row_edges) - 1):
            y0, y1 = row_edges[ri] + 4, row_edges[ri + 1] - 4
            if y1 - y0 < 14:
                continue
            cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
            cleared = in_clearance_zone(cx, cy, 46.0)
            if stage == "remnant" and cleared:
                # Cleared parcel outline only.
                c.rect(x0, y0, x1 - x0, y1 - y0, "paper")
                continue

            block_fill = "faint" if not (stage == "corridor" and cleared) else "sand"
            c.rect(x0, y0, x1 - x0, y1 - y0, block_fill)

            # Sub-lots (homes and storefronts).
            cols = max(2, int((x1 - x0) // 13))
            rows = max(2, int((y1 - y0) // 14))
            dx = (x1 - x0 - 4) / cols
            dy = (y1 - y0 - 4) / rows
            for i in range(cols):
                for j in range(rows):
                    if rng.random() < 0.12:
                        continue
                    bx = x0 + 2 + i * dx + 1.2
                    by = y0 + 2 + j * dy + 1.2
                    bw = max(4.0, dx - 3.2)
                    bh = max(4.0, dy - 3.2)
                    lot_cleared = in_clearance_zone(bx + bw / 2, by + bh / 2, 44.0)
                    if stage == "remnant" and lot_cleared:
                        continue
                    ink_name = "line" if (stage == "corridor" and lot_cleared) else "stone"
                    c.rect(bx, by, bw, bh, ink_name)

    # Street grid lines.
    for y in ew_streets:
        if stage == "remnant" and in_clearance_zone(240, y, 36.0):
            continue
        c.line([(6, y), (W - 6, y)], 2.2, "light")
        c.line([(6, y), (W - 6, y)], 1.0, "line")

    for x in ns_streets:
        spine = x in (198, 252)
        sw = 3.2 if spine else 1.8
        if stage == "remnant":
            fy = freeway_y(x)
            # Severed north-south street stubs.
            c.line([(x, 8), (x, fy - 36)], sw, "light")
            c.line([(x, 8), (x, fy - 36)], 1.4 if spine else 1.0, "ink" if spine else "line")
            c.line([(x, fy + 36), (x, 224)], sw, "light")
            c.line([(x, fy + 36), (x, 224)], 1.4 if spine else 1.0, "ink" if spine else "line")
        else:
            c.line([(x, 8), (x, 224)], sw, "light")
            c.line([(x, 8), (x, 224)], 1.4 if spine else 1.0, "ink" if spine else "line")

    draw_rail_line()

    # Highway corridor overlay for stages 2 and 3.
    if stage == "corridor":
        # Dashed clearance right-of-way boundary.
        c.dashed_line((0, freeway_y(0) + 42), (W, freeway_y(W) + 42), 1.8, "ink", dash=7, gap=5)
        c.dashed_line((0, freeway_y(0) - 42), (W, freeway_y(W) - 42), 1.8, "ink", dash=7, gap=5)
        # Planned freeway deck.
        c.line([(0, freeway_y(0)), (W, freeway_y(W))], 32.0, "stone")
        c.line([(0, freeway_y(0)), (W, freeway_y(W))], 2.0, "paper")
    elif stage == "remnant":
        # Built sunken highway + wide cleared shoulder.
        c.line([(0, freeway_y(0)), (W, freeway_y(W))], 68.0, "paper")
        c.line([(0, freeway_y(0)), (W, freeway_y(W))], 36.0, "charcoal")
        c.line([(0, freeway_y(0)), (W, freeway_y(W))], 2.0, "stone")
        c.line([(0, freeway_y(0) + 18), (W, freeway_y(W) + 18)], 1.4, "ink")
        c.line([(0, freeway_y(0) - 18), (W, freeway_y(W) - 18)], 1.4, "ink")

    draw_landmark()
    c.render(staging_dir / f"{stage}.webp", W, H, scale=2)


for stage_name in ("district", "corridor", "remnant"):
    draw_scene(stage_name)

digest = digest_folder(staging_dir)
print(f"HAYTI_CORRIDOR_DIGEST={digest}")
