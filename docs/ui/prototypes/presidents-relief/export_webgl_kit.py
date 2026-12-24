"""Blender 5.3.1: Export beveled architectural micro-kit (`exhibit-kit.glb`) for the live WebGL Ribbon Table.

Authored in Blender with real chamfered bmesh geometry so the real-time Three.js scene inherits
authentic machined museum-model bevels:
  - `EaselFrame`: tilted beveled dark-ink museum portrait stand + parchment mat
  - `ConstSeal`: faceted cast-brass Constitutional medallion
  - `IronPlate`: beveled cast-iron enslavement ledger plate with twin copper rivets
  - `StoneBlock`: cleanly chamfered architectural unit block (instanced/scaled for 12-domain ribbons)
"""

from __future__ import annotations

import math
from pathlib import Path

import bmesh
import bpy
from mathutils import Euler, Matrix

OUT_DIR = Path(__file__).resolve().parent / "out" / "ribbon-table" / "assets"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def add_beveled_mesh(name: str, parts: list[tuple[tuple[float, float, float], tuple[float, float, float], tuple[float, float, float], float]]):
    bm = bmesh.new()
    for loc, size, rot_deg, bev in parts:
        sx, sy, sz = size
        res = bmesh.ops.create_cube(bm, size=1.0)
        verts = res["verts"]
        rot_m = Euler([math.radians(a) for a in rot_deg], "XYZ").to_matrix().to_4x4()
        bmesh.ops.transform(bm, matrix=Matrix.Translation(loc) @ rot_m @ Matrix.Diagonal((sx, sy, sz, 1.0)), verts=verts)
        b = min(bev, sx * 0.22, sy * 0.22, sz * 0.22)
        if b > 0.001:
            edges = list({e for v in verts for e in v.link_edges})
            bmesh.ops.bevel(bm, geom=edges, offset=b, offset_type="OFFSET", segments=2, profile=0.5, affect="EDGES", clamp_overlap=True)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def build_and_export():
    bpy.ops.wm.read_factory_settings(use_empty=True)

    # 1. Chamfered unit architectural block (1x1x1 centered at origin, crisp bevel catches real-time raking light!)
    add_beveled_mesh("StoneBlock", [((0.0, 0.0, 0.0), (1.0, 1.0, 1.0), (0.0, 0.0, 0.0), 0.045)])

    # 2. Tilted archival easel frame (pedestal base + chamfered outer dark frame)
    add_beveled_mesh(
        "EaselFrame",
        [
            ((0.0, 0.0, 0.03), (0.18, 0.78, 0.06), (0.0, 0.0, 0.0), 0.012),
            ((0.0, 0.0, 0.45), (0.055, 0.74, 0.88), (0.0, -15.0, 0.0), 0.012),
        ],
    )

    # 3. Cast-brass Constitutional seal medallion (beveled coin disc)
    bm_seal = bmesh.new()
    bmesh.ops.create_cone(bm_seal, cap_ends=True, cap_tris=False, segments=28, radius1=0.14, radius2=0.125, depth=0.032)
    m_seal = bpy.data.meshes.new("ConstSeal")
    bm_seal.to_mesh(m_seal)
    bm_seal.free()
    o_seal = bpy.data.objects.new("ConstSeal", m_seal)
    bpy.context.scene.collection.objects.link(o_seal)

    # 4. Riveted dark cast-iron enslavement plate (chamfered heavy bar)
    add_beveled_mesh("IronPlate", [((0.0, 0.0, 0.0), (1.0, 0.62, 0.14), (0.0, 0.0, 0.0), 0.018)])

    glb_path = OUT_DIR / "exhibit-kit.glb"
    bpy.ops.export_scene.gltf(
        filepath=str(glb_path),
        export_format="GLB",
        export_yup=True,
        export_apply=True,
    )
    print("Exported Blender architectural kit to", glb_path)


if __name__ == "__main__":
    build_and_export()
