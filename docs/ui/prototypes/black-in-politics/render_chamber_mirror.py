"""Render Exhibit 5: Why Congress Still Looks Mostly White (1981 to 2027).

Four chronological 100-tile chamber-floor trays (1981, 2001, 2017, 2027) showing
Non-Hispanic White voting seats (flat limestone) vs. Black voting seats (raised copper)
and other Black and Brown / people of color seats (Hispanic, AAPI, Native American in teal),
paired directly in front with matching U.S. Population bars for each era.

Renders 3 progressive beats (`ex5-beat-1..3.png`) + projected anchors (`out/ex5_beats.json`).
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent))
from bs_blender_kit import BRAND_INKS, srgb_to_linear

OUT = ROOT / "out"
OUT.mkdir(parents=True, exist_ok=True)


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
    palette["white_seat"] = "DCD4C6"
    palette["tile_ghost"] = "E9E2D6"
    palette["copper_hi"] = "984824"
    palette["bank_hi"] = "50716F"
    palette["ink_bar"] = "272520"
    palette["pop_white"] = "D4CBB9"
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


def box(name: str, size, loc, mat):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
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


def render_ex5():
    scene, cam, mats = new_scene(1280, 720, samples=24)
    box("Table", (70.0, 50.0, 0.20), (0.0, 0.0, -0.10), mats["table"])

    # Four chronological eras:
    # (label, cx, black_tiles, other_poc_tiles, pop_poc_pct, beat_group)
    # 100 tiles per Congress tray:
    #   1981 (97th): 6% POC (3 Black [3.4%], 3 other POC), 94% White | U.S. Pop: 20% POC / 80% White
    #   2001 (107th): 12% POC (7 Black [6.9%], 5 other POC), 88% White | U.S. Pop: 31% POC / 69% White
    #   2017 (115th): 19% POC (10 Black [9.5%], 9 other POC), 81% White | U.S. Pop: 38% POC / 62% White
    #   2027 (120th): 29% POC (13 Black [12.5%], 16 other POC [16.1%]), 71% White | U.S. Pop: 44% POC / 56% White
    eras = [
        ("1981", -5.55, 3, 3, 0.20, 1),
        ("2001", -1.85, 7, 5, 0.31, 1),
        ("2017", 1.85, 10, 9, 0.38, 2),
        ("2027", 5.55, 13, 16, 0.44, 3),
    ]

    groups_active = {1: [], 2: [], 3: []}
    groups_ghost = {1: [], 2: [], 3: []}

    for label, cx, n_black, n_other, pop_poc, grp in eras:
        # Congress 10x10 floor tray (y centered at +0.75)
        cy = 0.75
        box(f"Tray_{label}", (3.25, 3.25, 0.16), (cx, cy, 0.08), mats["tablet"])
        for r in range(10):
            for c in range(10):
                idx = r * 10 + c
                tx = cx - 1.305 + c * 0.29
                ty = cy + 1.305 - r * 0.29
                if idx < n_black:
                    groups_active[grp].append(
                        box(f"C_{label}_{idx}", (0.22, 0.22, 0.42), (tx, ty, 0.37), mats["copper_hi"])
                    )
                elif idx < n_black + n_other:
                    groups_active[grp].append(
                        box(f"C_{label}_{idx}", (0.22, 0.22, 0.34), (tx, ty, 0.33), mats["bank_hi"])
                    )
                else:
                    groups_active[grp].append(
                        box(f"C_{label}_{idx}", (0.22, 0.22, 0.07), (tx, ty, 0.195), mats["white_seat"])
                    )
                groups_ghost[grp].append(
                    box(f"CG_{label}_{idx}", (0.22, 0.22, 0.04), (tx, ty, 0.18), mats["tile_ghost"])
                )

        # Matching U.S. Population bar directly in front of each Congress tray (y centered at -1.70)
        py = -1.75
        bar_total_w = 2.90
        box(f"PopPad_{label}", (3.25, 1.05, 0.14), (cx, py, 0.07), mats["tablet"])
        w_poc = bar_total_w * pop_poc
        w_white = bar_total_w * (1.0 - pop_poc)
        x_left = cx - bar_total_w / 2.0

        # Active population bar: Left = People of color (dark ink), Right = Non-Hispanic White (limestone)
        groups_active[grp].append(
            box(f"PopPOC_{label}", (w_poc, 0.62, 0.26), (x_left + w_poc / 2.0, py, 0.27), mats["ink_bar"])
        )
        groups_active[grp].append(
            box(f"PopW_{label}", (w_white, 0.62, 0.11), (x_left + w_poc + w_white / 2.0, py, 0.195), mats["pop_white"])
        )
        # Thin copper benchmark tick on the front rim showing Congress POC share vs Population POC share
        cong_poc = (n_black + n_other) / 100.0
        gap_w = max(0.05, bar_total_w * (pop_poc - cong_poc))
        gap_x = x_left + bar_total_w * cong_poc + gap_w / 2.0
        groups_active[grp].append(
            box(f"PopGap_{label}", (gap_w, 0.12, 0.07), (gap_x, py - 0.38, 0.175), mats["copper_hi"])
        )

        # Ghost population bar
        groups_ghost[grp].append(
            box(f"PopG_{label}", (bar_total_w, 0.62, 0.04), (cx, py, 0.16), mats["tile_ghost"])
        )

    cam.data.ortho_scale = 16.4
    cam.location = Vector((1.5, -11.8, 12.2))
    cam.rotation_euler = (Vector((0.0, -0.15, 0.15)) - cam.location).to_track_quat("-Z", "Y").to_euler()

    anchors = {e[0]: (e[1], 0.75, 0.35) for e in eras}
    beats = []

    # Beat 1: 1981 & 2001 active; 2017 & 2027 ghosted
    set_vis(groups_active[1], True); set_vis(groups_ghost[1], False)
    set_vis(groups_active[2], False); set_vis(groups_ghost[2], True)
    set_vis(groups_active[3], False); set_vis(groups_ghost[3], True)
    scene.render.filepath = str(OUT / "ex5-beat-1.png")
    bpy.ops.render.render(write_still=True)
    beats.append({"id": "ex5-beat-1", "coords": project_pct(scene, cam, anchors)})

    # Beat 2: 2017 rises
    set_vis(groups_ghost[2], False); set_vis(groups_active[2], True)
    scene.render.filepath = str(OUT / "ex5-beat-2.png")
    bpy.ops.render.render(write_still=True)
    beats.append({"id": "ex5-beat-2", "coords": project_pct(scene, cam, anchors)})

    # Beat 3: 2027 rises
    set_vis(groups_ghost[3], False); set_vis(groups_active[3], True)
    scene.render.filepath = str(OUT / "ex5-beat-3.png")
    bpy.ops.render.render(write_still=True)
    beats.append({"id": "ex5-beat-3", "coords": project_pct(scene, cam, anchors)})

    (OUT / "ex5_beats.json").write_text(json.dumps(beats, indent=2) + "\n")
    print("EX5_CHAMBER_MIRROR_DONE")


if __name__ == "__main__":
    render_ex5()
