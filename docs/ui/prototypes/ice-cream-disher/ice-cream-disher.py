"""Illustrative schematic of Alfred L. Cralle's ice-cream mold and disher, US patent 576,395, Feb. 2, 1897.

Figs. 1 and 2: conical mold a (cut open) turning on rivet e; handle b with arm d, band g and fixed
blades f; handle b' with segmental rack h, meshing with rack k on the mold; spring l.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from bs_invention_kit import run
from mathutils import Vector

PIVOT = 2.43
R_MOLD, R_SECTOR = 1.25, 1.18  # pitch radii of racks k and h
SQUEEZE = math.radians(26)
MOUTH, APEX, H = 1.17, 0.22, 2.2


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


def cone_r(z):
    return MOUTH + (APEX - MOUTH) * z / H


def loft(k, name, stations, ink, parent):
    """Handle: (x, y, half width, half height) sections along x, at the height of the pivot."""
    n, verts, faces = 18, [], []
    for i, (x, y, w, h) in enumerate(stations):
        a, b = stations[max(0, i - 1)], stations[min(len(stations) - 1, i + 1)]
        d = Vector((b[0] - a[0], b[1] - a[1], 0)).normalized()
        side = Vector((-d.y, d.x, 0))
        for j in range(n):
            t = 2 * math.pi * j / n
            verts.append(Vector((x, y, 0)) + side * (w * math.cos(t)) + Vector((0, 0, h * math.sin(t))))
    for i in range(len(stations) - 1):
        for j in range(n):
            q = (j + 1) % n
            faces.append((i * n + j, i * n + q, (i + 1) * n + q, (i + 1) * n + j))
    faces += [tuple(range(n)), tuple((len(stations) - 1) * n + j for j in range(n))]
    return k.mesh(name, verts, faces, ink, parent)


def toothed(center, pitch, r_back, a0, a1, step, phase, sign):
    """Arc rack outline: toothed edge at the pitch radius, plain edge at r_back. Angles in degrees."""
    out, n = [], int((a1 - a0) / 0.5)
    for i in range(n + 1):
        a = math.radians(a0 + (a1 - a0) * i / n)
        u = ((a - math.radians(phase)) / step) % 1.0
        up = u < 0.24 or u > 0.76
        r = pitch + (0.045 if up else -0.045)
        out.append((center + r * math.cos(a), r * math.sin(a)))
    for i in range(n, -1, -6):
        a = math.radians(a0 + (a1 - a0) * i / n)
        out.append((center + r_back * math.cos(a), r_back * math.sin(a)))
    return out


def build(k):
    # Mold a with a wedge left out so the inside shows. It carries rack k and turns.
    mold = k.empty("MoldTurn", (0, 0, 0))
    verts, faces, n = [], [], 64
    lo, hi = 310, 560  # solid from 310 round to 200 degrees; the open wedge faces the reader
    for i in range(n + 1):
        a = math.radians(lo + (hi - lo) * i / n)
        for r, z in ((MOUTH, 0), (APEX, H), (APEX - 0.05, H), (MOUTH - 0.05, 0)):
            verts.append((r * math.cos(a), r * math.sin(a), z))
    for i in range(n):
        for j in range(4):
            q = (j + 1) % 4
            faces.append((4 * i + j, 4 * i + q, 4 * i + 4 + q, 4 * i + 4 + j))
    faces += [(0, 1, 2, 3), tuple(4 * n + j for j in range(4))]
    k.mesh("MoldA", verts, faces, "support", mold)
    k.rod("MoldCap", (0, 0, H - 0.03), (0, 0, H), APEX - 0.01, "support", parent=mold)
    step = 0.105
    k.prism("RackK", toothed(0, R_MOLD, MOUTH - 0.03, -48, 72, step / R_MOLD, 0, 1), 0.13, "stone", "Z", 0.11, mold)
    drive(mold, "rotation_euler", lambda t: (0, 0, -SQUEEZE * R_SECTOR / R_MOLD * min(1, t)))

    # Handle b: arm d to rivet e, band g, blades f. Fixed in this view.
    arm = [(-0.16, H + 0.03), (0.24, H + 0.03), (1.21, 0.36), (1.34, 0.27), (PIVOT + 0.15, 0.27),
           (PIVOT + 0.15, 0.34), (1.38, 0.34), (1.28, 0.41), (0.29, H + 0.10), (-0.16, H + 0.10)]
    k.prism("ArmD", arm, 0.24, "case", "Y")
    k.lathe("RivetE", [(0.10, 0), (0.09, 0.6), (0.04, 1)], (0, 0, H + 0.10), (0, 0, H + 0.19), "dark")
    k.shell("BandG", 1.19, 1.145, (0, 0, 0.21), (0, 0, 0.38), "case", seg=72)
    for ang in (90, 180, 270):
        a = math.radians(ang)
        path = [(0.02, H - 0.09), (cone_r(H - 0.09) - 0.09, H - 0.10)] + [(cone_r(z) - 0.075, z) for z in (1.6, 1.0, 0.5, 0.0)] + \
               [(MOUTH - 0.04, -0.06), (MOUTH + 0.03, -0.06), (MOUTH + 0.035, 0.0), (MOUTH + 0.035, 0.36)]
        nrm = []
        for i in range(len(path)):
            p, q = path[max(0, i - 1)], path[min(len(path) - 1, i + 1)]
            m = math.dist(p, q)
            nrm.append(((q[1] - p[1]) / m * 0.015, -(q[0] - p[0]) / m * 0.015))
        out = [(p[0] + d[0], p[1] + d[1]) for p, d in zip(path, nrm)] + [(p[0] - d[0], p[1] - d[1]) for p, d in zip(path[::-1], nrm[::-1])]
        e = k.empty(f"BladeAt{ang}", (0, 0, 0))
        k.prism(f"BladeF{ang}", out, 0.15, "copper", "Y", 0, e)
        e.rotation_euler = (0, 0, a)
    z = 0.12
    hb = k.empty("HandleBAt", (0, 0, z))
    loft(k, "HandleB", [(PIVOT - 0.10, 0.02, 0.11, 0.09), (2.75, 0.14, 0.12, 0.09), (3.25, 0.55, 0.11, 0.10), (3.7, 0.86, 0.13, 0.13),
                        (4.3, 1.10, 0.16, 0.17), (4.9, 1.14, 0.15, 0.17), (5.35, 1.02, 0.10, 0.12), (5.5, 0.96, 0.05, 0.06)], "wood", hb)
    k.rod("PivotC", (PIVOT, 0, -0.03), (PIVOT, 0, 0.40), 0.07, "dark")

    # Handle b' with segmental rack h, turning on the pivot
    lever = k.empty("LeverPivot", (PIVOT, 0, z))
    loft(k, "HandleB1", [(-0.05, -0.02, 0.10, 0.07), (0.35, -0.10, 0.10, 0.08), (0.85, -0.52, 0.11, 0.10), (1.3, -0.88, 0.13, 0.13),
                         (1.85, -1.14, 0.16, 0.17), (2.45, -1.18, 0.15, 0.17), (2.92, -1.04, 0.10, 0.12), (3.07, -0.98, 0.05, 0.06)], "wood", lever)
    k.prism("SectorH", toothed(0, R_SECTOR, R_SECTOR - 0.17, 127, 204, step / R_SECTOR, 180 + math.degrees(step / R_SECTOR / 2), 1),
            0.12, "stone", "Z", -0.01, lever)
    a = math.radians(199)
    k.prism("SectorArm", [(0.05, 0.08), (0.05, -0.08), (1.02 * math.cos(a), 1.02 * math.sin(a) - 0.09), (1.05 * math.cos(a), 1.02 * math.sin(a) + 0.08)],
            0.12, "stone", "Z", -0.01, lever)
    drive(lever, "rotation_euler", lambda t: (0, 0, SQUEEZE * min(1, t)))

    # Spring l: two legs of constant length from a loop to the two handles
    pa = Vector((4.05, 1.0, z))
    pb0 = Vector((4.05 - PIVOT, -1.03, 0))
    leg = 1.13

    def loop_at(t):
        r = SQUEEZE * min(1, t)
        pb = Vector((PIVOT + pb0.x * math.cos(r) - pb0.y * math.sin(r), pb0.x * math.sin(r) + pb0.y * math.cos(r), z))
        mid, d = (pa + pb) / 2, pa - pb
        out = Vector((-d.y, d.x, 0)).normalized()
        return mid + out * math.sqrt(leg**2 - (d.length / 2) ** 2), pb

    ring = k.empty("SpringLoop", (0, 0, 0))
    k.tube("SpringLoopL", [(0.13 * math.cos(2 * math.pi * i / 20) - 0.0, 0.13 * math.sin(2 * math.pi * i / 20), 0) for i in range(20)], 0.028, "dark", ring, closed=True)
    drive(ring, "location", lambda t: loop_at(t)[0])
    for s, pick in ((1, lambda t: pa), (-1, lambda t: loop_at(t)[1])):
        rod = k.rod(f"SpringLeg{s}", (0.12, 0, 0), (leg, 0, 0), 0.028, "dark", seg=10)
        pv = k.empty(f"SpringLegAt{s}", (0, 0, 0))
        rod.parent = pv
        drive(pv, "location", lambda t: loop_at(t)[0])

        def ang(t, pick=pick):
            d = pick(t) - loop_at(t)[0]
            return (0, 0, math.atan2(d.y, d.x))

        drive(pv, "rotation_euler", ang)

    # Ice cream, clear of the blades, and the plate it falls on
    plate = -2.35
    prof = [(cone_r(0) - 0.12, 0.0), (cone_r(0.5) - 0.11, 0.25), (cone_r(1.0) - 0.11, 0.5), (cone_r(1.5) - 0.11, 0.75), (cone_r(1.95) - 0.12, 0.97), (0.10, 1.0)]
    cream = k.lathe("IceCream", prof, (0, 0, 0), (0, 0, 2.0), "surface", seg=48)
    drive(cream, "location", lambda t: (0, 0, 0.03 + (plate + 0.09) * max(0, t - 1) ** 2))
    k.lathe("Plate", [(0.8, 0), (1.0, 0.25), (1.75, 0.85), (1.8, 1.0), (1.72, 1.0), (1.2, 0.45)], (0, 0, plate - 0.08), (0, 0, plate + 0.12), "rule", seg=56)
    k.camera(az=-14, el=30, margin=0.05)


run(__file__, build, steps=("filled", "squeezed", "released"))
