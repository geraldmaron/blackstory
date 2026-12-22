"""Illustrative schematic of George W. Murray's planter, US patent 520,890, June 5, 1894.

Figs. 1 and 2 (150 px of an enlarged Fig. 2 = 1 unit): ground-wheels 6 turn shaft 7 and master-gear 8;
lever 9 slides the gear into pinion 37; shaft 35 and crank 36 rock slotted lever 39, which shakes hopper
21 (copper) from side to side on grooved rollers 20. Lever 49 lowers shovels 68. The near wheel and frame corner are left out.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from bs_invention_kit import run

AXLE_Z = 1.87
SHAFT_Z, CRANK_X, CRANK = 1.79, 4.03, 0.16
FULCRUM_Z, UPPER = 2.06, 0.30          # pin 38 of lever 39, and its arm up to the hopper
GEAR_R, PINION_R = 1.10, 0.25
IN_GEAR, OUT_OF_GEAR = 0.30, 0.64      # distance of the gear from the pinion's axis
PEAK = math.degrees(math.acos(-CRANK / (FULCRUM_Z - SHAFT_Z)))  # crank angle at the end of a stroke
ROCK = math.radians(20)                # swing of the rock-shafts when the shovels are up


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


def crank_angle(u):
    """Crank 36 from hanging straight down. The gear must be home before it turns."""
    if u < 1:
        return math.radians(PEAK * max(0.0, (u - 0.5) / 0.5))
    return math.radians(PEAK + (720 - 2 * PEAK) * (u - 1))


def rock(u):
    a = crank_angle(u)
    return math.atan2(CRANK * math.sin(a), FULCRUM_Z - SHAFT_Z + CRANK * math.cos(a))


def shake(u):
    return UPPER * math.tan(rock(u))


def slide(u):
    return OUT_OF_GEAR + (IN_GEAR - OUT_OF_GEAR) * min(1.0, u / 0.5)


def lifted(u):
    return ROCK * (1 - min(1.0, u))


def shovel_gang(k, y, shaft, arm_end, link_end, pivot, tip, back):
    """Standard 56 or 57, shovel-standard 66 or 67 with shovel 68, and the link and rock-arm that lift it."""
    link_end, pivot, tip = [(p[0] - back, p[1]) for p in (link_end, pivot, tip)]
    k.box("Standard", (0.10, 0.12, 2.62 - pivot[1]), (pivot[0], y, (2.62 + pivot[1]) / 2), "support")
    beam = k.empty("ShovelStandard", (pivot[0], y - 0.12, pivot[1]))
    dx, dz = tip[0] - pivot[0], tip[1] - pivot[1]
    length = math.hypot(dx, dz)
    ux, uz = dx / length, dz / length
    k.rod("Beam66", (-0.15 * ux, 0, -0.15 * uz), (0.68 * dx, 0, 0.68 * dz), 0.06, "wood", parent=beam)
    k.rod("Pivot69", (0, -0.08, 0), (0, 0.16, 0), 0.05, "dark", parent=beam)
    nx, nz = -uz, ux
    blade = [(0.52 * dx + 0.09 * nx, 0.52 * dz + 0.09 * nz), (0.80 * dx + 0.10 * nx, 0.80 * dz + 0.10 * nz), (dx, dz),
             (0.80 * dx + 0.05 * nx, 0.80 * dz + 0.05 * nz), (0.52 * dx + 0.05 * nx, 0.52 * dz + 0.05 * nz)]
    k.prism("Shovel68", blade, 0.42, "stone", "Y", 0, beam)

    radius, link = math.dist(link_end, pivot), math.dist(arm_end, link_end)
    rest = math.atan2(link_end[1] - pivot[1], link_end[0] - pivot[0])
    swing0, reach = math.atan2(arm_end[1] - shaft[1], arm_end[0] - shaft[0]), math.dist(arm_end, shaft)

    def joint(u):
        a = swing0 + lifted(u)
        return shaft[0] + reach * math.cos(a), shaft[1] + reach * math.sin(a)

    def lift(u):
        jx, jz = joint(u)
        d = math.dist((jx, jz), pivot)
        c = (radius**2 + d**2 - link**2) / (2 * radius * d)
        return math.atan2(jz - pivot[1], jx - pivot[0]) - math.acos(max(-1, min(1, c))) - rest

    bake(beam, "rotation_euler", lambda u: (0, -lift(u), 0))
    arm = k.empty("RockArm", (shaft[0], y - 0.22, shaft[1]))
    k.box("RockArm50", (reach + 0.12, 0.07, 0.11), (reach / 2, 0, 0), "stone", arm)
    bake(arm, "rotation_euler", lambda u: (0, -(swing0 + lifted(u)), 0))
    bar = k.empty("Link62", (0, 0, 0))
    k.box("LinkBar", (link + 0.12, 0.05, 0.09), (link / 2, 0, 0), "stone", bar)
    k.rod("LinkPin", (0, -0.05, 0), (0, 0.08, 0), 0.045, "dark", parent=bar)

    def aim(u):
        jx, jz = joint(u)
        a = rest + lift(u)
        ex, ez = pivot[0] + radius * math.cos(a), pivot[1] + radius * math.sin(a)
        return (0, -math.atan2(ez - jz, ex - jx), 0)

    bake(bar, "location", lambda u: (joint(u)[0], y - 0.29, joint(u)[1]))
    bake(bar, "rotation_euler", aim)


def build(k):
    k.box("Soil", (9.4, 4.8, 0.10), (1.75, 0.1, -0.05), "rule")
    # Frame: side-bars 1 and cross-bars 2, 3, 4, 5.
    # The near front corner is cut away so that crank and lever show.
    k.box("SideBar1", (6.7, 0.16, 0.42), (1.68, 1.5, 2.06), "wood")
    k.box("SideBar1Cut", (6.02, 0.16, 0.42), (1.34, -1.5, 2.06), "wood")
    for x, name in ((-1.60, "CrossBar3"), (1.63, "CrossBar5"), (3.63, "CrossBar4"), (4.95, "CrossBar2")):
        y0, y1 = (-0.55, 1.85) if x > 4 else (-1.42, 1.42)
        k.box(name, (0.26, y1 - y0, 0.42), (x, (y0 + y1) / 2, 2.06), "wood")

    # Ground-wheel 6 on the far side, shaft 7, master-gear 8.
    turn = k.empty("AxleTurn", (0, 0, AXLE_Z))
    k.rod("Shaft7", (0, -1.85, 0), (0, 2.1, 0), 0.09, "dark", parent=turn)
    k.shell("WheelRim6", 1.86, 1.72, (0, 1.82, 0), (0, 2.08, 0), "support", parent=turn, seg=64)
    k.rod("WheelHub", (0, 1.76, 0), (0, 2.14, 0), 0.26, "support", parent=turn)
    for i in range(8):
        a = math.pi * i / 4
        k.rod("WheelSpoke", (0.2 * math.cos(a), 1.95, 0.2 * math.sin(a)), (1.75 * math.cos(a), 1.95, 1.75 * math.sin(a)),
              0.06, "support", parent=turn, seg=12)
    k.box("Bearing", (0.34, 0.16, 0.28), (0, 1.5, 1.80), "stone")
    k.box("Bearing", (0.34, 0.16, 0.28), (0, -1.5, 1.80), "stone")
    gear = k.empty("GearSlide", (0, 0, 0), turn)
    k.shell("GearRim8", GEAR_R, 0.84, (0, 0, 0), (0, 0.12, 0), "stone", parent=gear, seg=60)
    k.rod("GearHub", (0, -0.12, 0), (0, 0.22, 0), 0.22, "stone", parent=gear)
    for i in range(4):
        a = math.pi * (i / 2 + 0.25)
        k.rod("GearArm", (0.18 * math.cos(a), 0.06, 0.18 * math.sin(a)), (0.88 * math.cos(a), 0.06, 0.88 * math.sin(a)),
              0.07, "stone", parent=gear, seg=12)
    teeth = 44
    for i in range(teeth):
        a = 2 * math.pi * i / teeth
        seat = k.empty("ToothSeat", (0.99 * math.cos(a), -0.045, 0.99 * math.sin(a)), gear)
        seat.rotation_euler = (0, -a, 0)
        k.box("GearTooth", (0.25, 0.10, 0.055), (0, 0, 0), "stone", seat)

    def gear_turn(u):
        return -(crank_angle(u)) * PINION_R / GEAR_R

    bake(turn, "rotation_euler", lambda u: (0, -gear_turn(u), 0))
    bake(gear, "location", lambda u: (0, slide(u), 0))
    # Lever 9, fulcrumed on yoke 10, shifts the gear along the shaft.
    yoke = [(1.55 * math.cos(math.radians(a)), 0.80 + 0, 2.20 + 0.95 * math.sin(math.radians(a))) for a in range(0, 181, 12)]
    k.tube("Yoke10", yoke, 0.05, "stone")
    shifter = k.empty("Lever9Turn", (0, 0.80, 3.15))
    k.rod("Lever9", (0, 0, -1.28), (0, 0, 1.15), 0.055, "dark", r1=0.045, parent=shifter)
    k.rod("Lever9Grip", (0, 0, 1.10), (0, 0, 1.42), 0.075, "wood", parent=shifter)
    bake(shifter, "rotation_euler", lambda u: (math.atan2(slide(u) + 0.10 - 0.80, 1.25), 0, 0))

    # Pinion 37, longitudinal shaft 35 in bearings 34, crank 36.
    spin = k.empty("Shaft35Turn", (0, 0, SHAFT_Z))
    k.lathe("Pinion37", [(0.19, 0), (0.25, 1)], (0.86, 0, 0), (1.14, 0, 0), "dark", spin, 20)
    for i in range(10):
        a = 2 * math.pi * i / 10
        k.rod("PinionTooth", (0.86, 0.20 * math.cos(a), 0.20 * math.sin(a)), (1.14, 0.26 * math.cos(a), 0.26 * math.sin(a)),
              0.03, "stone", parent=spin, seg=8)
    k.rod("Shaft35", (1.10, 0, 0), (CRANK_X - 0.10, 0, 0), 0.085, "stone", parent=spin)
    k.box("Crank36", (0.09, 0.15, CRANK + 0.18), (CRANK_X - 0.13, 0, -CRANK / 2), "dark", spin)
    k.rod("CrankPin", (CRANK_X - 0.13, 0, -CRANK), (CRANK_X + 0.12, 0, -CRANK), 0.05, "dark", parent=spin)
    bake(spin, "rotation_euler", lambda u: (-crank_angle(u), 0, 0))
    for x in (1.63, 3.63):
        k.box("Bearing34", (0.22, 0.30, 0.10), (x, 0, 1.66), "stone")

    # Vibratory lever 39 on pin 38, slotted for the crank and pivoted to the hopper.
    k.rod("Pin38", (3.70, 0, FULCRUM_Z), (CRANK_X + 0.12, 0, FULCRUM_Z), 0.05, "dark")
    vib = k.empty("Lever39Turn", (CRANK_X, 0, FULCRUM_Z))
    for y in (-0.085, 0.085):
        k.box("Lever39Side", (0.07, 0.06, 0.56), (0, y, -0.31), "surface", vib)
    k.box("Lever39Foot", (0.07, 0.23, 0.07), (0, 0, -0.62), "surface", vib)
    k.box("Lever39Top", (0.07, 0.20, UPPER + 0.06), (0, 0, UPPER / 2), "surface", vib)
    bake(vib, "rotation_euler", lambda u: (-rock(u), 0, 0))

    # Hopper 21 hangs by rods 24 on grooved rollers 20 in standards 17.
    hopper = k.empty("HopperSlide", (0, 0, 0))
    bake(hopper, "location", lambda u: (0, shake(u), 0))
    w, t = 2.3, 0.06
    k.prism("HopperBack", [(3.33, 3.30), (3.39, 3.30), (3.79, 2.44), (3.73, 2.44)], w, "copper", "Y", 0, hopper)
    k.prism("HopperFront", [(4.93, 3.30), (4.87, 3.30), (4.41, 2.44), (4.47, 2.44)], w, "copper", "Y", 0, hopper)
    for y in (-w / 2, w / 2):
        k.prism("HopperEnd", [(3.33, 3.30), (4.93, 3.30), (4.47, 2.44), (3.73, 2.44)], t, "copper", "Y", y, hopper)
        s = 1 if y > 0 else -1
        k.box("Plate22", (0.32, 0.05, 0.62), (4.13, y + 0.05 * s, 3.38), "stone", hopper)
        k.rod("Rod24", (4.13, y - 0.04 * s, 3.62), (4.13, y + 1.05 * s, 3.62), 0.045, "dark", parent=hopper)
        k.box("Standard17", (0.16, 0.12, 1.18), (4.13, 1.5 * s, 2.82), "wood")
        k.rod("Roller20", (4.03, 1.5 * s, 3.47), (4.23, 1.5 * s, 3.47), 0.11, "stone")
    k.box("Screen26", (0.74, w, 0.03), (4.10, 0, 2.42), "stone", hopper)
    k.prism("SeedLoad", [(3.60, 2.86), (4.68, 2.86), (4.44, 2.46), (3.76, 2.46)], w - 0.06, "sand", "Y", 0, hopper)
    for y in (-0.10, 0.10):
        k.box("Bracket42", (0.16, 0.04, 0.16), (CRANK_X, y * 1.5, 2.36), "stone", hopper)

    # Caster-wheel 10a with steering handle 14.
    k.shell("CasterRim", 0.83, 0.66, (5.15, -0.09, 0.83), (5.15, 0.09, 0.83), "support")
    k.rod("CasterWeb", (5.15, -0.03, 0.83), (5.15, 0.03, 0.83), 0.67, "support")
    k.rod("CasterHub", (5.15, -0.18, 0.83), (5.15, 0.18, 0.83), 0.12, "stone")
    for y in (-0.16, 0.16):
        k.box("CasterFork", (0.13, 0.05, 1.0), (5.15, y, 1.24), "stone")
    k.box("ForkCrown", (0.13, 0.37, 0.10), (5.15, 0, 1.75), "stone")
    k.rod("Shank11", (5.15, 0, 1.75), (5.15, 0, 3.62), 0.075, "stone")
    k.rod("BearingEye12", (5.15, 0, 1.84), (5.15, 0, 2.45), 0.14, "dark")
    k.tube("Handle14", [(5.25, 0, 3.55), (4.75, 0, 3.58), (4.45, 0, 3.85), (4.15, 0, 4.22), (3.75, 0, 4.42), (0.9, 0, 4.55)], 0.05, "stone")

    # Rock-shafts 44, 45 tied by bar 47; lever 49 raises and lowers all the shovels.
    front, rear = (3.15, 2.65), (1.23, 2.65)
    for x, z in (front, rear):
        for y in (-1.5, 1.5):
            k.prism("Standard42", [(x - 0.26, 2.27), (x + 0.26, 2.27), (x + 0.11, 2.78), (x - 0.11, 2.78)], 0.10, "stone", "Y", y)
        rocker = k.empty("RockShaft", (x, 0, z))
        k.box("RockShaftBar", (0.15, 2.95, 0.15), (0, 0, 0), "support", rocker)
        k.box("RockArm46", (0.12, 0.08, 0.42), (0, -1.25, 0.18), "stone", rocker)
        if x == rear[0]:
            k.rod("Lever49", (0, -1.15, 0), (-0.13, -1.15, 1.95), 0.06, "dark", parent=rocker)
            k.rod("Lever49Grip", (-0.13, -1.15, 1.90), (-0.15, -1.15, 2.25), 0.085, "wood", parent=rocker)
        bake(rocker, "rotation_euler", lambda u: (0, -lifted(u), 0))
    tie = k.empty("Bar47", (0, 0, 0))
    k.box("TieBar", (front[0] - rear[0] + 0.24, 0.05, 0.10), ((front[0] + rear[0]) / 2, -1.32, 0), "stone", tie)
    bake(tie, "location", lambda u: (-0.35 * math.sin(lifted(u)), 0, 2.65 + 0.35 * math.cos(lifted(u))))
    for y, back in ((-0.75, 0.0), (0.45, 0.42)):
        shovel_gang(k, y, front, (3.05, 1.71), (2.45, 0.89), (1.93, 1.31), (3.80, 0.0), back)
    for y, back in ((-0.15, 0.0), (1.10, 0.42)):
        shovel_gang(k, y, rear, (1.08, 1.91), (-0.68, 0.96), (-1.30, 1.42), (0.83, 0.0), back)

    # Walking handles at the rear.
    for y in (-1.45, 1.45):
        k.tube("HandleBar", [(1.2, y, 2.34), (-1.7, y, 3.50), (-2.05, y, 3.58), (-2.35, y, 3.50), (-2.62, y, 3.25)], 0.06, "wood")
    k.rod("HandleRod", (-1.7, -1.45, 3.50), (-1.7, 1.45, 3.50), 0.035, "dark")

    # Seed sifting through the screen and lying on the soil.
    spots = [(3.84, 0.10), (4.02, 0.62), (4.20, 0.34), (4.36, 0.80), (3.92, 0.95), (4.28, 0.05), (4.10, 0.48), (3.86, 0.70)]
    for side, states in ((1, (0, 1, 0)), (-1, (0, 0, 1))):
        fall = k.empty("SeedFalling", (4.1, 0.22 * side, 2.38))
        for i in range(30):
            x, f = spots[i % 8]
            z = 0.10 + 2.2 * ((f + 0.37 * (i // 8) + (0.18 if side > 0 else 0)) % 1.0)
            y = -1.05 + 2.1 * ((i * 0.382 + (0.2 if side > 0 else 0)) % 1.0)
            k.ball("Seed", 0.045, (x - 4.1, y, z - 2.38), "sand", fall)
        for i, ob in enumerate(fall.children):
            k.show(ob, states)
    for i in range(40):
        seed = k.ball("SeedOnSoil", 0.045, (3.75 + 0.75 * ((i * 0.7549) % 1.0), -1.35 + 2.7 * ((i * 0.5698) % 1.0), 0.03), "sand")
        k.show(seed, (0, 0.8 if i % 2 else 0, 1))
    k.camera(az=24, el=16, margin=0.02)


run(__file__, build, steps=("out-of-gear", "shaken-one-way", "shaken-back"))
