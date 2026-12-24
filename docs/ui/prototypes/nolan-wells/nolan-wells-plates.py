"""Blender 5.3.1. Multi-beat orthographic camera & state generator for the Nolan Wells chapter.

Follows BlackStory's `atlas.py` contract:
  "Only geometry leaves Blender. The browser measures and places live names."

Run from repository root:
  /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup \
    --python-exit-code 1 --python docs/ui/prototypes/nolan-wells/nolan-wells-plates.py

Renders 7 text-free flat-matte Cycles frames (1280x720, transparent background) and writes
exact camera-projected percentage coordinates (`out/beats.json`) for live HTML overlays:
  Exhibit 1 (Horn Island & Mississippi Sound):
    - out/horn-beat-1.png  (July 4, 9:56-11:14 a.m. - Outbound transit)
    - out/horn-beat-2.png  (July 4, ~4:00-4:31 p.m. - The split: boat & phone return)
    - out/horn-beat-3.png  (July 5, ~8:00 a.m. - Biloxi patrol launch & search)
    - out/horn-beat-4.png  (July 6, ~8:45-11:00 a.m. - Recovery zone & Pascagoula)
  Exhibit 2 (Mississippi Death-Investigation Architecture):
    - out/sys-beat-1.png   (Stage 1: County Coroner scene framing)
    - out/sys-beat-2.png   (Stage 2: State Medical Examiner + institutional history)
    - out/sys-beat-3.png   (Stage 3: Independent Autopsy & Grand Jury fork)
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


def make_matte(name: str, hex_rgb: str, roughness: float = 0.94):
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


def new_scene(res_x: int = 1280, res_y: int = 720):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 24
    scene.cycles.use_denoising = True
    scene.view_settings.view_transform = "Standard"
    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"

    world = bpy.data.worlds.new("PaperWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs[0].default_value = srgb_to_linear(BRAND_INKS["paper"])
    bg.inputs[1].default_value = 0.85

    palette = dict(BRAND_INKS)
    palette["water_deep"] = "99B3AF"
    palette["water_mid"] = "B4CAC6"
    palette["water_shoal"] = "CCDBD8"
    palette["land_top"] = "ECE4D6"
    palette["land_high"] = "F5EFE6"
    palette["sand_top"] = "E3CBA4"
    palette["sand_edge"] = "C4A87E"
    palette["muted_dash"] = "A39A8B"
    mats = {k: make_matte(k, v) for k, v in palette.items()}

    key_data = bpy.data.lights.new("Key", type="SUN")
    key_data.energy = 1.65
    key_data.angle = math.radians(24)
    key = bpy.data.objects.new("Key", key_data)
    key.rotation_euler = (math.radians(44), math.radians(16), math.radians(-32))
    scene.collection.objects.link(key)

    fill_data = bpy.data.lights.new("Fill", type="SUN")
    fill_data.energy = 0.55
    fill_data.angle = math.radians(50)
    fill = bpy.data.objects.new("Fill", fill_data)
    fill.rotation_euler = (math.radians(56), math.radians(-24), math.radians(132))
    scene.collection.objects.link(fill)

    cam_data = bpy.data.cameras.new("OrthoCam")
    cam_data.type = "ORTHO"
    cam = bpy.data.objects.new("OrthoCam", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam
    return scene, cam, mats


def set_camera(cam, ortho_scale: float, cam_loc, target):
    cam.data.ortho_scale = ortho_scale
    cam.location = Vector(cam_loc)
    direction = Vector(target) - cam.location
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()


def project_pct(scene, cam, points: dict[str, tuple[float, float, float]]) -> dict[str, list[float]]:
    out: dict[str, list[float]] = {}
    for k, pt in points.items():
        co = world_to_camera_view(scene, cam, Vector(pt))
        out[k] = [round(co.x * 100.0, 2), round((1.0 - co.y) * 100.0, 2)]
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


def segment_box(name: str, p0: tuple[float, float], p1: tuple[float, float], z: float, width: float, height: float, mat):
    dx, dy = p1[0] - p0[0], p1[1] - p0[1]
    length = math.hypot(dx, dy)
    angle = math.atan2(dy, dx)
    cx, cy = (p0[0] + p1[0]) / 2.0, (p0[1] + p1[1]) / 2.0
    return box(name, (length, width, height), (cx, cy, z), mat, rot=(0, 0, angle))


def extrude_polygon(name: str, pts_2d: list[tuple[float, float]], z_bottom: float, height: float, mat, edge_mat=None):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    bm = bmesh.new()
    bottom_verts = [bm.verts.new((x, y, z_bottom)) for x, y in pts_2d]
    bm.verts.ensure_lookup_table()
    face = bm.faces.new(bottom_verts)
    if face.normal.z < 0:
        face.normal_flip()
    ret = bmesh.ops.extrude_face_region(bm, geom=[face])
    top_verts = [e for e in ret["geom"] if isinstance(e, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, verts=top_verts, vec=(0.0, 0.0, height))
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    if edge_mat is not None:
        obj.data.materials.append(edge_mat)
        for poly in obj.data.polygons:
            if abs(poly.normal.z) < 0.5:
                poly.material_index = 1
    return obj


def draw_dashed_path(prefix: str, p0: tuple[float, float], p1: tuple[float, float], z: float, mat, dashes: int = 12, width: float = 0.08, height: float = 0.045):
    objs = []
    dx, dy = p1[0] - p0[0], p1[1] - p0[1]
    length = math.hypot(dx, dy)
    angle = math.atan2(dy, dx)
    step = 1.0 / dashes
    dash_len = (length / dashes) * 0.54
    for i in range(dashes):
        t = (i + 0.5) * step
        cx = p0[0] + dx * t
        cy = p0[1] + dy * t
        objs.append(box(f"{prefix}_{i}", (dash_len, width, height), (cx, cy, z), mat, rot=(0, 0, angle)))
    return objs


def draw_ring(prefix: str, cx: float, cy: float, z: float, r_outer: float, r_inner: float, height: float, mat, segments: int = 64):
    mesh = bpy.data.meshes.new(prefix)
    obj = bpy.data.objects.new(prefix, mesh)
    bpy.context.scene.collection.objects.link(obj)
    bm = bmesh.new()
    outer_b, inner_b, outer_t, inner_t = [], [], [], []
    for i in range(segments):
        a = 2.0 * math.pi * i / segments
        ca, sa = math.cos(a), math.sin(a)
        outer_b.append(bm.verts.new((cx + r_outer * ca, cy + r_outer * sa, z)))
        inner_b.append(bm.verts.new((cx + r_inner * ca, cy + r_inner * sa, z)))
        outer_t.append(bm.verts.new((cx + r_outer * ca, cy + r_outer * sa, z + height)))
        inner_t.append(bm.verts.new((cx + r_inner * ca, cy + r_inner * sa, z + height)))
    for i in range(segments):
        j = (i + 1) % segments
        bm.faces.new([outer_t[i], outer_t[j], inner_t[j], inner_t[i]])
        bm.faces.new([outer_b[j], outer_b[i], inner_b[i], inner_b[j]])
        bm.faces.new([outer_b[i], outer_b[j], outer_t[j], outer_t[i]])
        bm.faces.new([inner_b[j], inner_b[i], inner_t[i], inner_t[j]])
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    return obj


def set_visible(objs, visible: bool):
    for obj in objs:
        obj.hide_render = not visible


def set_material(objs, mat):
    for obj in objs:
        if obj.data.materials:
            obj.data.materials[0] = mat
        else:
            obj.data.materials.append(mat)


def draw_folio(prefix: str, cx: float, cy: float, cz: float, mats, accent: str | None = "copper", muted: bool = False, notch: bool = False):
    fill = mats["faint"] if muted else mats["land_high"]
    edge = mats["line"] if muted else mats["ink"]
    box(f"{prefix}_base", (1.28, 1.56, 0.10), (cx, cy, cz + 0.05), edge)
    box(f"{prefix}_sheet", (1.20, 1.48, 0.06), (cx, cy, cz + 0.12), fill)
    if accent:
        box(f"{prefix}_tab", (0.96, 0.16, 0.04), (cx, cy + 0.50, cz + 0.165), mats[accent])
    for idx, dy in enumerate((0.18, -0.06, -0.30, -0.52)):
        if notch and idx == 2:
            box(f"{prefix}_gapL", (0.28, 0.055, 0.025), (cx - 0.32, cy + dy, cz + 0.155), mats["faint"])
            box(f"{prefix}_gapR", (0.28, 0.055, 0.025), (cx + 0.24, cy + dy, cz + 0.155), mats["faint"])
            continue
        w = 0.62 if idx == 3 else 0.92
        box(f"{prefix}_line{idx}", (w, 0.06, 0.025), (cx - (0.92 - w) / 2, cy + dy, cz + 0.155), mats["stone"])


# ==============================================================================
# EXHIBIT 1: Horn Island & Mississippi Sound (4 camera + state beats)
# ==============================================================================
def render_horn_island_beats():
    scene, cam, mats = new_scene(1280, 720)

    # Large coastal plinth so zoomed/panned beats stay richly framed
    box("SeaFrame", (16.4, 10.2, 0.30), (0.2, -0.1, -0.15), mats["ink"])
    box("GulfWater", (16.2, 10.0, 0.10), (0.2, -0.1, 0.05), mats["water_deep"])

    # Mississippi Sound bathymetric shelf
    sound_pts = [
        (-7.88, 4.88), (8.28, 4.88), (8.28, -1.90),
        (5.2, -1.72), (2.2, -1.30), (-0.8, -0.95), (-4.4, -1.10), (-7.88, -1.25),
    ]
    extrude_polygon("SoundShelf", sound_pts, 0.08, 0.07, mats["water_mid"], mats["bank"])

    shoal_pts = [
        (-7.88, 4.88), (8.28, 4.88), (8.28, 0.72),
        (5.1, 0.86), (2.6, 1.15), (0.4, 0.85), (-1.4, 1.90), (-3.8, 1.85), (-7.88, 1.82),
    ]
    extrude_polygon("NearShore", shoal_pts, 0.14, 0.05, mats["water_shoal"])

    # Refined Mississippi Gulf Coastline (Biloxi peninsula, Biloxi Bay, Ocean Springs, Davis Bayou, Gautier, Pascagoula)
    mainland_pts = [
        (-7.88, 4.88), (8.28, 4.88), (8.28, 1.04),
        (6.40, 1.12), (5.20, 1.22), (4.40, 1.56),   # Pascagoula & river mouth
        (3.85, 1.38), (2.75, 1.55), (1.75, 1.44),   # Gautier
        (0.85, 1.24), (0.12, 1.42), (-0.52, 1.72),  # Davis Bayou / Ocean Springs east
        (-1.35, 2.04), (-1.68, 2.38), (-1.92, 2.74),# Biloxi Bay eastern shore
        (-2.24, 2.52), (-2.38, 2.15),               # Biloxi peninsula east tip
        (-3.35, 2.18), (-4.85, 2.26), (-6.40, 2.22), (-7.88, 2.18),
    ]
    extrude_polygon("Mainland", mainland_pts, 0.18, 0.34, mats["land_top"], mats["stone"])

    mainland_rise = [
        (-7.88, 4.88), (8.28, 4.88), (8.28, 1.85),
        (4.5, 2.15), (1.1, 1.98), (-1.2, 2.75), (-3.5, 2.80), (-7.88, 2.80),
    ]
    extrude_polygon("MainlandRise", mainland_rise, 0.52, 0.08, mats["land_high"], mats["faint"])

    # Deer Island (authentic narrow coastal island just off Biloxi / Ocean Springs)
    deer_pts = [
        (-2.65, 1.88), (-2.05, 1.74), (-1.52, 1.58), (-1.42, 1.66), (-1.98, 1.86), (-2.60, 1.96),
    ]
    extrude_polygon("DeerIsland", deer_pts, 0.18, 0.14, mats["sand_top"], mats["sand_edge"])

    # Horn Island: authentic slightly arched 10-mile barrier-island silhouette, bare interior (P-03)
    horn_shoal = [
        (-0.56, -0.78), (0.85, -1.02), (2.45, -1.32), (4.25, -1.56),
        (4.48, -1.38), (3.10, -1.04), (1.20, -0.72), (-0.42, -0.44), (-0.68, -0.60),
    ]
    extrude_polygon("HornShoal", horn_shoal, 0.13, 0.06, mats["water_shoal"])

    horn_pts = [
        (-0.44, -0.66), (0.35, -0.84), (1.55, -1.06), (2.85, -1.28), (4.10, -1.46),
        (4.28, -1.32), (3.15, -1.08), (1.75, -0.84), (0.55, -0.64), (-0.34, -0.48),
    ]
    extrude_polygon("HornIsland", horn_pts, 0.18, 0.22, mats["sand_top"], mats["sand_edge"])

    dune_pts = [
        (-0.20, -0.60), (1.60, -0.94), (3.85, -1.32), (3.92, -1.25), (1.68, -0.87), (-0.15, -0.54),
    ]
    extrude_polygon("HornDune", dune_pts, 0.40, 0.06, mats["sand"])

    # Key geographic anchors
    p_os = (-1.55, 2.24)
    p_west = (-0.04, -0.62)
    p_nw = (-0.86, -0.20)
    p_biloxi = (-3.32, 2.12)
    p_pasc = (5.05, 1.75)

    # Dynamic state elements toggled/recolored per beat
    outbound_dashes = draw_dashed_path("Outbound", (-1.48, 2.00), (-0.28, -0.44), 0.175, mats["ink"], dashes=10, width=0.075, height=0.042)
    return_dashes = draw_dashed_path("Return", (-0.66, -0.02), (-1.34, 1.98), 0.182, mats["copper"], dashes=9, width=0.085, height=0.048)
    patrol_dashes = draw_dashed_path("Patrol", (-3.18, 1.92), (-1.24, 0.14), 0.178, mats["bank"], dashes=9, width=0.075, height=0.042)
    pasc_dashes = draw_dashed_path("ToPasc", (-0.38, 0.08), (4.72, 1.58), 0.175, mats["line"], dashes=14, width=0.055, height=0.032)

    nw_ring_copper = [draw_ring("NWRingCopper", p_nw[0], p_nw[1], 0.16, r_outer=0.56, r_inner=0.42, height=0.08, mat=mats["copper"])]
    nw_ring_bank = [draw_ring("NWRingBank", p_nw[0], p_nw[1], 0.155, r_outer=0.72, r_inner=0.61, height=0.055, mat=mats["bank"])]

    pin_os = [
        cyl("PinOS_B", 0.16, 0.10, (p_os[0], p_os[1], 0.56), mats["ink"]),
        cyl("PinOS_T", 0.08, 0.13, (p_os[0], p_os[1], 0.58), mats["land_high"]),
    ]
    pin_west = [
        cyl("PinWE_B", 0.15, 0.10, (p_west[0], p_west[1], 0.44), mats["ink"]),
        cyl("PinWE_T", 0.075, 0.13, (p_west[0], p_west[1], 0.46), mats["land_high"]),
    ]
    pin_biloxi = [
        cyl("PinBI_B", 0.16, 0.10, (p_biloxi[0], p_biloxi[1], 0.56), mats["bank"]),
        cyl("PinBI_T", 0.08, 0.13, (p_biloxi[0], p_biloxi[1], 0.58), mats["land_high"]),
    ]
    pin_pasc = [
        cyl("PinPA_B", 0.16, 0.10, (p_pasc[0], p_pasc[1], 0.57), mats["ink"]),
        cyl("PinPA_T", 0.08, 0.13, (p_pasc[0], p_pasc[1], 0.59), mats["land_high"]),
    ]

    anchors = {
        "ocean_springs": (p_os[0], p_os[1], 0.65),
        "west_end": (p_west[0], p_west[1], 0.50),
        "nw_zone": (p_nw[0], p_nw[1], 0.28),
        "biloxi": (p_biloxi[0], p_biloxi[1], 0.65),
        "pascagoula": (p_pasc[0], p_pasc[1], 0.65),
        "horn_island": (1.85, -1.10, 0.48),
        "sound": (-3.6, 0.35, 0.18),
    }

    beats_meta = []

    # Beat 1: July 4, 9:56 - 11:14 a.m. (Outbound transit)
    set_camera(cam, 14.6, (0.2, -9.8, 12.6), (0.2, 0.25, 0.15))
    set_visible(outbound_dashes, True)
    set_material(outbound_dashes, mats["ink"])
    set_visible(return_dashes, False)
    set_visible(patrol_dashes, False)
    set_visible(pasc_dashes, False)
    set_visible(nw_ring_copper, False)
    set_visible(nw_ring_bank, False)
    set_visible(pin_os, True)
    set_visible(pin_west, True)
    set_visible(pin_biloxi, False)
    set_visible(pin_pasc, False)
    scene.render.filepath = str(out_dir / "horn-beat-1.png")
    bpy.ops.render.render(write_still=True)
    beats_meta.append({"id": "horn-beat-1", "coords": project_pct(scene, cam, anchors)})

    # Beat 2: July 4, ~4:00 - 4:31 p.m. (The split: boat + phone return, Nolan stays)
    set_camera(cam, 10.6, (-0.1, -8.2, 10.8), (-0.1, 0.30, 0.15))
    set_visible(outbound_dashes, True)
    set_material(outbound_dashes, mats["muted_dash"])
    set_visible(return_dashes, True)
    set_visible(nw_ring_copper, True)
    set_visible(pin_os, True)
    set_visible(pin_west, True)
    scene.render.filepath = str(out_dir / "horn-beat-2.png")
    bpy.ops.render.render(write_still=True)
    beats_meta.append({"id": "horn-beat-2", "coords": project_pct(scene, cam, anchors)})

    # Beat 3: July 5, ~8:00 a.m. (Biloxi Marine Resources patrol search)
    set_camera(cam, 12.6, (-0.9, -9.2, 11.8), (-0.9, 0.35, 0.15))
    set_visible(outbound_dashes, False)
    set_visible(return_dashes, False)
    set_visible(patrol_dashes, True)
    set_visible(nw_ring_copper, False)
    set_visible(nw_ring_bank, True)
    set_visible(pin_os, False)
    set_visible(pin_west, True)
    set_visible(pin_biloxi, True)
    scene.render.filepath = str(out_dir / "horn-beat-3.png")
    bpy.ops.render.render(write_still=True)
    beats_meta.append({"id": "horn-beat-3", "coords": project_pct(scene, cam, anchors)})

    # Beat 4: July 6, ~8:45 - 11:00 a.m. (Recovery off NW tip & Pascagoula coroner)
    set_camera(cam, 14.8, (1.1, -9.8, 12.6), (1.1, 0.25, 0.15))
    set_visible(patrol_dashes, False)
    set_visible(nw_ring_bank, False)
    set_visible(nw_ring_copper, True)
    set_visible(pasc_dashes, True)
    set_visible(pin_biloxi, False)
    set_visible(pin_os, True)
    set_visible(pin_west, True)
    set_visible(pin_pasc, True)
    scene.render.filepath = str(out_dir / "horn-beat-4.png")
    bpy.ops.render.render(write_still=True)
    beats_meta.append({"id": "horn-beat-4", "coords": project_pct(scene, cam, anchors)})

    return beats_meta


# ==============================================================================
# EXHIBIT 2: Mississippi Death-Investigation System (3 camera + state beats)
# ==============================================================================
def render_system_beats():
    scene, cam, mats = new_scene(1280, 720)

    box("BasePlinth", (13.0, 5.6, 0.18), (0.1, 0.0, -0.09), mats["faint"])

    # Stage 1: County Coroner
    box("CoronerPad", (2.4, 2.8, 0.16), (-4.25, 0.0, 0.08), mats["land_top"])
    box("CoronerGateL", (0.24, 0.26, 1.45), (-3.45, 0.85, 0.88), mats["ink"])
    box("CoronerGateR", (0.24, 0.26, 1.45), (-3.45, -0.85, 0.88), mats["ink"])
    box("CoronerGateTop", (0.28, 1.98, 0.22), (-3.45, 0.0, 1.66), mats["line"])
    box("CoronerCopperSignal", (0.34, 0.42, 0.14), (-3.45, 0.0, 1.84), mats["copper"])
    draw_folio("SceneReport", -4.62, 0.0, 0.16, mats, accent="copper", muted=False)

    # Structural gap dashes
    gap_objs = [
        box(f"GapDash_{gx}", (0.24, 0.20, 0.06), (gx, 0.0, 0.03), mats["copper"])
        for gx in (-2.75, -2.35, -1.95)
    ]

    # Stage 2: State Medical Examiner
    box("MEFoundation", (3.0, 3.2, 0.26), (-0.35, 0.0, 0.13), mats["ink"])
    box("METop", (2.78, 2.98, 0.08), (-0.35, 0.0, 0.30), mats["stone"])
    draw_folio("StateAutopsy", -0.85, 0.0, 0.34, mats, accent="line", muted=False)
    me_seal = [
        cyl("MESealBase", 0.52, 0.12, (0.45, 0.0, 0.40), mats["land_high"]),
        cyl("MESealRing", 0.46, 0.16, (0.45, 0.0, 0.43), mats["line"]),
        cyl("MESealCore", 0.24, 0.20, (0.45, 0.0, 0.46), mats["faint"]),
    ]

    # Institutional history bars behind Stage 2 (hidden on beat 1, rise on beats 2-3)
    hist_objs = [
        box("HistBase", (3.4, 0.56, 0.10), (-0.35, 2.08, 0.05), mats["stone"]),
        box("HistVacant", (1.20, 0.34, 0.16), (-1.28, 2.08, 0.18), mats["land_top"]),
        box("HistBacklog", (0.95, 0.34, 0.48), (-0.08, 2.08, 0.34), mats["line"]),
        box("HistCurrent", (0.72, 0.34, 0.28), (0.88, 2.08, 0.24), mats["bank"]),
    ]

    # Forked conduits
    fork_objs = [
        segment_box("ForkUp1", (1.12, 0.32), (1.94, 1.15), 0.04, 0.16, 0.07, mats["bank"]),
        segment_box("ForkUp2", (1.88, 1.15), (2.78, 1.15), 0.04, 0.16, 0.07, mats["bank"]),
        cyl("ForkUpJoint", 0.09, 0.072, (1.92, 1.15, 0.04), mats["bank"], verts=24),
        segment_box("ForkDn1", (1.12, -0.32), (1.94, -1.25), 0.04, 0.16, 0.07, mats["line"]),
        segment_box("ForkDn2", (1.88, -1.25), (2.78, -1.25), 0.04, 0.16, 0.07, mats["line"]),
        cyl("ForkDnJoint", 0.09, 0.072, (1.92, -1.25, 0.04), mats["line"], verts=24),
    ]

    # Stage 3A: Independent Autopsy
    box("IndPad", (2.85, 2.05, 0.16), (4.15, 1.15, 0.08), mats["land_top"])
    draw_folio("IndAutopsy", 3.55, 1.15, 0.16, mats, accent="bank", muted=False, notch=True)
    cyl("IndSealBase", 0.46, 0.12, (4.85, 1.15, 0.22), mats["land_high"])
    cyl("IndSealRing", 0.40, 0.16, (4.85, 1.15, 0.25), mats["bank"])
    cyl("IndSealCore", 0.20, 0.20, (4.85, 1.15, 0.28), mats["land_high"])

    # Stage 3B: County Grand Jury
    box("GJPad", (2.85, 2.05, 0.16), (4.15, -1.25, 0.08), mats["land_top"])
    box("GJBench", (2.25, 0.28, 0.36), (4.15, -0.70, 0.34), mats["ink"])
    for idx in range(5):
        jx = 3.25 + idx * 0.45
        box(f"Juror_{idx}", (0.28, 0.28, 0.20), (jx, -1.32, 0.26), mats["stone"])
    box("GJOutcomeBar", (2.25, 0.22, 0.08), (4.15, -1.86, 0.20), mats["line"])

    anchors = {
        "coroner": (-3.65, 0.0, 1.95),
        "gap": (-2.35, -0.25, 0.12),
        "me_slab": (-0.35, 0.0, 0.55),
        "me_hist": (-0.15, 2.15, 0.62),
        "ind_autopsy": (4.15, 1.25, 0.40),
        "grand_jury": (4.15, -1.35, 0.40),
    }

    beats_meta = []

    # Beat 1: Tight on County Coroner gate + early copper signal
    set_camera(cam, 7.6, (2.2, -9.2, 6.8), (-3.55, 0.05, 0.55))
    set_visible(gap_objs, True)
    set_visible(me_seal, False)
    set_visible(hist_objs, False)
    set_visible(fork_objs, False)
    scene.render.filepath = str(out_dir / "sys-beat-1.png")
    bpy.ops.render.render(write_still=True)
    beats_meta.append({"id": "sys-beat-1", "coords": project_pct(scene, cam, anchors)})

    # Beat 2: Pan right to State Medical Examiner + institutional history bars rising + Undetermined seal
    set_camera(cam, 8.8, (5.8, -9.8, 7.2), (-0.45, 0.25, 0.45))
    set_visible(me_seal, True)
    set_visible(hist_objs, True)
    set_visible(fork_objs, False)
    scene.render.filepath = str(out_dir / "sys-beat-2.png")
    bpy.ops.render.render(write_still=True)
    beats_meta.append({"id": "sys-beat-2", "coords": project_pct(scene, cam, anchors)})

    # Beat 3: Pull back and pan right to show the full system + Independent Autopsy / Grand Jury fork
    set_camera(cam, 12.8, (7.6, -10.8, 7.8), (0.65, 0.0, 0.40))
    set_visible(fork_objs, True)
    scene.render.filepath = str(out_dir / "sys-beat-3.png")
    bpy.ops.render.render(write_still=True)
    beats_meta.append({"id": "sys-beat-3", "coords": project_pct(scene, cam, anchors)})

    return beats_meta


beats = {
    "horn_island": render_horn_island_beats(),
    "death_investigation": render_system_beats(),
}
(out_dir / "beats.json").write_text(json.dumps(beats, indent=2) + "\n")
print("ALL_BEATS_DONE")
