"""Blender 5.3.1. Scroll-driven 3D scenes for Options 1, 2, and 4 in the Nolan Wells chapter.

Renders 9 text-free flat-matte Cycles beats (1280x720) + `out/options_1_2_4_beats.json`:
  Option 4 (Baseline Trust Before the Phone Rings — 3 beats):
    - out/opt4-beat-1.png : Gallup 2024 (64% Black vs. 77% White confidence; 13-pt copper gap)
    - out/opt4-beat-2.png : Pew 2024 (68% policing, 70% courts, 74% prisons)
    - out/opt4-beat-3.png : National baseline beside 2021-2023 Mississippi local cluster

  Option 2 (The Reclassification Lens — 3 beats):
    - out/opt2-beat-1.png : Maryland 2025 OCME audit — 87 flat state-ruling tiles
    - out/opt2-beat-2.png : 44 disagreements shifted; 36 unanimous homicide flips raised in copper
    - out/opt2-beat-3.png : Three trays side-by-side: Maryland vs. JAMA (940) vs. Empty Mississippi tray

  Option 1 (Two-Layer Timeline: Case Clock vs. Institutional Memory — 3 beats):
    - out/opt1-beat-1.png : Upper 2026 Case Clock plane (4 milestones)
    - out/opt1-beat-2.png : Both planes in 3D depth with 4 vertical precedent drop-lines
    - out/opt1-beat-3.png : Widened view adding the separate Counterweight platform (Johnson 2000, Byrd 2015)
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


def new_scene(res_x: int = 1280, res_y: int = 720, samples: int = 24):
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
    palette["recess"] = "C7BEB0"
    palette["card"] = "FAF6EE"
    palette["tile_flat"] = "DCD4C6"
    palette["tile_edge"] = "B9AE9B"
    palette["copper_hi"] = "984824"
    palette["bank_hi"] = "50716F"
    palette["slate_mid"] = "5C5549"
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


def set_ortho(cam, ortho_scale: float, loc, target):
    cam.data.ortho_scale = ortho_scale
    cam.location = Vector(loc)
    cam.rotation_euler = (Vector(target) - cam.location).to_track_quat("-Z", "Y").to_euler()


def project_pct(scene, cam, pts: dict[str, tuple[float, float, float]]) -> dict[str, list[float]]:
    out: dict[str, list[float]] = {}
    for k, pt in pts.items():
        co = world_to_camera_view(scene, cam, Vector(pt))
        out[k] = [round(co.x * 100.0, 2), round((1.0 - co.y) * 100.0, 2)]
    return out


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


def set_mat(objs, mat):
    for o in objs:
        if o.data.materials:
            o.data.materials[0] = mat
        else:
            o.data.materials.append(mat)


# ==============================================================================
# OPTION 4: Baseline Trust Before the Phone Rings (3 beats)
# ==============================================================================
def render_option_4():
    scene, cam, mats = new_scene(1280, 720, samples=24)

    box("Table", (60.0, 40.0, 0.20), (0.0, 0.0, -0.10), mats["table"])

    # Plinth 1 (Left): Gallup 2024 confidence in local police (64% Black vs. 77% White)
    box("GallupPad", (3.6, 2.8, 0.14), (-4.5, 0.0, 0.07), mats["tablet"])
    # Scale: 100% = 3.2 units
    h_black = 0.64 * 3.2
    h_white = 0.77 * 3.2
    box("GallupBlack", (1.15, 1.35, h_black), (-5.25, 0.0, 0.14 + h_black / 2), mats["bank_hi"])
    box("GallupWhite", (1.15, 1.35, h_white), (-3.75, 0.0, 0.14 + h_white / 2), mats["card"])
    # Copper bracket slab showing the 13-point gap sitting directly above the 64% Black pillar
    h_gap = h_white - h_black
    box("GallupGap", (1.15, 0.22, h_gap), (-5.25, -0.58, 0.14 + h_black + h_gap / 2), mats["copper_hi"])

    # Plinth 2 (Center): Pew 2024 (68% policing, 70% courts, 74% prisons)
    box("PewPad", (4.6, 2.8, 0.14), (0.2, 0.0, 0.07), mats["tablet"])
    pew_objs = []
    for name, px, pct in [("PewPolicing", -1.1, 0.68), ("PewCourts", 0.2, 0.70), ("PewPrisons", 1.5, 0.74)]:
        h = pct * 3.2
        pew_objs.append(box(name, (0.98, 1.35, h), (px, 0.0, 0.14 + h / 2), mats["ink"]))
        pew_objs.append(box(f"{name}_cap", (0.98, 1.35, 0.08), (px, 0.0, 0.14 + h + 0.04), mats["copper_hi"]))

    # Plinth 3 (Right): 2021-2023 Mississippi local cluster (4 heavy archival slabs)
    box("MSPad", (4.4, 2.8, 0.14), (5.3, 0.0, 0.07), mats["tablet"])
    ms_objs = []
    for i, (mx, my, accent) in enumerate([(4.3, 0.62, "line"), (6.3, 0.62, "copper_hi"), (4.3, -0.62, "ink"), (6.3, -0.62, "copper_hi")]):
        ms_objs.append(box(f"MSCase_{i}", (1.55, 0.96, 0.28), (mx, my, 0.28), mats["card"]))
        ms_objs.append(box(f"MSCaseBar_{i}", (1.30, 0.16, 0.04), (mx, my + 0.28, 0.44), mats[accent]))

    anchors = {
        "g_black": (-5.25, 0.0, 0.14 + h_black + h_gap + 0.25),
        "g_white": (-3.75, 0.0, 0.14 + h_white + 0.25),
        "g_base": (-4.5, -1.65, 0.14),
        "p_pol": (-1.1, 0.0, 0.14 + 0.68 * 3.2 + 0.25),
        "p_crt": (0.2, 0.0, 0.14 + 0.70 * 3.2 + 0.25),
        "p_pri": (1.5, 0.0, 0.14 + 0.74 * 3.2 + 0.25),
        "p_base": (0.2, -1.65, 0.14),
        "ms_top": (5.3, 0.85, 0.55),
        "ms_bot": (5.3, -1.65, 0.20),
    }

    beats = []

    # Beat 1: Tight on Gallup 64% vs 77% (13-pt gap)
    set_ortho(cam, 6.8, (-1.8, -7.8, 5.2), (-4.5, 0.0, 1.15))
    set_vis(pew_objs, False)
    set_vis(ms_objs, False)
    scene.render.filepath = str(out_dir / "opt4-beat-1.png")
    bpy.ops.render.render(write_still=True)
    beats.append({"id": "opt4-beat-1", "coords": project_pct(scene, cam, anchors)})

    # Beat 2: Pan right to Pew 68% / 70% / 74%
    set_ortho(cam, 8.0, (3.2, -8.8, 5.8), (0.2, 0.0, 1.2))
    set_vis(pew_objs, True)
    set_vis(ms_objs, False)
    scene.render.filepath = str(out_dir / "opt4-beat-2.png")
    bpy.ops.render.render(write_still=True)
    beats.append({"id": "opt4-beat-2", "coords": project_pct(scene, cam, anchors)})

    # Beat 3: Pull back to connect national baseline to Mississippi's 2021-2023 cluster
    set_ortho(cam, 14.2, (5.2, -12.6, 8.2), (0.5, 0.0, 0.95))
    set_vis(ms_objs, True)
    scene.render.filepath = str(out_dir / "opt4-beat-3.png")
    bpy.ops.render.render(write_still=True)
    beats.append({"id": "opt4-beat-3", "coords": project_pct(scene, cam, anchors)})

    return beats


# ==============================================================================
# OPTION 2: The Reclassification Lens — Maryland 87 Tiles vs JAMA vs Empty MS Tray
# ==============================================================================
def render_option_2():
    scene, cam, mats = new_scene(1280, 720, samples=24)

    box("Table", (64.0, 44.0, 0.20), (0.0, 0.0, -0.10), mats["table"])

    # Tray 1 (Left): Maryland 2025 OCME Audit — 87 physical case tiles (10 cols x 9 rows, minus 3)
    md_cx = -4.2
    box("MDTray", (4.8, 4.4, 0.16), (md_cx, 0.0, 0.08), mats["tablet"])
    tiles_keep = []
    tiles_disagree = []  # 8 non-unanimous disagreements (44 - 36)
    tiles_homicide = []  # 36 unanimous homicide flips

    idx = 0
    for r in range(9):
        for c in range(10):
            if idx >= 87:
                break
            tx = md_cx - 1.98 + c * 0.44
            ty = 1.76 - r * 0.44
            t = box(f"Tile_{idx}", (0.34, 0.34, 0.09), (tx, ty, 0.205), mats["tile_flat"])
            if idx < 36:
                tiles_homicide.append(t)
            elif idx < 44:
                tiles_disagree.append(t)
            else:
                tiles_keep.append(t)
            idx += 1

    # Tray 2 (Center): National JAMA Study (2025, 940 custody deaths: 23.9% Black vs 28.4% White -> inconclusive)
    jama_cx = 1.05
    jama_objs = [
        box("JAMATray", (3.8, 4.4, 0.16), (jama_cx, 0.0, 0.08), mats["tablet"]),
        box("JAMABlack", (1.15, 2.39, 0.18), (jama_cx - 0.78, -0.45, 0.25), mats["bank_hi"]),
        box("JAMAWhite", (1.15, 2.84, 0.18), (jama_cx + 0.78, -0.22, 0.25), mats["card"]),
        # Horizontal neutrality rule showing "inconclusive after adjustment"
        box("JAMABand", (3.1, 0.10, 0.04), (jama_cx, 1.55, 0.18), mats["line"]),
    ]

    # Tray 3 (Right): Mississippi — EMPTY RECESSED TRAY ("No equivalent state audit exists")
    ms_cx = 5.65
    ms_tray_objs = [
        box("MSTrayRimL", (0.38, 4.4, 0.24), (ms_cx - 1.71, 0.0, 0.12), mats["tablet"]),
        box("MSTrayRimR", (0.38, 4.4, 0.24), (ms_cx + 1.71, 0.0, 0.12), mats["tablet"]),
        box("MSTrayRimT", (3.04, 0.38, 0.24), (ms_cx, 2.01, 0.12), mats["tablet"]),
        box("MSTrayRimB", (3.04, 0.38, 0.24), (ms_cx, -2.01, 0.12), mats["tablet"]),
        box("MSTrayVoid", (3.04, 3.64, 0.08), (ms_cx, 0.0, 0.04), mats["recess"]),
    ]

    anchors = {
        "md_top": (md_cx, 2.45, 0.28),
        "md_mid": (md_cx, 0.35, 0.42),
        "md_bot": (md_cx, -2.45, 0.20),
        "jama_top": (jama_cx, 2.45, 0.24),
        "jama_bot": (jama_cx, -2.45, 0.20),
        "ms_top": (ms_cx, 2.45, 0.24),
        "ms_mid": (ms_cx, 0.0, 0.10),
        "ms_bot": (ms_cx, -2.45, 0.20),
    }

    beats = []

    # Beat 1: Tight on Maryland's 87 flat state-ruling tiles
    set_ortho(cam, 7.6, (md_cx + 1.6, -6.2, 8.2), (md_cx, 0.0, 0.20))
    set_vis(jama_objs, False)
    set_vis(ms_tray_objs, False)
    scene.render.filepath = str(out_dir / "opt2-beat-1.png")
    bpy.ops.render.render(write_still=True)
    beats.append({"id": "opt2-beat-1", "coords": project_pct(scene, cam, anchors)})

    # Beat 2: 36 unanimous homicide flips rise tall in copper; 8 other disagreements rise in bank teal
    set_mat(tiles_homicide, mats["copper_hi"])
    for t in tiles_homicide:
        t.scale.z = 0.44
        t.location.z = 0.38
    set_mat(tiles_disagree, mats["bank_hi"])
    for t in tiles_disagree:
        t.scale.z = 0.24
        t.location.z = 0.28
    set_ortho(cam, 7.6, (md_cx + 2.0, -6.6, 7.4), (md_cx, 0.1, 0.25))
    scene.render.filepath = str(out_dir / "opt2-beat-2.png")
    bpy.ops.render.render(write_still=True)
    beats.append({"id": "opt2-beat-2", "coords": project_pct(scene, cam, anchors)})

    # Beat 3: Pull back wide to show Maryland vs. JAMA National vs. Empty Mississippi Tray
    set_vis(jama_objs, True)
    set_vis(ms_tray_objs, True)
    set_ortho(cam, 15.6, (3.2, -10.8, 10.6), (0.85, 0.0, 0.18))
    scene.render.filepath = str(out_dir / "opt2-beat-3.png")
    bpy.ops.render.render(write_still=True)
    beats.append({"id": "opt2-beat-3", "coords": project_pct(scene, cam, anchors)})

    return beats


# ==============================================================================
# OPTION 1: Two-Layer Timeline — 2026 Case Clock vs. 1955-2025 Institutional Memory
# ==============================================================================
def render_option_1():
    scene, cam, mats = new_scene(1280, 720, samples=24)

    box("Table", (64.0, 44.0, 0.20), (0.0, 0.0, -0.10), mats["table"])

    xs = [-4.2, -1.4, 1.4, 4.2]

    # LOWER PLANE (z = 0.08): 1955-2025 Mississippi Institutional Memory
    lower_objs = [
        box("LowerPlane", (11.4, 2.5, 0.14), (0.0, 0.0, 0.07), mats["tablet"]),
        box("LowerRail", (9.4, 0.08, 0.03), (0.0, 0.0, 0.155), mats["slate_mid"]),
    ]
    for i, x in enumerate(xs):
        lower_objs.append(box(f"HistNode_{i}", (1.65, 1.35, 0.14), (x, 0.0, 0.21), mats["ink"]))
        lower_objs.append(box(f"HistTop_{i}", (1.35, 0.18, 0.03), (x, 0.42, 0.295), mats["copper_hi" if i in (0, 3) else "stone"]))

    # Vertical copper collision pillars linking Upper 2026 plane to Lower 1955-2025 plane
    pillars = [
        box(f"DropPillar_{i}", (0.07, 0.07, 1.85), (x, 0.0, 1.15), mats["copper_hi"])
        for i, x in enumerate(xs)
    ]

    # UPPER PLANE (z = 2.05): Nolan Wells 2026 Case Clock
    box("UpperPlane", (11.4, 2.2, 0.12), (0.0, 0.0, 2.05), mats["card"])
    box("UpperRail", (9.4, 0.08, 0.03), (0.0, 0.0, 2.125), mats["copper_hi"])
    for i, x in enumerate(xs):
        box(f"CaseNode_{i}", (1.60, 1.20, 0.12), (x, 0.0, 2.17), mats["tablet"])
        box(f"CaseCap_{i}", (1.25, 0.16, 0.03), (x, 0.36, 2.245), mats["copper_hi" if i == 0 else "bank_hi"])

    # SEPARATE COUNTERWEIGHT PLATFORM (front-right, cleanly decoupled in bank teal)
    counter_objs = [
        box("CounterPad", (5.4, 2.0, 0.14), (-1.4, -3.25, 0.07), mats["tablet"]),
        box("CounterRail", (3.8, 0.08, 0.03), (-1.4, -3.25, 0.155), mats["bank_hi"]),
        box("CounterNode0", (1.45, 1.15, 0.14), (-2.8, -3.25, 0.21), mats["card"]),
        box("CounterCap0", (1.15, 0.16, 0.03), (-2.8, -2.90, 0.295), mats["bank_hi"]),
        box("CounterNode1", (1.45, 1.15, 0.14), (0.0, -3.25, 0.21), mats["card"]),
        box("CounterCap1", (1.15, 0.16, 0.03), (0.0, -2.90, 0.295), mats["bank_hi"]),
    ]

    anchors = {
        "u0": (xs[0], 0.0, 2.45),
        "u1": (xs[1], 0.0, 2.45),
        "u2": (xs[2], 0.0, 2.45),
        "u3": (xs[3], 0.0, 2.45),
        "l0": (xs[0], -0.95, 0.22),
        "l1": (xs[1], -0.95, 0.22),
        "l2": (xs[2], -0.95, 0.22),
        "l3": (xs[3], -0.95, 0.22),
        "c0": (-2.8, -4.15, 0.22),
        "c1": (0.0, -4.15, 0.22),
        "c_note": (3.2, -3.25, 0.22),
    }

    beats = []

    # Beat 1: Elevated view focused on the Upper 2026 Case Clock alone
    set_ortho(cam, 12.6, (0.0, -7.2, 8.8), (0.0, 0.0, 2.05))
    set_vis(lower_objs, False)
    set_vis(pillars, False)
    set_vis(counter_objs, False)
    scene.render.filepath = str(out_dir / "opt1-beat-1.png")
    bpy.ops.render.render(write_still=True)
    beats.append({"id": "opt1-beat-1", "coords": project_pct(scene, cam, anchors)})

    # Beat 2: Camera drops lower to reveal BOTH planes + the 4 vertical collision pillars
    set_ortho(cam, 13.4, (2.2, -12.6, 5.2), (0.0, 0.0, 1.12))
    set_vis(lower_objs, True)
    set_vis(pillars, True)
    set_vis(counter_objs, False)
    scene.render.filepath = str(out_dir / "opt1-beat-2.png")
    bpy.ops.render.render(write_still=True)
    beats.append({"id": "opt1-beat-2", "coords": project_pct(scene, cam, anchors)})

    # Beat 3: Camera widens to reveal the separate Counterweight platform in front (Johnson 2000 & Byrd 2015)
    set_ortho(cam, 15.2, (3.2, -13.4, 7.6), (0.0, -0.95, 0.85))
    set_vis(counter_objs, True)
    scene.render.filepath = str(out_dir / "opt1-beat-3.png")
    bpy.ops.render.render(write_still=True)
    beats.append({"id": "opt1-beat-3", "coords": project_pct(scene, cam, anchors)})

    return beats


all_beats = {
    "opt4": render_option_4(),
    "opt2": render_option_2(),
    "opt1": render_option_1(),
}
(out_dir / "options_1_2_4_beats.json").write_text(json.dumps(all_beats, indent=2) + "\n")
print("OPTIONS_1_2_4_DONE")
