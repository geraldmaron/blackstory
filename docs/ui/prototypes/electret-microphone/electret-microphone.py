"""Illustrative schematic of the foil-electret transducer of Gerhard M. Sessler and James E. West,
US patent 3,118,022, January 14, 1964. Figs. 1 and 2: diaphragm 10 clamped between rings 11 and 12,
between perforated plates 15 and 16, in case 19. The front half is cut away.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import bpy
import bmesh  # after bpy
from bs_invention_kit import HOLDS, run

BACK = dict(arc=180, start=180)  # keep the far half; the cut face is y = 0


def ring(k, name, ro, ri, z0, z1, ink, parent):
    return k.shell(name, ro, ri, (0, 0, z0), (0, 0, z1), ink, parent=parent, seg=72, **BACK)


def plate(k, name, z0, z1, ink, parent):
    """Half disc with real aligned holes. One row of holes lies on the cut, as in Fig. 2."""
    ob = k.lathe(name, [(1.28, 0), (1.28, 1)], (0, 0, z0), (0, 0, z1), ink, parent, 72, **BACK)
    bm = bmesh.new()
    for j in range(6):
        for i in range(-6, 7):
            x, y = i * 0.2 + (0.1 if j % 2 else 0), j * 0.19
            if math.hypot(x, y) < 1.05:
                geo = bmesh.ops.create_cone(bm, cap_ends=True, segments=14, radius1=0.05, radius2=0.05, depth=1)
                bmesh.ops.translate(bm, verts=geo["verts"], vec=(x, y, (z1 - z0) / 2))
    me = bpy.data.meshes.new(name + "Holes")
    bm.to_mesh(me)
    bm.free()
    cutter = bpy.data.objects.new(name + "Holes", me)
    cutter.location = ob.location
    k.scene.collection.objects.link(cutter)
    mod = ob.modifiers.new("holes", "BOOLEAN")
    mod.operation, mod.object, mod.solver = "DIFFERENCE", cutter, "EXACT"
    par, ob.parent = ob.parent, None
    bpy.context.view_layer.update()
    done = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    ob.modifiers.clear()
    ob.data = done
    ob.parent = par
    bpy.data.objects.remove(cutter, do_unlink=True)
    return ob


def film(k, name, z, t, ink, parent, bow):
    """Half disc clamped at r >= 1.28. A shape key bows the free middle by the same amount."""
    ob = k.lathe(name, [(r / 10, 1) for r in range(1, 13)] + [(1.28, 1), (1.76, 1), (1.76, 0), (1.28, 0)]
                 + [(r / 10, 0) for r in range(12, 0, -1)], (0, 0, z), (0, 0, z + t), ink, parent, 72, **BACK)
    ob.shape_key_add(name="rest")
    key = ob.shape_key_add(name="bow")
    for v in key.data:
        r = math.hypot(v.co.x, v.co.y)
        if r < 1.28:
            v.co.z += bow * (1 - (r / 1.28) ** 2)
    for (a, b), val in zip(HOLDS, (0, 0, 1)):
        for fr in (a, b):
            key.value = val
            key.keyframe_insert("value", frame=fr)
    return ob


def build(k):
    case, lower, upper, cap = (k.empty(n) for n in ("Case", "Lower", "Upper", "Cap"))
    f_lo, metal, f_hi = (k.empty(n) for n in ("FilmLow", "Metal", "FilmHigh"))

    ring(k, "Case19", 2.05, 1.86, 0, 1.68, "stone", case)
    ring(k, "CaseFlange", 1.86, 1.46, 0, 0.22, "stone", case)

    ring(k, "ClampRing12", 1.76, 1.30, 0.22, 0.80, "case", lower)
    ring(k, "ClampRing12Foot", 1.44, 1.30, 0.0, 0.22, "case", lower)
    ring(k, "RetainerRing26", 1.29, 1.12, 0.12, 0.58, "support", lower)
    plate(k, "Plate16", 0.58, 0.66, "surface", lower)

    film(k, "ElectretFilmLow", 0.80, 0.03, "copper", f_lo, -0.10)
    film(k, "MetalLayer", 0.83, 0.02, "dark", metal, -0.10)
    film(k, "ElectretFilmHigh", 0.85, 0.03, "copper", f_hi, -0.10)
    # Tail 27 of the metal layer, wrapped up the outside of clamp ring 11.
    k.box("Tail27", (0.03, 0.30, 0.66), (-1.81, 0.20, 1.17), "dark", metal)
    k.box("Tail27Foot", (0.08, 0.30, 0.02), (-1.78, 0.20, 0.84), "dark", metal)

    ring(k, "ClampRing11", 1.76, 1.30, 0.88, 1.38, "case", upper)
    plate(k, "Plate15", 1.02, 1.10, "surface", upper)
    ring(k, "RetainerRing25", 1.29, 1.12, 1.10, 1.38, "support", upper)
    ring(k, "InsulatingRing23", 1.76, 1.30, 1.38, 1.46, "dark", upper)
    for i, a in enumerate((28, 58, 150)):
        x, y = 1.45 * math.cos(math.radians(a)), 1.45 * math.sin(math.radians(a))
        k.box(f"Terminal{i}", (0.24, 0.16, 0.10), (x, y, 1.51), "wood", upper)
        k.rod(f"Lead{i}", (x, y, 1.56), (x, y, 2.35), 0.025, "dark", parent=upper)
        for j in range(2):
            p = k.lathe(f"Signal{i}{j}", [(0.07, 0), (0.07, 1)], (x, y, 1.85 + 0.25 * j), (x, y, 1.93 + 0.25 * j), "teal")
            k.show(p, (0, 0, 1))
    ring(k, "RetainerRing28", 1.85, 1.62, 1.46, 1.58, "wood", cap)

    for ob, up in ((case, 0), (lower, 0.80), (f_lo, 1.02), (metal, 1.16), (f_hi, 1.30), (upper, 1.55), (cap, 2.0)):
        k.animate(ob, "location", [(0, 0, up), (0, 0, 0), (0, 0, 0)])

    for i, z in enumerate((1.75, 2.1, 2.45)):
        w = k.shell(f"SoundFront{i}", 0.62, 0.55, (0, 0, z), (0, 0, z + 0.05), "water", seg=48, **BACK)
        k.show(w, (0, 0, 1))
    for i, x in enumerate((-0.3, 0.0, 0.3)):
        k.show(k.arrow(f"Sound{i}", (x, 0.0, 2.75), (x, 0.0, 1.45), "teal", 0.03), (0, 0, 1))
    k.camera(az=14, el=24, margin=0.05)


run(__file__, build, steps=("parts", "assembled", "sound"))
