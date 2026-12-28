"""Blender 5.3.1 Cycles renderer: 90-frame gliding camera over the Presidential Archival Exhibition Table.

Combines:
  - Tactile physical storytelling (bound hardcover sealed statutes vs. loose angled copper-clipped
    executive slips, carved 55-year Jim Crow void, riveted dark cast-iron enslavement channel
    ending against an 1865 copper break).
  - Real UV-mapped historical portraits of all 45 U.S. presidents standing on tilted archival
    easels right along the copper timeline rail!
  - Exact 3D-to-2D projected screen coordinates per frame (`table-coords.json`) for subtle,
    non-overlapping editorial callouts directly beside the physical artifacts.

Output:
  docs/ui/prototypes/presidents-relief/out/table-proto/seq/f00.webp .. f89.webp
  docs/ui/prototypes/presidents-relief/out/table-proto/table-coords.json
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import bmesh
import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Euler, Matrix, Vector

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))

from build_exhibition_table_proto import (
    TableBuilder,
    add_table_year,
    make_mat,
    srgb_to_linear,
    make_cam,
    aim,
)

DATA = json.loads((ROOT / "presidents-data.json").read_text())
PRESIDENTS = DATA["presidents"]
PRES_META = json.loads((ROOT / "out" / "corridor-proto" / "corridor-presidents.json").read_text())["presidents"]
PORTRAIT_DIR = ROOT / ".portraits" / "norm"

OUT_DIR = ROOT / "out" / "table-proto"
SEQ_DIR = OUT_DIR / "seq"
SEQ_DIR.mkdir(parents=True, exist_ok=True)


def configure_fast_table_cycles(scene: bpy.types.Scene, res_x: int = 1280, res_y: int = 720, samples: int = 24) -> None:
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
    scene.cycles.max_bounces = 5
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 2

    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "WEBP"
    scene.render.image_settings.quality = 86

    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = 0.0


def make_portrait_mat(slug: str, img_path: Path, fallback_mat: bpy.types.Material) -> bpy.types.Material:
    if not img_path.exists():
        return fallback_mat
    mat = bpy.data.materials.new(f"Portrait_{slug}")
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links
    nodes.clear()
    out = nodes.new("ShaderNodeOutputMaterial")
    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.82
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.06

    tex = nodes.new("ShaderNodeTexImage")
    img = bpy.data.images.load(str(img_path), check_existing=True)
    img.colorspace_settings.name = "sRGB"
    tex.image = img
    tex.extension = "CLIP"

    links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def add_portrait_card(
    collection: bpy.types.Collection,
    slug: str,
    loc: tuple[float, float, float],
    w_y: float,
    h_z: float,
    rot_deg: tuple[float, float, float],
    mat: bpy.types.Material,
) -> None:
    """Create a UV-mapped vertical portrait card facing -X (angled gently toward the incoming camera)."""
    mesh = bpy.data.meshes.new(f"PortMesh_{slug}")
    bm = bmesh.new()
    # Quad lying in the YZ plane at x=0, facing -X (normal = (-1, 0, 0))
    hw = w_y * 0.5
    hh = h_z * 0.5
    # Facing -X: viewer looking toward +X sees -Y on the right and +Y on the left!
    # Wait: camera sits at (-X, -Y) looking toward (+X, +Y), so screen-left is +Y and screen-right is -Y!
    # Thus U=0 (left edge of portrait) is at +hw in Y, U=1 (right edge of portrait) is at -hw in Y!
    v_bl = bm.verts.new((0.0, hw, -hh))
    v_br = bm.verts.new((0.0, -hw, -hh))
    v_tr = bm.verts.new((0.0, -hw, hh))
    v_tl = bm.verts.new((0.0, hw, hh))
    face = bm.faces.new((v_bl, v_br, v_tr, v_tl))
    uv_layer = bm.loops.layers.uv.new("UVMap")
    uvs = [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)]
    for loop, uv in zip(face.loops, uvs):
        loop[uv_layer].uv = uv
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(f"Portrait_{slug}", mesh)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler([math.radians(a) for a in rot_deg], "XYZ")
    obj.data.materials.append(mat)
    collection.objects.link(obj)


def build_full_table_with_portraits():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene

    mats = {
        "studio_ground": make_mat("StudioGround", "#F3EDE2", roughness=0.95, specular=0.04, grain_scale=6.0, bump_strength=0.005),
        "table_top": make_mat("TableTop", "#EAE1D3", roughness=0.90, specular=0.06, grain_scale=12.0, bump_strength=0.015),
        "table_recess": make_mat("TableRecess", "#CFC3B0", roughness=0.93, specular=0.04, grain_scale=14.0, bump_strength=0.018),
        "recess_rib": make_mat("RecessRib", "#BCB09C", roughness=0.92, specular=0.04, grain_scale=16.0, bump_strength=0.012),
        "iron_channel": make_mat("IronChannel", "#2B2723", roughness=0.86, specular=0.14, grain_scale=18.0, bump_strength=0.022),
        "iron_plate": make_mat("IronPlate", "#1B1816", roughness=0.72, metallic=0.18, specular=0.22, grain_scale=22.0, bump_strength=0.024),
        "iron_prior": make_mat("IronPrior", "#4F4840", roughness=0.82, specular=0.14, grain_scale=20.0, bump_strength=0.02),
        "copper": make_mat("Copper", "#9C4B23", roughness=0.36, metallic=0.74, specular=0.44, grain_scale=36.0, bump_strength=0.008),
        "brass_seal": make_mat("BrassSeal", "#B86634", roughness=0.32, metallic=0.80, specular=0.48, grain_scale=36.0, bump_strength=0.006),
        "parchment": make_mat("Parchment", "#FAF6EE", roughness=0.92, specular=0.05, grain_scale=24.0, bump_strength=0.012),
        "page_block": make_mat("PageBlock", "#F2E9D9", roughness=0.93, specular=0.04, grain_scale=40.0, bump_strength=0.016),
        "ink": make_mat("Ink", "#272420", roughness=0.88, specular=0.08, grain_scale=22.0, bump_strength=0.014),
        "ink_faint": make_mat("InkFaint", "#B8AD9B", roughness=0.92, specular=0.04, grain_scale=22.0, bump_strength=0.01),
        "bind_const": make_mat("BindConst", "#22524A", roughness=0.82, specular=0.12, grain_scale=24.0, bump_strength=0.020),
        "bind_stat": make_mat("BindStat", "#3C6E66", roughness=0.84, specular=0.10, grain_scale=24.0, bump_strength=0.018),
        "bind_harm_const": make_mat("BindHarmConst", "#74211A", roughness=0.84, specular=0.12, grain_scale=24.0, bump_strength=0.022),
        "bind_harm_stat": make_mat("BindHarmStat", "#94352A", roughness=0.86, specular=0.10, grain_scale=24.0, bump_strength=0.020),
        "slip_harm": make_mat("SlipHarm", "#EEDBD4", roughness=0.90, specular=0.05, grain_scale=28.0, bump_strength=0.010),
        "slip_adv": make_mat("SlipAdv", "#E4ECE9", roughness=0.90, specular=0.05, grain_scale=28.0, bump_strength=0.010),
        "mixed_strip": make_mat("MixedStrip", "#A85E2F", roughness=0.82, specular=0.12, grain_scale=26.0, bump_strength=0.014),
    }

    b = TableBuilder(mats)

    n = len(PRESIDENTS)
    step_x = 2.55
    total_x = n * step_x
    cx = (n - 1) * step_x * 0.5

    # Huge seamless archival studio surface (eliminates any horizon line at any angle!)
    b.box("studio_ground", (cx, 0.0, -0.50), (total_x + 420.0, 420.0, 0.60), bevel=0.0)

    # Exhibition table base & shelves
    b.box("table_recess", (cx, 0.05, -0.14), (total_x + 3.8, 7.8, 0.14), bevel=0.015)
    b.box("table_top", (cx, -1.15, 0.0), (total_x + 3.6, 3.25, 0.20), bevel=0.018)
    b.box("table_top", (cx, -3.58, 0.0), (total_x + 3.6, 0.34, 0.20), bevel=0.015)

    # North shelf split around the CARVED 55-YEAR JIM CROW VOID (indices 19..29)
    jc_x0 = (19 - 0.48) * step_x
    jc_x1 = (30 - 0.48) * step_x
    left_end = -0.5 * step_x - 1.8
    right_end = (n - 0.5) * step_x + 1.8

    l_w = jc_x0 - left_end
    b.box("table_top", (left_end + l_w * 0.5, 2.08, 0.0), (l_w, 3.25, 0.20), bevel=0.018)
    r_w = right_end - jc_x1
    b.box("table_top", (jc_x1 + r_w * 0.5, 2.08, 0.0), (r_w, 3.25, 0.20), bevel=0.018)
    b.box("table_top", ((jc_x0 + jc_x1) * 0.5, 3.55, 0.0), (jc_x1 - jc_x0 + 0.08, 0.32, 0.20), bevel=0.015)
    for idx_jc in range(19, 30):
        b.box("recess_rib", (idx_jc * step_x, 1.95, -0.055), (0.045, 2.75, 0.03), bevel=0.004)

    # Enslavement Iron Ledger Channel along front edge (1789 through Reconstruction, terminating at 1877)
    enslave_end_x = 18.45 * step_x
    enslave_start_x = -0.55 * step_x
    ew = enslave_end_x - enslave_start_x
    b.box("iron_channel", (enslave_start_x + ew * 0.5, -3.08, -0.045), (ew, 0.68, 0.09), bevel=0.01)
    post_w = right_end - enslave_end_x
    b.box("table_top", (enslave_end_x + post_w * 0.5, -3.08, 0.0), (post_w, 0.72, 0.20), bevel=0.015)

    # Continuous copper timeline rail + major era dividers + 1865 Abolition copper break bar
    b.box("copper", (cx, 0.0, 0.112), (total_x + 2.8, 0.11, 0.035), bevel=0.008)
    for idx_div, width_bar in ((15, 0.08), (19, 0.08), (30, 0.08), (34, 0.055)):
        dx = (idx_div - 0.5) * step_x
        b.box("copper", (dx, 0.0, 0.118), (width_bar, 7.35, 0.042), bevel=0.008)
    b.box("copper", (15.5 * step_x, -3.08, 0.06), (0.12, 0.88, 0.16), bevel=0.01)

    def add_bound_volume(x, y, z_base, cover_mat, thickness, is_constitutional, is_harm, yaw_deg=0.0):
        w, d = 0.64, 0.94
        b.box(cover_mat, (x, y, z_base + 0.018), (w, d, 0.036), (0, 0, yaw_deg), bevel=0.006)
        b.box("page_block", (x + 0.01, y, z_base + 0.036 + thickness * 0.5), (w - 0.05, d - 0.06, thickness), (0, 0, yaw_deg), bevel=0.004)
        top_z = z_base + 0.036 + thickness + 0.018
        b.box(cover_mat, (x, y, top_z), (w, d, 0.036), (0, 0, yaw_deg), bevel=0.006)
        b.box(cover_mat, (x - w * 0.48, y, z_base + 0.036 + thickness * 0.5), (0.045, d, thickness + 0.072), (0, 0, yaw_deg), bevel=0.006)
        if is_harm:
            b.box("ink", (x, y, top_z + 0.022), (w * 0.72, 0.15, 0.012), (0, 0, yaw_deg), bevel=0.002)
        if is_constitutional:
            b.disc("brass_seal", (x + 0.08, y - 0.22, top_z + 0.026), 0.115, 0.022)
            lock_y = y - d * 0.52 if y > 0 else y + d * 0.52
            b.box("copper", (x, lock_y, z_base + 0.035), (0.14, 0.14, 0.07), (0, 0, 0), bevel=0.008)

    def add_executive_slip(x, y, z_base, is_harm, yaw_deg):
        slip_mat = "slip_harm" if is_harm else "slip_adv"
        band_mat = "bind_harm_stat" if is_harm else "bind_stat"
        w, d = 0.54, 0.76
        b.box(slip_mat, (x, y, z_base + 0.014), (w, d, 0.024), (0, 0, yaw_deg), bevel=0.003)
        rad = math.radians(yaw_deg)
        ca, sa = math.cos(rad), math.sin(rad)

        def off(lx, ly):
            return (x + lx * ca - ly * sa, y + lx * sa + ly * ca)

        hx, hy = off(0.0, 0.22)
        b.box(band_mat, (hx, hy, z_base + 0.029), (w * 0.74, 0.08, 0.008), (0, 0, yaw_deg), bevel=0.001)
        for ly_line, lw in ((0.06, 0.68), (-0.06, 0.58), (-0.18, 0.46)):
            lx, ly = off(0.0, ly_line)
            b.box("ink_faint", (lx, ly, z_base + 0.028), (w * lw, 0.036, 0.005), (0, 0, yaw_deg), bevel=0.0)
        cx_c, cy_c = off(-0.18, 0.30)
        b.box("copper", (cx_c, cy_c, z_base + 0.034), (0.06, 0.13, 0.018), (0, 0, yaw_deg + 14.0), bevel=0.003)

    # Track exact 3D anchor points for every president so HTML callouts pin cleanly onto the physical table!
    anchors_3d = []

    for i, p in enumerate(PRESIDENTS):
        pm = PRES_META[i]
        x = i * step_x
        is_jc = 19 <= i <= 29
        north_z = -0.07 if is_jc else 0.10
        south_z = 0.10

        b.disc("copper", (x, 0.0, 0.132), 0.095, 0.028)
        yr_txt = "2017/25" if p["slug"] == "donald-trump" else str(pm["startYear"])
        add_table_year(scene, yr_txt, x - 0.58, -0.36, 0.106, mats["ink"], size=0.22)

        # Tilted archival easel facing cleanly toward incoming camera (slight -22 deg Z yaw + -16 deg Y tilt!)
        stand_x = x - 0.14
        stand_y = 0.0
        easel_rot = (0.0, -16.0, -20.0)
        b.box("ink", (stand_x, stand_y, 0.135), (0.15, 0.72, 0.055), (0.0, 0.0, -20.0), bevel=0.008)
        b.box("ink", (stand_x, stand_y, 0.52), (0.048, 0.68, 0.82), easel_rot, bevel=0.008)
        # Parchment mat slightly in front of dark frame
        rot_m = Euler([math.radians(a) for a in easel_rot], "XYZ").to_matrix()
        fwd_vec = rot_m @ Vector((-0.026, 0.0, 0.0))
        img_vec = rot_m @ Vector((-0.036, 0.0, 0.0))
        base_c = Vector((stand_x, stand_y, 0.525))
        b.box("parchment", tuple(base_c + fwd_vec), (0.014, 0.61, 0.74), easel_rot, bevel=0.003)
        # Real UV-mapped historical presidential portrait!
        pmat = make_portrait_mat(p["slug"], PORTRAIT_DIR / f"{p['slug']}.jpg", mats["parchment"])
        add_portrait_card(scene.collection, p["slug"], tuple(base_c + img_vec), 0.54, 0.67, easel_rot, pmat)

        if p["structuralAdv"] >= 15.0:
            top_bar_off = rot_m @ Vector((0.0, 0.0, 0.42))
            b.box("copper", tuple(base_c + top_bar_off), (0.054, 0.68, 0.032), easel_rot, bevel=0.004)

        # Enslavement iron ledger plate
        eflag = p["enslavementFlag"]
        if eflag == "enslaved_in_office":
            b.box("iron_plate", (x, -3.08, 0.035), (step_x * 0.84, 0.58, 0.14), bevel=0.012)
            b.disc("copper", (x - 0.76, -3.08, 0.11), 0.035, 0.016)
            b.disc("copper", (x + 0.76, -3.08, 0.11), 0.035, 0.016)
        elif eflag == "enslaved_before_office":
            b.box("iron_prior", (x, -3.08, 0.005), (step_x * 0.82, 0.54, 0.08), bevel=0.01)

        # Acts by side & durability
        adv_bound, adv_exec, harm_bound, harm_exec, mixed_acts = [], [], [], [], []
        for cell in p["cells"]:
            st = cell["state"]
            if not isinstance(st, (int, float)):
                continue
            tier = cell["tier"] or "executive_admin"
            if st == 0:
                mixed_acts.append((st, tier))
            elif st > 0:
                (adv_bound if tier in ("constitutional", "statutory_judicial") else adv_exec).append((st, tier))
            else:
                (harm_bound if tier in ("constitutional", "statutory_judicial") else harm_exec).append((abs(st), tier))

        adv_top_z = north_z + 0.15
        if adv_bound:
            adv_bound.sort(key=lambda t: 0 if t[1] == "constitutional" else 1)
            for k, (mag, tier) in enumerate(adv_bound):
                pile = k // 3
                layer = k % 3
                vx = x + (0.38 if pile == 0 else -0.38) if len(adv_bound) > 3 else x + 0.30
                vy = 1.15 + (0.04 * pile)
                thick = 0.115 if tier == "constitutional" else 0.078
                vz = north_z + layer * 0.168
                adv_top_z = max(adv_top_z, vz + thick + 0.08)
                add_bound_volume(vx, vy, vz, "bind_const" if tier == "constitutional" else "bind_stat", thick, tier == "constitutional", False, layer * 2.5 - 2.0)

        if adv_exec:
            for k, (mag, tier) in enumerate(adv_exec[:5]):
                sx = x + (k - (min(len(adv_exec), 5) - 1) * 0.5) * 0.35 + 0.20
                sy = 2.52 + (k % 2) * 0.36
                sz = north_z + k * 0.032
                add_executive_slip(sx, sy, sz, is_harm=False, yaw_deg=-16.0 + k * 9.5)

        harm_top_z = south_z + 0.15
        if harm_bound:
            harm_bound.sort(key=lambda t: 0 if t[1] == "constitutional" else 1)
            for k, (mag, tier) in enumerate(harm_bound):
                pile = k // 3
                layer = k % 3
                vx = x + (0.38 if pile == 0 else -0.38) if len(harm_bound) > 3 else x + 0.30
                vy = -1.20
                thick = 0.118 if tier == "constitutional" else 0.082
                vz = south_z + layer * 0.172
                harm_top_z = max(harm_top_z, vz + thick + 0.08)
                add_bound_volume(vx, vy, vz, "bind_harm_const" if tier == "constitutional" else "bind_harm_stat", thick, tier == "constitutional", True, -(layer * 2.5 - 1.5))

        if harm_exec:
            for k, (mag, tier) in enumerate(harm_exec[:4]):
                sx = x + (k - (min(len(harm_exec), 4) - 1) * 0.5) * 0.35 + 0.20
                sy = -2.18 - (k % 2) * 0.18
                sz = south_z + k * 0.030
                add_executive_slip(sx, sy, sz, is_harm=True, yaw_deg=14.0 - k * 8.5)

        if mixed_acts:
            mx = x + 0.88
            b.box("parchment", (mx, 0.52, north_z + 0.02), (0.38, 0.50, 0.035), (0, 0, 5.0), bevel=0.004)
            b.box("mixed_strip", (mx, 0.52, north_z + 0.042), (0.30, 0.09, 0.01), (0, 0, 5.0), bevel=0.002)

        anchors_3d.append({
            "easel": Vector((stand_x, stand_y, 0.96)),
            "adv": Vector((x + 0.30, 1.35 if adv_bound else 2.50, adv_top_z)),
            "harm": Vector((x + 0.30, -1.25 if harm_bound else -2.18, harm_top_z)),
            "enslave": Vector((x, -3.08, 0.15)),
        })

    b.flush(scene.collection)

    world = bpy.data.worlds.new("ArchivalWorld")
    scene.world = world
    bg = world.node_tree.nodes.get("Background")
    bg.inputs[0].default_value = srgb_to_linear("#F5EFE6")
    bg.inputs[1].default_value = 0.68

    key_d = bpy.data.lights.new("MuseumSun", type="SUN")
    key_d.energy = 2.0
    key_d.angle = math.radians(18.0)
    key_d.color = srgb_to_linear("#FFF6E8")[:3]
    key_o = bpy.data.objects.new("MuseumSun", key_d)
    key_o.rotation_euler = (math.radians(46), math.radians(14), math.radians(-38))
    scene.collection.objects.link(key_o)

    fill_d = bpy.data.lights.new("NorthFill", type="SUN")
    fill_d.energy = 0.62
    fill_d.angle = math.radians(52.0)
    fill_d.color = srgb_to_linear("#E4EDF8")[:3]
    fill_o = bpy.data.objects.new("NorthFill", fill_d)
    fill_o.rotation_euler = (math.radians(58), math.radians(-22), math.radians(135))
    scene.collection.objects.link(fill_o)

    return scene, step_x, anchors_3d


def proj_2d(scene: bpy.types.Scene, cam: bpy.types.Object, v: Vector) -> list[float]:
    co = world_to_camera_view(scene, cam, v)
    return [round(co.x, 4), round(1.0 - co.y, 4)]


def render_table_sequence(total_frames: int = 90) -> None:
    scene, step_x, anchors_3d = build_full_table_with_portraits()
    configure_fast_table_cycles(scene, 1280, 720, samples=24)
    cam = make_cam(scene, lens=44.0)

    n = len(PRESIDENTS)
    jc_mid = Vector((23.5 * step_x, 2.05, 0.02))
    break_1865 = Vector((15.5 * step_x, -3.08, 0.18))

    frames_coords = []
    for f in range(total_frames):
        t = f / float(total_frames - 1)
        pres_pos = t * (n - 1)  # 0.0 (Washington) -> 44.0 (Trump)
        focus_x = pres_pos * step_x

        # Smooth museum tracking camera gliding diagonally along the exhibition table!
        cam_loc = (focus_x - 5.25, -5.85, 4.35)
        cam_tgt = (focus_x + 3.45, 0.25, 0.28)
        aim(cam, cam_loc, cam_tgt)
        bpy.context.view_layer.update()

        # Project exact coordinates for active + nearby bays so crisp editorial callouts track the physical artifacts!
        p_pts = {}
        center_i = int(round(pres_pos))
        for k in range(max(0, center_i - 1), min(n, center_i + 4)):
            a = anchors_3d[k]
            p_pts[str(k)] = {
                "easel": proj_2d(scene, cam, a["easel"]),
                "adv": proj_2d(scene, cam, a["adv"]),
                "harm": proj_2d(scene, cam, a["harm"]),
                "enslave": proj_2d(scene, cam, a["enslave"]),
            }

        frames_coords.append({
            "pts": p_pts,
            "jcVoid": proj_2d(scene, cam, jc_mid),
            "break1865": proj_2d(scene, cam, break_1865),
        })

        scene.render.filepath = str(SEQ_DIR / f"f{f:02d}.webp")
        bpy.ops.render.render(write_still=True)

    (OUT_DIR / "table-coords.json").write_text(json.dumps({"frames": frames_coords}))
    print(f"Rendered {total_frames} portrait-mapped Archival Exhibition Table frames + coords to {OUT_DIR}")


if __name__ == "__main__":
    render_table_sequence(90)
