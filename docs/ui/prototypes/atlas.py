"""Blender 5.3.1. Run from the repository root with --background --factory-startup --python-exit-code 1 --python docs/ui/prototypes/atlas.py."""

import json
import math
import sys
from pathlib import Path
from random import Random

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from bs_blender_kit import FlatPlateCanvas, build_emission_inks, format_num_rows, reset_flat_scene

web = Path.cwd() / "apps/web"
out = web / "public/exhibits/atlas-55dddddd67e7"
out.mkdir(exist_ok=True, parents=True)
scene, camera = reset_flat_scene(camera_name="Durham approach")


# Memorial. Project three planes of handwriting as the reader takes one step
# closer, for both desktop landscape (1440x900, 50mm) and mobile portrait
# (390x844, 35mm), plus physical camera depth-of-field focus weights.
# Only geometry leaves Blender. The browser measures and places live names.
def memorial():
    planes = (11.0, 9.0, 7.5)

    def project(x, y, z):
        point = world_to_camera_view(scene, camera, Vector((x, y, -z)))
        return [round(point.x, 5), round(1 - point.y, 5)]

    def sample_rig(res_x, res_y, lens, keyframes, opening_points):
        camera.name = "Memorial approach"
        camera.data.type = "PERSP"
        camera.data.lens = lens
        camera.data.dof.use_dof = True
        camera.data.dof.aperture_fstop = 4.0
        scene.render.resolution_x, scene.render.resolution_y = res_x, res_y
        for frame, z, focus_dist in keyframes:
            camera.location.z = z
            camera.data.dof.focus_distance = focus_dist
            camera.keyframe_insert(data_path="location", index=2, frame=frame)
            camera.data.dof.keyframe_insert(data_path="focus_distance", frame=frame)

        scene.frame_set(1)
        opening = [project(x, y, z) for (x, y, z) in opening_points]
        start = [project(1, 0, z)[0] - 0.5 for z in planes]
        scale = []
        focus = []
        for frame in range(1, 82, 5):
            scene.frame_set(frame)
            scale.append(
                [
                    round((project(1, 0, z)[0] - 0.5) / base, 5)
                    for z, base in zip(planes, start)
                ]
            )
            fd = camera.data.dof.focus_distance
            cam_z = camera.location.z
            # Optical circle-of-confusion weight per plane (1.0 in focus, gently
            # receding to 0.86 at the furthest out-of-focus plane so text stays legible).
            row_focus = []
            for z in planes:
                plane_dist = z + cam_z
                coc = abs(plane_dist - fd) / max(1.0, plane_dist)
                weight = max(0.86, min(1.0, 1.0 - coc * 0.42))
                row_focus.append(round(weight, 5))
            focus.append(row_focus)
        camera.animation_data_clear()
        camera.data.animation_data_clear()
        camera.data.dof.use_dof = False
        camera.location.z = 0
        return opening, scale, focus

    opening, scale, focus = sample_rig(
        1440,
        900,
        50,
        [(1, 0.0, 9.2), (33, -0.12, 8.6), (81, -0.40, 7.3)],
        [
            (-1.42, 1.27, 9),
            (1.55, -0.91, 9),
            (2.2, 0.81, 11),
            (-1.94, -0.69, 7.5),
        ],
    )
    portrait_opening, portrait_scale, _ = sample_rig(
        390,
        844,
        35,
        [(1, 0.0, 9.2), (33, -0.10, 8.6), (81, -0.32, 7.4)],
        [
            (-0.72, 2.45, 9),
            (0.76, -1.78, 9),
        ],
    )

    camera.name = "Durham approach"
    path = web / "src/components/patterns/memorial-wall/memorial-approach.json"
    path.write_text(
        '{\n  "opening": [\n'
        + format_num_rows(opening)
        + '\n  ],\n  "portraitOpening": [\n'
        + format_num_rows(portrait_opening)
        + '\n  ],\n  "scale": [\n'
        + format_num_rows(scale)
        + '\n  ],\n  "portraitScale": [\n'
        + format_num_rows(portrait_scale)
        + '\n  ],\n  "focus": [\n'
        + format_num_rows(focus)
        + "\n  ]\n}\n"
    )


memorial()
if "--memorial-only" in sys.argv:
    sys.exit(0)

# The track is relative to the viewport and release coordinates. Altitude is
# measured in zoom stops remaining. Pitch and compass bearing are in degrees.
for frame, altitude, pitch, bearing in [
    (1, 1, 52, 10),
    (21, 0.90, 42, 6),
    (46, 0.54, 30, -6),
    (68, 0.29, 36, -18),
    (87, 0.08, 56, -25),
    (101, 0, 66, -24),
]:
    camera.location.z = altitude
    camera.rotation_euler = (math.radians(pitch), 0, -math.radians(bearing))
    camera.keyframe_insert(data_path="location", index=2, frame=frame)
    camera.keyframe_insert(data_path="rotation_euler", frame=frame)

track = []
for frame in range(1, 102, 5):
    scene.frame_set(frame)
    track.append(
        [
            round(1 - camera.location.z, 5),
            round(math.degrees(camera.rotation_euler.x), 2),
            round(-math.degrees(camera.rotation_euler.z), 2),
        ]
    )
assert all(0 <= a[0] < b[0] <= 1 for a, b in zip(track, track[1:]))
(web / "src/components/night/durham-approach.json").write_text(
    "[\n  "
    + ",\n  ".join(
        json.dumps([int(x) if x.is_integer() else x for x in row]) for row in track
    )
    + "\n]\n"
)
camera.animation_data_clear()
inks = build_emission_inks()
canvas = FlatPlateCanvas(scene, camera, inks)
poly = canvas.poly
rect = canvas.rect
line = canvas.line
circle = canvas.circle


def render(name, w, h, scale):
    canvas.render(out / (name + ".webp"), w, h, scale)


# One fictional district. The ring has no center mark. The jurisdiction
# has neither a street grid nor a point. No record coordinates enter this scene.
for name in ["none", "ring", "dot"]:
    rng = Random(41)
    rect(0, 0, 320, 176, "paper")
    if name == "none":
        border = [
            (50, 137),
            (87, 137),
            (87, 154),
            (187, 154),
            (187, 130),
            (254, 130),
            (272, 104),
            (242, 83),
            (253, 52),
            (186, 52),
            (186, 21),
            (108, 21),
            (108, 42),
            (64, 42),
            (64, 86),
            (36, 100),
            (50, 137),
        ]
        for points in [
            [(87, 154), (87, 185)],
            [(50, 137), (-3, 142)],
            [(36, 100), (0, 87)],
            [(64, 42), (31, 42), (31, -5)],
            [(186, 21), (186, -5)],
            [(254, 130), (277, 168), (332, 164)],
            [(253, 52), (332, 52)],
        ]:
            line(points, 1.2, "stone")
        poly(border, "sand")
        line(border, 2.6, "ink")
    else:
        for x in range(-38, 345, 53):
            for y in range(-18, 181, 39):
                rect(x, y, 46, 32, "faint")
                for i in range(4):
                    for j in range(2):
                        if rng.random() < 0.14:
                            continue
                        rect(
                            x + 2 + i * 11,
                            y + 2 + j * 16,
                            rng.randrange(6, 10),
                            rng.randrange(7, 13),
                            "stone",
                        )
        line([(-6, 34), (106, 105), (182, 145), (238, 190)], 10, "paper")
        line([(-6, 34), (106, 105), (182, 145), (238, 190)], 1, "line")
        if name == "dot":
            rect(121, 60, 46, 32, "faint")
            rect(127, 64, 34, 24, "line")
            rect(134, 69, 20, 14, "paper")
    river = [
        (283 + 15 * math.sin(i * 0.032) + 7 * math.sin(i * 0.09), i)
        for i in range(-12, 193, 2)
    ]
    line(river, 19, "bank")
    line(river, 17, "water")
    if name == "ring":
        arc = [
            (
                144 + 58 * math.cos(t * math.pi / 90),
                76 + 58 * math.sin(t * math.pi / 90),
            )
            for t in range(181)
        ]
        line(arc, 9, "light")
        line(arc, 5, "copper")
    if name == "dot":
        circle(144, 76, 13, "light")
        circle(144, 76, 10, "copper")
    render(name, 320, 176, 2)

# Twelve poses for a turn from one indexed chapter to the other. The page
# bends around the spine. The sheets are symbols and contain no invented text.
for i in range(12):
    x = 80 * i + 40
    rect(x - 36, 6, 72, 42, "ink")
    for side in (-1, 1):
        for layer in (0, 2, 4):
            y = 5 + layer
            page = [
                (x, y),
                (x + side * 9, y + 3),
                (x + side * 33, y + 3),
                (x + side * 33, y + 41),
                (x + side * 10, y + 41),
                (x, y + 38),
            ]
            poly(page, "light")
            line(page + [page[0]], 1.2, "ink")
        rect(x + side * 20 - 3, 34, 6, 18, "copper")
    t = i / 11
    edge = []
    for k in range(17):
        u = k / 16
        angle = math.pi * t + 0.52 * math.sin(math.pi * t) * (1 - u)
        edge.append(
            (
                x + 32 * u * math.cos(angle),
                9 + 3 * math.sin(u * math.pi / 2) + 9 * u * math.sin(angle),
            )
        )
    # Orthographic projection of a turning leaf, viewed slightly from the foot.
    page = edge + [(a, b + 38) for a, b in reversed(edge)]
    poly(page, "light" if t < 0.5 else "faint")
    line(page + [page[0]], 1.1, "ink")
render("chapters", 80 * 12, 64, 3)


def draw_sheet(x, y, w, h, fill, border, accent_bar=None):
    rect(x, y, w, h, fill)
    line([(x, y), (x + w, y), (x + w, y + h), (x, y + h), (x, y)], 1.6, border)
    if accent_bar:
        rect(x + 4, y + h - 8, w - 8, 3, accent_bar)
    for row in range(3):
        ry = y + h - 16 - row * 8
        if ry > y + 6:
            line([(x + 6, ry), (x + w - (12 if row == 2 else 6), ry)], 1.4, "stone")


# Methodology: two independent lineages converging on a claim (counts toward corroboration).
rect(0, 0, 320, 176, "paper")
draw_sheet(24, 100, 56, 52, "light", "ink", "copper")
draw_sheet(24, 24, 56, 52, "light", "ink", "bank")
# Independent traces into distinct review checkpoints, then converging at the claim node.
line([(80, 126), (146, 126), (196, 88), (242, 88)], 3.2, "copper")
line([(80, 50), (146, 50), (196, 88), (242, 88)], 3.2, "bank")
circle(146, 126, 5.5, "light")
canvas.ring(146, 126, 5.5, 2.2, "copper")
circle(146, 50, 5.5, "light")
canvas.ring(146, 50, 5.5, 2.2, "bank")
circle(258, 88, 20, "light")
canvas.ring(258, 88, 20, 3.0, "copper")
circle(258, 88, 9, "copper")
render("corrob-independent", 320, 176, 2)

# Methodology: one upstream source copied by two secondary pages (single lineage, never counts as two).
rect(0, 0, 320, 176, "paper")
draw_sheet(22, 62, 52, 52, "light", "ink", "line")
# Single source fans out into two derivative pages.
line([(74, 88), (112, 126), (132, 126)], 2.2, "line")
line([(74, 88), (112, 50), (132, 50)], 2.2, "line")
draw_sheet(132, 102, 48, 46, "faint", "line")
draw_sheet(132, 28, 48, 46, "faint", "line")
# Derivative lines converge as dashed traces (no independent second root).
canvas.dashed_line((180, 126), (238, 88), 2.2, "stone", dash=5.5, gap=4.0)
canvas.dashed_line((180, 50), (238, 88), 2.2, "stone", dash=5.5, gap=4.0)
circle(258, 88, 20, "faint")
canvas.ring(258, 88, 20, 2.4, "line")
circle(258, 88, 7, "stone")
render("corrob-echo", 320, 176, 2)
