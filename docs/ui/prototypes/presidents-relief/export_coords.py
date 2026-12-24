import bpy
import json
import math
import os
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view

BASE_DIR = "/Users/geralddagher/Developer/Projects/blackstory/docs/ui/prototypes/presidents-relief"
DATA_PATH = os.path.join(BASE_DIR, "presidents-data.json")
OUT_JSON = os.path.join(BASE_DIR, "out", "coords.json")

with open(DATA_PATH, "r") as f:
    DATA = json.load(f)

PRESIDENTS = DATA["presidents"]
VECTORS = DATA["vectors"]
MODERN_FISCAL = DATA["modernFiscal"]

DISPLAY_NAMES = {
    "george-washington": ("Washington", "1789"),
    "john-adams": ("J. Adams", "1797"),
    "thomas-jefferson": ("Jefferson", "1801"),
    "james-madison": ("Madison", "1809"),
    "james-monroe": ("Monroe", "1817"),
    "john-quincy-adams": ("J.Q. Adams", "1825"),
    "andrew-jackson": ("Jackson", "1829"),
    "martin-van-buren": ("Van Buren", "1837"),
    "william-henry-harrison": ("W.H. Harrison", "1841"),
    "john-tyler": ("Tyler", "1841"),
    "james-k-polk": ("Polk", "1845"),
    "zachary-taylor": ("Taylor", "1849"),
    "millard-fillmore": ("Fillmore", "1850"),
    "franklin-pierce": ("Pierce", "1853"),
    "james-buchanan": ("Buchanan", "1857"),
    "abraham-lincoln": ("Lincoln", "1861"),
    "andrew-johnson": ("A. Johnson", "1865"),
    "ulysses-s-grant": ("Grant", "1869"),
    "rutherford-b-hayes": ("Hayes", "1877"),
    "james-a-garfield": ("Garfield", "1881"),
    "chester-a-arthur": ("Arthur", "1881"),
    "grover-cleveland": ("Cleveland", "1885/93"),
    "benjamin-harrison": ("B. Harrison", "1889"),
    "william-mckinley": ("McKinley", "1897"),
    "theodore-roosevelt": ("T. Roosevelt", "1901"),
    "william-howard-taft": ("Taft", "1909"),
    "woodrow-wilson": ("Wilson", "1913"),
    "warren-g-harding": ("Harding", "1921"),
    "calvin-coolidge": ("Coolidge", "1923"),
    "herbert-hoover": ("Hoover", "1929"),
    "franklin-d-roosevelt": ("FDR", "1933"),
    "harry-s-truman": ("Truman", "1945"),
    "dwight-d-eisenhower": ("Eisenhower", "1953"),
    "john-f-kennedy": ("JFK", "1961"),
    "lyndon-b-johnson": ("LBJ", "1963"),
    "richard-nixon": ("Nixon", "1969"),
    "gerald-ford": ("Ford", "1974"),
    "jimmy-carter": ("Carter", "1977"),
    "ronald-reagan": ("Reagan", "1981"),
    "george-h-w-bush": ("G.H.W. Bush", "1989"),
    "bill-clinton": ("Clinton", "1993"),
    "george-w-bush": ("G.W. Bush", "2001"),
    "barack-obama": ("Obama", "2009"),
    "joe-biden": ("Biden", "2021"),
    "donald-trump": ("Trump", "2017/25"),
}


def point_camera_at(cam_obj, target):
    direction = Vector(target) - cam_obj.location
    rot_quat = direction.to_track_quat("-Z", "Y")
    cam_obj.rotation_euler = rot_quat.to_euler()


def proj(scene, cam_obj, vec):
    co = world_to_camera_view(scene, cam_obj, vec)
    # Convert Blender bottom-left (0..1) to HTML top-left (0..1)
    return [round(co.x, 4), round(1.0 - co.y, 4)]


bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.resolution_x = 1440
scene.render.resolution_y = 810
scene.render.resolution_percentage = 100

cam_data = bpy.data.cameras.new("ReliefCam")
cam_data.type = "ORTHO"
cam_obj = bpy.data.objects.new("ReliefCam", cam_data)
bpy.context.collection.objects.link(cam_obj)
scene.camera = cam_obj

bay_step = 1.12
track_step = 0.78
center_x = (len(PRESIDENTS) - 1) * bay_step * 0.5
center_y = (len(VECTORS) - 1) * track_step * 0.5

# Precompute max advance height & max harm depth per president for clean pin placement
pres_extents = []
for i, p in enumerate(PRESIDENTS):
    max_adv_z = 0.2
    max_harm_z = -0.2
    for cell in p["cells"]:
        state = cell["state"]
        if not isinstance(state, (int, float)):
            continue
        tier = cell["tier"] or "executive_admin"
        h_mult = 1.38 if tier == "constitutional" else 1.05 if tier == "statutory_judicial" else 0.72 if tier == "executive_admin" else 0.45
        if state > 0:
            max_adv_z = max(max_adv_z, abs(state) * 0.95 * h_mult)
        elif state < 0:
            max_harm_z = min(max_harm_z, -(abs(state) * 0.95 * h_mult) - 0.12)
    pres_extents.append((max_adv_z, max_harm_z))


def lerp(a, b, t):
    return a + (b - a) * t


def ease(t):
    return t * t * (3.0 - 2.0 * t)


pose_wide_start = (Vector((center_x - 3.0, -34.0, 15.5)), Vector((center_x - 1.5, center_y, 0.2)), 58.0)
pose_wide_end   = (Vector((center_x + 4.0, -32.0, 14.0)), Vector((center_x + 2.0, center_y, 0.2)), 54.0)
pose_durability = (Vector((44.5, -18.5, 9.2)),            Vector((42.5, center_y - 0.3, 0.4)), 21.5)
pose_topdown    = (Vector((center_x, center_y - 0.8, 42.0)), Vector((center_x, center_y - 0.3, 0.0)), 56.0)

frames_out = []
for f in range(36):
    if f < 12:
        t = ease(f / 11.0)
        loc = pose_wide_start[0].lerp(pose_wide_end[0], t)
        tgt = pose_wide_start[1].lerp(pose_wide_end[1], t)
        scale = lerp(pose_wide_start[2], pose_wide_end[2], t)
    elif f < 24:
        t = ease((f - 12) / 11.0)
        loc = pose_wide_end[0].lerp(pose_durability[0], t)
        tgt = pose_wide_end[1].lerp(pose_durability[1], t)
        scale = lerp(pose_wide_end[2], pose_durability[2], t)
    else:
        t = ease((f - 24) / 11.0)
        loc = pose_durability[0].lerp(pose_topdown[0], t)
        tgt = pose_durability[1].lerp(pose_topdown[1], t)
        scale = lerp(pose_durability[2], pose_topdown[2], t)

    cam_obj.location = loc
    cam_data.ortho_scale = scale
    point_camera_at(cam_obj, tgt)
    bpy.context.view_layer.update()

    p_coords = []
    for i, p in enumerate(PRESIDENTS):
        x = i * bay_step
        max_adv_z, max_harm_z = pres_extents[i]
        # Top anchor (above tallest advance), datum anchor (center), bottom anchor (below deepest harm)
        top_pt = proj(scene, cam_obj, Vector((x, center_y, max_adv_z + 0.15)))
        mid_pt = proj(scene, cam_obj, Vector((x, center_y, 0.0)))
        bot_pt = proj(scene, cam_obj, Vector((x, -0.8, max_harm_z - 0.15)))
        p_coords.append({"top": top_pt, "mid": mid_pt, "bot": bot_pt})

    track_pts = []
    if f >= 30:
        for j, v in enumerate(VECTORS):
            y = j * track_step
            pt = proj(scene, cam_obj, Vector((-1.3, y, 0.05)))
            track_pts.append({"label": v["shortLabel"], "xy": pt})

    frames_out.append({"presidents": p_coords, "tracks": track_pts})

# Now project Plate 4 (fiscal_detach.jpg)
ordered = list(reversed(MODERN_FISCAL))
step_x = 4.2
cx_all = (len(ordered) - 1) * step_x * 0.5
usd_scale = 2.6 / 1_000_000_000.0

cam_data.ortho_scale = 26.5
cam_obj.location = Vector((cx_all - 8.5, -19.5, 13.5))
point_camera_at(cam_obj, Vector((cx_all + 0.4, 2.2, 3.8)))
bpy.context.view_layer.update()

fiscal_pins = []
for i, row in enumerate(ordered):
    x = i * step_x
    h_ncses = max(0.15, row["annualizedNcsesRealUsd"] * usd_scale)
    base_pt = proj(scene, cam_obj, Vector((x, -1.7, 0.0)))
    ncses_top = proj(scene, cam_obj, Vector((x - 0.65, 0.0, h_ncses)))
    em = row.get("isolatedEmergencyRealUsd", 0)
    debt = row.get("isolatedDebtDischargeRealUsd", 0)
    em_top = proj(scene, cam_obj, Vector((x - 0.65, 4.6, em * usd_scale))) if em > 0 else None
    debt_top = proj(scene, cam_obj, Vector((x + 0.65, 4.6, debt * usd_scale))) if debt > 0 else None
    fiscal_pins.append({
        "slug": row["slug"],
        "label": row["label"],
        "span": row["span"],
        "annualizedNcsesRealUsd": row["annualizedNcsesRealUsd"],
        "annualizedEdBaselineRealUsd": row.get("annualizedEdBaselineRealUsd"),
        "isolatedEmergencyRealUsd": em,
        "isolatedDebtDischargeRealUsd": debt,
        "base": base_pt,
        "ncsesTop": ncses_top,
        "emTop": em_top,
        "debtTop": debt_top,
    })

meta_presidents = []
for p in PRESIDENTS:
    short, yr = DISPLAY_NAMES.get(p["slug"], (p["slug"], ""))
    meta_presidents.append({
        "slug": p["slug"],
        "short": short,
        "year": yr,
        "era": p["era"],
        "enslavementFlag": p["enslavementFlag"],
        "structuralNet": p["structuralNet"],
        "structuralAdv": p["structuralAdv"],
        "structuralHarm": p["structuralHarm"],
        "documentedCount": p["documentedCount"],
        "eraApplicableCount": p["eraApplicableCount"],
    })

with open(OUT_JSON, "w") as f:
    json.dump({"presidents": meta_presidents, "frames": frames_out, "fiscal": fiscal_pins}, f)

print("Exported exact 3D->2D coordinates to", OUT_JSON)
