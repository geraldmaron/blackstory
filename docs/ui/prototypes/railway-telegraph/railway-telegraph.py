"""Illustrative schematic of Granville T. Woods's railway telegraph, US patent 373,383, November 15, 1887.

Figs. 1, 2, 5: ordinary telegraph-wires 1 to 4 beside the track, metal plates a set into each wire and
a fifth plate wired to the station instruments, and a car whose metallic roof R (copper) acts as the
other plate of a condenser. From the roof a wire runs through condenser D and the instruments to the axle.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from bs_invention_kit import run

WIRES = (4.24, 4.00, 3.76, 3.52)  # heights of wires 1 to 4
SIDE = 1.45                       # the wire line stands this far behind the car's center
LEFT, RIGHT = -4.75, 6.3
PLATE_X = -2.95


def progress(frame):
    """0, 1, 2 during the three holds, eased between them."""
    def ease(t):
        return t * t * (3 - 2 * t)
    if frame <= 30:
        return ease(max(0.0, (frame - 10) / 20))
    return 1 + ease(min(1.0, max(0.0, (frame - 44) / 20)))


def bake(ob, path, fn):
    """Key every frame from fn(u), so linked parts stay linked while they move."""
    for fr in range(1, 74):
        setattr(ob, path, fn(progress(fr)))
        ob.keyframe_insert(data_path=path, frame=fr)


def signal(k, name, points, states, parent=None, r=0.05):
    """Teal overlay for a live conductor."""
    root = k.empty(name, points[0], parent)
    here = [tuple(a - b for a, b in zip(p, points[0])) for p in points]
    for a, b in zip(here, here[1:]):
        k.rod(name + "Run", a, b, r, "teal", parent=root, seg=12)
    for p in here[1:-1]:
        k.ball(name + "Bend", r, p, "teal", root)
    k.show(root, states)


def wire(k, name, points, parent=None):
    for a, b in zip(points, points[1:]):
        k.rod(name, a, b, 0.02, "dark", parent=parent, seg=10)


def bench(k, parent, x, y, z, w):
    k.box("TableTop", (w, 0.72, 0.06), (x, y, z), "wood", parent)
    for dx in (-w / 2 + 0.08, w / 2 - 0.08):
        for dy in (-0.28, 0.28):
            k.box("TableLeg", (0.06, 0.06, 0.62), (x + dx, y + dy, z - 0.34), "wood", parent)


def key(k, parent, x, y, z, states):
    k.box("KeyBase", (0.44, 0.20, 0.05), (x, y, z + 0.055), "dark", parent)
    k.box("KeyPost", (0.06, 0.12, 0.13), (x - 0.02, y, z + 0.13), "stone", parent)
    arm = k.empty("KeyArm", (x - 0.02, y, z + 0.21), parent)
    k.box("KeyLever", (0.44, 0.06, 0.04), (0.02, 0, 0), "stone", arm)
    k.rod("KeyKnob", (0.20, 0, 0.0), (0.20, 0, 0.09), 0.065, "dark", parent=arm)
    k.animate(arm, "rotation_euler", [(0, math.radians(a), 0) for a in states])


def coil(k, parent, x, y, z):
    k.rod("InductionCoil", (x - 0.24, y, z + 0.17), (x + 0.24, y, z + 0.17), 0.12, "stone", parent=parent)
    for dx in (-0.26, 0.26):
        k.box("CoilEnd", (0.04, 0.30, 0.30), (x + dx, y, z + 0.18), "wood", parent)


def battery(k, parent, x, y, z):
    for i in range(3):
        k.rod("BatteryCell", (x + 0.17 * (i - 1), y, z + 0.03), (x + 0.17 * (i - 1), y, z + 0.27), 0.07, "support", parent=parent)


def receiver(k, parent, x, y, z):
    """Hand telephone t', standing on its flared end."""
    k.lathe("TelephoneReceiver", [(0.15, 0), (0.15, 0.10), (0.06, 0.28), (0.05, 0.8), (0.07, 1)], (x, y, z + 0.03),
            (x, y, z + 0.50), "dark", parent, 22)


def build(k):
    # Ground, track and pole line.
    k.box("Ground", (RIGHT - LEFT, 4.2, 0.12), ((LEFT + RIGHT) / 2, 0.15, -0.06), "rule")
    for i in range(14):
        k.box("Tie", (0.22, 2.1, 0.07), (-1.15 + 0.54 * i, 0, 0.035), "support")
    for y in (-0.62, 0.62):
        k.box("Rail", (7.4, 0.08, 0.12), (2.5, y, 0.13), "stone")
    for x in (-4.45, -0.35, 5.9):
        k.rod("Pole", (x, SIDE + 0.12, 0), (x, SIDE + 0.12, 4.5), 0.075, "wood", r1=0.06)
        for z in WIRES:
            k.rod("Insulator", (x, SIDE + 0.12, z), (x, SIDE - 0.05, z), 0.045, "surface")
    # Each wire is cut and joined through its own metal plate; plate a5 below goes to the station.
    for z in WIRES:
        k.rod("TelegraphWire", (LEFT, SIDE, z), (PLATE_X - 0.6, SIDE, z), 0.02, "dark", seg=10)
        k.rod("TelegraphWire", (PLATE_X + 0.6, SIDE, z), (RIGHT, SIDE, z), 0.02, "dark", seg=10)
        k.box("PlateA", (1.2, 0.62, 0.05), (PLATE_X, SIDE, z), "support")
    k.box("PlateA5", (1.2, 0.62, 0.05), (PLATE_X, SIDE, 3.28), "stone")

    # Station: coil, battery and key on one side of switch s', telephone on the other, then the ground plate.
    tz = 0.72
    bench(k, None, -3.00, -0.75, tz, 2.3)
    coil(k, None, -2.90, -0.62, tz)
    battery(k, None, -3.60, -0.62, tz)
    key(k, None, -2.27, -0.86, tz, (9, 9, 9))
    receiver(k, None, -3.95, -0.90, tz)
    down = [(PLATE_X, SIDE, 3.26), (PLATE_X, SIDE, 1.45), (PLATE_X, -0.62, 1.45), (PLATE_X, -0.62, tz + 0.29)]
    wire(k, "Line5", down)
    wire(k, "BatteryWire", [(-3.43, -0.62, tz + 0.15), (-3.16, -0.62, tz + 0.15)])
    wire(k, "KeyWire", [(-2.64, -0.62, tz + 0.10), (-2.27, -0.62, tz + 0.10), (-2.27, -0.76, tz + 0.10)])
    wire(k, "GroundWire", [(-2.80, -0.80, tz + 0.10), (-2.80, -1.18, tz + 0.10), (-2.80, -1.18, 0.02)])
    k.box("GroundPlateG", (0.42, 0.30, 0.06), (-2.80, -1.18, 0.03), "stone")
    signal(k, "StationSignal", list(reversed(down)), (1, 1, 1))
    for i, z in enumerate(WIRES):
        signal(k, f"WireSignal{i}", [(PLATE_X + 0.6, SIDE, z), (5.6, SIDE, z)], (1, 1, 1), r=0.036)

    # The car. Its near wall is left out; it rolls slowly to the right through all three states.
    car = k.empty("Car", (0, 0, 0))
    bake(car, "location", lambda u: (0.55 * u - 0.35, 0, 0))
    x0, x1, fz, top = 0.55, 4.95, 0.85, 2.72
    mid = (x0 + x1) / 2
    k.box("CarFloor", (x1 - x0 + 0.5, 1.7, 0.14), (mid, 0, fz - 0.07), "case", car)
    k.box("FarWall", (x1 - x0, 0.06, top - fz), (mid, 0.80, (top + fz) / 2), "surface", car)
    for i in range(5):
        k.box("Window", (0.52, 0.03, 0.55), (x0 + 0.55 + 0.825 * i, 0.765, 1.98), "rule", car)
    for x in (x0, x1):
        k.box("EndWall", (0.08, 1.66, top - fz), (x, 0, (top + fz) / 2), "case", car)
    arch = [(0.98 * math.cos(math.radians(a)), 0.26 * math.sin(math.radians(a))) for a in range(0, 181, 12)]
    k.prism("MetalRoofR", [(y, z + top) for y, z in arch], x1 - x0 + 0.7, "copper", "X", mid, car)
    for ax in (1.15, 1.85, 3.65, 4.35):
        k.rod("Axle", (ax, -0.74, 0.50), (ax, 0.74, 0.50), 0.05, "dark", parent=car)
        for y in (-0.62, 0.62):
            wheel = k.empty("WheelTurn", (ax, y, 0.50), car)
            k.rod("Wheel", (0, -0.06, 0), (0, 0.06, 0), 0.31, "stone", parent=wheel)
            k.box("WheelMark", (0.42, 0.14, 0.05), (0, 0, 0), "dark", wheel)
            bake(wheel, "rotation_euler", lambda u: (0, 0.55 * u / 0.31, 0))
    for a, b in ((1.15, 1.85), (3.65, 4.35)):
        k.box("TruckFrame", (b - a + 0.5, 1.0, 0.12), ((a + b) / 2, 0, 0.66), "support", car)

    cz = 1.40
    bench(k, car, 3.05, -0.15, cz, 2.7)
    # Condenser D: two forked plates in the wire from the roof.
    k.box("CondenserUpper", (0.40, 0.30, 0.05), (2.35, -0.15, 2.40), "stone", car)
    k.box("CondenserLower", (0.40, 0.30, 0.05), (2.35, -0.15, 2.24), "stone", car)
    drop = [(2.35, -0.15, 2.22), (2.35, -0.15, cz + 0.40)]
    wire(k, "RoofWire", [(2.35, -0.15, 2.95), (2.35, -0.15, 2.42)], car)
    wire(k, "RoofWire", drop, car)
    receiver(k, car, 2.35, -0.15, cz)
    earth = [(2.20, -0.22, cz + 0.08), (1.15, -0.22, cz + 0.08), (1.15, -0.22, 0.52)]
    wire(k, "AxleWire", earth, car)
    coil(k, car, 3.00, -0.05, cz)
    battery(k, car, 3.62, -0.05, cz)
    key(k, car, 4.05, -0.32, cz, (-7, -7, -7))
    # Tension-changer T of Fig. 6: a drum with carbon blocks set in its rim.
    k.rod("TensionChangerT", (3.42, -0.42, cz + 0.24), (3.42, -0.32, cz + 0.24), 0.17, "support", parent=car)
    for i in range(10):
        a = 2 * math.pi * i / 10
        k.box("CarbonBlock", (0.05, 0.03, 0.05), (3.42 + 0.145 * math.cos(a), -0.43, cz + 0.24 + 0.145 * math.sin(a)), "dark", car)
    k.box("DrumPost", (0.06, 0.06, 0.24), (3.42, -0.29, cz + 0.12), "stone", car)

    # Across the air gap to the roof, then down through the car to the axle and rail.
    for i in range(5):
        gap = k.empty("AcrossGap", (0.95 + 0.90 * i, SIDE - 0.02, 3.48), car)
        k.arrow("GapArrow", (0, 0, 0), (0, -0.72, -0.60), "teal", 0.06, gap)
        k.show(gap, (0, 1, 1))
    signal(k, "RoofSignal", [(2.35, -0.15, 2.95), (2.35, -0.15, 2.43)], (0, 0, 1), car, 0.055)
    signal(k, "CarSignal", drop, (0, 0, 1), car, 0.055)
    signal(k, "AxleSignal", earth, (0, 0, 1), car, 0.055)
    for r in (0.30, 0.46, 0.62):
        arc = [(2.35 - r * math.cos(math.radians(a)), -0.32, cz + 0.12 + r * math.sin(math.radians(a))) for a in range(5, 66, 10)]
        ring = k.empty("Buzz", arc[3], car)
        k.tube("BuzzArc", [tuple(p - q for p, q in zip(pt, arc[3])) for pt in arc], 0.03, "teal", ring)
        k.show(ring, (0, 0, 1))
    k.camera(az=-14, el=11, margin=0.02)


run(__file__, build, steps=("key-down", "across-the-gap", "in-the-car"))
