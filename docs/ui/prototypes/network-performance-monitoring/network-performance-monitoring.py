"""Illustrative schematic of US patent 7,599,359 (Croak and Eslambolchi), October 6, 2009.

Fig. 2 laid flat: core network 210 with border elements 212 and 213, call control element 211,
application server 215 and performance server 214; three access networks and their endpoints per side.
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

def cloud(k, name, cx, cy, rx, ry, z, h, ink, lobes=9):
    pts = []
    for i in range(144):
        a = 2 * math.pi * i / 144
        r = 0.86 + 0.14 * abs(math.sin(lobes * a / 2))
        pts.append((cx + rx * r * math.cos(a), cy + ry * r * math.sin(a)))
    return k.prism(name, pts, h, ink, "Z", z + h / 2)


def flow(k, name, pts, ink, states, r=0.035):
    """A curved line that ends in an arrowhead."""
    line = k.tube(name, pts[:-1], r, ink)
    head = k.rod(name + "Head", pts[-2], pts[-1], 0.1, ink, 0.001)
    for ob in (line, head):
        grow(k, ob, states, pts[0])


def arch(a, b, lift, n=16):
    return [tuple(a[i] + (b[i] - a[i]) * t / n + (lift * 4 * t / n * (1 - t / n) if i == 2 else 0) for i in range(3)) for t in range(n + 1)]


def server(k, name, x, y, z):
    k.box(name + "Tower", (0.34, 0.5, 0.95), (x + 0.42, y, z + 0.475), "case")
    for i in range(3):
        k.box(f"{name}Slot{i}", (0.24, 0.02, 0.04), (x + 0.42, y - 0.26, z + 0.55 + i * 0.12), "dark")
    k.box(name + "Stand", (0.3, 0.3, 0.12), (x - 0.12, y, z + 0.06), "stone")


def build(k):
    cloud(k, "CoreNetwork210", 0, 0.1, 2.75, 1.75, 0, 0.1, "water", 13)
    left = right = None
    for side, tag in ((-1, "212"), (1, "213")):
        be = (side * 2.45, -0.55)
        k.box(f"BorderElement{tag}", (0.5, 0.75, 0.75), (*be, 0.475), "sand")
        k.box(f"BorderElement{tag}Face", (0.34, 0.02, 0.1), (be[0], be[1] - 0.385, 0.62), "dark")
        for i, (y, kind) in enumerate(((1.35, "pstn"), (-0.3, "cable"), (-1.85, "lan"))):
            nx = side * 4.15
            cloud(k, f"Access{tag}_{kind}", nx, y, 0.72, 0.6, 0, 0.1, "rule", 8)
            ex = side * (5.45 if kind != "lan" else 3.35)
            ey = y if kind != "lan" else y + 0.12
            if kind == "pstn":  # PBX
                k.box(f"PBX{tag}", (0.42, 0.5, 0.62), (ex, ey, 0.31), "support")
                k.box(f"PBX{tag}Vent", (0.26, 0.02, 0.06), (ex, ey - 0.26, 0.48), "dark")
            elif kind == "cable":  # terminal adaptor
                k.box(f"TerminalAdaptor{tag}", (0.5, 0.42, 0.2), (ex, ey, 0.1), "support")
                k.box(f"TerminalAdaptor{tag}Lamp", (0.3, 0.02, 0.05), (ex, ey - 0.22, 0.12), "dark")
            else:  # gateway/router
                k.rod(f"Gateway{tag}", (ex, ey, 0), (ex, ey, 0.24), 0.27, "support")
            inner = (nx + (-side) * 0.68, y, 0.06)
            port = (be[0] + side * 0.27, be[1] + (0.24, 0, -0.24)[i], 0.2)
            if kind == "lan":
                k.tube(f"Link{tag}_{kind}", [(ex + side * 0.27, ey, 0.06), (nx - side * 0.6, y, 0.06)], 0.022, "dark")
                k.tube(f"Link{tag}_{kind}2", [(ex - side * 0.2, ey + 0.18, 0.1), port], 0.022, "dark")
            else:
                k.tube(f"Link{tag}_{kind}", [(ex - side * 0.24, ey, 0.06), (nx + side * 0.66, y, 0.06)], 0.022, "dark")
                name = f"Link{tag}_{kind}2"
                k.tube(name, [inner, port], 0.022, "dark")
                if side == 1 and kind == "cable":
                    bad = k.tube("DefectiveAccessLink", [inner, port], 0.065, "copper")
                    grow(k, bad, (0, 0, 1), port)
            a = (ex, ey, 0.3 if kind != "pstn" else 0.66)
            b = (be[0] + side * 0.27, be[1] + (0.24, 0, -0.24)[i], 0.72)
            flow(k, f"Registration{tag}_{kind}", arch(a, b, 0.42 if kind != "lan" else 0.2), "teal", (1, 0, 0))

    k.box("CallControl211", (0.8, 0.5, 0.5), (0.15, 1.25, 0.35), "sand")
    server(k, "ApplicationServer215", 1.35, 0.95, 0.1)
    k.box("AS215Screen", (0.5, 0.12, 0.42), (1.23, 0.95, 0.42), "stone")
    # 214: the screen is drawn large so that its network map can be read.
    k.box("PS214Tower", (0.4, 0.55, 1.5), (-0.62, 1.3, 0.85), "case")
    for i in range(3):
        k.box(f"PS214Slot{i}", (0.28, 0.02, 0.05), (-0.62, 1.015, 1.1 + i * 0.15), "dark")
    k.box("PS214Stand", (0.5, 0.3, 0.9), (-1.75, 1.3, 0.55), "stone")
    k.box("PS214Monitor", (1.95, 0.14, 1.15), (-1.8, 1.3, 1.55), "stone")
    k.box("PS214Screen", (1.75, 0.02, 0.95), (-1.8, 1.22, 1.55), "surface")
    for name, dx, wd in (("AccessA", -0.62, 0.38), ("Core", 0, 0.62), ("AccessZ", 0.62, 0.38)):
        block = k.box(f"Map{name}", (wd, 0.02, 0.42), (-1.8 + dx, 1.2, 1.55), "water" if name == "Core" else "rule")
        grow(k, block, (0, 0, 1))
    mark = k.box("MapDefect", (0.38, 0.03, 0.42), (-1.18, 1.19, 1.55), "copper")
    grow(k, mark, (0, 0, 1))

    target = (-0.62, 1.0, 0.75)
    for name, a, lift in (("212", (-2.35, -0.5, 0.88), 0.5), ("213", (2.35, -0.5, 0.88), 0.7),
                          ("211", (0.25, 1.1, 0.6), 0.55), ("215", (1.7, 0.68, 1.0), 0.7)):
        b = {"212": (-0.75, 0.99, 0.62), "213": (-0.5, 0.99, 0.62), "211": (-0.42, 1.0, 0.8), "215": (-0.42, 1.0, 1.15)}[name]
        flow(k, f"Records{name}", arch(a, b, lift), "teal", (0, 1, 0))
    k.camera(az=0, el=38, margin=0.04)


run(__file__, build, steps=("register", "collect", "locate"))
