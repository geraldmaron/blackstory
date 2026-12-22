"""Illustrative schematic for Thomas L. Jennings's dry scouring, patented in 1821.

The specification is lost and no source describes the method. A coat goes into a blank, closed box
soiled and comes out clean. The box stands for the missing record. It is not a machine.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from bs_invention_kit import run

def coat(k, root):
    """A plain tailored coat hanging flat; about 1.5 wide and 2 high."""
    half = [(0.0, 1.86), (0.16, 1.92), (0.62, 1.74), (0.92, 0.72), (0.68, 0.64), (0.50, 1.22), (0.47, 0.98), (0.60, 0.0), (0.0, 0.0)]
    outline = half[:-1] + [(-x, z) for x, z in reversed(half[1:-1])]
    k.prism("CoatBody", outline, 0.16, "support", "Y", 0, root)
    for s in (-1, 1):
        k.prism(f"Lapel{s}", [(s * 0.03, 1.10), (s * 0.30, 1.50), (s * 0.22, 1.60), (s * 0.27, 1.68), (s * 0.13, 1.88), (s * 0.02, 1.5)], 0.03, "stone", "Y", -0.095, root)
        k.prism(f"Cuff{s}", [(s * 0.92, 0.72), (s * 0.68, 0.64), (s * 0.645, 0.75), (s * 0.885, 0.84)], 0.19, "stone", "Y", 0, root)
        k.box(f"Pocket{s}", (0.24, 0.02, 0.06), (s * 0.32, -0.09, 0.66), "stone", root)
    k.box("FrontEdge", (0.02, 0.02, 1.08), (0.0, -0.09, 0.55), "dark", root)
    for i in range(3):
        k.rod(f"Button{i}", (0.09, -0.08, 0.98 - i * 0.2), (0.09, -0.11, 0.98 - i * 0.2), 0.035, "dark", parent=root)
    k.tube("HangerHook", [(0, 0, 1.8), (0, 0, 2.12), (0.05, 0, 2.2), (0.1, 0, 2.27), (0.07, 0, 2.35), (0, 0, 2.38), (-0.07, 0, 2.35)], 0.022, "dark", root)


def build(k):
    k.box("Floor", (8.4, 1.5, 0.06), (0, 0, -0.03), "rule")
    rail = 2.62
    k.tube("Rail", [(-3.95, 0, 0), (-3.95, 0, rail), (3.95, 0, rail), (3.95, 0, 0)], 0.04, "stone")
    # The blank box. Coat and rail pass through the slot in each end.
    w, d, h, t = 2.5, 1.15, 2.95, 0.06
    k.box("BlankFront", (w, t, h), (0, -d / 2, h / 2), "surface")
    k.box("BlankBack", (w, t, h), (0, d / 2, h / 2), "dark")
    k.box("BlankTop", (w, d + t, t), (0, 0, h), "surface")
    for s in (-1, 1):
        side = (d - 0.34) / 2
        for q in (-1, 1):
            k.box(f"BlankEnd{s}{q}", (t, side, h), (s * (w / 2 - t / 2), q * (0.17 + side / 2), h / 2), "surface")
        k.box(f"BlankEndTop{s}", (t, 0.34, 0.2), (s * (w / 2 - t / 2), 0, h - 0.1), "surface")

    root = k.empty("Garment", (0, 0, 0.24))
    coat(k, root)
    k.animate(root, "location", [(-2.6, 0, 0.24), (0, 0, 0.24), (2.6, 0, 0.24)])
    marks = [(-0.28, 0.32, 0.15), (0.30, 0.36, 0.10), (-0.24, 0.98, 0.11), (0.33, 1.16, 0.08), (-0.62, 1.2, 0.07)]
    for i, (x, z, r) in enumerate(marks):
        pts = [(x + r * (1 + 0.22 * math.sin(3 * a + i) + 0.1 * math.sin(5 * a)) * math.cos(a), z + r * (0.85 + 0.2 * math.cos(2 * a + i)) * math.sin(a)) for a in (2 * math.pi * j / 28 for j in range(28))]
        soil = k.prism(f"Soil{i}", pts, 0.02, "copper", "Y", -0.09, root)
        for frame, hidden in ((1, False), (37, True)):  # changes only while the coat is out of sight
            soil.hide_render = hidden
            soil.keyframe_insert("hide_render", frame=frame)
    k.camera(az=-12, el=12, margin=0.04)


run(__file__, build, steps=("before", "not-recorded", "after"))
