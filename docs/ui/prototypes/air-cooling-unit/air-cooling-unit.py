"""Illustrative schematic of the vehicle air conditioner of Joseph A. Numero and Frederick M. Jones,
US patent 2,303,857, December 1, 1942.

Figs. 1, 2, 3, 13: one casing 20 clamped under the truck floor 47 by swinging bolts 45. The near side is
cut away as in Fig. 2: radiator 105 and condenser 114 at the left, the insulated chamber with evaporator
72 (copper) and blower 89 in the middle, the engine at the right. Ducts 48, 49 reach up into the truck.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from bs_invention_kit import run

DROP = 1.25
D48, D49 = (1.75, 3.65), (3.90, 5.70)  # the two duct openings along the floor
FAN = (4.80, -1.95)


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


def stream(k, name, points, states, r=0.075):
    """Teal air path with an arrowhead on its last leg, grown from its start."""
    root = k.empty(name, points[0])
    here = [tuple(a - b for a, b in zip(p, points[0])) for p in points]
    for a, b in zip(here[:-1], here[1:-1]):
        k.rod(name + "Run", a, b, r, "teal", parent=root, seg=14)
        k.ball(name + "Bend", r, b, "teal", root)
    k.arrow(name + "Head", here[-2], here[-1], "teal", r, root)
    k.show(root, states)


def truck(k):
    """Floor 47 with plate 21 under it, both notched for the ducts, and the ducts inside the truck."""
    for z0, z1, ink, edge in ((0.02, 0.08, "dark", 0.0), (0.08, 0.40, "wood", 0.75)):
        z, h = (z0 + z1) / 2, z1 - z0
        k.box("FloorBack", (8.0 + 2 * edge, 3.1, h), (4.0, 2.55, z), ink)
        for a, b in ((-edge, D48[0]), (D48[1], D49[0]), (D49[1], 8.0 + edge)):
            k.box("FloorStrip", (b - a, 1.02, h), ((a + b) / 2, 0.49, z), ink)
    for (a, b), top in ((D48, 2.05), (D49, 1.15)):
        for x in (a + 0.03, b - 0.03):
            k.box("DuctSide", (0.06, 0.95, top + 0.02), (x, 0.52, top / 2), "surface")
        k.box("DuctBack", (b - a, 0.05, top + 0.02), ((a + b) / 2, 0.985, top / 2), "surface")
    # Extensions 52, 53 draw air from both ends of the truck, near the ceiling.
    for a, b in ((-0.6, D48[0] + 0.06), (D48[1] - 0.06, 8.6)):
        for z in (1.45, 2.05):
            k.box("DuctExtension", (b - a, 0.95, 0.05), ((a + b) / 2, 0.52, z), "surface")
        k.box("DuctExtensionBack", (b - a, 0.05, 0.60), ((a + b) / 2, 0.985, 1.75), "surface")
    k.box("DuctCover", (D48[1] - D48[0], 0.95, 0.05), (sum(D48) / 2, 0.52, 2.05), "surface")
    # Bolts 45 hang on pins from the floor plate.
    for x in (0.55, 7.55):
        k.rod("HingePin42", (x - 0.22, -0.13, -0.02), (x + 0.22, -0.13, -0.02), 0.07, "stone")
        k.rod("SwingBolt45", (x, -0.13, 0), (x, -0.13, -0.72), 0.045, "dark")
        nut = k.empty("Nut46", (x, -0.13, -0.60))
        k.rod("Nut", (0, 0, -0.05), (0, 0, 0.05), 0.12, "dark", parent=nut, seg=6)
        k.show(nut, (0, 1, 1))


def casing(k, u):
    k.box("Bottom22", (8.0, 3.9, 0.06), (4.0, 1.95, -3.03), "case", u)
    k.box("Side24", (8.0, 0.05, 3.0), (4.0, 3.875, -1.5), "case", u)
    k.box("End25", (0.05, 3.9, 3.0), (7.975, 1.95, -1.5), "case", u)
    for y in (0.03, 3.80):
        k.box("EndPost26", (0.05, 0.10, 3.0), (0.025, y, -1.5), "case", u)
    k.box("EndSill", (0.05, 3.9, 0.35), (0.025, 1.95, -2.83), "case", u)
    k.box("EndHead", (0.05, 3.9, 0.35), (0.025, 1.95, -0.175), "case", u)
    # What is left of the near side 23: the corners that carry strap plates 33.
    k.box("CornerLeft", (1.30, 0.05, 0.78), (0.65, -0.025, -0.39), "case", u)
    k.box("CornerRight", (0.80, 0.05, 0.78), (7.60, -0.025, -0.39), "case", u)
    k.box("CornerLeftSill", (1.30, 0.05, 0.30), (0.65, -0.025, -2.85), "case", u)
    for x in (0.55, 7.55):
        for dx in (-0.12, 0.12):  # slotted seat, so the bolt can swing in
            k.box("StrapSeat35", (0.13, 0.20, 0.12), (x + dx, -0.14, -0.46), "stone", u)
        k.box("StrapPlate33", (0.42, 0.03, 0.42), (x, -0.06, -0.55), "stone", u)


def insulated_chamber(k, u):
    """Insulation 81 on every side but the top, where the ducts enter, and the near side, cut away."""
    k.box("InsulationLeft", (0.24, 2.3, 2.98), (1.47, 1.15, -1.50), "rule", u)
    k.box("InsulationRight", (0.24, 2.3, 2.98), (5.87, 1.15, -1.50), "rule", u)
    k.box("InsulationBack", (4.16, 0.20, 2.98), (3.67, 2.20, -1.50), "rule", u)
    k.box("InsulationFloor", (4.16, 2.1, 0.24), (3.67, 1.05, -2.87), "rule", u)
    k.box("Partition70", (0.06, 2.1, 0.62), (3.78, 1.05, -0.31), "support", u)
    # Evaporator 72: rows of finned pipe joined end to end.
    for x in (1.68, 3.78):
        k.box("EvaporatorEnd", (0.06, 1.95, 1.50), (x, 1.05, -1.36), "support", u)
    for row in range(5):
        for col in range(4):
            y, z = 0.20 + 0.50 * col, -0.78 - 0.29 * row
            k.rod("EvaporatorPipe", (1.71, y, z), (3.75, y, z), 0.085, "copper", parent=u, seg=16)
    for col in range(9):
        k.box("Fin", (0.015, 1.85, 1.38), (1.92 + 0.205 * col, 1.10, -1.36), "surface", u)
    k.tube("Pipe77", [(3.84, 1.2, -0.72), (4.0, 1.2, -0.45), (4.3, 1.2, -0.38), (6.35, 1.2, -0.38)], 0.06, "support", u)

    # Blower 89 in its scroll casing 90, opening up through partition 92.
    fx, fz = FAN
    scroll = [(fx + (0.62 + 0.20 * i / 24) * math.cos(math.radians(a)), fz + (0.62 + 0.20 * i / 24) * math.sin(math.radians(a)))
              for i, a in enumerate(range(150, 391, 10))]
    scroll = [(scroll[0][0], -1.05)] + scroll + [(scroll[-1][0], -1.05)]
    c = 0.05
    out = [(x + (c if x > fx else -c) * min(1, abs(x - fx) / 0.4), z - (c if z < fz else 0)) for x, z in scroll]
    k.prism("BlowerScroll90", scroll + list(reversed(out)), 1.5, "support", "Y", 1.05, u)
    left, right = scroll[0][0], scroll[-1][0]
    k.box("Partition92", (left - 3.81, 2.1, 0.05), ((left + 3.81) / 2, 1.05, -1.05), "support", u)
    k.box("Partition92", (5.75 - right, 2.1, 0.05), ((right + 5.75) / 2, 1.05, -1.05), "support", u)
    k.box("BlowerBack", (1.55, 0.04, 1.65), (fx + 0.02, 1.82, -1.86), "support", u)
    fan = k.empty("FanTurn", (fx, 0.95, fz), u)
    k.rod("FanDisk", (0, 0.72, 0), (0, 0.78, 0), 0.54, "stone", parent=fan)
    k.rod("FanHub134", (0, -0.62, 0), (0, 0.80, 0), 0.09, "dark", parent=fan)
    for i in range(18):
        a = 2 * math.pi * i / 18
        vane = k.empty("VaneSeat", (0.50 * math.cos(a), 0, 0.50 * math.sin(a)), fan)
        vane.rotation_euler = (0, -a + 0.6, 0)
        k.box("Vane", (0.12, 1.35, 0.022), (0, 0.05, 0), "stone", vane)
    for i in range(3):
        a = 2 * math.pi * i / 3
        k.rod("FanSpoke", (0, -0.58, 0), (0.50 * math.cos(a), -0.58, 0.50 * math.sin(a)), 0.03, "dark", parent=fan)
    k.shell("FanRing", 0.58, 0.51, (0, -0.64, 0), (0, -0.56, 0), "stone", parent=fan)
    bake(fan, "rotation_euler", lambda v: (0, 5.2 * max(0, v - 1), 0))


def machinery(k, u):
    # Radiator 105 and condenser 114 in the left-hand compartment.
    k.box("Radiator105", (1.05, 0.40, 1.70), (0.70, 0.30, -1.70), "stone", u)
    for i in range(9):
        k.box("RadiatorFin", (0.03, 0.03, 1.66), (0.26 + 0.11 * i, 0.09, -1.70), "surface", u)
    k.box("Condenser114", (0.34, 2.9, 2.0), (0.30, 2.25, -1.60), "support", u)
    for i in range(8):
        k.box("CondenserCoil", (0.38, 2.94, 0.04), (0.30, 2.25, -0.80 - 0.23 * i), "surface", u)
    k.box("GasolineTank108", (1.9, 1.25, 1.25), (2.35, 3.15, -0.85), "support", u)
    # Compressor 80 stands on refrigerant tank 76 behind the cold chamber.
    k.rod("RefrigerantTank76", (3.6, 3.05, -2.45), (5.7, 3.05, -2.45), 0.45, "support", parent=u)
    k.box("CompressorCase80", (1.1, 0.85, 0.75), (4.7, 3.0, -1.62), "stone", u)
    for s in (-1, 1):
        k.rod("CompressorCylinder", (4.7 + 0.22 * s, 3.0, -1.30), (4.7 + 0.42 * s, 3.0, -0.55), 0.27, "stone", parent=u)
    k.rod("CompressorPulley103", (4.7, 3.48, -1.62), (4.7, 3.72, -1.62), 0.66, "dark", parent=u)
    # Gas engine 97 with starter-generator 135, belts 102, 132, and reversing valve 78.
    k.box("Engine97", (0.95, 1.35, 1.0), (6.95, 2.45, -2.1), "stone", u)
    k.box("EngineHead", (0.75, 1.15, 0.45), (6.95, 2.45, -1.38), "stone", u)
    k.tube("Exhaust98", [(7.30, 2.2, -1.35), (7.65, 2.1, -1.2), (8.25, 2.0, -1.2)], 0.09, "dark", u)
    k.rod("EnginePulley101", (6.95, 3.48, -2.1), (6.95, 3.72, -2.1), 0.30, "dark", parent=u)
    for s, z in ((1, 0.0), (-1, 0.0)):
        k.rod("Belt102", (4.7, 3.60, -1.62 + 0.64 * s), (6.95, 3.60, -2.1 + 0.28 * s), 0.035, "dark", parent=u)
    k.rod("StarterGenerator135", (6.95, 0.80, -2.1), (6.95, 1.75, -2.1), 0.70, "stone", parent=u, seg=40)
    k.rod("MotorShaft131", (6.95, 0.35, -2.1), (6.95, 3.72, -2.1), 0.08, "dark", parent=u)
    k.rod("FanPulley130", (6.95, 0.42, -2.1), (6.95, 0.56, -2.1), 0.24, "dark", parent=u)
    k.box("GeneratorFoot", (0.9, 0.8, 0.35), (6.95, 1.3, -2.83), "support", u)
    k.rod("ReversingValve78", (6.45, 1.2, -0.95), (6.45, 1.2, -0.25), 0.24, "support", parent=u)
    k.rod("ValveMotor201", (6.15, 1.2, -1.10), (6.80, 1.2, -1.10), 0.16, "dark", parent=u)
    k.tube("Pipe79", [(6.45, 1.35, -0.45), (6.45, 2.4, -0.35), (5.6, 2.9, -0.35), (5.12, 3.0, -0.50)], 0.05, "support", u)


def build(k):
    truck(k)
    unit = k.empty("Unit", (0, 0, 0))
    bake(unit, "location", lambda u: (0, 0, -DROP * (1 - min(1, u))))
    casing(k, unit)
    insulated_chamber(k, unit)
    machinery(k, unit)

    # Air: in from the ends of the truck, down through the evaporator, across, through the blower and up.
    run_ = (0, 0, 1)
    stream(k, "ReturnLeft", [(-0.75, -0.02, 1.75), (0.6, -0.02, 1.75), (2.10, -0.02, 1.75)], run_)
    stream(k, "ReturnRight", [(8.75, -0.02, 1.75), (5.0, -0.02, 1.75), (3.30, -0.02, 1.75)], run_)
    for x in (2.25, 3.15):
        stream(k, "DownDuct", [(x, -0.02, 1.35), (x, -0.02, 0.4), (x, -0.02, -0.55)], run_)
    stream(k, "ThroughCoilA", [(2.25, -0.02, -0.80), (2.25, -0.02, -1.5), (2.25, -0.02, -2.35)], run_)
    stream(k, "ThroughCoilB", [(3.15, -0.02, -0.80), (3.15, -0.02, -1.5), (3.15, -0.02, -2.35)], run_)
    stream(k, "ToBlower", [(2.25, -0.02, -2.55), (3.55, -0.02, -2.55), (4.15, -0.02, -2.50), (4.68, -0.02, -2.08)], run_)
    for x in (4.45, 5.15):
        stream(k, "ColdAirUp", [(x, -0.02, -1.25), (x, -0.02, 0.2), (x, -0.02, 1.35)], run_)
    k.camera(az=9, el=17, margin=0.02)


run(__file__, build, steps=("lowered", "clamped", "air-circulating"))
