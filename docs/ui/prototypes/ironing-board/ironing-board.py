"""Illustrative schematic of Sarah Boone's ironing board, US patent 473,653, April 26, 1892.

Figs. 1 and 2: a narrow curved board (edges A, A'), fixed cross support C, flat bearing face B',
and a movable support E hinged at E'. Turn the board edge for edge and swing E out of the way.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from bs_invention_kit import run

LENGTH, HALF_T = 3.0, 0.13


def edges(x):
    """Bottom and top of the board. It is straight, then bends upward at the elbow."""
    u = max(0.0, (x - 1.3) / (LENGTH - 1.3))
    center = 0.78 * u**1.6
    half = 0.27 - 0.07 * x / LENGTH
    return center - half, center + half


def board(k, parent):
    verts, faces, n, arc = [], [], 40, 8
    ring = 2 * (arc + 1)
    for i in range(n + 1):
        x = LENGTH * i / n
        lo, hi = edges(x)
        for j in range(arc + 1):
            a = math.pi * j / arc
            verts.append((x, HALF_T * math.cos(a), hi - HALF_T + HALF_T * math.sin(a)))
        for j in range(arc + 1):
            a = math.pi + math.pi * j / arc
            verts.append((x, HALF_T * math.cos(a), lo + HALF_T + HALF_T * math.sin(a)))
    for i in range(n):
        for j in range(ring):
            q = (j + 1) % ring
            faces.append((i * ring + j, i * ring + q, (i + 1) * ring + q, (i + 1) * ring + j))
    faces += [tuple(range(ring)), tuple(n * ring + j for j in range(ring))]
    return k.mesh("BoardA", verts, faces, "case", parent)


def build(k):
    root = k.empty("BoardTurn", (0, 0, 0.42))
    board(k, root)
    # Squared end with bearing face B' (just past edge A) and the notch holding C (just past A').
    k.prism("BearingEndB", [(-0.42, -0.10), (0.02, -0.27), (0.02, 0.31), (-0.34, 0.31)], 0.26, "wood", "Y", 0, root)
    k.box("CrossSupportC", (0.24, 1.0, 0.20), (-0.22, 0, -0.32), "stone", root)

    lo, hi = edges(LENGTH)
    hinge = k.empty("HingeE", (LENGTH + 0.03, 0, hi - 0.08), root)
    k.rod("HingePin", (0, -0.16, 0), (0, 0.16, 0), 0.04, "dark", parent=hinge)
    leg = hi - 0.08 + 0.42
    k.box("MovableSupportE", (0.24, 0.30, leg), (0.13, 0, -leg / 2), "copper", hinge)

    k.animate(root, "rotation_euler", [(0, 0, 0), (math.radians(90), 0, 0), (math.radians(180), 0, 0)])
    k.animate(root, "location", [(0, 0, 0.42), (0, 0, 0.75), (0, 0, 0.31)])
    k.animate(hinge, "rotation_euler", [(0, 0, 0), (0, math.radians(-45), 0), (0, math.radians(-90), 0)])

    k.box("RestLeft", (1.5, 1.4, 0.03), (0.1, 0, -0.015), "rule")
    right = k.box("RestRight", (0.9, 1.4, 0.03), (LENGTH + 0.16, 0, -0.015), "rule")
    k.show(right, (1, 0, 0))
    k.camera(az=-35, el=24)


run(__file__, build, steps=("inside-seam", "turning", "outside-seam"))
