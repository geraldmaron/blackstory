"""Blender 5.3.1 Cycles dolly renderer: 90-frame eye-level traversal through the 237-year Corridor.

Renders 90 crisp 1280x720 WebP frames (2 frames per presidency, Washington 1789 -> Trump 2025)
with cast-copper inauguration years inlaid on every presidency's floor threshold, obsidian
enslavement slabs, serpentine monolith piers, oxblood harm baffles, and suspended hammered-copper
executive blades.

Output: docs/ui/prototypes/presidents-relief/out/corridor-proto/seq/f00.webp .. f89.webp
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))

from build_corridor_prototype import (
    ArchBuilder,
    add_floor_year_inlay,
    bay_architecture,
    make_eye_camera,
    make_stone_mat,
    make_emissive_mat,
    srgb_to_linear,
    aim,
)

PRES_META_PATH = ROOT / "out" / "corridor-proto" / "corridor-presidents.json"
PRES_META = json.loads(PRES_META_PATH.read_text())["presidents"]
DATA = json.loads((ROOT / "presidents-data.json").read_text())
PRESIDENTS = DATA["presidents"]

SEQ_DIR = ROOT / "out" / "corridor-proto" / "seq"
SEQ_DIR.mkdir(parents=True, exist_ok=True)


def configure_fast_cycles(scene: bpy.types.Scene, res_x: int = 1280, res_y: int = 720, samples: int = 28) -> None:
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    try:
        prefs.compute_device_type = "METAL"
        prefs.get_devices()
        for dev in prefs.devices:
            dev.use = dev.type == "METAL"
        scene.cycles.device = "GPU"
    except Exception:
        scene.cycles.device = "CPU"

    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = "OPENIMAGEDENOISE"
    scene.cycles.max_bounces = 6
    scene.cycles.diffuse_bounces = 3
    scene.cycles.glossy_bounces = 2
    scene.cycles.volume_bounces = 0
    scene.cycles.sample_clamp_indirect = 8.0

    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "WEBP"
    scene.render.image_settings.quality = 84

    scene.view_settings.view_transform = "AgX"
    try:
        scene.view_settings.look = "AgX - Medium High Contrast"
    except Exception:
        scene.view_settings.look = "None"
    scene.view_settings.exposure = 0.40


def build_full_corridor():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene

    mats = {
        "floor": make_stone_mat("Floor", "#151311", "#221E1A", roughness=0.46, specular=0.38, grain_scale=1.6, bump_strength=0.02, coat=0.18),
        "wall_basalt": make_stone_mat("WallBasalt", "#23201C", "#36312A", roughness=0.84, specular=0.18, grain_scale=2.4, bump_strength=0.055),
        "wall_travertine": make_stone_mat("WallTravertine", "#494036", "#665B4E", roughness=0.82, specular=0.18, grain_scale=2.6, bump_strength=0.045),
        "wall_recess": make_stone_mat("WallRecess", "#151311", "#1E1B17", roughness=0.90, specular=0.10, grain_scale=3.2, bump_strength=0.03),
        "ceiling": make_stone_mat("Ceiling", "#1D1A16", "#2B2621", roughness=0.86, specular=0.15, grain_scale=2.4, bump_strength=0.04),
        "coffer_wall": make_stone_mat("CofferWall", "#A89B89", "#C9BCAE", roughness=0.92, specular=0.08, grain_scale=3.0, bump_strength=0.02),
        "copper": make_stone_mat("Copper", "#B86737", "#D98A54", roughness=0.28, metallic=0.88, specular=0.55, grain_scale=14.0, bump_strength=0.012),
        "copper_blade": make_stone_mat("CopperBlade", "#C2713E", "#E3965E", roughness=0.24, metallic=0.92, specular=0.60, grain_scale=18.0, bump_strength=0.010),
        "enslave_slab": make_stone_mat("EnslaveSlab", "#0A0908", "#161412", roughness=0.38, specular=0.42, grain_scale=4.0, bump_strength=0.03, coat=0.25),
        "enslave_prior": make_stone_mat("EnslavePrior", "#24201B", "#342E27", roughness=0.58, specular=0.28, grain_scale=3.8, bump_strength=0.028),
        "pier_const": make_stone_mat("PierConst", "#1F423C", "#335F56", roughness=0.72, specular=0.24, grain_scale=3.0, bump_strength=0.04, coat=0.08),
        "pier_stat": make_stone_mat("PierStat", "#325850", "#4A756B", roughness=0.76, specular=0.20, grain_scale=3.4, bump_strength=0.035),
        "baffle_harm": make_stone_mat("BaffleHarm", "#4E1A15", "#722920", roughness=0.78, specular=0.22, grain_scale=3.2, bump_strength=0.048),
        "baffle_harm_soft": make_stone_mat("BaffleHarmSoft", "#682820", "#8C3D31", roughness=0.80, specular=0.18, grain_scale=3.6, bump_strength=0.04),
        "cove_glow": make_emissive_mat("CoveGlow", "#FFB978", 2.6),
    }

    b = ArchBuilder(mats)
    bay_len = 2.75
    n = len(PRESIDENTS)
    total_len = n * bay_len

    # Gallery floor, vestibule before 1789, and horizon slit past 2025
    b.box("floor", 0.0, total_len * 0.5 - 4.0, -0.30, 15.0, total_len + 32.0, 0.60, bevel=0.0)
    b.box("wall_recess", 0.0, -8.5, 5.5, 15.0, 1.0, 13.0, bevel=0.0)
    # Entrance vestibule walls before bay 0 so Washington's entrance bay looks sculpted, not pitch black!
    b.box("wall_basalt", -4.5, -3.2, 4.5, 3.6, 6.4, 9.0, bevel=0.03)
    b.box("wall_basalt", 4.5, -3.2, 4.5, 3.6, 6.4, 9.0, bevel=0.03)
    b.box("ceiling", 0.0, -3.2, 3.9, 6.4, 6.4, 1.1, bevel=0.03)
    b.box("cove_glow", -2.72, -2.5, 0.07, 0.03, 5.0, 0.045, bevel=0.0)
    b.box("cove_glow", 2.72, -2.5, 0.07, 0.03, 5.0, 0.045, bevel=0.0)

    end_y = total_len + 4.8
    b.box("wall_basalt", -2.8, end_y, 5.5, 4.8, 0.8, 13.0, bevel=0.04)
    b.box("wall_basalt", 2.8, end_y, 5.5, 4.8, 0.8, 13.0, bevel=0.04)
    b.box("copper", -0.38, end_y - 0.1, 5.5, 0.05, 0.3, 12.0, bevel=0.008)
    b.box("copper", 0.38, end_y - 0.1, 5.5, 0.05, 0.3, 12.0, bevel=0.008)

    b.box("wall_recess", -6.8, total_len * 0.5, 6.0, 1.2, total_len + 30.0, 14.0, bevel=0.0)
    b.box("wall_recess", 6.8, total_len * 0.5, 6.0, 1.2, total_len + 30.0, 14.0, bevel=0.0)

    def add_area_light(name, loc, target, energy, sx, sy, hex_col, spread_deg=85.0):
        ld = bpy.data.lights.new(name, type="AREA")
        ld.shape = "RECTANGLE"
        ld.size = sx
        ld.size_y = sy
        ld.energy = energy
        ld.color = srgb_to_linear(hex_col)[:3]
        if hasattr(ld, "spread"):
            ld.spread = math.radians(spread_deg)
        lo = bpy.data.objects.new(name, ld)
        lo.location = Vector(loc)
        lo.rotation_euler = (Vector(target) - lo.location).to_track_quat("-Z", "Y").to_euler()
        scene.collection.objects.link(lo)
        return lo

    # Warm entrance vestibule wash so 1789 opens with sculptural clarity
    add_area_light("VestibuleWash", (0.0, -2.0, 3.15), (0.0, 1.2, 0.0), 210.0, 3.6, 0.6, "#FFE0BC", spread_deg=115.0)
    # Warm horizon light glowing through the vertical future slit at the far end of 2025
    add_area_light("FutureSlit", (0.0, end_y + 1.8, 3.2), (0.0, end_y - 4.0, 2.2), 700.0, 0.8, 6.5, "#FFE0B8", spread_deg=55.0)

    # Cast-copper inauguration year inlay on EVERY president's floor threshold!
    for i, pm in enumerate(PRES_META):
        yr_str = str(pm["startYear"])
        if pm["slug"] == "donald-trump":
            yr_str = "2017 · 25"
        elif pm["slug"] == "grover-cleveland":
            yr_str = "1885 · 93"
        add_floor_year_inlay(scene, yr_str, i * bay_len + 0.52, mats["copper"])

    for i, p in enumerate(PRESIDENTS):
        y0 = i * bay_len
        yc = y0 + bay_len * 0.5
        half_w, ceil_h, sky = bay_architecture(i, p)
        era = p["era"]
        adv = float(p["structuralAdv"])
        harm = float(p["structuralHarm"])
        t_adv = p["tierAdv"]
        t_harm = p["tierHarm"]
        eflag = p["enslavementFlag"]

        wall_mat = "wall_travertine" if (era == "modern" or (era == "civil_war_reconstruction" and adv > 10)) else "wall_basalt"

        # 1. Floor copper threshold & era portal frame
        is_major_era = i in (0, 15, 19, 30, 34)
        seam_thick = 0.095 if is_major_era else 0.032
        b.box("copper", 0.0, y0, 0.008, half_w * 2.0 + 0.3, seam_thick, 0.02, bevel=0.004)
        if is_major_era and i > 0:
            b.box("copper", -half_w + 0.04, y0, ceil_h * 0.5, 0.075, 0.14, ceil_h, bevel=0.01)
            b.box("copper", half_w - 0.04, y0, ceil_h * 0.5, 0.075, 0.14, ceil_h, bevel=0.01)

        # 2. Enslavement bedrock floor stratum
        if eflag in ("enslaved_in_office", "enslaved_before_office"):
            is_off = eflag == "enslaved_in_office"
            slab_h = 0.12 if is_off else 0.07
            slab_mat = "enslave_slab" if is_off else "enslave_prior"
            b.box(slab_mat, -half_w + 0.58, yc, slab_h * 0.5, 1.10, bay_len - 0.22, slab_h, bevel=0.018)
            b.box(slab_mat, half_w - 0.58, yc, slab_h * 0.5, 1.10, bay_len - 0.22, slab_h, bevel=0.018)
            b.box("copper", -half_w + 1.14, yc, slab_h * 0.55, 0.022, bay_len - 0.24, 0.024, bevel=0.004)
            b.box("copper", half_w - 1.14, yc, slab_h * 0.55, 0.022, bay_len - 0.24, 0.024, bevel=0.004)
            # Keep center clear around the cast-copper year inlay (place dark bedrock runner behind the year)
            b.box(slab_mat, 0.0, yc + 0.42, slab_h * 0.26, half_w * 2.0 - 2.35, bay_len * 0.36, slab_h * 0.52, bevel=0.012)

        # 3. Side gallery walls + baseboard cove
        wall_thick = max(0.6, 6.4 - half_w)
        wall_cx = half_w + wall_thick * 0.5
        wall_h = max(ceil_h + 3.0, 11.5)
        b.box(wall_mat, -wall_cx, yc, 0.18 + wall_h * 0.5, wall_thick, bay_len - 0.08, wall_h, bevel=0.03)
        b.box(wall_mat, wall_cx, yc, 0.18 + wall_h * 0.5, wall_thick, bay_len - 0.08, wall_h, bevel=0.03)
        b.box("cove_glow", -half_w - 0.06, yc, 0.07, 0.03, bay_len - 0.25, 0.045, bevel=0.0)
        b.box("cove_glow", half_w + 0.06, yc, 0.07, 0.03, bay_len - 0.25, 0.045, bevel=0.0)

        # 4. Ceiling & skylight coffers
        if sky < 0.15:
            b.box("ceiling", 0.0, yc, ceil_h + 0.55, half_w * 2.0 + 0.8, bay_len - 0.22, 1.10, bevel=0.035)
            if i % 2 == 0 or i in (0, 1, 14, 16, 18, 21, 22, 26, 29):
                add_area_light(
                    f"CoveWash_{i}",
                    (0.0, yc, ceil_h - 0.06),
                    (0.0, yc + 0.55, 0.0),
                    175.0 if era == "founding_antebellum" else 185.0,
                    half_w * 1.55,
                    0.38,
                    "#FFDDB5",
                    spread_deg=118.0,
                )
        else:
            beam_y = bay_len * (1.0 - sky) * 0.44
            if beam_y > 0.14:
                b.box("ceiling", 0.0, y0 + beam_y * 0.5, ceil_h + 0.45, half_w * 2.0 + 0.8, beam_y, 0.90, bevel=0.032)
                b.box("ceiling", 0.0, y0 + bay_len - beam_y * 0.5, ceil_h + 0.45, half_w * 2.0 + 0.8, beam_y, 0.90, bevel=0.032)
            open_len = max(0.45, bay_len * sky)
            b.box("coffer_wall", -half_w - 0.25, yc, ceil_h + 2.4, 0.5, open_len + 0.4, 4.8, bevel=0.02)
            b.box("coffer_wall", half_w + 0.25, yc, ceil_h + 2.4, 0.5, open_len + 0.4, 4.8, bevel=0.02)
            b.box("coffer_wall", 0.0, yc - open_len * 0.5 - 0.15, ceil_h + 2.6, half_w * 2.1, 0.3, 4.4, bevel=0.02)
            b.box("coffer_wall", 0.0, yc + open_len * 0.5 + 0.15, ceil_h + 2.6, half_w * 2.1, 0.3, 4.4, bevel=0.02)
            b.box("coffer_wall", 0.0, yc, ceil_h + 4.9, half_w * 2.4, open_len + 1.0, 0.3, bevel=0.0)

            shaft_energy = 1020.0 if i == 34 else (840.0 if i in (15, 17) else 280.0 + sky * 320.0)
            shaft_spread = 42.0 if i in (15, 17, 34) else 72.0
            add_area_light(
                f"SunShaft_{i}",
                (-0.75, yc - 0.35, ceil_h + 4.35),
                (0.70, yc + 0.55, 0.0),
                shaft_energy,
                half_w * 1.45,
                open_len * 0.82,
                "#FFF1DB" if i in (15, 17, 34) else "#F8EAD8",
                spread_deg=shaft_spread,
            )

        # 5. Honed serpentine stone piers (Constitutional & Statutory)
        const_adv = float(t_adv.get("constitutional", 0.0))
        stat_adv = float(t_adv.get("statutory_judicial", 0.0))
        exec_adv = float(t_adv.get("executive_admin", 0.0))

        if const_adv > 0.5:
            pier_depth = min(1.08, 0.40 + const_adv * 0.028)
            pier_len = min(1.38, 0.50 + const_adv * 0.032)
            pier_h = ceil_h + 0.25
            b.box("pier_const", -half_w + pier_depth * 0.46, yc, pier_h * 0.5, pier_depth, pier_len, pier_h, bevel=0.032)
            b.box("pier_const", half_w - pier_depth * 0.46, yc, pier_h * 0.5, pier_depth, pier_len, pier_h, bevel=0.032)
            b.box("copper", -half_w + pier_depth * 0.46, yc, min(ceil_h - 0.35, 3.6), pier_depth + 0.04, pier_len + 0.04, 0.065, bevel=0.01)
            b.box("copper", half_w - pier_depth * 0.46, yc, min(ceil_h - 0.35, 3.6), pier_depth + 0.04, pier_len + 0.04, 0.065, bevel=0.01)
        elif stat_adv > 0.5:
            pier_depth = min(0.75, 0.30 + stat_adv * 0.035)
            pier_len = min(0.98, 0.40 + stat_adv * 0.04)
            pier_h = min(ceil_h, 3.0 + stat_adv * 0.26)
            b.box("pier_stat", -half_w + pier_depth * 0.46, yc, pier_h * 0.5, pier_depth, pier_len, pier_h, bevel=0.025)
            b.box("pier_stat", half_w - pier_depth * 0.46, yc, pier_h * 0.5, pier_depth, pier_len, pier_h, bevel=0.025)

        # 6. Suspended hammered-copper blades (Reversible Executive Orders)
        if exec_adv > 0.8:
            num_fins = 3 if exec_adv > 4.0 else (2 if exec_adv > 2.0 else 1)
            fin_drop = min(ceil_h - 2.2, 1.35 + exec_adv * 0.26)
            if fin_drop > 0.55:
                for f_idx in range(num_fins):
                    fy = yc + (f_idx - (num_fins - 1) * 0.5) * 0.56
                    fin_w = min(1.45, 0.70 + exec_adv * 0.085)
                    b.box("copper_blade", -half_w + fin_w * 0.5 + 0.14, fy, ceil_h - fin_drop * 0.5 - 0.15, fin_w, 0.048, fin_drop, bevel=0.008)
                    b.box("copper_blade", half_w - fin_w * 0.5 - 0.14, fy, ceil_h - fin_drop * 0.5 - 0.15, fin_w, 0.048, fin_drop, bevel=0.008)

        # 7. Weathered oxblood-Corten harm baffles & lowered lintels
        const_harm = float(t_harm.get("constitutional", 0.0)) + float(t_harm.get("statutory_judicial", 0.0))
        exec_harm = float(t_harm.get("executive_admin", 0.0))
        if harm > 1.2:
            baffle_mat = "baffle_harm" if const_harm >= exec_harm else "baffle_harm_soft"
            intrude = min(1.22, 0.30 + harm * 0.058)
            baffle_len = min(1.48, 0.48 + harm * 0.052)
            b.box(baffle_mat, -half_w + intrude * 0.48, yc, 1.50, intrude, baffle_len, 3.00, bevel=0.025)
            b.box(baffle_mat, half_w - intrude * 0.48, yc, 1.50, intrude, baffle_len, 3.00, bevel=0.025)
            if harm >= 7.5:
                drop_z = max(2.38, min(ceil_h - 0.4, 3.75 - harm * 0.065))
                beam_h = max(0.45, ceil_h - drop_z + 0.25)
                b.box(baffle_mat, 0.0, yc, drop_z + beam_h * 0.5, half_w * 2.0 + 0.2, min(1.28, 0.58 + harm * 0.036), beam_h, bevel=0.028)
            elif exec_harm > 2.0:
                b.box(baffle_mat, 0.0, yc, ceil_h - 1.0, half_w * 1.48, 0.14, 1.30, bevel=0.012)
                b.box("copper", 0.0, yc, ceil_h - 1.66, half_w * 1.48, 0.15, 0.04, bevel=0.006)

    b.flush(scene.collection)

    world = bpy.data.worlds.new("CorridorWorld")
    scene.world = world
    nt = world.node_tree
    nodes = nt.nodes
    links = nt.links
    nodes.clear()
    w_out = nodes.new("ShaderNodeOutputWorld")
    w_bg = nodes.new("ShaderNodeBackground")
    w_bg.inputs["Color"].default_value = srgb_to_linear("#0D0B09")
    w_bg.inputs["Strength"].default_value = 0.08
    links.new(w_bg.outputs["Background"], w_out.inputs["Surface"])

    vol_mat = bpy.data.materials.new("CorridorMist")
    vnt = vol_mat.node_tree
    vnodes = vnt.nodes
    vlinks = vnt.links
    vnodes.clear()
    v_out = vnodes.new("ShaderNodeOutputMaterial")
    v_princ = vnodes.new("ShaderNodeVolumePrincipled")
    v_princ.inputs["Color"].default_value = srgb_to_linear("#EFE2D0")
    v_princ.inputs["Density"].default_value = 0.0044
    v_princ.inputs["Anisotropy"].default_value = 0.55
    vlinks.new(v_princ.outputs["Volume"], v_out.inputs["Volume"])

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, total_len * 0.5, 4.8))
    vol_obj = bpy.context.active_object
    vol_obj.name = "AtmosphereBox"
    vol_obj.scale = (12.5, total_len + 18.0, 12.0)
    vol_obj.data.materials.append(vol_mat)

    return scene, bay_len


def render_sequence(total_frames: int = 90) -> None:
    scene, bay_len = build_full_corridor()
    configure_fast_cycles(scene, 1280, 720, samples=28)
    cam = make_eye_camera(scene, "DollyCam", lens=24.0)

    # Gentle soft fill lamp that glides right behind the camera so foreground stone always has readable texture
    fill_ld = bpy.data.lights.new("CamFill", type="AREA")
    fill_ld.shape = "RECTANGLE"
    fill_ld.size = 2.6
    fill_ld.size_y = 1.4
    fill_ld.energy = 68.0
    fill_ld.color = srgb_to_linear("#FFE6C8")[:3]
    fill_obj = bpy.data.objects.new("CamFill", fill_ld)
    scene.collection.objects.link(fill_obj)

    n = len(PRESIDENTS)
    for f in range(total_frames):
        t = f / float(total_frames - 1)
        pres_pos = t * (n - 1)  # 0.0 (Washington) -> 44.0 (Trump)
        cam_y = pres_pos * bay_len - 2.45
        # Subtle lateral museum steadicam sway + slight upward gaze in soaring vaults (Lincoln, Grant, LBJ)
        cam_x = math.sin(pres_pos * 0.28) * 0.24
        cam_z = 1.58
        look_y = cam_y + 11.5
        look_x = -cam_x * 0.25
        # Tilt gently upward when passing through Reconstruction & LBJ vaulted ceilings
        vault_lift = (
            0.45 * math.exp(-((pres_pos - 15.0) ** 2) / 3.0)
            + 0.40 * math.exp(-((pres_pos - 17.0) ** 2) / 3.0)
            + 0.65 * math.exp(-((pres_pos - 34.0) ** 2) / 4.5)
        )
        look_z = 1.62 + vault_lift

        aim(cam, (cam_x, cam_y, cam_z), (look_x, look_y, look_z))
        fill_obj.location = Vector((cam_x, cam_y - 0.6, cam_z + 0.65))
        fill_obj.rotation_euler = cam.rotation_euler

        scene.render.filepath = str(SEQ_DIR / f"f{f:02d}.webp")
        bpy.ops.render.render(write_still=True)

    print(f"Rendered {total_frames} smooth Cycles corridor WebP frames to {SEQ_DIR}")


if __name__ == "__main__":
    render_sequence(90)
