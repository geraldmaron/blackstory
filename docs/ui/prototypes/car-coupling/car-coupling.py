"""Illustrative schematic of Andrew Jackson Beard's car coupling, US patent 594,059, November 23, 1897.

Figs. 1, 2, 4: shank 1, head 4 and side jaw 11 pivot on pin 8. Sliding lock 13 (copper) is pressed by
spring 17 into recess 18. Turning rod 19 swings levers 20, 20', which draw back lock and cross bar 21;
rods 22 and 23 open the head and jaw at the same time. Outlines are traced from Fig. 1 (100 px = 1 unit).
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from bs_invention_kit import run

# Plan outlines about pin 8. The mating coupler is the same shape turned half round.
HEAD = [(-1.74, 0.188), (-1.695, 0.438), (-1.607, 0.713), (-1.383, 0.988), (-1.107, 1.113), (-0.833, 1.15),
    (-0.432, 1.113), (-0.107, 1.0), (0.217, 0.787), (0.517, 0.463), (0.693, 0.212), (0.701, 0.17), (0.627,
    0.167), (0.595, 0.157), (0.54, 0.12), (0.519, 0.094), (0.493, 0.033), (0.493, -0.033), (0.519, -0.094),
    (0.566, -0.141), (0.627, -0.167), (0.708, -0.17), (0.705, -0.188), (0.618, -0.388), (0.393, -0.637),
    (0.142, -0.863), (-0.207, -1.038), (-0.745, -1.137), (-0.72, -0.812), (-0.583, -0.512), (-0.512, -0.188),
    (-0.507, 0.0), (-0.532, 0.212), (-0.657, 0.362), (-0.858, 0.412), (-1.058, 0.362), (-1.17, 0.212),
    (-1.195, 0.0), (-1.202, -0.163), (-1.295, -0.3), (-1.465, -0.343), (-1.657, -0.263), (-1.745, -0.062)]
HEAD_TOP = [(-1.74, 0.188), (-1.695, 0.438), (-1.607, 0.713), (-1.383, 0.988), (-1.107, 1.113), (-0.833,
    1.15), (-0.432, 1.113), (-0.107, 1.0), (0.22, 0.785), (0.22, -0.793), (0.142, -0.863), (-0.207, -1.038),
    (-0.745, -1.137), (-0.72, -0.812), (-0.583, -0.512), (-0.512, -0.188), (-0.507, 0.0), (-0.532, 0.212),
    (-0.657, 0.362), (-0.858, 0.412), (-1.058, 0.362), (-1.17, 0.212), (-1.195, 0.0), (-1.202, -0.163),
    (-1.295, -0.3), (-1.465, -0.343), (-1.657, -0.263), (-1.745, -0.062)]
HEAD_FRONT = [(-1.74, 0.188), (-1.695, 0.438), (-1.607, 0.713), (-1.383, 0.988), (-1.12, 1.107), (-1.12,
    0.279), (-1.17, 0.212), (-1.195, 0.0), (-1.202, -0.163), (-1.295, -0.3), (-1.465, -0.343), (-1.657,
    -0.263), (-1.745, -0.062)]
JAW = [(-0.75, 0.93), (-0.37, 1.1), (0.05, 0.98), (0.45, 0.63), (0.67, 0.28), (0.716, 0.17), (0.627, 0.167),
    (0.595, 0.157), (0.54, 0.12), (0.503, 0.065), (0.49, 0.0), (0.493, -0.033), (0.519, -0.094), (0.54,
    -0.12), (0.566, -0.141), (0.627, -0.167), (0.72, -0.17), (0.67, -0.28), (0.45, -0.65), (-0.05, -1.02),
    (-0.65, -1.15), (-0.95, -1.04), (-0.75, -0.77), (-0.55, -0.44), (-0.5, 0.0), (-0.65, 0.3), (-0.85, 0.41),
    (-1.08, 0.4), (-1.02, 0.63)]
HORN = [(-0.05, -1.02), (-0.65, -1.15), (-0.95, -1.04), (-0.75, -0.77), (-0.72, -0.72), (0.355, -0.72)]
MATE = (-1.17, -0.02)
TRAVEL = 0.35
BAR = 0.83
HEAD_EYE, HEAD_ROD = (-0.13, 1.04), (0.83, 0.975)
JAW_EYE, JAW_ROD = (0.18, -0.85), (0.83, -0.83)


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


def travel(u):
    return TRAVEL * min(1.0, u)


def swing(eye, end, sign, t):
    """Angle that keeps the connecting rod its fixed length when the bar moves back by t."""
    length, radius = math.dist(eye, end), math.hypot(*eye)
    ex, ey = end[0] + t, end[1]
    d = math.hypot(ex, ey)
    c = (radius**2 + d**2 - length**2) / (2 * radius * d)
    angle = math.atan2(ey, ex) + sign * math.acos(max(-1.0, min(1.0, c)))
    return (angle - math.atan2(eye[1], eye[0]) + math.pi) % (2 * math.pi) - math.pi


def coupler(k, root, tag, body, light):
    def name(n):
        return tag + n

    # Shank 1 with lugs 2, 2'. The top wall and upper lug are cut away over the lock.
    lug = [(0.57 * math.cos(math.radians(a)), 0.57 * math.sin(math.radians(a))) for a in range(90, 271, 15)]
    k.prism(name("ShankFloorLug"), lug + [(2.0, -0.57), (2.0, 0.57)], 0.29, body, "Z", 0.475, root)
    for y in (-0.46, 0.46):
        k.box(name("ShankWallLow"), (1.0, 0.22, 0.28), (1.35, y, 0.76), body, root)
        k.box(name("ShankWallHigh"), (0.6, 0.22, 0.57), (1.70, y, 1.185), body, root)
    k.box(name("TailBearing16"), (0.25, 0.70, 0.85), (1.875, 0, 1.045), body, root)
    k.prism(name("Shank1"), [(2.0, 0.33), (3.0, 0.40), (3.0, 1.70), (2.0, 1.75)], 1.14, body, "Y", 0, root)

    head = k.empty(name("HeadTurn"), (0, 0, 0), root)
    k.prism(name("HeadBottom"), HEAD, 0.33, light, "Z", 0.165, head)
    k.prism(name("HeadMiddle"), HEAD, 0.38, light, "Z", 1.05, head)
    k.prism(name("HeadTopCut"), HEAD_TOP, 0.35, light, "Z", 1.925, head)
    k.prism(name("HeadFront"), HEAD_FRONT, 2.10, light, "Z", 1.05, head)
    k.rod(name("LinkPinHole9"), (-1.47, -0.05, 2.08), (-1.47, -0.05, 2.112), 0.165, "dark", parent=head)
    k.ball(name("HeadEye"), 0.055, (*HEAD_EYE, 1.05), "dark", head)

    jaw = k.empty(name("JawTurn"), (0, 0, 0), root)
    k.prism(name("JawWingLow"), JAW, 0.21, "support", "Z", 0.735, jaw)
    k.prism(name("JawWingHigh"), JAW, 0.21, "support", "Z", 1.355, jaw)
    k.prism(name("JawHorn"), HORN, 0.83, "support", "Z", 1.045, jaw)
    k.ball(name("JawEye"), 0.055, (*JAW_EYE, 1.355), "dark", jaw)
    k.rod(name("Pin8"), (0, 0, -0.2), (0, 0, 2.22), 0.20, "stone", parent=root)
    k.rod(name("Pin8Cap"), (0, 0, 2.10), (0, 0, 2.25), 0.28, "stone", parent=root)

    # Lock 13 with tail pin 15 and spring 17.
    lock = k.empty(name("LockSlide"), (0, 0, 0), root)
    nose = [(0.66 + 0.155 * math.cos(math.radians(a)), 0.155 * math.sin(math.radians(a))) for a in range(90, 271, 15)]
    k.prism(name("Lock13"), nose + [(1.08, -0.155), (1.08, 0.155)], 0.83, "copper", "Z", 1.045, lock)
    k.rod(name("TailPin15"), (1.08, 0, 1.15), (2.02, 0, 1.15), 0.09, "copper", parent=lock)
    k.rod(name("CrossBar21"), (BAR, -0.98, 1.05), (BAR, 1.08, 1.05), 0.065, "dark", parent=lock)
    spring = k.empty(name("SpringEnd"), (1.75, 0, 1.15), root)
    k.coil(name("Spring17"), (-0.67, 0, 0), (0, 0, 0), 0.15, 5, 0.024, "dark", spring)

    # Operating rod 19 on the end of the car, and its two levers 20, 20'.
    k.box(name("CarEnd"), (0.22, 2.9, 0.62), (1.92, 0, 2.42), "wood", root)
    k.rod(name("OperatingRod19"), (1.58, -1.45, 2.33), (1.58, 1.45, 2.33), 0.09, "stone", parent=root)
    for y in (-1.2, 1.2):
        k.box(name("Bracket"), (0.24, 0.12, 0.22), (1.72, y, 2.33), "stone", root)
    lever = k.empty(name("LeverTurn"), (1.58, 0, 2.33), root)
    lean = math.atan2(1.58 - BAR, 2.33 - 1.05)
    reach = math.hypot(1.58 - BAR, 2.33 - 1.05) + 0.10
    for y in (-0.72, 0.72):
        k.box(name("Lever20"), (0.13, 0.09, reach), (0, y, -reach / 2), "stone", lever)

    # Connecting rods 22 (head) and 23 (jaw).
    rods = []
    for label, eye, end, z in (("Rod22", HEAD_EYE, HEAD_ROD, 1.05), ("Rod23", JAW_EYE, JAW_ROD, 1.355)):
        pivot = k.empty(name(label + "Pivot"), (end[0], end[1], 1.05), root)
        k.rod(name(label), (0, 0, 0), (-math.dist(eye, end), 0, z - 1.05), 0.035, "dark", parent=pivot)
        rods.append((pivot, eye, end))

    def turn(eye, end, sign):
        return lambda u: (0, 0, swing(eye, end, sign, travel(u)))

    bake(head, "rotation_euler", turn(HEAD_EYE, HEAD_ROD, 1))
    bake(jaw, "rotation_euler", turn(JAW_EYE, JAW_ROD, -1))
    bake(lock, "location", lambda u: (travel(u), 0, 0))
    bake(spring, "scale", lambda u: ((0.67 - travel(u)) / 0.67, 1, 1))
    bake(lever, "rotation_euler", lambda u: (0, math.atan2(1.58 - BAR - travel(u), 1.28), 0))
    for (pivot, eye, end), sign in zip(rods, (1, -1)):
        def aim(u, eye=eye, end=end, sign=sign):
            a = swing(eye, end, sign, travel(u)) + math.atan2(eye[1], eye[0])
            r = math.hypot(*eye)
            return (0, 0, math.atan2(r * math.sin(a) - end[1], r * math.cos(a) - end[0] - travel(u)) - math.pi)
        bake(pivot, "location", lambda u, end=end: (end[0] + travel(u), end[1], 1.05))
        bake(pivot, "rotation_euler", aim)


def build(k):
    coupler(k, k.empty("NearCoupler"), "Right", "case", "sand")
    mate = k.empty("OtherCoupler")
    mate.rotation_euler = (0, 0, math.pi)
    coupler(k, mate, "Left", "case", "surface")
    # The cars begin to part as the jaws open, then draw clear.
    bake(mate, "location", lambda u: (2 * MATE[0] - 0.30 * min(1, u) - 1.55 * max(0, u - 1), 2 * MATE[1], 0))
    k.camera(az=-6, el=56, margin=0.04)


run(__file__, build, steps=("locked", "released", "apart"))
