"""Illustrative schematic of Miriam E. Benjamin's gong and signal chair, US patent 386,289, July 17, 1888.

Fig. 1: the chair from behind. Fig. 2, enlarged at right: button a and gong b, lever c on bridge c',
rod d, crank e, rock-shaft f and ball g, dark on one side and red (copper here) on the other.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from bs_invention_kit import run
from mathutils import Vector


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


def press(t):
    """Button travel: up, down, and back up once it is let go."""
    return t if t <= 1 else 2 - t


def linkage(k, nm, gong, rod, z_lever, z_shaft, shaft_x, s, bridge_top):
    """The whole signal train. `gong` and `rod` are (x, y); `s` scales the small parts."""
    crank = 0.22 * s
    lo, hi = math.radians(-28), math.radians(34)
    rise = crank * (math.sin(hi) - math.sin(lo))
    lift = lambda t: rise * press(t)
    g, d = Vector((*gong, z_lever)), Vector((*rod, z_lever))
    mid = (g + d) / 2
    half = (g - d).length / 2
    # Lever c, level when half pressed
    turn = k.empty(f"{nm}LeverDir", mid)
    turn.rotation_euler = (0, 0, math.atan2(g.y - d.y, g.x - d.x))
    lever = k.empty(f"{nm}Fulcrum", (0, 0, 0), turn)
    k.box(f"{nm}LeverC", (2 * half + 0.10 * s, 0.07 * s, 0.08 * s), (0, 0, 0), "support", lever)
    drive(lever, "rotation_euler", lambda t: (0, math.asin((lift(t) - rise / 2) / half), 0))
    for side in (-1, 1):
        k.box(f"{nm}BridgeC{side}", (0.13 * s, 0.03 * s, bridge_top - z_lever + 0.10 * s), (0, side * 0.06 * s, (bridge_top - z_lever - 0.10 * s) / 2), "stone", turn)
    k.box(f"{nm}BridgeTop", (0.13 * s, 0.15 * s, 0.03 * s), (0, 0, bridge_top - z_lever), "stone", turn)
    k.rod(f"{nm}BridgePin", (0, -0.09 * s, 0), (0, 0.09 * s, 0), 0.025 * s, "dark", parent=turn, seg=12)

    # Button a on its rod through gong b
    btn = k.empty(f"{nm}Button", g)
    zg = 0.55 * s
    k.rod(f"{nm}ButtonRod", (0, 0, 0), (0, 0, zg + 0.36 * s), 0.028 * s, "support", parent=btn, seg=14)
    k.lathe(f"{nm}KnobA", [(0.06, 0), (0.12, 0.4), (0.10, 0.8), (0.04, 1)], (0, 0, zg + 0.34 * s), (0, 0, zg + 0.46 * s), "dark", btn).scale = (s, s, 1)
    k.rod(f"{nm}ButtonHinge", (0, -0.05 * s, 0), (0, 0.05 * s, 0), 0.05 * s, "dark", parent=btn, seg=14)
    drive(btn, "location", lambda t: g + Vector((0, 0, rise / 2 - lift(t))))
    r = 0.24 * s
    k.lathe(f"{nm}GongB", [(r * 0.35, 0), (r * 0.85, 0.2), (r, 0.5), (r * 0.85, 0.8), (r * 0.35, 1)], g + Vector((0, 0, zg - 0.09 * s)), g + Vector((0, 0, zg + 0.09 * s)), "sand")
    for i, rr in enumerate((1.45, 1.9)):
        for side in (0, math.pi):
            c = g + Vector((0, 0, zg))
            pts = [c + Vector((rr * r * math.cos(side + a), 0, rr * r * math.sin(side + a) * 0.8)) for a in (math.radians(-32 + 8 * j) for j in range(9))]
            arc = k.tube(f"{nm}Ring{i}{side:.0f}", pts, 0.018 * s, "teal", seg=8)
            for fr in range(1, 74):
                arc.hide_render = abs(clock(fr) - 1) > 0.25
                arc.keyframe_insert(data_path="hide_render", frame=fr)

    # Rod d up to crank e
    top0 = z_shaft + crank * math.sin(lo)
    conn = k.empty(f"{nm}RodD", d)
    k.box(f"{nm}RodDBar", (0.055 * s, 0.045 * s, top0 - (z_lever - rise / 2)), (0, 0, (top0 - (z_lever - rise / 2)) / 2), "support", conn)
    k.rod(f"{nm}RodDFoot", (0, -0.05 * s, 0), (0, 0.05 * s, 0), 0.05 * s, "dark", parent=conn, seg=14)
    drive(conn, "location", lambda t: d + Vector((0, 0, -rise / 2 + lift(t))))

    # Rock-shaft f with crank e reaching toward the chair back, and ball g loose on the shaft
    y0 = d.y - crank
    shaft = k.empty(f"{nm}ShaftF", (shaft_x, y0, z_shaft))
    drive(shaft, "rotation_euler", lambda t: (math.asin(max(-1, min(1, math.sin(lo) + lift(t) / crank))), 0, 0))
    k.rod(f"{nm}ShaftFRod", (-0.42 * s, 0, 0), (d.x - shaft_x + 0.05 * s, 0, 0), 0.03 * s, "dark", parent=shaft, seg=14)
    k.box(f"{nm}CrankE", (0.05 * s, crank + 0.06 * s, 0.05 * s), (d.x - shaft_x + 0.05 * s, crank / 2, 0), "support", shaft)
    k.rod(f"{nm}CrankPin", (d.x - shaft_x - 0.03 * s, crank, 0), (d.x - shaft_x + 0.08 * s, crank, 0), 0.04 * s, "dark", parent=shaft, seg=14)
    ball = k.empty(f"{nm}BallG", (shaft_x, y0, z_shaft))
    L, R = 0.29 * s, 0.20 * s
    prof = [(R * math.sin(math.pi * j / 14), j / 14 * 0 + (1 - math.cos(math.pi * j / 14)) / 2) for j in range(1, 14)]
    k.lathe(f"{nm}BallDark", prof, (-L, 0, 0), (L, 0, 0), "dark", ball, seg=40, arc=180, start=90)
    k.lathe(f"{nm}BallRed", prof, (-L, 0, 0), (L, 0, 0), "copper", ball, seg=40, arc=180, start=-90)
    k.rod(f"{nm}Appendage", (0, 0, R * 0.95), (0, 0, R + 0.10 * s), 0.022 * s, "stone", parent=ball, seg=10)
    k.ball(f"{nm}AppendageKnob", 0.04 * s, (0, 0, R + 0.11 * s), "stone", ball)
    # The shaft starts the ball; past the top it falls the rest of the way and stays there.
    drive(ball, "rotation_euler", lambda t: (math.radians(180) * min(1, t) ** 1.5, 0, 0))
    return y0


def chair(k):
    n = 56
    ring = [(1.2 * math.cos(2 * math.pi * i / n), 1.12 + 1.10 * math.sin(2 * math.pi * i / n)) for i in range(n)]
    k.prism("SeatFrame", ring, 0.17, "wood", "Z", 1.70)
    k.prism("SeatCane", [(x * 0.80, 1.12 + (y - 1.12) * 0.80) for x, y in ring], 0.03, "rule", "Z", 1.80)
    side = [(0.60, 1.66), (0.63, 1.95), (0.70, 2.3), (0.81, 2.7), (0.92, 3.1), (0.98, 3.5), (0.95, 3.85), (0.84, 4.15), (0.64, 4.38), (0.36, 4.51), (0, 4.55)]
    y = lambda z: 0.06 - 0.03 * (z - 1.66)
    loop = [(x, z) for x, z in side] + [(-x, z) for x, z in side[-2::-1]]
    k.tube("BackFrame", [(x, y(z), z) for x, z in loop], 0.10, "wood")
    pv = k.empty("BackCaneAt", (0, 0, 0))
    k.prism("BackCane", loop, 0.03, "rule", "Y", 0.02, pv)
    k.tube("BackRail", [(-0.62, 0.06, 1.70), (0.62, 0.06, 1.70)], 0.10, "wood")
    for nm, p in (("RearR", [(0.55, 0.22, 1.62), (0.62, 0.05, 1.0), (0.72, -0.12, 0.0)]), ("RearL", [(-0.55, 0.22, 1.62), (-0.62, 0.05, 1.0), (-0.72, -0.12, 0.0)]),
                  ("FrontR", [(0.85, 1.75, 1.62), (0.98, 1.92, 0.9), (0.95, 1.98, 0.0)]), ("FrontL", [(-0.85, 1.75, 1.62), (-0.98, 1.92, 0.9), (-0.95, 1.98, 0.0)])):
        a, b, c = map(Vector, p)
        pts = [a.lerp(b, u).lerp(b.lerp(c, u), u) for u in (i / 10 for i in range(11))]
        k.tube(f"Leg{nm}", pts, 0.085, "wood")
    # Low side rail on turned spindles, on the side that carries the gong
    rail = [(0.70, 0.05, 2.30), (0.92, 0.18, 2.22), (1.08, 0.45, 2.18), (1.15, 0.80, 2.18), (1.17, 1.15, 2.14), (1.13, 1.42, 2.02), (1.07, 1.58, 1.80)]
    k.tube("SideRail", rail, 0.05, "wood")
    for i, (x, yy, z) in enumerate([(1.00, 0.55, 2.16), (1.09, 0.85, 2.16), (1.11, 1.15, 2.12)]):
        k.lathe(f"Spindle{i}", [(0.04, 0), (0.07, 0.25), (0.035, 0.45), (0.07, 0.65), (0.035, 0.85), (0.04, 1)], (x, yy, 1.78), (x, yy, z), "wood", seg=14)


def build(k):
    chair(k)
    y0 = linkage(k, "Chair", (1.42, 1.25), (0.46, -0.24), 1.38, 4.24, 0.0, 1.0, 1.61)
    k.box("GongBracket", (0.22, 0.10, 0.05), (1.27, 1.25, 1.72), "stone")
    k.rod("GongPost", (1.36, 1.25, 1.74), (1.36, 1.25, 1.87), 0.02, "stone", seg=10)
    # Metal case h on the back of the chair, open toward the attendant and slotted at the top
    k.box("CaseBack", (0.72, 0.03, 0.56), (0, y0 + 0.24, 4.24), "stone")
    k.box("CaseBottom", (0.72, 0.36, 0.03), (0, y0 + 0.07, 3.95), "stone")
    for s in (-1, 1):
        k.box(f"CaseSide{s}", (0.03, 0.40, 0.56), (s * 0.36, y0 + 0.05, 4.24), "stone")
        k.box(f"CaseTop{s}", (0.28, 0.40, 0.03), (s * 0.22, y0 + 0.05, 4.51), "stone")

    linkage(k, "Detail", (6.35, -0.9), (4.45, -0.9), 0.75, 3.45, 3.60, 1.9, 1.05)
    k.box("Floor", (3.0, 3.2, 0.03), (0, 0.95, -0.02), "rule")
    k.camera(az=24, el=17, margin=0.05)


run(__file__, build, steps=("waiting", "pressed", "signal-stays"))
