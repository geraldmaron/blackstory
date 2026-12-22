"""Illustrative schematic of the gamma-electric cell of Henry T. Sampson and George H. Miley,
US patent 3,591,860, July 6, 1971. Fig. 1: principal collector 10 with cylindrical collectors 12, 14,
ground rod 16 and grid 18, cast in one piece of dielectric 38, with cables 22, 24 and a voltmeter.
The cell is cut in half on y = 0. Embedded parts stand 0.03 proud of the cut so their edges read.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from bs_invention_kit import run

P = 0.03


def half(k, name, ro, ri, z0, z1, ink):
    """Back half of a cylinder or tube, brought P in front of the cut."""
    a, b = (0, -P, z0), (0, -P, z1)
    if ri:
        return k.shell(name, ro, ri, a, b, ink, arc=180, start=180, seg=64)
    return k.lathe(name, [(ro, 0), (ro, 1)], a, b, ink, seg=64, arc=180, start=180)


def build(k):
    k.lathe("Dielectric38", [(1.30, 0), (1.30, 1)], (0, 0, 0), (0, 0, 3.7), "surface", seg=64, arc=180, start=180)
    half(k, "PrincipalCollector10", 1.12, 0, 0.27, 1.20, "stone")
    half(k, "Collector12", 1.12, 1.05, 1.20, 2.96, "copper")
    half(k, "Collector14", 0.45, 0.38, 1.20, 2.96, "copper")
    k.rod("GroundRod16", (0, -P, 1.72), (0, -P, 3.32), 0.035, "dark")
    # Grid 18: a wire cylinder between collectors 12 and 14.
    for i in range(9):
        a = math.pi * i / 8
        x, y = 0.75 * math.cos(a), 0.75 * math.sin(a) - P
        k.tube(f"GridWire{i}", [(x, y, 1.70), (x, y, 3.24)], 0.022, "dark", seg=8)
    for i in range(6):
        z = 1.70 + 0.308 * i
        k.tube(f"GridHoop{i}", [(0.75 * math.cos(math.pi * j / 24), 0.75 * math.sin(math.pi * j / 24) - P, z) for j in range(25)],
               0.022, "dark", seg=8)
    k.tube("GroundWire20", [(-0.75, -P, 3.24), (0, -P, 3.24)], 0.02, "dark", seg=8)

    # Ground cable 22 to rod 16; signal cable 24 to collector 10.
    k.rod("GroundCore26", (0, -P, 3.24), (0.45, -P, 3.24), 0.02, "dark")
    k.rod("GroundCable22", (0.45, -P, 3.24), (1.75, -P, 3.24), 0.075, "support")
    k.rod("SignalCore32", (0, -P, -0.2), (0, -P, 0.72), 0.03, "dark")
    k.rod("SignalInsulator36", (0, -P, -0.2), (0, -P, 0.45), 0.08, "wood")
    k.rod("SignalCable24", (0, -P, -0.75), (0, -P, -0.2), 0.14, "support")

    # Electrostatic voltmeter: blank dial and needle, wired to both cables.
    mx, mz = 3.05, 1.55
    k.box("MeterCase", (1.35, 0.5, 1.15), (mx, 0.1, mz), "case")
    k.box("MeterDial", (1.13, 0.04, 0.85), (mx, -0.17, mz + 0.05), "surface")
    for i in range(7):
        a = math.radians(150 - 20 * i)
        c, s = math.cos(a), math.sin(a)
        k.rod(f"Tick{i}", (mx + 0.50 * c, -0.20, mz - 0.25 + 0.50 * s), (mx + 0.58 * c, -0.20, mz - 0.25 + 0.58 * s), 0.012, "dark", seg=8)
    pivot = k.empty("NeedlePivot", (mx, -0.22, mz - 0.25))
    k.rod("Needle", (0, 0, 0), (0, 0, 0.47), 0.02, "dark", r1=0.008, parent=pivot)
    k.rod("NeedleHub", (mx, -0.25, mz - 0.25), (mx, -0.18, mz - 0.25), 0.05, "dark")
    r = math.radians
    k.animate(pivot, "rotation_euler", [(0, r(-58), 0), (0, r(-46), 0), (0, r(48), 0)])
    k.tube("GroundLead", [(1.75, -P, 3.24), (mx, -P, 3.24), (mx, -P, mz + 0.57)], 0.025, "dark", seg=10)
    k.tube("SignalLead", [(0, -P, -0.75), (0, -P, -1.0), (mx, -P, -1.0), (mx, -P, mz - 0.57)], 0.025, "dark", seg=10)

    # Gamma rays 40, then the electrons they scatter, moving forward onto the collectors.
    for i in range(5):
        x = -0.5 + 0.25 * i
        k.show(k.arrow(f"Gamma{i}", (x, 0.1, 4.75), (x, 0.1, 3.78), "teal", 0.025), (0, 1, 1))
    start = [(-0.90, 3.35), (-0.60, 3.10), (-0.22, 2.75), (0.20, 3.05), (0.60, 3.10), (0.92, 3.06),
             (-0.88, 2.35), (0.90, 2.45), (-0.56, 2.55), (0.58, 2.30), (-0.20, 1.95), (0.20, 1.85)]
    end = [(-1.02, 2.85), (-0.48, 2.86), (-0.34, 2.25), (0.34, 2.45), (0.48, 2.85), (1.02, 2.70),
           (-0.92, 1.24), (0.92, 1.24), (-0.60, 1.24), (0.60, 1.24), (-0.20, 1.24), (0.20, 1.24)]
    for i, (a, b) in enumerate(zip(start, end)):
        e = k.ball(f"Electron{i}", 0.065, (a[0], -0.07, a[1]), "teal")
        k.show(e, (0, 1, 1))
        k.animate(e, "location", [(a[0], -0.07, a[1]), (a[0], -0.07, a[1]), (b[0], -0.07, b[1])])
    k.camera(az=16, el=18, margin=0.04)


run(__file__, build, steps=("inside", "gamma-rays", "voltage"))
