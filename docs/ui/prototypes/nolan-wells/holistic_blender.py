"""Blender 5.3.1. Cohesive full-frame 3-state Archival Timeline for Exhibit 1 (Section 1).

Fixes cropped/cut-off edges: the ENTIRE July 4-6 archival tablet stays cleanly framed inside 16:9
with generous breathing room across all 3 scroll states. Instead of jarring cropped camera pans,
the physical elements progressively seat/emerge on the same cohesive tablet as the reader scrolls:
  - out/ex1-state-1.png : Left verified July 4 cards raised & lit; right side resting flat/muted
  - out/ex1-state-2.png : Center 6h 36m carved recess + two unseated disputed slips emerge on the rims
  - out/ex1-state-3.png : Right search, recovery & <1 hour copper block rise to complete the full arc
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from bs_blender_kit import BRAND_INKS, srgb_to_linear

out_dir = Path(__file__).resolve().parent / "out"
out_dir.mkdir(parents=True, exist_ok=True)


def make_matte(name: str, hex_rgb: str, roughness: float = 0.93):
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
        bsdf.inputs["Specular IOR Level"].default_value = 0.03
    links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def new_scene(res_x: int = 1440, res_y: int = 720, samples: int = 24):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.view_settings.view_transform = "Standard"
    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = False
    scene.render.image_settings.file_format = "PNG"

    world = bpy.data.worlds.new("TableWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs[0].default_value = srgb_to_linear(BRAND_INKS["paper"])
    bg.inputs[1].default_value = 0.78

    palette = dict(BRAND_INKS)
    palette["table"] = "EFE8DD"
    palette["tablet"] = "E4DBCD"
    palette["recess"] = "C4BAAA"
    palette["recess_wall"] = "AFA594"
    palette["card"] = "FAF6EE"
    palette["card_ghost"] = "DDD5C7"
    palette["copper_hi"] = "984824"
    palette["bank_hi"] = "50716F"
    mats = {k: make_matte(k, v) for k, v in palette.items()}

    key_data = bpy.data.lights.new("Key", type="SUN")
    key_data.energy = 1.75
    key_data.angle = math.radians(22)
    key = bpy.data.objects.new("Key", key_data)
    key.rotation_euler = (math.radians(42), math.radians(16), math.radians(-32))
    scene.collection.objects.link(key)

    fill_data = bpy.data.lights.new("Fill", type="SUN")
    fill_data.energy = 0.55
    fill_data.angle = math.radians(52)
    fill = bpy.data.objects.new("Fill", fill_data)
    fill.rotation_euler = (math.radians(58), math.radians(-24), math.radians(135))
    scene.collection.objects.link(fill)

    cam_data = bpy.data.cameras.new("Cam")
    cam_data.type = "ORTHO"
    cam = bpy.data.objects.new("Cam", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam
    return scene, cam, mats


def box(name: str, size, loc, mat, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    obj.data.materials.append(mat)
    return obj


def set_vis(objs, visible: bool):
    for o in objs:
        o.hide_render = not visible


def project_pct(scene, cam, pts: dict[str, tuple[float, float, float]]) -> dict[str, list[float]]:
    out: dict[str, list[float]] = {}
    for k, pt in pts.items():
        co = world_to_camera_view(scene, cam, Vector(pt))
        out[k] = [round(co.x * 100.0, 2), round((1.0 - co.y) * 100.0, 2)]
    return out


def render_cohesive_timeline():
    scene, cam, mats = new_scene(1440, 720, samples=24)

    # Full uncropped tablet: x in [-7.2, 7.2], y in [-2.6, 2.6] -> comfortably fits inside ortho_scale 16.8
    box("Table", (50.0, 30.0, 0.20), (0.0, 0.0, -0.42), mats["table"])
    box("VoidFloor", (14.4, 5.2, 0.14), (0.0, 0.0, -0.25), mats["recess"])

    # Raised tablet surrounding the carved void (x in [-1.65, 2.05])
    box("TabL", (5.55, 5.2, 0.44), (-4.425, 0.0, 0.04), mats["tablet"])
    box("TabR", (5.15, 5.2, 0.44), (4.625, 0.0, 0.04), mats["tablet"])
    box("TabTop", (3.70, 1.25, 0.44), (0.20, 1.975, 0.04), mats["tablet"])
    box("TabBot", (3.70, 1.25, 0.44), (0.20, -1.975, 0.04), mats["tablet"])

    # Verified rails — cleanly broken by the silence recess
    box("RailL", (4.95, 0.10, 0.045), (-4.40, 0.0, 0.28), mats["ink"])
    rail_r = [box("RailR", (4.45, 0.10, 0.045), (4.55, 0.0, 0.28), mats["ink"])]

    # Left verified cards: 9:56, 11:14, 2:18-3:30, 4:31 (copper split)
    left_xs = [-6.30, -5.00, -3.70, -2.35]
    for i, lx in enumerate(left_xs):
        accent = "copper_hi" if i == 3 else "ink"
        box(f"LC_{i}", (0.96, 1.80, 0.11), (lx, 0.0, 0.32), mats["card"])
        box(f"LCT_{i}", (0.74, 0.16, 0.03), (lx, 0.64, 0.39), mats[accent])
        for r in range(3):
            box(f"LCL_{i}_{r}", (0.68, 0.05, 0.02), (lx, 0.20 - r * 0.23, 0.385), mats["stone"])

    # Center carved recess hour grooves
    void_grooves = [
        box(f"HG_{hx}", (0.035, 2.45, 0.015), (hx, 0.0, -0.17), mats["recess_wall"])
        for hx in (-1.15, -0.60, -0.05, 0.50, 1.05, 1.60)
    ]

    # Unseated competing-account slips resting off-axis on top/bottom rims
    dispute_objs = [
        box("DispTop", (1.85, 0.68, 0.075), (-0.15, 1.72, 0.30), mats["card"], rot=(0, 0, math.radians(4.5))),
        box("DispTopBar", (1.45, 0.10, 0.025), (-0.15, 1.90, 0.35), mats["bank_hi"], rot=(0, 0, math.radians(4.5))),
        box("DispBot", (1.85, 0.68, 0.075), (0.60, -1.72, 0.30), mats["card"], rot=(0, 0, math.radians(-5.5))),
        box("DispBotBar", (1.45, 0.10, 0.025), (0.60, -1.54, 0.35), mats["line"], rot=(0, 0, math.radians(-5.5))),
    ]

    # Right verified cards + <1 hr copper block
    right_xs = [2.85, 4.15, 5.45, 6.45]
    right_active = []
    right_ghost = []
    for i, rx in enumerate(right_xs):
        if i == 3:
            right_active.append(box("PrematureBlock", (0.62, 2.00, 0.18), (rx, 0.0, 0.35), mats["copper_hi"]))
            right_ghost.append(box("PrematureGhost", (0.62, 2.00, 0.04), (rx, 0.0, 0.28), mats["card_ghost"]))
        else:
            accent = "bank_hi" if i == 1 else "ink"
            right_active.append(box(f"RC_{i}", (0.96, 1.80, 0.11), (rx, 0.0, 0.32), mats["card"]))
            right_active.append(box(f"RCT_{i}", (0.74, 0.16, 0.03), (rx, 0.64, 0.39), mats[accent]))
            for r in range(3):
                right_active.append(box(f"RCL_{i}_{r}", (0.68, 0.05, 0.02), (rx, 0.20 - r * 0.23, 0.385), mats["stone"]))
            right_ghost.append(box(f"RG_{i}", (0.96, 1.80, 0.035), (rx, 0.0, 0.275), mats["card_ghost"]))

    # One steady, uncropped orthographic camera showing the ENTIRE tablet with generous margins
    cam.data.ortho_scale = 16.6
    cam.location = Vector((0.0, -5.2, 12.2))
    cam.rotation_euler = (Vector((0.0, 0.0, 0.05)) - cam.location).to_track_quat("-Z", "Y").to_euler()

    anchors = {
        "left_group": (-4.35, -1.65, 0.35),
        "split_431": (-2.35, 1.55, 0.35),
        "void": (0.20, 0.0, -0.15),
        "disp_a": (-0.15, 2.45, 0.32),
        "disp_b": (0.60, -2.45, 0.32),
        "right_group": (4.15, -1.65, 0.35),
        "premature": (6.45, 1.55, 0.42),
    }
    coords = project_pct(scene, cam, anchors)

    # State 1: Left verified July 4 morning -> 4:31 p.m. active; right side ghosted; disputes hidden
    set_vis(void_grooves, False)
    set_vis(dispute_objs, False)
    set_vis(rail_r, False)
    set_vis(right_active, False)
    set_vis(right_ghost, True)
    scene.render.filepath = str(out_dir / "ex1-state-1.png")
    bpy.ops.render.render(write_still=True)

    # State 2: Carved 6h 36m recess grooves + unseated disputed slips emerge on the rims
    set_vis(void_grooves, True)
    set_vis(dispute_objs, True)
    scene.render.filepath = str(out_dir / "ex1-state-2.png")
    bpy.ops.render.render(write_still=True)

    # State 3: Right search, recovery & <1 hr copper assurance block rise into place
    set_vis(rail_r, True)
    set_vis(right_ghost, False)
    set_vis(right_active, True)
    scene.render.filepath = str(out_dir / "ex1-state-3.png")
    bpy.ops.render.render(write_still=True)

    meta = [
        {"id": "ex1-state-1", "coords": coords},
        {"id": "ex1-state-2", "coords": coords},
        {"id": "ex1-state-3", "coords": coords},
    ]
    (out_dir / "ex1_cohesive.json").write_text(json.dumps(meta, indent=2) + "\n")
    print("EX1_COHESIVE_DONE")


render_cohesive_timeline()
