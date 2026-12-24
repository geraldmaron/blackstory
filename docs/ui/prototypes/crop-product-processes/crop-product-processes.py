"""Illustrative schematic of two George Washington Carver processes. Neither patent has a drawing.

Left, US 1,522,176 (cosmetic): peanuts ground, thinned with water, strained through cheesecloth,
thickened and packed. Right, US 1,541,478 (paint and stain): clay and scrap iron boiled with acid,
doubled with water, settled, and the fine suspension decanted into a shallow vessel.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from bs_invention_kit import run  # first: it loads bpy
import bmesh
from mathutils import Matrix, Vector


def appear(ob, on=1, off=None):
    """Switch a part (and its children) on at one frame and off at another."""
    for part in (ob, *ob.children_recursive):
        keys = [(1, on > 1)] + ([(on, False)] if on > 1 else []) + ([(off, True)] if off else [])
        for frame, hidden in keys:
            part.hide_render = hidden
            part.keyframe_insert("hide_render", frame=frame)


def grow(k, ob, states, at=None, axis=None):
    """Like k.show, but about the point `at`, and never drawn while it stays at zero."""
    if at is not None:
        at = Vector(at)
        ob.data.transform(Matrix.Translation(ob.location - at))
        ob.location = at
    base = tuple(ob.scale)
    k.animate(ob, "scale", [tuple(c * max(0.001, s) if axis in (None, i) else c for i, c in enumerate(base)) for s in states])
    on = [s > 0.01 for s in states]
    for frame, seen in ((1, on[0]), (11, on[0] or on[1]), (30, on[1]), (45, on[1] or on[2]), (64, on[2])):
        ob.hide_render = not seen
        ob.keyframe_insert("hide_render", frame=frame)

AZ = -10
CUT = dict(arc=235, start=90 + AZ + 62.5)  # opening faces the camera


def vessel(k, name, r, h, x, y, z, ink, parent=None, wall=0.06):
    k.shell(name, r, r - wall, (x, y, z), (x, y, z + h), ink, parent=parent, **CUT)
    k.rod(name + "Base", (x, y, z), (x, y, z + 0.06), r, ink, parent=parent)


def fill(k, name, r, h, x, y, z, ink, states, parent=None):
    """Contents whose level follows the state; the origin is at the bottom of the vessel."""
    ob = k.rod(name, (x, y, z), (x, y, z + h), r, ink, parent=parent)
    grow(k, ob, states, axis=2)
    return ob


def burner(k, name, x, y, r):
    k.rod(name, (x, y, 0), (x, y, 0.16), r, "stone")
    for i in range(3):
        a = 2 * math.pi * i / 3 + 0.5
        px, py = x + 0.8 * r * math.cos(a), y + 0.8 * r * math.sin(a)
        k.rod(f"{name}Post{i}", (px, py, 0.16), (px, py, 0.34), 0.04, "stone")


def build(k):
    k.box("BenchLeft", (3.75, 2.0, 0.08), (-2.2, 0, -0.04), "rule")
    k.box("BenchRight", (3.75, 2.0, 0.08), (2.2, 0, -0.04), "rule")

    # -- Cosmetic: grinding bowl, cheesecloth over a pan, jar ---------------
    vessel(k, "GrindingBowl", 0.55, 0.6, -3.4, 0, 0, "support")
    fill(k, "GroundPeanuts", 0.48, 0.3, -3.4, 0, 0.06, "sand", (1, 0.12, 0.12))
    whole = k.empty("Peanuts", (-3.4, 0, 0.36))
    for i, (x, y) in enumerate(((-0.24, -0.12), (0.12, -0.24), (0.2, 0.12), (-0.08, 0.16), (-0.02, -0.04))):
        k.ball(f"Peanut{i}", 0.085, (x, y, 0.05), "wood", whole, (1.7, 1, 1))
    appear(whole, off=14)
    water = k.arrow("WaterIn", (-3.4, 0, 1.55), (-3.4, 0, 0.85), "teal", 0.05)
    grow(k, water, (1, 0, 0))

    burner(k, "Stove", -2.1, 0, 0.5)
    vessel(k, "EvaporatingPan", 0.6, 0.5, -2.1, 0, 0.34, "stone")
    fill(k, "StrainedCream", 0.53, 0.26, -2.1, 0, 0.4, "surface", (0, 1, 0.15))
    cloth = k.empty("Cheesecloth", (-2.1, 0, 0.0))
    n = 24
    rows = [(0.02, 0.86), (0.25, 0.88), (0.42, 0.95), (0.56, 1.08), (0.72, 1.10)]
    verts = [(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), z + (0.05 * math.sin(6 * math.pi * i / n) if r > 0.6 else 0)) for r, z in rows for i in range(n)]
    faces = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(rows) - 1) for i in range(n)]
    k.mesh("ClothSheet", verts, faces, "surface", cloth)
    for i, (x, y) in enumerate(((-0.14, -0.05), (0.1, 0.06), (0.02, -0.14), (-0.03, 0.12), (0.17, -0.06))):
        k.ball(f"CoarseRemainder{i}", 0.09, (x, y, 0.95), "sand", cloth, (1.2, 1, 0.8))
    appear(cloth, 14, 48)
    drip = k.arrow("Strained", (-2.1, -0.3, 0.86), (-2.1, -0.3, 0.66), "teal", 0.03)
    grow(k, drip, (0, 1, 0))

    vessel(k, "GlassJar", 0.36, 0.62, -0.9, 0, 0, "water", wall=0.04)
    fill(k, "FinishedCream", 0.31, 0.48, -0.9, 0, 0.06, "surface", (0, 0, 1))
    lid = k.rod("JarLid", (-0.9, 0, 0.92), (-0.9, 0, 1.04), 0.38, "wood")
    grow(k, lid, (0, 0, 1))

    # -- Paint: acid-proof vessel on heat, shallow acid-proof vessel --------
    burner(k, "SlowHeat", 1.35, 0, 0.55)
    k.box("HeatFlameBed", (0.5, 0.5, 0.05), (1.35, 0, 0.19), "dark")
    pot = k.empty("PotTilt", (1.98, 0, 1.34))  # turns about its pouring lip
    vessel(k, "PorcelainVessel", 0.63, 1.0, -0.63, 0, -1.0, "surface", pot, 0.07)
    body = fill(k, "ClaySuspension", 0.55, 0.78, -0.63, 0, -0.94, "copper", (0.5, 1, 0), pot)
    appear(body, off=45)
    fill(k, "SettledCoarse", 0.555, 0.2, -0.63, 0, -0.94, "support", (0, 1, 1), pot)
    iron = k.empty("ScrapIron", (-0.63, 0, -0.55), pot)
    for i in range(7):
        a = i * 2.4
        r = 0.12 + 0.05 * i
        k.coil(f"IronTurning{i}", (r * math.cos(a) - 0.06, r * math.sin(a), 0.04), (r * math.cos(a) + 0.1, r * math.sin(a), 0.07), 0.05, 2, 0.013, "dark", iron)
    appear(iron, off=24)
    k.animate(pot, "rotation_euler", [(0, 0, 0), (0, 0, 0), (0, math.radians(72), 0)])
    # While the vessel tilts, the liquid keeps a level surface that never stands above the lip.
    for frame in range(45, 65):
        k.scene.frame_set(frame)
        a = pot.rotation_euler.y
        up = Vector((-math.sin(a), 0, math.cos(a)))
        height = min(0.63 * math.sin(a) - 0.16 * math.cos(a), -0.03)
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=40, radius1=0.55, radius2=0.55, depth=0.72)
        bmesh.ops.translate(bm, verts=bm.verts, vec=(-0.63, 0, -0.37))
        cut = bmesh.ops.bisect_plane(bm, geom=[*bm.verts, *bm.edges, *bm.faces], plane_co=up * height, plane_no=up, clear_outer=True)
        rim = [e for e in cut["geom_cut"] if isinstance(e, bmesh.types.BMEdge)]
        if rim:
            bmesh.ops.contextual_create(bm, geom=rim)
        bm.verts.index_update()
        part = k.mesh(f"Pouring{frame}", [v.co.copy() for v in bm.verts], [[v.index for v in f.verts] for f in bm.faces], "copper", pot)
        bm.free()
        appear(part, frame, frame + 1 if frame < 64 else None)
    k.scene.frame_set(1)
    more = k.arrow("WaterAdded", (1.35, 0, 2.2), (1.35, 0, 1.5), "teal", 0.05)
    appear(more, 16, 45)
    k.shell("ShallowVessel", 0.85, 0.78, (3.05, 0, 0), (3.05, 0, 0.26), "surface", **CUT)
    k.rod("ShallowVesselBase", (3.05, 0, 0), (3.05, 0, 0.05), 0.85, "surface")
    pigment = fill(k, "FinePigment", 0.77, 0.15, 3.05, 0, 0.05, "copper", (0, 0, 1))
    for frame, hidden in ((45, True), (51, False)):  # nothing in the tray before the stream starts
        pigment.hide_render = hidden
        pigment.keyframe_insert("hide_render", frame=frame)
    stream = k.tube("Decanting", [(1.95 + 0.5 * t / 10, 0, 1.33 - 1.16 * (t / 10) ** 2) for t in range(11)], 0.05, "copper")
    appear(stream, 50)
    k.camera(az=AZ, el=24, margin=0.04)


run(__file__, build, steps=("break-down", "separate", "keep-the-fine-part"))
