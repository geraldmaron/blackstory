"""Shared Blender 5.3.1 house kit for BlackStory flat-matte plates, exhibits, and camera tables.

Import from sibling prototype scripts (e.g. atlas.py, traffic-signal.py, hayti-corridor.py).
Provides BlackStory brand inks (flat emission shaders, Standard view transform), an
orthographic plate canvas, compact JSON formatting, and the 12-char SHA-256 directory digest
expected by apps/web/src/lib/exhibit-media.ts and apps/web/src/proxy.test.ts.
"""

from __future__ import annotations

import hashlib
import json
import math
from pathlib import Path

import bpy

BRAND_INKS: dict[str, str] = {
    "paper": "F7F3EE",
    "light": "FFFCF6",
    "ink": "272520",
    "faint": "DCD4C6",
    "stone": "B9AE9B",
    "line": "746C5E",
    "copper": "984824",
    "sand": "E9BF85",
    "water": "BDD0CC",
    "bank": "50716F",
    "obsidian": "141311",
    "charcoal": "201E1A",
    "chalk": "ECE6DC",
}


def srgb_to_linear(hex_rgb: str) -> tuple[float, float, float, float]:
    """Convert a 6-character sRGB hex string to Blender linear RGBA."""
    channels = []
    for i in (0, 2, 4):
        c = int(hex_rgb[i : i + 2], 16) / 255.0
        channels.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (channels[0], channels[1], channels[2], 1.0)


def reset_flat_scene(
    camera_name: str = "Rostrum",
    samples: int = 12,
    file_format: str = "WEBP",
    quality: int = 92,
):
    """Initialize a clean factory Blender scene configured for flat-matte Cycles output."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    cam_data = bpy.data.cameras.new(camera_name)
    camera = bpy.data.objects.new(camera_name, cam_data)
    scene.collection.objects.link(camera)
    scene.camera = camera

    scene.render.engine = "CYCLES"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = False
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = file_format
    if file_format == "WEBP":
        scene.render.image_settings.quality = quality
    scene.view_settings.view_transform = "Standard"
    scene.render.resolution_percentage = 100
    return scene, camera


def build_emission_inks(palette: dict[str, str] | None = None) -> dict[str, bpy.types.Material]:
    """Create flat unshaded emission materials for every ink in the palette."""
    inks: dict[str, bpy.types.Material] = {}
    for name, hex_rgb in (palette or BRAND_INKS).items():
        material = bpy.data.materials.new(name)
        material.use_nodes = True
        nodes = material.node_tree.nodes
        emission = nodes.new("ShaderNodeEmission")
        emission.inputs[0].default_value = srgb_to_linear(hex_rgb)
        material.node_tree.links.new(emission.outputs[0], nodes.get("Material Output").inputs[0])
        inks[name] = material
    return inks


class FlatPlateCanvas:
    """Builds a single stacked flat-ink mesh under an orthographic rostrum camera."""

    def __init__(self, scene, camera, inks: dict[str, bpy.types.Material]):
        self.scene = scene
        self.camera = camera
        self.inks = inks
        self._ink_order = list(inks.keys())
        self.verts: list[tuple[float, float, float]] = []
        self.faces: list[tuple[int, ...]] = []
        self.colors: list[str] = []

    def poly(self, points: list[tuple[float, float]], color: str) -> None:
        self.faces.append(tuple(range(len(self.verts), len(self.verts) + len(points))))
        z = len(self.faces) * 0.002
        self.verts.extend((x, y, z) for x, y in points)
        self.colors.append(color)

    def rect(self, x: float, y: float, w: float, h: float, color: str) -> None:
        self.poly([(x, y), (x + w, y), (x + w, y + h), (x, y + h)], color)

    def line(self, points: list[tuple[float, float]], width: float, color: str) -> None:
        for (x, y), (u, v) in zip(points, points[1:]):
            angle = math.atan2(v - y, u - x)
            a, b = math.cos(angle) * width / 2, math.sin(angle) * width / 2
            self.poly(
                [
                    (x - b - a, y + a - b),
                    (x + b - a, y - a - b),
                    (u + b + a, v - a + b),
                    (u - b + a, v + a + b),
                ],
                color,
            )

    def dashed_line(
        self,
        start: tuple[float, float],
        end: tuple[float, float],
        width: float,
        color: str,
        dash: float = 6.0,
        gap: float = 4.0,
    ) -> None:
        dx, dy = end[0] - start[0], end[1] - start[1]
        dist = math.hypot(dx, dy)
        if dist <= 0:
            return
        ux, uy = dx / dist, dy / dist
        pos = 0.0
        while pos < dist:
            seg_end = min(dist, pos + dash)
            self.line(
                [(start[0] + ux * pos, start[1] + uy * pos), (start[0] + ux * seg_end, start[1] + uy * seg_end)],
                width,
                color,
            )
            pos += dash + gap

    def circle(self, x: float, y: float, r: float, color: str, segments: int = 96) -> None:
        self.poly(
            [
                (x + r * math.cos(t * 2 * math.pi / segments), y + r * math.sin(t * 2 * math.pi / segments))
                for t in range(segments)
            ],
            color,
        )

    def ring(self, x: float, y: float, r: float, width: float, color: str, segments: int = 96) -> None:
        pts = [
            (x + r * math.cos(t * 2 * math.pi / segments), y + r * math.sin(t * 2 * math.pi / segments))
            for t in range(segments + 1)
        ]
        self.line(pts, width, color)

    def render(self, filepath: Path, w: int, h: int, scale: int = 2) -> None:
        filepath.parent.mkdir(parents=True, exist_ok=True)
        mesh = bpy.data.meshes.new(filepath.stem)
        mesh.from_pydata(self.verts, [], self.faces)
        for mat in self.inks.values():
            mesh.materials.append(mat)
        for face, color in zip(mesh.polygons, self.colors):
            face.material_index = self._ink_order.index(color)
        obj = bpy.data.objects.new(filepath.stem, mesh)
        self.scene.collection.objects.link(obj)
        self.camera.data.type = "ORTHO"
        self.camera.rotation_euler = (0, 0, 0)
        self.camera.location = (w / 2, h / 2, 50)
        self.camera.data.ortho_scale = w
        self.scene.render.resolution_x = w * scale
        self.scene.render.resolution_y = h * scale
        self.scene.render.filepath = str(filepath)
        bpy.ops.render.render(write_still=True)
        bpy.data.objects.remove(obj, do_unlink=True)
        self.verts.clear()
        self.faces.clear()
        self.colors.clear()


def format_num_rows(values: list[list[float]], indent: str = "    ") -> str:
    """Format 2D numeric tables compactly, stripping trailing .0 from integers."""
    return ",\n".join(
        indent + json.dumps([int(n) if isinstance(n, float) and n.is_integer() else n for n in row])
        for row in values
    )


def digest_folder(directory: Path) -> str:
    """Return the 12-char SHA-256 digest of sorted filenames and bytes in directory."""
    h = hashlib.sha256()
    for entry in sorted(p.name for p in directory.iterdir() if p.is_file()):
        h.update(entry.encode("utf-8"))
        h.update((directory / entry).read_bytes())
    return h.digest().hex()[:12]
