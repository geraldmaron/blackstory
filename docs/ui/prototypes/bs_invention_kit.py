"""Shared Blender 5.3.1 kit for BlackStory invention schematics (Cabinet Bed drawing style).

Each `<slug>/<slug>.py` defines `build(k)` and ends with `run(__file__, build, steps=(...))`.
A scene has three states, held at frames 1, 37 and 73. The orthographic camera frames
everything that appears in any state. Flat face tones and Freestyle ink match cabinet-bed.py.

  Blender --background --factory-startup --python-exit-code 1 --python <slug>.py -- [mode ...]
    --draft DIR    three quick 640x360 PNGs
    --check DIR    five quick PNGs, including two mid-motion frames
    --stills DIR   three 960x540 WebP stills named after the steps
    --frames DIR   73 PNG frames (frames inside a hold are copied, not rendered again)
    --blend        save <slug>.blend next to the script
"""

from __future__ import annotations

import math
import shutil
import sys
from pathlib import Path

import bpy
import bmesh  # after bpy: the pip build of Blender only provides it then
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from bs_blender_kit import srgb_to_linear

# Cabinet Bed palette. Copper marks the part the reader should follow; teal is for fluid,
# air, signal or light; keep both rare.
INKS = {
    "paper": "F4EFE5",
    "surface": "FBF8F2",
    "rule": "D7D0C4",
    "case": "CBBBA8",
    "wood": "BFA489",
    "support": "8C8377",
    "stone": "6D675F",
    "dark": "3A3733",
    "copper": "B86B2A",
    "teal": "50716F",
    "water": "BDD0CC",
    "sand": "E9BF85",
}
INK_LINE = "161616"
STATE_FRAMES = (1, 37, 73)
HOLDS = ((1, 10), (30, 44), (64, 73))


def _ink(hex_rgb: str, scale: float):
    c = srgb_to_linear(hex_rgb)
    return tuple(min(1.0, v * scale) for v in c[:3]) + (1.0,)


class Kit:
    def __init__(self):
        if not bpy.app.background:
            raise RuntimeError("Build in background mode to protect the open project.")
        bpy.ops.wm.read_factory_settings(use_empty=True)
        self.scene = bpy.context.scene
        self._mats: dict[str, bpy.types.Material] = {}
        self._configure()

    # -- scene -------------------------------------------------------------
    def _configure(self):
        s = self.scene
        s.render.engine = "CYCLES"
        s.cycles.device = "CPU"
        s.cycles.samples = 16
        s.cycles.use_adaptive_sampling = False
        s.cycles.use_denoising = False
        s.cycles.max_bounces = 0
        s.render.resolution_x, s.render.resolution_y = 960, 540
        s.render.resolution_percentage = 100
        s.render.fps = 24
        s.frame_start, s.frame_end = 1, 73
        s.view_settings.view_transform = "Standard"
        world = bpy.data.worlds.new("ArchivePaper")
        s.world = world
        nt = world.node_tree
        nt.nodes.clear()
        bg = nt.nodes.new("ShaderNodeBackground")
        bg.inputs["Color"].default_value = _ink(INKS["paper"], 1)
        out = nt.nodes.new("ShaderNodeOutputWorld")
        nt.links.new(bg.outputs[0], out.inputs["Surface"])
        s.render.use_freestyle = True
        s.render.line_thickness_mode = "ABSOLUTE"
        s.render.line_thickness = 1.35
        vl = s.view_layers[0]
        vl.use_freestyle = True
        fs = vl.freestyle_settings
        fs.crease_angle = math.radians(130)
        ls = fs.linesets[0] if len(fs.linesets) else fs.linesets.new("TechnicalInk")
        ls.select_silhouette = ls.select_border = ls.select_crease = True
        ls.select_edge_mark = False
        if ls.linestyle is None:
            ls.linestyle = bpy.data.linestyles.new("Ink")
        ls.linestyle.color = srgb_to_linear(INK_LINE)[:3]
        ls.linestyle.thickness = 1.35

    def mat(self, ink: str):
        if ink in self._mats:
            return self._mats[ink]
        m = bpy.data.materials.new(ink)
        nt = m.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        emit = nt.nodes.new("ShaderNodeEmission")
        geom = nt.nodes.new("ShaderNodeNewGeometry")
        dot = nt.nodes.new("ShaderNodeVectorMath")
        dot.operation = "DOT_PRODUCT"
        dot.inputs[1].default_value = Vector((0.35, -0.55, 0.76)).normalized()
        ramp = nt.nodes.new("ShaderNodeMapRange")
        ramp.inputs["From Min"].default_value = -0.75
        ramp.inputs["From Max"].default_value = 0.90
        mix = nt.nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        rgba = [i for i in mix.inputs if i.type == "RGBA"]
        dark = 0.92 if ink in ("surface", "rule", "paper") else 0.62
        rgba[0].default_value = _ink(INKS[ink], dark)
        rgba[1].default_value = _ink(INKS[ink], 1.06)
        nt.links.new(geom.outputs["Normal"], dot.inputs[0])
        nt.links.new(dot.outputs["Value"], ramp.inputs["Value"])
        nt.links.new(ramp.outputs[0], mix.inputs[0])
        nt.links.new([o for o in mix.outputs if o.type == "RGBA"][0], emit.inputs["Color"])
        nt.links.new(emit.outputs[0], out.inputs["Surface"])
        self._mats[ink] = m
        return m

    # -- geometry (all return the object; `parent` keeps coordinates in the parent's space) --
    def mesh(self, name, verts, faces, ink, parent=None, loc=(0, 0, 0)):
        me = bpy.data.meshes.new(name)
        me.from_pydata([tuple(v) for v in verts], [], faces)
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(me)
        bm.free()
        me.materials.append(self.mat(ink))
        ob = bpy.data.objects.new(name, me)
        ob.location = loc
        ob.parent = parent
        self.scene.collection.objects.link(ob)
        return ob

    def empty(self, name, loc=(0, 0, 0), parent=None):
        """Pivot. Parent parts to it and animate its rotation or location."""
        ob = bpy.data.objects.new(name, None)
        ob.location = loc
        ob.parent = parent
        self.scene.collection.objects.link(ob)
        return ob

    def box(self, name, size, center, ink, parent=None):
        """Origin at `center`, so scale and rotation act about the middle."""
        x, y, z = (d / 2 for d in size)
        v = [(sx * x, sy * y, sz * z) for sz in (-1, 1) for sy in (-1, 1) for sx in (-1, 1)]
        f = [(0, 1, 3, 2), (4, 5, 7, 6), (0, 1, 5, 4), (2, 3, 7, 6), (0, 2, 6, 4), (1, 3, 7, 5)]
        return self.mesh(name, v, f, ink, parent, center)

    def prism(self, name, outline, depth, ink, axis="Y", at=0.0, parent=None):
        """Extrude a closed 2D outline by `depth`, centered on `at` along `axis`.

        Outline coordinates are (x, z) for axis Y, (x, y) for axis Z, (y, z) for axis X.
        """
        put = {
            "Y": lambda a, b, d: (a, d, b),
            "Z": lambda a, b, d: (a, b, d),
            "X": lambda a, b, d: (d, a, b),
        }[axis]
        n = len(outline)
        v = [put(a, b, at - depth / 2) for a, b in outline] + [put(a, b, at + depth / 2) for a, b in outline]
        f = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))]
        f += [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
        return self.mesh(name, v, f, ink, parent)

    def rod(self, name, p0, p1, r, ink, r1=None, parent=None, seg=28):
        """Cylinder (or cone frustum when r1 is given) between two points."""
        return self.lathe(name, [(r, 0.0), (r if r1 is None else r1, 1.0)], p0, p1, ink, parent, seg)

    def lathe(self, name, profile, p0, p1, ink, parent=None, seg=32, arc=360.0, start=0.0):
        """Revolve [(radius, t)] about the axis p0->p1, t in 0..1 along it. Ends are capped.

        arc < 360 leaves a wedge open for a cutaway; `start` turns that wedge.
        """
        p0, p1 = Vector(p0), Vector(p1)
        axis = p1 - p0
        rot = axis.to_track_quat("Z", "Y").to_matrix()
        full = arc >= 359.9
        n = seg if full else max(3, int(seg * arc / 360)) + 1
        prof = [(0.0, profile[0][1])] + list(profile) + [(0.0, profile[-1][1])]
        v, f = [], []
        for r, t in prof:
            for i in range(n):
                a = math.radians(start) + math.radians(arc) * i / (n if full else n - 1)
                v.append(rot @ Vector((r * math.cos(a), r * math.sin(a), axis.length * t)))
        m = len(prof)
        for j in range(m - 1):
            for i in range(n if full else n - 1):
                k = (i + 1) % n
                f.append((j * n + i, j * n + k, (j + 1) * n + k, (j + 1) * n + i))
        if not full:
            f.append(tuple(j * n for j in range(m)))
            f.append(tuple(j * n + n - 1 for j in reversed(range(m))))
        ob = self.mesh(name, v, [], ink, parent, p0) if not f else self._clean(name, v, f, ink, parent, p0)
        return ob

    def _clean(self, name, v, f, ink, parent, loc):
        me = bpy.data.meshes.new(name)
        bm = bmesh.new()
        bv = [bm.verts.new(p) for p in v]
        for face in f:
            try:
                bm.faces.new([bv[i] for i in face])
            except ValueError:
                pass
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-6)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(me)
        bm.free()
        me.materials.append(self.mat(ink))
        ob = bpy.data.objects.new(name, me)
        ob.location = loc
        ob.parent = parent
        self.scene.collection.objects.link(ob)
        return ob

    def shell(self, name, r_out, r_in, p0, p1, ink, arc=360.0, start=0.0, parent=None, seg=36):
        """Open-ended tube wall. arc < 360 cuts it open to show the inside."""
        p0, p1 = Vector(p0), Vector(p1)
        axis = p1 - p0
        rot = axis.to_track_quat("Z", "Y").to_matrix()
        full = arc >= 359.9
        n = seg if full else max(3, int(seg * arc / 360)) + 1
        ring = [(r_out, 0), (r_out, 1), (r_in, 1), (r_in, 0)]
        v, f = [], []
        for r, t in ring:
            for i in range(n):
                a = math.radians(start) + math.radians(arc) * i / (n if full else n - 1)
                v.append(rot @ Vector((r * math.cos(a), r * math.sin(a), axis.length * t)))
        for j in range(4):
            q = (j + 1) % 4
            for i in range(n if full else n - 1):
                k = (i + 1) % n
                f.append((j * n + i, j * n + k, q * n + k, q * n + i))
        if not full:
            f += [tuple(j * n for j in range(4)), tuple(j * n + n - 1 for j in reversed(range(4)))]
        return self._clean(name, v, f, ink, parent, p0)

    def ball(self, name, r, center, ink, parent=None, squash=(1, 1, 1)):
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=28, v_segments=16, radius=r)
        me = bpy.data.meshes.new(name)
        bm.to_mesh(me)
        bm.free()
        me.materials.append(self.mat(ink))
        ob = bpy.data.objects.new(name, me)
        ob.location = center
        ob.scale = squash
        ob.parent = parent
        self.scene.collection.objects.link(ob)
        return ob

    def tube(self, name, points, r, ink, parent=None, seg=14, closed=False):
        """Round pipe, wire, hose or belt through 3D points. Pass many points for a curve."""
        pts = [Vector(p) for p in points]
        n = len(pts)
        v, f, up = [], [], None
        for i, p in enumerate(pts):
            a = pts[i - 1] if (i or closed) else p
            b = pts[(i + 1) % n] if (i < n - 1 or closed) else p
            d = (b - a).normalized()
            if up is None:
                up = d.orthogonal().normalized()
            up = (up - d * up.dot(d)).normalized()
            side = d.cross(up)
            v += [p + r * (math.cos(t) * up + math.sin(t) * side) for t in (2 * math.pi * j / seg for j in range(seg))]
        for i in range(n if closed else n - 1):
            q = (i + 1) % n
            f += [(i * seg + j, i * seg + (j + 1) % seg, q * seg + (j + 1) % seg, q * seg + j) for j in range(seg)]
        if not closed:
            f += [tuple(range(seg)), tuple(range(n * seg - 1, (n - 1) * seg - 1, -1))]
        return self._clean(name, v, f, ink, parent, (0, 0, 0))

    def coil(self, name, p0, p1, radius, turns, wire, ink, parent=None):
        p0, p1 = Vector(p0), Vector(p1)
        rot = (p1 - p0).to_track_quat("Z", "Y").to_matrix()
        steps = int(turns * 20)
        pts = [
            p0 + rot @ Vector((radius * math.cos(2 * math.pi * turns * i / steps),
                               radius * math.sin(2 * math.pi * turns * i / steps),
                               (p1 - p0).length * i / steps))
            for i in range(steps + 1)
        ]
        return self.tube(name, pts, wire, ink, parent, seg=8)

    def arrow(self, name, p0, p1, ink="copper", r=0.02, parent=None):
        """Solid direction arrow. Origin at p0, so scaling from 0.001 to 1 grows it from its tail."""
        length = (Vector(p1) - Vector(p0)).length
        neck = max(0.3, 1 - 5 * r / length)
        return self.lathe(name, [(r, 0), (r, neck), (2.6 * r, neck), (0.001, 1)], p0, p1, ink, parent, 16)

    # -- animation ---------------------------------------------------------
    def animate(self, ob, path, states):
        """Hold ob.<path> at three values: 'location', 'rotation_euler' (radians) or 'scale'."""
        assert len(states) == 3, "three states"
        for (a, b), value in zip(HOLDS, states):
            value = (value,) * 3 if isinstance(value, (int, float)) else value
            for fr in (a, b):
                setattr(ob, path, value)
                ob.keyframe_insert(data_path=path, frame=fr)
        self.scene.frame_set(1)

    def show(self, ob, states):
        """Grow or shrink an object by state, e.g. (0, 1, 1). It scales about its origin."""
        if ob.type == "MESH" and ob.location.length < 1e-9 and ob.animation_data is None and not ob.children:
            # Tubes, prisms and raw meshes share the parent's origin: scale them about their own middle.
            box = [Vector(c) for c in ob.bound_box]
            middle = sum(box, Vector()) / 8
            ob.data.transform(Matrix.Translation(-middle))
            ob.location = middle
        base = tuple(ob.scale)
        self.animate(ob, "scale", [tuple(max(0.001, s) * c for c in base) for s in states])
        # Keep a near-zero part out of the render, so Freestyle leaves no speck.
        def visible(frame):
            for (a, b), v in zip(HOLDS, states):
                if a <= frame <= b:
                    return v >= 0.01
            for n in (0, 1):
                start, end = HOLDS[n][1], HOLDS[n + 1][0]
                if start < frame < end:
                    before, after = states[n], states[n + 1]
                    if before < 0.01 and after < 0.01:
                        return False
                    if before < 0.01:
                        return frame >= start + 3
                    return after >= 0.01 or frame <= end - 3
            return True

        for part in (ob, *ob.children_recursive):
            last = None
            for frame in range(1, 74):
                now = visible(frame)
                if now != last:
                    part.hide_render = not now
                    part.keyframe_insert(data_path="hide_render", frame=frame)
                    last = now

    def cut(self, ob, states):
        """Switch an object on or off halfway through a transition, for light, vapor and wiring."""
        for part in (ob, *ob.children_recursive):
            for frame, on in zip((1, 20, 54), states):
                part.hide_render = not on
                part.keyframe_insert(data_path="hide_render", frame=frame)

    # -- camera ------------------------------------------------------------
    def camera(self, az=32.0, el=22.0, margin=0.08):
        """Orthographic 3/4 view fitted to every state. az 0 looks along +Y; positive az moves right."""
        data = bpy.data.cameras.new("Ortho")
        data.type = "ORTHO"
        data.sensor_fit = "HORIZONTAL"
        cam = bpy.data.objects.new("Ortho", data)
        self.scene.collection.objects.link(cam)
        a, e = math.radians(az), math.radians(el)
        view = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
        rot = (-view).to_track_quat("-Z", "Y")
        inv = rot.inverted()
        lo, hi = [1e9] * 3, [-1e9] * 3
        for fr in range(1, 74, 4):
            self.scene.frame_set(fr)
            for ob in self.scene.objects:
                if ob.type != "MESH" or max(ob.matrix_world.to_scale()) < 0.01:
                    continue
                for vert in ob.data.vertices:
                    p = inv @ (ob.matrix_world @ vert.co)
                    for i in range(3):
                        lo[i], hi[i] = min(lo[i], p[i]), max(hi[i], p[i])
        w, h = hi[0] - lo[0], hi[1] - lo[1]
        data.ortho_scale = max(w, h * 16 / 9) / (1 - 2 * margin)
        mid = Vector(((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, hi[2] + 5))
        cam.location = rot @ mid
        cam.rotation_euler = rot.to_euler()
        data.clip_end = (hi[2] - lo[2]) + 20
        self.scene.camera = cam
        self.scene.frame_set(1)
        return cam


def run(script: str, build, steps: tuple[str, str, str]):
    here = Path(script).resolve()
    k = Kit()
    build(k)
    if k.scene.camera is None:
        k.camera()
    s = k.scene
    for name, fr in zip(steps, STATE_FRAMES):
        s.timeline_markers.new(name, frame=fr)
    args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []

    def shoot(path, frame):
        s.frame_set(frame)
        s.render.filepath = str(path)
        bpy.ops.render.render(write_still=True)

    def folder(flag):
        d = Path(args[args.index(flag) + 1])
        d.mkdir(parents=True, exist_ok=True)
        return d

    if "--blend" in args:
        s.frame_set(1)
        bpy.ops.wm.save_as_mainfile(filepath=str(here.with_suffix(".blend")), compress=True)
    if "--draft" in args:
        d = folder("--draft")
        s.render.image_settings.file_format = "PNG"
        s.render.resolution_percentage, s.cycles.samples = 67, 4
        for i, (name, fr) in enumerate(zip(steps, STATE_FRAMES), 1):
            shoot(d / f"{i}-{name}.png", fr)
        s.render.resolution_percentage, s.cycles.samples = 100, 16
    if "--check" in args:
        d = folder("--check")
        s.render.image_settings.file_format = "PNG"
        s.render.resolution_percentage, s.cycles.samples = 67, 4
        for fr in (1, 20, 37, 54, 73):
            shoot(d / f"{fr:02d}.png", fr)
        s.render.resolution_percentage, s.cycles.samples = 100, 16
    if "--stills" in args:
        d = folder("--stills")
        s.render.image_settings.file_format = "WEBP"
        s.render.image_settings.quality = 90
        for name, fr in zip(steps, STATE_FRAMES):
            shoot(d / f"{name}.webp", fr)
    if "--frames" in args:
        d = folder("--frames")
        s.render.image_settings.file_format = "PNG"
        s.render.image_settings.color_mode = "RGB"
        for fr in range(1, 74):
            held = next((a for a, b in HOLDS if a < fr <= b), None)
            path = d / f"frame-{fr:04d}.png"
            if held:
                shutil.copyfile(d / f"frame-{held:04d}.png", path)
            else:
                shoot(path, fr)
