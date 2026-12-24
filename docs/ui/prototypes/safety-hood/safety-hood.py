"""Illustrative schematic of Garrett A. Morgan's breathing device, US patent 1,090,936, March 24, 1914.
Figs. 1 to 3: hood A, air tube B, exhaling tube C with mouthpiece D and upturned end E, opening G and
valve H. The hood stands on a plain display form. The lower end of the tubes (Fig. 3) is repeated,
enlarged, at right. Hood and air tube are cut open on the near side.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from bs_invention_kit import run


def revolve_z(k, name, loop, ink, end=180, seg=48):
    """Far half of a ring whose closed (r, z) section is revolved about a vertical axis."""
    n, v, f = len(loop), [], []
    for i in range(seg + 1):
        a = math.radians(end) * i / seg
        v += [(r * math.cos(a), r * math.sin(a), z) for r, z in loop]
    for i in range(seg):
        f += [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for j in range(n)]
    f += [tuple(range(n)), tuple(seg * n + j for j in reversed(range(n)))]
    return k.mesh(name, v, f, ink)


def trough(k, name, path, ro, ri, ink, seg=16):
    """Far half of a tube wall that follows (x, z) points in the plane y = 0."""
    v, f, m = [], [], 2 * (seg + 1)
    for i, (x, z) in enumerate(path):
        a, b = path[max(0, i - 1)], path[min(len(path) - 1, i + 1)]
        d = math.hypot(b[0] - a[0], b[1] - a[1])
        sx, sz = (b[1] - a[1]) / d, -(b[0] - a[0]) / d
        for r, order in ((ro, range(seg + 1)), (ri, range(seg, -1, -1))):
            for j in order:
                t = math.pi * j / seg
                v.append((x + r * math.cos(t) * sx, r * math.sin(t), z + r * math.cos(t) * sz))
    for i in range(len(path) - 1):
        f += [(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j) for j in range(m)]
    e = (len(path) - 1) * m
    for j in range(seg):
        q = (j, j + 1, m - 2 - j, m - 1 - j)
        f += [q, tuple(e + w for w in q)]
    return k.mesh(name, v, f, ink)


def smooth(p, n=10):
    p = [p[0]] + list(p) + [p[-1]]
    out = []
    for i in range(1, len(p) - 2):
        for j in range(n):
            t = j / n
            out.append(tuple(0.5 * (2 * p[i][c] + (p[i + 1][c] - p[i - 1][c]) * t
                                    + (2 * p[i - 1][c] - 5 * p[i][c] + 4 * p[i + 1][c] - p[i + 2][c]) * t * t
                                    + (3 * p[i][c] - p[i - 1][c] - 3 * p[i + 1][c] + p[i + 2][c]) * t**3) for c in range(2)))
    return out + [p[-1]]


def build(k):
    s1, s2, s3 = (1, 0, 0), (0, 1, 0), (0, 0, 1)
    k.box("Floor", (2.7, 1.9, 0.06), (-0.40, 0.2, -0.03), "rule")

    # Display form: base, post, plain bust and egg-shaped head with no features.
    k.rod("FormBase", (0.1, 0.2, 0), (0.1, 0.2, 0.08), 0.62, "support", seg=48)
    k.rod("FormPost", (0.1, 0.2, 0.08), (0.1, 0.2, 1.25), 0.07, "support")
    k.lathe("FormBust", [(0.42, 0), (0.60, 0.25), (0.62, 0.55), (0.40, 0.80), (0.20, 0.90), (0.19, 1.0)], (0.1, 0.2, 1.2), (0.1, 0.2, 2.45), "wood", seg=48)
    k.ball("FormHead", 0.5, (0.02, 0.2, 2.86), "wood", squash=(0.82, 0.72, 1.0))

    # Hood A with opening G at the top, gathered at the neck.
    out = smooth([(0.10, 3.72), (0.40, 3.62), (0.66, 3.30), (0.74, 2.90), (0.62, 2.45), (0.40, 2.12), (0.36, 2.00)], 6)
    inn = [(max(r - 0.045, 0.10), z - (0.045 if z > 3.3 else 0)) for r, z in out]
    # Three bands, so that the wall can be left open where air tube B joins the front.
    for n, hi, lo, end in (("Upper", 9, 2.72, 180), ("Mouth", 2.72, 2.24, 162), ("Neck", 2.24, 0, 180)):
        i = [j for j, p in enumerate(out) if lo <= p[1] <= hi]
        i = i + [i[-1] + 1] if lo else i
        revolve_z(k, f"HoodA{n}", [out[j] for j in i] + [inn[j] for j in reversed(i)], "case", end)
    revolve_z(k, "OpeningG", [(0.14, 3.70), (0.14, 3.82), (0.10, 3.82), (0.10, 3.66)], "dark")
    valve = k.empty("ValveLift", (0, 0, 3.83))
    k.lathe("ValveH", [(0.19, 0), (0.19, 0.6), (0.10, 1)], (0, 0, 0), (0, 0, 0.09), "dark", valve)
    k.animate(valve, "location", [(0, 0, 3.83), (0, 0, 3.96), (0, 0, 3.83)])

    # Air tube B from the lower front of the hood to near the floor; exhaling tube C inside it.
    b = smooth([(-0.56, 2.60), (-0.82, 2.10), (-0.98, 1.55), (-1.02, 0.95), (-1.02, 0.30)])
    trough(k, "AirTubeB", b, 0.20, 0.165, "case")
    c = smooth([(-0.40, 2.78), (-0.56, 2.80), (-0.70, 2.55), (-0.93, 2.10), (-1.09, 1.55), (-1.13, 0.95), (-1.13, 0.30)])
    hook = [(-1.065 + 0.065 * math.cos(t), 0.22 + 0.065 * math.sin(t)) for t in (math.pi + math.pi * j / 10 for j in range(11))]
    c += hook + [(-1.0, 0.42)]
    k.tube("ExhalingTubeC", [(x, 0.03, z) for x, z in c], 0.034, "copper", seg=12)
    k.rod("MouthpieceD", (-0.44, 0.03, 2.775), (-0.36, 0.05, 2.78), 0.07, "dark")

    # Fig. 3 enlarged: lower end of B and C, both cut open.
    X = 2.55
    big = [(X - 0.12, 3.45), (X - 0.10, 2.6), (X - 0.04, 1.7), (X, 0.95)]
    trough(k, "BigAirTubeB", smooth(big, 6), 0.80, 0.70, "case", 24)
    ctr = smooth([(X - 0.62, 3.45), (X - 0.60, 2.6), (X - 0.54, 1.7), (X - 0.50, 0.85)], 6)
    ctr += [(X - 0.25 - 0.25 * math.cos(t), 0.62 - 0.25 * math.sin(t)) for t in (math.pi * j / 12 for j in range(13))]
    ctr += [(X, 0.85), (X, 1.30)]
    trough(k, "BigExhalingTubeC", ctr, 0.17, 0.125, "copper", 16)

    # State 1: smoke has collected in the tube and hood.
    smoke = [(-1.0, 0.75), (-0.98, 1.15), (-0.92, 1.55), (-0.80, 1.95), (-0.62, 2.35), (-0.52, 3.05), (-0.35, 3.35), (0.40, 3.38), (0.02, 3.52)]
    for i, (x, z) in enumerate(smoke):
        o = k.ball(f"Smoke{i}", 0.075, (x, 0.02, z), "stone")
        k.show(o, (1, 0, 0))
    for i, (x, z) in enumerate(((X + 0.38, 1.35), (X - 0.1, 1.85), (X + 0.3, 2.15), (X, 2.6), (X + 0.35, 2.95), (X - 0.15, 3.2))):
        o = k.ball(f"BigSmoke{i}", 0.13, (x, 0.05, z), "stone")
        k.show(o, (1, 1, 0))
        k.animate(o, "location", [(x, 0.05, z), (x, 0.05, z + (0.75 if i < 3 else 0.35)), (x, 0.05, 3.6)])

    # State 2: breath goes down C, turns up at E and drives the foul air up B and out at G.
    k.show(k.arrow("BreathDown1", (X - 0.61, -0.02, 3.35), (X - 0.60, -0.02, 2.45), "teal", 0.04), s2)
    k.show(k.arrow("BreathDown2", (X - 0.58, -0.02, 2.2), (X - 0.52, -0.02, 1.1), "teal", 0.04), s2)
    k.show(k.arrow("BreathUp", (X, -0.02, 0.8), (X, -0.02, 1.85), "teal", 0.04), s2)
    k.show(k.arrow("DrawnIn", (X + 0.95, -0.02, 0.28), (X + 0.42, -0.02, 0.86), "water", 0.04), s2)
    k.show(k.arrow("UpB1", (-0.98, 0.0, 0.55), (-0.96, 0.0, 1.25), "teal", 0.028), (0, 1, 1))
    k.show(k.arrow("UpB2", (-0.90, 0.0, 1.45), (-0.70, 0.0, 2.15), "teal", 0.028), (0, 1, 1))
    k.show(k.arrow("UpHood", (-0.56, 0.0, 2.95), (-0.28, 0.0, 3.45), "teal", 0.028), (0, 1, 0))
    for i, (x, z) in enumerate(((-0.28, 4.02), (0.28, 4.06), (0.0, 4.22))):
        k.show(k.ball(f"SmokeOut{i}", 0.075, (x, 0, z), "stone"), s2)

    # State 3: fresh air from near the floor fills the tube and hood.
    for i, (x, z) in enumerate(((X + 0.36, 0.75), (X + 0.34, 1.75), (X + 0.24, 2.7))):
        k.show(k.arrow(f"Fresh{i}", (x, -0.02, z), (x - 0.02, -0.02, z + 0.75), "teal", 0.045), s3)
    k.show(k.arrow("FreshFloor", (-1.55, 0, 0.14), (-1.08, 0, 0.14), "teal", 0.028), s3)
    k.show(k.arrow("FreshHood", (-0.56, 0, 2.35), (-0.55, 0, 2.70), "teal", 0.028), s3)
    k.camera(az=8, el=12, margin=0.03)


run(__file__, build, steps=("smoke-in-tube", "breathe-out", "fresh-air"))
