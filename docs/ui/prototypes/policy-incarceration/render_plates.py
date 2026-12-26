"""Blender 5.3.1 Cycles renderer: 3-beat Policy & Incarceration visual essay prototype.

Demonstrates BlackStory's four-lane evidence material grammar (`docs/ui/patterns-visual-essay.md`)
on verified T1 federal fixtures (`packages/ops-data/fixtures/reference-indicators/`) and exact
21 U.S.C. 841(b)(1) statutory thresholds:

  - out/beat-1-statute.png      : STATUTORY RULE lane (ruled brass/sand on blueprint plane)
                                  1986 Anti-Drug Abuse Act (100:1, 5g vs 500g) & 2010 Fair
                                  Sentencing Act (18:1, 28g vs 500g) 60-month triggers.
  - out/beat-2-enforcement.png  : OBSERVED lane (solid matte ink & copper, USSC FY2013-FY2025)
                                  Crack vs powder average sentence months + Black share of
                                  federal crack trafficking offenders (73% to 82.6%), with real
                                  recessed slots for unrecorded years (FY2015, FY2019).
  - out/beat-3-system-scale.png : OBSERVED + ARCHIVAL GAP RECESS + VINTAGE SEAM (BJS NCJ 125618
                                  & NCJ 310197) — State (405) vs Federal (54) adult rate scale,
                                  1926-1986 admission share, carved 1987-2009 archival gap,
                                  2012/2013 vintage seam, and 2013-2023 Black vs White rates.
  - out/beats.json              : Projected 2D screen percentages + exact CSV-derived metadata.

Run:
  /Applications/Blender.app/Contents/MacOS/Blender --background --python \
    docs/ui/prototypes/policy-incarceration/render_plates.py
"""

from __future__ import annotations

import csv
import json
import math
import sys
from pathlib import Path

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

ROOT = Path(__file__).resolve().parent
REPO_ROOT = ROOT.parents[3]
FIXTURES = REPO_ROOT / "packages" / "ops-data" / "fixtures" / "reference-indicators"
OUT_DIR = ROOT / "out"
OUT_DIR.mkdir(parents=True, exist_ok=True)

sys.path.insert(0, str(ROOT.parent))
from bs_blender_kit import BRAND_INKS, srgb_to_linear


def load_ussc_rows() -> list[dict[str, float | int | None]]:
    path = FIXTURES / "ussc-quick-facts-drug-sentencing-fy2013-2023.csv"
    rows: list[dict[str, float | int | None]] = []
    with path.open(newline="", encoding="utf-8") as fh:
        lines = [line for line in fh if not line.lstrip().startswith("#") and line.strip()]
    reader = csv.DictReader(lines)
    for row in reader:
        rows.append(
            {
                "year": int(row["fiscal_year"]),
                "crack_months": float(row["crack_average_sentence_months"])
                if row["crack_average_sentence_months"].strip()
                else None,
                "powder_months": float(row["powder_average_sentence_months"])
                if row["powder_average_sentence_months"].strip()
                else None,
                "black_share_pct": float(row["crack_black_share_pct"])
                if row["crack_black_share_pct"].strip()
                else None,
            }
        )
    return rows


def load_bjs_adult_rates() -> list[dict[str, int]]:
    path = FIXTURES / "bjs-nps-p23stt06-national-adult-rates.csv"
    rows: list[dict[str, int]] = []
    with path.open(newline="", encoding="cp1252", errors="replace") as fh:
        reader = csv.reader(fh)
        for cols in reader:
            if not cols or not cols[0].strip().isdigit():
                continue
            year = int(cols[0].strip())
            if 2013 <= year <= 2023:
                def parse_int(idx: int) -> int:
                    return int(cols[idx].replace(",", "").strip())

                rows.append(
                    {
                        "year": year,
                        "total": parse_int(2),
                        "federal": parse_int(4),
                        "state": parse_int(6),
                        "white": parse_int(13),
                        "black": parse_int(15),
                        "hispanic": parse_int(17),
                    }
                )
    return rows


def load_bjs_admissions_1926_1986() -> list[dict[str, int]]:
    path = FIXTURES / "bjs-admissions-share-black-1926-1986.csv"
    rows: list[dict[str, int]] = []
    with path.open(newline="", encoding="utf-8") as fh:
        lines = [line for line in fh if not line.lstrip().startswith("#") and line.strip()]
    reader = csv.DictReader(lines)
    for row in reader:
        rows.append({"year": int(row["Year"]), "black_share_pct": int(row["Black Share (%)"])})
    return rows


def make_matte(name: str, hex_rgb: str, roughness: float = 0.90, metallic: float = 0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()
    out = nodes.new("ShaderNodeOutputMaterial")
    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = srgb_to_linear(hex_rgb)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.08 if metallic == 0.0 else 0.35
    links.new(bsdf.outputs["BSDF"], out.inputs[0])
    return mat


def setup_scene(res_x: int = 1440, res_y: int = 810, samples: int = 24):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    try:
        prefs = bpy.context.preferences.addons["cycles"].preferences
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
    scene.cycles.max_bounces = 4
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 1
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = False
    scene.render.image_settings.file_format = "PNG"

    world = bpy.data.worlds.new("ArchivalWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs[0].default_value = srgb_to_linear(BRAND_INKS["paper"])
    bg.inputs[1].default_value = 0.82

    # Key + soft fill lights for calm, flat-matte museum tablet shadows
    key_data = bpy.data.lights.new("KeySun", type="SUN")
    key_data.energy = 1.28
    key_data.angle = math.radians(18)
    key = bpy.data.objects.new("KeySun", key_data)
    key.rotation_euler = (math.radians(40), math.radians(14), math.radians(-30))
    scene.collection.objects.link(key)

    fill_data = bpy.data.lights.new("FillSun", type="SUN")
    fill_data.energy = 0.38
    fill_data.angle = math.radians(55)
    fill = bpy.data.objects.new("FillSun", fill_data)
    fill.rotation_euler = (math.radians(56), math.radians(-22), math.radians(140))
    scene.collection.objects.link(fill)

    cam_data = bpy.data.cameras.new("Cam")
    cam_data.type = "ORTHO"
    cam = bpy.data.objects.new("Cam", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam

    mats = {
        "table": make_matte("table", "EFE8DD", roughness=0.95),
        "tablet": make_matte("tablet", "E5DDD0", roughness=0.92),
        "recess": make_matte("recess", "C3B9A8", roughness=0.96),
        "recess_dark": make_matte("recess_dark", "ADA391", roughness=0.96),
        "blueprint": make_matte("blueprint", "D3E0DC", roughness=0.90),
        "brass": make_matte("brass", "D7A662", roughness=0.52, metallic=0.22),
        "brass_muted": make_matte("brass_muted", "E2C699", roughness=0.72, metallic=0.10),
        "ink": make_matte("ink", BRAND_INKS["ink"], roughness=0.88),
        "copper": make_matte("copper", BRAND_INKS["copper"], roughness=0.78),
        "copper_soft": make_matte("copper_soft", "C47D59", roughness=0.84),
        "bank": make_matte("bank", BRAND_INKS["bank"], roughness=0.86),
        "water": make_matte("water", BRAND_INKS["water"], roughness=0.88),
        "stone": make_matte("stone", BRAND_INKS["stone"], roughness=0.92),
        "line": make_matte("line", BRAND_INKS["line"], roughness=0.90),
        "card": make_matte("card", BRAND_INKS["light"], roughness=0.92),
    }
    return scene, cam, mats


def add_box(
    name: str,
    size: tuple[float, float, float],
    loc: tuple[float, float, float],
    mat,
    bevel: float = 0.012,
):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    obj.data.materials.append(mat)
    if bevel > 0 and min(size) > bevel * 3:
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        mod = obj.modifiers.new("Bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 2
    return obj


def aim_ortho(cam, loc: tuple[float, float, float], target: tuple[float, float, float], ortho_scale: float):
    cam.location = Vector(loc)
    direction = Vector(target) - cam.location
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    cam.data.ortho_scale = ortho_scale


def project_anchors(scene, cam, pts: dict[str, tuple[float, float, float]]) -> dict[str, list[float]]:
    bpy.context.view_layer.update()
    out: dict[str, list[float]] = {}
    for key, pt in pts.items():
        co = world_to_camera_view(scene, cam, Vector(pt))
        out[key] = [round(co.x * 100.0, 2), round((1.0 - co.y) * 100.0, 2)]
    return out


def render_beat_1_statute() -> dict[str, list[float]]:
    """Beat 1: STATUTORY RULE — 1986 (100:1) vs 2010 (18:1) 5-year mandatory minimum triggers."""
    scene, cam, mats = setup_scene()
    # Base archival table and blueprint rule plane (visual grammar for statutory_rule)
    add_box("Table", (30.0, 24.0, 0.25), (0.0, 0.0, -0.18), mats["table"], bevel=0.0)
    add_box("BlueprintPlane", (12.6, 6.8, 0.12), (0.0, 0.05, 0.0), mats["blueprint"], bevel=0.025)

    # Calibrated drafting ruler strip along bottom of blueprint plane (0g to 500g)
    # X maps 0g -> -5.2, 500g -> +5.2 (span = 10.4 units; 1g = 0.0208 units)
    x0 = -5.2
    span = 10.4
    def gx(grams: float) -> float:
        return x0 + (grams / 500.0) * span

    add_box("RulerBase", (span + 0.3, 0.26, 0.04), (0.0, -2.55, 0.08), mats["ink"], bevel=0.005)
    for g in (0, 5, 28, 100, 200, 300, 400, 500):
        tick_h = 0.22 if g in (0, 5, 28, 500) else 0.14
        tick_mat = mats["copper"] if g in (5, 28) else mats["line"]
        add_box(f"Tick_{g}", (0.04, tick_h, 0.05), (gx(g), -2.38, 0.09), tick_mat, bevel=0.0)

    # --- Top track (Y = +1.45): 1986 Anti-Drug Abuse Act (Pub. L. 99-570, 100:1) ---
    # Powder 500g slab (full 10.4 width, muted brass)
    add_box("Powder1986_500g", (span, 0.72, 0.42), (0.0, 1.05, 0.27), mats["brass_muted"], bevel=0.018)
    # Crack 5g block (exact 1/100th width = 0.104, bright brass + copper cap for 60-mo trigger)
    w_5g = max(0.11, (5.0 / 500.0) * span)
    add_box("Crack1986_5g", (w_5g, 0.72, 0.82), (x0 + w_5g / 2, 1.98, 0.47), mats["brass"], bevel=0.012)
    add_box("Crack1986_Cap", (w_5g, 0.72, 0.08), (x0 + w_5g / 2, 1.98, 0.90), mats["copper"], bevel=0.008)

    # Divider rail between 1986 and 2010 regimes
    add_box("DividerRail", (11.2, 0.05, 0.03), (0.0, 0.10, 0.08), mats["line"], bevel=0.0)

    # --- Bottom track (Y = -0.85): 2010 Fair Sentencing Act (Pub. L. 111-220, 18:1) ---
    # Powder 500g slab unchanged
    add_box("Powder2010_500g", (span, 0.72, 0.42), (0.0, -1.55, 0.27), mats["brass_muted"], bevel=0.018)
    # Crack 28g block (28/500 * 10.4 = 0.5824)
    w_28g = (28.0 / 500.0) * span
    add_box("Crack2010_28g", (w_28g, 0.72, 0.82), (x0 + w_28g / 2, -0.62, 0.47), mats["brass"], bevel=0.014)
    add_box("Crack2010_Cap", (w_28g, 0.72, 0.08), (x0 + w_28g / 2, -0.62, 0.90), mats["copper"], bevel=0.008)

    # Vertical 28g benchmark cut-line slicing BOTH regimes (shows 28g = 60mo crack vs 0mo powder under BOTH laws!)
    add_box("Bench28g_Line", (0.045, 5.15, 0.06), (gx(28.0), 0.12, 0.11), mats["copper"], bevel=0.0)

    # Slight elevated isometric-ish archival tabletop angle
    aim_ortho(cam, (0.0, -6.4, 8.6), (0.0, -0.05, 0.2), ortho_scale=13.8)
    scene.render.filepath = str(OUT_DIR / "beat-1-statute.png")
    bpy.ops.render.render(write_still=True)

    return project_anchors(
        scene,
        cam,
        {
            "crack_1986": (x0 + w_5g / 2, 1.98, 0.94),
            "powder_1986": (1.6, 1.05, 0.52),
            "crack_2010": (x0 + w_28g / 2, -0.62, 0.94),
            "powder_2010": (1.6, -1.55, 0.52),
            "bench_28g": (gx(28.0), -2.55, 0.14),
            "scale_500g": (gx(500.0), -2.55, 0.14),
        },
    )


def render_beat_2_enforcement(ussc_rows: list[dict[str, float | int | None]]) -> dict[str, list[float]]:
    """Beat 2: OBSERVED (USSC FY2013-FY2025) — Sentence months & Black share of crack offenders."""
    scene, cam, mats = setup_scene()
    add_box("Table", (30.0, 24.0, 0.25), (0.0, 0.0, -0.18), mats["table"], bevel=0.0)

    # Left plinth: Crack vs Powder average sentence (months), FY2013-FY2025
    add_box("LeftPlinth", (6.5, 5.4, 0.14), (-3.15, -0.15, 0.0), mats["tablet"], bevel=0.025)
    # Right plinth: Black share of federal crack offenders (%), FY2016-FY2025
    add_box("RightPlinth", (5.5, 5.4, 0.14), (3.45, -0.15, 0.0), mats["tablet"], bevel=0.025)

    by_year = {int(r["year"]): r for r in ussc_rows}

    # --- Left chart: FY2013..FY2025 (13 slots; FY2015 is an unrecorded gap recessed into plinth) ---
    years_left = list(range(2013, 2026))
    lx0 = -5.95
    lstep = 0.46
    for idx, yr in enumerate(years_left):
        x = lx0 + idx * lstep
        row = by_year.get(yr)
        if not row or row["crack_months"] is None:
            # Recessed gap marker for missing FY2015
            add_box(f"GapSent_{yr}", (0.30, 1.5, 0.05), (x, -0.25, 0.06), mats["recess_dark"], bevel=0.004)
            continue
        crack_h = (float(row["crack_months"]) / 100.0) * 2.2
        add_box(f"CrackM_{yr}", (0.17, 0.55, crack_h), (x - 0.09, 0.35, 0.07 + crack_h / 2), mats["copper"], bevel=0.008)
        if row["powder_months"] is not None:
            pow_h = (float(row["powder_months"]) / 100.0) * 2.2
            add_box(f"PowM_{yr}", (0.17, 0.55, pow_h), (x + 0.09, -0.35, 0.07 + pow_h / 2), mats["bank"], bevel=0.008)

    # 60-month statutory reference rail behind left bars
    h60 = (60.0 / 100.0) * 2.2
    add_box("Ref60m", (6.0, 0.04, 0.04), (-3.15, 0.78, 0.07 + h60), mats["brass"], bevel=0.0)

    # --- Right chart: Black share of crack offenders FY2016..FY2025 (10 slots; FY2019 recessed) ---
    years_right = list(range(2016, 2026))
    rx0 = 1.25
    rstep = 0.48
    for idx, yr in enumerate(years_right):
        x = rx0 + idx * rstep
        row = by_year.get(yr)
        if not row or row["black_share_pct"] is None:
            add_box(f"GapShare_{yr}", (0.30, 0.85, 0.05), (x, -0.1, 0.06), mats["recess_dark"], bevel=0.004)
            continue
        pct = float(row["black_share_pct"])
        total_h = 2.35
        black_h = (pct / 100.0) * total_h
        other_h = total_h - black_h
        # Bottom solid dark ink / copper block = Black share; top stone cap = remaining share
        add_box(f"ShareBlack_{yr}", (0.30, 0.68, black_h), (x, -0.1, 0.07 + black_h / 2), mats["ink"], bevel=0.01)
        add_box(f"ShareCap_{yr}", (0.30, 0.68, 0.06), (x, -0.1, 0.07 + black_h + 0.03), mats["copper"], bevel=0.006)
        add_box(f"ShareRest_{yr}", (0.30, 0.68, max(0.05, other_h - 0.06)), (x, -0.1, 0.07 + black_h + 0.06 + max(0.05, other_h - 0.06) / 2), mats["stone"], bevel=0.008)

    aim_ortho(cam, (0.0, -6.6, 7.6), (0.0, -0.1, 0.75), ortho_scale=13.8)
    scene.render.filepath = str(OUT_DIR / "beat-2-enforcement.png")
    bpy.ops.render.render(write_still=True)

    return project_anchors(
        scene,
        cam,
        {
            "crack_2013": (lx0 - 0.09, 0.35, 0.07 + (96.0 / 100.0) * 2.2),
            "crack_2023": (lx0 + 10 * lstep - 0.09, 0.35, 0.07 + (60.0 / 100.0) * 2.2),
            "crack_2025": (lx0 + 12 * lstep - 0.09, 0.35, 0.07 + (70.0 / 100.0) * 2.2),
            "gap_2015": (lx0 + 2 * lstep, -0.95, 0.08),
            "share_2016": (rx0, -0.1, 0.07 + 2.35),
            "share_2025": (rx0 + 9 * rstep, -0.1, 0.07 + 2.35),
            "gap_2019": (rx0 + 3 * rstep, -0.80, 0.08),
        },
    )


def render_beat_3_system_scale(
    bjs_rates: list[dict[str, int]],
    bjs_admissions: list[dict[str, int]],
) -> dict[str, list[float]]:
    """Beat 3: OBSERVED + ARCHIVAL GAP RECESS — State vs Federal scale & longitudinal spine."""
    scene, cam, mats = setup_scene()
    add_box("Table", (30.0, 24.0, 0.25), (0.0, 0.0, -0.18), mats["table"], bevel=0.0)

    # Left monolith plinth: 2023 State (405) vs Federal (54) adult imprisonment rate per 100k
    add_box("ScalePlinth", (3.7, 5.5, 0.14), (-4.55, -0.15, 0.0), mats["tablet"], bevel=0.025)
    latest = bjs_rates[-1]  # 2023: state=405, federal=54
    state_h = (latest["state"] / 450.0) * 2.5
    fed_h = (latest["federal"] / 450.0) * 2.5
    add_box("StateVol_2023", (1.25, 1.35, state_h), (-5.25, 0.0, 0.07 + state_h / 2), mats["ink"], bevel=0.02)
    add_box("FedVol_2023", (1.25, 1.35, fed_h), (-3.65, 0.0, 0.07 + fed_h / 2), mats["copper"], bevel=0.015)

    # Right longitudinal plinth: 1975-1986 admissions | CARVED 1987-2009 GAP | 2013-2023 adult rates
    add_box("SpinePlinth", (8.3, 5.5, 0.14), (1.95, -0.15, 0.0), mats["tablet"], bevel=0.025)

    # Section A (left of right plinth): Selected 1926, 1950, 1975, 1982, 1986 Black share of admissions (%)
    adm_map = {r["year"]: r["black_share_pct"] for r in bjs_admissions}
    adm_years = [1926, 1950, 1975, 1982, 1986]
    ax0 = -1.75
    astep = 0.42
    for idx, yr in enumerate(adm_years):
        x = ax0 + idx * astep
        pct = adm_map[yr]
        h = (pct / 60.0) * 1.45
        add_box(f"Adm_{yr}", (0.28, 0.72, h), (x, 0.0, 0.07 + h / 2), mats["stone"], bevel=0.01)
        if yr == 1986:
            add_box("AdmCap_1986", (0.28, 0.72, 0.06), (x, 0.0, 0.07 + h + 0.03), mats["copper"], bevel=0.006)

    # Section B (center of right plinth): Carved 1987-2009 Archival Gap Trough (explicitly uninterpolated!)
    add_box("GapTrough", (1.65, 3.8, 0.12), (1.05, -0.05, 0.02), mats["recess_dark"], bevel=0.01)
    # Vintage seam brass blade at 2012/2013 boundary
    add_box("VintageSeam", (0.06, 4.1, 0.24), (2.02, -0.05, 0.19), mats["brass"], bevel=0.005)

    # Section C (far right of right plinth): 2013-2023 BJS Adult Imprisonment Rates (Black vs White per 100k)
    bx0 = 2.40
    bstep = 0.34
    for idx, row in enumerate(bjs_rates):
        x = bx0 + idx * bstep
        bh = (row["black"] / 2000.0) * 2.55
        wh = (row["white"] / 2000.0) * 2.55
        add_box(f"BjsBlack_{row['year']}", (0.20, 0.62, bh), (x, 0.42, 0.07 + bh / 2), mats["copper"], bevel=0.008)
        add_box(f"BjsWhite_{row['year']}", (0.20, 0.62, wh), (x, -0.42, 0.07 + wh / 2), mats["bank"], bevel=0.008)

    aim_ortho(cam, (0.0, -6.7, 7.6), (0.0, -0.1, 0.80), ortho_scale=14.0)
    scene.render.filepath = str(OUT_DIR / "beat-3-system-scale.png")
    bpy.ops.render.render(write_still=True)

    return project_anchors(
        scene,
        cam,
        {
            "state_2023": (-5.25, 0.0, 0.07 + state_h),
            "federal_2023": (-3.65, 0.0, 0.07 + fed_h),
            "adm_1926": (ax0, 0.0, 0.07 + (adm_map[1926] / 60.0) * 1.45),
            "adm_1986": (ax0 + 4 * astep, 0.0, 0.07 + (adm_map[1986] / 60.0) * 1.45),
            "gap_trough": (1.05, -0.05, 0.10),
            "vintage_seam": (2.02, 1.55, 0.32),
            "bjs_black_2013": (bx0, 0.42, 0.07 + (bjs_rates[0]["black"] / 2000.0) * 2.55),
            "bjs_black_2023": (bx0 + 10 * bstep, 0.42, 0.07 + (bjs_rates[-1]["black"] / 2000.0) * 2.55),
            "bjs_white_2023": (bx0 + 10 * bstep, -0.42, 0.07 + (bjs_rates[-1]["white"] / 2000.0) * 2.55),
        },
    )


def main() -> None:
    ussc_rows = load_ussc_rows()
    bjs_rates = load_bjs_adult_rates()
    bjs_admissions = load_bjs_admissions_1926_1986()

    anchors = {
        "beat_1_statute": render_beat_1_statute(),
        "beat_2_enforcement": render_beat_2_enforcement(ussc_rows),
        "beat_3_system_scale": render_beat_3_system_scale(bjs_rates, bjs_admissions),
    }

    payload = {
        "anchors": anchors,
        "summary": {
            "ussc_rows": ussc_rows,
            "bjs_rates_2013_2023": bjs_rates,
            "bjs_admissions_endpoints": {
                "1926": next(r["black_share_pct"] for r in bjs_admissions if r["year"] == 1926),
                "1975": next(r["black_share_pct"] for r in bjs_admissions if r["year"] == 1975),
                "1986": next(r["black_share_pct"] for r in bjs_admissions if r["year"] == 1986),
            },
        },
    }
    (OUT_DIR / "beats.json").write_text(json.dumps(payload, indent=2), encoding="utf-8")
    print(f"Rendered 3 Blender plates and wrote {OUT_DIR / 'beats.json'}")


if __name__ == "__main__":
    main()
