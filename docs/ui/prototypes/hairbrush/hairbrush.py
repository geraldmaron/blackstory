"""Illustrative schematic of Lyda D. Newman's brush, US patent 614,335, November 15, 1898.

Figs. 1 to 3, shown bristles up as in the inverted plan of Fig. 2: back A with handle B and recess A',
bristle-holder C (bars C', cross-bars C2 and C3) hooked by shoulder C4 under flange A2, held by bolt E.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from bs_invention_kit import run

W = 0.92  # half width of the head
TOP = 0.40  # front face of the back
SEAT = 0.25  # underside of the bristle-holder; the air chamber lies between 0.08 and here


def clock(fr):
    """0, 1, 2 during the three holds, eased between them."""
    for a, b, s in ((10, 30, 0), (44, 64, 1)):
        if fr <= a:
            return s
        if fr < b:
            u = (fr - a) / (b - a)
            return s + u * u * (3 - 2 * u)
    return 2


def drive(ob, path, fn):
    for fr in range(1, 74):
        setattr(ob, path, fn(clock(fr)))
        ob.keyframe_insert(data_path=path, frame=fr)


def handle(k):
    # x, half width, half thickness, center height: outline of Fig. 2, profile of Fig. 1
    stations = [(-3.45, 0.10, 0.06, 0.24), (-3.38, 0.26, 0.12, 0.23), (-3.2, 0.38, 0.16, 0.22), (-2.8, 0.46, 0.18, 0.21),
                (-2.3, 0.43, 0.17, 0.20), (-1.7, 0.33, 0.15, 0.20), (-1.2, 0.25, 0.15, 0.20), (-0.75, 0.21, 0.19, 0.20)]
    n, verts, faces = 24, [], []
    for x, hy, hz, zc in stations:
        for j in range(n):
            a = 2 * math.pi * j / n
            verts.append((x, hy * math.cos(a), zc + hz * math.sin(a)))
    for i in range(len(stations) - 1):
        for j in range(n):
            q = (j + 1) % n
            faces.append((i * n + j, i * n + q, (i + 1) * n + q, (i + 1) * n + j))
    faces += [tuple(range(n)), tuple((len(stations) - 1) * n + j for j in range(n))]
    k.mesh("HandleB", verts, faces, "wood")


def tufts(k, y, parent, ox):
    verts, faces, n = [], [], 7
    for i in range(14):
        x = 0.20 + i * 0.172 - ox
        b = len(verts)
        for z, r in ((TOP - SEAT, 0.030), (0.62, 0.066)):
            verts += [(x + r * math.cos(2 * math.pi * j / n), y + r * math.sin(2 * math.pi * j / n), z) for j in range(n)]
        faces += [(b + j, b + (j + 1) % n, b + n + (j + 1) % n, b + n + j) for j in range(n)]
        faces += [tuple(b + n + j for j in range(n))]
    k.mesh(f"BristlesD{y:.2f}", verts, faces, "stone", parent)


def build(k):
    handle(k)
    flare = [(-0.75, 0.21), (-0.5, 0.26), (-0.32, 0.40), (-0.2, 0.62), (-0.1, 0.82), (0, W)]
    lower = [(x, -y) for x, y in flare]
    k.prism("NeckLower", lower + flare[::-1], 0.30, "wood", "Z", 0.15)
    # Upper layer of the neck with the T-shaped way for bolt E. The face that covers the bolt is left off.
    way = [(0, 0.27), (-0.32, 0.27), (-0.32, 0.10), (-0.72, 0.10), (-0.72, -0.10), (-0.32, -0.10), (-0.32, -0.27), (0, -0.27)]
    k.prism("NeckUpper", lower + way[::-1] + flare[::-1], TOP - 0.30, "wood", "Z", (TOP + 0.30) / 2)
    k.box("BackA", (2.70, 2 * W, 0.08), (1.35, 0, 0.04), "wood")
    k.box("BackEnd", (0.09, 2 * W, TOP), (2.655, 0, TOP / 2), "wood")
    k.box("FlangeA2", (0.11, 2 * W, 0.06), (2.555, 0, TOP - 0.03), "wood")

    # Bristle-holder, pivoted for the drawing at its hooked outer edge
    ox = 2.59
    hold = k.empty("HolderPivot", (ox, 0, SEAT))
    h = TOP - SEAT
    for j in range(6):
        y0 = -0.80 + j * 0.32
        side = []
        for i in range(14 * 8 + 1):
            u = i / 8
            side.append((0.10 + u * 0.172 - ox, 0.085 + 0.032 * abs(math.sin(math.pi * u))))
        out = [(x, y0 - d) for x, d in side] + [(x, y0 + d) for x, d in side[::-1]]
        k.prism(f"BarC{j + 1}", out, h, "surface", "Z", h / 2, hold)
        tufts(k, y0, hold, ox)
    # Cross-bar C2: full width, cut down in the middle so the bolt can lie over the lower part
    k.box("CrossBarC2", (0.12, 2 * W, 0.05), (0.07 - ox, 0, 0.025), "surface", hold)
    for s in (-1, 1):
        k.box(f"CrossBarC2Side{s}", (0.12, W - 0.27, h - 0.05), (0.07 - ox, s * (W + 0.27) / 2, (h + 0.05) / 2), "surface", hold)
    k.box("CrossBarC3", (0.06, 2 * W, h), (2.46 - ox, 0, h / 2), "surface", hold)
    k.box("ShoulderC4", (0.10, 2 * W, 0.07), (2.54 - ox, 0, 0.035), "surface", hold)

    bolt = k.empty("BoltSlide", (0, 0, 0))
    k.box("BoltE", (0.20, 0.50, 0.09), (0.02, 0, 0.35), "copper", bolt)
    k.box("BoltTail", (0.36, 0.18, 0.09), (-0.26, 0, 0.35), "copper", bolt)
    k.rod("ButtonPinF", (-0.36, 0, -0.03), (-0.36, 0, 0.31), 0.06, "copper", parent=bolt)
    drive(bolt, "location", lambda t: (-0.24 * min(1, t / 0.5), 0, 0))

    # Slide the bolt, tip the inner end up, draw the shoulder from under the flange, then lift clear.
    def lift(t):
        a = min(1, max(0, (t - 0.5) / 0.5))
        u = max(0.0, t - 1)
        b, c = min(1, u / 0.25), max(0, (u - 0.25) / 0.75)
        return math.radians(12 * a + 14 * c), -0.13 * b - 0.10 * c, 0.03 * b + 1.05 * c

    drive(hold, "rotation_euler", lambda t: (0, lift(t)[0], 0))
    drive(hold, "location", lambda t: (ox + lift(t)[1], 0, SEAT + lift(t)[2]))

    for i, (x, y) in enumerate([(0.5, -0.5), (0.9, 0.1), (1.3, -0.35), (1.75, 0.3), (2.05, -0.55), (1.6, -0.7), (0.7, 0.5)]):
        k.ball(f"Dust{i}", 0.035, (x, y, 0.10), "dark", squash=(1.5, 1, 0.7))
    for i, x in enumerate((0.75, 1.65)):
        a = k.arrow(f"Air{i}", (x, -1.75, 0.165), (x, -1.02, 0.165), "teal", 0.028)
        k.show(a, (1, 0, 0))
    k.show(k.arrow("Blow", (1.2, -1.75, 0.17), (1.2, 0.55, 0.17), "teal", 0.035), (0, 0, 1))
    k.camera(az=-24, el=42)


run(__file__, build, steps=("bolted", "unbolted", "lifted-out"))
