"""Blender 5.3.1. Run from the repository root with --background --factory-startup --python-exit-code 1 --python docs/ui/prototypes/atlas.py."""

import json
import math
import sys
from pathlib import Path
from random import Random

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

web = Path.cwd() / "apps/web"
out = web / "public/exhibits/atlas-bd1102c9186b"
out.mkdir(exist_ok=True, parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
camera = bpy.data.objects.new("Durham approach", bpy.data.cameras.new("Rostrum"))
scene.collection.objects.link(camera)
scene.camera = camera


# Memorial. Project three planes of handwriting as the reader takes one step
# closer. Only geometry leaves Blender. The browser measures and places live names.
def memorial():
    camera.name = "Memorial approach"
    camera.data.type = "PERSP"
    camera.data.lens = 50
    scene.render.resolution_x, scene.render.resolution_y = 1440, 900
    for frame, z in [(1, 0), (33, -0.12), (81, -0.4)]:
        camera.location.z = z
        camera.keyframe_insert(data_path="location", index=2, frame=frame)

    def project(x, y, z):
        point = world_to_camera_view(scene, camera, Vector((x, y, -z)))
        return [round(point.x, 5), round(1 - point.y, 5)]

    planes = (11, 9, 7.5)
    scene.frame_set(1)
    # Alternating upper and lower positions. The first pair fits a narrow wall.
    opening = [
        project(-1.42, 1.27, 9),
        project(1.55, -0.91, 9),
        project(2.2, 0.81, 11),
        project(-1.94, -0.69, 7.5),
    ]
    start = [project(1, 0, z)[0] - 0.5 for z in planes]
    scale = []
    for frame in range(1, 82, 5):
        scene.frame_set(frame)
        scale.append(
            [
                round((project(1, 0, z)[0] - 0.5) / base, 5)
                for z, base in zip(planes, start)
            ]
        )
    camera.animation_data_clear()
    camera.location.z = 0
    camera.name = "Durham approach"
    path = web / "src/components/patterns/memorial-wall/memorial-approach.json"

    def rows(values):
        return ",\n".join(
            "    " + json.dumps([int(n) if n.is_integer() else n for n in row])
            for row in values
        )

    path.write_text(
        '{\n  "opening": [\n' + rows(opening) + '\n  ],\n  "scale": [\n' + rows(scale) + '\n  ]\n}\n'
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
camera.data.type = "ORTHO"
camera.rotation_euler = (0, 0, 0)
scene.render.engine = "CYCLES"
scene.cycles.samples = 12
scene.cycles.use_denoising = False
scene.render.film_transparent = True
scene.render.image_settings.file_format = "WEBP"
scene.render.image_settings.quality = 92
scene.view_settings.view_transform = "Standard"
scene.render.resolution_percentage = 100

# Flat inks. One mesh per plate, stacked in print order under an orthographic camera.
inks = {}
for name, rgb in dict(
    paper="F7F3EE",
    light="FFFCF6",
    ink="272520",
    faint="DCD4C6",
    stone="B9AE9B",
    line="746C5E",
    copper="984824",
    sand="E9BF85",
    water="BDD0CC",
    bank="50716F",
).items():
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    nodes = material.node_tree.nodes
    ink = nodes.new("ShaderNodeEmission")
    ink.inputs[0].default_value = (
        *[((int(rgb[i : i + 2], 16) / 255 + 0.055) / 1.055) ** 2.4 for i in (0, 2, 4)],
        1,
    )
    material.node_tree.links.new(ink.outputs[0], nodes.get("Material Output").inputs[0])
    inks[name] = material

verts, faces, colors = [], [], []


def poly(points, color):
    faces.append(tuple(range(len(verts), len(verts) + len(points))))
    verts.extend((x, y, len(faces) * 0.002) for x, y in points)
    colors.append(color)


def rect(x, y, w, h, color):
    poly([(x, y), (x + w, y), (x + w, y + h), (x, y + h)], color)


def line(points, width, color):
    for (x, y), (u, v) in zip(points, points[1:]):
        angle = math.atan2(v - y, u - x)
        a, b = math.cos(angle) * width / 2, math.sin(angle) * width / 2
        poly(
            [
                (x - b - a, y + a - b),
                (x + b - a, y - a - b),
                (u + b + a, v - a + b),
                (u - b + a, v + a + b),
            ],
            color,
        )


def circle(x, y, r, color):
    poly(
        [
            (x + r * math.cos(t * math.pi / 48), y + r * math.sin(t * math.pi / 48))
            for t in range(96)
        ],
        color,
    )


def render(name, w, h, scale):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    for mat in inks.values():
        mesh.materials.append(mat)
    for face, color in zip(mesh.polygons, colors):
        face.material_index = list(inks).index(color)
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    camera.location = (w / 2, h / 2, 50)
    camera.data.ortho_scale = w
    scene.render.resolution_x = w * scale
    scene.render.resolution_y = h * scale
    scene.render.filepath = str(out / (name + ".webp"))
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(obj, do_unlink=True)
    verts.clear()
    faces.clear()
    colors.clear()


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
