"""Illustrative schematic of Marjorie S. Joyner's permanent waving machine, US patent 1,693,515, 1928.

Figs. 1 to 6: base 1, uprights 2 and 3, sleeve 5, dome 7 (cut open) with spacing plate 8, lamps 21,
curling irons 16 on wires 15, and clamping devices 12 on cords 25 hung from hooks 11.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from bs_invention_kit import HOLDS, run
from mathutils import Vector

N = 12  # Fig. 4 has twenty openings; twelve are drawn so one iron can be followed
HERO = -78
R_DOME, R_WIRE, R_HOOK = 1.45, 1.10, 1.56
Z_PLATE, Z_RIM = 0.0, -0.36
IRON_TOP = -1.95


OPEN = 95.0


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


def iron(k, name, parent, ink, handle_ink):
    """Electric curling iron 16 hanging from its wire at the origin. Returns the moving jaw's pivot."""
    k.rod(f"{name}Rod17", (0.03, 0, -0.22), (0.03, 0, -0.98), 0.030, ink, parent=parent, seg=10)
    k.rod(f"{name}ArmA", (0.03, 0, -0.24), (0.15, 0, 0.0), 0.022, ink, parent=parent, seg=8)
    k.rod(f"{name}GripA", (0.14, 0, -0.02), (0.24, 0, 0.24), 0.040, handle_ink, parent=parent, seg=10)
    k.rod(f"{name}Lead", (0, 0, 0.02), (0.06, 0, -0.17), 0.012, "dark", parent=parent, seg=6)
    jaw = k.empty(f"{name}Jaw", (0, 0, -0.22), parent)
    k.rod(f"{name}Jaw18", (-0.035, 0, 0), (-0.035, 0, -0.74), 0.036, ink, parent=jaw, seg=10)
    k.rod(f"{name}ArmB", (-0.02, 0, 0), (-0.15, 0, 0.22), 0.022, ink, parent=jaw, seg=8)
    k.rod(f"{name}GripB", (-0.14, 0, 0.20), (-0.24, 0, 0.46), 0.040, handle_ink, parent=jaw, seg=10)
    return jaw


def clamp(k, name, parent, ink):
    """Spring clamp 12 of Fig. 5; the cord is tied at its spring, at the origin. Returns its two legs."""
    legs = []
    for s in (-1, 1):
        leg = k.empty(f"{name}Pivot{s}", (0, 0, 0), parent)
        k.prism(f"{name}Leg{s}", [(s * 0.075, 0.26), (s * 0.125, 0.25), (s * 0.055, -0.22), (s * 0.008, -0.24), (s * 0.03, -0.02)],
                0.09, ink, "Y", 0, leg)
        legs.append(leg)
    k.rod(f"{name}Spring", (0, -0.07, 0), (0, 0.07, 0), 0.035, "dark", parent=parent, seg=10)
    return legs


def build(k):
    # Stand, Figs. 1 and 2. The dome axis is x = y = 0.
    col = 2.35
    k.tube("Standard3", [(col, 0, -3.9), (col, 0, 0.1)] + [(col - 1.95 + 1.95 * math.cos(a), 0, 0.1 + 1.55 * math.sin(a))
           for a in (math.radians(d) for d in range(8, 91, 8))] + [(0.24, 0, 1.65)], 0.14, "support")
    k.rod("Upright2", (col, 0, -6.0), (col, 0, -3.3), 0.22, "support")
    k.tube("Sleeve5", [(0.3, 0, 1.65), (0.15, 0, 1.64), (0.04, 0, 1.56), (0, 0, 1.42), (0, 0, 1.25)], 0.19, "support")
    k.rod("ThumbScrew4", (col + 0.2, 0, -3.5), (col + 0.5, 0, -3.5), 0.05, "dark")
    k.lathe("BaseBoss", [(0.55, 0), (0.45, 0.4), (0.27, 1)], (col, 0, -6.45), (col, 0, -6.0), "support")
    pts = [(2.95, 1.35), (2.75, 1.2), (2.7, 0.55), (2.2, 0.32), (1.4, 0.34), (0.3, 0.75), (-1.0, 1.55), (-1.25, 1.45),
           (-1.2, 1.2), (0.2, 0.3), (1.0, 0.0)]
    outline = pts + [(x, -y) for x, y in pts[-2::-1]]
    k.prism("Base1", outline, 0.16, "case", "Z", -6.53)
    for i, (x, y) in enumerate([(2.75, 1.1), (2.75, -1.1), (-1.0, 1.35), (-1.0, -1.35)]):
        k.ball(f"Caster{i}", 0.12, (x, y, -6.73), "dark")

    # Dome 7, open toward the reader
    open_at, arc = OPEN, 235.0
    k.lathe("DomeConeFar", [(R_DOME, 0), (0.17, 1)], (0, 0, 0.02), (0, 0, 1.24), "case", arc=arc, start=open_at, seg=60)
    k.shell("DomeBand7", R_DOME, R_DOME - 0.05, (0, 0, Z_RIM), (0, 0, 0.02), "case", seg=60)
    k.rod("SpacingPlate8", (0, 0, Z_PLATE - 0.05), (0, 0, Z_PLATE), R_DOME - 0.05, "surface", seg=60)
    k.rod("Cable23", (0, 0, 0.55), (0, 0, 1.3), 0.07, "dark")
    for s in (-1, 1):
        k.ball(f"Lamp21{s}", 0.13, (0.5 * s, 0, -0.24), "sand", squash=(1, 1, 1.35))
        k.tube(f"LampWire22{s}", [(0.03 * s, 0, 0.6), (0.3 * s, 0, 0.35), (0.5 * s, 0, 0)], 0.015, "stone", seg=6)

    hero = 0
    for i in range(N):
        a = math.radians(HERO + 360 * i / N)
        c, s = math.cos(a), math.sin(a)
        k.rod(f"Sleeve14_{i}", (R_WIRE * c, R_WIRE * s, -0.09), (R_WIRE * c, R_WIRE * s, 0.05), 0.07, "stone", seg=12)
        k.tube(f"Wire15in_{i}", [(0.05 * c, 0.05 * s, 0.6), (0.55 * c, 0.55 * s, 0.38), (R_WIRE * c, R_WIRE * s, 0.03)], 0.015, "teal", seg=6)
        hx, hy = R_DOME * c, R_DOME * s
        ox, oy = R_HOOK * c, R_HOOK * s
        k.tube(f"Hook11_{i}", [(hx * 0.97, hy * 0.97, -0.2), (hx * 1.03, hy * 1.03, -0.22), (ox, oy, -0.24), (ox * 1.03, oy * 1.03, -0.16)], 0.022, "dark", seg=8)
        if i == hero:
            continue
        k.rod(f"Wire15_{i}", (R_WIRE * c, R_WIRE * s, IRON_TOP), (R_WIRE * c, R_WIRE * s, -0.05), 0.014, "teal", seg=6)
        k.ball(f"TakeUp26_{i}", 0.06, (R_WIRE * c, R_WIRE * s, -1.0), "dark", squash=(1, 1, 1.4))
        e = k.empty(f"IronAt{i}", (R_WIRE * c, R_WIRE * s, IRON_TOP))
        iron(k, f"Iron{i}", e, "support", "stone")
        k.rod(f"Cord25_{i}", (ox, oy, -2.55), (ox, oy, -0.24), 0.008, "stone", seg=6)
        e = k.empty(f"ClampAt{i}", (ox, oy, -2.55))
        clamp(k, f"Clamp{i}", e, "wood")

    # The iron to follow, nearest the reader. It is drawn down on its wire, opened, then hung from its clamp.
    a = math.radians(HERO)
    c, s = math.cos(a), math.sin(a)
    drop = 0.95
    seat_z = IRON_TOP - drop

    def iron_at(t):
        u, v = min(1, t), max(0, t - 1)
        r = R_WIRE + (R_HOOK - R_WIRE) * v
        return Vector((r * c, r * s, IRON_TOP - drop * u + 0.12 * v))

    it = k.empty("HeroIron", (0, 0, 0))
    jaw = iron(k, "HeroIron", it, "copper", "copper")
    it.rotation_euler = (0, 0, math.radians(-22 - 40))
    drive(it, "location", lambda t: iron_at(t))
    k.animate(jaw, "rotation_euler", [(0, 0, 0), (0, math.radians(20), 0), (0, 0, 0)])

    top = Vector((R_WIRE * c, R_WIRE * s, -0.05))
    # Wire in 14 short links so it can hang straight, then slack
    M = 14

    def wire_pt(j, t):
        v = max(0, t - 1)
        q = top.lerp(iron_at(t), j / M)
        bow = math.sin(math.pi * j / M) * 0.30 * math.sqrt(v)
        return q + Vector((s * bow, -c * bow, 0))

    for j in range(M):
        seg = k.rod(f"HeroWire{j}", (0, 0, 0), (0, 0, 1), 0.016, "teal", seg=6)
        seg.rotation_mode = "XYZ"

        def ang(t, j=j):
            d = wire_pt(j + 1, t) - wire_pt(j, t)
            return d.to_track_quat("Z", "Y").to_euler()

        drive(seg, "location", lambda t, j=j: wire_pt(j, t))
        drive(seg, "rotation_euler", ang)
        drive(seg, "scale", lambda t, j=j: (1, 1, (wire_pt(j + 1, t) - wire_pt(j, t)).length * 1.02))
    tk = k.ball("HeroTakeUp26", 0.06, (0, 0, 0), "dark", squash=(1, 1, 1.4))
    drive(tk, "location", lambda t: wire_pt(5, t))

    # Its clamp: hangs free on the cord, then grips the top of the iron's jaws and carries it
    grip_z = seat_z + 0.12 - 0.12
    cl = k.empty("HeroClamp", (0, 0, 0))
    cl.rotation_euler = (0, 0, math.radians(-22 + 50))
    for leg, s_ in zip(clamp(k, "HeroClamp", cl, "wood"), (-1, 1)):
        # Open while the iron is brought in, then closed on the two jaws
        drive(leg, "rotation_euler", lambda t, s_=s_: (0, -s_ * math.radians(24 * math.sin(math.pi * max(0, t - 1)) + 9 * max(0, t - 1)), 0))
    hook = Vector((R_HOOK * c, R_HOOK * s, -0.24))
    low = Vector((R_HOOK * c, R_HOOK * s, grip_z + 0.02))
    drive(cl, "location", lambda t: low)
    k.rod("HeroCord25", low, hook, 0.010, "stone", seg=6)

    cam = k.camera(az=-22, el=12)
    # Whole machine first, then closer on the dome and the irons
    whole = (cam.location.copy(), cam.data.ortho_scale)
    rot = cam.rotation_euler.to_matrix()
    back = (rot.inverted() @ whole[0]).z

    def frame_on(point, scale):
        p = rot.inverted() @ Vector(point)
        return rot @ Vector((p.x, p.y, back)), scale

    shots = (whole, frame_on((0.35, 0, -1.5), 9.6), frame_on((-0.2, -1.5, -2.35), 6.0))
    for (f0, f1), (loc, scale) in zip(HOLDS, shots):
        for fr in (f0, f1):
            cam.location, cam.data.ortho_scale = loc, scale
            cam.keyframe_insert(data_path="location", frame=fr)
            cam.data.keyframe_insert(data_path="ortho_scale", frame=fr)


run(__file__, build, steps=("whole-machine", "iron-drawn-down", "clamp-takes-weight"))
