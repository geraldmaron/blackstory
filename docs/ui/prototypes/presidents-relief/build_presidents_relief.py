import bpy
import json
import math
import os
from mathutils import Vector

BASE_DIR = "/Users/geralddagher/Developer/Projects/blackstory/docs/ui/prototypes/presidents-relief"
DATA_PATH = os.path.join(BASE_DIR, "presidents-data.json")
OUT_DIR = os.path.join(BASE_DIR, "out", "frames")
os.makedirs(OUT_DIR, exist_ok=True)

with open(DATA_PATH, "r") as f:
    DATA = json.load(f)

PRESIDENTS = DATA["presidents"]
VECTORS = DATA["vectors"]
MODERN_FISCAL = DATA["modernFiscal"]


def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_rgba(hex_str):
    h = hex_str.lstrip("#")
    r = srgb_to_linear(int(h[0:2], 16) / 255.0)
    g = srgb_to_linear(int(h[2:4], 16) / 255.0)
    b = srgb_to_linear(int(h[4:6], 16) / 255.0)
    return (r, g, b, 1.0)


def make_matte_mat(name, hex_color, roughness=0.92):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = hex_rgba(hex_color)
    bsdf.inputs["Roughness"].default_value = roughness
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.06
    return mat


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    # Use EEVEE Next for fast, crisp architectural clay/matte rendering
    for engine in ("BLENDER_EEVEE_NEXT", "BLENDER_EEVEE"):
        try:
            scene.render.engine = engine
            break
        except Exception:
            pass
    scene.render.resolution_x = 1440
    scene.render.resolution_y = 810
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "JPEG"
    scene.render.image_settings.quality = 90

    # Clean Archival Parchment world background
    world = bpy.data.worlds.new("ParchmentWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = hex_rgba("#F4EFE6")
    bg.inputs["Strength"].default_value = 0.92

    # Neutral AgX / Standard color management
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    return scene


def add_box(name, cx, cy, cz, sx, sy, sz, mat):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(cx, cy, cz))
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = (sx, sy, sz)
    obj.data.materials.append(mat)
    return obj


def setup_lighting():
    # Key architectural sun light (soft matte raking shadow)
    sun_data = bpy.data.lights.new("KeySun", type="SUN")
    sun_data.energy = 2.6
    sun_data.angle = math.radians(18)
    sun_obj = bpy.data.objects.new("KeySun", sun_data)
    bpy.context.collection.objects.link(sun_obj)
    sun_obj.rotation_euler = (math.radians(48), math.radians(16), math.radians(-38))

    # Cool fill sun to keep mahogany/obsidian shadows legible
    fill_data = bpy.data.lights.new("FillSun", type="SUN")
    fill_data.energy = 0.85
    fill_data.angle = math.radians(40)
    fill_obj = bpy.data.objects.new("FillSun", fill_data)
    bpy.context.collection.objects.link(fill_obj)
    fill_obj.rotation_euler = (math.radians(65), math.radians(-20), math.radians(135))


def point_camera_at(cam_obj, target):
    direction = Vector(target) - cam_obj.location
    rot_quat = direction.to_track_quat("-Z", "Y")
    cam_obj.rotation_euler = rot_quat.to_euler()


def build_main_relief_and_render():
    scene = clear_scene()
    setup_lighting()

    # BlackStory flat-matte archival palette
    mat_paper = make_matte_mat("PaperGround", "#EFE8DC", 0.96)
    mat_datum = make_matte_mat("DatumBeam", "#D8CFC0", 0.92)
    mat_divider = make_matte_mat("EraDivider", "#B06030", 0.88)
    mat_adv_const = make_matte_mat("AdvConstitutional", "#174E35", 0.90)
    mat_adv_stat = make_matte_mat("AdvStatutory", "#266B4A", 0.90)
    mat_adv_exec = make_matte_mat("AdvExecutive", "#5E8F72", 0.88)
    mat_harm_const = make_matte_mat("HarmConstitutional", "#7A1F18", 0.90)
    mat_harm_stat = make_matte_mat("HarmStatutory", "#A1352A", 0.90)
    mat_harm_exec = make_matte_mat("HarmExecutive", "#C66454", 0.88)
    mat_mixed = make_matte_mat("MixedCopper", "#B06030", 0.88)
    mat_enslave_office = make_matte_mat("EnslaveOffice", "#221D1A", 0.94)
    mat_enslave_prior = make_matte_mat("EnslavePrior", "#585049", 0.94)
    mat_copper_trim = make_matte_mat("CopperTrim", "#B06030", 0.82)

    bay_step = 1.12
    track_step = 0.78
    total_x = len(PRESIDENTS) * bay_step
    total_y = len(VECTORS) * track_step
    center_x = (len(PRESIDENTS) - 1) * bay_step * 0.5
    center_y = (len(VECTORS) - 1) * track_step * 0.5

    # Ground parchment plinth & zero datum slab (oversized so no horizon seam shows)
    add_box("Ground", center_x, center_y, -3.4, total_x + 180, total_y + 180, 0.4, mat_paper)
    add_box("DatumSlab", center_x, center_y, -0.06, total_x + 2.2, total_y + 1.4, 0.12, mat_datum)

    # Era divider copper score-lines on the datum slab
    # Indices: Lincoln=15 (1861), Hayes=18 (1877), FDR=31 (1933), LBJ=35 (1965)
    for idx in (15, 18, 31, 35):
        div_x = (idx - 0.5) * bay_step
        add_box(f"EraDiv_{idx}", div_x, center_y, 0.02, 0.08, total_y + 1.6, 0.06, mat_divider)

    # Build all 45 presidencies x 12 policy tracks
    for i, p in enumerate(PRESIDENTS):
        x = i * bay_step

        # Non-cancellable enslavement foundation plinth (sits visibly on the front edge, outside score arithmetic)
        if p["enslavementFlag"] == "enslaved_in_office":
            add_box(f"EnslaveOffice_{i}", x, -1.35, -0.22, bay_step * 0.92, 0.85, 0.44, mat_enslave_office)
        elif p["enslavementFlag"] == "enslaved_before_office":
            add_box(f"EnslavePrior_{i}", x, -1.35, -0.14, bay_step * 0.92, 0.85, 0.28, mat_enslave_prior)

        for j, cell in enumerate(p["cells"]):
            state = cell["state"]
            if not isinstance(state, (int, float)):
                continue
            y = j * track_step
            tier = cell["tier"] or "executive_admin"

            # Legal Durability Tier -> physical block solidity (X-width & Y-depth)
            if tier == "constitutional":
                w_scale, d_scale, h_mult = 0.88, 0.84, 1.38
            elif tier == "statutory_judicial":
                w_scale, d_scale, h_mult = 0.72, 0.72, 1.05
            elif tier == "executive_admin":
                w_scale, d_scale, h_mult = 0.42, 0.58, 0.72
            else:
                w_scale, d_scale, h_mult = 0.26, 0.44, 0.45

            sx = bay_step * w_scale
            sy = track_step * d_scale

            if state == 0:
                # Mixed act: low copper marker sitting on datum
                sz = 0.24
                add_box(f"Cell_{i}_{j}", x, y, sz * 0.5, sx, sy, sz, mat_mixed)
            elif state > 0:
                sz = abs(state) * 0.95 * h_mult
                mat = (
                    mat_adv_const if tier == "constitutional"
                    else mat_adv_stat if tier == "statutory_judicial"
                    else mat_adv_exec
                )
                add_box(f"Cell_{i}_{j}", x, y, sz * 0.5, sx, sy, sz, mat)
                if tier == "executive_admin":
                    # Thin copper cap marks reversible executive action
                    add_box(f"Cap_{i}_{j}", x, y, sz + 0.035, sx, sy, 0.07, mat_copper_trim)
            else:
                sz = abs(state) * 0.95 * h_mult
                mat = (
                    mat_harm_const if tier == "constitutional"
                    else mat_harm_stat if tier == "statutory_judicial"
                    else mat_harm_exec
                )
                add_box(f"Cell_{i}_{j}", x, y, -sz * 0.5 - 0.12, sx, sy, sz, mat)
                # Flush mahogany surface inlay so harms remain legible in Top-Down Plan View
                add_box(f"HarmInlay_{i}_{j}", x, y, 0.015, sx, sy, 0.03, mat)
                if tier == "executive_admin":
                    # Thin copper cap marks reversible executive action
                    add_box(f"Cap_{i}_{j}", x, y, -sz - 0.155, sx, sy, 0.07, mat_copper_trim)

    # Create Orthographic Architectural Camera
    cam_data = bpy.data.cameras.new("ReliefCam")
    cam_data.type = "ORTHO"
    cam_obj = bpy.data.objects.new("ReliefCam", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    # 36 smooth scroll keyframes across 3 camera chapters:
    # Chapter 1 (frames 0..11): Wide Establishing Elevation (1789 -> 2025)
    # Chapter 2 (frames 12..23): The Durability Cut (glide into LBJ 1965 -> Trump/Biden 2024)
    # Chapter 3 (frames 24..35): Top-Down Plan View (all 12 parallel policy tracks)
    def lerp(a, b, t):
        return a + (b - a) * t

    def ease(t):
        return t * t * (3.0 - 2.0 * t)

    # Key camera poses: (location, target, ortho_scale)
    pose_wide_start = (Vector((center_x - 3.0, -34.0, 15.5)), Vector((center_x - 1.5, center_y, 0.2)), 58.0)
    pose_wide_end   = (Vector((center_x + 4.0, -32.0, 14.0)), Vector((center_x + 2.0, center_y, 0.2)), 54.0)
    pose_durability = (Vector((44.5, -18.5, 9.2)),            Vector((42.5, center_y - 0.3, 0.4)), 21.5)
    pose_topdown    = (Vector((center_x, center_y - 0.8, 42.0)), Vector((center_x, center_y - 0.3, 0.0)), 56.0)

    total_frames = 36
    for f in range(total_frames):
        if f < 12:
            t = ease(f / 11.0)
            loc = pose_wide_start[0].lerp(pose_wide_end[0], t)
            tgt = pose_wide_start[1].lerp(pose_wide_end[1], t)
            scale = lerp(pose_wide_start[2], pose_wide_end[2], t)
        elif f < 24:
            t = ease((f - 12) / 11.0)
            loc = pose_wide_end[0].lerp(pose_durability[0], t)
            tgt = pose_wide_end[1].lerp(pose_durability[1], t)
            scale = lerp(pose_wide_end[2], pose_durability[2], t)
        else:
            t = ease((f - 24) / 11.0)
            loc = pose_durability[0].lerp(pose_topdown[0], t)
            tgt = pose_durability[1].lerp(pose_topdown[1], t)
            scale = lerp(pose_durability[2], pose_topdown[2], t)

        cam_obj.location = loc
        cam_data.ortho_scale = scale
        point_camera_at(cam_obj, tgt)
        scene.render.filepath = os.path.join(OUT_DIR, f"relief_{f+1:02d}.jpg")
        bpy.ops.render.render(write_still=True)

    print("Rendered 36 relief frames successfully.")


def build_fiscal_detach_plate():
    scene = clear_scene()
    setup_lighting()

    mat_paper = make_matte_mat("PaperGround", "#EFE8DC", 0.96)
    mat_plinth = make_matte_mat("Plinth", "#DDD4C5", 0.92)
    mat_ledge = make_matte_mat("DetachedLedge", "#D2C6B5", 0.92)
    mat_ncses = make_matte_mat("NcsesBaseline", "#1E5C3E", 0.90)
    mat_ed = make_matte_mat("EdBaseline", "#3A6B58", 0.90)
    mat_heerf = make_matte_mat("HeerfEmergency", "#B06030", 0.86)
    mat_debt = make_matte_mat("DebtDischarge", "#7C4D34", 0.88)

    # Order chronologically: Bush (FY08), Obama (FY09-16), Trump 45th (FY17-20), Biden (FY21-24)
    ordered = list(reversed(MODERN_FISCAL))
    step_x = 4.2
    cx_all = (len(ordered) - 1) * step_x * 0.5

    # Ground + two physically separated plinths (Front = Recurring Baseline; Rear = Air-gapped One-Time Relief)
    add_box("Ground", cx_all, 1.5, -1.2, 160, 160, 0.4, mat_paper)
    add_box("BaselinePlinth", cx_all, 0.0, -0.2, 18.5, 3.4, 0.4, mat_plinth)
    add_box("EmergencyLedge", cx_all, 4.6, -0.2, 18.5, 3.0, 0.4, mat_ledge)

    # Scale: $1B = 2.6 Blender units (so $695M = 1.81u, $3.08B = 8.0u)
    usd_scale = 2.6 / 1_000_000_000.0

    for i, row in enumerate(ordered):
        x = i * step_x
        # Recurring Multi-Agency S&E (avg/yr, real FY24 USD)
        h_ncses = max(0.15, row["annualizedNcsesRealUsd"] * usd_scale)
        add_box(f"Ncses_{i}", x - 0.65, 0.0, h_ncses * 0.5, 1.15, 1.4, h_ncses, mat_ncses)

        # Recurring ED Title III Baseline (avg/yr, real FY24 USD)
        ed_val = row.get("annualizedEdBaselineRealUsd")
        if ed_val:
            h_ed = max(0.15, ed_val * usd_scale)
            add_box(f"Ed_{i}", x + 0.65, 0.0, h_ed * 0.5, 1.15, 1.4, h_ed, mat_ed)

        # Physically detached rear ledge: One-time Emergency Relief (HEERF 84.425J)
        em = row.get("isolatedEmergencyRealUsd", 0)
        if em > 0:
            h_em = em * usd_scale
            add_box(f"Heerf_{i}", x - 0.65, 4.6, h_em * 0.5, 1.15, 1.3, h_em, mat_heerf)

        # Physically detached rear ledge: One-time Capital Financing Debt Discharge
        debt = row.get("isolatedDebtDischargeRealUsd", 0)
        if debt > 0:
            h_debt = debt * usd_scale
            add_box(f"Debt_{i}", x + 0.65, 4.6, h_debt * 0.5, 1.15, 1.3, h_debt, mat_debt)

    cam_data = bpy.data.cameras.new("FiscalCam")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = 26.5
    cam_obj = bpy.data.objects.new("FiscalCam", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    scene.camera = cam_obj
    cam_obj.location = Vector((cx_all - 8.5, -19.5, 13.5))
    point_camera_at(cam_obj, Vector((cx_all + 0.4, 2.2, 3.8)))

    scene.render.filepath = os.path.join(OUT_DIR, "fiscal_detach.jpg")
    bpy.ops.render.render(write_still=True)
    print("Rendered fiscal_detach.jpg successfully.")


if __name__ == "__main__":
    build_main_relief_and_render()
    build_fiscal_detach_plate()
