"""Illustrative schematic of Marie Van Brittan Brown and Albert L. Brown's home security system,
US patent 3,482,037, December 2, 1969.

Figs. 1 to 6: door 22 seen from inside, with four lensed holes behind cover plates 74; cabinet 20 (rear cover
off) with video scanner 26, driven on rack 39; solenoid lock 60; interlock 65, 66; control unit 85 with screen 83.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from bs_invention_kit import run
from mathutils import Vector

DW, DH, DT = 3.0, 4.7, 0.14  # visible part of the door
HOLES = (3.75, 3.05, 2.35, 1.65)
HX = 1.72
CAB_D = 0.50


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
    for part in (ob, *ob.children_recursive):
        for fr in range(1, 74):
            part.hide_render = not fn(clock(fr))
            part.keyframe_insert(data_path="hide_render", frame=fr)


def cam_z(t):
    """Height of the lens barrel: top hole, then the third hole."""
    return HOLES[0] + (HOLES[2] - HOLES[0]) * min(1, t)


def morph(ob, other):
    """Blend a tube into a second tube with the same number of points as the cabinet moves."""
    ob.shape_key_add(name="Basis")
    key = ob.shape_key_add(name="Down")
    for i, v in enumerate(other.data.vertices):
        key.data[i].co = v.co
    for fr in range(1, 74):
        key.value = min(1, clock(fr))
        key.keyframe_insert(data_path="value", frame=fr)
    import bpy
    bpy.data.objects.remove(other)


def build(k):
    # Door hinged at the right, opening inward (toward the reader)
    door = k.empty("DoorHinge", (DW, 0, 0))
    ox = -DW  # door coordinates run from the lock edge
    d = lambda x: x + ox
    k.box("Door22", (DW, DT, DH), (d(DW / 2), 0, DH / 2), "case", door)
    k.box("JambLeft", (0.34, 0.34, DH + 0.22), (-0.20, 0.02, (DH + 0.22) / 2), "wood")
    k.box("Lintel", (DW + 0.80, 0.34, 0.20), (DW / 2 + 0.03, 0.02, DH + 0.13), "wood")
    k.box("WallLeft", (1.0, 0.22, DH + 0.22), (-0.87, 0.02, (DH + 0.22) / 2), "surface")
    k.box("Floor", (6.6, 3.3, 0.05), (-0.05, -0.75, -0.03), "rule")
    for i, z in enumerate((0.9, 3.9)):
        k.rod(f"Hinge{i}", (DW + 0.03, -0.09, z), (DW + 0.03, -0.09, z + 0.42), 0.05, "dark")
    k.box("JambRight", (0.20, 0.34, DH + 0.22), (DW + 0.16, 0.06, (DH + 0.22) / 2), "wood")

    back = -DT / 2  # inner face of the door
    # Holes, rings and cover plates. Each plate hangs on a pin beside its hole; spring 76 returns it.
    for i, z in enumerate(HOLES):
        k.rod(f"Ring70_{i}", (d(HX), 0.09, z), (d(HX), back - 0.015, z), 0.17, "support", parent=door)
        k.rod(f"Lens72_{i}", (d(HX), 0.10, z), (d(HX), back - 0.02, z), 0.12, "water", parent=door)
        pv = k.empty(f"PlatePin{i}", (d(HX - 0.21), back - 0.03, z), door)
        k.rod(f"Plate74_{i}", (0.21, -0.02, 0), (0.21, 0.005, 0), 0.19, "stone", parent=pv)
        k.box(f"Lever80_{i}", (0.24, 0.02, 0.08), (-0.02, -0.01, 0), "stone", pv)
        k.rod(f"Spring76_{i}", (d(HX - 0.72), back - 0.05, z), (d(HX - 0.28), back - 0.05, z), 0.012, "dark", parent=door, seg=6)
        k.ball(f"Screw77_{i}", 0.035, (d(HX - 0.72), back - 0.04, z), "dark", door)

        def swing(t, z=z):
            gap = abs(cam_z(t) - z)
            return (0, math.radians(100) * max(0, min(1, (0.36 - gap) / 0.18)), 0)

        drive(pv, "rotation_euler", swing)

    # Rail 34, rack gear 39
    xr, xl = HX + 0.56, HX - 0.56
    k.box("Rail34", (0.08, 0.14, 3.55), (d(xr), back - 0.24, 2.80), "support", door)
    teeth = []
    for i in range(48):
        z = 1.02 + i * 0.074
        teeth += [(0.03, z), (0.075, z + 0.018), (0.075, z + 0.037), (0.03, z + 0.055)]
    k.prism("Rack39", [(-0.04, 1.02)] + teeth + [(-0.04, 4.57)], 0.12, "support", "Y", back - 0.26, k.empty("RackAt", (d(xl), 0, 0), door))
    for nm, x in (("Rail", xr), ("Rack", xl)):
        for z in (1.08, 4.50):
            k.box(f"Bracket{nm}{z}", (0.10, 0.22, 0.10), (d(x), back - 0.11, z), "dark", door)

    # Cabinet 20, open at the rear, riding between the rack and the rail
    cab = k.empty("Cabinet20", (0, 0, 0), door)
    drive(cab, "location", lambda t: (d(HX), 0, cam_z(t)))
    yb = back - 0.11
    w, top, bot = 0.92, 0.32, -0.62
    ym = yb - CAB_D / 2
    k.box("CabFront", (w, 0.04, top - bot), (0, yb - 0.02, (top + bot) / 2), "copper", cab)
    k.box("CabTop", (w, CAB_D, 0.04), (0, ym, top), "copper", cab)
    k.box("CabBottom", (w, CAB_D, 0.04), (0, ym, bot), "copper", cab)
    for s in (-1, 1):
        k.box(f"CabSide{s}", (0.04, CAB_D, top - bot + 0.04), (s * w / 2, ym, (top + bot) / 2), "copper", cab)
    k.box("Scanner26", (0.42, 0.34, 0.36), (0.08, yb - 0.24, 0.05), "dark", cab)
    k.rod("LensBarrel28", (0, yb + 0.03, 0), (0, yb - 0.08, 0), 0.10, "dark", parent=cab)
    k.box("CircuitBox54", (0.40, 0.16, 0.26), (0.10, yb - 0.14, -0.42), "stone", cab)
    k.rod("Motor48", (-0.30, yb - 0.22, 0.10), (-0.30, yb - 0.22, 0.27), 0.075, "stone", parent=cab)
    k.rod("Motor50", (-0.30, yb - 0.22, -0.45), (-0.30, yb - 0.22, -0.28), 0.075, "stone", parent=cab)
    k.coil("Worm46", (-0.30, yb - 0.22, -0.28), (-0.30, yb - 0.22, 0.10), 0.05, 5, 0.018, "surface", cab)
    # Antenna 58 on the cabinet's side
    ant = Vector((-w / 2 - 0.02, ym, -0.10))
    tip = Vector((-w / 2 - 0.42, ym - 0.05, 0.62))
    k.rod("Antenna58", ant, tip, 0.022, "dark", parent=cab, seg=8)
    k.ball("Antenna58Tip", 0.05, tip, "dark", cab)

    # Lock 60 on the door, catch 62 on the jamb; bolt 63 slides in the first half of the last move
    lz = 2.45
    k.box("Lock60", (0.42, 0.26, 0.34), (d(0.30), back - 0.13, lz), "stone", door)
    k.box("Catch62", (0.05, 0.24, 0.30), (-0.30, back - 0.16, lz), "stone")
    k.box("CatchTop", (0.26, 0.24, 0.07), (-0.17, back - 0.16, lz + 0.13), "stone")
    k.box("CatchLow", (0.26, 0.24, 0.07), (-0.17, back - 0.16, lz - 0.13), "stone")
    bolt = k.empty("Bolt", (0, 0, 0), door)
    k.rod("Bolt63", (d(-0.20), back - 0.14, lz), (d(0.62), back - 0.14, lz), 0.065, "copper", parent=bolt)
    k.ball("Knob61", 0.085, (d(0.65), back - 0.14, lz), "copper", bolt)
    drive(bolt, "location", lambda t: (0.24 * min(1, max(0, t - 1) / 0.35), 0, 0))
    k.rod("DoorKnobStem250", (d(0.32), back, 1.25), (d(0.32), back - 0.16, 1.25), 0.05, "dark", parent=door)
    k.ball("DoorKnob250", 0.14, (d(0.32), back - 0.24, 1.25), "sand", door, squash=(1, 0.8, 1))
    k.box("KnobPlate", (0.36, 0.03, 0.62), (d(0.32), back - 0.01, 1.25), "wood", door)
    # Interlock plug 65 on the door, receptacle 66 with supply cable 67 on the jamb
    iz = 4.25
    k.box("Plug65", (0.26, 0.20, 0.22), (d(0.16), back - 0.11, iz), "dark", door)
    k.box("Receptacle66", (0.24, 0.20, 0.26), (-0.14, back - 0.14, iz), "stone")
    k.tube("SupplyCable67", [(-0.24, back - 0.16, iz), (-0.55, back - 0.16, iz - 0.02), (-0.85, back - 0.12, iz - 0.12), (-1.33, back - 0.10, iz - 0.2)], 0.025, "dark", seg=8)
    k.tube("CablePlugToLock", [(d(0.18), back - 0.10, iz - 0.1), (d(0.20), back - 0.08, 3.4), (d(0.22), back - 0.10, lz + 0.15)], 0.022, "dark", door, seg=8)

    def cable(z):
        a, b = Vector((d(0.48), back - 0.10, lz + 0.08)), Vector((d(HX) - w / 2, ym, z - 0.35))
        sag = -0.35 if z < 3 else -0.12
        return [a.lerp(b, i / 16) + Vector((0, -0.1 * math.sin(math.pi * i / 16), sag * math.sin(math.pi * i / 16))) for i in range(17)]

    c0 = k.tube("Cable59", cable(cam_z(0)), 0.022, "dark", door, seg=8)
    morph(c0, k.tube("Cable59b", cable(cam_z(1)), 0.022, "dark", door, seg=8))

    # Field of view beyond the door
    view = k.empty("Field", (0, 0, 0), cab)
    far = 2.0
    cor = [(sx * 0.80, far, sz * 0.58 - 0.12) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    for i, c in enumerate(cor):
        k.rod(f"FieldRay{i}", (0, 0.12, 0), c, 0.034, "teal", parent=view, seg=8)
        k.rod(f"FieldEdge{i}", c, cor[(i + 1) % 4], 0.034, "teal", parent=view, seg=8)
    visible(view, lambda t: t < 1.35)

    # Control unit 85 in another room, on a stand, turned toward the reader
    unit = k.empty("ControlUnit", (-2.35, -1.35, 1.65))
    unit.rotation_euler = (0, 0, math.radians(38))
    k.box("Stand", (1.5, 0.8, 1.65), (0, 0.1, -0.825), "wood", unit)
    k.box("Cabinet81", (1.42, 0.62, 1.10), (0, 0.05, 0.55), "support", unit)
    f = 0.05 - 0.31
    k.box("ScreenBezel", (1.02, 0.03, 0.72), (-0.13, f - 0.01, 0.66), "dark", unit)
    k.box("Screen83Off", (0.92, 0.02, 0.62), (-0.13, f - 0.025, 0.66), "stone", unit)
    on = k.box("Screen83On", (0.92, 0.02, 0.62), (-0.13, f - 0.04, 0.66), "water", unit)
    visible(on, lambda t: t < 1.35)
    for nm, z in (("Up86", 0.90), ("Down87", 0.66), ("Lock88", 0.42)):
        press = {"Down87": 1, "Lock88": 2}.get(nm)
        b = k.empty(f"{nm}At", (0.55, f, z), unit)
        k.rod(f"Button{nm}", (0, 0.02, 0), (0, -0.09, 0), 0.055, "dark", parent=b)
        if press:
            drive(b, "location", lambda t, z=z, press=press: (0.55, f + 0.055 * max(0, 1 - abs(t - press) / 0.6), z))
    for i, x in enumerate((-0.52, -0.02, 0.50)):
        k.rod(f"Button{i}", (x, f + 0.01, 0.14), (x, f - 0.06, 0.14), 0.045, "dark", parent=unit)
    k.rod("Mic93", (-0.27, f + 0.01, 0.14), (-0.27, f - 0.02, 0.14), 0.09, "stone", parent=unit)
    k.rod("Antenna92", (0.62, 0.05, 1.10), (0.80, 0.05, 1.85), 0.022, "dark", parent=unit, seg=8)
    k.ball("Antenna92Tip", 0.05, (0.80, 0.05, 1.85), "dark", unit)

    # Wireless signal between the antennas, drawn as in Fig. 1
    k.scene.frame_set(1)
    rz = math.radians(38)
    u_tip = Vector((-2.35 + 0.80 * math.cos(rz) - 0.05 * math.sin(rz), -1.35 + 0.80 * math.sin(rz) + 0.05 * math.cos(rz), 3.50))

    def zig(z):
        a = u_tip + Vector((0.08, 0, 0.06))
        b = Vector((HX, 0, z)) + tip + Vector((-0.10, 0, 0.05))
        pts = [(0, 0), (0.30, 0.02), (0.36, 0.10), (0.42, -0.10), (0.48, 0.10), (0.54, -0.10), (0.60, 0.10), (0.66, 0), (1, 0)]
        return [a.lerp(b, u) + Vector((0, 0, h)) for u, h in pts]

    s0 = k.tube("Signal", zig(cam_z(0)), 0.034, "teal", seg=8)
    morph(s0, k.tube("SignalB", zig(cam_z(1)), 0.034, "teal", seg=8))
    visible(s0, lambda t: t < 1.35)

    drive(door, "rotation_euler", lambda t: (0, 0, math.radians(24) * min(1, max(0, (t - 1.4) / 0.6))))
    k.camera(az=40, el=17, margin=0.04)


run(__file__, build, steps=("camera-at-top", "camera-lowered", "door-unlocked"))
