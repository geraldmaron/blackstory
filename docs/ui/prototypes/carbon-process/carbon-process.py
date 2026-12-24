"""Illustrative schematic of Lewis H. Latimer's process, US patent 252,386, January 17, 1882.

Left, enlarged from Fig. 1: blank a between card sheets b and c. Right, Fig. 2: retort A with handle B,
corrugated bottom C, plates F, envelopes H, perforated cover D and a layer of sand.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from bs_invention_kit import run  # first: it loads bpy
from mathutils import Matrix, Vector


def appear(ob, on=1, off=None):
    """Switch a part (and its children) on at one frame and off at another."""
    for part in (ob, *ob.children_recursive):
        keys = [(1, on > 1)] + ([(on, False)] if on > 1 else []) + ([(off, True)] if off else [])
        for frame, hidden in keys:
            part.hide_render = hidden
            part.keyframe_insert("hide_render", frame=frame)


def grow(k, ob, states, at=None, axis=None):
    """Like k.show, but about the point `at`, and never drawn while it stays at zero."""
    if at is not None:
        at = Vector(at)
        ob.data.transform(Matrix.Translation(ob.location - at))
        ob.location = at
    base = tuple(ob.scale)
    k.animate(ob, "scale", [tuple(c * max(0.001, s) if axis in (None, i) else c for i, c in enumerate(base)) for s in states])
    on = [s > 0.01 for s in states]
    for frame, seen in ((1, on[0]), (11, on[0] or on[1]), (30, on[1]), (45, on[1] or on[2]), (64, on[2])):
        ob.hide_render = not seen
        ob.keyframe_insert("hide_render", frame=frame)

def blank_path():
    """Fig. 1, blank a: two looped ends joined by a strip that doubles back on itself."""
    pts = []

    def arc(cx, cy, r, a0, a1, n=12):
        for i in range(n + 1):
            a = math.radians(a0 + (a1 - a0) * i / n)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a), 0))

    arc(-0.50, 0.33, 0.07, -20, -270)
    arc(0.42, 0.265, 0.135, 90, -90)
    arc(-0.22, 0.0, 0.13, 90, 270)
    arc(0.42, -0.265, 0.135, 90, -90)
    arc(-0.50, -0.33, 0.07, 270, 20)
    return pts


def build(k):
    # -- Enlarged envelope -------------------------------------------------
    cx = -2.45
    k.box("PlateF_enlarged", (2.1, 1.75, 0.16), (cx, 0, 0.08), "support")
    outline = [(-0.80, -0.62), (0.80, -0.62), (0.62, 0.62), (-0.62, 0.62)]
    edge = [(cx + x * 1.0, y, 0.165) for x, y in outline]
    k.tube("OriginalOutline", edge, 0.012, "dark", closed=True, seg=8)
    group = k.empty("Envelope", (cx, 0, 0.18))
    for tag, ink, states in (("Card", "sand", (1, 1, 0)), ("Carbonized", "dark", (0, 0, 1))):
        lower = k.prism(f"{tag}SheetC", outline, 0.03, ink, "Z", 0.02, group)
        lift = k.empty(f"{tag}LiftB", (0, 0, 0), group)
        upper = k.prism(f"{tag}SheetB", [(x, -y) for x, y in outline], 0.03, ink, "Z", 0.0, lift)
        k.animate(lift, "location", [(0, 0.25, 0.95), (0, 0, 0.11), (0, 0.25, 0.95)])
        for ob in (lower, upper):
            # The color changes while the envelope is closed, at the start of the heating.
            for frame, on in ((1, states[0]), (45, states[2])):
                ob.hide_render = not on
                ob.keyframe_insert("hide_render", frame=frame)
    strip = k.tube("BlankA", blank_path(), 0.026, "copper", group, 10)
    strip.location = (0, 0, 0.065)
    # Blank and envelope shrink by the same fraction, inside the unshrunk outline.
    k.animate(group, "scale", [(1, 1, 1), (1, 1, 1), (0.78, 0.78, 1)])

    # -- Retort, near wall removed ----------------------------------------
    w, d, h, t = 3.3, 1.5, 2.05, 0.26
    x0 = 1.05
    k.prism("RetortWallLeft", [(x0 - w / 2 - t - 0.1, 0), (x0 - w / 2, 0), (x0 - w / 2, h), (x0 - w / 2 - t + 0.05, h)], d, "case")
    k.prism("RetortWallRight", [(x0 + w / 2, 0), (x0 + w / 2 + t + 0.1, 0), (x0 + w / 2 + t - 0.05, h), (x0 + w / 2, h)], d, "case")
    k.box("RetortWallBack", (w + 2 * t, 0.2, h), (x0, d / 2 + 0.1, h / 2), "case")
    ribs, n = [(x0 - w / 2, 0), (x0 - w / 2, 0.1)], 11
    pitch = w / n
    for i in range(n):
        a = x0 - w / 2 + i * pitch
        ribs += [(a + pitch * 0.28, 0.1), (a + pitch * 0.28, 0.22), (a + pitch * 0.72, 0.22), (a + pitch * 0.72, 0.1)]
    ribs += [(x0 + w / 2, 0.1), (x0 + w / 2, 0)]
    k.prism("CorrugatedBottomC", ribs, d, "case")
    k.rod("HandleB", (x0 - w / 2 - 0.95, 0, 0.45), (x0 - w / 2 - 0.3, 0, 0.45), 0.13, "stone")
    k.rod("HandleCollar", (x0 - w / 2 - 0.46, 0, 0.45), (x0 - w / 2 - 0.33, 0, 0.45), 0.24, "stone")

    layers, step, z0 = 5, 0.27, 0.22
    for i in range(layers):
        on = 1 if i < 2 else 11 + 4 * (i - 2)  # the stack is built layer by layer
        z = z0 + i * step
        plate = k.box(f"PlateF{i + 1}", (w - 0.36, d - 0.26, 0.2), (x0, 0, z + 0.1), "support")
        appear(plate, on)
        for j in range(5):
            env = k.box(f"EnvelopeH{i + 1}_{j + 1}", (0.5, d - 0.36, 0.05), (x0 + (j - 2) * 0.58, -0.02, z + 0.232), "sand")
            appear(env, on + (2 if on > 1 else 0), 52)
            charred = k.box(f"CharredH{i + 1}_{j + 1}", (0.4, d - 0.36, 0.05), (x0 + (j - 2) * 0.58, -0.02, z + 0.232), "dark")
            appear(charred, 52)

    zc = z0 + layers * step + 0.075
    front = -d / 2 + 0.2
    cover = [k.box("CoverD_back", (w - 0.04, d - 0.45, 0.13), (x0, 0.21, zc), "wood")]
    holes, gap = 5, 0.2
    seg = (w - 0.04 - holes * gap) / (holes + 1)
    for i in range(holes + 1):
        cover.append(k.box(f"CoverD_{i + 1}", (seg, 0.42, 0.13), (x0 - w / 2 + 0.02 + seg / 2 + i * (seg + gap), front - 0.0, zc), "wood"))
    for i in range(holes):
        x = x0 - w / 2 + 0.02 + (i + 1) * seg + i * gap + gap / 2
        cover.append(k.box(f"RawCotton{i + 1}", (gap, 0.40, 0.05), (x, front, zc + 0.04), "surface"))
        up = k.arrow(f"GasOut{i + 1}", (x, front - 0.1, zc + 0.62), (x, front - 0.1, zc + 1.08), "teal", 0.028)
        grow(k, up, (0, 0, 1))
    dome = [(x0 - w / 2 + 0.02, zc + 0.07), (x0 + w / 2 - 0.02, zc + 0.07)]
    dome += [(x0 + (w / 2 - 0.02) * math.cos(a), zc + 0.27 + 0.2 * math.sin(a)) for a in (math.pi * i / 24 for i in range(25))]
    for ob in cover:
        appear(ob, 24)
    appear(k.prism("SandLayer", dome, d - 0.02, "rule"), 27)
    for side in (-1, 1):
        for i in range(3):
            z = 0.36 + i * 0.42
            x = x0 + side * (w / 2 - 0.09)
            up = k.arrow(f"GasUp{side}_{i}", (x, -d / 2 - 0.02, z), (x, -d / 2 - 0.02, z + 0.3), "teal", 0.022)
            grow(k, up, (0, 0, 1))
    k.camera(az=-16, el=27, margin=0.05)


run(__file__, build, steps=("enclose", "stack", "carbonize"))
