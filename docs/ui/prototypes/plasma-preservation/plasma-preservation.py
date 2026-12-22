"""Illustrative schematic of plasma processing in the 1940-41 Blood for Britain program.

Source: National Library of Medicine, Profiles in Science, Charles R. Drew Papers. Cells separated
from plasma by settling or centrifuge; about eight bottles pooled; diluted with sterile saline, sealed.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from bs_invention_kit import run  # first: it loads bpy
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

AZ = 10
CUT = dict(arc=215, start=90 + AZ + 72.5)


def level(k, ob, states):
    grow(k, ob, states, axis=2)
    return ob


def bottle(k, name, x, y, z, r, h):
    """Glass bottle, near side cut away: straight wall, then a short neck."""
    k.shell(name + "Wall", r, r - 0.03, (x, y, z), (x, y, z + h), "water", **CUT)
    k.rod(name + "Foot", (x, y, z), (x, y, z + 0.04), r, "water")
    k.lathe(name + "Shoulder", [(r, 0), (0.45 * r, 0.55), (0.45 * r, 1)], (x, y, z + h), (x, y, z + h + 0.34), "water")


def build(k):
    k.box("Bench", (6.9, 3.0, 0.08), (0, 0.05, -0.04), "rule")
    # Eight collection bottles: the average number NLM gives for one pool.
    for i in range(8):
        x, y = -2.87 + i * 0.82, 1.0
        k.box(f"Riser{i}", (0.82, 0.8, 0.35), (x, y, 0.175), "case")
        bottle(k, f"Collection{i + 1}", x, y, 0.35, 0.29, 0.95)
        k.rod(f"Stopper{i + 1}", (x, y, 1.62), (x, y, 1.74), 0.15, "stone")
        k.rod(f"Cells{i + 1}", (x, y, 0.39), (x, y, 0.75), 0.25, "stone")
        plasma = k.rod(f"Plasma{i + 1}", (x, y, 0.75), (x, y, 1.22), 0.25, "sand")
        level(k, plasma, (1, 0.12, 0.12))
    # Pooling flask.
    px, py = -2.1, -0.75
    bottle(k, "PoolFlask", px, py, 0, 0.62, 1.0)
    pool = k.rod("PooledPlasma", (px, py, 0.04), (px, py, 0.86), 0.57, "sand")
    level(k, pool, (0, 1, 0.1))
    down = [(px, 1.0, 2.15), (px, 0.6, 2.28), (px, 0.0, 2.25), (px, -0.5, 2.05), (px, py, 1.8)]
    draw = [k.tube("Pooling", down, 0.045, "copper"), k.rod("PoolingHead", (px, py, 1.8), (px, py, 1.48), 0.13, "copper", 0.001)]
    draw.append(k.tube("GatherLine", [(-2.87, 1.0, 2.15), (2.87, 1.0, 2.15)], 0.045, "copper"))
    for ob in draw:
        appear(ob, 14, 46)
    for i in range(8):
        x = -2.87 + i * 0.82
        appear(k.tube(f"Drop{i}", [(x, 1.0, 1.74), (x, 1.0, 2.15)], 0.035, "copper"), 14, 46)
    # Sterile saline.
    sx = -0.55
    bottle(k, "SalineBottle", sx, py, 0, 0.36, 0.9)
    saline = k.rod("Saline", (sx, py, 0.04), (sx, py, 0.8), 0.32, "teal")
    level(k, saline, (1, 1, 0.3))
    # Shipping containers in an open crate, near side left off.
    cx, w, d = 1.75, 2.5, 1.0
    k.box("CrateBase", (w, d, 0.1), (cx, py, 0.05), "wood")
    k.box("CrateBack", (w, 0.07, 0.62), (cx, py + d / 2, 0.36), "wood")
    for s in (-1, 1):
        k.box(f"CrateSide{s}", (0.07, d, 0.62), (cx + s * w / 2, py, 0.36), "wood")
    for i in range(3):
        x = cx + (i - 1) * 0.78
        bottle(k, f"Shipping{i + 1}", x, py, 0.1, 0.32, 0.85)
        level(k, k.rod(f"PlasmaSaline{i + 1}", (x, py, 0.14), (x, py, 0.86), 0.28, "sand"), (0, 0, 1))
        seal = k.rod(f"Seal{i + 1}", (x, py, 1.27), (x, py, 1.42), 0.18, "copper")
        appear(seal, 62)
    for name, x0, z0, ink, top in (("PlasmaIn", px, 1.4, "copper", 2.05), ("SalineIn", sx, 1.3, "teal", 1.8)):
        x1 = cx - 0.95
        pts = [(x0 + (x1 - x0) * t / 14, py - 0.0, z0 + (1.55 - z0) * t / 14 + (top - 1.4) * 4 * t / 14 * (1 - t / 14)) for t in range(15)]
        grow(k, k.tube(name, pts, 0.035, ink), (0, 0, 1), pts[0])
        grow(k, k.rod(name + "Head", pts[-2], pts[-1], 0.1, ink, 0.001), (0, 0, 1), pts[0])
    k.camera(az=AZ, el=22, margin=0.04)


run(__file__, build, steps=("separate", "pool", "seal"))
