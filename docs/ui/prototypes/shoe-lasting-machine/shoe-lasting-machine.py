"""Illustrative schematic of the action of Jan Earnst Matzeliger's lasting machine, US patent 274,207,
March 20, 1883.

Figs. 1, 2, 11, 12, 17, 18, reduced to one stitch of the work. The last is held sole up. Pinchers 46
(copper; fixed jaw 47, movable jaw 49) seize the edge of the upper, rise, carry it forward over the last
and hold it down while driver 109 drives a tack just behind them. Cams, drive, spurs and tack feed are left out.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from bs_invention_kit import run

Y0 = -0.24                       # place along the last where the pinchers work
GAP = 0.26                       # the driver stands this far behind the jaws
SPAN = 1.90                      # pincher shank from the jaws to the ring in lever 51
BLOCK_Z = 1.28                   # height of guide-block 58
THICK = 0.035                    # leather
HALF_WIDTH = [(-1.76, 0.0), (-1.73, 0.18), (-1.66, 0.33), (-1.52, 0.47), (-1.28, 0.58), (-0.96, 0.61), (-0.48, 0.56),
              (0.0, 0.56), (0.48, 0.66), (0.96, 0.76), (1.28, 0.73), (1.52, 0.58), (1.66, 0.40), (1.73, 0.23), (1.76, 0.0)]
DEPTH = [(-1.76, 0.95), (-1.2, 1.05), (-0.5, 1.12), (0.2, 0.95), (0.9, 0.62), (1.4, 0.44), (1.76, 0.34)]


def progress(frame):
    """0, 1, 2 during the three holds, eased between them."""
    def ease(t):
        return t * t * (3 - 2 * t)
    if frame <= 30:
        return ease(max(0.0, (frame - 10) / 20))
    return 1 + ease(min(1.0, max(0.0, (frame - 44) / 20)))


def bake(ob, path, fn):
    """Key every frame from fn(u), so linked parts stay linked while they move."""
    for fr in range(1, 74):
        setattr(ob, path, fn(progress(fr)))
        ob.keyframe_insert(data_path=path, frame=fr)


def table(rows, y):
    for (y0, v0), (y1, v1) in zip(rows, rows[1:]):
        if y <= y1:
            return v0 + (v1 - v0) * (y - y0) / (y1 - y0)
    return rows[-1][1]


def smooth(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def outline(n=168):
    """Even points around the sole, up the right side from the heel, with inward normals."""
    right = [(w, y) for y, w in HALF_WIDTH]
    ring = right + [(-w, y) for w, y in reversed(right[1:-1])]
    for _ in range(2):  # round the corners
        ring = [q for a, b in zip(ring, ring[1:] + ring[:1])
                for q in ((0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]), (0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]))]
    ring.append(ring[0])
    run_ = [0.0]
    for a, b in zip(ring, ring[1:]):
        run_.append(run_[-1] + math.dist(a, b))
    pts, j = [], 0
    for i in range(n):
        s = run_[-1] * i / n
        while run_[j + 1] < s:
            j += 1
        t = (s - run_[j]) / (run_[j + 1] - run_[j])
        pts.append(tuple(p + (q - p) * t for p, q in zip(ring[j], ring[j + 1])))
    out = []
    for i, p in enumerate(pts):
        a, b = pts[i - 1], pts[(i + 1) % n]
        d = math.dist(a, b)
        out.append((p, (-(b[1] - a[1]) / d, (b[0] - a[0]) / d)))
    return out


RIM = outline()
EDGE = max(p[0] for p, _ in RIM if abs(p[1] - Y0) < 0.05)


def grip(u):
    """Jaw mouth as (distance in from the edge of the last, height): up and over, then down."""
    if u <= 1:
        t = smooth(u)
        a = math.radians(8 + 40 * t)
        reach = 0.46 + 0.05 * math.sin(math.pi * t / 2)
        return reach * math.sin(a), 0.02 + reach * math.cos(a) + 0.04 * math.sin(math.pi * t)
    t = min(1.0, (u - 1) / 0.62)
    x0, z0 = grip(1)
    return x0 + (0.47 - x0) * math.sin(math.pi * t / 2), z0 + (0.115 - z0) * t


def strike(u):
    return smooth((u - 1.70) / 0.25)


def flap_profile(y, x, u):
    """Rows (inward, up) of the upper's edge at one place on the rim: base, middle, grip, tip."""
    room = 0.27 + 0.13 * smooth((y + 1.62) / 0.6)
    flat = [(0.0, 0.0), (0.55 * room, 0.006), (room, 0.006), (room + 0.03, 0.006)]
    up = [(0.0, 0.0), (0.03, 0.26), (0.07, 0.46), (0.085, 0.54)]
    gx, gz = grip(u)
    settle = smooth(u - 1)
    mid = (0.66 * gx, 0.62 * gz * (1 - settle) + 0.008 * settle)
    work = [(0.0, 0.0), mid, (gx, gz), (gx + 0.085, gz + 0.085)]
    if x < 0:
        a, b, w = flat, up, smooth((y - 0.75) / 0.35)
        return [tuple(p + (q - p) * w for p, q in zip(r, s)) for r, s in zip(a, b)]
    if y < Y0:
        a, w = flat, smooth((y - (Y0 - 0.33)) / 0.20)
    else:
        a, w = up, smooth(((Y0 + 0.42) - y) / 0.30)
    return [tuple(p + (q - p) * w for p, q in zip(r, s)) for r, s in zip(a, work)]


def flap_verts(u):
    verts = []
    for (px, py), (nx, ny) in RIM:
        rows = flap_profile(py, px, u)
        inner, outer = [], []
        for i, (a, z) in enumerate(rows):
            b, c = rows[max(0, i - 1)], rows[min(3, i + 1)]
            dx, dz = c[0] - b[0], c[1] - b[1]
            d = math.hypot(dx, dz) or 1.0
            inner.append((px + nx * a, py + ny * a, z))
            a2, z2 = a - THICK * dz / d, z + THICK * dx / d
            outer.append((px + nx * a2, py + ny * a2, z2))
        verts += inner + list(reversed(outer))
    return verts


def ring_faces(n, m):
    return [(i * m + j, i * m + (j + 1) % m, ((i + 1) % n) * m + (j + 1) % m, ((i + 1) % n) * m + j)
            for i in range(n) for j in range(m)]


def body(k, name, ink, grow, floor):
    """Loft from the sole edge down to the cone of the last."""
    rows = [(0.0, 1.0, 1.0), (0.12, 1.05, 1.01), (0.35, 1.05, 1.01), (0.62, 0.88, 0.985), (0.85, 0.66, 0.95), (1.0, 0.52, 0.92)]
    rows = [r for r in rows if r[0] <= floor]
    verts, n = [], len(RIM)
    for f, sx, sy in rows:
        for (x, y), (nx, ny) in RIM:
            verts.append((x * sx - nx * grow, y * sy - ny * grow, -table(DEPTH, y) * f))
    faces = [(r * n + i, r * n + (i + 1) % n, (r + 1) * n + (i + 1) % n, (r + 1) * n + i)
             for r in range(len(rows) - 1) for i in range(n)]
    faces += [tuple(range(n)), tuple((len(rows) - 1) * n + i for i in range(n))]
    return k.mesh(name, verts, faces, ink)


def build(k):
    body(k, "Last", "surface", 0.0, 1.0)
    body(k, "UpperOnSides", "wood", THICK, 0.86).location = (0, 0, -0.012)
    flap = k.mesh("UpperEdge", flap_verts(0), ring_faces(len(RIM), 8), "wood")
    flap.shape_key_add(name="Basis")
    seen = {0.0}
    for fr in range(1, 74):
        u = progress(fr)
        if u in seen and u < 1.999:
            continue
        shape = flap.shape_key_add(name=f"Frame{fr}")
        for point, co in zip(shape.data, flap_verts(u)):
            point.co = co
        for other in range(1, 74):
            shape.value = 1.0 if progress(other) == u else 0.0
            shape.keyframe_insert("value", frame=other)
        seen.add(u)
        if u >= 1.999:
            break
    # Tacks already driven, back along the finished part of the edge.
    marks = []
    for (px, py), (nx, ny) in RIM:
        done = (px > 0 and py < Y0 - 0.26) or (px < -0.12 and py < 0.72)
        if not done or any(math.dist(m, (px, py)) < 0.27 for m in marks):
            continue
        marks.append((px, py))
        a = 0.15 + 0.05 * smooth((py + 1.62) / 0.6)
        k.rod("DrivenTack", (px + nx * a, py + ny * a, 0.03), (px + nx * a, py + ny * a, 0.06), 0.042, "dark", seg=14)

    # Jack: pin 9 in the heel, post 12 under the toe, on piece 8 at the top of arm D.
    k.box("JackPiece8", (0.24, 2.9, 0.16), (0, 0.05, -1.42), "support")
    k.rod("JackPin9", (0, -1.0, -1.40), (0, -1.0, -1.0), 0.10, "stone")
    k.box("JackPost12", (0.16, 0.16, 1.05), (0, 1.28, -0.95), "stone")
    k.rod("JackArmD", (0, 0, -1.85), (0, 0, -1.48), 0.17, "support")

    # Plate B on column A, with guide 26 that the edge of the last bears against.
    k.box("PlateB", (1.75, 1.35, 0.12), (2.02, Y0 + 0.05, -0.34), "rule")
    k.box("Guide26", (0.60, 0.22, 0.12), (EDGE + 0.08 + 0.30, Y0, -0.34), "stone")
    k.box("ColumnA", (0.60, 0.70, 1.45), (2.45, Y0 + 0.05, -1.125), "rule")
    post_x = 2.25
    k.box("PostB", (0.16, 0.16, 2.42), (post_x, Y0, 0.93), "support")
    for y in (-0.18, 0.18):
        k.box("PostEar", (0.20, 0.05, 0.50), (post_x, Y0 + y, 2.05), "support")
        k.box("EarFoot", (0.16, 0.10, 0.12), (post_x, Y0 + 0.6 * y, 1.86), "support")

    # Pinchers: everything here rides with the jaws, leaning as the shank swings in its ring.
    x_end = EDGE - grip(2)[0]

    def mouth(u):
        g = grip(u)
        return EDGE - g[0], g[1]

    def tilt(u):
        return -math.asin((mouth(u)[0] - x_end) / SPAN)

    def place(u, x, z):
        """World x, z of a point given in the pinchers' own frame."""
        mx, mz = mouth(u)
        t = tilt(u)
        return mx + x * math.cos(t) + z * math.sin(t), mz - x * math.sin(t) + z * math.cos(t)

    pin = k.empty("Pinchers", (0, 0, 0))
    bake(pin, "location", lambda u: (mouth(u)[0], Y0, mouth(u)[1]))
    bake(pin, "rotation_euler", lambda u: (0, tilt(u), 0))
    k.prism("FixedJaw47", [(0.05, -0.075), (0.03, -0.045), (-0.16, 0.145), (-0.16, 0.46), (-0.27, 0.46), (-0.27, 0.13), (-0.07, -0.075)],
            0.24, "copper", "Y", 0, pin)
    k.prism("MovableJaw49", [(0.07, 0.03), (-0.115, 0.215), (-0.115, 0.44), (-0.01, 0.44), (-0.01, 0.30), (0.07, 0.20)],
            0.18, "copper", "Y", 0, pin)
    k.rod("Shank46", (-0.21, 0, 0.44), (-0.21, 0, SPAN + 0.50), 0.065, "copper", parent=pin)
    k.rod("SpringSeat", (-0.21, 0, SPAN + 0.36), (-0.21, 0, SPAN + 0.44), 0.16, "stone", parent=pin)
    k.coil("Spring52", (-0.21, 0, SPAN + 0.06), (-0.21, 0, SPAN + 0.36), 0.11, 5, 0.02, "dark", pin)
    k.rod("Collar85", (-0.21, 0, 1.42), (-0.21, 0, 1.51), 0.13, "stone", parent=pin)
    k.coil("Spring84", (-0.21, 0, 1.51), (-0.21, 0, 1.78), 0.10, 4, 0.02, "dark", pin)

    # Guide-block 58 keeps its height, so shank and driver slide through it.
    block = k.empty("GuideBlock", (0, 0, 0), pin)
    bake(block, "location", lambda u: (0, 0, (BLOCK_Z - mouth(u)[1]) / math.cos(tilt(u))))
    k.box("Guide57", (0.24, 0.24, 0.36), (-0.21, 0, 0), "support", block)
    k.box("Block58", (0.42, 0.30, 0.36), (0.12, 0, 0), "support", block)
    k.rod("Trunnion60", (0.05, -0.26, -0.10), (0.05, 0.26, -0.10), 0.045, "dark", parent=block)

    def trunnion(u):
        return place(u, 0.05, (BLOCK_Z - mouth(u)[1]) / math.cos(tilt(u)) - 0.10)

    slide = k.empty("ProngSlide", (0, 0, 0))
    bake(slide, "location", lambda u: (trunnion(u)[0], Y0, 0.0))
    tz = 1.19
    upper = [(-0.07, tz + 0.05), (0.35, tz + 0.02), (0.72, tz - 0.20), (0.98, tz - 0.62), (1.08, -0.16)]
    lower = [(0.94, -0.16), (0.85, tz - 0.56), (0.62, tz - 0.29), (0.32, tz - 0.08), (-0.07, tz - 0.05)]
    for y in (-0.21, 0.21):
        k.prism("Prong59", upper + lower, 0.06, "stone", "Y", y, slide)
    k.box("SlidingBar61", (0.62, 0.52, 0.12), (1.15, 0, -0.21), "stone", slide)

    # Driver 109 and the tube that holds the next tack, both just behind the jaws.
    def lowered(u):
        return 0.20 * (1 - smooth((u - 1.35) / 0.3))

    tube = k.empty("TackTube", (0, 0, 0), pin)
    bake(tube, "location", lambda u: (GAP, 0, -0.045 + lowered(u)))
    k.shell("TackTube130", 0.085, 0.055, (0, 0, 0), (0, 0, 0.28), "surface", arc=210, start=165, parent=tube)
    for s in (-1, 1):
        k.rod("TackChannel108", (0.05, 0.10 + 0.04 * s, 0.27), (0.42, 0.55 + 0.04 * s, 0.64), 0.022, "surface", parent=tube)

    def tip(u):
        return 0.25 + lowered(u) - 0.045 - 0.225 * strike(u)

    driver = k.empty("Driver", (0, 0, 0), pin)
    bake(driver, "location", lambda u: (GAP, 0, tip(u)))
    k.lathe("Driver109", [(0.025, 0), (0.048, 0.06), (0.048, 1.0)], (0, 0, 0), (0, 0, 1.40), "stone", driver)
    k.rod("DriverOffset", (0, 0, 1.36), (0, 0.46, 1.36), 0.045, "stone", parent=driver)
    tack = k.empty("Tack", (0, 0, 0), pin)
    bake(tack, "location", lambda u: (GAP, 0, tip(u)))
    k.rod("TackHead", (0, 0, -0.03), (0, 0, 0), 0.045, "dark", parent=tack, seg=14)
    k.rod("TackShank", (0, 0, -0.21), (0, 0, -0.03), 0.003, "dark", r1=0.02, parent=tack, seg=10)

    # Lever 51 raises and lowers the pinchers; lever 110 lifts the driver, and spring 111 drives it down.
    def lever(name, y, z, target, ink, reach):
        turn = k.empty(name + "Turn", (post_x, Y0 + y, z))
        for dy in (-0.12, 0.12):
            k.box(name + "Fork", (0.62, 0.05, 0.09), (-reach + 0.31, dy, 0), ink, turn)
        k.box(name, (reach - 0.55, 0.29, 0.11), (-(reach - 0.55) / 2 + 0.10, 0, 0), ink, turn)
        k.rod(name + "Pivot", (0, -0.24 if y == 0 else -0.40, 0), (0, 0.22, 0), 0.06, "dark", parent=turn)

        def swing(u):
            x, zz = target(u)
            return (0, math.atan2(zz - z, post_x - x), 0)
        bake(turn, "rotation_euler", swing)

    lever("Lever51", 0, 2.20, lambda u: place(u, -0.21, SPAN), "support", post_x - (x_end - 0.21) + 0.10)
    lever("Lever110", 0.32, 1.68, lambda u: place(u, GAP, tip(u) + 1.36), "support", post_x - (x_end + GAP) + 0.10)
    ring = k.empty("RingSeat", (0, 0, 0), pin)
    k.shell("Ring51", 0.115, 0.07, (-0.21, 0, SPAN - 0.05), (-0.21, 0, SPAN + 0.05), "stone", parent=ring)
    k.camera(az=-24, el=27, margin=0.02)


run(__file__, build, steps=("grip", "draw-over", "tack"))
