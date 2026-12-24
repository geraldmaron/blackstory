"""Modern schematic of William B. Purvis's fountain pen, US patent 419,065, January 7, 1890.

Fig. 2, cut lengthwise: holder A with reservoir C, rigid pressure point I, flexible arm B (hinge
zone J) carrying side straps D, socket d and pen E, elastic tube H with wire G, screw plug K, cap L.
Writing pushes E, d, D and B up against the holder, so H is squeezed between B and I.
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

J_X, BEND = 3.55, math.radians(6.5)


def smooth(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def bent(x, z):
    """Point carried by arm B once it has flexed upward about J."""
    dx, dz = x - J_X, z + 0.52
    w = BEND * smooth((J_X + 0.25 - x) / 0.6)
    return J_X + dx * math.cos(w) + dz * math.sin(w), -0.52 - dx * math.sin(w) + dz * math.cos(w)


def morph(ob, move):
    """Give ob a second shape and hold it at 0, 1, 0 over the three states."""
    ob.shape_key_add(name="Basis")
    key = ob.shape_key_add(name="Writing")
    for i, v in enumerate(ob.data.vertices):
        key.data[i].co = move(v.co + ob.location) - ob.location
    for frame, value in ((1, 0), (10, 0), (30, 1), (44, 1), (64, 0), (73, 0)):
        key.value = value
        key.keyframe_insert("value", frame=frame)


def with_arm(co):
    out = co.copy()
    out.x, out.z = bent(co.x, co.z)
    return out


def tube_center(x):
    """Axis of tube H: along the holder, then curving up to the underside of the pen."""
    return -0.22 + 0.40 * max(0.0, (1.75 - x) / 0.75) ** 2


def squeezed(co):
    """H rides on arm B; under point I its upper wall is held down, so it flattens."""
    x, z = bent(co.x, co.z)
    k = smooth((x - 1.55) / 0.3) * smooth((3.1 - x) / 0.5)
    out = co.copy()
    out.x, out.z = x, z + k * (min(z, -0.075) - z)
    return out


def build(k):
    pen = k.empty("Pen", (0, 0, 0))
    half = dict(arc=180, start=-90, parent=pen)
    # Holder A, the back half only. Its lower end is reduced to take the cap.
    k.shell("HolderA", 0.75, 0.57, (4.2, 0, 0), (7.0, 0, 0), "case", **half)
    k.shell("HolderNeck", 0.66, 0.57, (3.5, 0, 0), (4.2, 0, 0), "case", **half)
    k.shell("ReservoirFloor", 0.57, 0.17, (4.25, 0, -0.22), (4.6, 0, -0.22), "wood", arc=180, start=-90, parent=pen)
    k.lathe("InkInReservoir", [(0.44, 0), (0.44, 1)], (4.6, 0.02, -0.08), (6.35, 0.02, -0.08), "teal", arc=180, start=-90, parent=pen)
    k.lathe("ScrewPlugK", [(0.56, 0), (0.56, 0.45), (0.62, 0.45), (0.62, 1)], (6.45, 0, 0), (7.5, 0, 0), "stone", **half)
    k.shell("CapL", 0.75, 0.63, (7.02, 0, 0), (8.1, 0, 0), "wood", **half)
    k.lathe("CapEnd", [(0.75, 0), (0.6, 1)], (8.1, 0, 0), (8.2, 0, 0), "wood", **half)
    # I: the rigid arm of the holder, ending just above the tube.
    k.prism("PressurePointI", [(1.72, -0.055), (1.9, -0.075), (2.3, -0.06), (3.0, 0.05), (4.25, 0.1),
                               (4.25, 0.28), (3.0, 0.24), (2.0, 0.09), (1.72, 0.04)], 0.24, "copper", "Y", 0.0, pen)

    # H: elastic tube, cut open along the near side, with ink and wire G inside.
    xs = [1.02 + (4.62 - 1.02) * i / 70 for i in range(71)]
    path = [(x, 0, tube_center(x)) for x in xs]
    tube = k.tube("ElasticTubeH", path, 0.145, "dark", pen, 20)
    ink = k.tube("InkInTube", [(x, -0.09, z) for x, _, z in path], 0.085, "teal", pen, 14)
    wire = k.tube("WireG", [(x, -0.185, z) for x, _, z in path[1:]] + [(5.6, -0.185, -0.2)], 0.016, "surface", pen, 8)
    for ob in (tube, ink, wire):
        morph(ob, squeezed)

    # B: flexible arm, turned up at b under the tube tip; it is thin at J.
    top = [(1.12, 0.0), (1.3, -0.17), (1.6, -0.33), (2.0, -0.385), (2.6, -0.385), (3.2, -0.40), (3.5, -0.44), (3.9, -0.47), (4.25, -0.47)]
    low = [(4.25, -0.60), (3.9, -0.60), (3.5, -0.56), (3.2, -0.60), (2.6, -0.62), (2.0, -0.60), (1.6, -0.52), (1.25, -0.33), (1.04, -0.06)]

    def fine(line):
        return [(a[0] + (b[0] - a[0]) * i / 6, a[1] + (b[1] - a[1]) * i / 6) for a, b in zip(line, line[1:]) for i in range(6)] + [line[-1]]

    arm = k.prism("FlexibleArmB", fine(top) + fine(low), 0.5, "sand", "Y", 0.05, pen)
    strap = k.prism("SideStrapD", fine([(1.75, 0.45), (2.6, 0.45)]) + fine([(2.75, -0.5), (1.9, -0.5)]), 0.05, "sand", "Y", 0.33, pen)
    socket = k.shell("PenSocketd", 0.62, 0.53, (1.55, 0, 0.0), (2.85, 0, 0.0), "sand", arc=135, start=-10, parent=pen)
    # E: the pen, a curved leaf in the socket that tapers to the point.
    verts, faces, n, m = [], [], 28, 8
    for i in range(n + 1):
        x = 2.45 * i / n
        wide = math.radians(62) * min(1.0, 0.02 + (x / 1.35) ** 0.8)
        r, drop = 0.50, 0.42 * max(0.0, 1 - x / 1.6) ** 1.5
        for side in (0, 1):
            for j in range(m + 1):
                a = math.pi / 2 - wide + 2 * wide * j / m
                rr = r - 0.035 * side
                verts.append((x, rr * math.cos(a), rr * math.sin(a) - drop))
    w = 2 * (m + 1)
    for i in range(n):
        for j in range(m):
            for s in (0, m + 1):
                faces.append((i * w + s + j, i * w + s + j + 1, (i + 1) * w + s + j + 1, (i + 1) * w + s + j))
        for j in (0, m):
            faces.append((i * w + j, (i + 1) * w + j, (i + 1) * w + j + m + 1, i * w + j + m + 1))
    faces += [tuple(list(range(o, o + m + 1)) + list(range(o + 2 * m + 1, o + m, -1))) for o in (0, n * w)]
    nib = k.mesh("PenE", verts, faces, "stone", pen)
    for ob in (arm, strap, socket):
        morph(ob, with_arm)

    def flexed(co):
        out = with_arm(co)
        out.z += 0.10 * max(0.0, 1 - co.x / 1.7) ** 1.5  # the point springs away from orifice h
        return out

    morph(nib, flexed)

    # Ink leaving orifice h while the tube is squeezed.
    x, z = bent(0.98, 0.24)
    drop = k.ball("InkAtOrifice", 0.06, (x, -0.1, z), "teal", pen, (1.5, 1, 0.7))
    grow(k, drop, (0, 1, 0))

    # The point stays on the paper while the holder sinks; then the pen lifts.
    tilt = math.radians(-31)
    tip = (0, 0.08)
    low = bent(*tip)

    def on_paper(p, z):
        return (-(p[0] * math.cos(tilt) + p[1] * math.sin(tilt)), 0, z + p[0] * math.sin(tilt) - p[1] * math.cos(tilt))

    k.animate(pen, "rotation_euler", [(0, tilt, 0)] * 3)
    k.animate(pen, "location", [on_paper(tip, 0.06), on_paper((low[0], low[1] + 0.10), 0.06), on_paper(tip, 0.45)])
    k.box("Paper", (3.0, 1.7, 0.05), (0.6, 0.1, 0.0), "surface")
    hand = k.arrow("HandPressure", (4.4, 0, 4.35), (4.4, 0, 3.45), "stone", 0.05)
    grow(k, hand, (0, 1, 0))
    back = k.arrow("InkReturns", (1.9, -0.2, -0.95), (3.4, -0.2, -0.95), "teal", 0.05, pen)
    grow(k, back, (0, 0, 1))
    k.camera(az=-9, el=13, margin=0.04)


run(__file__, build, steps=("at-rest", "pressing", "released"))
