"""Illustrative block-level schematic of the bus control of Mark E. Dean and Dennis L. Moeller,
US patent 4,528,626, July 9, 1985. The block layout follows the patent's single figure: processor 1,
bus controller 2, memory 3, DMA controller 4, channel connectors 5 and 6, -MASTER line 25.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from bs_invention_kit import run


def at(px, py):
    """Pixel position in the patent figure on page 1 to board coordinates."""
    return (px - 520) / 100, (1010 - py) / 100


def path(k, name, pts, width, ink, z, h):
    out = []
    for i, (a, b) in enumerate(zip(pts, pts[1:])):
        (x0, y0), (x1, y1) = at(*a), at(*b)
        out.append(k.box(f"{name}_{i}", (abs(x1 - x0) + width, abs(y1 - y0) + width, h),
                         ((x0 + x1) / 2, (y0 + y1) / 2, z), ink))
    return out


def flow(k, name, pts, states, ink="teal"):
    """Highlight a bus while it is driven, with an arrowhead at the receiving end."""
    parts = path(k, name, pts, 0.07, ink, 0.10, 0.06)
    (x0, y0), (x1, y1) = at(*pts[-2]), at(*pts[-1])
    d = math.hypot(x1 - x0, y1 - y0)
    ux, uy = (x1 - x0) / d, (y1 - y0) / d
    head = min(0.20, d)
    parts.append(k.rod(name + "_head", (x1 - head * ux, y1 - head * uy, 0.13), (x1, y1, 0.13), 0.10, ink, r1=0.005, seg=16))
    for p in parts:
        k.show(p, states)


def chip(k, name, x0, x1, y0, y1, ink="dark", h=0.24, pins=0):
    (ax, ay), (bx, by) = at(x0, y0), at(x1, y1)
    k.box(name, (bx - ax, ay - by, h), ((ax + bx) / 2, (ay + by) / 2, 0.05 + h / 2), ink)
    if pins:
        for side, x in ((-1, ax), (1, bx)):
            v, f = [], []
            for i in range(pins):
                y = by + (ay - by) * (i + 0.5) / pins
                n = len(v)
                v += [(x + sx, y + sy, z) for z in (0.05, 0.13) for sy in (-0.025, 0.025) for sx in (-0.05, 0.05)]
                f += [tuple(n + j for j in q) for q in ((0, 1, 3, 2), (4, 5, 7, 6), (0, 1, 5, 4), (2, 3, 7, 6), (0, 2, 6, 4), (1, 3, 7, 5))]
            k.mesh(f"{name}Pins{side}", v, f, "rule")


def build(k):
    k.box("Board", (6.5, 4.5, 0.08), (0.02, -0.05, 0.01), "case")

    chip(k, "Processor1", 262, 325, 875, 988, "stone", 0.30, 8)
    chip(k, "BusController2", 262, 325, 808, 838)
    chip(k, "Memory3", 568, 628, 888, 934, "sand", 0.30)
    chip(k, "DmaController4", 548, 612, 1068, 1190, "stone", 0.30, 8)
    for name, x0, x1, y0, y1 in (("Latch8", 420, 445, 828, 872), ("Transceiver9", 420, 445, 890, 935),
                                 ("Decoder10", 420, 445, 955, 1003), ("Latch11", 420, 445, 1022, 1068),
                                 ("PageRegister7", 420, 475, 1085, 1147), ("Transceiver12", 502, 524, 940, 988),
                                 ("Transceiver13", 605, 630, 987, 1032), ("Latch14", 533, 555, 1008, 1048),
                                 ("Gate15", 285, 312, 1040, 1065), ("Gate16", 645, 675, 1063, 1090)):
        chip(k, name, x0, x1, y0, y1, "dark", 0.18)
    for name, x0, x1 in (("Connector5", 760, 783), ("Connector6", 795, 818)):
        for s in (0, 1):  # two walls with the card slot between them
            a = x0 + s * 15
            chip(k, f"{name}_{s}", a, a + 8, 805, 1197, "support", 0.24)

    heavy = {
        "Control18": [(325, 820), (825, 820)], "Status21": [(292, 838), (292, 875)],
        "SystemAddress19": [(445, 842), (825, 842)], "LocalAddress20": [(445, 907), (492, 907), (492, 866), (825, 866)],
        "ProcAddress": [(325, 940), (357, 940)], "Address22": [(357, 860), (357, 1097)],
        "To8": [(357, 860), (420, 860)], "To9": [(357, 907), (420, 907)], "To10": [(357, 973), (420, 973)],
        "To11": [(357, 1035), (420, 1035)], "To7": [(357, 1097), (420, 1097)],
        "MemAddress": [(600, 842), (600, 888)], "MemControl": [(535, 820), (535, 952), (524, 952)],
        "MemControlB": [(535, 900), (568, 900)], "Enable30": [(445, 985), (480, 985), (480, 924), (568, 924)],
        "From11": [(445, 1035), (468, 1035), (468, 842)], "To13": [(630, 1003), (663, 1003), (663, 842)],
        "From14": [(555, 1018), (605, 1018)], "Data31": [(533, 1030), (518, 1030), (518, 1098), (548, 1098)],
        "Low32": [(605, 1000), (502, 1000), (502, 1130), (548, 1130)],
        "Ctl33": [(502, 965), (486, 965), (486, 1160), (548, 1160)],
        "Request27": [(612, 1115), (825, 1115)], "Acknowledge28": [(612, 1147), (825, 1147)],
    }
    for n, p in heavy.items():
        path(k, n, p, 0.045, "surface", 0.06, 0.03)
    thin = {
        "Hold24": [(612, 1172), (640, 1172), (640, 1218), (240, 1218), (240, 972), (262, 972)],
        "HoldAck23": [(325, 890), (334, 890), (334, 1008), (258, 1008), (258, 1182), (548, 1182)],
        "Aen29": [(612, 1083), (645, 1083)],
    }
    for n, p in thin.items():
        path(k, n, p, 0.022, "surface", 0.06, 0.03)
    master = [(825, 1052), (710, 1052), (710, 1204), (273, 1204), (273, 1058), (285, 1058)]
    path(k, "Master25", master, 0.03, "copper", 0.065, 0.04)
    path(k, "Master25b", [(710, 1052), (636, 1052), (636, 1072), (645, 1072)], 0.03, "copper", 0.065, 0.04)
    path(k, "Master25c", [(346, 1204), (346, 922), (420, 922)], 0.03, "copper", 0.067, 0.04)

    # Peripheral processor card standing in connector 5.
    cx = at(771.5, 0)[0]
    k.box("Card", (0.06, 3.5, 1.05), (cx, 0.09, 0.62), "wood")
    k.box("CardProcessor", (0.10, 0.75, 0.42), (cx - 0.08, 0.25, 0.78), "stone")
    for i, y in enumerate((-1.0, -0.55, 1.15)):
        k.box(f"CardChip{i}", (0.07, 0.30, 0.22), (cx - 0.065, y, 0.78), "dark")

    s1, s2, s3 = (1, 0, 0), (0, 1, 0), (0, 0, 1)
    flow(k, "P_addr", [(325, 940), (357, 940), (357, 860), (420, 860)], s1)
    flow(k, "P_sys", [(445, 842), (600, 842), (600, 888)], s1)
    flow(k, "P_dec", [(357, 940), (357, 973), (420, 973)], s1)
    flow(k, "P_en", [(445, 985), (480, 985), (480, 924), (568, 924)], (1, 0, 1))
    flow(k, "P_stat", [(292, 875), (292, 838)], s1)
    flow(k, "P_ctl", [(325, 820), (535, 820), (535, 900), (568, 900)], s1)

    flow(k, "R_req", [(760, 1115), (612, 1115)], s2)
    flow(k, "R_hold", [(612, 1172), (640, 1172), (640, 1218), (240, 1218), (240, 972), (262, 972)], s2)
    flow(k, "R_hlda", [(325, 890), (334, 890), (334, 1008), (258, 1008), (258, 1182), (548, 1182)], s2)
    flow(k, "R_ack", [(612, 1147), (760, 1147)], s2)

    flow(k, "M_line", [(760, 1052), (710, 1052), (710, 1204), (273, 1204), (273, 1058), (285, 1058)], s3, "copper")
    flow(k, "M_line9", [(346, 1204), (346, 922), (420, 922)], s3, "copper")
    flow(k, "M_line16", [(710, 1052), (636, 1052), (636, 1072), (645, 1072)], s3, "copper")
    flow(k, "M_ctl", [(760, 820), (535, 820), (535, 900), (568, 900)], s3)
    flow(k, "M_sys", [(760, 842), (600, 842), (600, 888)], s3)
    flow(k, "M_loc", [(760, 866), (492, 866), (492, 907), (445, 907)], s3)
    flow(k, "M_dec", [(420, 907), (357, 907), (357, 973), (420, 973)], s3)
    k.camera(az=-9, el=54, margin=0.03)


run(__file__, build, steps=("processor", "request", "card-in-control"))
