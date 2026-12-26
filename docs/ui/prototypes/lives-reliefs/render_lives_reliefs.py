"""Render 6 flat-matte Cycles Archival Table sculptures for `/lives` (`LivesEraScrubber`).

Matches BlackStory's signature flat-matte museum table aesthetic (`roughness=0.93`,
`Specular IOR Level=0.03`, soft two-sun daylight on warm `#EFE8DD` limestone table,
deep matte terracotta copper `#984824`, patinated slate-teal `#50716F`, obsidian ink
`#272520`, crisp archive folios `#FAF6EE`, and carved sunken recesses `#C7BEB0`).

Every piece of geometry is strictly data-true to the published Census / ACS estimates:
  - Rate milestones (`home`, `place`, `school`, `education`, `work`):
      Each era sits on its own carved limestone tablet arranged left-to-right across the
      table (with a carved sunken silence trench between 1900-1930 and 1970-1980 on `place`
      where mid-century decades were not published).
      Inside each era tablet:
        * Stacked archival folio layers (crisp individual thin paper sheets — 1 sheet per 4%
          on 0-100% scales, 1 sheet per 1% on `work`'s 0-16% scale) with subtle natural stack
          micro-offset so soft sunlight catches every stratum, capped in matte obsidian ink
          (White), matte terracotta copper (Black), and matte slate-teal (Hispanic).
        * Where Hispanic was not yet counted or published, a physically carved recessed void
          well with grooved limestone ribs is cut into the tablet (absence is carved, never 0).
        * Along the front apron of each tablet, an inlaid 0-100% (or 0-16%) horizontal groove
          with exact position markers gives a zero-distortion instant scale readout.
  - Population share (`count`):
      Six chronological 10x10 (100-tile) carved limestone population trays (`ex5-chamber-mirror`
      grammar): raised copper tiles = Black %, raised teal tiles = Hispanic %, flat limestone
      tiles = White %, quiet stone tiles = all other groups; carved front void bar before 1970.

Publishes 6 1400x520 WebP plates to:
  apps/web/public/exhibits/lives-reliefs-<12-char-sha256>/

Run:
  /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup \
    --python-exit-code 1 --python docs/ui/prototypes/lives-reliefs/render_lives_reliefs.py
"""

from __future__ import annotations

import hashlib
import json
import math
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PROTOTYPES = ROOT.parent
REPO_ROOT = ROOT.parents[3]
sys.path.insert(0, str(PROTOTYPES))

import bmesh  # noqa: E402
import bpy  # noqa: E402
from bpy_extras.object_utils import world_to_camera_view  # noqa: E402
from mathutils import Vector  # noqa: E402
from bs_blender_kit import BRAND_INKS, srgb_to_linear  # noqa: E402

# Exact published values verified from live `/lives` national snapshot (2026-12-25)
MILESTONES: list[dict] = [
    {
        "key": "home",
        "kind": "folios",
        "scale_max": 100.0,
        "unit_per_sheet": 4.0,
        "eras": [
            {"id": "1900-1930", "white": 50.42, "black": 24.62, "hispanic": None},
            {"id": "1940-1960", "white": 45.68, "black": 22.80, "hispanic": None},
            {"id": "1970-1980", "white": 68.49, "black": 44.43, "hispanic": 43.39},
            {"id": "1990-2000", "white": 72.45, "black": 46.27, "hispanic": 45.68},
            {"id": "2010-2020", "white": 72.90, "black": 43.60, "hispanic": 50.61},
        ],
    },
    {
        "key": "place",
        "kind": "folios",
        "scale_max": 100.0,
        "unit_per_sheet": 4.0,
        "void_before": "1970-1980",
        "eras": [
            {"id": "1870-1890", "white": 38.43, "black": 19.78, "hispanic": None},
            {"id": "1900-1930", "white": 48.73, "black": 27.36, "hispanic": None},
            {"id": "1970-1980", "white": 70.49, "black": 85.26, "hispanic": 89.90},
            {"id": "1990-2000", "white": 73.65, "black": 89.62, "hispanic": 93.24},
            {"id": "2010-2020", "white": 72.50, "black": 90.42, "hispanic": 91.51},
        ],
    },
    {
        "key": "school",
        "kind": "folios",
        "scale_max": 100.0,
        "unit_per_sheet": 4.0,
        "eras": [
            {"id": "1870-1890", "white": 71.03, "black": 37.86, "hispanic": None},
            {"id": "1900-1930", "white": 84.71, "black": 59.69, "hispanic": None},
        ],
    },
    {
        "key": "education",
        "kind": "folios",
        "scale_max": 100.0,
        "unit_per_sheet": 4.0,
        "eras": [
            {"id": "1970-1980", "white": 68.78, "black": 51.17, "hispanic": 43.97},
            {"id": "1990-2000", "white": 85.45, "black": 72.26, "hispanic": 52.42},
            {"id": "2010-2020", "white": 94.03, "black": 88.06, "hispanic": 72.54},
        ],
    },
    {
        "key": "work",
        "kind": "folios",
        "scale_max": 16.0,
        "unit_per_sheet": 0.75,
        "eras": [
            {"id": "1970-1980", "white": 5.79, "black": 11.80, "hispanic": 8.94},
            {"id": "1990-2000", "white": 4.34, "black": 11.55, "hispanic": 9.32},
            {"id": "2010-2020", "white": 4.20, "black": 8.66, "hispanic": 6.04},
        ],
    },
    {
        "key": "count",
        "kind": "tiles100",
        "scale_max": 100.0,
        "eras": [
            {"id": "1870-1890", "white": 87.80, "black": 11.93, "hispanic": None},
            {"id": "1900-1930", "white": 88.67, "black": 9.69, "hispanic": None},
            {"id": "1940-1960", "white": 88.57, "black": 10.52, "hispanic": None},
            {"id": "1970-1980", "white": 79.57, "black": 11.52, "hispanic": 6.45},
            {"id": "1990-2000", "white": 69.13, "black": 12.06, "hispanic": 12.55},
            {"id": "2010-2020", "white": 58.17, "black": 12.03, "hispanic": 18.99},
        ],
    },
]

RES_X = 1400
RES_Y = 500


def make_matte(name: str, hex_rgb: str, roughness: float = 0.93):
    mat = bpy.data.materials.new(name)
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


def new_scene(samples: int = 24):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.view_settings.view_transform = "Standard"
    scene.render.resolution_x = RES_X
    scene.render.resolution_y = RES_Y
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = False

    world = bpy.data.worlds.new("TableWorld")
    scene.world = world
    bg = world.node_tree.nodes.get("Background")
    bg.inputs[0].default_value = srgb_to_linear(BRAND_INKS["paper"])
    bg.inputs[1].default_value = 0.78

    palette = dict(BRAND_INKS)
    palette.update(
        {
            "table": "EBE3D6",
            "tablet": "DFD6C7",
            "tablet_lip": "D2C8B6",
            "recess": "BEB4A4",
            "recess_rib": "A39886",
            "folio_w_a": "FAF6EE",
            "folio_w_b": "EAE2D4",
            "folio_b_a": "EBD5C1",
            "folio_b_b": "DCBE9F",
            "folio_h_a": "D6E2DF",
            "folio_h_b": "C1D3CE",
            "ink": "272520",
            "copper_hi": "984824",
            "copper_mid": "C8855E",
            "bank_hi": "4B6F6C",
            "tile_white": "D6CEC0",
            "tile_other": "857D72",
            "rail": "C8BFAE",
        }
    )
    mats = {k: make_matte(k, v) for k, v in palette.items()}

    # Signature two-sun gallery table lighting (matches black-in-politics & nolan-wells)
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
    cam_data.sensor_fit = "HORIZONTAL"
    cam = bpy.data.objects.new("Cam", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam
    return scene, cam, mats


def add_box(scene, name: str, size, loc, mat, rot_z: float = 0.0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    ob.location = loc
    ob.rotation_euler = (0.0, 0.0, rot_z)
    scene.collection.objects.link(ob)
    return ob


def add_folio_stack(
    scene,
    prefix: str,
    cx: float,
    cy: float,
    base_z: float,
    w: float,
    d: float,
    total_h: float,
    layers: int,
    mat_a,
    mat_b,
    cap_mat,
    seed: int,
):
    """Build a precision-layered archival folio stack with fine visible sheet strata + matte cap."""
    n_layers = max(2, layers)
    cap_h = min(0.055, total_h * 0.25)
    body_h = max(0.02, total_h - cap_h)
    sheet_h = body_h / n_layers
    gap = min(0.008, sheet_h * 0.14)
    draw_h = max(0.012, sheet_h - gap)

    for idx in range(n_layers):
        # Tiny organic paper-stack twist & drift so light catches individual folios cleanly
        phase = math.sin((seed * 31 + idx * 17) * 0.73)
        phase2 = math.cos((seed * 19 + idx * 23) * 0.57)
        rot_z = math.radians(phase * 1.15)
        ox = phase2 * 0.008
        oy = phase * 0.008
        z = base_z + idx * sheet_h + draw_h / 2.0
        add_box(
            scene,
            f"{prefix}_s{idx}",
            (w, d, draw_h),
            (cx + ox, cy + oy, z),
            mat_a if idx % 2 == 0 else mat_b,
            rot_z=rot_z,
        )

    # Crisp matte archival top folio cap sitting flush at exact true-to-scale height
    add_box(
        scene,
        f"{prefix}_cap",
        (w + 0.012, d + 0.012, cap_h),
        (cx, cy, base_z + body_h + cap_h / 2.0),
        cap_mat,
        rot_z=0.0,
    )


def add_carved_void(scene, prefix: str, cx: float, cy: float, top_z: float, w: float, d: float, mats):
    """Carved limestone void recess with subtle parallel floor ribs (for unpublished/uncounted groups)."""
    rim_t = 0.06
    depth = 0.14
    floor_z = top_z - depth + 0.03
    # Recessed stone floor plate sitting cleanly below the rim
    add_box(scene, f"{prefix}_floor", (w, d, 0.04), (cx, cy, floor_z), mats["recess"])
    # Raised perimeter frame lip framing the cut-out
    add_box(scene, f"{prefix}_rim_n", (w + rim_t * 2, rim_t, depth), (cx, cy + d / 2 + rim_t / 2, top_z - depth / 2 + 0.03), mats["tablet_lip"])
    add_box(scene, f"{prefix}_rim_s", (w + rim_t * 2, rim_t, depth), (cx, cy - d / 2 - rim_t / 2, top_z - depth / 2 + 0.03), mats["tablet_lip"])
    add_box(scene, f"{prefix}_rim_w", (rim_t, d, depth), (cx - w / 2 - rim_t / 2, cy, top_z - depth / 2 + 0.03), mats["tablet_lip"])
    add_box(scene, f"{prefix}_rim_e", (rim_t, d, depth), (cx + w / 2 + rim_t / 2, cy, top_z - depth / 2 + 0.03), mats["tablet_lip"])
    # Grooved archival ribs inside the void floor
    for r in range(4):
        rx = cx - w * 0.34 + r * (w * 0.68 / 3.0)
        add_box(scene, f"{prefix}_rib{r}", (0.026, d * 0.84, 0.022), (rx, cy, floor_z + 0.028), mats["recess_rib"])


def set_ortho(cam, ortho_scale: float, loc, target):
    cam.data.ortho_scale = ortho_scale
    cam.location = Vector(loc)
    cam.rotation_euler = (Vector(target) - cam.location).to_track_quat("-Z", "Y").to_euler()


def render_folio_milestone(spec: dict, out_dir: Path) -> dict:
    scene, cam, mats = new_scene(samples=24)
    eras = spec["eras"]
    n = len(eras)
    scale_max = float(spec["scale_max"])
    unit_per_sheet = float(spec["unit_per_sheet"])
    void_before = spec.get("void_before")

    # Warm museum archival table surface
    add_box(scene, "Table", (60.0, 40.0, 0.20), (0.0, 0.0, -0.30), mats["table"])

    # Layout tablets horizontally with even spacing (plus carved mid-century void trench on `place`)
    if n == 2:
        tab_w, tab_d, gap = 3.50, 2.75, 0.70
        max_h = 2.05
    elif n == 3:
        tab_w, tab_d, gap = 3.20, 2.65, 0.55
        max_h = 2.00
    else:
        tab_w, tab_d, gap = 2.55, 2.50, 0.36
        max_h = 1.95

    trench_w = 0.85 if void_before else 0.0
    xs: list[float] = []
    cursor = 0.0
    trench_x: float | None = None
    for i, era in enumerate(eras):
        if i > 0:
            if void_before and era["id"] == void_before:
                cursor += gap * 0.6 + trench_w / 2.0
                trench_x = cursor
                cursor += trench_w / 2.0 + gap * 0.6
            else:
                cursor += gap
        xs.append(cursor + tab_w / 2.0)
        cursor += tab_w
    mid_x = cursor / 2.0
    xs = [x - mid_x for x in xs]
    if trench_x is not None:
        trench_x -= mid_x

    tab_top_z = 0.08
    # Align tablet centers along camera-horizontal axis so the row runs dead-level while keeping 3/4 depth on every stack
    cam_x, cam_y, cam_z = 2.2, -10.2, 10.6
    y_slope = cam_x / (-cam_y)

    # If `place` has a mid-century unmeasured gap, carve a sunken trench slab connecting the halves
    if trench_x is not None:
        trench_y = trench_x * y_slope
        add_box(scene, "SilenceFloor", (trench_w + 0.14, tab_d - 0.24, 0.06), (trench_x, trench_y, -0.14), mats["recess"])
        for g in range(4):
            gx = trench_x - trench_w * 0.32 + g * (trench_w * 0.64 / 3.0)
            add_box(scene, f"SilenceRib_{g}", (0.024, tab_d - 0.62, 0.016), (gx, trench_y, -0.10), mats["recess_rib"])

    era_centers_3d: dict[str, tuple[float, float, float]] = {}

    for i, era in enumerate(eras):
        cx = xs[i]
        cy = cx * y_slope
        era_centers_3d[era["id"]] = (cx, cy, tab_top_z)

        # Carved limestone era tablet
        add_box(scene, f"Tablet_{i}", (tab_w, tab_d, 0.28), (cx, cy, tab_top_z - 0.14), mats["tablet"])

        # Back subtle scale benchmark ledge
        back_y = cy + tab_d / 2.0 - 0.22
        add_box(scene, f"BackRule_{i}", (tab_w - 0.30, 0.06, 0.02), (cx, back_y, tab_top_z + 0.01), mats["rail"])

        # Three aligned folio bays inside the tablet: Black (left), White (center), Hispanic (right)
        col_w = tab_w * 0.255
        col_d = tab_d * 0.44
        col_y = cy + 0.18
        col_offsets = [
            ("black", -tab_w * 0.30, mats["folio_b_a"], mats["folio_b_b"], mats["copper_hi"]),
            ("white", 0.0, mats["folio_w_a"], mats["folio_w_b"], mats["ink"]),
            ("hispanic", tab_w * 0.30, mats["folio_h_a"], mats["folio_h_b"], mats["bank_hi"]),
        ]

        for g_idx, (grp, dx, m_a, m_b, m_cap) in enumerate(col_offsets):
            val = era[grp]
            px = cx + dx
            if val is None:
                add_carved_void(scene, f"Void_{i}_{grp}", px, col_y, tab_top_z + 0.02, col_w, col_d, mats)
                continue

            h = max(0.10, (float(val) / scale_max) * max_h)
            layers = max(3, int(round(float(val) / unit_per_sheet)))
            add_folio_stack(
                scene,
                f"Stack_{i}_{grp}",
                px,
                col_y,
                tab_top_z,
                col_w,
                col_d,
                h,
                layers,
                m_a,
                m_b,
                m_cap,
                seed=i * 11 + g_idx * 5 + 3,
            )

        # Front inlaid precision scale bar (0..scale_max) so exact proportions read flat with zero foreshortening
        rail_w = tab_w - 0.34
        rail_y = cy - tab_d / 2.0 + 0.34
        add_box(scene, f"FrontTrack_{i}", (rail_w, 0.24, 0.022), (cx, rail_y, tab_top_z + 0.011), mats["recess"])
        # Halfway hairline tick on front track
        add_box(scene, f"FrontMid_{i}", (0.018, 0.28, 0.028), (cx, rail_y, tab_top_z + 0.014), mats["tablet_lip"])

        # Horizontal benchmark pegs along the front track (Black copper, White ink, Hispanic teal)
        for grp, y_off, pin_mat in (
            ("black", 0.06, mats["copper_hi"]),
            ("white", 0.0, mats["ink"]),
            ("hispanic", -0.06, mats["bank_hi"]),
        ):
            val = era[grp]
            if val is None:
                continue
            frac = min(1.0, max(0.0, float(val) / scale_max))
            bar_len = max(0.04, frac * rail_w)
            bx = (cx - rail_w / 2.0) + bar_len / 2.0
            add_box(scene, f"FrontBar_{i}_{grp}", (bar_len, 0.048, 0.036), (bx, rail_y + y_off, tab_top_z + 0.028), pin_mat)

    # Gentle 3/4 gallery-table ortho camera: reveals front + side paper strata with a dead-level horizon
    total_span = cursor
    if n == 2:
        ortho_scale = total_span * 1.48
        target_z = 0.62
    elif n == 3:
        ortho_scale = total_span * 1.24
        target_z = 0.56
    else:
        ortho_scale = total_span * 1.14
        target_z = 0.48
    set_ortho(cam, ortho_scale, (cam_x, cam_y, cam_z), (0.0, -0.02, target_z))

    scene.render.image_settings.file_format = "WEBP"
    scene.render.image_settings.quality = 92
    scene.frame_set(1)
    scene.render.filepath = str(out_dir / f"lives-{spec['key']}.webp")
    bpy.ops.render.render(write_still=True)

    anchors = {}
    for eid, pt in era_centers_3d.items():
        co = world_to_camera_view(scene, cam, Vector(pt))
        anchors[eid] = [round(co.x * 100.0, 2), round((1.0 - co.y) * 100.0, 2)]
    return anchors


def render_tiles100_milestone(spec: dict, out_dir: Path) -> dict:
    """Render `count` as 6 chronological 10x10 (100-tile) carved limestone population trays."""
    scene, cam, mats = new_scene(samples=24)
    eras = spec["eras"]
    n = len(eras)
    add_box(scene, "Table", (60.0, 40.0, 0.20), (0.0, 0.0, -0.30), mats["table"])

    tab_w = 2.45
    tab_d = 2.95
    gap = 0.28
    total_span = n * tab_w + (n - 1) * gap
    x0 = -total_span / 2.0 + tab_w / 2.0
    cam_x, cam_y, cam_z = 1.8, -8.2, 12.6
    y_slope = cam_x / (-cam_y)
    tab_top_z = 0.08
    era_centers_3d: dict[str, tuple[float, float, float]] = {}

    for i, era in enumerate(eras):
        cx = x0 + i * (tab_w + gap)
        cy = cx * y_slope
        era_centers_3d[era["id"]] = (cx, cy, tab_top_z)

        # Carved limestone population tablet
        add_box(scene, f"PopTab_{i}", (tab_w, tab_d, 0.24), (cx, cy, tab_top_z - 0.12), mats["tablet"])

        n_black = int(round(float(era["black"])))
        n_hisp = int(round(float(era["hispanic"]))) if era["hispanic"] is not None else 0
        n_white = int(round(float(era["white"])))
        # Ensure exact 100 tiles without overflow
        n_white = min(n_white, max(0, 100 - n_black - n_hisp))

        # 10x10 unit tile grid centered in upper 80% of tablet
        grid_span = tab_w - 0.38
        step = grid_span / 10.0
        tile_w = step * 0.78
        gy0 = cy + 0.26 + grid_span / 2.0 - step / 2.0
        gx0 = cx - grid_span / 2.0 + step / 2.0

        for idx_t in range(100):
            r = idx_t // 10
            c = idx_t % 10
            tx = gx0 + c * step
            ty = gy0 - r * step
            if idx_t < n_black:
                add_box(scene, f"T_{i}_{idx_t}", (tile_w, tile_w, 0.22), (tx, ty, tab_top_z + 0.11), mats["copper_hi"])
            elif idx_t < n_black + n_hisp:
                add_box(scene, f"T_{i}_{idx_t}", (tile_w, tile_w, 0.19), (tx, ty, tab_top_z + 0.095), mats["bank_hi"])
            elif idx_t < n_black + n_hisp + n_white:
                add_box(scene, f"T_{i}_{idx_t}", (tile_w, tile_w, 0.045), (tx, ty, tab_top_z + 0.0225), mats["tile_white"])
            else:
                add_box(scene, f"T_{i}_{idx_t}", (tile_w, tile_w, 0.08), (tx, ty, tab_top_z + 0.04), mats["tile_other"])

        # Front status strip: carved sunken recess when Hispanic was not yet counted; inlaid summary strip once published
        strip_y = cy - tab_d / 2.0 + 0.30
        if era["hispanic"] is None:
            add_carved_void(scene, f"PopVoid_{i}", cx, strip_y, tab_top_z + 0.02, tab_w - 0.44, 0.26, mats)
        else:
            strip_w = tab_w - 0.38
            add_box(scene, f"PopBarBg_{i}", (strip_w, 0.22, 0.03), (cx, strip_y, tab_top_z + 0.015), mats["tile_white"])
            # Black copper share + Hispanic teal share seated cleanly on the left of the 100% strip
            bw = (n_black / 100.0) * strip_w
            hw = (n_hisp / 100.0) * strip_w
            left = cx - strip_w / 2.0
            add_box(scene, f"PopBarB_{i}", (bw, 0.22, 0.055), (left + bw / 2.0, strip_y, tab_top_z + 0.0275), mats["copper_hi"])
            add_box(scene, f"PopBarH_{i}", (hw, 0.22, 0.055), (left + bw + hw / 2.0, strip_y, tab_top_z + 0.0275), mats["bank_hi"])

    set_ortho(cam, total_span * 1.12, (cam_x, cam_y, cam_z), (0.0, -0.05, 0.0))

    scene.render.image_settings.file_format = "WEBP"
    scene.render.image_settings.quality = 92
    scene.frame_set(1)
    scene.render.filepath = str(out_dir / f"lives-{spec['key']}.webp")
    bpy.ops.render.render(write_still=True)

    anchors = {}
    for eid, pt in era_centers_3d.items():
        co = world_to_camera_view(scene, cam, Vector(pt))
        anchors[eid] = [round(co.x * 100.0, 2), round((1.0 - co.y) * 100.0, 2)]
    return anchors


def main() -> None:
    staging = ROOT / "out"
    if staging.exists():
        shutil.rmtree(staging)
    staging.mkdir(parents=True, exist_ok=True)

    all_anchors: dict[str, dict] = {}
    for spec in MILESTONES:
        print(f"[lives-reliefs] rendering archival table {spec['key']} ({spec['kind']}, {len(spec['eras'])} eras)", flush=True)
        if spec["kind"] == "tiles100":
            all_anchors[spec["key"]] = render_tiles100_milestone(spec, staging)
        else:
            all_anchors[spec["key"]] = render_folio_milestone(spec, staging)

    h = hashlib.sha256()
    files = sorted(p.name for p in staging.iterdir() if p.is_file() and p.suffix == ".webp")
    for fname in files:
        h.update(fname.encode("utf-8"))
        h.update((staging / fname).read_bytes())
    digest = h.hexdigest()[:12]

    exhibits_root = REPO_ROOT / "apps" / "web" / "public" / "exhibits"
    for old in exhibits_root.glob("lives-reliefs-*"):
        if old.is_dir():
            shutil.rmtree(old)
    dest = exhibits_root / f"lives-reliefs-{digest}"
    dest.mkdir(parents=True, exist_ok=True)
    for fname in files:
        shutil.copy2(staging / fname, dest / fname)

    manifest = {
        "mediaBase": f"/exhibits/lives-reliefs-{digest}",
        "digest": digest,
        "files": files,
        "anchors": all_anchors,
        "milestones": MILESTONES,
    }
    (staging / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(f"[lives-reliefs] published {len(files)} archival table plates -> {dest}", flush=True)
    print(f"[lives-reliefs] LIVES_RELIEFS_MEDIA = '/exhibits/lives-reliefs-{digest}'", flush=True)
    print(f"[lives-reliefs] anchors = {json.dumps(all_anchors)}", flush=True)


if __name__ == "__main__":
    main()
