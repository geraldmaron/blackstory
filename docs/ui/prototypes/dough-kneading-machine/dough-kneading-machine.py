"""Illustrative schematic of Joseph Lee's kneading machine, US patent 524,042, August 7, 1894.

Figs. 1 to 3: posts a, a'; shaft c with cranks e and pitmen e'; beam f carrying arms g and pestles g';
trough h with two screw conveyers i, geared together to turn in opposite directions.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from bs_invention_kit import HOLDS, run
from mathutils import Vector

ZS, CRANK, PITMAN = 4.10, 0.25, 1.72  # shaft height, crank radius, pitman length
XL, XR = -1.45, 1.45  # inner faces of the posts
ARMS = [0.33 + 0.235 * i for i in range(5)]
CONV_Y, CONV_Z = 0.235, 0.68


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


def turn(t):
    """Main shaft angle: crank up, crank down, then on past the bottom and rising."""
    return math.radians(180 * min(t, 1) + 130 * max(0, t - 1))


def pin(t):
    return CRANK * math.sin(turn(t)), ZS + CRANK * math.cos(turn(t))


def slide_z(t):
    y, z = pin(t)
    return z - math.sqrt(PITMAN**2 - y**2)


def pulley(k, name, x, y, z, r, w, ink, spin):
    e = k.empty(f"{name}Axis", (x, y, z))
    k.shell(f"{name}Rim", r, r * 0.84, (-w / 2, 0, 0), (w / 2, 0, 0), ink, parent=e)
    k.rod(f"{name}Hub", (-w / 2, 0, 0), (w / 2, 0, 0), r * 0.25, "dark", parent=e)
    for i in range(3):
        a = math.pi * i / 3
        k.rod(f"{name}Spoke{i}", (0, -r * 0.88 * math.cos(a), -r * 0.88 * math.sin(a)),
              (0, r * 0.88 * math.cos(a), r * 0.88 * math.sin(a)), r * 0.07, ink, parent=e, seg=8)
    drive(e, "rotation_euler", lambda t: (spin * turn(t), 0, 0))


def belt(k, name, x, c0, r0, c1, r1, w):
    """Flat belt round two pulleys in the plane x = const."""
    d = math.atan2(c1[1] - c0[1], c1[0] - c0[0])
    off = math.acos((r0 - r1) / math.dist(c0, c1))
    loop = lambda g: [(c0[0] + (r0 + g) * math.cos(a), c0[1] + (r0 + g) * math.sin(a))
                      for a in (d + off + (2 * math.pi - 2 * off) * i / 24 for i in range(25))] + \
                     [(c1[0] + (r1 + g) * math.cos(a), c1[1] + (r1 + g) * math.sin(a))
                      for a in (d - off + 2 * off * i / 24 for i in range(25))]
    a, b = loop(0.0), loop(0.03)
    n = len(a)
    verts = [(x + sx * w / 2, *p) for sx in (-1, 1) for ring in (a, b) for p in ring]
    faces = []
    for i in range(n):
        q = (i + 1) % n
        faces += [(i, q, n + q, n + i), (2 * n + i, 2 * n + q, 3 * n + q, 3 * n + i),
                  (i, q, 2 * n + q, 2 * n + i), (n + i, n + q, 3 * n + q, 3 * n + i)]
    k.mesh(name, verts, faces, "stone")


def gear(k, name, x, y, z, r, teeth, ink, spin, phase=0.0):
    e = k.empty(f"{name}Axis", (x, y, z))
    out = []
    for i in range(teeth * 4):
        rr = r + (0.022 if i % 4 in (0, 1) else -0.022)
        a = 2 * math.pi * (i - 0.5) / (teeth * 4) + phase
        out.append((rr * math.cos(a), rr * math.sin(a)))
    k.prism(name, out, 0.09, ink, "X", 0, e)
    drive(e, "rotation_euler", lambda t: (spin * turn(t), 0, 0))


def dough(k, x0, x1):
    """Dough as a ridge whose cross-section changes between the three states."""
    ys = [-0.44 + 0.88 * i / 32 for i in range(33)]

    def height(y, s):
        bump = lambda c, w: math.exp(-(((y - c) / w) ** 2))
        if s == 0:  # heaped along the middle
            h = 0.56 * bump(0, 0.17)
        elif s == 1:  # pressed down in the middle, forced over the conveyers
            h = 0.40 * bump(-0.26, 0.13) + 0.40 * bump(0.26, 0.13) + 0.20 * bump(0, 0.13)
        else:  # being carried back in
            h = 0.47 * bump(0, 0.20)
        return max(0.004, h - 0.02)

    n = len(ys)
    base = [(x, y, 0.552) for x in (x0, x1) for y in ys]
    top = lambda s: [(x, y, 0.555 + height(y, s)) for x in (x0, x1) for y in ys]
    verts = base + top(0)
    faces = [tuple(range(n)) + tuple(range(3 * n - 1, 2 * n - 1, -1)),
             tuple(range(n, 2 * n)) + tuple(range(4 * n - 1, 3 * n - 1, -1)),
             (0, n - 1, 2 * n - 1, n)]
    faces += [(2 * n + i, 2 * n + i + 1, 3 * n + i + 1, 3 * n + i) for i in range(n - 1)]
    faces += [(0, n, 3 * n, 2 * n), (n - 1, 2 * n - 1, 4 * n - 1, 3 * n - 1)]
    ob = k.mesh("Dough", verts, faces, "sand")
    ob.shape_key_add(name="Basis")
    rest = [v.co.copy() for v in ob.data.vertices]
    keys = []
    for s in (1, 2):
        key = ob.shape_key_add(name=f"State{s}")
        for i, co in enumerate(rest):
            if co.z > 0.5535:
                key.data[i].co.z = 0.555 + height(co.y, s)
        keys.append(key)
    for fr in range(1, 74):
        t = clock(fr)
        keys[0].value, keys[1].value = 1 - abs(t - 1), max(0, t - 1)
        for key in keys:
            key.keyframe_insert(data_path="value", frame=fr)


def build(k):
    py = 0.12
    for s, x in ((-1, XL - 0.07), (1, XR + 0.07)):
        k.box(f"Post{s}", (0.14, 0.57, 5.35), (x, py, 2.75), "wood")
        k.box(f"Foot{s}", (0.62, 0.95, 0.07), (x, py, 0.035), "stone")
    k.box("CrossBeamB", (2.9, 0.14, 0.14), (0, py, 4.98), "wood")
    k.box("GuideBeamB1", (2.9, 0.20, 0.12), (0, 0, 2.10), "wood")

    # Main shaft with driving pulley c', cranks and pitmen
    k.rod("ShaftC", (XL - 0.36, 0, ZS), (XR + 0.36, 0, ZS), 0.045, "dark")
    for i, x in enumerate((-1.18, -0.86)):
        pulley(k, f"DrivePulley{i}", x, 0, ZS, 0.70, 0.29, "support", 1)
    for s, x in ((-1, XL - 0.30), (1, XR + 0.30)):
        disc = k.empty(f"CrankAxis{s}", (x, 0, ZS))
        k.rod(f"CrankE{s}", (-0.035, 0, 0), (0.035, 0, 0), 0.33, "support", parent=disc)
        k.rod(f"CrankPin{s}", (0, 0, CRANK), (s * 0.18, 0, CRANK), 0.05, "dark", parent=disc)
        drive(disc, "rotation_euler", lambda t: (-turn(t), 0, 0))
        rod = k.empty(f"PitmanAxis{s}", (0, 0, 0))
        k.box(f"Pitman{s}", (0.07, 0.13, PITMAN + 0.16), (0, 0, -PITMAN / 2), "surface", rod)
        drive(rod, "location", lambda t, x=x, s=s: (x + s * 0.09, *pin(t)))
        drive(rod, "rotation_euler", lambda t: (math.asin(-pin(t)[0] / PITMAN), 0, 0))

    # Reciprocating beam f with arms and pestles, all one casting for the motion
    head = k.empty("HeadF", (0, 0, 0))
    drive(head, "location", lambda t: (0, 0, slide_z(t)))
    k.box("BeamF", (2.88, 0.13, 0.28), (0, 0, 0.52), "case", head)
    for s in (-1, 1):
        x = s * (XR + 0.17)
        k.box(f"SlideBlock{s}", (0.05, 0.20, 0.72), (x, 0, 0.20), "case", head)
        k.rod(f"WristPin{s}", (x, 0, 0), (s * (XR + 0.48), 0, 0), 0.05, "dark", parent=head)
    foot = 1.33 - slide_z(0)
    for i, x in enumerate(ARMS):
        k.box(f"ArmG{i}", (0.10, 0.09, 0.45 - foot - 0.25), (x, -0.0, (0.45 + foot + 0.25) / 2), "copper", head)
        k.lathe(f"PestleG{i}", [(0.085, 0), (0.085, 0.55), (0.055, 1)], (x, 0, foot), (x, 0, foot + 0.32), "copper", head, seg=20)

    # Trough h. The front wall is cut away along the working half, as in Fig. 1.
    b = 0.55
    k.box("TroughBottom", (2.9, 0.92, 0.05), (0, 0.0, b - 0.03), "case")
    k.box("TroughBack", (2.9, 0.05, 0.76), (0, 0.47, b + 0.35), "case")
    k.box("TroughEndR", (0.04, 0.92, 0.72), (1.43, 0, b + 0.35), "case")
    front = [(-0.46, b - 0.05), (-0.82, 1.28), (-0.77, 1.28), (-0.41, b - 0.05)]
    k.prism("TroughFront", front, 1.42, "case", "X", -0.71)
    k.prism("Partition", [(-0.42, b), (-0.77, 1.26), (0.45, 1.26), (0.45, b)], 0.05, "case", "X", 0.025)
    k.prism("TroughEndL", [(-0.42, b), (-0.77, 1.26), (0.45, 1.26), (0.45, b)], 0.05, "case", "X", -1.42)

    # Conveyers i, turning in opposite directions; pinion k drives j', which drives j
    ratio = 1.0
    for nm, y, sp in (("Front", -CONV_Y, 1), ("Back", CONV_Y, -1)):
        e = k.empty(f"Conveyer{nm}", (0, y, CONV_Z))
        k.rod(f"Conveyer{nm}Shaft", (0.05, 0, 0), (XR + 0.32, 0, 0), 0.032, "dark", parent=e, seg=12)
        k.coil(f"Conveyer{nm}Screw", (0.10, 0, 0), (1.38, 0, 0), 0.075, 9, 0.024, "surface", e)
        drive(e, "rotation_euler", lambda t, sp=sp: (sp * ratio * turn(t), 0, 0))
    gx = XR + 0.24
    gear(k, "GearJ", gx, -CONV_Y, CONV_Z, 0.235, 22, "support", ratio)
    gear(k, "GearJ1", gx, CONV_Y, CONV_Z, 0.235, 22, "support", -ratio, math.pi / 22)
    ky = CONV_Y + 0.235 + 0.139
    gear(k, "PinionK", gx, ky, CONV_Z, 0.139, 13, "dark", ratio * 22 / 13)
    k.rod("PinionShaft", (gx - 0.05, ky, CONV_Z), (XR + 0.62, ky, CONV_Z), 0.03, "dark")
    k.box("PinionBracket", (0.05, 0.12, 0.40), (XR + 0.62, ky, CONV_Z - 0.16), "stone")
    k.box("PinionBracketFoot", (0.50, 0.12, 0.05), (XR + 0.38, ky, 0.34), "stone")
    # Belt train: small pulley on the main shaft, intermediate shaft c2, pulley k'
    c2 = (0.64, 2.43)
    xi, xo = XR - 0.10, XR + 0.47
    pulley(k, "PulleyK2", xi, 0, ZS, 0.15, 0.12, "support", 1)
    pulley(k, "PulleyC2in", xi, *c2, 0.24, 0.12, "support", 0.63)
    k.rod("ShaftC2", (xi - 0.08, *c2), (xo + 0.09, *c2), 0.035, "dark")
    k.box("BearingC2", (0.10, 0.36, 0.10), (XR + 0.07, 0.56, 2.43), "stone")
    pulley(k, "PulleyC2out", xo, *c2, 0.24, 0.10, "support", 0.63)
    pulley(k, "PulleyK1", xo, ky, CONV_Z, 0.20, 0.10, "support", 0.8)
    belt(k, "BeltL", xi, (0, ZS), 0.15, c2, 0.24, 0.10)
    belt(k, "BeltL1", xo, c2, 0.24, (ky, CONV_Z), 0.20, 0.08)

    dough(k, 0.055, 1.40)
    for i, x in enumerate((0.45, 0.80, 1.15)):
        k.show(k.arrow(f"Return{i}", (x, -0.62, 0.80), (x, -0.20, 1.02), "teal", 0.032), (0, 0, 1))
    cam = k.camera(az=24, el=24, margin=0.05)
    # Whole machine first, then closer on the pestles and trough
    whole = (cam.location.copy(), cam.data.ortho_scale)
    rot = cam.rotation_euler.to_matrix()
    p = rot.inverted() @ Vector((0.25, 0, 1.55))
    near = (rot @ Vector((p.x, p.y, (rot.inverted() @ whole[0]).z)), 6.4)
    for hold, (loc, scale) in zip(HOLDS, (whole, near, near)):
        for fr in hold:
            cam.location, cam.data.ortho_scale = loc, scale
            cam.keyframe_insert(data_path="location", frame=fr)
            cam.data.keyframe_insert(data_path="ortho_scale", frame=fr)


run(__file__, build, steps=("pestles-raised", "pestles-driven-down", "dough-returned"))
