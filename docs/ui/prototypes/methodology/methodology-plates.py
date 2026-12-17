"""Blender 5.3.1. Sculptural 3D isometric orthographic plates for `/methodology`.

Run from repository root:
  /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup \
    --python-exit-code 1 --python docs/ui/prototypes/methodology/methodology-plates.py

Renders four flat-matte 3D architectural diagrams:
  - verification-gates.webp : 5-gate verification filter with held drafts aside
  - catalog-surfaces.webp   : One shared catalog foundation feeding List, Map, and Record folio
  - corrob-independent.webp : Two independent archival folios converging on a copper claim seal
  - corrob-echo.webp        : One upstream folio copied twice (single lineage, unlifted seal)
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from bs_blender_kit import BRAND_INKS, digest_folder, srgb_to_linear

web = Path.cwd() / "apps/web"
staging_dir = web / "public/exhibits/methodology-staging"
staging_dir.mkdir(parents=True, exist_ok=True)


def make_matte(name: str, hex_rgb: str, roughness: float = 0.92):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()
    out = nodes.new("ShaderNodeOutputMaterial")
    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = srgb_to_linear(hex_rgb)
    bsdf.inputs["Roughness"].default_value = roughness
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.04
    links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def new_iso_scene(res_x: int, res_y: int, ortho_scale: float, cam_loc, target):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 24
    scene.cycles.use_denoising = True
    scene.view_settings.view_transform = "Standard"
    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "WEBP"
    scene.render.image_settings.quality = 90

    world = bpy.data.worlds.new("PaperWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs[0].default_value = srgb_to_linear(BRAND_INKS["paper"])
    bg.inputs[1].default_value = 1.0

    mats = {k: make_matte(k, v) for k, v in BRAND_INKS.items()}

    key_data = bpy.data.lights.new("Key", type="SUN")
    key_data.energy = 2.5
    key_data.angle = math.radians(20)
    key = bpy.data.objects.new("Key", key_data)
    key.rotation_euler = (math.radians(46), math.radians(16), math.radians(-34))
    scene.collection.objects.link(key)

    fill_data = bpy.data.lights.new("Fill", type="SUN")
    fill_data.energy = 0.9
    fill_data.angle = math.radians(45)
    fill = bpy.data.objects.new("Fill", fill_data)
    fill.rotation_euler = (math.radians(58), math.radians(-22), math.radians(130))
    scene.collection.objects.link(fill)

    cam_data = bpy.data.cameras.new("IsoCam")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = ortho_scale
    cam = bpy.data.objects.new("IsoCam", cam_data)
    cam.location = cam_loc
    direction = Vector(target) - cam.location
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(cam)
    scene.camera = cam
    return scene, mats


def box(name: str, size, loc, mat, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    obj.data.materials.append(mat)
    return obj


def cyl(name: str, r: float, depth: float, loc, mat, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=r, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    return obj


def draw_folio(prefix: str, cx: float, cy: float, cz: float, mats, accent: str | None = "copper", muted: bool = False):
    """A 3D archival document folio with subtle ruled relief lines and an optional top tab."""
    fill = mats["faint"] if muted else mats["light"]
    edge = mats["line"] if muted else mats["ink"]
    box(f"{prefix}_base", (1.28, 1.56, 0.10), (cx, cy, cz + 0.05), edge)
    box(f"{prefix}_sheet", (1.20, 1.48, 0.06), (cx, cy, cz + 0.12), fill)
    if accent:
        box(f"{prefix}_tab", (0.96, 0.16, 0.04), (cx, cy + 0.50, cz + 0.165), mats[accent])
    for idx, dy in enumerate((0.18, -0.06, -0.30, -0.52)):
        w = 0.62 if idx == 3 else 0.92
        box(f"{prefix}_line{idx}", (w, 0.06, 0.025), (cx - (0.92 - w) / 2, cy + dy, cz + 0.155), mats["stone"])


# 1. Five verification gates before publication (960x420)
def render_verification_gates():
    scene, mats = new_iso_scene(960, 420, 10.8, (6.5, -9.2, 6.2), (0.0, 0.1, 0.5))
    # Main stone plinth + side hold tray.
    box("Plinth", (11.2, 3.2, 0.18), (0.0, 0.0, -0.09), mats["faint"])
    box("HoldTray", (6.8, 1.45, 0.12), (-0.6, -2.45, -0.06), mats["stone"])
    # Continuous copper track along the center passing through all 5 gates.
    box("Track", (9.8, 0.24, 0.05), (-0.1, 0.0, 0.025), mats["copper"])

    # Five architectural gates (pillars + lintel).
    gate_xs = [-3.6, -1.9, -0.2, 1.5, 3.2]
    for i, gx in enumerate(gate_xs):
        box(f"Gate{i}_L", (0.24, 0.28, 1.55), (gx, 0.85, 0.775), mats["ink"])
        box(f"Gate{i}_R", (0.24, 0.28, 1.55), (gx, -0.85, 0.775), mats["ink"])
        box(f"Gate{i}_Top", (0.30, 2.02, 0.24), (gx, 0.0, 1.62), mats["line"])
        # Small copper keystone on top of each gate.
        box(f"Gate{i}_Key", (0.34, 0.36, 0.12), (gx, 0.0, 1.78), mats["copper"])

    # Draft folio entering on the far left.
    draw_folio("DraftIn", -4.75, 0.0, 0.05, mats, accent="line", muted=True)

    # Two held/quarantined drafts stepped cleanly aside to the hold tray (from gates 2 & 4).
    for idx, gx in enumerate((gate_xs[1], gate_xs[3])):
        box(f"Branch{idx}", (0.12, 1.55, 0.03), (gx, -1.55, 0.015), mats["line"])
        box(f"Held{idx}", (0.85, 0.92, 0.10), (gx, -2.45, 0.06), mats["paper"])
        box(f"HeldBar{idx}", (0.62, 0.12, 0.03), (gx, -2.18, 0.125), mats["line"])

    # Published copper-sealed record emerging on the far right.
    cyl("PubBase", 0.78, 0.16, (4.75, 0.0, 0.08), mats["light"])
    cyl("PubRing", 0.72, 0.20, (4.75, 0.0, 0.14), mats["copper"])
    cyl("PubCore", 0.48, 0.24, (4.75, 0.0, 0.17), mats["light"])
    cyl("PubDot", 0.24, 0.28, (4.75, 0.0, 0.20), mats["copper"])

    scene.render.filepath = str(staging_dir / "verification-gates.webp")
    bpy.ops.render.render(write_still=True)


# 2. One catalog, three ways in: Archive list, Map, Record page (960x420)
def render_catalog_surfaces():
    scene, mats = new_iso_scene(960, 420, 9.8, (5.8, -8.8, 6.4), (0.0, 0.2, 0.5))
    # Shared foundation slab (the one released catalog).
    box("CatalogSlab", (8.8, 2.2, 0.26), (0.0, -1.6, 0.13), mats["ink"])
    box("CatalogTop", (8.5, 1.9, 0.05), (0.0, -1.6, 0.28), mats["line"])

    # Three copper conduits rising from the catalog slab to the three views.
    for x in (-3.1, 0.0, 3.1):
        box(f"Conduit_{x}", (0.22, 1.7, 0.06), (x, -0.3, 0.18), mats["copper"])
        box(f"Pad_{x}", (2.4, 2.2, 0.16), (x, 1.35, 0.08), mats["faint"])

    # Left: Archive list (stacked ruled ledger sheets).
    for layer in range(3):
        z = 0.22 + layer * 0.16
        box(f"Ledger_{layer}", (1.9, 1.65, 0.08), (-3.1, 1.35, z), mats["light"])
    for r in range(4):
        ry = 1.85 - r * 0.34
        box(f"Row_{r}", (1.55, 0.12, 0.04), (-3.1, ry, 0.62), mats["stone"] if r > 0 else mats["copper"])

    # Center: Map (elevated grid plane with copper precision ring + site dot).
    box("MapBase", (2.0, 1.7, 0.12), (0.0, 1.35, 0.24), mats["light"])
    for gx in (-0.65, -0.22, 0.22, 0.65):
        box(f"MapGridX_{gx}", (0.04, 1.56, 0.03), (gx, 1.35, 0.315), mats["faint"])
    for gy in (0.8, 1.15, 1.5, 1.85):
        box(f"MapGridY_{gy}", (1.86, 0.04, 0.03), (0.0, gy, 0.315), mats["faint"])
    # River band across the corner.
    box("MapRiver", (0.28, 1.72, 0.035), (0.58, 1.35, 0.32), mats["water"], rot=(0, 0, math.radians(-14)))
    # Area ring (copper) + site pin (ink/copper).
    cyl("RingOuter", 0.44, 0.08, (-0.32, 1.38, 0.36), mats["copper"])
    cyl("RingInner", 0.30, 0.10, (-0.32, 1.38, 0.365), mats["light"])
    cyl("SiteDot", 0.16, 0.16, (0.34, 1.02, 0.40), mats["copper"])

    # Right: Record page (open folio with citation tabs).
    box("FolioCover", (2.05, 1.72, 0.10), (3.1, 1.35, 0.22), mats["ink"])
    box("FolioLeft", (0.90, 1.54, 0.09), (2.60, 1.35, 0.31), mats["light"])
    box("FolioRight", (0.90, 1.54, 0.09), (3.60, 1.35, 0.31), mats["light"])
    box("FolioHead", (0.70, 0.18, 0.04), (2.60, 1.82, 0.38), mats["copper"])
    for dy in (1.48, 1.24, 1.00):
        box(f"FolioL_{dy}", (0.70, 0.08, 0.03), (2.60, dy, 0.37), mats["stone"])
        box(f"FolioR_{dy}", (0.70, 0.08, 0.03), (3.60, dy, 0.37), mats["stone"])
    box("FolioReceipt", (0.70, 0.24, 0.04), (3.60, 1.80, 0.38), mats["bank"])

    scene.render.filepath = str(staging_dir / "catalog-surfaces.webp")
    bpy.ops.render.render(write_still=True)


# 3. Independent corroboration (640x384)
def render_corrob_independent():
    scene, mats = new_iso_scene(640, 384, 7.6, (4.8, -6.8, 5.4), (0.0, 0.0, 0.2))
    box("Plinth", (7.4, 4.4, 0.16), (0.0, 0.0, -0.08), mats["faint"])
    draw_folio("SrcA", -2.35, 1.05, 0.0, mats, accent="copper", muted=False)
    draw_folio("SrcB", -2.35, -1.05, 0.0, mats, accent="bank", muted=False)

    # Two distinct raised conduits converging on the copper claim seal.
    box("PathA1", (1.65, 0.16, 0.08), (-0.85, 1.05, 0.04), mats["copper"])
    box("PathA2", (1.65, 0.16, 0.08), (0.55, 0.52, 0.04), mats["copper"], rot=(0, 0, math.radians(-32)))
    box("PathB1", (1.65, 0.16, 0.08), (-0.85, -1.05, 0.04), mats["bank"])
    box("PathB2", (1.65, 0.16, 0.08), (0.55, -0.52, 0.04), mats["bank"], rot=(0, 0, math.radians(32)))

    cyl("CheckA", 0.22, 0.18, (-0.05, 1.05, 0.09), mats["copper"])
    cyl("CheckACore", 0.11, 0.20, (-0.05, 1.05, 0.10), mats["light"])
    cyl("CheckB", 0.22, 0.18, (-0.05, -1.05, 0.09), mats["bank"])
    cyl("CheckBCore", 0.11, 0.20, (-0.05, -1.05, 0.10), mats["light"])

    # Raised copper verification seal.
    cyl("SealBase", 0.92, 0.16, (2.15, 0.0, 0.08), mats["light"])
    cyl("SealRing", 0.84, 0.22, (2.15, 0.0, 0.14), mats["copper"])
    cyl("SealInner", 0.56, 0.26, (2.15, 0.0, 0.17), mats["light"])
    cyl("SealCore", 0.30, 0.32, (2.15, 0.0, 0.20), mats["copper"])

    scene.render.filepath = str(staging_dir / "corrob-independent.webp")
    bpy.ops.render.render(write_still=True)


# 4. Single-lineage echo (640x384)
def render_corrob_echo():
    scene, mats = new_iso_scene(640, 384, 7.6, (4.8, -6.8, 5.4), (0.0, 0.0, 0.2))
    box("Plinth", (7.4, 4.4, 0.16), (0.0, 0.0, -0.08), mats["faint"])
    # One single upstream source on the left.
    draw_folio("Upstream", -2.55, 0.0, 0.0, mats, accent="line", muted=False)
    # Splits into two muted secondary copies in the middle.
    box("SplitA", (1.35, 0.12, 0.06), (-1.25, 0.55, 0.03), mats["line"], rot=(0, 0, math.radians(38)))
    box("SplitB", (1.35, 0.12, 0.06), (-1.25, -0.55, 0.03), mats["line"], rot=(0, 0, math.radians(-38)))
    draw_folio("CopyA", -0.05, 1.05, 0.0, mats, accent=None, muted=True)
    draw_folio("CopyB", -0.05, -1.05, 0.0, mats, accent=None, muted=True)

    # Dashed/broken stone blocks toward an unlifted stone seal.
    for t in (0.2, 0.5, 0.8):
        x = 0.72 + t * 1.15
        box(f"DashA_{t}", (0.22, 0.10, 0.05), (x, 1.05 * (1 - t), 0.025), mats["stone"], rot=(0, 0, math.radians(-34)))
        box(f"DashB_{t}", (0.22, 0.10, 0.05), (x, -1.05 * (1 - t), 0.025), mats["stone"], rot=(0, 0, math.radians(34)))

    cyl("SealBase", 0.86, 0.12, (2.25, 0.0, 0.06), mats["faint"])
    cyl("SealRing", 0.78, 0.15, (2.25, 0.0, 0.09), mats["line"])
    cyl("SealInner", 0.54, 0.17, (2.25, 0.0, 0.11), mats["faint"])
    cyl("SealCore", 0.24, 0.19, (2.25, 0.0, 0.12), mats["stone"])

    scene.render.filepath = str(staging_dir / "corrob-echo.webp")
    bpy.ops.render.render(write_still=True)


render_verification_gates()
render_catalog_surfaces()
render_corrob_independent()
render_corrob_echo()
print(f"METHODOLOGY_DIGEST={digest_folder(staging_dir)}")
