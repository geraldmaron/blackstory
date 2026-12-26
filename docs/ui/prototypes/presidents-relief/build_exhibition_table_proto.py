"""Blender 5.3.1 Cycles prototype: The Presidential Archival Exhibition Table (1789 -> Present).

Zero bar charts. Zero abstract empty hallways.
Translates 237 years of U.S. presidencies into a continuous museum exhibition table traversed by
a low-angle gliding camera — using the exact tactile document-and-recess visual language of
BlackStory's `nolan-wells` and `black-in-politics` plates:
  - Bound hardcover law volumes with round wax/copper seals locked squarely to the copper timeline
    rail = durable Constitutional & Statutory acts (teal-slate north for advances; oxblood-ink south
    with redaction bands for structural harms).
  - Thin loose vellum slips angled askew with a copper corner clip = reversible Executive Orders.
  - Carved recessed 55-year void on the north deck (1877-1933) = the Jim Crow federal abandonment.
  - Dark cast-iron recessed ledger channel along the front rim = personal enslavement standing,
    physically broken by a transverse copper rupture bar at 1865.
  - Tilted archival portrait mounts at every presidency bay along the rail.

Output: docs/ui/prototypes/presidents-relief/out/table-proto/
"""

from __future__ import annotations

import json
import math
from pathlib import Path

import bmesh
import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Euler, Matrix, Vector

ROOT = Path(__file__).resolve().parent
DATA = json.loads((ROOT / "presidents-data.json").read_text())
PRESIDENTS = DATA["presidents"]
META_PATH = ROOT / "out" / "corridor-proto" / "corridor-presidents.json"
PRES_META = json.loads(META_PATH.read_text())["presidents"]

OUT_DIR = ROOT / "out" / "table-proto"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def srgb_to_linear(hex_str: str) -> tuple[float, float, float, float]:
    h = hex_str.lstrip("#")
    vals = []
    for i in (0, 2, 4):
        c = int(h[i : i + 2], 16) / 255.0
        vals.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (vals[0], vals[1], vals[2], 1.0)


def configure_cycles(scene: bpy.types.Scene, res_x: int = 1600, res_y: int = 900, samples: int = 56) -> None:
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

    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"

    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = 0.0


def make_mat(
    name: str,
    hex_color: str,
    roughness: float = 0.90,
    metallic: float = 0.0,
    specular: float = 0.08,
    grain_scale: float = 16.0,
    bump_strength: float = 0.014,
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

    tc = nodes.new("ShaderNodeTexCoord")
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = grain_scale
    noise.inputs["Detail"].default_value = 6.0
    noise.inputs["Roughness"].default_value = 0.65

    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = bump_strength
    bump.inputs["Distance"].default_value = 0.008

    links.new(tc.outputs["Object"], noise.inputs["Vector"])
    links.new(noise.outputs["Fac"], bump.inputs["Height"])
    links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


class TableBuilder:
    """Fast beveled box & cylinder mesh accumulator grouped by material."""

    def __init__(self, mats: dict[str, bpy.types.Material]):
        self.mats = mats
        self.bms: dict[str, bmesh.types.BMesh] = {k: bmesh.new() for k in mats}

    def box(
        self,
        mat_key: str,
        loc: tuple[float, float, float],
        size: tuple[float, float, float],
        rot_deg: tuple[float, float, float] = (0.0, 0.0, 0.0),
        bevel: float = 0.012,
    ) -> None:
        sx, sy, sz = size
        if sx <= 0.002 or sy <= 0.002 or sz <= 0.002:
            return
        bm = self.bms[mat_key]
        res = bmesh.ops.create_cube(bm, size=1.0)
        verts = res["verts"]
        rot_m = Euler([math.radians(a) for a in rot_deg], "XYZ").to_matrix().to_4x4()
        mat_xform = Matrix.Translation(loc) @ rot_m @ Matrix.Diagonal((sx, sy, sz, 1.0))
        bmesh.ops.transform(bm, matrix=mat_xform, verts=verts)
        b = min(bevel, sx * 0.22, sy * 0.22, sz * 0.22)
        if b > 0.002:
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

    def disc(
        self,
        mat_key: str,
        loc: tuple[float, float, float],
        radius: float,
        height: float,
        rot_deg: tuple[float, float, float] = (0.0, 0.0, 0.0),
        segs: int = 24,
    ) -> None:
        bm = self.bms[mat_key]
        res = bmesh.ops.create_cone(
            bm,
            cap_ends=True,
            cap_tris=False,
            segments=segs,
            radius1=radius,
            radius2=radius * 0.94,
            depth=height,
        )
        verts = res["verts"]
        rot_m = Euler([math.radians(a) for a in rot_deg], "XYZ").to_matrix().to_4x4()
        bmesh.ops.transform(bm, matrix=Matrix.Translation(loc) @ rot_m, verts=verts)

    def flush(self, collection: bpy.types.Collection) -> None:
        for key, bm in self.bms.items():
            if len(bm.verts) == 0:
                bm.free()
                continue
            mesh = bpy.data.meshes.new(f"Table_{key}")
            bm.to_mesh(mesh)
            bm.free()
            for poly in mesh.polygons:
                poly.use_smooth = False
            obj = bpy.data.objects.new(f"Table_{key}", mesh)
            obj.data.materials.append(self.mats[key])
            collection.objects.link(obj)


def add_table_year(scene: bpy.types.Scene, text: str, x: float, y: float, z: float, mat: bpy.types.Material, size: float = 0.28) -> None:
    fc = bpy.data.curves.new(type="FONT", name=f"TblYr_{text}_{x:.1f}")
    fc.body = text
    fc.align_x = "CENTER"
    fc.align_y = "CENTER"
    fc.size = size
    fc.space_character = 1.15
    fc.extrude = 0.005
    obj = bpy.data.objects.new(f"TblYr_{text}_{x:.1f}", fc)
    obj.location = (x, y, z)
    # Orient facing -X/+Y toward the forward-gliding camera along +X!
    obj.rotation_euler = (0.0, 0.0, math.radians(-90.0))
    obj.data.materials.append(mat)
    scene.collection.objects.link(obj)


def build_exhibition_table():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene

    # Authentic BlackStory warm archival table palette (sibling to nolan-wells & black-in-politics)
    mats = {
        "studio_ground": make_mat("StudioGround", "#F3EDE2", roughness=0.95, specular=0.04, grain_scale=6.0, bump_strength=0.006),
        "table_top": make_mat("TableTop", "#EAE1D3", roughness=0.90, specular=0.06, grain_scale=12.0, bump_strength=0.015),
        "table_recess": make_mat("TableRecess", "#D1C5B2", roughness=0.93, specular=0.04, grain_scale=14.0, bump_strength=0.018),
        "recess_rib": make_mat("RecessRib", "#BFB29E", roughness=0.92, specular=0.04, grain_scale=16.0, bump_strength=0.012),
        "iron_channel": make_mat("IronChannel", "#2B2723", roughness=0.86, specular=0.14, grain_scale=18.0, bump_strength=0.022),
        "iron_plate": make_mat("IronPlate", "#1B1816", roughness=0.72, metallic=0.18, specular=0.22, grain_scale=22.0, bump_strength=0.024),
        "iron_prior": make_mat("IronPrior", "#4F4840", roughness=0.82, specular=0.14, grain_scale=20.0, bump_strength=0.02),
        "copper": make_mat("Copper", "#9C4B23", roughness=0.36, metallic=0.74, specular=0.44, grain_scale=36.0, bump_strength=0.008),
        "brass_seal": make_mat("BrassSeal", "#B86634", roughness=0.32, metallic=0.80, specular=0.48, grain_scale=36.0, bump_strength=0.006),
        "parchment": make_mat("Parchment", "#FAF6EE", roughness=0.92, specular=0.05, grain_scale=24.0, bump_strength=0.012),
        "vellum": make_mat("Vellum", "#F6EFE2", roughness=0.88, specular=0.06, grain_scale=28.0, bump_strength=0.010),
        "page_block": make_mat("PageBlock", "#F2E9D9", roughness=0.93, specular=0.04, grain_scale=40.0, bump_strength=0.016),
        "ink": make_mat("Ink", "#272420", roughness=0.88, specular=0.08, grain_scale=22.0, bump_strength=0.014),
        "ink_faint": make_mat("InkFaint", "#B8AD9B", roughness=0.92, specular=0.04, grain_scale=22.0, bump_strength=0.01),
        # Hardcover law bindings (Archival Bank-Teal for Advances; Deep Oxblood for Structural Harms)
        "bind_const": make_mat("BindConst", "#22524A", roughness=0.82, specular=0.12, grain_scale=24.0, bump_strength=0.020),
        "bind_stat": make_mat("BindStat", "#3C6E66", roughness=0.84, specular=0.10, grain_scale=24.0, bump_strength=0.018),
        "bind_harm_const": make_mat("BindHarmConst", "#74211A", roughness=0.84, specular=0.12, grain_scale=24.0, bump_strength=0.022),
        "bind_harm_stat": make_mat("BindHarmStat", "#94352A", roughness=0.86, specular=0.10, grain_scale=24.0, bump_strength=0.020),
        "slip_harm": make_mat("SlipHarm", "#EEDBD4", roughness=0.90, specular=0.05, grain_scale=28.0, bump_strength=0.010),
        "slip_adv": make_mat("SlipAdv", "#E4ECE9", roughness=0.90, specular=0.05, grain_scale=28.0, bump_strength=0.010),
        "mixed_strip": make_mat("MixedStrip", "#A85E2F", roughness=0.82, specular=0.12, grain_scale=26.0, bump_strength=0.014),
    }

    b = TableBuilder(mats)

    n = len(PRESIDENTS)  # 45
    step_x = 2.45
    total_x = n * step_x
    cx = (n - 1) * step_x * 0.5

    # Infinite archival studio table floor
    b.box("studio_ground", (cx, 0.0, -0.50), (total_x + 120.0, 80.0, 0.60), bevel=0.0)

    # Raised Exhibition Table Deck (split so the North side of Jim Crow 1877-1933 is physically carved into a recessed void!)
    # Y layout:
    #   North Advance Shelf: y in [+0.45 .. +3.65]
    #   Central Copper Timeline Rail + Portrait Plaques: y in [-0.45 .. +0.45]
    #   South Harm Shelf: y in [-2.65 .. -0.45]
    #   Front Enslavement Iron Ledger Channel: y in [-3.55 .. -2.65]

    # Base sub-floor underneath the entire exhibition table (forms the floor of carved recesses!)
    b.box("table_recess", (cx, 0.05, -0.14), (total_x + 3.6, 7.6, 0.14), bevel=0.015)

    # Central spine & South shelf (continuous across all 237 years)
    b.box("table_top", (cx, -1.15, 0.0), (total_x + 3.4, 3.20, 0.20), bevel=0.018)
    # Front rim apron south of enslavement channel
    b.box("table_top", (cx, -3.55, 0.0), (total_x + 3.4, 0.34, 0.20), bevel=0.015)

    # North Advance Shelf — split around the CARVED 55-YEAR JIM CROW VOID (indices 19..29)!
    jc_x0 = (19 - 0.48) * step_x
    jc_x1 = (30 - 0.48) * step_x
    left_end = -0.5 * step_x - 1.7
    right_end = (n - 0.5) * step_x + 1.7

    # North shelf: 1789..1877 (left of Jim Crow void)
    l_w = jc_x0 - left_end
    b.box("table_top", (left_end + l_w * 0.5, 2.05, 0.0), (l_w, 3.20, 0.20), bevel=0.018)
    # North shelf: 1933..Present (right of Jim Crow void)
    r_w = right_end - jc_x1
    b.box("table_top", (jc_x1 + r_w * 0.5, 2.05, 0.0), (r_w, 3.20, 0.20), bevel=0.018)
    # Thin rear rim framing the Jim Crow carved trough cleanly
    b.box("table_top", ((jc_x0 + jc_x1) * 0.5, 3.50, 0.0), (jc_x1 - jc_x0 + 0.08, 0.30, 0.20), bevel=0.015)
    # Carved timeline ribs along the floor of the 55-year Jim Crow void (just like nolan-wells 6.5h silence!)
    for idx_jc in range(19, 30):
        rx = idx_jc * step_x
        b.box("recess_rib", (rx, 1.92, -0.055), (0.045, 2.72, 0.03), bevel=0.004)

    # Continuous recessed Enslavement Ledger Channel along the front edge (y = -3.05) — ONLY from 1789 through Reconstruction!
    # Visually breaks & ends at 1865 / 1877 so you see the institutional foundation physically terminate!
    enslave_end_x = 18.45 * step_x
    enslave_start_x = -0.55 * step_x
    ew = enslave_end_x - enslave_start_x
    b.box("iron_channel", (enslave_start_x + ew * 0.5, -3.05, -0.045), (ew, 0.66, 0.09), bevel=0.01)
    # Post-1877 front edge is clean, uninterrupted limestone table!
    post_w = right_end - enslave_end_x
    b.box("table_top", (enslave_end_x + post_w * 0.5, -3.05, 0.0), (post_w, 0.70, 0.20), bevel=0.015)

    # Central brushed-copper Timeline Rail running all 237 years (y = 0.0, z = 0.115)
    b.box("copper", (cx, 0.0, 0.112), (total_x + 2.6, 0.11, 0.035), bevel=0.008)

    # Major historical era expansion bars (brushed copper transverse thresholds across the entire table!)
    # 15: Lincoln 1861, 16: 1865 13th Amendment / Emancipation Rupture, 19: 1877 Jim Crow drop, 30: 1933 Modern, 34: 1964 Civil Rights
    for idx_div, width_bar in ((15, 0.08), (19, 0.08), (30, 0.08), (34, 0.055)):
        dx = (idx_div - 0.5) * step_x
        b.box("copper", (dx, 0.0, 0.118), (width_bar, 7.25, 0.042), bevel=0.008)
    # 1865 Abolition / 13th Amendment copper break cutting cleanly across the Enslavement Channel after Lincoln!
    break_1865_x = 15.5 * step_x
    b.box("copper", (break_1865_x, -3.05, 0.06), (0.11, 0.86, 0.16), bevel=0.01)

    # Helper: draw a physical Bound Hardcover Law Volume (Constitutional or Statutory)
    def add_bound_volume(
        x: float,
        y: float,
        z_base: float,
        cover_mat: str,
        thickness: float,
        is_constitutional: bool,
        is_harm: bool,
        yaw_deg: float = 0.0,
    ) -> None:
        w = 0.62
        d = 0.92
        # Bottom cover board
        b.box(cover_mat, (x, y, z_base + 0.018), (w, d, 0.036), (0, 0, yaw_deg), bevel=0.006)
        # Cream archival page block inset slightly inside covers
        b.box("page_block", (x + 0.01, y, z_base + 0.036 + thickness * 0.5), (w - 0.05, d - 0.06, thickness), (0, 0, yaw_deg), bevel=0.004)
        # Top cover board
        top_z = z_base + 0.036 + thickness + 0.018
        b.box(cover_mat, (x, y, top_z), (w, d, 0.036), (0, 0, yaw_deg), bevel=0.006)
        # Spine rib facing the rail
        b.box(cover_mat, (x - w * 0.48, y, z_base + 0.036 + thickness * 0.5), (0.045, d, thickness + 0.072), (0, 0, yaw_deg), bevel=0.006)
        # Visual storytelling emblem on top cover:
        if is_harm:
            # Dark charcoal redaction band stamped across harm law volumes
            b.box("ink", (x, y, top_z + 0.022), (w * 0.72, 0.15, 0.012), (0, 0, yaw_deg), bevel=0.002)
        if is_constitutional:
            # Round cast-brass/copper constitutional seal medallion!
            b.disc("brass_seal", (x + 0.08, y - 0.22, top_z + 0.026), 0.115, 0.022)
            # Subtle brass corner lock pinning volume permanently to the timeline rail
            lock_y = y - d * 0.52 if y > 0 else y + d * 0.52
            b.box("copper", (x, lock_y, z_base + 0.035), (0.14, 0.14, 0.07), (0, 0, 0), bevel=0.008)

    # Helper: draw a thin, loose, angled Executive Order slip with a copper corner clip (unseated!)
    def add_executive_slip(
        x: float,
        y: float,
        z_base: float,
        is_harm: bool,
        yaw_deg: float,
    ) -> None:
        slip_mat = "slip_harm" if is_harm else "slip_adv"
        band_mat = "bind_harm_stat" if is_harm else "bind_stat"
        w = 0.52
        d = 0.74
        # Paper-thin sheet
        b.box(slip_mat, (x, y, z_base + 0.014), (w, d, 0.024), (0, 0, yaw_deg), bevel=0.003)
        # Header ruling + 2 faint text lines like nolan-wells archival slips!
        rad = math.radians(yaw_deg)
        ca, sa = math.cos(rad), math.sin(rad)

        def off(lx, ly):
            return (x + lx * ca - ly * sa, y + lx * sa + ly * ca)

        hx, hy = off(0.0, 0.22)
        b.box(band_mat, (hx, hy, z_base + 0.029), (w * 0.74, 0.08, 0.008), (0, 0, yaw_deg), bevel=0.001)
        for ly_line, lw in ((0.06, 0.68), (-0.06, 0.58), (-0.18, 0.46)):
            lx, ly = off(0.0, ly_line)
            b.box("ink_faint", (lx, ly, z_base + 0.028), (w * lw, 0.036, 0.005), (0, 0, yaw_deg), bevel=0.0)
        # Tiny copper corner clip pinning the loose slip (visibly removable!)
        cx_c, cy_c = off(-0.18, 0.30)
        b.box("copper", (cx_c, cy_c, z_base + 0.034), (0.06, 0.13, 0.018), (0, 0, yaw_deg + 14.0), bevel=0.003)

    # Populate all 45 President Stations along the exhibition table!
    for i, p in enumerate(PRESIDENTS):
        pm = PRES_META[i]
        x = i * step_x
        is_jc = 19 <= i <= 29
        north_z = -0.07 if is_jc else 0.10
        south_z = 0.10

        # ---- 1. STATION MARKER & TILTED ARCHIVAL PORTRAIT EASEL ON THE RAIL ----
        # Brass node on the rail
        b.disc("copper", (x, 0.0, 0.132), 0.095, 0.028)
        # Subtle cast-copper inauguration year right beside the rail (readable as camera glides forward!)
        yr_txt = str(pm["startYear"])
        if p["slug"] == "donald-trump":
            yr_txt = "2017/25"
        add_table_year(scene, yr_txt, x - 0.52, -0.34, 0.106, mats["ink"], size=0.22)

        # Tilted museum portrait stand sitting right on the rail axis (angled gently toward incoming camera!)
        # Gives every single president a recognizable human presence on the table!
        stand_x = x - 0.15
        stand_y = 0.0
        # Dark wooden/ink easel base
        b.box("ink", (stand_x, stand_y, 0.135), (0.14, 0.66, 0.055), bevel=0.008)
        # Angled archival portrait plaque (dark ink border + parchment mat + inner portrait window)
        # Tilted back slightly so the forward-looking camera sees each portrait frame clearly!
        b.box("ink", (stand_x, stand_y, 0.44), (0.045, 0.62, 0.68), rot_deg=(0.0, -18.0, 0.0), bevel=0.008)
        b.box("parchment", (stand_x - 0.024, stand_y, 0.445), (0.016, 0.54, 0.60), rot_deg=(0.0, -18.0, 0.0), bevel=0.004)
        # Subtle copper top accent bar on landmark presidencies (Lincoln, Grant, LBJ, Obama)
        if p["structuralAdv"] >= 15.0:
            b.box("copper", (stand_x - 0.09, stand_y, 0.77), (0.055, 0.62, 0.032), rot_deg=(0.0, -18.0, 0.0), bevel=0.004)

        # ---- 2. ENSLAVEMENT IRON LEDGER PLATES (Front channel, 1789-1865 & prior) ----
        eflag = p["enslavementFlag"]
        if eflag == "enslaved_in_office":
            b.box("iron_plate", (x, -3.05, 0.035), (step_x * 0.84, 0.56, 0.14), bevel=0.012)
            # Copper rivet nails anchoring the heavy iron ledger plate
            b.disc("copper", (x - 0.72, -3.05, 0.11), 0.035, 0.016)
            b.disc("copper", (x + 0.72, -3.05, 0.11), 0.035, 0.016)
        elif eflag == "enslaved_before_office":
            b.box("iron_prior", (x, -3.05, 0.005), (step_x * 0.82, 0.52, 0.08), bevel=0.01)

        # ---- 3. SEPARATE ACTS BY SIDE (ADVANCE NORTH vs HARM SOUTH) & DURABILITY (BOUND vs LOOSE SLIP) ----
        adv_bound = []
        adv_exec = []
        harm_bound = []
        harm_exec = []
        mixed_acts = []

        for cell in p["cells"]:
            st = cell["state"]
            if not isinstance(st, (int, float)):
                continue
            tier = cell["tier"] or "executive_admin"
            if st == 0:
                mixed_acts.append((st, tier))
            elif st > 0:
                if tier in ("constitutional", "statutory_judicial"):
                    adv_bound.append((st, tier))
                else:
                    adv_exec.append((st, tier))
            else:
                if tier in ("constitutional", "statutory_judicial"):
                    harm_bound.append((abs(st), tier))
                else:
                    harm_exec.append((abs(st), tier))

        # Place Bound Advance Volumes LOCKED SQUARELY onto North Rail (y = +1.05 .. +1.95)
        # Stack up to 3 volumes per pile, or 2 side-by-side piles for massive legislative presidencies (LBJ!)
        if adv_bound:
            # Sort Constitutional first (bottom/front of stack)
            adv_bound.sort(key=lambda t: 0 if t[1] == "constitutional" else 1)
            for k, (mag, tier) in enumerate(adv_bound):
                pile = k // 3
                layer = k % 3
                vx = x + (0.36 if pile == 0 else -0.36) if len(adv_bound) > 3 else x + 0.28
                vy = 1.12 + (0.04 * pile)
                thick = 0.11 if tier == "constitutional" else 0.075
                vz = north_z + layer * 0.165
                cov = "bind_const" if tier == "constitutional" else "bind_stat"
                add_bound_volume(
                    vx,
                    vy,
                    vz,
                    cov,
                    thick,
                    is_constitutional=(tier == "constitutional"),
                    is_harm=False,
                    yaw_deg=(layer * 2.5 - 2.0),
                )

        # Place Loose Reversible Executive Advance Slips ASKEW further back on North Shelf (y = +2.35 .. +2.95)
        if adv_exec:
            for k, (mag, tier) in enumerate(adv_exec[:5]):
                sx = x + (k - (min(len(adv_exec), 5) - 1) * 0.5) * 0.34 + 0.18
                sy = 2.48 + (k % 2) * 0.36
                sz = north_z + k * 0.032
                yaw = -16.0 + k * 9.5
                add_executive_slip(sx, sy, sz, is_harm=False, yaw_deg=yaw)

        # Place Bound Structural Harm Volumes LOCKED onto South Rail (y = -1.18)
        if harm_bound:
            harm_bound.sort(key=lambda t: 0 if t[1] == "constitutional" else 1)
            for k, (mag, tier) in enumerate(harm_bound):
                pile = k // 3
                layer = k % 3
                vx = x + (0.36 if pile == 0 else -0.36) if len(harm_bound) > 3 else x + 0.28
                vy = -1.18
                thick = 0.115 if tier == "constitutional" else 0.08
                vz = south_z + layer * 0.17
                cov = "bind_harm_const" if tier == "constitutional" else "bind_harm_stat"
                add_bound_volume(
                    vx,
                    vy,
                    vz,
                    cov,
                    thick,
                    is_constitutional=(tier == "constitutional"),
                    is_harm=True,
                    yaw_deg=-(layer * 2.5 - 1.5),
                )

        # Place Loose Reversible Executive Harm Slips ASKEW on outer South Shelf (y = -2.10)
        if harm_exec:
            for k, (mag, tier) in enumerate(harm_exec[:4]):
                sx = x + (k - (min(len(harm_exec), 4) - 1) * 0.5) * 0.34 + 0.18
                sy = -2.14 - (k % 2) * 0.18
                sz = south_z + k * 0.030
                yaw = 14.0 - k * 8.5
                add_executive_slip(sx, sy, sz, is_harm=True, yaw_deg=yaw)

        # Mixed act folio sitting quietly straddling near the rail
        if mixed_acts:
            mx = x + 0.85
            b.box("parchment", (mx, 0.52, north_z + 0.02), (0.38, 0.50, 0.035), (0, 0, 5.0), bevel=0.004)
            b.box("mixed_strip", (mx, 0.52, north_z + 0.042), (0.30, 0.09, 0.01), (0, 0, 5.0), bevel=0.002)

    b.flush(scene.collection)

    # Warm sunlit archival museum lighting (matches black-in-politics & nolan-wells!)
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
    fill_d.energy = 0.60
    fill_d.angle = math.radians(52.0)
    fill_d.color = srgb_to_linear("#E4EDF8")[:3]
    fill_o = bpy.data.objects.new("NorthFill", fill_d)
    fill_o.rotation_euler = (math.radians(58), math.radians(-22), math.radians(135))
    scene.collection.objects.link(fill_o)

    return scene, step_x


def make_cam(scene: bpy.types.Scene, lens: float = 42.0) -> bpy.types.Object:
    cd = bpy.data.cameras.new("TableCam")
    cd.type = "PERSP"
    cd.lens = lens
    cd.sensor_width = 36.0
    cd.clip_start = 0.1
    cd.clip_end = 400.0
    co = bpy.data.objects.new("TableCam", cd)
    scene.collection.objects.link(co)
    scene.camera = co
    return co


def aim(cam: bpy.types.Object, loc: tuple[float, float, float], tgt: tuple[float, float, float]) -> None:
    cam.location = Vector(loc)
    cam.rotation_euler = (Vector(tgt) - cam.location).to_track_quat("-Z", "Y").to_euler()


def render_three_proof_stations() -> None:
    scene, step_x = build_exhibition_table()
    configure_cycles(scene, 1600, 900, samples=56)
    cam = make_cam(scene, lens=44.0)

    # Low-angle museum table tracking shots looking forward along +X through time!
    shots = [
        # 1. Founding & Slavery (1789 Washington -> Jefferson -> Jackson):
        #    Iron enslavement channel along front rim, bound oxblood harm volumes on south, bare parchment on north!
        (
            "table-01-founding-1789.png",
            (-4.8, -5.8, 4.4),
            (4.8, -0.35, 0.25),
        ),
        # 2. Civil War & Reconstruction -> Carved 55-Year Jim Crow Void (1861 Lincoln -> 1865 Copper Break -> Andrew Johnson -> Grant -> Jim Crow Trough!):
        (
            "table-02-reconstruction-to-jimcrow.png",
            (13.2 * step_x, -6.2, 4.7),
            (18.6 * step_x, 0.20, 0.20),
        ),
        # 3. Civil Rights Bedrock (1964 LBJ's monumental sealed statutory volumes) vs Modern Executive Whiplash (Obama/Biden/Trump loose copper-clipped slips)!
        (
            "table-03-civil-rights-to-modern.png",
            (32.0 * step_x, -6.4, 4.7),
            (38.2 * step_x, 0.35, 0.25),
        ),
    ]

    for fname, loc, tgt in shots:
        aim(cam, loc, tgt)
        scene.render.filepath = str(OUT_DIR / fname)
        bpy.ops.render.render(write_still=True)

    print("Rendered 3 Archival Exhibition Table proof shots to", OUT_DIR)


if __name__ == "__main__":
    render_three_proof_stations()
