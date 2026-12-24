"""Illustrative schematic of Alexander Miles's elevator, US patent 371,207, October 11, 1887.

Figs. 1, 2, 3, 5, 7. Belt C is fastened to the top and bottom of the cage front and runs over drums
D, D' at the head and foot of the shaft, so it closes the shaft openings above and below the cage.
Levers h (copper) pivot on the cage at h'. Rollers k on their lower ends follow curved grooves q in
plates r beside the landing, and slotted upper ends slide the cage doors e.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from bs_invention_kit import run

HALF, HEIGHT = 1.2, 1.62        # half the door opening, and the cage height
PIVOT = (1.28, 0.29)            # lever fulcrum h' above the cage floor
LOWER, PIN_Z = 0.41, 1.42       # roller arm of the lever; height of door pin i
OPEN, SHUT = math.radians(10), math.radians(46)
REACH = 0.62                    # the groove runs this far above and below its middle
BELOW = (1.12, 0.40, 0.0)       # how far the cage floor is below the landing
R = 0.40                        # drums
TOP, FOOT = 2.38, -1.98         # drum centers
BELT = 1.62                     # half the belt width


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


def below(u):
    i = min(1, int(u))
    return BELOW[i] + (BELOW[i + 1] - BELOW[i]) * (u - i)


def lean(d):
    """Lever angle from upright when the cage floor is d below the landing."""
    return OPEN + (SHUT - OPEN) * min(1.0, abs(d) / REACH) ** 1.5


def opening(d):
    """How far door pin i has moved from the middle of the cage toward the side."""
    return (PIN_Z - PIVOT[1]) * (math.tan(SHUT) - math.tan(lean(d)))


def build(k):
    cage = k.empty("CageB", (0, 0, 0))
    bake(cage, "location", lambda u: (0, 0, -below(u)))
    side = HALF + 0.38
    k.box("CageFloor", (2 * side, 0.70, 0.12), (0, 0.41, -0.06), "case", cage)
    k.box("CageTop", (2 * side, 0.70, 0.10), (0, 0.41, HEIGHT + 0.05), "case", cage)
    k.box("CageBack", (2 * side, 0.03, HEIGHT), (0, 0.745, HEIGHT / 2), "surface", cage)
    for s in (-1, 1):
        k.box("CageSide", (0.05, 0.66, HEIGHT), (s * (side - 0.025), 0.40, HEIGHT / 2), "case", cage)
        k.box("CageFront", (0.36, 0.05, HEIGHT), (s * (HALF + 0.18), 0.085, HEIGHT / 2), "case", cage)
    k.box("TrackG", (2 * side, 0.03, 0.05), (0, 0.0, HEIGHT - 0.05), "dark", cage)

    for s in (-1, 1):
        # Three door sections e; the one nearest the middle carries pin i and gathers the others.
        for n in range(3):
            y = -0.065 + 0.045 * n
            door = k.empty("DoorSection", (0, 0, 0), cage)
            x = s * (0.2 + 0.4 * n)
            k.box("DoorE", (0.395, 0.035, HEIGHT - 0.16), (x, y, (HEIGHT - 0.16) / 2 + 0.01), "wood", door)
            for z, h in ((0.36, 0.52), (1.02, 0.62)):
                k.box("DoorPanel", (0.28, 0.012, h), (x, y - 0.02, z), "rule", door)
            for dx in (-0.12, 0.12):
                k.rod("WheelF", (x + dx, y - 0.03, HEIGHT - 0.02), (x + dx, y + 0.01, HEIGHT - 0.02), 0.05, "stone", parent=door)
            bake(door, "location", lambda u, s=s, n=n: (s * max(0.0, opening(below(u)) - 0.4 * n), 0, 0))
            if n == 0:
                pin_x = PIVOT[0] - (PIN_Z - PIVOT[1]) * math.tan(SHUT)
                k.rod("PinI", (s * pin_x, -0.30, PIN_Z), (s * pin_x, -0.06, PIN_Z), 0.035, "dark", parent=door)

        # Lever h with slot h2, spindle j and roller-wheel k.
        lever = k.empty("LeverH", (s * PIVOT[0], -0.20, PIVOT[1]), cage)
        k.box("Lever", (0.105, 0.05, 1.72 + LOWER), (0, 0, (1.72 - LOWER) / 2), "copper", lever)
        k.box("SlotH2", (0.045, 0.012, 0.62), (0, -0.026, 1.34), "dark", lever)
        k.rod("FulcrumH", (0, -0.05, 0), (0, 0.27, 0), 0.045, "dark", parent=lever)
        k.rod("SpindleJ", (0, -0.30, -LOWER), (0, 0, -LOWER), 0.03, "dark", parent=lever)
        k.rod("RollerK", (0, -0.34, -LOWER), (0, -0.16, -LOWER), 0.075, "copper", parent=lever)
        bake(lever, "rotation_euler", lambda u, s=s: (0, -s * lean(below(u)), 0))

        # Plates r, one on each side of groove q, fixed to the shaft at the landing.
        path = []
        for i in range(25):
            d = REACH - 2 * REACH * i / 24
            a = lean(d)
            path.append((s * (PIVOT[0] + LOWER * math.sin(a)), PIVOT[1] - LOWER * math.cos(a) - d))
        zlo, zhi = path[0][1] - 0.02, path[-1][1] + 0.02
        inner = [(x - s * 0.095, z) for x, z in path]
        outer = [(x + s * 0.095, z) for x, z in path]
        k.prism("PlateInner", inner + [(s * 1.02, zhi), (s * 1.02, zlo)], 0.07, "support", "Y", -0.46, None)
        k.prism("PlateOuter", outer + [(s * 1.80, zhi), (s * 1.80, zlo)], 0.07, "support", "Y", -0.46, None)
        for edge, name in ((inner, "FlangeInner"), (outer, "FlangeOuter")):
            k.tube(name, [(x, -0.50, z) for x, z in edge], 0.018, "dark")

        # Uprights A' (the front ones notched back to the belt) and the landing floor.
        for y in (0.0, 2 * R + 0.05):
            k.box("UprightA", (0.16, 0.16, TOP - FOOT), (s * (BELT + 0.10), y + 0.02, (TOP + FOOT) / 2), "wood")
        k.box("PlateMount", (0.10, 0.46, 0.10), (s * 1.75, -0.26, zlo + 0.12), "wood")
        k.box("PlateMount", (0.10, 0.46, 0.10), (s * 1.75, -0.26, zhi - 0.12), "wood")
        k.box("LandingFloor", (1.0, 1.35, 0.13), (s * 2.30, 0.20, -0.065), "rule")

    # Drums D, D' and the fixed runs of belt C.
    for z, half in ((TOP, 0), (FOOT, 180)):
        k.rod("DrumD", (-BELT, R + 0.02, z), (BELT, R + 0.02, z), R - 0.02, "stone")
        k.rod("DrumShaft", (-BELT - 0.32, R + 0.02, z), (BELT + 0.32, R + 0.02, z), 0.06, "dark")
        arc = [(R * math.cos(math.radians(a + half)), R * math.sin(math.radians(a + half))) for a in range(0, 181, 10)]
        ring = arc + [(p * 1.04, q * 1.04) for p, q in reversed(arc)]
        k.prism("BeltOnDrum", [(p + R + 0.02, q + z) for p, q in ring], 2 * BELT, "sand", "X", 0)
    k.box("BeltBack", (2 * BELT, 0.016, TOP - FOOT), (0, 2 * R + 0.028, (TOP + FOOT) / 2), "sand")

    # The two front runs end at the cage and lengthen or shorten as it moves.
    upper = k.box("BeltAbove", (2 * BELT, 0.016, 1.0), (0, 0.012, 0), "sand")
    lower = k.box("BeltBelow", (2 * BELT, 0.016, 1.0), (0, 0.012, 0), "sand")
    bake(upper, "scale", lambda u: (1, 1, TOP - HEIGHT - 0.10 + below(u)))
    bake(upper, "location", lambda u: (0, 0.012, (TOP + HEIGHT + 0.10 - below(u)) / 2))
    bake(lower, "scale", lambda u: (1, 1, -0.12 - below(u) - FOOT))
    bake(lower, "location", lambda u: (0, 0.012, (-0.12 - below(u) + FOOT) / 2))

    # Cross-strips c ride with the belt, over the drums and down the back.
    run_len, half_turn = TOP - FOOT, math.pi * (R + 0.02)

    def spot(q):
        """Place and slope of the belt at distance q up the front run from the foot."""
        loop = 2 * run_len + 2 * half_turn
        q %= loop
        if q < run_len:
            return (0, 0.0, FOOT + q), (0, 0, 0)
        q -= run_len
        if q < half_turn:
            a = math.pi * q / half_turn
            return (0, R + 0.02 - (R + 0.03) * math.cos(a), TOP + (R + 0.03) * math.sin(a)), (-a, 0, 0)
        q -= half_turn
        if q < run_len:
            return (0, 2 * R + 0.045, TOP - q), (0, 0, 0)
        a = math.pi * (q - run_len) / half_turn
        return (0, R + 0.02 + (R + 0.03) * math.cos(a), FOOT - (R + 0.03) * math.sin(a)), (-a, 0, 0)

    start = HEIGHT + 0.10 - BELOW[0] - FOOT + 0.06
    free = 2 * run_len + 2 * half_turn - (HEIGHT + 0.22) - 0.12
    for i in range(18):
        strip = k.box("StripC", (2 * BELT + 0.06, 0.03, 0.055), (0, 0, 0), "wood")
        at = start + free * i / 17
        bake(strip, "location", lambda u, at=at: spot(at + BELOW[0] - below(u))[0])
        bake(strip, "rotation_euler", lambda u, at=at: spot(at + BELOW[0] - below(u))[1])
    k.camera(az=16, el=9, margin=0.03)


run(__file__, build, steps=("between-floors", "arriving", "at-the-landing"))
