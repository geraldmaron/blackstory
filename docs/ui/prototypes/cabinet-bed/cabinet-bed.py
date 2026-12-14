"""Offline Blender 5.3.1 schematic scene generator for Sarah E. Goode's Cabinet Bed.

Primary patent source:
  Sarah E. Goode, "Cabinet-Bed", U.S. Patent 322,177, July 14, 1885.
  https://patents.google.com/patent/US322177A/en

Schematic scope:
  - Stationary middle frame A stays fixed at center.
  - Head section B (left, -X) and foot section C (right, +X) hinge on opposite
    sides of A and stand vertically together as a cabinet box when folded.
  - B carries desk D (writing tabletop + pigeonhole compartments), which spans
    over C in desk form and rotates rigidly with B to become the headboard when
    unfolded.
  - Auxiliary support E rises inside fixed center A as B and C lower.
  - Two jointed side braces (one along each side) straighten horizontally when
    the bed is open.

All geometry, proportions, timing, colors, and intermediate motion are schematic
interpretations for comprehension testing, not archival measurements.

Usage (from repo root, no file I/O performed by this script):
  Stills (frames 1, 49, 97):
    blender --background --factory-startup --python docs/ui/prototypes/cabinet-bed/cabinet-bed.py \
      -o /tmp/cabinet-bed-still-#### -f 1,49,97
  Full animation (frames 1..97):
    blender --background --factory-startup --python docs/ui/prototypes/cabinet-bed/cabinet-bed.py \
      -o /tmp/cabinet-bed-anim-#### -a
"""

import math
import bpy
from mathutils import Vector

# ---------------------------------------------------------------------------
# Brand palette (docs/ui/brand.md swatches + flat warm muted neutrals)
# ---------------------------------------------------------------------------
HEX_ARCHIVE_PAPER = "#F4EFE5"  # Background canvas
HEX_SURFACE = "#FBF8F2"        # Mattress / bedding interior
HEX_RULE = "#D7D0C4"           # Floor baseline / trim
HEX_INK = "#161616"            # Freestyle technical ink lines
HEX_STONE = "#6D675F"          # Stationary middle frame A (fixed anchor)
HEX_CASE = "#CBBBA8"           # Head section B and foot section C wood case
HEX_DESK = "#BFA489"           # Desk D tabletop and pigeonhole hutch
HEX_SUPPORT_E = "#8C8377"      # Auxiliary support E frame
HEX_COPPER = "#B86B2A"         # Copper Pin: hinges, pivot pins, jointed braces

# ---------------------------------------------------------------------------
# Schematic dimensions (unitless schematic proportions; not patent measurements)
# ---------------------------------------------------------------------------
HALF_A = 0.25          # Pivot X offset for B (-HALF_A) and C (+HALF_A)
Z_PIVOT = 0.24         # Hinge Z height above floor (z = 0)
HALF_Y = 0.52          # Half width of bed / cabinet along Y
RAIL_H = 0.16          # Bed box side-rail depth
CASE_T = 0.035         # Outer panel thickness
L_B = 0.70             # Head section B length
L_C = 0.66             # Foot section C length

# Desk D (rigidly attached in B's local frame)
DESK_Z0 = 0.70         # Underside of tabletop (world z = 0.94 folded; clears C at 0.90)
DESK_THICK = 0.035     # Tabletop thickness
DESK_X0 = -0.02        # Slight back overhang
DESK_X1 = 0.56         # Front overhang spanning over C (world x = +0.31 folded)
HUTCH_X1 = 0.22        # Pigeonhole depth along B's local +X
HUTCH_Z1 = 0.95        # Top of pigeonhole hutch (world z = 1.19 folded)

# Auxiliary support E (rises in center A)
E_HALF_X = 0.21        # Leaves clean reveal gap inside +/-HALF_A
E_Z_TOP_FOLDED = 0.220 # Rests cleanly below Z_PIVOT when folded
E_Z_TOP_OPEN = 0.385   # Flush with top of B and C mattresses when open

# Each side brace runs from B to C. Its knee rises as the ends swing in.
BRACE_HEIGHT = 0.18
BRACE_INSET = 0.05
BRACE_LINK_LEN = HALF_A + BRACE_HEIGHT

# Timeline (97 frames at 24 fps, brief holds at desk / mid / bed)
FRAME_START = 1
FRAME_MID = 49
FRAME_END = 97


def srgb_channel_to_linear(channel: float) -> float:
    if channel <= 0.04045:
        return channel / 12.92
    return ((channel + 0.055) / 1.055) ** 2.4


def hex_to_linear_rgb(hex_color: str) -> tuple[float, float, float]:
    h = hex_color.lstrip("#")
    r = srgb_channel_to_linear(int(h[0:2], 16) / 255.0)
    g = srgb_channel_to_linear(int(h[2:4], 16) / 255.0)
    b = srgb_channel_to_linear(int(h[4:6], 16) / 255.0)
    return (r, g, b)


def hex_to_linear_rgba(hex_color: str, scale: float = 1.0) -> tuple[float, float, float, float]:
    r, g, b = hex_to_linear_rgb(hex_color)
    return (
        min(1.0, max(0.0, r * scale)),
        min(1.0, max(0.0, g * scale)),
        min(1.0, max(0.0, b * scale)),
        1.0,
    )


def get_mix_socket(node, name: str, socket_type: str):
    for sock in node.inputs:
        if sock.name == name and sock.type == socket_type:
            return sock
    raise KeyError(f"Socket {name!r} ({socket_type}) not found on {node.name}")


def make_flat_material(
    name: str,
    hex_color: str,
    shade_dark: float = 0.84,
    shade_light: float = 1.06,
):
    """Create a fast CPU Cycles flat emission material with subtle normal-based face tones."""
    mat = bpy.data.materials.new(name=name)

    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    emit = nt.nodes.new("ShaderNodeEmission")
    emit.inputs["Strength"].default_value = 1.0

    geom = nt.nodes.new("ShaderNodeNewGeometry")
    dot = nt.nodes.new("ShaderNodeVectorMath")
    dot.operation = "DOT_PRODUCT"
    key_dir = Vector((0.35, -0.55, 0.76)).normalized()
    dot.inputs[1].default_value = (key_dir.x, key_dir.y, key_dir.z)

    map_range = nt.nodes.new("ShaderNodeMapRange")
    map_range.clamp = True
    map_range.inputs["From Min"].default_value = -0.75
    map_range.inputs["From Max"].default_value = 0.90
    map_range.inputs["To Min"].default_value = 0.0
    map_range.inputs["To Max"].default_value = 1.0

    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.clamp_result = True
    get_mix_socket(mix, "A", "RGBA").default_value = hex_to_linear_rgba(hex_color, shade_dark)
    get_mix_socket(mix, "B", "RGBA").default_value = hex_to_linear_rgba(hex_color, shade_light)

    nt.links.new(geom.outputs["Normal"], dot.inputs[0])
    nt.links.new(dot.outputs["Value"], map_range.inputs["Value"])
    nt.links.new(map_range.outputs["Result"], get_mix_socket(mix, "Factor", "VALUE"))
    nt.links.new(mix.outputs["Result"], emit.inputs["Color"])
    nt.links.new(emit.outputs["Emission"], out.inputs["Surface"])

    return mat


def create_box(
    name: str,
    x0: float,
    x1: float,
    y0: float,
    y1: float,
    z0: float,
    z1: float,
    material,
    collection,
    parent=None,
    location=(0.0, 0.0, 0.0),
):
    """Create a rigid box mesh with outward-facing normals."""
    verts = [
        (x0, y0, z0),
        (x1, y0, z0),
        (x1, y1, z0),
        (x0, y1, z0),
        (x0, y0, z1),
        (x1, y0, z1),
        (x1, y1, z1),
        (x0, y1, z1),
    ]
    faces = [
        (0, 3, 2, 1),  # -Z
        (4, 5, 6, 7),  # +Z
        (0, 1, 5, 4),  # -Y
        (2, 3, 7, 6),  # +Y
        (0, 4, 7, 3),  # -X
        (1, 2, 6, 5),  # +X
    ]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()

    obj = bpy.data.objects.new(name, mesh)
    obj.location = location
    obj.data.materials.append(material)
    collection.objects.link(obj)
    if parent is not None:
        obj.parent = parent
    return obj


def create_pin_y(
    name: str,
    cx: float,
    cz: float,
    y0: float,
    y1: float,
    radius: float,
    material,
    collection,
    parent=None,
    segments: int = 16,
):
    """Create a cylindrical hinge or brace pivot pin aligned along Y."""
    verts = []
    for y in (y0, y1):
        for i in range(segments):
            ang = 2.0 * math.pi * i / segments
            verts.append((cx + radius * math.cos(ang), y, cz + radius * math.sin(ang)))

    faces = []
    # Side quads (outward-facing normals)
    for i in range(segments):
        nxt = (i + 1) % segments
        faces.append((i, segments + i, segments + nxt, nxt))
    # Caps (-Y and +Y)
    faces.append(tuple(range(segments)))
    faces.append(tuple(range(2 * segments - 1, segments - 1, -1)))

    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()

    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(material)
    collection.objects.link(obj)
    if parent is not None:
        obj.parent = parent
    return obj


def create_empty(name: str, location, collection, parent=None):
    obj = bpy.data.objects.new(name, None)
    obj.location = location
    collection.objects.link(obj)
    if parent is not None:
        obj.parent = parent
    return obj


def progress_for_frame(frame: int) -> float:
    """Return normalized unfold progress t in [0, 1] with holds at 1..12, 45..53, 85..97."""
    if frame <= 12:
        return 0.0
    if frame < 45:
        u = (frame - 12) / (45 - 12)
        return 0.5 * (0.5 - 0.5 * math.cos(math.pi * u))
    if frame <= 53:
        return 0.5
    if frame < 85:
        u = (frame - 53) / (85 - 53)
        return 0.5 + 0.5 * (0.5 - 0.5 * math.cos(math.pi * u))
    return 1.0


def configure_render_and_world(scene):
    """Configure fast CPU Cycles, Standard view transform, 960x540 PNG, Freestyle ink."""
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 16
    scene.cycles.use_adaptive_sampling = False
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 0
    scene.cycles.diffuse_bounces = 0
    scene.cycles.glossy_bounces = 0
    scene.cycles.transmission_bounces = 0
    scene.cycles.volume_bounces = 0
    scene.cycles.transparent_max_bounces = 0

    scene.render.resolution_x = 960
    scene.render.resolution_y = 540
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.fps = 24
    scene.frame_start = FRAME_START
    scene.frame_end = FRAME_END

    # Standard view transform for exact brand swatch fidelity
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = 0.0
    scene.view_settings.gamma = 1.0

    # Archive Paper flat background
    world = bpy.data.worlds.new("ArchivePaperWorld")
    scene.world = world
    nt = world.node_tree
    nt.nodes.clear()
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Color"].default_value = hex_to_linear_rgba(HEX_ARCHIVE_PAPER, 1.0)
    bg.inputs["Strength"].default_value = 1.0
    out = nt.nodes.new("ShaderNodeOutputWorld")
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])

    # Crisp flat ink technical lines via Freestyle
    scene.render.use_freestyle = True
    scene.render.line_thickness_mode = "ABSOLUTE"
    scene.render.line_thickness = 1.35

    view_layer = scene.view_layers[0]
    view_layer.use_freestyle = True
    fs = view_layer.freestyle_settings
    fs.crease_angle = math.radians(60.0)
    if len(fs.linesets) == 0:
        lineset = fs.linesets.new("TechnicalInk")
    else:
        lineset = fs.linesets[0]
        lineset.name = "TechnicalInk"
    lineset.select_silhouette = True
    lineset.select_border = True
    lineset.select_crease = True
    lineset.select_edge_mark = False
    if lineset.linestyle is None:
        lineset.linestyle = bpy.data.linestyles.new("Ink")
    lineset.linestyle.color = hex_to_linear_rgb(HEX_INK)
    lineset.linestyle.thickness = 1.35


def setup_camera(scene, collection):
    """Consistent 3/4 orthographic cutaway viewpoint framing all states with margin."""
    cam_data = bpy.data.cameras.new("OrthoCutawayCam")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = 3.25
    cam_data.sensor_fit = "HORIZONTAL"
    cam_data.clip_start = 0.1
    cam_data.clip_end = 50.0

    cam_obj = bpy.data.objects.new("OrthoCutawayCam", cam_data)
    collection.objects.link(cam_obj)

    target = Vector((-0.14, 0.0, 0.56))
    az = math.radians(32.0)
    el = math.radians(17.0)
    view_dir = Vector((
        math.sin(az) * math.cos(el),
        -math.cos(az) * math.cos(el),
        math.sin(el),
    )).normalized()
    cam_obj.location = target + view_dir * 8.0
    cam_obj.rotation_euler = (target - cam_obj.location).to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam_obj
    return cam_obj


def world_box_corners(obj) -> list[Vector]:
    """Return world-space bounding-box corners of a mesh object."""
    return [obj.matrix_world @ Vector(corner) for corner in obj.bound_box]


def build_scene():
    if not bpy.app.background:
        raise RuntimeError("Build in background mode to protect the open project.")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    configure_render_and_world(scene)

    col = bpy.data.collections.new("CabinetBed")
    scene.collection.children.link(col)

    # Materials
    mat_rule = make_flat_material("MatRuleFloor", HEX_RULE, 0.96, 1.02)
    mat_frame_a = make_flat_material("MatFrameA", HEX_STONE, 0.80, 1.08)
    mat_case = make_flat_material("MatCaseBC", HEX_CASE, 0.53, 1.06)
    mat_desk = make_flat_material("MatDeskD", HEX_DESK, 0.53, 1.06)
    mat_mattress = make_flat_material("MatMattress", HEX_SURFACE, 0.92, 1.02)
    mat_support_e = make_flat_material("MatSupportE", HEX_SUPPORT_E, 0.60, 1.06)
    mat_copper = make_flat_material("MatCopperCue", HEX_COPPER, 0.86, 1.08)

    # Subtle drafting floor reference strip (z = -0.012..0.0)
    create_box(
        "FloorBaseline",
        -1.30, 1.00, -0.58, 0.58, -0.012, 0.0,
        mat_rule, col,
    )

    # -----------------------------------------------------------------------
    # 1. Stationary Middle Frame A (fixed at origin)
    # -----------------------------------------------------------------------
    frame_a = create_empty("FrameA_Fixed", (0.0, 0.0, 0.0), col)
    # Four corner posts / legs resting on floor
    post_w = 0.055
    for sx, tag_x in ((-1, "L"), (1, "R")):
        x0 = sx * (HALF_A + 0.01) - (post_w if sx > 0 else 0.0)
        x1 = x0 + post_w
        for sy, tag_y in ((-1, "F"), (1, "B")):
            y0 = sy * HALF_Y - (post_w if sy > 0 else 0.0)
            y1 = y0 + post_w
            top_z = Z_PIVOT
            create_box(
                f"FrameA_Post_{tag_x}{tag_y}",
                x0, x1, y0, y1, 0.0, top_z,
                mat_frame_a, col, parent=frame_a,
            )

    # Back (+Y) structural apron panel (visible behind cutaway)
    create_box(
        "FrameA_BackPanel",
        -HALF_A + 0.02, HALF_A - 0.02, HALF_Y - 0.04, HALF_Y, 0.04, Z_PIVOT,
        mat_frame_a, col, parent=frame_a,
    )
    # Cutaway low front (-Y) plinth rail (leaves interior E and hinges visible)
    create_box(
        "FrameA_FrontRail",
        -HALF_A + 0.02, HALF_A - 0.02, -HALF_Y, -HALF_Y + 0.04, 0.03, 0.09,
        mat_frame_a, col, parent=frame_a,
    )
    # Transverse floor stretchers on left and right ends of A
    for sx, tag in ((-1, "L"), (1, "R")):
        x0 = sx * HALF_A - 0.025
        create_box(
            f"FrameA_EndRail_{tag}",
            x0, x0 + 0.05, -HALF_Y + 0.04, HALF_Y - 0.04, 0.03, 0.10,
            mat_frame_a, col, parent=frame_a,
        )

    # Copper hinge pins on opposite sides of A (pivots for B and C)
    for sx, tag in ((-1, "B"), (1, "C")):
        create_pin_y(
            f"HingePin_{tag}",
            sx * HALF_A, Z_PIVOT, -HALF_Y - 0.025, HALF_Y + 0.025, 0.020,
            mat_copper, col, parent=frame_a,
        )

    # -----------------------------------------------------------------------
    # 2. Head Section B (pivots at (-HALF_A, 0, Z_PIVOT), rotates 0 -> -90 deg Y)
    # -----------------------------------------------------------------------
    pivot_b = create_empty("HeadSectionB_Pivot", (-HALF_A, 0.0, Z_PIVOT), col)

    # Outer case / underside panel
    create_box(
        "HeadB_OuterPanel",
        0.0, CASE_T, -HALF_Y, HALF_Y, 0.0, L_B,
        mat_case, col, parent=pivot_b,
    )
    # Back (+Y) side rail
    create_box(
        "HeadB_BackRail",
        CASE_T, RAIL_H, HALF_Y - 0.04, HALF_Y, 0.0, L_B,
        mat_case, col, parent=pivot_b,
    )
    # Cutaway low front (-Y) side rail
    create_box(
        "HeadB_FrontRailCutaway",
        CASE_T, 0.075, -HALF_Y, -HALF_Y + 0.035, 0.0, L_B,
        mat_case, col, parent=pivot_b,
    )
    # Mattress pad inside B
    create_box(
        "HeadB_Mattress",
        CASE_T + 0.005, 0.145, -HALF_Y + 0.055, HALF_Y - 0.055, 0.025, L_B - 0.025,
        mat_mattress, col, parent=pivot_b,
    )

    # -----------------------------------------------------------------------
    # 3. Desk D (rigidly carried on Head Section B)
    # -----------------------------------------------------------------------
    desk_tabletop = create_box(
        "DeskD_Tabletop",
        DESK_X0, DESK_X1, -HALF_Y - 0.02, HALF_Y + 0.02, DESK_Z0, DESK_Z0 + DESK_THICK,
        mat_desk, col, parent=pivot_b,
    )
    # Pigeonhole hutch sitting on Desk D (back panel, top cap, mid shelf, cheeks, dividers)
    h_z0 = DESK_Z0 + DESK_THICK
    create_box(
        "DeskD_HutchBack",
        0.0, 0.025, -HALF_Y, HALF_Y, h_z0, HUTCH_Z1,
        mat_desk, col, parent=pivot_b,
    )
    create_box(
        "DeskD_HutchTop",
        0.0, HUTCH_X1, -HALF_Y, HALF_Y, HUTCH_Z1 - 0.025, HUTCH_Z1,
        mat_desk, col, parent=pivot_b,
    )
    create_box(
        "DeskD_HutchMidShelf",
        0.025, HUTCH_X1 - 0.015, -HALF_Y + 0.025, HALF_Y - 0.025,
        h_z0 + 0.095, h_z0 + 0.112,
        mat_desk, col, parent=pivot_b,
    )
    # Side cheeks of the hutch
    for sy, ytag in ((-1, "F"), (1, "B")):
        y0 = -HALF_Y if sy < 0 else HALF_Y - 0.025
        create_box(
            f"DeskD_HutchCheek_{ytag}",
            0.025, HUTCH_X1, y0, y0 + 0.025, h_z0, HUTCH_Z1 - 0.025,
            mat_desk, col, parent=pivot_b,
        )
    # 3 vertical pigeonhole dividers (forming 2 rows x 4 compartments)
    for idx, yc in enumerate((-0.25, 0.0, 0.25)):
        create_box(
            f"DeskD_PigeonholeDivider_{idx + 1}",
            0.025, HUTCH_X1 - 0.015, yc - 0.010, yc + 0.010, h_z0, HUTCH_Z1 - 0.025,
            mat_desk, col, parent=pivot_b,
        )

    # -----------------------------------------------------------------------
    # 4. Foot Section C (pivots at (+HALF_A, 0, Z_PIVOT), rotates 0 -> +90 deg Y)
    # -----------------------------------------------------------------------
    pivot_c = create_empty("FootSectionC_Pivot", (HALF_A, 0.0, Z_PIVOT), col)

    foot_outer = create_box(
        "FootC_OuterPanel",
        -CASE_T, 0.0, -HALF_Y, HALF_Y, 0.0, L_C,
        mat_case, col, parent=pivot_c,
    )
    create_box(
        "FootC_BackRail",
        -RAIL_H, -CASE_T, HALF_Y - 0.04, HALF_Y, 0.0, L_C,
        mat_case, col, parent=pivot_c,
    )
    create_box(
        "FootC_FrontRailCutaway",
        -0.075, -CASE_T, -HALF_Y, -HALF_Y + 0.035, 0.0, L_C,
        mat_case, col, parent=pivot_c,
    )
    # Paired front panels suggested by Fig. 1.
    for i, y in enumerate((-0.24, 0.24)):
        create_box(
            f"FootC_FrontPanel_{i}", 0, 0.014, y - 0.20, y + 0.20,
            0.09, L_C - 0.055, mat_desk, col, parent=pivot_c,
        )
    # Low footboard lip at outer end of C
    create_box(
        "FootC_EndCap",
        -RAIL_H - 0.02, 0.0, -HALF_Y, HALF_Y, L_C - 0.025, L_C,
        mat_case, col, parent=pivot_c,
    )
    create_box(
        "FootC_Mattress",
        -0.145, -CASE_T - 0.005, -HALF_Y + 0.055, HALF_Y - 0.055, 0.025, L_C - 0.03,
        mat_mattress, col, parent=pivot_c,
    )

    # -----------------------------------------------------------------------
    # The specification mentions legs but leaves their exact motion open.
    # Keep them vertical in this schematic as the case turns behind them.
    legs = []
    for side, sx, pivot, length in (("Head", -1, pivot_b, L_B), ("Foot", 1, pivot_c, L_C)):
        for sy in (-1, 1):
            leg = create_box(
                f"Leg_{side}_{sy}", -0.021, 0.021, -0.022, 0.022, -Z_PIVOT + 0.022, 0.0,
                mat_case, col, parent=pivot,
                location=(sx * 0.022, sy * (HALF_Y - 0.034), length - 0.055),
            )
            y = sy * (HALF_Y - 0.034)
            create_pin_y(
                f"LegPivot_{side}_{sy}", sx * 0.022, length - 0.055,
                y - 0.026, y + 0.026, 0.026, mat_case, col, parent=pivot,
            )
            legs.append((leg, sx))

    # 5. Auxiliary Support E (rises vertically in center A as B and C lower)
    # -----------------------------------------------------------------------
    support_e = create_empty("AuxiliarySupportE", (0.0, 0.0, E_Z_TOP_FOLDED), col)
    # Center support frame (under center mattress pad)
    create_box(
        "SupportE_Deck",
        -E_HALF_X, E_HALF_X, -HALF_Y + 0.05, HALF_Y - 0.05, -0.145, -0.105,
        mat_support_e, col, parent=support_e,
    )
    # Center mattress pad bridging B and C when open
    create_box(
        "SupportE_Mattress",
        -E_HALF_X + 0.005, E_HALF_X - 0.005, -HALF_Y + 0.055, HALF_Y - 0.055, -0.105, 0.0,
        mat_mattress, col, parent=support_e,
    )
    # One two-link brace per side, pinned to the folding rails on B and C.
    braces = []
    for sy, side in ((-1, "Near"), (1, "Far")):
        y = sy * (HALF_Y + 0.022)
        knee = create_pin_y(f"Knee_{side}", 0, 0, -0.019, 0.019, 0.019, mat_copper, col)
        for sx, end, pivot in ((-1, "Head", pivot_b), (1, "Foot", pivot_c)):
            create_pin_y(
                f"Pin_{side}_{end}", -sx * BRACE_INSET, BRACE_HEIGHT,
                y - 0.025, y + 0.025, 0.017, mat_copper, col, parent=pivot,
            )
            link = create_box(
                f"Brace_{side}_{end}", 0, BRACE_LINK_LEN, -0.009, 0.009,
                -0.013, 0.013, mat_copper, col,
            )
            braces.append((sx, y, knee, link, pivot))

    # -----------------------------------------------------------------------
    # Animate frames 1..97 with ordinary Blender keyframes (no action.fcurves)
    # -----------------------------------------------------------------------
    for frame in range(FRAME_START, FRAME_END + 1):
        t = progress_for_frame(frame)
        phi = t * (0.5 * math.pi)  # 0..90 deg

        # Head section B rotates -phi around Y; Foot section C rotates +phi around Y
        pivot_b.rotation_euler = (0.0, -phi, 0.0)
        pivot_b.keyframe_insert(data_path="rotation_euler", frame=frame)

        pivot_c.rotation_euler = (0.0, phi, 0.0)
        pivot_c.keyframe_insert(data_path="rotation_euler", frame=frame)

        for leg, sx in legs:
            leg.rotation_euler.y = -sx * phi
            leg.keyframe_insert(data_path="rotation_euler", frame=frame)

        # Auxiliary support E rises smoothly (cubic curve guarantees clearance at all angles)
        e_z = E_Z_TOP_FOLDED + (E_Z_TOP_OPEN - E_Z_TOP_FOLDED) * (t ** 3)
        support_e.location = (0.0, 0.0, e_z)
        support_e.keyframe_insert(data_path="location", frame=frame)

        # Symmetry puts the joint over the center. Keep each arm rigid.
        reach = HALF_A + BRACE_HEIGHT * math.sin(phi) - BRACE_INSET * math.cos(phi)
        anchor_z = Z_PIVOT + BRACE_HEIGHT * math.cos(phi) + BRACE_INSET * math.sin(phi)
        rise = math.sqrt(max(0, BRACE_LINK_LEN ** 2 - reach ** 2))
        for sx, y, knee, link, _ in braces:
            if sx == -1:
                knee.location = (0, y, anchor_z + rise)
                knee.keyframe_insert(data_path="location", frame=frame)
            link.location = knee.location
            link.rotation_euler.y = math.atan2(rise, sx * reach)
            link.keyframe_insert(data_path="location", frame=frame)
            link.keyframe_insert(data_path="rotation_euler", frame=frame)

    cam_obj = setup_camera(scene, col)

    # -----------------------------------------------------------------------
    # Lightweight kinematic, clearance, and framing assertions
    # -----------------------------------------------------------------------
    run_assertions(scene, col, cam_obj, frame_a, pivot_b, pivot_c, desk_tabletop, foot_outer, support_e, braces)

    for label, frame in (("Writing desk", FRAME_START), ("Opening", FRAME_MID), ("Bed", FRAME_END)):
        scene.timeline_markers.new(label, frame=frame)
    scene.render.filepath = "//cabinet-bed-####"
    # Reset timeline to Frame 1 ready for CLI rendering
    scene.frame_set(FRAME_START)
    print(
        f"Cabinet Bed scene ready: frames {FRAME_START}..{FRAME_END} "
        f"(stills {FRAME_START}, {FRAME_MID}, {FRAME_END}), "
        f"{scene.render.resolution_x}x{scene.render.resolution_y} PNG, CPU Cycles Standard."
    )


def run_assertions(scene, col, cam_obj, frame_a, pivot_b, pivot_c, desk_tabletop, foot_outer, support_e, braces):
    # 1. Fixed center A never moves across key frames
    for f in (FRAME_START, FRAME_MID, FRAME_END):
        scene.frame_set(f)
        assert frame_a.location.length < 1e-6, f"Frame A moved at frame {f}"
        assert Vector(frame_a.rotation_euler).length < 1e-6, f"Frame A rotated at frame {f}"

    # 2. Folded desk state (Frame 1)
    scene.frame_set(FRAME_START)
    assert abs(pivot_b.rotation_euler.y) < 1e-5, "Head B not vertical at frame 1"
    assert abs(pivot_c.rotation_euler.y) < 1e-5, "Foot C not vertical at frame 1"
    desk_corners_1 = world_box_corners(desk_tabletop)
    foot_corners_1 = world_box_corners(foot_outer)
    assert max(p.x for p in desk_corners_1) > HALF_A, "Desk D does not span over C when folded"
    assert min(p.z for p in desk_corners_1) > max(p.z for p in foot_corners_1) + 0.02, (
        "Desk D does not clear top of Foot C when folded"
    )
    e_z_folded = support_e.location.z

    # 3. Mid-unfold state (Frame 49)
    scene.frame_set(FRAME_MID)
    assert abs(pivot_b.rotation_euler.y + 0.25 * math.pi) < 1e-4, "Head B not at -45 deg at frame 49"
    assert abs(pivot_c.rotation_euler.y - 0.25 * math.pi) < 1e-4, "Foot C not at +45 deg at frame 49"

    # 4. Open bed state (Frame 97)
    scene.frame_set(FRAME_END)
    assert abs(pivot_b.rotation_euler.y + 0.5 * math.pi) < 1e-4, "Head B not horizontal at frame 97"
    assert abs(pivot_c.rotation_euler.y - 0.5 * math.pi) < 1e-4, "Foot C not horizontal at frame 97"
    desk_corners_97 = world_box_corners(desk_tabletop)
    foot_corners_97 = world_box_corners(foot_outer)
    assert max(p.x for p in desk_corners_97) < -0.90, "Desk D did not rotate to head end"
    assert max(p.z for p in desk_corners_97) > 0.75, "Desk D headboard too low when open"
    assert min(p.z for p in desk_corners_97) > 0.15, "Desk D headboard intersects floor"
    assert max(p.x for p in foot_corners_97) > 0.85, "Foot C did not unfold to foot end"

    e_z_open = support_e.location.z
    assert e_z_open > e_z_folded + 0.12, "Auxiliary support E did not rise when unfolded"
    assert abs(support_e.location.x) < 1e-6, "Auxiliary support E shifted off center"

    for obj in col.objects:
        if obj.name.startswith("Leg_"):
            assert abs(min(pt.z for pt in world_box_corners(obj))) < 1e-5

    for _, _, knee, _, _ in braces:
        assert abs(knee.location.z - Z_PIVOT - BRACE_INSET) < 1e-5

    # 5. Analytic clearance of Auxiliary Support E under B and C across all frames
    for f in range(FRAME_START, FRAME_END + 1):
        t = progress_for_frame(f)
        phi = t * (0.5 * math.pi)
        e_z = E_Z_TOP_FOLDED + (E_Z_TOP_OPEN - E_Z_TOP_FOLDED) * (t ** 3)
        gap_x = HALF_A - E_HALF_X
        if RAIL_H * math.cos(phi) >= gap_x:
            z_rail_at_e = Z_PIVOT + gap_x * math.tan(phi)
            assert e_z < z_rail_at_e - 0.01, f"Support E clearance violation at frame {f}"

    # Check the actual endpoints of the animated links and camera margins.
    cam_inv = cam_obj.matrix_world.inverted()
    ortho_w = cam_obj.data.ortho_scale
    ortho_h = ortho_w * (scene.render.resolution_y / scene.render.resolution_x)
    for f in range(FRAME_START, FRAME_END + 1):
        scene.frame_set(f)
        for sx, y, knee, link, pivot in braces:
            pin = pivot.matrix_world @ Vector((-sx * BRACE_INSET, y, BRACE_HEIGHT))
            tip = link.matrix_world @ Vector((BRACE_LINK_LEN, 0, 0))
            assert (tip - pin).length < 1e-5, f"Detached brace at {f}"
            assert (link.location - knee.location).length < 1e-5
        for obj in col.objects:
            if obj.type != "MESH" or obj.name == "FloorBaseline":
                continue
            for pt in world_box_corners(obj):
                p_cam = cam_inv @ pt
                u = 0.5 + p_cam.x / ortho_w
                v = 0.5 + p_cam.y / ortho_h
                assert 0.03 <= u <= 0.97, f"{obj.name} out of horizontal margin at frame {f}: u={u:.3f}"
                assert 0.03 <= v <= 0.97, f"{obj.name} out of vertical margin at frame {f}: v={v:.3f}"


if __name__ == "__main__":
    build_scene()
