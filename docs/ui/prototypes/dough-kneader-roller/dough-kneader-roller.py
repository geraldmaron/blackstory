"""Illustrative schematic of Judy W. Reed's dough kneader and roller, US patent 305,474, Sept. 23, 1884.

Fig. 2 section with the near end of the case removed: hopper D, cover H, corrugated rolls B' (fixed) and
B (movable), plain rollers G' and G, regulating screw C, belt e, receptacle E.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from bs_invention_kit import run

NEAR, FAR = -1.40, 1.40  # ends of the rolls
ZR, ZG = 2.31, 1.56
OUT, ROOT, LOBES = 0.52, 0.37, 9
CLOSED, SHIFT = 0.95, 0.15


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


def grow(ob, fn):
    """Scale by a per-frame function and drop the object from the render while it is flat."""
    for fr in range(1, 74):
        s = fn(clock(fr))
        ob.scale = tuple(max(0.001, v) for v in s)
        ob.hide_render = min(s) < 0.02
        ob.keyframe_insert(data_path="scale", frame=fr)
        ob.keyframe_insert(data_path="hide_render", frame=fr)


def turn(t):
    """Crank angle: still while the screw closes the rolls, then turning."""
    return math.radians(80 * max(0, min(1, (t - 0.4) / 0.6)) + 160 * max(0, t - 1))


def close(t):
    return SHIFT * (1 - min(1, t / 0.4))


def corrugated(k, name, parent, phase):
    out = []
    for i in range(LOBES * 12):
        a = 2 * math.pi * i / (LOBES * 12)
        r = (OUT + ROOT) / 2 + (OUT - ROOT) / 2 * max(-1, min(1, 1.35 * math.cos(LOBES * a)))
        out.append((r * math.cos(a + phase), r * math.sin(a + phase)))
    k.prism(name, out, FAR - NEAR, "stone", "Y", 0, parent)


def build(k):
    # Case: far end, front (left) with door F, back (right). The near end is removed.
    far = FAR + 0.10
    L, yc = far - NEAR + 0.12, (far + NEAR - 0.12) / 2
    k.box("FarEnd", (2.55, 0.12, 2.06), (0.745, far + 0.06, 2.05), "wood")
    k.box("FrontUpperA1", (0.18, L, 0.75), (-0.62, yc, 2.705), "wood")
    k.box("DoorF", (0.18, L, 1.28), (-0.62, yc, 1.675), "case")
    k.box("BackA", (0.20, L, 1.96), (2.07, yc, 2.05), "wood")
    k.box("HookD2", (0.05, 0.10, 0.30), (-0.735, NEAR + 0.2, 2.31), "dark")
    k.rod("HingeD1", (2.20, NEAR + 0.1, 2.62), (2.20, FAR - 0.1, 2.62), 0.035, "dark")

    # Base with receptacle E
    for nm, x in (("Front", -0.66), ("Back", 2.08)):
        k.box(f"Rim{nm}", (0.36, L, 0.31), (x, yc, 0.865), "wood")
    k.box("RimFar", (3.10, 0.24, 0.31), (0.71, far + 0.1, 0.865), "wood")
    k.prism("FootG2", [(-1.25, 0), (-1.25, 0.06), (-1.0, 0.22), (-0.8, 0.70), (2.2, 0.70), (2.4, 0.22), (2.65, 0.06), (2.65, 0)],
            0.22, "wood", "Y", far + 0.1)
    tray = [(-0.48, 0.98), (-0.10, 0.50), (0.35, 0.24), (0.72, 0.17), (1.15, 0.38), (1.90, 0.98)]
    under = [(x, z - 0.06) for x, z in tray]
    n = len(tray)
    verts = [(x, y, z) for y in (NEAR - 0.12, far) for ring in (tray, under) for x, z in ring]
    faces = []
    for i in range(n - 1):
        faces += [(i, i + 1, 2 * n + i + 1, 2 * n + i), (n + i, n + i + 1, 3 * n + i + 1, 3 * n + i),
                  (i, i + 1, n + i + 1, n + i), (2 * n + i, 2 * n + i + 1, 3 * n + i + 1, 3 * n + i)]
    faces += [(0, n, 3 * n, 2 * n), (n - 1, 2 * n - 1, 4 * n - 1, 3 * n - 1)]
    k.mesh("ReceptacleE", verts, faces, "surface")
    k.box("Table", (4.6, L + 0.9, 0.04), (0.71, yc + 0.1, -0.02), "rule")

    # Hopper D: two sloping plates and a far plate
    k.prism("HopperFront", [(-0.53, 3.06), (-0.20, 3.06), (0.08, 2.88), (0.08, 2.84), (-0.22, 3.00), (-0.53, 3.00)], L, "surface", "Y", yc)
    k.prism("HopperBack", [(1.97, 3.06), (1.45, 3.06), (0.98, 2.88), (0.98, 2.84), (1.47, 3.00), (1.97, 3.00)], L, "surface", "Y", yc)
    cover = k.empty("CoverH", (0, 0, 0))
    k.box("CoverH1", (2.98, L + 0.06, 0.11), (0.71, yc, 3.135), "wood", cover)
    drive(cover, "location", lambda t: (1.32 * (1 - min(1, t / 0.4)), 0, 0))

    # Fixed corrugated roll B' with the crank
    b1 = k.empty("RollB1", (0, 0, ZR))
    corrugated(k, "RollB1Body", b1, 0)
    k.rod("AxleB1", (0, NEAR - 0.62, 0), (0, FAR + 0.05, 0), 0.10, "dark", parent=b1)
    k.box("CrankArm", (0.13, 0.07, 0.95), (0, NEAR - 0.58, 0.40), "support", b1)
    k.rod("CrankKnob", (0, NEAR - 0.62, 0.80), (0, NEAR - 1.0, 0.80), 0.09, "wood", r1=0.07, parent=b1)
    drive(b1, "rotation_euler", lambda t: (0, turn(t), 0))
    k.box("BearingB1", (0.62, 0.10, 0.24), (-0.23, NEAR - 0.07, ZR), "wood")

    # Movable bearing carrying roll B, hanger i and roller G; pushed by screw C through rubber plate f
    mv = k.empty("MovableBearing", (0, 0, 0))
    drive(mv, "location", lambda t: (close(t), 0, 0))
    b = k.empty("RollB", (CLOSED, 0, ZR), mv)
    corrugated(k, "RollBBody", b, math.pi + math.pi / LOBES)
    k.rod("AxleB", (0, NEAR - 0.40, 0), (0, FAR + 0.05, 0), 0.10, "dark", parent=b)
    drive(b, "rotation_euler", lambda t: (0, -turn(t), 0))
    k.box("BlockC1", (0.72, 0.13, 0.26), (CLOSED + 0.16, NEAR - 0.09, ZR), "copper", mv)
    k.box("RubberF", (0.06, 0.14, 0.27), (CLOSED + 0.55, NEAR - 0.09, ZR), "dark", mv)
    k.box("WayA", (0.62, 0.13, 0.09), (1.68, NEAR - 0.09, ZR - 0.18), "wood")
    screw = k.empty("ScrewC", (CLOSED + 0.58, NEAR - 0.09, ZR), mv)
    k.rod("ScrewStem", (0, 0, 0), (1.12, 0, 0), 0.055, "copper", parent=screw, seg=16)
    head = [((0.24 if i % 2 else 0.20) * math.cos(math.pi * i / 8), (0.24 if i % 2 else 0.20) * math.sin(math.pi * i / 8)) for i in range(16)]
    k.prism("ScrewHead", head, 0.09, "copper", "X", 1.14, screw)
    drive(screw, "rotation_euler", lambda t: (math.radians(420) * min(1, t / 0.4), 0, 0))

    # Plain rollers
    gx = 0.29
    rg = 0.195
    g1 = k.empty("RollerG1", (gx, 0, ZG))
    k.rod("RollerG1Body", (0, NEAR, 0), (0, FAR, 0), rg, "case", parent=g1)
    k.rod("AxleG1", (0, NEAR - 0.14, 0), (0, FAR + 0.05, 0), 0.07, "dark", parent=g1)
    k.box("BearingG1", (0.80, 0.08, 0.14), (-0.14, NEAR - 0.06, ZG), "wood")
    g = k.empty("RollerG", (gx + 2 * rg + 0.035, 0, ZG), mv)
    k.rod("RollerGBody", (0, NEAR, 0), (0, FAR, 0), rg, "case", parent=g)
    k.rod("AxleG", (0, NEAR - 0.40, 0), (0, FAR + 0.05, 0), 0.07, "dark", parent=g)
    drive(g1, "rotation_euler", lambda t: (0, 0.6 * turn(t), 0))
    drive(g, "rotation_euler", lambda t: (0, -0.6 * turn(t), 0))
    hx = gx + 2 * rg + 0.035
    k.box("HangerI", (0.17, 0.05, ZR - ZG + 0.12), (hx, NEAR - 0.19, (ZR + ZG) / 2 - 0.02), "support", mv)
    # Belt e over the axle of B and round roller G, just inside the hanger
    r0, r1, c0, c1 = 0.105, 0.20, (CLOSED, ZR), (hx, ZG)
    d = math.atan2(c1[1] - c0[1], c1[0] - c0[0])
    off = math.acos((r0 - r1) / math.dist(c0, c1))
    pts = [(c0[0] + r0 * math.cos(a), NEAR - 0.30, c0[1] + r0 * math.sin(a)) for a in (d + off + (2 * math.pi - 2 * off) * i / 14 for i in range(15))]
    pts += [(c1[0] + r1 * math.cos(a), NEAR - 0.30, c1[1] + r1 * math.sin(a)) for a in (d - off + 2 * off * i / 14 for i in range(15))]
    k.rod("BeltPulleyG", (hx, NEAR - 0.36, ZG), (hx, NEAR - 0.24, ZG), 0.18, "case", parent=mv)
    k.tube("BeltE", pts, 0.03, "dark", mv, seg=8, closed=True)

    # Dough: a charge in the hopper, a kneaded band between the corrugated rolls, a thin sheet below
    y0, y1 = NEAR + 0.12, FAR - 0.25
    mid, ln = (y0 + y1) / 2, y1 - y0
    top = k.empty("Charge", (0.52, mid, 2.70))
    # The charge sits on the rolls and between the hopper plates
    lump = [(-0.22, -0.02), (0.0, -0.14), (0.24, -0.02), (0.42, 0.17), (0.60, 0.26), (0.56, 0.31), (0.36, 0.34), (0.05, 0.355),
            (-0.28, 0.34), (-0.52, 0.31), (-0.56, 0.26), (-0.42, 0.17)]
    ob = k.prism("DoughCharge", lump, ln, "sand", "Y", 0, top)
    grow(ob, lambda t: (1, 1, 1 - 0.40 * min(1, max(0, t - 0.4) / 0.6) - 0.36 * max(0, t - 1)))
    # Wavy band following the lobes
    band = []
    for i in range(21):
        z = -0.62 * i / 20
        band.append((0.035 * math.sin(2 * math.pi * i / 10), z))
    w = [(x - 0.05, z) for x, z in band] + [(x + 0.05, z) for x, z in band[::-1]]
    kb = k.prism("DoughBand", w, ln, "sand", "Y", 0, k.empty("BandAt", (CLOSED / 2, mid, 2.62)))
    grow(kb, lambda t: (1, 1, min(1, max(0, t - 0.4) / 0.6)))
    sheet = [(-0.05, 0), (0.05, 0), (0.06, -0.3), (0.045, -0.42), (0.045, -0.50), (0.06, -0.9), (0.03, -1.16),
             (-0.01, -1.16), (0.02, -0.9), (0.015, -0.50), (0.015, -0.42), (0.0, -0.3)]
    ks = k.prism("DoughSheet", sheet, ln, "sand", "Y", 0, k.empty("SheetAt", (CLOSED / 2, mid, 2.0)))
    grow(ks, lambda t: (1, 1, min(1, max(0, t - 1) / 0.7)))
    # Ribbon folded in the receptacle
    fold = []
    path = [(0.10, 0.55), (0.95, 0.42), (1.15, 0.50), (0.95, 0.58), (0.05, 0.60), (-0.12, 0.68), (0.05, 0.75), (0.95, 0.68),
            (1.12, 0.75), (0.95, 0.83), (0.50, 0.82)]
    for i in range(len(path)):
        a, c = path[max(0, i - 1)], path[min(len(path) - 1, i + 1)]
        dx, dz = c[0] - a[0], c[1] - a[1]
        m = math.hypot(dx, dz)
        fold.append((path[i], (-dz / m * 0.025, dx / m * 0.025)))
    rib = [(p[0] + q[0], p[1] + q[1] - 0.36) for p, q in fold] + [(p[0] - q[0], p[1] - q[1] - 0.36) for p, q in fold[::-1]]
    kr = k.prism("DoughRibbon", rib, ln, "sand", "Y", 0, k.empty("RibbonAt", (0, mid, 0.36)))
    grow(kr, lambda t: (1, 1, max(0, (t - 1.65) / 0.35)))
    k.camera(az=22, el=16, margin=0.05)


run(__file__, build, steps=("filled", "rolls-closed", "rolled-sheet"))
