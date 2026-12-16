"""Blender 5.3.1. Illustrative technical schematic of Garrett A. Morgan's Three-Position Traffic Signal.

US Patent 1,475,024 ("Traffic signal"), granted November 20, 1923.

Run from repository root for the 3 stills:
  /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup \
    --python-exit-code 1 --python docs/ui/prototypes/traffic-signal/traffic-signal.py -- --stills

Or render the full 73-frame sequence into /tmp/traffic-signal-frames:
  /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup \
    --python-exit-code 1 --python docs/ui/prototypes/traffic-signal/traffic-signal.py -- --frames /tmp/traffic-signal-frames
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from bs_blender_kit import BRAND_INKS, srgb_to_linear

web = Path.cwd() / "apps/web"
staging_dir = web / "public/exhibits/traffic-signal-staging"
staging_dir.mkdir(parents=True, exist_ok=True)


def make_matte_material(name: str, hex_rgb: str, roughness: float = 0.92):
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
        bsdf.inputs["Specular IOR Level"].default_value = 0.05
    links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def add_box(name: str, size: tuple[float, float, float], loc: tuple[float, float, float], mat, parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    obj.data.materials.append(mat)
    if parent is not None:
        obj.parent = parent
    return obj


def add_cyl(name: str, radius: float, depth: float, loc: tuple[float, float, float], mat, rot=(0, 0, 0), parent=None):
    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=radius, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    if parent is not None:
        obj.parent = parent
    return obj


def build_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 24
    scene.cycles.use_denoising = True
    scene.view_settings.view_transform = "Standard"
    scene.render.resolution_x = 960
    scene.render.resolution_y = 540
    scene.render.resolution_percentage = 100
    scene.render.fps = 24

    # Warm archival paper world background.
    world = bpy.data.worlds.new("ArchivalPaper")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs[0].default_value = srgb_to_linear(BRAND_INKS["paper"])
    bg.inputs[1].default_value = 1.0

    mats = {
        "paper": make_matte_material("paper", BRAND_INKS["paper"]),
        "faint": make_matte_material("faint", BRAND_INKS["faint"]),
        "stone": make_matte_material("stone", BRAND_INKS["stone"]),
        "line": make_matte_material("line", BRAND_INKS["line"]),
        "ink": make_matte_material("ink", BRAND_INKS["ink"]),
        "copper": make_matte_material("copper", BRAND_INKS["copper"]),
        "bank": make_matte_material("bank", BRAND_INKS["bank"]),
        "sand": make_matte_material("sand", BRAND_INKS["sand"]),
        "light": make_matte_material("light", BRAND_INKS["light"]),
    }

    # Soft directional key + fill lights for clean matte technical-drawing form (no harsh gloss).
    key_data = bpy.data.lights.new("Key", type="SUN")
    key_data.energy = 2.6
    key_data.angle = math.radians(18)
    key = bpy.data.objects.new("Key", key_data)
    key.rotation_euler = (math.radians(48), math.radians(14), math.radians(-38))
    scene.collection.objects.link(key)

    fill_data = bpy.data.lights.new("Fill", type="SUN")
    fill_data.energy = 0.85
    fill_data.angle = math.radians(45)
    fill = bpy.data.objects.new("Fill", fill_data)
    fill.rotation_euler = (math.radians(60), math.radians(-20), math.radians(125))
    scene.collection.objects.link(fill)

    # Orthographic isometric technical camera.
    cam_data = bpy.data.cameras.new("Isometric")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = 6.4
    cam = bpy.data.objects.new("Isometric", cam_data)
    cam.location = (6.6, -6.6, 5.8)
    direction = Vector((0.0, 0.0, 1.58)) - cam.location
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(cam)
    scene.camera = cam

    # Intersection ground slab (two crossing avenues).
    add_box("Ground", (4.6, 4.6, 0.08), (0, 0, -0.04), mats["faint"])
    add_box("RoadNS", (1.35, 4.62, 0.02), (0, 0, 0.01), mats["stone"])
    add_box("RoadEW", (4.62, 1.35, 0.02), (0, 0, 0.012), mats["stone"])
    add_box("CenterPad", (0.76, 0.76, 0.06), (0, 0, 0.04), mats["light"])

    # Pedestrian crosswalk bars (illustrative intersection reference).
    for offset in (-1.2, 1.2):
        for stripe in (-0.42, -0.14, 0.14, 0.42):
            add_box("CrossNS", (0.12, 0.34, 0.015), (stripe, offset, 0.022), mats["light"])
            add_box("CrossEW", (0.34, 0.12, 0.015), (offset, stripe, 0.022), mats["light"])

    # Signal mast + pedestal + hand crank (US 1,475,024).
    add_box("PedestalBase", (0.48, 0.48, 0.42), (0, 0, 0.25), mats["ink"])
    add_box("CrankBox", (0.36, 0.36, 0.56), (0, 0, 0.72), mats["line"])
    add_cyl("Mast", 0.085, 2.35, (0, 0, 1.75), mats["ink"])
    add_cyl("Cap", 0.14, 0.14, (0, 0, 2.95), mats["ink"])

    # Hand crank on pedestal side (rotates with state transitions).
    crank_pivot = bpy.data.objects.new("CrankPivot", None)
    crank_pivot.location = (0.20, 0, 0.74)
    scene.collection.objects.link(crank_pivot)
    add_cyl("CrankShaft", 0.035, 0.16, (0.06, 0, 0), mats["stone"], rot=(0, math.radians(90), 0), parent=crank_pivot)
    add_box("CrankArm", (0.04, 0.06, 0.28), (0.13, 0, -0.12), mats["copper"], parent=crank_pivot)
    add_cyl("CrankHandle", 0.03, 0.14, (0.20, 0, -0.24), mats["ink"], rot=(0, math.radians(90), 0), parent=crank_pivot)

    # Top T-crosshead housing.
    add_box("HeadHousing", (0.32, 0.32, 0.34), (0, 0, 2.74), mats["ink"])

    # Semaphore Arms (two opposing hinged pairs: East-West pair & North-South pair).
    # Horizontal = STOP / hold (0 deg); Upright = GO / open (+85 deg); Half-mast = ALL-WAY CLEARANCE (+42 deg).
    def build_arm_pair(prefix: str, axis_rot_z: float, blade_mat, accent_mat):
        hub = bpy.data.objects.new(f"{prefix}Hub", None)
        hub.location = (0, 0, 2.74)
        hub.rotation_euler = (0, 0, axis_rot_z)
        scene.collection.objects.link(hub)

        pivots = []
        for side, sign in (("Pos", 1.0), ("Neg", -1.0)):
            piv = bpy.data.objects.new(f"{prefix}{side}Pivot", None)
            piv.location = (sign * 0.16, 0, 0)
            piv.parent = hub
            scene.collection.objects.link(piv)
            # Arm stem + paddle blade + non-overlapping contrasting tip band.
            add_box(f"{prefix}{side}Stem", (0.36, 0.04, 0.05), (sign * 0.18, 0, 0), mats["ink"], parent=piv)
            add_box(f"{prefix}{side}Blade", (0.58, 0.056, 0.24), (sign * 0.61, 0, 0), blade_mat, parent=piv)
            add_box(f"{prefix}{side}Band", (0.16, 0.056, 0.24), (sign * 0.985, 0, 0), accent_mat, parent=piv)
            pivots.append((piv, sign))
        return pivots

    ew_arms = build_arm_pair("EW", 0.0, mats["copper"], mats["light"])
    ns_arms = build_arm_pair("NS", math.radians(90), mats["bank"], mats["light"])

    # Traffic flow markers on the street (flat bars showing which direction is open vs held).
    ns_flow = add_box("NSFlowBar", (0.88, 0.14, 0.025), (0, -1.78, 0.03), mats["bank"])
    ew_flow = add_box("EWFlowBar", (0.14, 0.88, 0.025), (1.78, 0, 0.03), mats["copper"])

    # Keyframes:
    # 1..12:   State 1 (NS Go / EW Stop)
    # 28..44:  State 2 (All-Way Clearance: both pairs at half-mast, holding all traffic)
    # 60..73:  State 3 (EW Go / NS Stop)
    def set_pose(frame: int, ew_deg: float, ns_deg: float, crank_deg: float, ns_scale: float, ew_scale: float):
        for piv, sign in ew_arms:
            piv.rotation_euler = (0, -sign * math.radians(ew_deg), 0)
            piv.keyframe_insert(data_path="rotation_euler", frame=frame)
        for piv, sign in ns_arms:
            piv.rotation_euler = (0, -sign * math.radians(ns_deg), 0)
            piv.keyframe_insert(data_path="rotation_euler", frame=frame)
        crank_pivot.rotation_euler = (math.radians(crank_deg), 0, 0)
        crank_pivot.keyframe_insert(data_path="rotation_euler", frame=frame)
        ns_flow.scale = (0.88 * ns_scale, 0.14, 0.025)
        ns_flow.keyframe_insert(data_path="scale", frame=frame)
        ew_flow.scale = (0.14, 0.88 * ew_scale, 0.025)
        ew_flow.keyframe_insert(data_path="scale", frame=frame)

    # State 1: EW horizontal (0 deg = STOP), NS dropped/tucked (-76 deg = GO/open).
    set_pose(1, 0.0, -76.0, 0.0, 1.0, 0.15)
    set_pose(12, 0.0, -76.0, 0.0, 1.0, 0.15)
    # State 2: Third position (All-Way Clearance): both arms raised to half-mast (-36 deg).
    set_pose(30, -36.0, -36.0, 180.0, 0.15, 0.15)
    set_pose(44, -36.0, -36.0, 180.0, 0.15, 0.15)
    # State 3: NS horizontal (0 deg = STOP), EW dropped/tucked (-76 deg = GO/open).
    set_pose(62, -76.0, 0.0, 360.0, 0.15, 1.0)
    set_pose(73, -76.0, 0.0, 360.0, 0.15, 1.0)

    scene.frame_start = 1
    scene.frame_end = 73
    return scene


scene = build_scene()

args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else ["--stills"]

if "--stills" in args:
    scene.render.image_settings.file_format = "WEBP"
    scene.render.image_settings.quality = 90
    for name, frame in (("flow", 1), ("clearance", 37), ("reverse", 73)):
        scene.frame_set(frame)
        scene.render.filepath = str(staging_dir / f"{name}.webp")
        bpy.ops.render.render(write_still=True)

if "--frames" in args:
    idx = args.index("--frames")
    frames_dir = Path(args[idx + 1])
    frames_dir.mkdir(parents=True, exist_ok=True)
    scene.render.image_settings.file_format = "PNG"
    for frame in range(1, 74):
        scene.frame_set(frame)
        scene.render.filepath = str(frames_dir / f"frame-{frame:04d}.png")
        bpy.ops.render.render(write_still=True)
