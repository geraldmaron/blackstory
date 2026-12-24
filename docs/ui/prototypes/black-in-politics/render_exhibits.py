"""Blender 5.3.1. Four 3-beat progressive architectural exhibits for "Black in Politics".

Uses BlackStory's house flat-matte Cycles pipeline (bs_blender_kit.py) to render 12 text-free
1280x720 frames + projected anchor JSON (`out/exhibits_beats.json`):
  - Exhibit 1 (`ex1-beat-1..3.png`): 157 Years of Black Americans in Congress (1870-2027)
    + 100-tile Senate tray (7 vs. 14.5% population bar) + 50-tile Governors tray (5 concurrent)
  - Exhibit 2 (`ex2-beat-1..3.png`): Who Holds the Pen Behind Congress (2025-2026 Senior Staff)
    House 6.2% (77/1,244) | Senate Staff Directors (1/19 Dem, 0/17 Rep) | Senate Top Staff (1/48, 1/40)
  - Exhibit 3 (`ex3-beat-1..3.png`): How Black Voters Moved Between the Two Parties (1936-2026)
    + Nov 3, 2026 GOP Paradox (House 4->0, FL Governor +1, Senate 1)
  - Exhibit 4 (`ex4-beat-1..3.png`): Milestones Above, Balance Sheets Underneath (1960-2026)
    MS Voting 6.7%->59.8% & Shelby 2013 | Homeownership 1960 vs Q3 2026 | Fed 2025 SCF Wealth (9-to-1)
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
CONGRESS_DATA = json.loads((ROOT / "congress_counts.json").read_text())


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
    palette["recess_wall"] = "AEA493"
    palette["card"] = "FAF6EE"
    palette["white_bar"] = "DCD4C6"
    palette["tile_flat"] = "DCD4C6"
    palette["tile_ghost"] = "E9E2D6"
    palette["tile_dark"] = "3A3630"
    palette["copper_hi"] = "984824"
    palette["copper_soft"] = "C8855E"
    palette["bank_hi"] = "50716F"
    palette["bank_soft"] = "8AA5A2"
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


# ==============================================================================
# EXHIBIT 1: 157 Years of Black Americans in Congress (1870-2027) + Statewide Trays
# ==============================================================================
def render_ex1():
    scene, cam, mats = new_scene(1280, 720, samples=24)
    box("Table", (70.0, 50.0, 0.20), (0.0, 0.0, -0.35), mats["table"])

    # Upper main timeline tablet: 80 Congresses (41st..120th) across x in [-6.8, 6.8], y in [0.6, 2.7]
    # Split tablet around the 28-year carved void (57th..70th Congresses, indices 16..29)
    n = len(CONGRESS_DATA)  # 80
    x0 = -6.45
    dx = 12.9 / (n - 1)

    void_x_start = x0 + 16 * dx - dx * 0.45
    void_x_end = x0 + 29 * dx + dx * 0.45
    void_w = void_x_end - void_x_start
    void_cx = (void_x_start + void_x_end) / 2.0

    # Floor under void
    box("VoidFloor", (14.2, 2.3, 0.14), (0.0, 1.65, -0.18), mats["recess"])
    # Left tablet (41st..56th)
    left_w = void_x_start - (-7.1)
    box("TabL", (left_w, 2.3, 0.36), (-7.1 + left_w / 2.0, 1.65, 0.04), mats["tablet"])
    # Right tablet (71st..120th)
    right_w = 7.1 - void_x_end
    box("TabR", (right_w, 2.3, 0.36), (void_x_end + right_w / 2.0, 1.65, 0.04), mats["tablet"])
    # Thin front/back rims enclosing the carved 28-year void
    box("VoidRimBack", (void_w, 0.28, 0.36), (void_cx, 2.66, 0.04), mats["tablet"])
    box("VoidRimFront", (void_w, 0.28, 0.36), (void_cx, 0.64, 0.04), mats["tablet"])

    # Groove marks inside the 14-Congress void
    for idx in range(16, 30):
        gx = x0 + idx * dx
        box(f"VoidMark_{idx}", (0.025, 1.45, 0.015), (gx, 1.65, -0.10), mats["recess_wall"])

    # Scale: 71 members = 2.65 units height
    scale_h = 2.65 / 71.0
    early_bars = []
    modern_bars = []
    modern_ghosts = []

    for idx, row in enumerate(CONGRESS_DATA):
        cx = x0 + idx * dx
        h_house = row["house"] * scale_h
        h_sen = row["senate"] * scale_h
        if row["total"] == 0:
            continue
        is_early = row["congress"] <= 56
        target_list = early_bars if is_early else modern_bars
        bar_w = dx * 0.72
        bar_d = 0.78
        base_z = 0.22

        if h_house > 0:
            mat_h = mats["bank_hi"] if row["congress"] in (41, 44, 56, 71, 89, 92) else mats["ink"]
            if row["congress"] == 120:
                mat_h = mats["ink"]
            target_list.append(
                box(f"H_{row['congress']}", (bar_w, bar_d, h_house), (cx, 1.65, base_z + h_house / 2.0), mat_h)
            )
        if h_sen > 0:
            target_list.append(
                box(
                    f"S_{row['congress']}",
                    (bar_w, bar_d, h_sen),
                    (cx, 1.65, base_z + h_house + h_sen / 2.0),
                    mats["copper_hi"],
                )
            )
        if not is_early:
            modern_ghosts.append(
                box(f"G_{row['congress']}", (bar_w, bar_d, 0.04), (cx, 1.65, base_z + 0.02), mats["tile_ghost"])
            )

    # Front Left Tray: 100-tile U.S. Senate Chamber (7 copper vs 14.5% population line)
    sen_cx, sen_cy = -3.65, -1.65
    box("SenTray", (4.5, 2.7, 0.18), (sen_cx, sen_cy, -0.15), mats["tablet"])
    sen_active = []
    sen_ghost = []
    # 20 cols x 5 rows = 100 tiles
    for r in range(5):
        for c in range(20):
            idx_t = r * 20 + c
            tx = sen_cx - 1.90 + c * 0.20
            ty = sen_cy + 0.80 - r * 0.40
            is_black = idx_t < 7
            # Active state
            if is_black:
                sen_active.append(box(f"SenTileA_{idx_t}", (0.15, 0.30, 0.34), (tx, ty, 0.11), mats["copper_hi"]))
            else:
                sen_active.append(box(f"SenTileA_{idx_t}", (0.15, 0.30, 0.06), (tx, ty, -0.03), mats["tile_flat"]))
            # Ghost state
            sen_ghost.append(box(f"SenTileG_{idx_t}", (0.15, 0.30, 0.04), (tx, ty, -0.04), mats["tile_ghost"]))

    # Thin ink benchmark bar at 14.5 seats (col 14.5 in row 0 -> vertical divider across row 0 / full tray marker)
    # Better: highlight 14.5% benchmark using a crisp ink rod across the 14.5th seat position on row 0!
    bench_x = sen_cx - 1.90 + 14.0 * 0.20
    sen_active.append(box("SenPopMarker", (0.045, 0.42, 0.38), (bench_x, sen_cy + 0.80, 0.13), mats["ink"]))

    # Front Right Tray: 50-tile U.S. Governors (5 concurrent in Jan 2027: 1 re-elected teal + 4 newly elected copper)
    gov_cx, gov_cy = 3.25, -1.65
    box("GovTray", (5.2, 2.7, 0.18), (gov_cx, gov_cy, -0.15), mats["tablet"])
    gov_active = []
    gov_ghost = []
    # 10 cols x 5 rows = 50 tiles
    for r in range(5):
        for c in range(10):
            idx_t = r * 10 + c
            tx = gov_cx - 2.025 + c * 0.45
            ty = gov_cy + 0.80 - r * 0.40
            if idx_t == 0:
                # Wes Moore (re-elected, MD)
                gov_active.append(box(f"GovTileA_{idx_t}", (0.36, 0.30, 0.36), (tx, ty, 0.12), mats["bank_hi"]))
            elif idx_t < 5:
                # Bottoms, Donalds, Ford, Crowley (newly elected Nov 3, 2026)
                gov_active.append(box(f"GovTileA_{idx_t}", (0.36, 0.30, 0.44), (tx, ty, 0.16), mats["copper_hi"]))
            else:
                gov_active.append(box(f"GovTileA_{idx_t}", (0.36, 0.30, 0.06), (tx, ty, -0.03), mats["tile_flat"]))
            gov_ghost.append(box(f"GovTileG_{idx_t}", (0.36, 0.30, 0.04), (tx, ty, -0.04), mats["tile_ghost"]))

    # Steady uncropped orthographic isometric view covering the whole diorama with breathing room
    set_ortho(cam, 15.8, (2.2, -13.2, 10.6), (0.0, 0.15, 0.45))

    anchors = {
        "recon": (x0 + 3 * dx, 1.65, 0.75),
        "void": (void_cx, 1.65, 0.10),
        "vra_1965": (x0 + 48 * dx, 1.65, 0.55),
        "peak_2027": (x0 + 79 * dx, 1.65, 2.95),
        "sen_tray": (sen_cx, sen_cy, 0.25),
        "gov_tray": (gov_cx, gov_cy, 0.25),
    }

    beats = []
    # Beat 1: Reconstruction & 28-year carved void active; modern ghosted; front trays ghosted
    set_vis(early_bars, True)
    set_vis(modern_bars, False)
    set_vis(modern_ghosts, True)
    set_vis(sen_active, False)
    set_vis(sen_ghost, True)
    set_vis(gov_active, False)
    set_vis(gov_ghost, True)
    scene.render.filepath = str(OUT / "ex1-beat-1.png")
    bpy.ops.render.render(write_still=True)
    beats.append({"id": "ex1-beat-1", "coords": project_pct(scene, cam, anchors)})

    # Beat 2: 1929-2027 congressional climb rises into place
    set_vis(modern_ghosts, False)
    set_vis(modern_bars, True)
    scene.render.filepath = str(OUT / "ex1-beat-2.png")
    bpy.ops.render.render(write_still=True)
    beats.append({"id": "ex1-beat-2", "coords": project_pct(scene, cam, anchors)})

    # Beat 3: Statewide bottleneck trays (7/100 Senate vs 14.5% pop, 5/50 Governors) light up
    set_vis(sen_ghost, False)
    set_vis(sen_active, True)
    set_vis(gov_ghost, False)
    set_vis(gov_active, True)
    scene.render.filepath = str(OUT / "ex1-beat-3.png")
    bpy.ops.render.render(write_still=True)
    beats.append({"id": "ex1-beat-3", "coords": project_pct(scene, cam, anchors)})
    return beats


# ==============================================================================
# EXHIBIT 2: Who Holds the Pen Behind Congress (Senior Staff 2025-2026)
# ==============================================================================
def render_ex2():
    scene, cam, mats = new_scene(1280, 720, samples=24)
    box("Table", (70.0, 50.0, 0.20), (0.0, 0.0, -0.10), mats["table"])

    # Tray 1 (Left): U.S. House Top Staff (6.2% Black -> 6.2 of 100-tile grid, 10x10)
    h_cx = -5.1
    box("HouseTray", (4.4, 4.4, 0.16), (h_cx, 0.0, 0.08), mats["tablet"])
    house_tiles = []
    for r in range(10):
        for c in range(10):
            idx = r * 10 + c
            tx = h_cx - 1.71 + c * 0.38
            ty = 1.71 - r * 0.38
            if idx < 6:
                house_tiles.append(box(f"HT_{idx}", (0.30, 0.30, 0.42), (tx, ty, 0.37), mats["copper_hi"]))
            else:
                house_tiles.append(box(f"HT_{idx}", (0.30, 0.30, 0.08), (tx, ty, 0.20), mats["tile_flat"]))

    # Tray 2 (Center): Senate Committee Staff Directors (36 committees: 19 Dem [1 Black] + 17 Rep [0 Black])
    sd_cx = 0.05
    box("SDTray", (4.4, 4.4, 0.16), (sd_cx, 0.0, 0.08), mats["tablet"])
    # Divider between Dem (left half) and Rep (right half)
    box("SDDivider", (0.06, 3.8, 0.05), (sd_cx + 0.10, 0.0, 0.185), mats["ink"])
    sd_active = []
    sd_ghost = []
    # 19 Dem tiles: 4 cols x 5 rows minus 1 (left side)
    for i in range(19):
        r, c = divmod(i, 4)
        tx = sd_cx - 1.68 + c * 0.46
        ty = 1.50 - r * 0.72
        if i == 0:
            sd_active.append(box(f"SDD_{i}", (0.36, 0.54, 0.56), (tx, ty, 0.44), mats["copper_hi"]))
        else:
            sd_active.append(box(f"SDD_{i}", (0.36, 0.54, 0.08), (tx, ty, 0.20), mats["bank_soft"]))
        sd_ghost.append(box(f"SDDG_{i}", (0.36, 0.54, 0.04), (tx, ty, 0.18), mats["tile_ghost"]))
    # 17 Rep tiles: 4 cols x 5 rows minus 3 (right side) — ZERO raised!
    for i in range(17):
        r, c = divmod(i, 4)
        tx = sd_cx + 0.46 + c * 0.46
        ty = 1.50 - r * 0.72
        sd_active.append(box(f"SDR_{i}", (0.36, 0.54, 0.08), (tx, ty, 0.20), mats["tile_flat"]))
        sd_ghost.append(box(f"SDRG_{i}", (0.36, 0.54, 0.04), (tx, ty, 0.18), mats["tile_ghost"]))

    # Tray 3 (Right): Senate Committee Other Top Staff (88 roles: 48 Dem [1 Black] + 40 Rep [1 Black])
    ts_cx = 5.2
    box("TSTray", (4.5, 4.4, 0.16), (ts_cx, 0.0, 0.08), mats["tablet"])
    box("TSDivider", (0.06, 3.8, 0.05), (ts_cx + 0.15, 0.0, 0.185), mats["ink"])
    ts_active = []
    ts_ghost = []
    # 48 Dem tiles: 6 cols x 8 rows (left)
    for i in range(48):
        r, c = divmod(i, 6)
        tx = ts_cx - 1.88 + c * 0.34
        ty = 1.62 - r * 0.46
        if i == 0:
            ts_active.append(box(f"TSD_{i}", (0.26, 0.36, 0.56), (tx, ty, 0.44), mats["copper_hi"]))
        else:
            ts_active.append(box(f"TSD_{i}", (0.26, 0.36, 0.08), (tx, ty, 0.20), mats["bank_soft"]))
        ts_ghost.append(box(f"TSDG_{i}", (0.26, 0.36, 0.04), (tx, ty, 0.18), mats["tile_ghost"]))
    # 40 Rep tiles: 5 cols x 8 rows (right)
    for i in range(40):
        r, c = divmod(i, 5)
        tx = ts_cx + 0.48 + c * 0.34
        ty = 1.62 - r * 0.46
        if i == 0:
            ts_active.append(box(f"TSR_{i}", (0.26, 0.36, 0.56), (tx, ty, 0.44), mats["copper_hi"]))
        else:
            ts_active.append(box(f"TSR_{i}", (0.26, 0.36, 0.08), (tx, ty, 0.20), mats["tile_flat"]))
        ts_ghost.append(box(f"TSRG_{i}", (0.26, 0.36, 0.04), (tx, ty, 0.18), mats["tile_ghost"]))

    set_ortho(cam, 15.8, (1.6, -11.5, 11.2), (0.05, 0.0, 0.25))
    anchors = {
        "house": (h_cx, 0.0, 0.35),
        "sd": (sd_cx, 0.0, 0.35),
        "ts": (ts_cx, 0.0, 0.35),
    }

    beats = []
    # Beat 1: House active; Senate ghosted
    set_vis(sd_active, False)
    set_vis(sd_ghost, True)
    set_vis(ts_active, False)
    set_vis(ts_ghost, True)
    scene.render.filepath = str(OUT / "ex2-beat-1.png")
    bpy.ops.render.render(write_still=True)
    beats.append({"id": "ex2-beat-1", "coords": project_pct(scene, cam, anchors)})

    # Beat 2: Senate Staff Directors active
    set_vis(sd_ghost, False)
    set_vis(sd_active, True)
    scene.render.filepath = str(OUT / "ex2-beat-2.png")
    bpy.ops.render.render(write_still=True)
    beats.append({"id": "ex2-beat-2", "coords": project_pct(scene, cam, anchors)})

    # Beat 3: All 3 trays active
    set_vis(ts_ghost, False)
    set_vis(ts_active, True)
    scene.render.filepath = str(OUT / "ex2-beat-3.png")
    bpy.ops.render.render(write_still=True)
    beats.append({"id": "ex2-beat-3", "coords": project_pct(scene, cam, anchors)})
    return beats


# ==============================================================================
# EXHIBIT 3: How Black Voters Moved Between Parties (1936-2026) + 2026 GOP Paradox
# ==============================================================================
def render_ex3():
    scene, cam, mats = new_scene(1280, 720, samples=24)
    box("Table", (70.0, 50.0, 0.20), (0.0, 0.0, -0.10), mats["table"])

    # Scale: 100% = 3.1 units
    sc = 3.1

    # Left & Center Plinth: Verified Historical Vote Shares (1936-2026)
    # 7 chronological stops on x in [-6.0, 2.2]
    box("VotePad", (9.8, 3.0, 0.16), (-1.9, 0.0, 0.08), mats["tablet"])

    # Each stop: (x, dem_pct or None, rep_pct or None, beat_group)
    stops = [
        (-5.85, 0.71, None, 1),   # 1936 FDR 71%
        (-4.55, 0.77, None, 1),   # 1948 Truman 77%
        (-3.25, None, 0.39, 1),   # 1956 Ike 39% GOP
        (-1.95, None, 0.32, 1),   # 1960 Nixon 32% GOP
        (-0.65, 0.94, 0.06, 2),   # 1964 LBJ 94% / Goldwater ~6% -> plot 94% D (keep verified 94%!)
        (0.65, 0.83, 0.15, 2),    # 2024 Harris 83% / Trump 15% (vs 6% '16, 8% '20)
        (1.95, 0.92, None, 3),    # 2026 AP Voter Poll: 92-93% Black women, 85% Black men (show twin Dem bars!)
    ]

    b1_objs, b2_objs, b3_objs = [], [], []
    b2_ghost, b3_ghost = [], []

    for i, (sx, dp, rp, grp) in enumerate(stops):
        if i == 6:
            # 2026 twin Dem bars: 85% Black men (front-left), 92.5% Black women (back-right)
            hm = 0.85 * sc
            hw = 0.925 * sc
            b3_objs.append(box("V26_Men", (0.48, 0.82, hm), (sx - 0.28, -0.15, 0.16 + hm / 2), mats["bank_soft"]))
            b3_objs.append(box("V26_Wom", (0.48, 0.82, hw), (sx + 0.28, 0.15, 0.16 + hw / 2), mats["bank_hi"]))
            b3_ghost.append(box("V26_G", (1.02, 1.0, 0.04), (sx, 0.0, 0.18), mats["tile_ghost"]))
            continue

        if i == 4:
            # 1964 LBJ 94% — tall landmark column
            h = 0.94 * sc
            b2_objs.append(box("V64_D", (0.86, 1.05, h), (sx, 0.0, 0.16 + h / 2), mats["bank_hi"]))
            b2_objs.append(box("V64_Cap", (0.86, 1.05, 0.07), (sx, 0.0, 0.16 + h + 0.035), mats["ink"]))
            b2_ghost.append(box("V64_G", (0.86, 1.05, 0.04), (sx, 0.0, 0.18), mats["tile_ghost"]))
            continue

        if i == 5:
            # 2024: Harris 83% (back/left teal) + Trump 15% (front/right copper)
            hd = 0.83 * sc
            hr = 0.15 * sc
            b2_objs.append(box("V24_D", (0.50, 0.85, hd), (sx - 0.26, 0.12, 0.16 + hd / 2), mats["bank_hi"]))
            b2_objs.append(box("V24_R", (0.46, 0.85, hr), (sx + 0.26, -0.15, 0.16 + hr / 2), mats["copper_hi"]))
            b2_ghost.append(box("V24_G", (1.0, 1.0, 0.04), (sx, 0.0, 0.18), mats["tile_ghost"]))
            continue

        # Beat 1 stops (1936, 1948, 1956, 1960)
        if dp is not None:
            h = dp * sc
            b1_objs.append(box(f"V_{i}_D", (0.82, 1.05, h), (sx, 0.0, 0.16 + h / 2), mats["bank_hi"]))
        if rp is not None:
            h = rp * sc
            b1_objs.append(box(f"V_{i}_R", (0.82, 1.05, h), (sx, 0.0, 0.16 + h / 2), mats["copper_hi"]))

    # Right Plinth (Beat 3): The Nov 3, 2026 GOP Paradox
    # 4 empty recessed slots for House GOP (4 -> 0), 1 dark ink column for Sen. Tim Scott, 1 copper tower for Gov.-elect Byron Donalds
    gx = 5.25
    box("GOPPad", (3.6, 3.0, 0.16), (gx, 0.0, 0.08), mats["tablet"])
    # 4 empty house slots (front row)
    for k in range(4):
        b3_objs.append(box(f"GOPHouseEmpty_{k}", (0.62, 0.62, 0.04), (gx - 1.12 + k * 0.74, -0.78, 0.18), mats["recess"]))
        b3_ghost.append(box(f"GOPHouseG_{k}", (0.62, 0.62, 0.03), (gx - 1.12 + k * 0.74, -0.78, 0.175), mats["tile_ghost"]))
    # Sen Tim Scott (1) & Gov Byron Donalds (1)
    b3_objs.append(box("GOPSenScott", (1.15, 1.05, 1.35), (gx - 0.78, 0.55, 0.16 + 0.675), mats["ink"]))
    b3_objs.append(box("GOPGovDonalds", (1.15, 1.05, 2.15), (gx + 0.78, 0.55, 0.16 + 1.075), mats["copper_hi"]))
    b3_ghost.append(box("GOPTopG", (2.7, 1.05, 0.04), (gx, 0.55, 0.18), mats["tile_ghost"]))

    set_ortho(cam, 15.6, (2.2, -13.2, 8.2), (0.2, 0.0, 1.05))
    anchors = {
        "b1": (-3.9, 0.0, 1.5),
        "b2": (0.0, 0.0, 2.2),
        "b3": (1.95, 0.0, 2.5),
        "gop": (gx, 0.0, 1.8),
    }

    beats = []
    # Beat 1
    set_vis(b1_objs, True)
    set_vis(b2_objs, False)
    set_vis(b2_ghost, True)
    set_vis(b3_objs, False)
    set_vis(b3_ghost, True)
    scene.render.filepath = str(OUT / "ex3-beat-1.png")
    bpy.ops.render.render(write_still=True)
    beats.append({"id": "ex3-beat-1", "coords": project_pct(scene, cam, anchors)})

    # Beat 2
    set_vis(b2_ghost, False)
    set_vis(b2_objs, True)
    scene.render.filepath = str(OUT / "ex3-beat-2.png")
    bpy.ops.render.render(write_still=True)
    beats.append({"id": "ex3-beat-2", "coords": project_pct(scene, cam, anchors)})

    # Beat 3
    set_vis(b3_ghost, False)
    set_vis(b3_objs, True)
    scene.render.filepath = str(OUT / "ex3-beat-3.png")
    bpy.ops.render.render(write_still=True)
    beats.append({"id": "ex3-beat-3", "coords": project_pct(scene, cam, anchors)})
    return beats


# ==============================================================================
# EXHIBIT 4: Milestones Above, Household Balance Sheets Underneath (1960-2026)
# ==============================================================================
def render_ex4():
    scene, cam, mats = new_scene(1280, 720, samples=24)
    box("Table", (70.0, 50.0, 0.20), (0.0, 0.0, -0.10), mats["table"])

    # Plinth 1 (Left): Voting Rights — MS Black Registration 6.7% (1964) -> 59.8% (1967) + 2013 Shelby Fracture
    v_cx = -5.1
    box("VotPad", (4.0, 3.0, 0.16), (v_cx, 0.0, 0.08), mats["tablet"])
    sc_pct = 3.2
    h64 = 0.067 * sc_pct
    h67 = 0.598 * sc_pct
    box("MS64", (0.95, 1.20, h64), (v_cx - 1.15, 0.0, 0.16 + h64 / 2), mats["ink"])
    box("MS67", (0.95, 1.20, h67), (v_cx + 0.05, 0.0, 0.16 + h67 / 2), mats["bank_hi"])
    # Shelby 2013 fracture slab (carved/stepped copper warning monolith)
    box("ShelbyBar", (0.55, 1.40, 0.42), (v_cx + 1.25, 0.0, 0.16 + 0.21), mats["copper_hi"])

    # Plinth 2 (Center): Homeownership — 1960 (38% vs 65%, 27-pt gap) vs Q3 2026 (44.4% vs 75.1%, 30.7-pt gap)
    h_cx = 0.0
    box("HomePad", (4.8, 3.0, 0.16), (h_cx, 0.0, 0.08), mats["tablet"])
    home_active = []
    home_ghost = []
    # 1960 pair
    h60_b, h60_w = 0.38 * sc_pct, 0.65 * sc_pct
    home_active.append(box("H60_B", (0.78, 1.10, h60_b), (h_cx - 1.60, 0.0, 0.16 + h60_b / 2), mats["bank_hi"]))
    home_active.append(box("H60_W", (0.78, 1.10, h60_w), (h_cx - 0.72, 0.0, 0.16 + h60_w / 2), mats["white_bar"]))
    # 27-pt copper gap bar sitting above 38%
    gap60 = h60_w - h60_b
    home_active.append(box("H60_Gap", (0.78, 0.18, gap60), (h_cx - 1.60, -0.46, 0.16 + h60_b + gap60 / 2), mats["copper_soft"]))

    # Q3 2026 pair
    h26_b, h26_w = 0.444 * sc_pct, 0.751 * sc_pct
    home_active.append(box("H26_B", (0.78, 1.10, h26_b), (h_cx + 0.72, 0.0, 0.16 + h26_b / 2), mats["bank_hi"]))
    home_active.append(box("H26_W", (0.78, 1.10, h26_w), (h_cx + 1.60, 0.0, 0.16 + h26_w / 2), mats["white_bar"]))
    # 30.7-pt copper gap bar sitting above 44.4%
    gap26 = h26_w - h26_b
    home_active.append(box("H26_Gap", (0.78, 0.22, gap26), (h_cx + 0.72, -0.46, 0.16 + h26_b + gap26 / 2), mats["copper_hi"]))

    for gx in (-1.60, -0.72, 0.72, 1.60):
        home_ghost.append(box(f"HG_{gx}", (0.78, 1.10, 0.04), (h_cx + gx, 0.0, 0.18), mats["tile_ghost"]))

    # Plinth 3 (Right): Federal Reserve 2025 SCF Median Net Worth (released Oct 9, 2026; 2025 dollars)
    # Scale: $350k = 3.25 units
    w_cx = 5.35
    box("WealthPad", (4.5, 3.0, 0.16), (w_cx, 0.0, 0.08), mats["tablet"])
    sc_w = 3.25 / 350.0
    wealth_active = []
    wealth_ghost = []

    # Black: $49.1k (2022) -> $36.8k (2025) (-25%, sole decline)
    hb25 = 36.8 * sc_w
    hb_loss = (49.1 - 36.8) * sc_w
    wealth_active.append(box("W_Black25", (1.05, 1.20, hb25), (w_cx - 1.35, 0.0, 0.16 + hb25 / 2), mats["ink"]))
    # Copper loss slab showing the missing $12.3k (-25%) directly above
    wealth_active.append(box("W_BlackLoss", (1.05, 0.24, hb_loss), (w_cx - 1.35, -0.48, 0.16 + hb25 + hb_loss / 2), mats["copper_hi"]))

    # Hispanic: $79.6k (+18% from $67.4k)
    hh25 = 79.6 * sc_w
    wealth_active.append(box("W_Hisp25", (1.05, 1.20, hh25), (w_cx, 0.0, 0.16 + hh25 / 2), mats["bank_soft"]))

    # White: $332.1k (+6% from $311.9k) — towers 9x over Black
    hw25 = 332.1 * sc_w
    wealth_active.append(box("W_White25", (1.05, 1.20, hw25), (w_cx + 1.35, 0.0, 0.16 + hw25 / 2), mats["white_bar"]))

    for wx in (-1.35, 0.0, 1.35):
        wealth_ghost.append(box(f"WG_{wx}", (1.05, 1.20, 0.04), (w_cx + wx, 0.0, 0.18), mats["tile_ghost"]))

    set_ortho(cam, 15.8, (4.2, -13.4, 8.6), (0.2, 0.0, 1.0))
    anchors = {
        "voting": (v_cx, 0.0, 1.8),
        "home": (h_cx, 0.0, 2.2),
        "wealth": (w_cx, 0.0, 2.6),
    }

    beats = []
    # Beat 1: Voting active
    set_vis(home_active, False)
    set_vis(home_ghost, True)
    set_vis(wealth_active, False)
    set_vis(wealth_ghost, True)
    scene.render.filepath = str(OUT / "ex4-beat-1.png")
    bpy.ops.render.render(write_still=True)
    beats.append({"id": "ex4-beat-1", "coords": project_pct(scene, cam, anchors)})

    # Beat 2: Homeownership rises
    set_vis(home_ghost, False)
    set_vis(home_active, True)
    scene.render.filepath = str(OUT / "ex4-beat-2.png")
    bpy.ops.render.render(write_still=True)
    beats.append({"id": "ex4-beat-2", "coords": project_pct(scene, cam, anchors)})

    # Beat 3: Wealth towers rise (9-to-1 ratio)
    set_vis(wealth_ghost, False)
    set_vis(wealth_active, True)
    scene.render.filepath = str(OUT / "ex4-beat-3.png")
    bpy.ops.render.render(write_still=True)
    beats.append({"id": "ex4-beat-3", "coords": project_pct(scene, cam, anchors)})
    return beats


if __name__ == "__main__":
    all_meta = {
        "ex1": render_ex1(),
        "ex2": render_ex2(),
        "ex3": render_ex3(),
        "ex4": render_ex4(),
    }
    (OUT / "exhibits_beats.json").write_text(json.dumps(all_meta, indent=2) + "\n")
    print("ALL_4_EXHIBITS_RENDERED")
