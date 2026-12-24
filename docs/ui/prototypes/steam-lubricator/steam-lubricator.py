"""Illustrative schematic of Elijah McCoy's lubricator, US patent 129,843, July 23, 1872.

The single figure, a lengthwise section: oil-cup A with cover B, hollow stem C, tube D up the middle,
rod a with valve b on top and piston d at the bottom (copper), spring e between the piston and a
shoulder in the stem, thumb-screw E above the valve, faucet G. The cylinder wall below is ours.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from bs_invention_kit import run

ARC, START = 215, -20  # the near side of every casing is cut away
LIFT = (0.0, 0.46, 0.15)
SCREW = (0.56, 0.56, 0.25)  # gap left under the thumb-screw when the valve is shut
SHOULDER, PISTON, MOUTH = -0.42, -1.42, 1.96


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


def between(values):
    def fn(u):
        i = min(1, int(u))
        return values[i] + (values[i + 1] - values[i]) * (u - i)
    return fn


def turned(k, name, section, ink, parent=None, arc=ARC, start=START, seg=56):
    """Revolve a closed (radius, z) outline about Z."""
    n = int(seg * arc / 360) + 1
    verts = []
    for i in range(n):
        a = math.radians(start + arc * i / (n - 1))
        verts += [(r * math.cos(a), r * math.sin(a), z) for r, z in section]
    m = len(section)
    faces = [(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j)
             for i in range(n - 1) for j in range(m)]
    faces += [tuple(range(m)), tuple((n - 1) * m + j for j in range(m))]
    return k.mesh(name, verts, faces, ink, parent)


def build(k):
    # Cup A and stem C in one casting, with the shoulder that stops the top of the spring.
    turned(k, "CupA_StemC", [
        (1.32, 0.0), (1.38, 0.06), (1.32, 0.16), (1.30, 1.25), (1.37, 1.32), (1.37, 1.42), (1.30, 1.49), (1.30, 2.62),
        (1.18, 2.62), (1.18, 0.16), (0.24, 0.16), (0.24, SHOULDER), (0.34, SHOULDER), (0.34, -1.95), (0.50, -1.95),
        (0.50, -0.86), (0.60, -0.80), (0.60, -0.60), (0.50, -0.52), (0.50, -0.38), (0.80, -0.22)], "case")
    turned(k, "TubeD", [(0.24, SHOULDER), (0.24, MOUTH), (0.15, MOUTH), (0.15, SHOULDER)], "support")
    turned(k, "CoverB", [(1.36, 2.62), (1.40, 2.70), (1.34, 2.78), (0.55, 2.80), (0.24, 2.92), (0.24, 3.06), (0.11, 3.06),
                         (0.11, 2.74), (0.60, 2.70), (1.16, 2.62)], "case")

    # Oil fills the cup to just above the mouth of tube D.
    turned(k, "Oil", [(1.175, 0.165), (1.175, 2.12), (0.245, 2.12), (0.245, 0.165)], "water")

    # Thumb-screw E.
    screw = k.empty("ScrewTurn", (0, 0, 0))
    k.rod("ThumbScrewE", (0, 0, 0), (0, 0, 0.80), 0.105, "stone", parent=screw)
    k.lathe("ThumbScrewKnob", [(0.13, 0), (0.17, 0.25), (0.28, 0.45), (0.28, 0.75), (0.17, 1.0)], (0, 0, 0.75), (0, 0, 1.15),
            "stone", screw)
    k.box("KnobMark", (0.62, 0.07, 0.10), (0, 0, 1.02), "dark", screw)
    z0 = MOUTH + 0.10
    bake(screw, "location", lambda u: (0, 0, z0 + between(SCREW)(u)))
    bake(screw, "rotation_euler", lambda u: (0, 0, math.radians(15 + 290 * max(0, u - 1))))

    # Rod a, valve b, piston d: one part, lifted by steam and returned by the spring.
    valve = k.empty("ValveLift", (0, 0, 0))
    k.rod("RodA", (0, 0, PISTON), (0, 0, MOUTH + 0.02), 0.065, "copper", parent=valve)
    k.lathe("ValveB", [(0.30, 0), (0.30, 0.6), (0.09, 0.62), (0.09, 1)], (0, 0, MOUTH), (0, 0, MOUTH + 0.10), "copper", valve)
    k.rod("PistonD", (0, 0, PISTON - 0.12), (0, 0, PISTON), 0.31, "copper", parent=valve)
    lift = between(LIFT)
    bake(valve, "location", lambda u: (0, 0, lift(u)))
    free = SHOULDER - PISTON
    top = k.empty("SpringTop", (0, 0, SHOULDER - 0.02))
    k.coil("SpringE", (0, 0, -free + 0.05), (0, 0, 0), 0.21, 6, 0.034, "dark", top)
    bake(top, "scale", lambda u: (1, 1, (free - 0.05 - lift(u)) / (free - 0.05)))

    # Faucet G at the bottom of the cup.
    k.rod("FaucetPipeG", (1.20, 0, 0.30), (2.05, 0, 0.30), 0.09, "support")
    k.ball("FaucetBody", 0.17, (1.68, 0, 0.30), "stone")
    k.rod("FaucetPlug", (1.68, 0, 0.12), (1.68, 0, 0.72), 0.06, "dark")
    k.rod("FaucetHandle", (1.68, 0, 0.70), (1.68, 0, 0.82), 0.20, "stone")

    # A piece of the engine's steam cylinder, cut through where the stem is screwed in.
    for side in (-1, 1):
        k.box("CylinderWall", (1.75, 1.3, 0.30), (side * (0.50 + 0.875), 0.55, -1.72), "rule")
    k.box("CylinderWallBack", (1.0, 0.65, 0.30), (0, 0.875, -1.72), "rule")

    # Steam pushes up on the piston; oil goes into the tube and down past the rod.
    steam = k.empty("Steam", (0, -0.05, -2.62))
    k.arrow("SteamArrow", (0, 0, 0), (0, 0, 0.98), "teal", 0.085, steam)
    k.show(steam, (0, 1, 1))
    for side in (-1, 1):
        flow = k.empty("OilIn", (side * 0.27, -0.20, MOUTH + 0.06))
        k.tube("OilPath", [(side * 0.62, 0, 0.13), (side * 0.40, 0, 0.17), (side * 0.18, 0, 0.09)], 0.04, "teal", flow)
        k.arrow("OilHead", (side * 0.20, 0, 0.10), (0, 0, 0), "teal", 0.04, flow)
        k.show(flow, (0, 1, 0.6))
    for i, z in enumerate((1.70, 1.30, 0.90, 0.50, 0.10)):
        for side in (-1, 1):
            drop = k.ball("OilInTube", 0.06, (side * 0.112, -0.06, z), "teal", squash=(0.75, 0.75, 2.0))
            k.show(drop, (0, 1, 1 if i % 2 else 0))
    k.camera(az=-8, el=12, margin=0.03)


run(__file__, build, steps=("valve-shut", "steam-lifts", "flow-set"))
