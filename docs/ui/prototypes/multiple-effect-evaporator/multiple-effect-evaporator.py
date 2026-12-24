"""Illustrative schematic of Norbert Rillieux's evaporating pans, US patent 4,879, December 10, 1846.

Figs. 12, 13, 14: three sirup pans A', A", A"' in a row, cut across as in Fig. 13. Tubes D' run through
the juice. Vapor leaves the bonnet E' by pipe F', enters the hollow beam at G', goes down a hollow
pillar to a receiver, and climbs the next hollow pillar into compartment N' and the next set of tubes.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from bs_invention_kit import run

PITCH, RADIUS, AXIS = 3.5, 1.12, 2.55  # pan spacing, pan radius, height of pan axis
POST = 1.42                            # pillars stand this far either side of a pan
BEAM = 2.86                            # center height of the hollow beam
FRONT = -0.42                          # beam and pillars stand in front of the pans
LEVEL = 0.10                           # juice surface above the pan axis


def tube_spots():
    spots = []
    for row, z in enumerate((-0.22, -0.44, -0.66, -0.88)):
        reach = math.sqrt((RADIUS - 0.14) ** 2 - z**2)
        n = int(2 * reach / 0.27)
        spots += [((i - (n - 1) / 2) * 0.27, z) for i in range(n)]
    return spots


def pan(k, i, heated):
    x = (i - 1) * PITCH
    root = k.empty(f"Pan{i + 1}", (x, 0, AXIS))
    k.shell("PanShell", RADIUS + 0.06, RADIUS, (0, 0, 0), (0, 2.3, 0), "case", parent=root, seg=56)
    k.rod("BackHead", (0, 2.25, 0), (0, 2.3, 0), RADIUS + 0.05, "support", parent=root, seg=56)
    a0 = math.asin(LEVEL / RADIUS)
    arc = [math.pi - a0 + (math.pi + 2 * a0) * j / 28 for j in range(29)]
    k.prism("Juice", [(0.995 * RADIUS * math.cos(a), 0.995 * RADIUS * math.sin(a)) for a in arc], 2.15, "sand", "Y", 1.12, root)
    hot = k.empty("Heat", (0, 0, 0), root)
    for tx, tz in tube_spots():
        k.rod("TubeD", (tx, -0.10, tz), (tx, 0.4, tz), 0.10, "support", parent=root, seg=18)
        k.rod("SteamInTube", (tx, -0.115, tz), (tx, -0.10, tz), 0.075, "teal", parent=hot, seg=16)
    k.cut(hot, heated)
    # Bonnet E' with vapor pipe F' inside, leading to the front.
    k.shell("BonnetE", 0.42, 0.37, (0, 1.05, 0.98), (0, 1.05, 1.92), "case", parent=root, arc=230, start=155)
    k.lathe("BonnetCap", [(0.46, 0), (0.46, 0.35), (0.25, 0.9), (0.12, 1.0)], (0, 1.05, 1.92), (0, 1.05, 2.12), "support", root)
    k.tube("PipeF", [(0.0, 1.05, 1.80), (0.0, 1.05, 1.0), (0.05, 0.98, 0.72), (0.18, 0.75, 0.52), (0.40, 0.2, 0.36),
                     (0.52, FRONT + 0.10, BEAM - AXIS)], 0.12, "support", root)
    # Discharge pipe H' with stop-cock I'.
    k.rod("DischargeH", (0, 1.2, -RADIUS - 0.7), (0, 1.2, -RADIUS), 0.09, "support", parent=root)
    k.ball("StopCock", 0.16, (0, 1.2, -RADIUS - 0.35), "dark", root)

    # Hollow beam, open toward us, divided into N' (left) and G' (right); hollow pillars at both ends.
    b = BEAM - AXIS
    w = 2 * POST + 0.36
    k.box("BeamBack", (w, 0.04, 0.36), (0, FRONT + 0.14, b), "surface", root)
    k.box("BeamTop", (w, 0.30, 0.05), (0, FRONT, b + 0.20), "stone", root)
    for s in (-1, 1):
        k.box("BeamEnd", (0.05, 0.30, 0.45), (s * (w / 2), FRONT, b), "stone", root)
        inner = POST - 0.17
        gap = 0.62 if s < 0 else 0.0  # N' opens down to the front of the tubes
        k.box("BeamFloor", (inner - gap, 0.30, 0.05), (s * (gap + (inner - gap) / 2), FRONT, b - 0.20), "stone", root)
        k.shell("PillarK", 0.17, 0.12, (s * POST, FRONT, 0.42 - AXIS), (s * POST, FRONT, b - 0.18), "stone",
                arc=190, start=175, parent=root)
        k.rod("ValveStem", (s * POST, FRONT, b + 0.20), (s * POST, FRONT, b + 0.52), 0.035, "dark", parent=root)
        k.rod("ValveWheel", (s * POST, FRONT, b + 0.50), (s * POST, FRONT, b + 0.57), 0.17, "dark", parent=root)
    k.box("Divider", (0.05, 0.30, 0.40), (0.06, FRONT, b), "stone", root)


def flow(k, name, points, states, tip):
    """A teal stream drawn as a pipe-line with an arrowhead, grown from where it starts."""
    root = k.empty(name, points[0])
    here = [tuple(a - b for a, b in zip(p, points[0])) for p in points]
    for a, b in zip(here, here[1:]):
        k.rod(name + "Line", a, b, 0.07, "teal", parent=root, seg=16)
    for p in here[1:-1]:
        k.ball(name + "Bend", 0.07, p, "teal", root)
    end = here[-1]
    k.lathe(name + "Head", [(0.15, 0), (0.001, 1)], end, tuple(a + b for a, b in zip(end, tip)), "teal", root, 18)
    k.cut(root, states)


def build(k):
    for i in range(3):
        pan(k, i, ((1, 1, 1), (0, 1, 1), (0, 0, 1))[i])
        x = (i - 1) * PITCH
        on = ((1, 1, 1), (0, 1, 1), (0, 0, 1))[i]
        out = ((0, 1, 1), (0, 0, 1), (0, 0, 1))[i]
        y = FRONT - 0.03
        # Steam or vapor climbs the left pillar, turns into N' and drops to the tube ends.
        if i == 0:
            flow(k, "SteamIn", [(x - POST - 0.85, y, 0.24), (x - POST, y, 0.24), (x - POST, y, BEAM), (x - 0.32, y, BEAM), (x - 0.32, y, BEAM - 0.36)],
                 on, (0, 0, -0.26))
        # Vapor rises from the juice into the bonnet.
        for dx in (-0.62, -0.22):
            flow(k, "VaporRises", [(x + dx, 0.30, AXIS + LEVEL + 0.12), (x + dx, 0.30, AXIS + 0.60)], out,
                 (-dx * 0.2, 0, 0.26))
        flow(k, "VaporInBonnet", [(x - 0.17, 0.95, AXIS + 1.12), (x - 0.17, 0.95, AXIS + 1.45)], out, (0.03, 0, 0.26))
        # Out of pipe F', along G', down the right pillar, through the receiver, up into the next pan.
        start = [(x + 0.52, y, BEAM), (x + POST, y, BEAM)]
        if i < 2:
            nx = x + PITCH
            flow(k, "VaporAcross", start + [(x + POST, y, 0.24), (nx - POST, y, 0.24), (nx - POST, y, BEAM), (nx - 0.32, y, BEAM),
                                            (nx - 0.32, y, BEAM - 0.36)], out, (0, 0, -0.26))
        else:
            flow(k, "VaporToCondenser", start + [(x + POST, y, 0.24), (x + POST + 0.75, y, 0.24)], out, (0.28, 0, 0))

    # Receivers under the pillars, open toward us; the ends lead from the boiler and to the condenser.
    for x0, x1 in ((-PITCH - POST - 1.0, -PITCH - POST + 0.30), (-PITCH + POST - 0.30, -POST + 0.30),
                   (POST - 0.30, PITCH - POST + 0.30), (PITCH + POST - 0.30, PITCH + POST + 1.15)):
        k.shell("ReceiverP", 0.27, 0.21, (x0, FRONT, 0.24), (x1, FRONT, 0.24), "stone", arc=200, start=-100)
    # Pipes that pass the thickening juice to the next pan, each with a valve.
    for x in (-PITCH / 2, PITCH / 2):
        k.rod("JuicePipe", (x - PITCH / 2 + RADIUS - 0.05, 1.3, AXIS - 0.45), (x + PITCH / 2 - RADIUS + 0.05, 1.3, AXIS - 0.45), 0.08, "support")
        k.ball("JuiceValve", 0.15, (x, 1.3, AXIS - 0.45), "dark")
    k.camera(az=0, el=11, margin=0.03)


run(__file__, build, steps=("first-pan", "second-pan", "third-pan"))
