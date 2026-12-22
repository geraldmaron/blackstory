"""Illustrative schematic of Valerie L. Thomas's illusion transmitter, US patent 4,229,761,
October 21, 1980. Figs. 1(a) and 1(b), with ray paths worked out as in Figs. 2 and 3.

Distances d below are in focal lengths. The object stands at 3, beyond the center of curvature (2).
Its real image falls at 1.5, inverted, half size. At the far station the projector puts that
inverted image at 1.5, and the mirror returns an upright image at 3, twice the size.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from bs_invention_kit import run

F, X0, FLOOR = 0.82, 0.78, -1.45
ZO, ZI = 0.45, -0.225  # height of object and image above the axis; ZI = -ZO / 2


def ray(k, name, pts, states):
    """Light path with an arrowhead on the middle of each leg."""
    parts = [k.tube(name, pts, 0.02, "teal", seg=8)]
    for i, (a, b) in enumerate(zip(pts, pts[1:])):
        m = [a[j] + (b[j] - a[j]) * 0.55 for j in range(3)]
        e = [a[j] + (b[j] - a[j]) * (0.55 + 0.13 / math.dist(a, b)) for j in range(3)]
        parts.append(k.rod(f"{name}Head{i}", m, e, 0.055, "teal", r1=0.002, seg=12))
    for p in parts:
        k.cut(p, states)


def cube_edges(k, name, c, a, ink, r):
    h = a / 2
    parts = []
    for i in range(3):
        for u in (-h, h):
            for v in (-h, h):
                p, q = [0, 0, 0], [0, 0, 0]
                p[i], q[i] = -h, h
                p[(i + 1) % 3] = q[(i + 1) % 3] = u
                p[(i + 2) % 3] = q[(i + 2) % 3] = v
                parts.append(k.rod(f"{name}{i}{u > 0}{v > 0}", [c[j] + p[j] for j in range(3)], [c[j] + q[j] for j in range(3)], r, ink, seg=8))
    return parts


def station(k, tag, s):
    """s = -1: transmitting station, mirror facing left. s = +1: remote station, mirror facing right."""
    def X(d):
        return s * (X0 + F * d)

    k.box(f"Floor{tag}", (3.05, 1.5, 0.06), (X(1.58), 0.25, FLOOR - 0.03), "rule")
    rim = [i * 0.95 / 14 for i in range(1, 15)]
    prof = [(0.002, 0.0)] + [(r, r * r / (4 * F)) for r in rim] + [(r, r * r / (4 * F) - 0.07) for r in reversed(rim)] + [(0.002, -0.07)]
    k.lathe(f"Mirror{tag}", prof, (X(0), 0, 0), (X(0) + s, 0, 0), "surface", seg=64, arc=180, start=-90 * s)
    k.tube(f"MirrorEdge{tag}", [(X(0) + s * (z * z / (4 * F) - 0.035), -0.01, z) for z in (-0.95 + 0.05 * i for i in range(39))], 0.036, "stone", seg=8)
    k.box(f"MirrorPost{tag}", (0.10, 0.10, 1.2), (X(-0.02), 0.55, FLOOR + 0.60), "support")
    k.box(f"MirrorClip{tag}", (0.10, 0.30, 0.10), (X(-0.10), 0.55, -0.27), "support")
    k.rod(f"Axis{tag}", (X(0.02), 0, 0), (X(3.4), 0, 0), 0.007, "stone", seg=8)
    for n, d in (("F", 1.0), ("C", 2.0)):
        k.rod(f"Mark{n}{tag}", (X(d), 0, -0.05), (X(d), 0, 0.05), 0.010, "stone", seg=8)
    # Camera 13 or projector 24: lens at the image point, facing the mirror.
    k.box(f"Body{tag}", (0.55, 0.26, 0.24), (X(1.99), 0, ZI - 0.02), "stone")
    k.rod(f"Lens{tag}", (X(1.66), 0, ZI), (X(1.51), 0, ZI), 0.085, "dark")
    k.box(f"Processor{tag}", (0.78, 0.50, 0.40), (X(1.95), 0, FLOOR + 0.20), "case")
    k.rod(f"Post{tag}", (X(1.92), 0, FLOOR + 0.40), (X(1.92), 0, ZI - 0.14), 0.035, "support")
    k.box(f"Transceiver{tag}", (0.78, 0.50, 0.40), (X(0.42), -0.05, FLOOR + 0.20), "case")
    k.rod(f"Link{tag}", (X(0.89), -0.05, FLOOR + 0.2), (X(1.48), -0.05, FLOOR + 0.2), 0.03, "dark")
    ax = X(0.10)
    k.rod(f"Mast{tag}", (ax, -0.2, FLOOR + 0.4), (X(-0.45), -0.2, FLOOR + 0.85), 0.018, "dark", seg=10)
    tip = (X(-0.45), -0.2, FLOOR + 0.85)
    for j in (-1, 0, 1):
        k.rod(f"Antenna{tag}{j}", tip, (tip[0] + 0.12 * j, -0.2, tip[2] + 0.24), 0.014, "dark", seg=8)
    return X


def build(k):
    A, B = station(k, "A", -1), station(k, "B", 1)
    c = (A(3), 0, ZO)
    k.box("Object14", (0.44, 0.44, 0.44), c, "copper")
    k.rod("ObjectStand", (A(3), 0.0, FLOOR), (A(3), 0.0, ZO - 0.22), 0.03, "support")
    k.box("ObjectShelf", (0.5, 0.5, 0.03), (A(3), 0, ZO - 0.235), "support")

    def at(X, d, z):
        return (X(d + (z * z / (4 * F * F) if d == 0 else 0)), -0.02, z)

    s1, s2, s3 = (1, 0, 0), (0, 1, 0), (0, 0, 1)
    ray(k, "InParallel", [at(A, 2.73, ZO), at(A, 0, ZO), at(A, 1.5, ZI)], s1)
    ray(k, "InFocus", [at(A, 2.73, ZO * 1.73 / 2), at(A, 0, ZI), at(A, 1.5, ZI)], s1)
    ray(k, "OutParallel", [at(B, 1.5, ZI), at(B, 0, ZI), at(B, 3, ZO)], s3)
    ray(k, "OutFocus", [at(B, 1.5, ZI), at(B, 0, ZO), at(B, 3, ZO)], s3)

    for e in cube_edges(k, "Illusion23", (B(3), 0, ZO), 0.44, "copper", 0.014):
        k.cut(e, s3)

    # Signal: down cable 15, across 17, through the air, across 27, up to the projector.
    z = FLOOR + 0.2
    for n, a, b in (("Down", (A(1.92), -0.12, -0.42), (A(1.92), -0.12, -0.98)), ("Across", (A(1.47), -0.33, z), (A(0.90), -0.33, z)),
                    ("AcrossB", (B(0.90), -0.33, z), (B(1.47), -0.33, z)), ("Up", (B(1.92), -0.12, -0.98), (B(1.92), -0.12, -0.42))):
        k.cut(k.arrow("Signal" + n, a, b, "teal", 0.03), s2)
    for i, r in enumerate((0.18, 0.36, 0.54)):
        cx, cz = A(-0.45), FLOOR + 1.0
        w = k.tube(f"Wave{i}", [(cx + r * math.cos(t), -0.2, cz + r * math.sin(t)) for t in (math.radians(-32 + 8 * j) for j in range(9))], 0.02, "teal", seg=8)
        k.cut(w, s2)
    k.camera(az=0, el=14, margin=0.02)


run(__file__, build, steps=("capture", "transmit", "illusion"))
