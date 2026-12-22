"""Illustrative schematic of Patricia E. Bath's apparatus for ablating and removing cataract lenses,
US patent 4,744,360, May 17, 1988. Fig. 1: eye 24, lens 22, flexible line 26, irrigator 31, laser 20,
aspirator 34. Fig. 2, enlarged at lower right: optical fiber 28, irrigation sleeve 30, aspiration sleeve 32.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from bs_invention_kit import run


def revolve(k, name, loop, ink, seg=48):
    """Far half of a solid whose closed (x, r) section is revolved about the X axis."""
    n, v, f = len(loop), [], []
    for i in range(seg + 1):
        a = -math.pi / 2 + math.pi * i / seg
        v += [(x, r * math.cos(a), r * math.sin(a)) for x, r in loop]
    for i in range(seg):
        f += [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for j in range(n)]
    f += [tuple(range(n)), tuple(seg * n + j for j in reversed(range(n)))]
    return k.mesh(name, v, f, ink)


def arc(cx, r, a0, a1, n=20):
    return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


def smooth(pts, n=10):
    """Catmull-Rom curve through the points."""
    p = [pts[0]] + list(pts) + [pts[-1]]
    out = []
    for i in range(1, len(p) - 2):
        for j in range(n):
            t = j / n
            out.append(tuple(0.5 * (2 * p[i][c] + (p[i + 1][c] - p[i - 1][c]) * t
                                    + (2 * p[i - 1][c] - 5 * p[i][c] + 4 * p[i + 1][c] - p[i + 2][c]) * t * t
                                    + (3 * p[i][c] - p[i - 1][c] - 3 * p[i + 1][c] + p[i + 2][c]) * t**3) for c in range(3)))
    return out + [tuple(pts[-1])]


LX = 1.05  # lens center


def build(k):
    # Eye wall, cornea and lens in section. The back of the eye is cut off, as in Fig. 1.
    revolve(k, "EyeWall", arc(0, 1.90, 36, 112) + arc(0, 1.78, 112, 37), "surface")
    revolve(k, "Cornea", arc(0.976, 1.25, 0, 63.3) + arc(0.976, 1.18, 62, 0), "water")
    revolve(k, "LensSupport", [(1.42, 1.06), (1.30, 0.80), (1.12, 0.63), (1.00, 0.63), (1.02, 0.85), (1.20, 1.28)], "support")
    lens = [(LX + 0.34 * math.sin(math.radians(a)), 0.64 * math.cos(math.radians(a))) for a in range(90, -91, -9)]
    inner = [(LX + (x - LX) * 0.86, r * 0.93) for x, r in lens]
    lens = [(x, max(r, 0.0) if r > 1e-6 else 0.0) for x, r in lens]
    inner = [(x, max(r, 0.0) if r > 1e-6 else 0.0) for x, r in inner]
    revolve(k, "LensCapsule", lens + inner[::-1], "rule")
    core = [(LX + (x - LX) * 0.94, r * 0.97) for x, r in inner]
    nucleus = revolve(k, "CloudyNucleus", core, "sand")
    k.show(nucleus, (1, 0, 0))

    # Flexible line 26: tip in the lens, through the edge of the cornea, to the handpiece.
    path = smooth([(1.12, -0.16, 0.02), (1.34, -0.16, 0.28), (1.58, -0.16, 0.66), (1.80, -0.16, 0.96), (2.25, -0.16, 1.32),
                   (2.85, -0.16, 1.50), (3.35, -0.16, 1.52)])
    k.tube("OpticalFiber28", path, 0.045, "copper", seg=12)
    k.tube("IrrigationSleeve30", path[7:], 0.085, "water", seg=16)
    k.tube("AspirationSleeve32", [(x + 0.035, y + 0.02, z - 0.055) for x, y, z in path[10:]], 0.085, "support", seg=16)
    k.lathe("Handpiece", [(0.13, 0), (0.30, 0.16), (0.30, 1)], (3.25, -0.16, 1.50), (5.65, -0.16, 1.50), "case", seg=40)

    # Irrigator 31, laser 20 and aspirator 34, top to bottom.
    for n, z, ink, hz in (("Irrigator31", 2.45, "water", 1.68), ("Laser20", 1.50, "dark", 1.50), ("Aspirator34", 0.55, "support", 1.32)):
        k.box(n, (1.35, 0.7, 0.62), (7.45, 0.1, z), "case")
        k.box(n + "Panel", (0.95, 0.03, 0.12), (7.45, -0.265, z + 0.14), ink)
        pts = [(5.65, -0.16, hz), (6.25, -0.16, hz), (6.25, -0.16, z), (6.78, -0.16, z)] if hz != z else [(5.65, -0.16, z), (6.78, -0.16, z)]
        k.tube(n + "Line", pts, 0.05, "copper" if n == "Laser20" else ink, seg=12)

    # Fig. 2 enlarged: cut end of the line, facing the reader.
    cx, cz, y0, y1 = 4.35, -0.62, -0.30, 0.55
    c0, c1 = (cx, y0, cz), (cx, y1, cz)
    k.rod("BigFiber", (cx, y0 - 0.06, cz), c1, 0.60, "copper", seg=64)
    k.shell("BigFiberWall", 0.65, 0.61, c0, c1, "surface", seg=64)
    k.shell("BigIrrigationWall", 0.80, 0.75, c0, c1, "surface", seg=64)
    k.shell("BigIrrigationSpace", 0.75, 0.65, (cx, y0 + 0.06, cz), c1, "water", seg=64)
    k.shell("BigAspirationWall", 1.02, 0.97, c0, c1, "surface", arc=180, start=180, seg=64)
    k.shell("BigAspirationSpace", 0.97, 0.80, (cx, y0 + 0.12, cz), c1, "support", arc=180, start=180, seg=64)
    k.box("BigDivider", (0.05, y1 - y0, 0.17), (cx, (y0 + y1) / 2, cz - 0.885), "surface")
    for s in (-1, 1):
        k.box(f"BigEnd{s}", (0.20, y1 - y0, 0.05), (cx + s * 0.91, (y0 + y1) / 2, cz), "surface")

    s2, s3 = (0, 1, 0), (0, 0, 1)
    # Laser light down the fiber, breaking up the lens.
    k.show(k.arrow("LaserFeed", (6.72, -0.30, 1.50), (5.75, -0.30, 1.50), "teal", 0.04), s2)
    for i, a in enumerate((190, 245)):
        d = (math.cos(math.radians(a)), math.sin(math.radians(a)))
        k.show(k.arrow(f"LaserTip{i}", (1.10 + 0.03 * d[0], -0.18, 0.0 + 0.03 * d[1]), (1.10 + 0.30 * d[0], -0.18, 0.38 * d[1]), "teal", 0.024), s2)
    k.show(k.rod("BigLight", (cx, y0 - 0.09, cz), (cx, y0 - 0.06, cz), 0.42, "teal", seg=48), s2)

    # Lens fragments, drawn far larger than the patent's 0.1 mm so they can be seen.
    bits = [(1.02, 0.44), (1.14, 0.38), (0.90, 0.30), (1.02, 0.26), (0.86, 0.10), (0.98, 0.10), (0.84, -0.12), (1.22, -0.06),
            (1.20, -0.22), (0.92, -0.30), (1.04, -0.36), (1.14, -0.40), (1.02, -0.50), (1.18, 0.20)]
    keep = {8: (1.24, -0.06), 7: (1.30, 0.06), 13: (1.36, 0.16)}
    for i, (x, z) in enumerate(bits):
        b = k.ball(f"Fragment{i}", 0.052, (x, -0.07, z), "sand", squash=(1, 0.8, 0.8))
        k.show(b, (0, 1, 1 if i in keep else 0))
        end = keep.get(i, (1.36, 0.16))
        k.animate(b, "location", [(x, -0.07, z), (x, -0.07, z), (end[0], -0.10, end[1])])

    # Liquid in through sleeve 30; fragments out through sleeve 32.
    k.show(k.arrow("LiquidFeed", (6.25, -0.30, 2.40), (6.25, -0.30, 1.75), "teal", 0.04), s3)
    k.show(k.arrow("Suction", (6.25, -0.30, 1.28), (6.25, -0.30, 0.62), "teal", 0.04), s3)
    for i, (a, b) in enumerate((((1.10, 0.16), (0.90, 0.42)), ((0.98, 0.02), (0.82, 0.10)), ((0.98, -0.10), (0.94, -0.42)))):
        k.show(k.arrow(f"Liquid{i}", (a[0], -0.16, a[1]), (b[0], -0.16, b[1]), "teal", 0.018), s3)
    for i, a in enumerate((205, 235, 305, 335)):
        x, z = cx + 0.885 * math.cos(math.radians(a)), cz + 0.885 * math.sin(math.radians(a))
        k.show(k.ball(f"BigFragment{i}", 0.06, (x, y0 + 0.05, z), "sand"), s3)
    k.camera(az=10, el=12, margin=0.03)


run(__file__, build, steps=("line-in-place", "laser-on", "wash-and-draw"))
