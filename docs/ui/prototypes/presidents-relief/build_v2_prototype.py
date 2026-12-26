"""Blender 5.3.1 Cycles prototype (v2.1) for the unified BlackStory Presidents Monument.

Refinements over v2.0:
- Full-monument framing on Hero Dark & Hero Light (all 45 presidencies Washington -> Trump with studio breathing room).
- Dedicated clean Front-Elevation Skyline render (hides upper 12-track deck blocks on the 2400x400 sticky strip
  so the silhouette is an exact, uncluttered reading of un-cancelled Structural Advances, Harms, Durability Tiers,
  and Enslavement Bedrock).
- Chiseled recessed architectural slots behind every Front Harm pier + warmer BlackStory mineral palette
  harmonized with `black-in-politics` and `nolan-wells` (warm parchment paper, deep archival bank-teal,
  oxblood-terracotta, brushed oxidized copper, obsidian basalt).
"""

from __future__ import annotations

import json
import math
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parent
DATA = json.loads((ROOT / "presidents-data.json").read_text())
PRESIDENTS = DATA["presidents"]
VECTORS = DATA["vectors"]

OUT_DIR = ROOT / "out" / "v2-proto"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def srgb_to_linear(hex_str: str) -> tuple[float, float, float, float]:
    h = hex_str.lstrip("#")
    vals = []
    for i in (0, 2, 4):
        c = int(h[i : i + 2], 16) / 255.0
        vals.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (vals[0], vals[1], vals[2], 1.0)


def configure_cycles(scene: bpy.types.Scene, res_x: int, res_y: int, samples: int = 64, theme: str = "dark") -> None:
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
    scene.cycles.transparent_max_bounces = 2

    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"

    scene.view_settings.view_transform = "AgX"
    try:
        scene.view_settings.look = "AgX - Medium High Contrast" if theme == "dark" else "AgX - Base Contrast"
    except Exception:
        scene.view_settings.look = "None"
    scene.view_settings.exposure = 0.05 if theme == "dark" else 0.18


def make_mineral_mat(
    name: str,
    hex_color: str,
    roughness: float = 0.88,
    metallic: float = 0.0,
    specular: float = 0.14,
    grain_scale: float = 18.0,
    bump_strength: float = 0.016,
    coat: float = 0.0,
) -> bpy.types.Material:
    mat = bpy.data.materials.new(name)
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links
    nodes.clear()

    out = nodes.new("ShaderNodeOutputMaterial")
    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = srgb_to_linear(hex_color)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = specular
    if "Coat Weight" in bsdf.inputs and coat > 0:
        bsdf.inputs["Coat Weight"].default_value = coat
        bsdf.inputs["Coat Roughness"].default_value = 0.35

    tex_coord = nodes.new("ShaderNodeTexCoord")
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = grain_scale
    noise.inputs["Detail"].default_value = 6.0
    noise.inputs["Roughness"].default_value = 0.65

    map_rough = nodes.new("ShaderNodeMapRange")
    map_rough.inputs["From Min"].default_value = 0.3
    map_rough.inputs["From Max"].default_value = 0.7
    map_rough.inputs["To Min"].default_value = max(0.15, roughness - 0.04)
    map_rough.inputs["To Max"].default_value = min(0.99, roughness + 0.04)

    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = bump_strength
    bump.inputs["Distance"].default_value = 0.008

    links.new(tex_coord.outputs["Object"], noise.inputs["Vector"])
    links.new(noise.outputs["Fac"], map_rough.inputs["Value"])
    links.new(map_rough.outputs["Result"], bsdf.inputs["Roughness"])
    links.new(noise.outputs["Fac"], bump.inputs["Height"])
    links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def build_palette(theme: str) -> dict[str, bpy.types.Material]:
    if theme == "dark":
        return {
            "table": make_mineral_mat("Table", "#0E0D0B", roughness=0.95, specular=0.06, grain_scale=6.0, bump_strength=0.008),
            "plinth": make_mineral_mat("Plinth", "#1F1C18", roughness=0.88, specular=0.14, grain_scale=14.0, bump_strength=0.022),
            "plinth_recess": make_mineral_mat("PlinthRecess", "#141210", roughness=0.92, specular=0.08, grain_scale=16.0, bump_strength=0.02),
            "plinth_jimcrow": make_mineral_mat("PlinthJimCrow", "#181613", roughness=0.90, specular=0.10, grain_scale=14.0, bump_strength=0.02),
            "groove": make_mineral_mat("Groove", "#0C0B09", roughness=0.96, specular=0.04, grain_scale=20.0, bump_strength=0.01),
            "copper": make_mineral_mat("Copper", "#C97542", roughness=0.36, metallic=0.76, specular=0.45, grain_scale=40.0, bump_strength=0.008),
            "copper_soft": make_mineral_mat("CopperSoft", "#A3582C", roughness=0.50, metallic=0.48, specular=0.30, grain_scale=30.0, bump_strength=0.01),
            # Deep archival mineral teal-slate (more dignified, less minty)
            "adv_const": make_mineral_mat("AdvConst", "#1C594E", roughness=0.82, specular=0.16, grain_scale=22.0, bump_strength=0.018),
            "adv_stat": make_mineral_mat("AdvStat", "#327568", roughness=0.84, specular=0.14, grain_scale=22.0, bump_strength=0.016),
            "adv_exec": make_mineral_mat("AdvExec", "#5D9286", roughness=0.84, specular=0.13, grain_scale=24.0, bump_strength=0.014),
            "adv_sym": make_mineral_mat("AdvSym", "#7AA69C", roughness=0.86, specular=0.11, grain_scale=24.0, bump_strength=0.012),
            # Deep oxblood-terracotta (earthy mineral clay, not bright coral)
            "harm_const": make_mineral_mat("HarmConst", "#8A241D", roughness=0.84, specular=0.15, grain_scale=22.0, bump_strength=0.02),
            "harm_stat": make_mineral_mat("HarmStat", "#AA3D30", roughness=0.86, specular=0.13, grain_scale=22.0, bump_strength=0.018),
            "harm_exec": make_mineral_mat("HarmExec", "#C46353", roughness=0.86, specular=0.12, grain_scale=24.0, bump_strength=0.015),
            "mixed": make_mineral_mat("Mixed", "#BA6E38", roughness=0.76, metallic=0.18, specular=0.22, grain_scale=24.0, bump_strength=0.015),
            "enslave_office": make_mineral_mat("EnslaveOffice", "#110F0D", roughness=0.70, specular=0.26, grain_scale=28.0, bump_strength=0.024, coat=0.10),
            "enslave_prior": make_mineral_mat("EnslavePrior", "#332D27", roughness=0.82, specular=0.18, grain_scale=24.0, bump_strength=0.02),
            "enslave_rim": make_mineral_mat("EnslaveRim", "#635547", roughness=0.62, metallic=0.26, specular=0.24, grain_scale=30.0, bump_strength=0.012),
        }
    return {
        # Warm archival parchment paper & carved travertine limestone (matches black-in-politics!)
        "table": make_mineral_mat("Table", "#F6EFE3", roughness=0.95, specular=0.05, grain_scale=6.0, bump_strength=0.006),
        "plinth": make_mineral_mat("Plinth", "#EAE0D0", roughness=0.90, specular=0.09, grain_scale=14.0, bump_strength=0.018),
        "plinth_recess": make_mineral_mat("PlinthRecess", "#D4C8B4", roughness=0.92, specular=0.07, grain_scale=16.0, bump_strength=0.018),
        "plinth_jimcrow": make_mineral_mat("PlinthJimCrow", "#DFD4C2", roughness=0.91, specular=0.08, grain_scale=14.0, bump_strength=0.018),
        "groove": make_mineral_mat("Groove", "#BFB29E", roughness=0.94, specular=0.04, grain_scale=20.0, bump_strength=0.01),
        "copper": make_mineral_mat("Copper", "#9C4B23", roughness=0.38, metallic=0.70, specular=0.40, grain_scale=40.0, bump_strength=0.008),
        "copper_soft": make_mineral_mat("CopperSoft", "#8A4421", roughness=0.50, metallic=0.42, specular=0.28, grain_scale=30.0, bump_strength=0.01),
        "adv_const": make_mineral_mat("AdvConst", "#1C4F45", roughness=0.86, specular=0.13, grain_scale=22.0, bump_strength=0.018),
        "adv_stat": make_mineral_mat("AdvStat", "#376B60", roughness=0.86, specular=0.12, grain_scale=22.0, bump_strength=0.016),
        "adv_exec": make_mineral_mat("AdvExec", "#689288", roughness=0.86, specular=0.11, grain_scale=24.0, bump_strength=0.014),
        "adv_sym": make_mineral_mat("AdvSym", "#8BAEA5", roughness=0.88, specular=0.10, grain_scale=24.0, bump_strength=0.012),
        "harm_const": make_mineral_mat("HarmConst", "#731E18", roughness=0.86, specular=0.13, grain_scale=22.0, bump_strength=0.02),
        "harm_stat": make_mineral_mat("HarmStat", "#97352A", roughness=0.86, specular=0.12, grain_scale=22.0, bump_strength=0.018),
        "harm_exec": make_mineral_mat("HarmExec", "#BA5B4C", roughness=0.88, specular=0.11, grain_scale=24.0, bump_strength=0.015),
        "mixed": make_mineral_mat("Mixed", "#A35C2C", roughness=0.78, metallic=0.14, specular=0.18, grain_scale=24.0, bump_strength=0.015),
        "enslave_office": make_mineral_mat("EnslaveOffice", "#221E1A", roughness=0.84, specular=0.16, grain_scale=28.0, bump_strength=0.022),
        "enslave_prior": make_mineral_mat("EnslavePrior", "#584F46", roughness=0.86, specular=0.14, grain_scale=24.0, bump_strength=0.02),
        "enslave_rim": make_mineral_mat("EnslaveRim", "#3E3731", roughness=0.78, metallic=0.14, specular=0.16, grain_scale=30.0, bump_strength=0.012),
    }


class BatchBevelBuilder:
    """Accumulates beveled architectural blocks per (group, material) for selective layer visibility."""

    def __init__(self, mats: dict[str, bpy.types.Material]):
        self.mats = mats
        self.bms: dict[tuple[str, str], bmesh.types.BMesh] = {}

    def box(
        self,
        group: str,
        mat_key: str,
        cx: float,
        cy: float,
        cz: float,
        sx: float,
        sy: float,
        sz: float,
        bevel: float = 0.018,
    ) -> None:
        if sx <= 0.002 or sy <= 0.002 or sz <= 0.002:
            return
        k = (group, mat_key)
        if k not in self.bms:
            self.bms[k] = bmesh.new()
        bm = self.bms[k]
        res = bmesh.ops.create_cube(bm, size=1.0)
        verts = res["verts"]
        scale_m = Matrix.Diagonal((sx, sy, sz, 1.0))
        trans_m = Matrix.Translation((cx, cy, cz))
        bmesh.ops.transform(bm, matrix=trans_m @ scale_m, verts=verts)

        b = min(bevel, sx * 0.22, sy * 0.22, sz * 0.22)
        if b > 0.0025:
            edges = list({e for v in verts for e in v.link_edges})
            bmesh.ops.bevel(
                bm,
                geom=edges,
                offset=b,
                offset_type="OFFSET",
                segments=2,
                profile=0.5,
                affect="EDGES",
                clamp_overlap=True,
            )

    def flush(self, collection: bpy.types.Collection) -> dict[str, list[bpy.types.Object]]:
        groups: dict[str, list[bpy.types.Object]] = {}
        for (group, mat_key), bm in self.bms.items():
            if len(bm.verts) == 0:
                bm.free()
                continue
            mesh = bpy.data.meshes.new(f"Mesh_{group}_{mat_key}")
            bm.to_mesh(mesh)
            bm.free()
            for poly in mesh.polygons:
                poly.use_smooth = False
            obj = bpy.data.objects.new(f"Obj_{group}_{mat_key}", mesh)
            obj.data.materials.append(self.mats[mat_key])
            collection.objects.link(obj)
            groups.setdefault(group, []).append(obj)
        return groups


def setup_world_and_lights(scene: bpy.types.Scene, theme: str, cx: float, cy: float) -> None:
    world = bpy.data.worlds.new("StudioWorld")
    scene.world = world
    bg = world.node_tree.nodes.get("Background")
    if theme == "dark":
        bg.inputs[0].default_value = srgb_to_linear("#0E0D0B")
        bg.inputs[1].default_value = 0.24
    else:
        bg.inputs[0].default_value = srgb_to_linear("#F7F0E4")
        bg.inputs[1].default_value = 0.65

    def add_area(name, loc, target, energy, size_x, size_y, color_hex):
        ld = bpy.data.lights.new(name, type="AREA")
        ld.shape = "RECTANGLE"
        ld.size = size_x
        ld.size_y = size_y
        ld.energy = energy
        ld.color = srgb_to_linear(color_hex)[:3]
        lo = bpy.data.objects.new(name, ld)
        lo.location = Vector(loc)
        lo.rotation_euler = (Vector(target) - lo.location).to_track_quat("-Z", "Y").to_euler()
        scene.collection.objects.link(lo)
        return lo

    if theme == "dark":
        # Warm museum key light raking obliquely from upper front-left
        add_area("KeyLight", (cx - 28.0, -26.0, 26.0), (cx, cy, 0.0), 46000.0, 28.0, 16.0, "#FFF0D8")
        # Gentle frontal low fill so chiseled harm piers in the front wall stay readable
        add_area("FrontFill", (cx + 12.0, -32.0, 6.5), (cx, -1.5, -1.0), 12500.0, 44.0, 8.0, "#F6E7D4")
        # Cool gallery rim from rear-right to outline monolith tops & catch brushed copper edges
        add_area("RimLight", (cx + 28.0, 28.0, 20.0), (cx, cy, 0.5), 26000.0, 34.0, 10.0, "#CCE0F5")
    else:
        # Warm museum sunlight raking from upper-left
        add_area("KeyLight", (cx - 26.0, -24.0, 28.0), (cx, cy, 0.0), 56000.0, 28.0, 18.0, "#FFF4E0")
        # Warm frontal fill so paper/limestone stays creamy rather than gray
        add_area("FrontFill", (cx + 14.0, -30.0, 10.0), (cx, -1.5, -0.8), 19000.0, 44.0, 10.0, "#FFF5E6")
        # Subtle skylight rim from rear-right
        add_area("RimLight", (cx + 26.0, 24.0, 22.0), (cx, cy, 0.5), 16000.0, 34.0, 12.0, "#E4EEF8")


def build_monument_scene(theme: str):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    mats = build_palette(theme)
    b = BatchBevelBuilder(mats)

    n = len(PRESIDENTS)  # 45
    bay_step = 1.04
    track_step = 0.72
    total_x = n * bay_step
    total_y = len(VECTORS) * track_step
    cx = (n - 1) * bay_step * 0.5
    deck_y0 = 0.55
    deck_cy = deck_y0 + (len(VECTORS) - 1) * track_step * 0.5

    table_top_z = -2.62
    b.box("base", "table", cx, deck_cy - 1.0, table_top_z - 0.5, total_x + 220.0, total_y + 220.0, 1.0, bevel=0.0)

    plinth_back_y = deck_y0 + (len(VECTORS) - 0.5) * track_step + 0.48
    plinth_front_y = -0.32
    plinth_depth = plinth_back_y - plinth_front_y
    plinth_cy = (plinth_back_y + plinth_front_y) * 0.5

    # Grounded architectural base apron
    b.box(
        "base",
        "plinth_recess",
        cx,
        plinth_cy - 0.58,
        table_top_z + 0.14,
        total_x + 1.5,
        plinth_depth + 1.45,
        0.28,
        bevel=0.025,
    )

    # Era-segmented main plinth slabs (Jim Crow bay physically recessed by -0.14u)
    era_spans = [
        (0, 15, "plinth", 0.0),
        (15, 19, "plinth", 0.02),
        (19, 30, "plinth_jimcrow", -0.14),
        (30, 45, "plinth", 0.0),
    ]
    for start_i, end_i, mat_key, z_off in era_spans:
        x_start = (start_i - 0.5) * bay_step - (0.48 if start_i == 0 else -0.05)
        x_end = (end_i - 0.5) * bay_step + (0.48 if end_i == n else -0.05)
        seg_w = x_end - x_start
        seg_cx = (x_start + x_end) * 0.5
        seg_h = z_off - table_top_z
        b.box("base", mat_key, seg_cx, plinth_cy, table_top_z + seg_h * 0.5, seg_w, plinth_depth, seg_h, bevel=0.022)

    # Front architectural frieze backing wall
    frieze_wall_y = -0.78
    b.box(
        "base",
        "plinth_recess",
        cx,
        frieze_wall_y,
        table_top_z + (abs(table_top_z) - 0.08) * 0.5,
        total_x + 0.96,
        0.94,
        abs(table_top_z) - 0.08,
        bevel=0.02,
    )

    # Continuous inlaid brushed-copper ZERO DATUM RAIL across the entire front facade
    datum_y = -1.27
    b.box("base", "copper", cx, datum_y, 0.0, total_x + 1.02, 0.22, 0.085, bevel=0.012)

    # Scored lane dividers between the 12 tracks on the upper deck
    for j in range(1, len(VECTORS)):
        ly = deck_y0 + (j - 0.5) * track_step
        b.box("deck", "groove", cx, ly, 0.004, total_x + 0.4, 0.028, 0.018, bevel=0.0)

    # Inlaid copper expansion joints at historical fault lines
    for idx, thick in ((15, 0.075), (19, 0.075), (30, 0.075), (34, 0.042)):
        div_x = (idx - 0.5) * bay_step
        b.box("base", "copper", div_x, plinth_cy - 0.42, 0.03, thick, plinth_depth + 1.06, 0.08, bevel=0.01)
        b.box("base", "copper_soft", div_x, datum_y - 0.06, -1.26, thick * 0.8, 0.09, 2.48, bevel=0.008)

    def deck_z_for(idx: int) -> float:
        if 15 <= idx < 19:
            return 0.02
        if 19 <= idx < 30:
            return -0.14
        return 0.0

    for i, p in enumerate(PRESIDENTS):
        x = i * bay_step
        dz = deck_z_for(i)

        # ---- 1. BEDROCK ENSLAVEMENT STRATUM (front foundation ledge, outside score arithmetic) ----
        eflag = p["enslavementFlag"]
        if eflag in ("enslaved_in_office", "enslaved_before_office"):
            is_office = eflag == "enslaved_in_office"
            eh = 0.44 if is_office else 0.26
            ey = -1.70
            emat = "enslave_office" if is_office else "enslave_prior"
            b.box("base", emat, x, ey, table_top_z + eh * 0.5, bay_step * 0.90, 0.76, eh, bevel=0.022)
            b.box("base", "enslave_rim", x, ey, table_top_z + eh + 0.014, bay_step * 0.88, 0.72, 0.028, bevel=0.006)

        # ---- 2. FRONT SECTION-CUT FRIEZE (un-cancelled Advances above datum, chiseled Harms below) ----
        frieze_y = -1.10
        frieze_w = bay_step * 0.72
        frieze_d = 0.36

        # Stacked Advance Stela above copper datum
        tier_adv = p["tierAdv"]
        adv_scale = 0.132
        cur_z = 0.045
        adv_layers = [
            ("constitutional", "adv_const", 1.00),
            ("statutory_judicial", "adv_stat", 0.85),
            ("executive_admin", "adv_exec", 0.60),
            ("symbolic_conduct", "adv_sym", 0.42),
        ]
        had_exec_adv = False
        for t_key, m_key, w_fac in adv_layers:
            val = float(tier_adv.get(t_key, 0.0))
            if val <= 0.05:
                continue
            h = max(0.09, val * adv_scale)
            b.box("frieze", m_key, x, frieze_y, cur_z + h * 0.5, frieze_w * w_fac, frieze_d * (0.85 + 0.15 * w_fac), h, bevel=0.016)
            cur_z += h + 0.014
            if t_key == "executive_admin":
                had_exec_adv = True
        if had_exec_adv:
            b.box("frieze", "copper", x, frieze_y, cur_z + 0.024, frieze_w * 0.62, frieze_d * 0.95, 0.052, bevel=0.008)

        # Chiseled Harm Pier descending down the front plinth wall (with dark recessed backing slot!)
        tier_harm = p["tierHarm"]
        harm_scale = 0.114
        cur_hz = -0.05
        harm_layers = [
            ("constitutional", "harm_const", 1.00),
            ("statutory_judicial", "harm_stat", 0.85),
            ("executive_admin", "harm_exec", 0.60),
            ("symbolic_conduct", "harm_exec", 0.42),
        ]
        had_exec_harm = False
        total_harm_h = 0.0
        harm_boxes = []
        for t_key, m_key, w_fac in harm_layers:
            val = float(tier_harm.get(t_key, 0.0))
            if val <= 0.05:
                continue
            h = max(0.09, val * harm_scale)
            max_drop = abs(table_top_z) - 0.36
            if abs(cur_hz) + h > max_drop:
                h = max(0.06, max_drop - abs(cur_hz))
            if h > 0.05:
                harm_boxes.append((m_key, w_fac, cur_hz - h * 0.5, h))
                cur_hz -= h + 0.014
                total_harm_h += h + 0.014
                if t_key == "executive_admin":
                    had_exec_harm = True
        if harm_boxes:
            # Dark chiseled architectural slot framing the harm pier against the wall
            b.box("frieze", "groove", x, frieze_y - 0.13, -0.05 - total_harm_h * 0.5, frieze_w + 0.10, 0.12, total_harm_h + 0.08, bevel=0.006)
            for m_key, w_fac, cz_h, h in harm_boxes:
                b.box("frieze", m_key, x, frieze_y - 0.15, cz_h, frieze_w * w_fac, 0.24, h, bevel=0.014)
            if had_exec_harm:
                b.box("frieze", "copper_soft", x, frieze_y - 0.15, cur_hz - 0.02, frieze_w * 0.62, 0.24, 0.044, bevel=0.008)

        # ---- 3. UPPER 12-TRACK ARCHITECTURAL RELIEF DECK (refined terrace proportions) ----
        for j, cell in enumerate(p["cells"]):
            state = cell["state"]
            if not isinstance(state, (int, float)):
                continue
            y = deck_y0 + j * track_step
            tier = cell["tier"] or "executive_admin"

            if tier == "constitutional":
                w_scale, d_scale, h_mult = 0.82, 0.76, 1.08
            elif tier == "statutory_judicial":
                w_scale, d_scale, h_mult = 0.65, 0.64, 0.78
            elif tier == "executive_admin":
                w_scale, d_scale, h_mult = 0.33, 0.56, 0.54
            else:
                w_scale, d_scale, h_mult = 0.28, 0.40, 0.32

            sx = bay_step * w_scale
            sy = track_step * d_scale

            if state == 0:
                sz = 0.14
                b.box("deck", "mixed", x, y, dz + sz * 0.5, sx, sy, sz, bevel=0.014)
            elif state > 0:
                sz = abs(state) * 0.72 * h_mult
                m_key = (
                    "adv_const" if tier == "constitutional"
                    else "adv_stat" if tier == "statutory_judicial"
                    else "adv_exec" if tier == "executive_admin"
                    else "adv_sym"
                )
                b.box("deck", m_key, x, y, dz + sz * 0.5, sx, sy, sz, bevel=0.016)
                if tier == "executive_admin":
                    b.box("deck", "copper", x, y, dz + sz + 0.028, sx + 0.01, sy + 0.01, 0.056, bevel=0.01)
            else:
                m_key = (
                    "harm_const" if tier == "constitutional"
                    else "harm_stat" if tier == "statutory_judicial"
                    else "harm_exec"
                )
                rim_h = 0.09 if abs(state) == 2 else 0.058
                b.box("deck", "groove", x, y, dz + 0.016, sx + 0.08, sy + 0.08, 0.032, bevel=0.006)
                b.box("deck", m_key, x, y, dz + rim_h * 0.5 + 0.018, sx, sy, rim_h, bevel=0.012)
                if tier == "executive_admin":
                    b.box("deck", "copper_soft", x, y, dz + rim_h + 0.03, sx * 0.88, sy * 0.24, 0.028, bevel=0.006)

    groups = b.flush(scene.collection)
    setup_world_and_lights(scene, theme, cx, deck_cy)
    return scene, groups, cx, deck_cy, total_x, total_y


def set_group_vis(groups: dict[str, list[bpy.types.Object]], group_name: str, visible: bool) -> None:
    for obj in groups.get(group_name, []):
        obj.hide_render = not visible


def make_camera(scene: bpy.types.Scene, name: str, cam_type: str = "PERSP", lens: float = 105.0, ortho_scale: float = 52.0):
    cd = bpy.data.cameras.new(name)
    cd.type = cam_type
    if cam_type == "PERSP":
        cd.lens = lens
        cd.clip_start = 0.1
        cd.clip_end = 500.0
    else:
        cd.ortho_scale = ortho_scale
        cd.clip_start = 0.1
        cd.clip_end = 500.0
    co = bpy.data.objects.new(name, cd)
    scene.collection.objects.link(co)
    scene.camera = co
    return co


def aim(cam_obj: bpy.types.Object, loc: tuple[float, float, float], target: tuple[float, float, float]) -> None:
    cam_obj.location = Vector(loc)
    cam_obj.rotation_euler = (Vector(target) - cam_obj.location).to_track_quat("-Z", "Y").to_euler()


def render_dark_prototypes() -> None:
    scene, groups, cx, deck_cy, total_x, _ = build_monument_scene("dark")

    # 1. FULL-MONUMENT Hero Panorama (Dark Obsidian Night Stage — all 45 presidencies cleanly framed!)
    configure_cycles(scene, 1600, 900, samples=64, theme="dark")
    cam = make_camera(scene, "HeroCam", cam_type="ORTHO", ortho_scale=54.5)
    aim(cam, (cx - 12.0, -46.0, 23.0), (cx + 0.2, deck_cy - 1.5, -0.3))
    scene.render.filepath = str(OUT_DIR / "proto-01-hero-dark.png")
    bpy.ops.render.render(write_still=True)

    # 2. Close-up Durability Cut (Modern Era: LBJ citadel -> Reagan -> Obama/Biden/Trump)
    configure_cycles(scene, 1600, 900, samples=64, theme="dark")
    cam_macro = make_camera(scene, "MacroCam", cam_type="PERSP", lens=88.0)
    aim(cam_macro, (31.5, -25.5, 11.4), (39.5, 2.0, 0.25))
    scene.render.filepath = str(OUT_DIR / "proto-03-durability-dark.png")
    bpy.ops.render.render(write_still=True)

    # 3. PURE Sticky Orthographic Skyline Strip (2400x400 — upper deck hidden so silhouette is 100% pure Adv/Harm frieze!)
    set_group_vis(groups, "deck", False)
    configure_cycles(scene, 2400, 400, samples=56, theme="dark")
    cam_sky = make_camera(scene, "SkylineCam", cam_type="ORTHO", ortho_scale=total_x + 2.6)
    aim(cam_sky, (cx, -44.0, 3.2), (cx, -1.1, 0.72))
    scene.render.filepath = str(OUT_DIR / "proto-04-skyline-dark.png")
    bpy.ops.render.render(write_still=True)
    set_group_vis(groups, "deck", True)


def render_light_prototypes() -> None:
    scene, groups, cx, deck_cy, total_x, _ = build_monument_scene("light")

    # 4. FULL-MONUMENT Hero Panorama (Light Archival Parchment & Travertine)
    configure_cycles(scene, 1600, 900, samples=64, theme="light")
    cam = make_camera(scene, "HeroCamLight", cam_type="ORTHO", ortho_scale=54.5)
    aim(cam, (cx - 12.0, -46.0, 23.0), (cx + 0.2, deck_cy - 1.5, -0.3))
    scene.render.filepath = str(OUT_DIR / "proto-02-hero-light.png")
    bpy.ops.render.render(write_still=True)

    # 5. PURE Sticky Orthographic Skyline Strip (Light Archival)
    set_group_vis(groups, "deck", False)
    configure_cycles(scene, 2400, 400, samples=56, theme="light")
    cam_sky = make_camera(scene, "SkylineCamLight", cam_type="ORTHO", ortho_scale=total_x + 2.6)
    aim(cam_sky, (cx, -44.0, 3.2), (cx, -1.1, 0.72))
    scene.render.filepath = str(OUT_DIR / "proto-05-skyline-light.png")
    bpy.ops.render.render(write_still=True)
    set_group_vis(groups, "deck", True)

    # 6. Overhead 12-Track Architectural Plan View (Light Archival)
    configure_cycles(scene, 1600, 900, samples=56, theme="light")
    cam_plan = make_camera(scene, "PlanCamLight", cam_type="ORTHO", ortho_scale=total_x + 4.8)
    aim(cam_plan, (cx, deck_cy - 1.2, 46.0), (cx, deck_cy - 0.5, 0.0))
    scene.render.filepath = str(OUT_DIR / "proto-06-plan-light.png")
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    render_dark_prototypes()
    render_light_prototypes()
    print("Rendered all 6 v2.1 Cycles prototype frames to", OUT_DIR)
