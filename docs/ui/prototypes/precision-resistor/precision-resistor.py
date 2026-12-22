"""Illustrative schematic of Otis F. Boykin's wire type precision resistor, US patent 2,891,227,
June 16, 1959. Figs. 1 to 3: wire 16 wound on flat tape 15 in sections 17 and 18 of opposite winding
direction, the tape folded between sections, and the folded unit sealed in tube 11.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from bs_invention_kit import run

W, H, T = 1.0, 1.7, 0.03  # one tape panel: width along the tape, height, thickness
R = 0.021
TURNS, IN = 5, 0.26


def panel(k, i, parent, x0):
    """Panel i spans x0..x0+W in the parent's space. The winding sense alternates with i."""
    c = x0 + W / 2
    k.box(f"Tape15_{i}", (W, T, H), (c, 0, 0), "surface", parent)
    y, z = T / 2 + R, H / 2 + R
    pitch = (W - 2 * IN) / TURNS
    s = 1 if i % 2 == 0 else -1  # +1: starts at the top and runs down the front face
    pts, x = [], x0 + IN
    runs = 2 * TURNS + (0 if i == 3 else 1)
    for n in range(runs):
        front = n % 2 == 0
        top_first = (s > 0) == front
        yy = -y if front else y
        a, b = (z, -z) if top_first else (-z, z)
        pts += [(x, yy, a), (x + pitch * 0.1, yy, b)]
        x += pitch / 2
    if i == 0:
        pts.insert(0, (x0 + IN, -y, H / 2 + 0.32))
    else:
        pts.insert(0, (x0 + 0.004, 0, z * s))
        pts.insert(1, (x0 + IN - 0.03, 0, z * s))
    if i == 3:
        pts += [(pts[-1][0] + 0.02, y, -H / 2 - 0.32)]
    else:
        end = -z * s
        pts += [(pts[-1][0] + 0.03, 0, end), (x0 + W - 0.004, 0, end)]
    k.tube(f"Wire16_{i}", pts, R, "copper", parent, seg=8)
    a, b = (c - 0.3, c + 0.3) if s > 0 else (c + 0.3, c - 0.3)
    k.show(k.arrow(f"Flux{i}", (a, -0.02, H / 2 + 0.55), (b, -0.02, H / 2 + 0.55), "teal", 0.03, parent), (1, 0, 0))


def build(k):
    root = k.empty("Unit")
    # Panel 1 is fixed to the unit; 0 folds behind it, 2 folds in front, 3 folds back over 2.
    h0 = k.empty("Fold01", (-W / 2, 0, 0), root)
    h2 = k.empty("Fold12", (W / 2, 0, 0), root)
    h3 = k.empty("Fold23", (W, 0, 0), h2)
    panel(k, 0, h0, -W)
    panel(k, 1, root, -W / 2)
    panel(k, 2, h2, 0)
    panel(k, 3, h3, 0)
    r = math.radians
    k.animate(h0, "rotation_euler", [(0, 0, 0), (0, 0, r(-125)), (0, 0, r(-162))])
    k.animate(h2, "rotation_euler", [(0, 0, 0), (0, 0, r(-125)), (0, 0, r(-162))])
    k.animate(h3, "rotation_euler", [(0, 0, 0), (0, 0, r(125)), (0, 0, r(162))])

    # Fig. 1: tube 11 (cut open), end portions 12, terminals 13 and seals 14, about the unit's Z axis.
    tube = k.empty("Tube", (0, -0.02, 0), root)
    L = H / 2 + 0.32
    k.shell("TubeBody11", 0.82, 0.66, (0, 0, -L - 0.3), (0, 0, L + 0.3), "case", arc=180, start=180, parent=tube, seg=64)
    for s in (-1, 1):
        k.rod(f"EndPortion12_{s}", (0, 0, s * L), (0, 0, s * (L + 0.3)), 0.655, "support", parent=tube, seg=48)
        k.lathe(f"Seal14_{s}", [(0.82, 0), (0.70, 0.45), (0.35, 0.9), (0.12, 1)], (0, 0, s * (L + 0.3)), (0, 0, s * (L + 0.55)),
                "dark", tube, 48, arc=180, start=180)
        k.rod(f"Terminal13_{s}", (0, 0, s * (L + 0.3)), (0, 0, s * (L + 1.1)), 0.08, "support", parent=tube)
    k.show(tube, (0, 0, 1))
    # The open tube appears behind the unit, then moves forward to receive it.
    for fr, scale, y in ((44, 0.001, 1.2), (50, 1.0, 1.2), (64, 1.0, -0.02), (73, 1.0, -0.02)):
        tube.scale, tube.location = (scale,) * 3, (0, y, 0)
        tube.keyframe_insert("scale", frame=fr)
        tube.keyframe_insert("location", frame=fr)
    k.animate(root, "location", [(-W / 2, 0, 0), (0, 0, 0), (0, 0, 0)])
    k.animate(root, "rotation_euler", [(0, 0, 0), (0, 0, 0), (0, r(90), 0)])
    k.camera(az=14, el=24, margin=0.05)


run(__file__, build, steps=("wound", "folded", "sealed"))
