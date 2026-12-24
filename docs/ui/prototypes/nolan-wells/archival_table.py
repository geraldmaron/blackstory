"""Blender 5.3.1. The Archival Table — unified visual language for the Nolan Wells chapter.

Run from repository root:
  /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup \
    --python-exit-code 1 --python docs/ui/prototypes/nolan-wells/archival_table.py

Renders 5 physical Cycles plates on one consistent flat-matte archival table + `archival_coords.json`:
  1. out/table-opener.png        : Shallow-DOF masthead stage ("no foul play" vs. "undetermined")
  2. out/table-opener-dark.png   : Dark/Obsidian lighting pass of the masthead stage
  3. out/table-silence.png       : Section 2 — The 6.5-hour silence recess & unseated competing accounts
  4. out/table-scale.png         : Section 4 — Physical scale sculpture (1,700 vs. 250 autopsies & <1 hr vs. 31/41/43 yrs)
  5. out/table-undetermined.png  : Section 4-6 — 71-year echo of "undetermined" + parallel counterweight track
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import bmesh
import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from bs_blender_kit import BRAND_INKS, srgb_to_linear

out_dir = Path(__file__).resolve().parent / "out"
out_dir.mkdir(parents=True, exist_ok=True)


def make_matte(name: str, hex_rgb: str, roughness: float = 0.92, spec: float = 0.04):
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
        bsdf.inputs["Specular IOR Level"].default_value = spec
    links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def new_table_scene(res_x: int = 1600, res_y: int = 900, dark: bool = False, samples: int = 32):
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
    if dark:
        bg.inputs[0].default_value = srgb_to_linear(BRAND_INKS["obsidian"])
        bg.inputs[1].default_value = 0.35
    else:
        bg.inputs[0].default_value = srgb_to_linear(BRAND_INKS["paper"])
        bg.inputs[1].default_value = 0.72

    palette = dict(BRAND_INKS)
    palette["table"] = "1C1A17" if dark else "EDE6DB"
    palette["table_recess"] = "100F0D" if dark else "CFC6B8"
    palette["folio_light"] = "2B2823" if dark else "FAF6EE"
    palette["folio_mid"] = "3A3630" if dark else "E4DCCE"
    palette["folio_edge"] = "ECE6DC" if dark else "272520"
    palette["copper_hi"] = "D97A4A" if dark else "984824"
    palette["bank_hi"] = "7DA6A3" if dark else "50716F"
    palette["ink_bar"] = "4C473F" if dark else "272520"
    mats = {k: make_matte(k, v) for k, v in palette.items()}

    # Soft directional museum-table key + gentle warm fill
    key_data = bpy.data.lights.new("Key", type="SUN")
    key_data.energy = 2.0 if dark else 1.75
    key_data.angle = math.radians(22)
    key = bpy.data.objects.new("Key", key_data)
    key.rotation_euler = (math.radians(42), math.radians(18), math.radians(-34))
    scene.collection.objects.link(key)

    fill_data = bpy.data.lights.new("Fill", type="SUN")
    fill_data.energy = 0.35 if dark else 0.55
    fill_data.angle = math.radians(55)
    fill = bpy.data.objects.new("Fill", fill_data)
    fill.rotation_euler = (math.radians(58), math.radians(-26), math.radians(135))
    scene.collection.objects.link(fill)

    cam_data = bpy.data.cameras.new("TableCam")
    cam = bpy.data.objects.new("TableCam", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam
    return scene, cam, mats


def set_ortho_cam(cam, ortho_scale: float, loc, target):
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = ortho_scale
    cam.data.dof.use_dof = False
    cam.location = Vector(loc)
    cam.rotation_euler = (Vector(target) - cam.location).to_track_quat("-Z", "Y").to_euler()


def set_persp_cam(cam, lens: float, loc, target, fstop: float | None = None, focus_pt=None):
    cam.data.type = "PERSP"
    cam.data.lens = lens
    cam.location = Vector(loc)
    cam.rotation_euler = (Vector(target) - cam.location).to_track_quat("-Z", "Y").to_euler()
    if fstop is not None and focus_pt is not None:
        cam.data.dof.use_dof = True
        cam.data.dof.aperture_fstop = fstop
        cam.data.dof.focus_distance = (Vector(focus_pt) - cam.location).length


def project_px(scene, cam, pts: dict[str, tuple[float, float, float]]) -> dict[str, list[float]]:
    rx, ry = scene.render.resolution_x, scene.render.resolution_y
    out: dict[str, list[float]] = {}
    for k, pt in pts.items():
        co = world_to_camera_view(scene, cam, Vector(pt))
        out[k] = [round(co.x * rx, 1), round((1.0 - co.y) * ry, 1)]
    return out


def box(name: str, size, loc, mat, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    obj.data.materials.append(mat)
    return obj


def cyl(name: str, r: float, depth: float, loc, mat, rot=(0, 0, 0), verts: int = 48):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    return obj


def draw_folio(prefix: str, cx: float, cy: float, cz: float, mats, accent: str | None = "copper_hi", w: float = 1.35, h: float = 1.65, rot_z: float = 0.0, notch: bool = False, seal: str | None = None):
    parent = bpy.data.objects.new(prefix, None)
    bpy.context.scene.collection.objects.link(parent)
    parent.location = (cx, cy, cz)
    parent.rotation_euler = (0.0, 0.0, rot_z)

    def add_child(obj):
        obj.parent = parent
        return obj

    add_child(box(f"{prefix}_base", (w, h, 0.07), (0, 0, 0.035), mats["folio_edge"]))
    add_child(box(f"{prefix}_sheet", (w - 0.08, h - 0.08, 0.05), (0, 0, 0.085), mats["folio_light"]))
    if accent:
        add_child(box(f"{prefix}_tab", (w * 0.72, 0.14, 0.03), (0, h * 0.30, 0.12), mats[accent]))
    for i, dy in enumerate((0.10, -0.10, -0.30, -0.50)):
        if notch and i == 2:
            add_child(box(f"{prefix}_gL", (w * 0.24, 0.045, 0.02), (-w * 0.22, dy, 0.115), mats["faint"]))
            add_child(box(f"{prefix}_gR", (w * 0.24, 0.045, 0.02), (w * 0.20, dy, 0.115), mats["faint"]))
            continue
        lw = w * (0.48 if i == 3 else 0.70)
        add_child(box(f"{prefix}_l{i}", (lw, 0.05, 0.02), (-(w * 0.70 - lw) / 2, dy, 0.115), mats["stone"]))
    if seal:
        add_child(cyl(f"{prefix}_sB", 0.24, 0.05, (w * 0.24, -h * 0.28, 0.135), mats[seal]))
        add_child(cyl(f"{prefix}_sI", 0.12, 0.06, (w * 0.24, -h * 0.28, 0.145), mats["folio_light"]))
    return parent


# ==============================================================================
# PIECE 1: Masthead Opener — Shallow Depth-of-Field Archival Table (Light + Dark)
# ==============================================================================
def render_opener(dark: bool = False):
    scene, cam, mats = new_table_scene(1600, 760, dark=dark, samples=36)

    # Expansive matte archival table surface
    box("Table", (36.0, 24.0, 0.20), (0.0, 2.0, -0.10), mats["table"])
    # Subtle brass/copper horizon rule inlaid into the table
    box("HorizonRule", (28.0, 0.035, 0.015), (0.0, -0.45, 0.008), mats["copper_hi"])

    # Foreground (sharp focus): copper-stamped early assurance plaque ("< 1 hour: no foul play")
    box("AssurancePlaque", (2.8, 0.95, 0.10), (-1.45, -1.65, 0.05), mats["folio_light"], rot=(0, 0, math.radians(-2)))
    box("AssuranceBar", (2.45, 0.14, 0.035), (-1.45, -1.36, 0.115), mats["copper_hi"], rot=(0, 0, math.radians(-2)))
    box("AssuranceL1", (1.95, 0.055, 0.025), (-1.70, -1.68, 0.11), mats["stone"], rot=(0, 0, math.radians(-2)))
    box("AssuranceL2", (1.35, 0.055, 0.025), (-2.00, -1.86, 0.11), mats["stone"], rot=(0, 0, math.radians(-2)))

    # Mid-ground (gently softened): Nolan's two "undetermined" autopsy folios side-by-side
    draw_folio("StateME", 0.55, 0.65, 0.0, mats, accent="line", rot_z=math.radians(3), seal="line")
    draw_folio("IndME", 2.15, 0.95, 0.0, mats, accent="bank_hi", rot_z=math.radians(-4), notch=True, seal="bank_hi")

    # Background (receding into shallow optical DOF): 71 years of stacked archival case files
    for idx, (bx, by, h_stack) in enumerate([(-3.8, 3.6, 8), (-1.8, 4.2, 12), (0.6, 4.6, 6), (3.1, 4.1, 10), (5.2, 3.5, 5)]):
        for s in range(h_stack):
            jitter = math.sin(idx * 3.1 + s * 1.7) * 0.04
            box(f"BgStack_{idx}_{s}", (1.55, 1.85, 0.075), (bx + jitter, by + jitter * 0.5, 0.04 + s * 0.082),
                mats["folio_mid"] if s % 2 == 0 else mats["folio_light"],
                rot=(0, 0, math.radians(jitter * 45)))
        box(f"BgTop_{idx}", (1.2, 0.14, 0.03), (bx, by + 0.55, 0.04 + h_stack * 0.082 + 0.03), mats["line"])

    # Low 58mm architectural lens with shallow DOF focused on the foreground copper assurance plaque
    set_persp_cam(cam, lens=56.0, loc=(-0.2, -7.1, 2.35), target=(0.25, 0.20, 0.22), fstop=2.6, focus_pt=(-1.25, -1.55, 0.10))

    coords = project_px(scene, cam, {
        "assurance": (-1.45, -1.65, 0.16),
        "autopsies": (1.35, 0.80, 0.22),
        "archive": (-1.8, 4.2, 1.15),
    })

    fname = "table-opener-dark.png" if dark else "table-opener.png"
    scene.render.filepath = str(out_dir / fname)
    bpy.ops.render.render(write_still=True)
    return coords


# ==============================================================================
# PIECE 2: The 6.5-Hour Silence Recess (Section 2)
# ==============================================================================
def render_silence_recess():
    scene, cam, mats = new_table_scene(1600, 820, dark=False, samples=32)

    # Archival stone tablet with a literal carved void in the middle (4:31 p.m. -> 11:07 p.m.)
    box("Table", (28.0, 18.0, 0.20), (0.0, 0.0, -0.35), mats["table"])
    # Recessed dark stone floor inside the void
    box("VoidFloor", (13.6, 5.2, 0.14), (0.0, 0.0, -0.20), mats["table_recess"])

    # Raised tablet rim surrounding the 4:31 p.m. - 11:07 p.m. carved recess (x in [-1.55, 2.15])
    box("TabletLeft", (5.25, 5.2, 0.36), (-4.175, 0.0, 0.02), mats["folio_mid"])
    box("TabletRight", (4.65, 5.2, 0.36), (4.475, 0.0, 0.02), mats["folio_mid"])
    box("TabletTopRim", (3.70, 1.25, 0.36), (0.30, 1.975, 0.02), mats["folio_mid"])
    box("TabletBotRim", (3.70, 1.25, 0.36), (0.30, -1.975, 0.02), mats["folio_mid"])

    # Verified timeline groove (continuous ink rail broken cleanly by the silence void)
    box("RailLeft", (4.8, 0.09, 0.04), (-4.15, 0.0, 0.22), mats["ink"])
    box("RailRight", (4.2, 0.09, 0.04), (4.45, 0.0, 0.22), mats["ink"])

    # Left: 4 verified July 4 timestamp cards locked cleanly into the tablet
    left_xs = [-6.05, -4.85, -3.55, -2.25]
    for i, lx in enumerate(left_xs):
        accent = "copper_hi" if i == 3 else "ink"
        box(f"CardL_{i}", (0.98, 1.85, 0.10), (lx, 0.0, 0.26), mats["folio_light"])
        box(f"CardLTop_{i}", (0.76, 0.16, 0.03), (lx, 0.66, 0.325), mats[accent])
        for row in range(3):
            box(f"CardLL_{i}_{row}", (0.70, 0.055, 0.02), (lx, 0.22 - row * 0.24, 0.32), mats["stone"])

    # Center: THE 6.5-HOUR SILENCE VOID (4:31 p.m. -> 11:07 p.m.)
    # Subtle ruled hour ticks etched inside the sunken recess floor
    for hx in (-1.0, -0.35, 0.30, 0.95, 1.60):
        box(f"VoidTick_{hx}", (0.035, 2.35, 0.015), (hx, 0.0, -0.12), mats["stone"])

    # Two unseated, skewed competing-account slips resting off-axis on the rims (never locked into the verified rail)
    box("DisputeTop", (1.65, 0.72, 0.07), (-0.15, 1.72, 0.24), mats["folio_light"], rot=(0, 0, math.radians(6)))
    box("DisputeTopBar", (1.35, 0.10, 0.025), (-0.15, 1.92, 0.29), mats["bank_hi"], rot=(0, 0, math.radians(6)))

    box("DisputeBot", (1.65, 0.72, 0.07), (0.75, -1.72, 0.24), mats["folio_light"], rot=(0, 0, math.radians(-7)))
    box("DisputeBotBar", (1.35, 0.10, 0.025), (0.75, -1.52, 0.29), mats["line"], rot=(0, 0, math.radians(-7)))

    # Right: 11:07 p.m. call -> July 5 search -> July 6 recovery + <1 hr copper assurance flag
    right_xs = [2.85, 4.10, 5.35, 6.22]
    for i, rx in enumerate(right_xs):
        w = 0.56 if i == 3 else 0.98
        accent = "copper_hi" if i == 3 else ("bank_hi" if i == 1 else "ink")
        h_card = 2.05 if i == 3 else 1.85
        box(f"CardR_{i}", (w, h_card, 0.12 if i == 3 else 0.10), (rx, 0.0, 0.27 if i == 3 else 0.26),
            mats["copper_hi"] if i == 3 else mats["folio_light"])
        if i < 3:
            box(f"CardRTop_{i}", (0.76, 0.16, 0.03), (rx, 0.66, 0.325), mats[accent])
            for row in range(3):
                box(f"CardRL_{i}_{row}", (0.70, 0.055, 0.02), (rx, 0.22 - row * 0.24, 0.32), mats["stone"])

    set_ortho_cam(cam, 15.2, (0.0, -7.2, 11.4), (0.0, 0.0, 0.05))
    coords = project_px(scene, cam, {
        "c_956": (-6.05, -1.15, 0.26),
        "c_1114": (-4.85, 1.15, 0.26),
        "c_218": (-3.55, -1.15, 0.26),
        "c_431": (-2.25, 1.15, 0.26),
        "void_center": (0.30, 0.0, -0.10),
        "dispute_top": (-0.15, 2.20, 0.26),
        "dispute_bot": (0.75, -2.25, 0.26),
        "c_1107": (2.85, 1.15, 0.26),
        "c_july5": (4.10, -1.15, 0.26),
        "c_july6": (5.35, 1.15, 0.26),
        "c_1hr": (6.22, -1.25, 0.32),
    })
    scene.render.filepath = str(out_dir / "table-silence.png")
    bpy.ops.render.render(write_still=True)
    return coords


# ==============================================================================
# PIECE 3: Physical Scale Sculpture — 1,700 vs. 250 Autopsies & <1 hr vs. 31/41/43 yrs
# ==============================================================================
def render_scale_sculpture():
    scene, cam, mats = new_table_scene(1600, 860, dark=False, samples=32)

    box("Table", (64.0, 48.0, 0.20), (0.0, 4.0, -0.10), mats["table"])
    # Two matte plinths on the archival table
    box("LeftPlinth", (5.8, 5.2, 0.16), (-3.55, 0.0, 0.08), mats["folio_mid"])
    box("RightPlinth", (6.8, 5.2, 0.16), (3.45, 0.0, 0.08), mats["folio_mid"])

    # --- LEFT PLINTH: Physical Folio Stacks (250 norm vs. 1,700/yr overload vs. 1,600 backlog) ---
    # 1 layer = ~50 autopsies
    def folio_stack(prefix: str, cx: float, cy: float, layers: int, body_mat, cap_mat):
        for i in range(layers):
            jx = math.sin(i * 1.9) * 0.025
            jy = math.cos(i * 2.3) * 0.02
            box(f"{prefix}_{i}", (1.35, 1.55, 0.085), (cx + jx, cy + jy, 0.205 + i * 0.095), body_mat)
        box(f"{prefix}_cap", (1.35, 1.55, 0.06), (cx, cy, 0.205 + layers * 0.095), cap_mat)

    folio_stack("Norm250", -5.25, -0.35, 5, mats["folio_light"], mats["bank_hi"])       # 250/yr norm (5 layers)
    folio_stack("Hayne1700", -3.45, -0.35, 34, mats["folio_light"], mats["copper_hi"])   # 1,700/yr (34 layers = 6.8x!)
    folio_stack("Backlog1600", -1.65, 0.55, 32, mats["stone"], mats["line"])             # 1,600 backlog (2021)

    # --- RIGHT PLINTH: Speed of Closure (< 1 hour) vs. Years to Conviction (31 / 41 / 43 yrs) ---
    # Horizontal stone-and-ink time bars anchored at x = 0.65 (1 unit = 8 years)
    x_start = 0.65
    bars = [
        ("Wait_Nolan", 0.08, 1.65, mats["copper_hi"]),   # < 1 hour (razor-thin copper sliver)
        ("Wait_Evers", 31 / 8.0, 0.55, mats["ink_bar"]), # 31 years (1963 -> 1994)
        ("Wait_Neshoba", 41 / 8.0, -0.55, mats["ink_bar"]), # 41 years (1964 -> 2005)
        ("Wait_DeeMoore", 43 / 8.0, -1.65, mats["ink_bar"]), # 43 years (1964 -> 2007)
    ]
    for name, length, by, mat in bars:
        box(name, (length, 0.56, 0.26), (x_start + length / 2.0, by, 0.29), mat)
        if length > 0.5:
            # Subtle decade tick marks along the top
            for dec in range(1, int(length * 8 // 10) + 1):
                tx = x_start + (dec * 10) / 8.0
                box(f"{name}_t{dec}", (0.04, 0.58, 0.03), (tx, by, 0.43), mats["folio_light"])

    set_ortho_cam(cam, 15.6, (5.8, -12.6, 8.6), (0.0, 0.2, 1.05))
    coords = project_px(scene, cam, {
        "norm_top": (-5.25, -0.35, 0.78),
        "hayne_top": (-3.45, -0.35, 3.55),
        "backlog_top": (-1.65, 0.55, 3.35),
        "bar_nolan": (x_start + 0.15, 1.65, 0.45),
        "bar_evers": (x_start + 31 / 8.0, 0.55, 0.45),
        "bar_neshoba": (x_start + 41 / 8.0, -0.55, 0.45),
        "bar_deemoore": (x_start + 43 / 8.0, -1.65, 0.45),
    })
    scene.render.filepath = str(out_dir / "table-scale.png")
    bpy.ops.render.render(write_still=True)
    return coords


# ==============================================================================
# PIECE 4: The 71-Year Echo of "Undetermined" + Parallel Counterweight Track
# ==============================================================================
def render_undetermined_echo():
    scene, cam, mats = new_table_scene(1600, 820, dark=False, samples=32)

    box("Table", (64.0, 48.0, 0.20), (0.0, 4.0, -0.10), mats["table"])

    # Main track plinth: 1955 -> 2021 -> 2022 -> 2026 ("Undetermined")
    box("MainTrack", (13.4, 3.1, 0.14), (0.0, 1.15, 0.07), mats["folio_mid"])
    box("MainLine", (11.6, 0.08, 0.03), (0.0, 1.15, 0.155), mats["copper_hi"])

    # Four case folios along the main track
    draw_folio("Lee1955", -4.85, 1.15, 0.14, mats, accent="line", rot_z=math.radians(2), seal="line")
    draw_folio("Cameron2021", -1.65, 1.15, 0.14, mats, accent="line", rot_z=math.radians(-1.5), seal="line")
    draw_folio("Carter2022", 1.55, 1.15, 0.14, mats, accent="copper_hi", rot_z=math.radians(1.5), seal="line")
    # 2026 Nolan Wells: TWO overlapping undetermined folios (State ME + Dr. Mitchell's notched folio)
    draw_folio("WellsState", 4.55, 1.30, 0.14, mats, accent="line", rot_z=math.radians(-3), seal="line")
    draw_folio("WellsInd", 5.25, 0.92, 0.26, mats, accent="bank_hi", rot_z=math.radians(4), notch=True, seal="bank_hi")

    # Separate parallel track below: The Counterweight (clearly separated by open table space)
    box("CounterTrack", (7.4, 2.35, 0.12), (-1.45, -2.10, 0.06), mats["folio_mid"])
    box("CounterLine", (5.8, 0.07, 0.03), (-1.45, -2.10, 0.135), mats["bank_hi"])
    draw_folio("Johnson2000", -3.25, -2.10, 0.12, mats, accent="bank_hi", w=1.22, h=1.48, seal="bank_hi")
    draw_folio("Byrd2015", 0.35, -2.10, 0.12, mats, accent="bank_hi", w=1.22, h=1.48, seal="bank_hi")

    set_ortho_cam(cam, 15.4, (2.6, -9.8, 10.6), (0.2, -0.25, 0.15))
    coords = project_px(scene, cam, {
        "lee": (-4.85, 2.35, 0.25),
        "cameron": (-1.65, 2.35, 0.25),
        "carter": (1.55, 2.35, 0.25),
        "wells": (4.90, 2.45, 0.38),
        "johnson": (-3.25, -3.15, 0.20),
        "byrd": (0.35, -3.15, 0.20),
        "counter_note": (4.40, -2.10, 0.15),
    })
    scene.render.filepath = str(out_dir / "table-undetermined.png")
    bpy.ops.render.render(write_still=True)
    return coords


coords_all = {
    "opener_light": render_opener(dark=False),
    "opener_dark": render_opener(dark=True),
    "silence": render_silence_recess(),
    "scale": render_scale_sculpture(),
    "undetermined": render_undetermined_echo(),
}
(out_dir / "archival_coords.json").write_text(json.dumps(coords_all, indent=2) + "\n")
print("ARCHIVAL_TABLE_DONE")
