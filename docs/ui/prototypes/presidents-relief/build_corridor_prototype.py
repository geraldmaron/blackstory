"""Blender 5.3.1 Cycles prototype v2: Eye-Level Architectural Time Corridor (1789 -> Present).

Upgrades over v1:
- Eliminates pitch-black shadows with warm architectural cove/floor-grazing light strips that sculpt
  the volcanic basalt walls, obsidian enslavement floor slabs, and copper threshold seams.
- Replaces flat emissive strips with deep recessed architectural skylight coffers + angled sun shafts
  pouring real warm pools of daylight across the gallery floor.
- Adds physical cast-copper threshold years inlaid into the gallery floor (1789, 1861, 1877, 1933, 1964, 2009)
  so traversing the corridor visibly carries you across centuries.
- Refines materials into museum-grade stone & metal (honed volcanic basalt, warm travertine limestone,
  deep serpentine-slate piers, weathered oxblood-corten harm baffles, hammered brushed copper blades).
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

OUT_DIR = ROOT / "out" / "corridor-proto"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def srgb_to_linear(hex_str: str) -> tuple[float, float, float, float]:
    h = hex_str.lstrip("#")
    vals = []
    for i in (0, 2, 4):
        c = int(h[i : i + 2], 16) / 255.0
        vals.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (vals[0], vals[1], vals[2], 1.0)


def configure_cycles(scene: bpy.types.Scene, res_x: int = 1600, res_y: int = 900, samples: int = 72) -> None:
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
    scene.cycles.max_bounces = 8
    scene.cycles.diffuse_bounces = 4
    scene.cycles.glossy_bounces = 3
    scene.cycles.volume_bounces = 0
    scene.cycles.sample_clamp_indirect = 10.0

    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"

    scene.view_settings.view_transform = "AgX"
    try:
        scene.view_settings.look = "AgX - Medium High Contrast"
    except Exception:
        scene.view_settings.look = "None"
    scene.view_settings.exposure = 0.35


def make_stone_mat(
    name: str,
    hex_dark: str,
    hex_light: str,
    roughness: float = 0.80,
    metallic: float = 0.0,
    specular: float = 0.24,
    grain_scale: float = 2.8,
    bump_strength: float = 0.05,
    coat: float = 0.0,
) -> bpy.types.Material:
    """Two-tone procedural mineral stone/metal shader for authentic architectural variation."""
    mat = bpy.data.materials.new(name)
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links
    nodes.clear()

    out = nodes.new("ShaderNodeOutputMaterial")
    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Metallic"].default_value = metallic
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = specular
    if "Coat Weight" in bsdf.inputs and coat > 0:
        bsdf.inputs["Coat Weight"].default_value = coat
        bsdf.inputs["Coat Roughness"].default_value = 0.28

    tc = nodes.new("ShaderNodeTexCoord")
    # Stretched horizontal stratification like real sedimentary travertine / carved basalt
    mapping = nodes.new("ShaderNodeMapping")
    mapping.inputs["Scale"].default_value = (1.0, 1.0, 2.4)

    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = grain_scale
    noise.inputs["Detail"].default_value = 8.0
    noise.inputs["Roughness"].default_value = 0.62

    mix_col = nodes.new("ShaderNodeMix")
    mix_col.data_type = "RGBA"
    mix_col.inputs["A"].default_value = srgb_to_linear(hex_dark)
    mix_col.inputs["B"].default_value = srgb_to_linear(hex_light)

    map_r = nodes.new("ShaderNodeMapRange")
    map_r.inputs["From Min"].default_value = 0.25
    map_r.inputs["From Max"].default_value = 0.75
    map_r.inputs["To Min"].default_value = max(0.10, roughness - 0.12)
    map_r.inputs["To Max"].default_value = min(0.98, roughness + 0.08)

    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = bump_strength
    bump.inputs["Distance"].default_value = 0.025

    links.new(tc.outputs["Object"], mapping.inputs["Vector"])
    links.new(mapping.outputs["Vector"], noise.inputs["Vector"])
    links.new(noise.outputs["Fac"], mix_col.inputs["Factor"])
    links.new(mix_col.outputs["Result"], bsdf.inputs["Base Color"])
    links.new(noise.outputs["Fac"], map_r.inputs["Value"])
    links.new(map_r.outputs["Result"], bsdf.inputs["Roughness"])
    links.new(noise.outputs["Fac"], bump.inputs["Height"])
    links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_emissive_mat(name: str, hex_color: str, strength: float) -> bpy.types.Material:
    mat = bpy.data.materials.new(name)
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links
    nodes.clear()
    out = nodes.new("ShaderNodeOutputMaterial")
    em = nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = srgb_to_linear(hex_color)
    em.inputs["Strength"].default_value = strength
    links.new(em.outputs["Emission"], out.inputs["Surface"])
    return mat


class ArchBuilder:
    def __init__(self, mats: dict[str, bpy.types.Material]):
        self.mats = mats
        self.bms: dict[str, bmesh.types.BMesh] = {k: bmesh.new() for k in mats}

    def box(
        self,
        mat_key: str,
        cx: float,
        cy: float,
        cz: float,
        sx: float,
        sy: float,
        sz: float,
        bevel: float = 0.025,
    ) -> None:
        if sx <= 0.003 or sy <= 0.003 or sz <= 0.003:
            return
        bm = self.bms[mat_key]
        res = bmesh.ops.create_cube(bm, size=1.0)
        verts = res["verts"]
        bmesh.ops.transform(
            bm,
            matrix=Matrix.Translation((cx, cy, cz)) @ Matrix.Diagonal((sx, sy, sz, 1.0)),
            verts=verts,
        )
        b = min(bevel, sx * 0.2, sy * 0.2, sz * 0.2)
        if b > 0.004:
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

    def flush(self, collection: bpy.types.Collection) -> None:
        for key, bm in self.bms.items():
            if len(bm.verts) == 0:
                bm.free()
                continue
            mesh = bpy.data.meshes.new(f"Corridor_{key}")
            bm.to_mesh(mesh)
            bm.free()
            for p in mesh.polygons:
                p.use_smooth = False
            obj = bpy.data.objects.new(f"Corridor_{key}", mesh)
            obj.data.materials.append(self.mats[key])
            collection.objects.link(obj)


def add_floor_year_inlay(scene: bpy.types.Scene, text: str, y_pos: float, mat: bpy.types.Material) -> None:
    """Place a subtle cast brushed-copper architectural year inlaid flush into the stone gallery floor."""
    font_curve = bpy.data.curves.new(type="FONT", name=f"Year_{text}")
    font_curve.body = text
    font_curve.align_x = "CENTER"
    font_curve.align_y = "CENTER"
    font_curve.size = 0.52
    font_curve.space_character = 1.28
    font_curve.extrude = 0.008
    font_curve.bevel_depth = 0.002
    obj = bpy.data.objects.new(f"FloorYear_{text}", font_curve)
    # Lie flat on the floor readable as you walk forward along +Y
    obj.location = (0.0, y_pos, 0.012)
    obj.rotation_euler = (0.0, 0.0, 0.0)
    obj.data.materials.append(mat)
    scene.collection.objects.link(obj)


def bay_architecture(i: int, p: dict) -> tuple[float, float, float]:
    era = p["era"]
    adv = float(p["structuralAdv"])
    harm = float(p["structuralHarm"])

    if era == "founding_antebellum":
        half_w = 2.65 if adv <= 0 else 2.95
        ceil_h = 3.35 + min(0.8, adv * 0.25) - min(0.42, harm * 0.022)
        sky = 0.08 if adv <= 0 else 0.25
    elif era == "civil_war_reconstruction":
        if adv > 10:  # Lincoln (15) & Grant (17)
            half_w = 3.70
            ceil_h = 8.40
            sky = 0.80
        elif harm > 12:  # Andrew Johnson (16)
            half_w = 2.15
            ceil_h = 2.68
            sky = 0.0
        else:  # Hayes (18)
            half_w = 2.55
            ceil_h = 3.55
            sky = 0.10
    elif era == "jim_crow":
        half_w = 2.40 + min(0.35, adv * 0.08)
        ceil_h = 3.45 + min(0.85, adv * 0.18) - min(0.32, harm * 0.038)
        sky = 0.09 if adv < 3 else 0.30
    else:
        if i == 34:  # LBJ
            half_w = 4.25
            ceil_h = 9.40
            sky = 0.88
        elif i < 34:  # FDR -> JFK crescendo
            t = (i - 30) / 4.0
            half_w = 2.90 + t * 0.95
            ceil_h = 4.40 + t * 2.30 + min(0.8, adv * 0.06)
            sky = 0.28 + t * 0.36
        else:  # Nixon -> Trump
            half_w = 3.65 - min(0.50, harm * 0.04)
            ceil_h = 5.80 + min(2.2, adv * 0.11) - min(1.15, harm * 0.09)
            sky = min(0.75, max(0.14, 0.26 + adv * 0.028 - harm * 0.02))

    return half_w, ceil_h, sky


def build_corridor_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene

    mats = {
        # Honed dark slate floor with subtle museum sheen catching reflections of light shafts & copper
        "floor": make_stone_mat("Floor", "#151311", "#221E1A", roughness=0.46, specular=0.38, grain_scale=1.6, bump_strength=0.02, coat=0.18),
        # Volcanic basalt for Founding & Jim Crow (deep charcoal stone with legible strata)
        "wall_basalt": make_stone_mat("WallBasalt", "#211E1A", "#342F28", roughness=0.84, specular=0.18, grain_scale=2.4, bump_strength=0.055),
        # Warm architectural limestone/travertine for Reconstruction & Modern vaults!
        "wall_travertine": make_stone_mat("WallTravertine", "#494036", "#665B4E", roughness=0.82, specular=0.18, grain_scale=2.6, bump_strength=0.045),
        "wall_recess": make_stone_mat("WallRecess", "#151311", "#1E1B17", roughness=0.90, specular=0.10, grain_scale=3.2, bump_strength=0.03),
        "ceiling": make_stone_mat("Ceiling", "#1D1A16", "#2B2621", roughness=0.86, specular=0.15, grain_scale=2.4, bump_strength=0.04),
        # Skylight coffer plaster interior — warm pale limestone that bounces sunlight smoothly without looking like a bulb!
        "coffer_wall": make_stone_mat("CofferWall", "#A89B89", "#C9BCAE", roughness=0.92, specular=0.08, grain_scale=3.0, bump_strength=0.02),
        # Hammered brushed copper (floor seams, portal frames, era years, reversible executive blades)
        "copper": make_stone_mat("Copper", "#B86737", "#D98A54", roughness=0.28, metallic=0.88, specular=0.55, grain_scale=14.0, bump_strength=0.012),
        "copper_blade": make_stone_mat("CopperBlade", "#C2713E", "#E3965E", roughness=0.24, metallic=0.92, specular=0.60, grain_scale=18.0, bump_strength=0.010),
        # Enslavement bedrock floor plinths (honed obsidian basalt)
        "enslave_slab": make_stone_mat("EnslaveSlab", "#0A0908", "#161412", roughness=0.38, specular=0.42, grain_scale=4.0, bump_strength=0.03, coat=0.25),
        "enslave_prior": make_stone_mat("EnslavePrior", "#24201B", "#342E27", roughness=0.58, specular=0.28, grain_scale=3.8, bump_strength=0.028),
        # Museum mineral stone piers (honed green serpentine slate — dignified stone, NOT painted green!)
        "pier_const": make_stone_mat("PierConst", "#1F423C", "#335F56", roughness=0.72, specular=0.24, grain_scale=3.0, bump_strength=0.04, coat=0.08),
        "pier_stat": make_stone_mat("PierStat", "#325850", "#4A756B", roughness=0.76, specular=0.20, grain_scale=3.4, bump_strength=0.035),
        # Weathered dark oxblood-corten architectural baffles (mineral iron-oxide, NOT red paint!)
        "baffle_harm": make_stone_mat("BaffleHarm", "#4E1A15", "#722920", roughness=0.78, specular=0.22, grain_scale=3.2, bump_strength=0.048),
        "baffle_harm_soft": make_stone_mat("BaffleHarmSoft", "#682820", "#8C3D31", roughness=0.80, specular=0.18, grain_scale=3.6, bump_strength=0.04),
        # Subtle warm architectural cove strip glow (tucked in baseboard reveal)
        "cove_glow": make_emissive_mat("CoveGlow", "#FFB978", 2.4),
    }

    b = ArchBuilder(mats)

    bay_len = 2.75
    n = len(PRESIDENTS)  # 45
    total_len = n * bay_len

    # Continuous honed gallery floor
    b.box("floor", 0.0, total_len * 0.5 - 4.0, -0.30, 15.0, total_len + 30.0, 0.60, bevel=0.0)
    # Entrance back wall behind Washington
    b.box("wall_recess", 0.0, -8.5, 5.5, 15.0, 1.0, 13.0, bevel=0.0)
    # Far horizon wall past 2025 with warm vertical horizon light slit (unfinished future)
    end_y = total_len + 4.8
    b.box("wall_basalt", -2.8, end_y, 5.5, 4.8, 0.8, 13.0, bevel=0.04)
    b.box("wall_basalt", 2.8, end_y, 5.5, 4.8, 0.8, 13.0, bevel=0.04)
    b.box("copper", -0.38, end_y - 0.1, 5.5, 0.05, 0.3, 12.0, bevel=0.008)
    b.box("copper", 0.38, end_y - 0.1, 5.5, 0.05, 0.3, 12.0, bevel=0.008)

    # Outer light-tight enclosure walls
    b.box("wall_recess", -6.8, total_len * 0.5, 6.0, 1.2, total_len + 28.0, 14.0, bevel=0.0)
    b.box("wall_recess", 6.8, total_len * 0.5, 6.0, 1.2, total_len + 28.0, 14.0, bevel=0.0)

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

    # Warm horizon light glowing through the vertical future slit at the far end of 2025
    add_area_light("FutureSlit", (0.0, end_y + 1.8, 3.2), (0.0, end_y - 4.0, 2.2), 650.0, 0.8, 6.5, "#FFE0B8", spread_deg=55.0)

    # Physical cast-copper floor year inlays at major historical thresholds
    year_inlays = [
        (0, "1789"),
        (6, "1829"),
        (15, "1861"),
        (16, "1865"),
        (17, "1869"),
        (19, "1877"),
        (26, "1913"),
        (30, "1933"),
        (34, "1964"),
        (38, "1981"),
        (42, "2009"),
        (44, "2025"),
    ]
    for idx_y, label in year_inlays:
        add_floor_year_inlay(scene, label, idx_y * bay_len + 0.55, mats["copper"])

    # Build all 45 presidency bays along +Y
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

        # Era material evolution: volcanic basalt in Slavery & Jim Crow -> warm architectural travertine in sunlit vaults!
        wall_mat = "wall_travertine" if (era == "modern" or (era == "civil_war_reconstruction" and adv > 10)) else "wall_basalt"

        # ---- 1. FLOOR: Inlaid brushed-copper chronological seam + era portal frame ----
        is_major_era = i in (0, 15, 19, 30, 34)
        seam_thick = 0.095 if is_major_era else 0.032
        b.box("copper", 0.0, y0, 0.008, half_w * 2.0 + 0.3, seam_thick, 0.02, bevel=0.004)
        if is_major_era and i > 0:
            b.box("copper", -half_w + 0.04, y0, ceil_h * 0.5, 0.075, 0.14, ceil_h, bevel=0.01)
            b.box("copper", half_w - 0.04, y0, ceil_h * 0.5, 0.075, 0.14, ceil_h, bevel=0.01)

        # ---- 2. ENSLAVEMENT BEDROCK FLOOR STRATUM ----
        if eflag in ("enslaved_in_office", "enslaved_before_office"):
            is_off = eflag == "enslaved_in_office"
            slab_h = 0.12 if is_off else 0.07
            slab_mat = "enslave_slab" if is_off else "enslave_prior"
            b.box(slab_mat, -half_w + 0.58, yc, slab_h * 0.5, 1.10, bay_len - 0.22, slab_h, bevel=0.018)
            b.box(slab_mat, half_w - 0.58, yc, slab_h * 0.5, 1.10, bay_len - 0.22, slab_h, bevel=0.018)
            # Tactile copper reveal along the inner lip of the obsidian plinth so it catches warm floor light!
            b.box("copper", -half_w + 1.14, yc, slab_h * 0.55, 0.022, bay_len - 0.24, 0.024, bevel=0.004)
            b.box("copper", half_w - 1.14, yc, slab_h * 0.55, 0.022, bay_len - 0.24, 0.024, bevel=0.004)
            b.box(slab_mat, 0.0, yc, slab_h * 0.26, half_w * 2.0 - 2.35, bay_len * 0.45, slab_h * 0.52, bevel=0.012)

        # ---- 3. SIDE GALLERY WALLS + RECESSED WARM FLOOR-COVE REVEAL ----
        wall_thick = max(0.6, 6.4 - half_w)
        wall_cx = half_w + wall_thick * 0.5
        wall_h = max(ceil_h + 3.0, 11.5)
        # Main stone wall raised 0.18m above floor to create a museum architectural shadow-gap cove!
        b.box(wall_mat, -wall_cx, yc, 0.18 + wall_h * 0.5, wall_thick, bay_len - 0.08, wall_h, bevel=0.03)
        b.box(wall_mat, wall_cx, yc, 0.18 + wall_h * 0.5, wall_thick, bay_len - 0.08, wall_h, bevel=0.03)
        # Recessed baseboard cove glowing softly warm so NO chamber ever falls into featureless black!
        b.box("cove_glow", -half_w - 0.06, yc, 0.07, 0.03, bay_len - 0.25, 0.045, bevel=0.0)
        b.box("cove_glow", half_w + 0.06, yc, 0.07, 0.03, bay_len - 0.25, 0.045, bevel=0.0)

        # ---- 4. CEILING BEAMS & DEEP ARCHITECTURAL SKYLIGHT COFFERS ----
        if sky < 0.15:
            # Heavy low stone ceiling with architectural transverse coffers + warm wall-graze light
            b.box("ceiling", 0.0, yc, ceil_h + 0.55, half_w * 2.0 + 0.8, bay_len - 0.22, 1.10, bevel=0.035)
            # Warm recessed architectural slot wash lighting the stone walls and obsidian floor!
            if i % 2 == 0 or i in (0, 1, 14, 16, 18, 21, 22, 26, 29):
                add_area_light(
                    f"CoveWash_{i}",
                    (0.0, yc, ceil_h - 0.06),
                    (0.0, yc + 0.55, 0.0),
                    155.0 if era == "founding_antebellum" else 175.0,
                    half_w * 1.55,
                    0.35,
                    "#FFDDB5",
                    spread_deg=118.0,
                )
        else:
            # Open vaulted skylight well framed by massive stone lintels & warm plaster coffer walls
            # (NO floating white emissive strip — real bounced daylight down a deep coffer shaft!)
            beam_y = bay_len * (1.0 - sky) * 0.44
            if beam_y > 0.14:
                b.box("ceiling", 0.0, y0 + beam_y * 0.5, ceil_h + 0.45, half_w * 2.0 + 0.8, beam_y, 0.90, bevel=0.032)
                b.box("ceiling", 0.0, y0 + bay_len - beam_y * 0.5, ceil_h + 0.45, half_w * 2.0 + 0.8, beam_y, 0.90, bevel=0.032)
            # Deep vertical warm-limestone coffer walls rising 4m above the ceiling opening
            open_len = max(0.45, bay_len * sky)
            b.box("coffer_wall", -half_w - 0.25, yc, ceil_h + 2.4, 0.5, open_len + 0.4, 4.8, bevel=0.02)
            b.box("coffer_wall", half_w + 0.25, yc, ceil_h + 2.4, 0.5, open_len + 0.4, 4.8, bevel=0.02)
            b.box("coffer_wall", 0.0, yc - open_len * 0.5 - 0.15, ceil_h + 2.6, half_w * 2.1, 0.3, 4.4, bevel=0.02)
            b.box("coffer_wall", 0.0, yc + open_len * 0.5 + 0.15, ceil_h + 2.6, half_w * 2.1, 0.3, 4.4, bevel=0.02)
            # Top architectural cap above the light so light bounces softly off the coffer walls
            b.box("coffer_wall", 0.0, yc, ceil_h + 4.9, half_w * 2.4, open_len + 1.0, 0.3, bevel=0.0)

            shaft_energy = 980.0 if i == 34 else (820.0 if i in (15, 17) else 260.0 + sky * 320.0)
            shaft_spread = 42.0 if i in (15, 17, 34) else 72.0
            # Hidden high inside the coffer pointing diagonally across the gallery floor & piers!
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

        # ---- 5. HONED SERPENTINE-SLATE MONOLITH PIERS (Constitutional & Statutory Bedrock) ----
        const_adv = float(t_adv.get("constitutional", 0.0))
        stat_adv = float(t_adv.get("statutory_judicial", 0.0))
        exec_adv = float(t_adv.get("executive_admin", 0.0))

        if const_adv > 0.5:
            pier_depth = min(1.08, 0.40 + const_adv * 0.028)
            pier_len = min(1.38, 0.50 + const_adv * 0.032)
            pier_h = ceil_h + 0.25
            b.box("pier_const", -half_w + pier_depth * 0.46, yc, pier_h * 0.5, pier_depth, pier_len, pier_h, bevel=0.032)
            b.box("pier_const", half_w - pier_depth * 0.46, yc, pier_h * 0.5, pier_depth, pier_len, pier_h, bevel=0.032)
            # Inlaid brushed-copper horizontal reveal band across each constitutional pier
            b.box("copper", -half_w + pier_depth * 0.46, yc, min(ceil_h - 0.35, 3.6), pier_depth + 0.04, pier_len + 0.04, 0.065, bevel=0.01)
            b.box("copper", half_w - pier_depth * 0.46, yc, min(ceil_h - 0.35, 3.6), pier_depth + 0.04, pier_len + 0.04, 0.065, bevel=0.01)
        elif stat_adv > 0.5:
            pier_depth = min(0.75, 0.30 + stat_adv * 0.035)
            pier_len = min(0.98, 0.40 + stat_adv * 0.04)
            pier_h = min(ceil_h, 3.0 + stat_adv * 0.26)
            b.box("pier_stat", -half_w + pier_depth * 0.46, yc, pier_h * 0.5, pier_depth, pier_len, pier_h, bevel=0.025)
            b.box("pier_stat", half_w - pier_depth * 0.46, yc, pier_h * 0.5, pier_depth, pier_len, pier_h, bevel=0.025)

        # ---- 6. SUSPENDED BRUSHED-COPPER BLADES (Reversible Executive Orders) ----
        if exec_adv > 0.8:
            num_fins = 3 if exec_adv > 4.0 else (2 if exec_adv > 2.0 else 1)
            fin_drop = min(ceil_h - 2.2, 1.35 + exec_adv * 0.26)
            if fin_drop > 0.55:
                for f_idx in range(num_fins):
                    fy = yc + (f_idx - (num_fins - 1) * 0.5) * 0.56
                    fin_w = min(1.45, 0.70 + exec_adv * 0.085)
                    b.box("copper_blade", -half_w + fin_w * 0.5 + 0.14, fy, ceil_h - fin_drop * 0.5 - 0.15, fin_w, 0.048, fin_drop, bevel=0.008)
                    b.box("copper_blade", half_w - fin_w * 0.5 - 0.14, fy, ceil_h - fin_drop * 0.5 - 0.15, fin_w, 0.048, fin_drop, bevel=0.008)

        # ---- 7. WEATHERED OXBLOOD-CORTEN HARM BAFFLES & LOWERED LINTELS ----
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

    # Dark atmospheric world + subtle bounded corridor mist so sunlight shafts read in 3D space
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
    v_princ.inputs["Density"].default_value = 0.0046
    v_princ.inputs["Anisotropy"].default_value = 0.55
    vlinks.new(v_princ.outputs["Volume"], v_out.inputs["Volume"])

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, total_len * 0.5, 4.8))
    vol_obj = bpy.context.active_object
    vol_obj.name = "AtmosphereBox"
    vol_obj.scale = (12.5, total_len + 18.0, 12.0)
    vol_obj.data.materials.append(vol_mat)

    return scene, bay_len


def make_eye_camera(scene: bpy.types.Scene, name: str, lens: float = 26.0) -> bpy.types.Object:
    cd = bpy.data.cameras.new(name)
    cd.type = "PERSP"
    cd.lens = lens
    cd.sensor_width = 36.0
    cd.clip_start = 0.1
    cd.clip_end = 400.0
    co = bpy.data.objects.new(name, cd)
    scene.collection.objects.link(co)
    scene.camera = co
    return co


def aim(cam: bpy.types.Object, loc: tuple[float, float, float], target: tuple[float, float, float]) -> None:
    cam.location = Vector(loc)
    cam.rotation_euler = (Vector(target) - cam.location).to_track_quat("-Z", "Y").to_euler()


def render_corridor_prototypes() -> None:
    scene, bay_len = build_corridor_scene()
    configure_cycles(scene, 1600, 900, samples=72)
    cam = make_eye_camera(scene, "TimeCam", lens=25.0)

    shots = [
        # 1. 1789 Founding & Slavery — looking across the obsidian floor slabs & 1789 bronze inlay toward Lincoln's distant light!
        (
            "corridor-01-founding-1789.png",
            (-0.30, -1.85, 1.55),
            (0.08, 15.0 * bay_len, 1.45),
            24.0,
        ),
        # 2. 1861 Reconstruction — standing inside Lincoln's sunlit vault looking straight through Andrew Johnson's 1865 choke-point into Grant's light!
        (
            "corridor-02-reconstruction-1861.png",
            (-0.42, 14.35 * bay_len, 1.65),
            (0.10, 18.2 * bay_len, 1.75),
            23.0,
        ),
        # 3. 1877-1933 Jim Crow Corridor — deep inside the compressed slate passage with warm glowing cove seams and Civil Rights light glowing far ahead!
        (
            "corridor-03-jimcrow-1895.png",
            (0.26, 20.6 * bay_len, 1.55),
            (-0.06, 34.5 * bay_len, 1.70),
            26.0,
        ),
        # 4. 1964 Civil Rights Vault — inside LBJ's soaring sunlit travertine & serpentine colonnade looking into the modern copper hall!
        (
            "corridor-04-civil-rights-1964.png",
            (-0.50, 32.8 * bay_len, 1.78),
            (0.12, 40.5 * bay_len, 2.30),
            22.0,
        ),
        # 5. Modern Pendulum (1981-2025) — gliding past Reagan's oxblood cut into Obama & Biden's hanging hammered-copper blades toward the 2025 horizon slit!
        (
            "corridor-05-modern-pendulum.png",
            (0.42, 37.35 * bay_len, 1.65),
            (-0.08, 45.2 * bay_len, 1.85),
            24.0,
        ),
    ]

    for fname, loc, tgt, lens in shots:
        cam.data.lens = lens
        aim(cam, loc, tgt)
        scene.render.filepath = str(OUT_DIR / fname)
        bpy.ops.render.render(write_still=True)

    print("Rendered all 5 refined corridor v2 prototypes to", OUT_DIR)


if __name__ == "__main__":
    render_corridor_prototypes()
