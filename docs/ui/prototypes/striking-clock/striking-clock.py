"""Illustrative schematic for Benjamin Banneker's striking clock. NOT a reconstruction.

No drawing and no part of the clock survives. Accounts support three things only: a borrowed watch
as the model, wheels carved from wood, and a clock that struck the hours. Tooth counts, layout,
pins, hammer and bell below are generic and ours.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from bs_invention_kit import run  # first: it loads bpy
from mathutils import Matrix, Vector


def appear(ob, on=1, off=None):
    """Switch a part (and its children) on at one frame and off at another."""
    for part in (ob, *ob.children_recursive):
        keys = [(1, on > 1)] + ([(on, False)] if on > 1 else []) + ([(off, True)] if off else [])
        for frame, hidden in keys:
            part.hide_render = hidden
            part.keyframe_insert("hide_render", frame=frame)


def grow(k, ob, states, at=None, axis=None):
    """Like k.show, but about the point `at`, and never drawn while it stays at zero."""
    if at is not None:
        at = Vector(at)
        ob.data.transform(Matrix.Translation(ob.location - at))
        ob.location = at
    base = tuple(ob.scale)
    k.animate(ob, "scale", [tuple(c * max(0.001, s) if axis in (None, i) else c for i, c in enumerate(base)) for s in states])
    on = [s > 0.01 for s in states]
    for frame, seen in ((1, on[0]), (11, on[0] or on[1]), (30, on[1]), (45, on[1] or on[2]), (64, on[2])):
        ob.hide_render = not seen
        ob.keyframe_insert("hide_render", frame=frame)

M = 0.066  # tooth size: pitch diameter = M * teeth


def gear(k, name, teeth, thick, ink, parent, phase=0.0, y=0.0, spokes=0):
    """Toothed wheel in the XZ plane with a tooth centered at angle `phase` (radians)."""
    rp = M * teeth / 2
    pts = []
    for i in range(teeth):
        c = phase + 2 * math.pi * i / teeth
        for f, r in ((-0.27, rp - 0.6 * M), (-0.13, rp + 0.45 * M), (0.13, rp + 0.45 * M), (0.27, rp - 0.6 * M)):
            a = c + f * 2 * math.pi / teeth
            pts.append((r * math.cos(a), r * math.sin(a)))
    return k.prism(name, pts, thick, ink, "Y", y, parent)


def mate(theta, phase, n1, n2):
    """Phase of wheel 2 (n2 teeth), lying at angle theta from wheel 1, so that teeth meet gaps."""
    a = (theta - phase) * n1 / (2 * math.pi)
    return theta + math.pi - 2 * math.pi * (0.5 - a) / n2


def build(k):
    k.box("Base", (7.4, 1.5, 0.16), (1.3, 0.05, -0.08), "wood")
    k.box("BackBoard", (5.6, 0.12, 3.0), (1.75, 0.6, 1.5), "case")

    # -- The borrowed watch, opened. Drawn larger than life. ----------------
    wc = (-1.72, -0.25, 0.68)
    watch = k.empty("Watch", wc)
    watch.rotation_euler = (math.radians(-14), 0, 0)
    k.shell("WatchCase", 0.60, 0.53, (0, 0.12, 0), (0, -0.1, 0), "stone", parent=watch)
    k.rod("WatchPlate", (0, 0.12, 0), (0, 0.07, 0), 0.54, "rule", parent=watch)
    k.rod("WatchStem", (0, 0.01, 0.58), (0, 0.01, 0.72), 0.06, "stone", parent=watch)
    k.tube("WatchBow", [(0.12 * math.cos(a), 0.01, 0.82 + 0.12 * math.sin(a)) for a in (2 * math.pi * i / 24 for i in range(24))], 0.025, "stone", watch, closed=True)
    for i, (x, z, r) in enumerate(((-0.17, -0.12, 0.27), (0.2, -0.14, 0.13), (0.1, 0.2, 0.2))):
        pts = []
        t = int(r * 90)
        for j in range(t * 2):
            rr = r + (0.018 if j % 2 else -0.012)
            pts.append((x + rr * math.cos(math.pi * j / t), z + rr * math.sin(math.pi * j / t)))
        k.prism(f"WatchWheel{i}", pts, 0.03, "sand", "Y", 0.03 - 0.04 * i, watch)
        k.rod(f"WatchArbor{i}", (x, 0.07, z), (x, -0.08, z), 0.025, "dark", parent=watch)
    k.box("WatchRest", (0.8, 0.5, 0.1), (-1.72, -0.2, 0.05), "support")

    # -- Wooden wheels -----------------------------------------------------
    n1, p2, n2, p3 = 36, 10, 30, 10
    c1 = (0.28, 1.36)
    t12, t23 = math.radians(28), math.radians(-30)
    d12, d23 = M * (n1 + p2) / 2, M * (n2 + p3) / 2
    c2 = (c1[0] + d12 * math.cos(t12), c1[1] + d12 * math.sin(t12))
    c3 = (c2[0] + d23 * math.cos(t23), c2[1] + d23 * math.sin(t23))
    turn3 = (0, 0, -15)  # degrees clockwise seen from the front
    ratios = (p2 / n1 * p3 / n2, -p3 / n2, 1)
    phase1 = 0.0
    phase2 = mate(t12, phase1, n1, p2)
    phase2b = 0.05
    phase3 = mate(t23, phase2b, n2, p3)
    pivots = []
    for i, (c, ratio) in enumerate(zip((c1, c2, c3), ratios), 1):
        arbor = k.rod(f"Arbor{i}", (c[0], 0.54, c[1]), (c[0], -0.42, c[1]), 0.06, "dark")
        appear(arbor, 9 + 5 * i)
        pv = k.empty(f"Wheel{i}", (c[0], 0, c[1]))
        # Rotation about +Y carries +X toward -Z, so clockwise from the front is positive.
        k.animate(pv, "rotation_euler", [(0, math.radians(-a * ratio), 0) for a in turn3])
        pivots.append(pv)
    w1, w2, w3 = pivots
    carved = [
        gear(k, "GreatWheel", n1, 0.14, "wood", w1, phase1, -0.2),
        gear(k, "Pinion2", p2, 0.2, "sand", w2, phase2, -0.2),
        gear(k, "SecondWheel", n2, 0.14, "wood", w2, phase2b, 0.05),
        gear(k, "Pinion3", p3, 0.2, "sand", w3, phase3, 0.05),
        k.rod("PinWheel", (0, 0.4, 0), (0, 0.5, 0), 0.72, "wood", parent=w3),
    ]
    rp, a0 = 0.6, -20
    for i in range(8):
        a = math.radians(a0 + 45 * i)
        x, z = rp * math.cos(a), rp * math.sin(a)
        carved.append(k.rod(f"Pin{i}", (x, 0.42, z), (x, 0.18, z), 0.045, "sand", parent=w3))
    for ob, on in zip(carved, [14, 14, 19] + [24] * 10):
        appear(ob, on)
    # First state: plain discs, not yet cut with teeth, standing in front of the board.
    for i, (x, r) in enumerate(((-0.3, 0.55), (0.75, 0.46), (1.7, 0.36))):
        disc = k.rod(f"UncutDisc{i}", (x, -0.42, r), (x, -0.3, r), r, "wood")
        hub = k.rod(f"UncutDiscMark{i}", (x, -0.43, r), (x, -0.42, r), 0.05, "dark")
        appear(disc, off=14 + 5 * i)
        appear(hub, off=14 + 5 * i)

    # -- Hammer and bell ---------------------------------------------------
    pz, px = c3[1], c3[0] + 1.5
    pin = k.rod("HammerPivot", (px, 0.54, pz), (px, 0.16, pz), 0.05, "dark")
    appear(pin, 27)
    lever = k.empty("Hammer", (px, 0.29, pz))
    parts = [
        k.box("HammerTail", (1.0, 0.09, 0.06), (-0.5, 0, 0), "copper", lever),
        k.box("HammerArm", (0.62, 0.09, 0.06), (0.31, 0, 0), "copper", lever),
        k.rod("HammerHead", (0.62, 0, 0.12), (0.62, 0, -0.16), 0.1, "copper", parent=lever),
    ]
    bell_top = pz - 0.17
    bx = px + 0.62
    parts += [
        k.lathe("Bell", [(0.36, 0), (0.33, 0.12), (0.25, 0.6), (0.14, 0.92), (0.05, 1)], (bx, 0.29, bell_top - 0.42), (bx, 0.29, bell_top), "stone"),
        k.rod("BellPost", (bx, 0.29, 0), (bx, 0.29, bell_top - 0.36), 0.05, "dark"),
    ]
    for ob in parts:
        appear(ob, 27)
    lift = math.radians(-16.7)
    k.animate(lever, "rotation_euler", [(0, lift, 0), (0, lift, 0), (0, 0, 0)])
    # The pin carries the tail a little further, lets go, and the hammer falls at once.
    for frame, deg in ((52, -19.5), (56, 0.0)):
        lever.rotation_euler = (0, math.radians(deg), 0)
        lever.keyframe_insert("rotation_euler", frame=frame)
    for s, side in ((1, "R"), (-1, "L")):
        for j, r in enumerate((0.52, 0.68)):
            pts = [(bx + s * r * math.cos(a), 0.29, bell_top - 0.25 + r * math.sin(a)) for a in (math.radians(-32 + 64 * i / 12) for i in range(13))]
            wave = k.tube(f"Sound{side}{j}", pts, 0.022, "teal")
            appear(wave, 57 + 3 * j)
    k.camera(az=8, el=10, margin=0.04)


run(__file__, build, steps=("borrowed-watch", "wooden-wheels", "striking"))
