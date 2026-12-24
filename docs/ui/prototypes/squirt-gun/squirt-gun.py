"""Illustrative schematic of Lonnie G. Johnson's squirt gun, US patent 4,591,071, May 27, 1986.

Figs. 1, 3, 4 and 5, near half removed: body 1, cap 3, air reservoir 7, barrel 9, grip 10 with cylinder 12
sliding on hollow piston 13, check valve 16, trigger 29, control valve 28, impeller 34, conduit 36, nozzle 40.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from bs_invention_kit import run
from mathutils import Vector

DEEP = 0.30
ZB, ZP = 1.185, 0.55  # center heights of barrel and pump
PISTON_END = 3.25
STROKE = 1.30
IMP = (0.55, 0.55)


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


def visible(ob, fn):
    for fr in range(1, 74):
        ob.hide_render = not fn(clock(fr))
        ob.keyframe_insert(data_path="hide_render", frame=fr)


def wall(k, name, chain, ink, t=0.045, closed=False, depth=DEEP, parent=None):
    """Upright wall along a chain of (x, z) points, from the cut plane back. It thickens to the right of travel."""
    pts = [Vector(p) for p in chain]
    n = len(pts)
    inner = []
    for i, p in enumerate(pts):
        a = (p - pts[i - 1]).normalized() if (i or closed) else None
        b = (pts[(i + 1) % n] - p).normalized() if (i < n - 1 or closed) else None
        a, b = a or b, b or a
        m = Vector((a.y + b.y, -a.x - b.x))
        m = m / max(0.6, m.dot(Vector((a.y, -a.x))))
        inner.append(p + m * t)
    verts = [(p.x, y, p.y) for y in (0, depth) for ring in (pts, inner) for p in ring]
    faces = []
    for i in range(n if closed else n - 1):
        q = (i + 1) % n
        faces += [(i, q, n + q, n + i), (2 * n + i, 2 * n + q, 3 * n + q, 3 * n + i),
                  (i, q, 2 * n + q, 2 * n + i), (n + i, n + q, 3 * n + q, 3 * n + i)]
    if not closed:
        faces += [(0, n, 3 * n, 2 * n), (n - 1, 2 * n - 1, 4 * n - 1, 3 * n - 1)]
    return k.mesh(name, verts, faces, ink, parent)


def half_x(k, name, ro, ri, x0, x1, z, ink, parent=None):
    """Far half of a tube along x."""
    return k.shell(name, ro, ri, (x0, 0, z), (x1, 0, z), ink, arc=180, start=-90, parent=parent)


def half_z(k, name, ro, ri, x, z0, z1, ink):
    return k.shell(name, ro, ri, (x, 0, z0), (x, 0, z1), ink, arc=180, start=180)


HANDLE = [(-0.42, 0.04), (-0.32, -0.18), (-0.67, -1.15), (0.0, -1.40), (0.14, -1.12), (0.11, -0.88), (0.27, -0.64), (0.26, -0.42), (0.40, -0.24)]


def build(k):
    # Body 1 with the rear step, handle and far wall
    body = [(1.15, 1.455), (-2.38, 1.455), (-2.38, 0.92), (-2.12, 0.92), (-2.12, 0.04)] + HANDLE + [(0.40, 0.04), (1.15, 0.04)]
    k.prism("BodyFar", body, 0.03, "surface", "Y", DEEP + 0.015)
    # Walls run anticlockwise in the picture, so they thicken outward
    wall(k, "WallTopFront", [(1.15, 1.455), (0.17, 1.455)], "case")
    wall(k, "WallRear", [(-0.23, 1.455), (-2.38, 1.455), (-2.38, 0.92), (-2.12, 0.92), (-2.12, 0.04)] + HANDLE + [(0.40, -0.16)], "case")
    wall(k, "WallLowFront", [(0.40, -0.02), (0.40, 0.04), (1.15, 0.04), (1.15, 0.40)], "case")
    wall(k, "WallMidFront", [(1.15, 0.70), (1.15, 0.915)], "case")

    # Fill port 2 with cap 3
    k.rod("Port2", (-2.0, 0.15, 1.50), (-2.0, 0.15, 1.60), 0.20, "support")
    k.rod("Cap3", (-2.0, 0.15, 1.60), (-2.0, 0.15, 1.80), 0.30, "stone")

    # Air reservoir 7, shaped like a scope, on two hollow posts
    scope = [(-1.12, 2.30), (-0.90, 1.88), (2.40, 1.88), (2.60, 2.30)]
    k.prism("Reservoir7Far", scope, 0.03, "surface", "Y", DEEP + 0.015)
    wall(k, "Reservoir7Left", [(2.60, 2.30), (-1.12, 2.30), (-0.90, 1.88), (-0.17, 1.88)], "case")
    wall(k, "Reservoir7Mid", [(0.23, 1.88), (2.40, 1.88), (2.60, 2.30)], "case")
    k.shell("Post0", 0.225, 0.185, (-0.03, 0, 1.44), (0.03, 0, 1.90), "case", arc=180, start=180)
    k.rod("Post1", (1.50, 0.12, 1.42), (1.58, 0.12, 1.85), 0.17, "case")

    # Barrel 9 with conduit 36 and nozzle 40
    half_x(k, "Barrel9", 0.27, 0.235, 1.15, 5.0, ZB, "case")
    k.rod("BarrelEnd", (5.0, 0, ZB), (5.05, 0, ZB), 0.31, "support")
    k.lathe("Nozzle40", [(0.10, 0), (0.05, 1)], (5.05, 0, ZB), (5.17, 0, ZB), "dark")
    half_x(k, "Conduit36", 0.085, 0.06, 0.24, 5.0, ZB, "stone")
    half_z(k, "Conduit36Riser", 0.085, 0.06, 0.30, 0.90, ZB, "stone")

    # Control valve 28, conduit 32 and impeller 34 in its passage
    half_z(k, "Conduit32", 0.075, 0.05, -0.09, -1.18, -0.24, "stone")
    wall(k, "Valve28", [(-0.14, -0.26), (-0.18, -0.26), (-0.18, 0.06), (0.10, 0.06), (0.10, 0.0), (0.18, 0.0)][::-1], "stone", 0.025, depth=0.14)
    wall(k, "Valve28Low", [(-0.04, -0.26), (0.10, -0.26), (0.10, -0.18), (0.40, -0.18)], "stone", 0.025, depth=0.14)
    half_z(k, "ValveOutlet", 0.075, 0.05, 0.24, 0.0, 0.24, "stone")
    ring = lambda a0, a1: [(IMP[0] + 0.46 * math.cos(a), IMP[1] + 0.46 * math.sin(a)) for a in (math.radians(a0 + (a1 - a0) * i / 24) for i in range(25))]
    wall(k, "ImpellerHousing", ring(242, 472), "stone", 0.03, depth=0.16)
    wall(k, "ImpellerHousingLeft", ring(134, 214), "stone", 0.03, depth=0.16)
    imp = k.empty("ImpellerAxis", (IMP[0], 0.09, IMP[1]))
    k.rod("ImpellerHub", (0, -0.08, 0), (0, 0.06, 0), 0.09, "dark", parent=imp)
    for i in range(8):
        a0 = 2 * math.pi * i / 8
        arc = [(0.09 + 0.31 * u, 0.75 * u * u) for u in (j / 7 for j in range(8))]
        pts = [(r * math.cos(a0 - b), r * math.sin(a0 - b)) for r, b in arc]
        out = [(x * 1.0 + 0.012 * math.sin(a0), z - 0.012 * math.cos(a0)) for x, z in pts]
        out += [(x - 0.012 * math.sin(a0), z + 0.012 * math.cos(a0)) for x, z in pts[::-1]]
        k.prism(f"ImpellerVane{i}", out, 0.12, "support", "Y", -0.01, imp)
    drive(imp, "rotation_euler", lambda t: (0, math.radians(400) * max(0, t - 1.35) / 0.65, 0))

    # Trigger 29 on valve shaft 27, held shut by spring 57
    pull = lambda t: -0.13 * min(1, max(0, t - 1) / 0.35)
    trig = k.empty("Trigger", (0, 0, 0))
    k.rod("ValveDisk", (0.06, 0.02, -0.09), (0.095, 0.02, -0.09), 0.085, "dark", parent=trig)
    k.rod("Shaft27", (0.09, 0.02, -0.09), (0.72, 0.02, -0.09), 0.022, "dark", parent=trig, seg=12)
    tr = [(0.70, 0.02), (0.76, 0.02), (0.74, -0.12), (0.76, -0.24), (0.84, -0.36), (0.80, -0.38), (0.71, -0.26), (0.68, -0.12)]
    k.prism("Trigger29", tr, 0.14, "copper", "Y", 0.03, trig)
    drive(trig, "location", lambda t: (pull(t), 0, 0))
    spring = k.coil("Spring57", (0, 0, 0), (0.235, 0, 0), 0.055, 5, 0.010, "surface", k.empty("SpringAt", (-0.175, 0.03, -0.09)))
    drive(spring, "scale", lambda t: ((0.235 + pull(t)) / 0.235, 1, 1))
    wall(k, "Guard", [(1.08, 0.04), (0.98, -0.42), (0.24, -0.44)][::-1], "case", 0.04, depth=0.16)

    # Pump: hollow piston 13 fixed to the body; cylinder 12 and grip 10 slide together
    half_x(k, "Piston13", 0.15, 0.12, 1.15, PISTON_END, ZP, "case")
    k.shell("PistonSeat", 0.15, 0.07, (PISTON_END - 0.03, 0, ZP), (PISTON_END, 0, ZP), "case", arc=180, start=-90)
    k.lathe("Seal19", [(0.15, 0), (0.185, 1), (0.165, 1), (0.13, 0)], (PISTON_END, 0, ZP), (PISTON_END + 0.10, 0, ZP), "dark", arc=180, start=-90)
    crack = lambda t: -0.07 * max(0, 1 - abs(t - 0.9) / 0.35)
    chk = k.empty("CheckValve", (0, 0, 0))
    k.rod("CheckValve16", (PISTON_END - 0.06, 0.0, ZP), (PISTON_END - 0.03, 0.0, ZP), 0.09, "dark", parent=chk)
    k.rod("CheckStem", (PISTON_END - 0.40, 0.0, ZP), (PISTON_END - 0.06, 0.0, ZP), 0.02, "dark", parent=chk, seg=10)
    drive(chk, "location", lambda t: (crack(t), 0, 0))
    k.box("CheckGuide", (0.05, 0.10, 0.20), (PISTON_END - 0.32, 0.05, ZP), "stone")
    cs = k.coil("Spring18", (0, 0, 0), (0.235, 0, 0), 0.06, 4, 0.010, "surface", k.empty("Spring18At", (PISTON_END - 0.295, 0, ZP)))
    drive(cs, "scale", lambda t: ((0.235 + crack(t)) / 0.235, 1, 1))

    pump = k.empty("Pump", (0, 0, 0))
    half_x(k, "Cylinder12", 0.225, 0.19, 2.72, 5.05, ZP, "copper", pump)
    k.shell("CylinderEnd", 0.225, 0.0001, (5.02, 0, ZP), (5.05, 0, ZP), "copper", arc=180, start=-90, parent=pump)
    for i, x in enumerate((3.55, 4.45)):
        k.shell(f"Grip10Band{i}", 0.35, 0.28, (x, 0, ZB), (x + 0.09, 0, ZB), "copper", parent=pump)
        k.box(f"Grip10Strap{i}", (0.09, 0.10, 0.12), (x + 0.045, 0.10, 0.83), "copper", pump)
    half_x(k, "Grip10", 0.35, 0.28, 3.55, 4.54, ZB, "copper", pump)
    hand = lambda t: -STROKE * min(1, t)
    drive(pump, "location", lambda t: (hand(t), 0, 0))

    # Water: held behind the working parts, its level falling as the gun shoots
    pool = [(-2.09, 0.36), (-2.09, 0.07), (-0.43, 0.07), (-0.29, -0.18), (-0.63, -1.13), (-0.01, -1.36), (0.11, -1.12), (0.08, -0.88),
            (0.24, -0.64), (0.23, -0.42), (0.37, -0.24), (0.37, 0.07), (1.12, 0.07), (1.12, 0.36)]
    water = k.prism("Water", pool, 0.10, "water", "Y", DEEP - 0.05)
    water.shape_key_add(name="Basis")
    low = water.shape_key_add(name="Shot")
    for i, v in enumerate(water.data.vertices):
        if v.co.z > 0.35:
            low.data[i].co.z = 0.20
    for fr in range(1, 74):
        low.value = max(0, clock(fr) - 1.3) / 0.7
        low.keyframe_insert(data_path="value", frame=fr)

    # Flow through the open valve
    shoot = lambda t: t > 1.4
    path = [(-0.09, -1.18), (-0.09, -0.12), (0.24, -0.09), (0.24, 0.20), (0.18, 0.36), (0.115, 0.55), (0.17, 0.78), (0.30, 0.94), (0.30, 1.10), (0.38, ZB), (0.8, ZB), (5.0, ZB)]
    visible(k.tube("Flow", [(x, 0.0, z) for x, z in path], 0.042, "water"), shoot)
    visible(k.tube("Stream", [(5.17 + 1.5 * u, 0, ZB - 0.10 * u * u) for u in (i / 10 for i in range(11))], 0.04, "teal"), shoot)
    for i, (a, b) in enumerate((((1.6, ZB), (2.2, ZB)), ((3.3, ZB), (3.9, ZB)), ((-0.09, -1.0), (-0.09, -0.5)))):
        visible(k.arrow(f"FlowArrow{i}", (a[0], -0.08, a[1]), (b[0], -0.08, b[1]), "teal", 0.022), shoot)

    # Air: drawn in past the seal on the outward stroke, pushed through the check valve on the return
    start = lambda t: t < 0.15
    for i, z in enumerate((ZP + 0.17, ZP - 0.17)):
        visible(k.arrow(f"AirIn{i}", (PISTON_END - 0.95, -0.04, z), (PISTON_END - 0.25, -0.04, z), "teal", 0.018), start)
        visible(k.arrow(f"AirIn{i}b", (PISTON_END + 0.16, -0.04, z * 0.6 + ZP * 0.4), (PISTON_END + 0.75, -0.04, z * 0.3 + ZP * 0.7), "teal", 0.018), start)
    packed = lambda t: 0.75 < t < 1.2
    for i, (a, b) in enumerate((((2.75, ZP), (2.15, ZP)), ((1.85, ZP), (1.2, ZP)), ((0.25, 2.1), (1.0, 2.1)), ((-0.25, 2.1), (-0.8, 2.1)))):
        visible(k.arrow(f"AirPacked{i}", (a[0], -0.03, a[1]), (b[0], -0.03, b[1]), "teal", 0.022), packed)
    k.camera(az=9, el=12, margin=0.04)


run(__file__, build, steps=("draw-air", "compress-air", "shoot"))
