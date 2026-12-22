"""Illustrative schematic of the far-ultraviolet camera/spectrograph that George R. Carruthers's
group at the Naval Research Laboratory built for Apollo 16.

The section follows Fig. 13-2 of the Apollo 16 Preliminary Science Report (NASA SP-315, 1972):
corrector plate, photocathode, primary mirror with a central hole, focusing magnet, barrier membrane
and film transport. The mount follows Fig. 13-1 and its text. The near half is cut away.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from bs_invention_kit import run


def revolve(k, name, loop, ink, seg=40):
    """Far half of a ring whose closed (x, r) section is revolved about the X axis."""
    n, v, f = len(loop), [], []
    for i in range(seg + 1):
        a = -math.pi / 2 + math.pi * i / seg
        v += [(x, r * math.cos(a), r * math.sin(a)) for x, r in loop]
    for i in range(seg):
        f += [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for j in range(n)]
    f += [tuple(range(n)), tuple(seg * n + j for j in reversed(range(n)))]
    return k.mesh(name, v, f, ink)


def ring(k, name, x0, x1, ro, ri, ink):
    return revolve(k, name, [(x0, ro), (x1, ro), (x1, ri), (x0, ri)], ink)


CATHODE, MIRROR_R = 0.58, 2.70


def mirror_x(r):
    """Concave spherical face of the primary mirror."""
    return -0.60 + (MIRROR_R - math.sqrt(MIRROR_R**2 - 1.12**2)) - (MIRROR_R - math.sqrt(MIRROR_R**2 - r * r)) * -1 - 0.244


def build(k):
    ring(k, "FocusingMagnet", -1.50, 1.25, 1.40, 1.14, "stone")
    ring(k, "BackPlate", -1.60, -1.50, 1.40, 0.62, "case")
    ring(k, "FrontSpacer", 1.25, 1.80, 1.40, 1.22, "case")
    ring(k, "FrontPlate", 1.80, 1.88, 1.40, 0.76, "case")
    ring(k, "CorrectorPlate", 1.88, 1.96, 0.80, 0.0, "water")

    rs = [0.34 + 0.78 * i / 12 for i in range(13)]
    revolve(k, "PrimaryMirror", [(-1.04, 0.34)] + [(mirror_x(r), r) for r in rs] + [(-1.04, 1.12)], "surface")

    # Photocathode on an insulated holder. Its arms run behind the light path.
    k.rod("Photocathode", (CATHODE, 0, 0), (CATHODE + 0.10, 0, 0), 0.32, "copper")
    k.rod("CathodeHolder", (CATHODE + 0.10, 0, 0), (1.12, 0, 0), 0.20, "support")
    ring(k, "InsulatorRing", 0.82, 1.06, 1.13, 0.98, "dark")
    for a in (35, 90, 145):
        y, z = math.sin(math.radians(a)), math.cos(math.radians(a))
        k.rod(f"HolderArm{a}", (0.94, 0.18 * y, 0.18 * z), (0.94, 1.0 * y, 1.0 * z), 0.05, "support")

    k.tube("HighVoltageLead", [(1.05, 0.12, -0.05), (1.22, 0.20, -0.45), (1.52, 0.25, -1.20), (1.52, 0.25, -1.62)], 0.045, "dark")

    # Film transport behind the mirror.
    k.box("TransportBack", (1.45, 0.06, 1.24), (-2.325, 0.60, 0), "case")
    k.box("TransportTop", (1.45, 0.66, 0.06), (-2.325, 0.30, 0.59), "case")
    k.box("TransportFloor", (1.45, 0.66, 0.06), (-2.325, 0.30, -0.59), "case")
    k.box("TransportEnd", (0.06, 0.66, 1.24), (-3.05, 0.30, 0), "case")
    k.box("BarrierMembrane", (0.02, 0.5, 0.64), (-1.17, 0.25, 0), "water")
    spools = []
    for n, z in (("Supply", 0.27), ("Takeup", -0.27)):
        e = k.empty(n, (-2.55, 0.25, z))
        k.rod(n + "Reel", (0, -0.21, 0), (0, 0.21, 0), 0.20, "dark", parent=e)
        k.box(n + "Key", (0.30, 0.03, 0.04), (0, -0.225, 0), "rule", e)
        spools.append(e)
        k.animate(e, "rotation_euler", [(0, 0, 0), (0, 0, 0), (0, math.radians(200), 0)])
    for n, z in (("Upper", 0.36), ("Lower", -0.36)):
        k.rod(n + "Roller", (-1.36, 0.04, z), (-1.36, 0.46, z), 0.10, "support")
    gx = -1.25
    arc = lambda cz, a0: [(-1.36 + 0.11 * math.cos(math.radians(a0 + 15 * j)), cz + 0.11 * math.sin(math.radians(a0 + 15 * j))) for j in range(7)]
    line = [(-2.55, 0.47)] + arc(0.36, 0)[::-1] + arc(-0.36, -90)[::-1] + [(-2.55, -0.47)]
    n = len(line)
    v = [(x, y, z) for y in (0.06, 0.44) for x, z in line]
    film = k.mesh("Film", v, [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)], "sand")

    # Exposed frame: sits at the gate, then follows the film round the lower roller.
    pivot = k.empty("FrameTurn", (-1.36, 0.25, 0))
    frame = k.box("ExposedFrame", (0.03, 0.40, 0.34), (0.125, 0, 0), "copper", pivot)
    k.show(frame, (0, 1, 1))
    q = math.radians(90)
    k.animate(pivot, "location", [(-1.36, 0.25, 0), (-1.36, 0.25, 0), (-1.85, 0.25, -0.36)])
    k.animate(pivot, "rotation_euler", [(0, 0, 0), (0, 0, 0), (0, q, 0)])
    for fr, loc, rot in ((50, (-1.36, 0.25, -0.36), 0), (57, (-1.36, 0.25, -0.36), q)):
        pivot.location, pivot.rotation_euler = loc, (0, rot, 0)
        pivot.keyframe_insert("location", frame=fr)
        pivot.keyframe_insert("rotation_euler", frame=fr)

    # Light: in through the corrector plate, back from the mirror to the photocathode.
    for i, z in enumerate((0.66, -0.66)):
        m = mirror_x(0.66)
        k.show(k.arrow(f"LightIn{i}", (2.95, 0, z), (m, 0, z), "teal", 0.022), (1, 0, 0))
        k.show(k.arrow(f"LightBack{i}", (m, 0, z), (CATHODE, 0, z * 0.12), "teal", 0.022), (1, 0, 0))
    # Electrons: from the photocathode through the hole in the mirror to the film.
    for i, z in enumerate((0.20, 0.0, -0.20)):
        k.show(k.arrow(f"Electrons{i}", (CATHODE, 0, z), (-1.15, 0, z * 0.9), "copper", 0.026), (0, 1, 0))

    # Mount: far stanchion, leveled table and tripod.
    k.rod("Trunnion", (0, 1.38, 0), (0, 1.75, 0), 0.16, "support")
    k.box("Stanchion", (0.70, 0.14, 2.05), (0, 1.68, -0.80), "case")
    k.box("NearStanchionCut", (0.70, 0.14, 0.46), (0, -1.08, -1.57), "case")
    k.rod("AzimuthTable", (0, 0.35, -1.93), (0, 0.35, -1.80), 1.65, "case", seg=64)
    k.rod("AzimuthCircle", (0, 0.35, -2.02), (0, 0.35, -1.93), 1.05, "support", seg=48)
    for i, a in enumerate((200, 340, 90)):
        x, y = math.cos(math.radians(a)), math.sin(math.radians(a))
        k.rod(f"Leg{i}", (0.8 * x, 0.35 + 0.8 * y, -1.98), (1.45 * x, 0.35 + 1.45 * y, -3.0), 0.05, "support")
        k.rod(f"Foot{i}", (1.45 * x, 0.35 + 1.45 * y, -3.04), (1.45 * x, 0.35 + 1.45 * y, -3.0), 0.14, "support")
    k.camera(az=12, el=14, margin=0.03)


run(__file__, build, steps=("ultraviolet-in", "electrons-to-film", "film-advance"))
