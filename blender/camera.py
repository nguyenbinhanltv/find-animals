"""The farmer's instant camera -> public/models/camera.glb. Carpentry first, optics second.

Run: blender -b --factory-startup --python blender/camera.py            writes camera.glb and camera.blend
     blender -b --factory-startup --python blender/camera.py -- look out.png [px]   front, three-quarter, back, hands-eye view
Modelled in game axes (hard.py): +Z is where the lens looks, +Y up, and -X is the photographer's right hand, because he
stands behind it. One unit here is 20 cm, so that hard.py's brush noise and shading reach come out at the scale of a prop
held at arm's length; `make` shrinks the result to 0.16 m wide.
Nodes: camera > body, lens, crank (turns about X), slot (empty: photos leave here, towards +Z), paper (the jam)."""
import math
import os
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Matrix  # noqa: E402
from hard import C, Piece, TAU, dim, lit, mix, reset, v3  # noqa: E402

UNIT = .2
TURQ, CREAM, BRASS, WOOD, INK = C("turquoise"), C("cream"), C("#B98A3A"), C("wood"), C("#2C2521")
CHIPPED = mix(mix("turquoise", "turquoise_light", .75), "wood_light", .22)      # twenty years of corners: thin paint, wood coming through
LENS, CRANK, SLOT = (.04, .0, .235), (-.405, -.03, -.02), (.0, -.215, .215)


def disc(p, at, r, h, col, n=8, axis="z", top=None, r2=None):
    """Short turned piece standing on a face: screws, sockets, buttons."""
    turn = dict(z=dict(rx=math.pi / 2), Z=dict(rx=-math.pi / 2), y={}, x=dict(rz=math.pi / 2))[axis]
    with p.at(*at, **turn):
        p.lathe([(r, 0), (r if r2 is None else r2, h), (0, h * 1.12)], n, [dim(col, .2), lit(col, .15), col if top is None else top], crease=35)


def chip(p, c, s, col):
    """Small block without bevels, for things the size of a fingernail."""
    x, y, z = c
    w, h, d = s
    p.sweep([(x, y, z - d / 2), (x, y, z + d / 2)], [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)], col, caps=("flat", "flat"), cap_col=lit(col, .22), crease=30)


def stroke(p, pts, w, col, z):
    """One pass of a small brush on the back: starts fat, ends dry. pts are (right, up) as the photographer sees them."""
    a, b = (np.array(q, float) for q in pts)
    d = (b - a) / np.linalg.norm(b - a)
    s = np.array((-d[1], d[0]))
    o = [a - s * w * .42, a + d * w * .5 - s * w * .62, b - s * w * .3, b + d * w * .35 + s * w * .1, b + s * w * .34, a + s * w * .55]
    p.face([(-x, y, z) for x, y in o], [lit(col, .25), col, dim(col, .12), dim(col, .2), dim(col, .08), lit(col, .1)], None, out=(0, 0, -1))


def body(p):
    low, high = p.tone(TURQ, .02, 0), lit(TURQ, .07)
    p.box((0, -.11, -.01), (.80, .34, .40), .035, low, CHIPPED)
    p.box((0, .155, -.05), (.72, .25, .29), .045, high, mix(high, CHIPPED, .7), omit="y")
    # cream face with brass screws
    p.box((.04, .0, .195), (.54, .40, .06), .016, CREAM, lit(CREAM, .4), omit="z")
    for x in (-.19, .27):
        for y in (-.155, .155):
            disc(p, (x, y, .224), .021, .012, BRASS, 6)
    # the mouth prints come out of
    p.box((.0, -.215, .197), (.52, .075, .05), .014, BRASS, lit(BRASS, .4), omit="z")
    p.face([(-.225, -.232, .2235), (.225, -.232, .2235), (.225, -.198, .2235), (-.225, -.198, .2235)], INK, None, out=(0, 0, 1))
    # viewfinder: a little tunnel on the right, brass at the back where the eye goes
    with p.effects(ao=.6):
        p.box((-.205, .305, -.045), (.18, .125, .26), .018, INK, lit("metal_dark", .2), omit="y")
        p.box((-.205, .305, -.19), (.215, .155, .05), .02, BRASS, lit(BRASS, .45))
    z = -.2165
    p.face([(-.275, .262, z), (-.135, .262, z), (-.135, .348, z), (-.275, .348, z)], [INK, INK, mix(INK, "turquoise_light", .35), mix(INK, "turquoise_light", .6)], None, out=(0, 0, -1))
    p.face([(-.265, .268, .0865), (-.145, .268, .0865), (-.145, .342, .0865), (-.265, .342, .0865)], [INK, mix(INK, "turquoise_light", .3), mix(INK, "turquoise_light", .6), INK], None, out=(0, 0, 1))
    # bulb: brass socket, frosted glass, slightly crooked
    with p.at(.215, .28, -.03, rz=-.09, rx=.05):
        p.lathe([(.082, -.01), (.082, .035), (.058, .05), (.058, .075)], 9, [dim(BRASS, .25), BRASS, lit(BRASS, .35), dim(BRASS, .3)], crease=35)
        with p.effects(ao=.3, grain=.3):
            g = C("#F3E4B4")
            p.lathe([(.05, .07), (.078, .115), (.08, .155), (.052, .2), (0, .216)], 9, [mix(g, "orange", .45), mix(g, "orange", .2), g, lit(g, .5), lit(g, .9)], crease=80)
    # shutter: a red button that has been pressed in anger
    disc(p, (-.01, .278, .02), .046, .02, BRASS, 8, "y")
    disc(p, (-.01, .296, .02), .032, .022, C("comb"), 8, "y", lit("comb", .25))
    # brass corners below, where it gets put down on stones
    for sx in (-1, 1):
        for zz in (-.178, .158):
            p.box((sx * .36, -.235, zz), (.096, .1, .08), .012, p.tone(BRASS, .05), lit(BRASS, .3), omit="x" if sx > 0 else "X")
    # strap rings
    for sx in (-1, 1):
        with p.at(sx * .36, .175, -.06, rz=-sx * .2):
            chip(p, (sx * .012, 0, 0), (.05, .035, .06), BRASS)
            ring = [v3(sx * .045 + .034 * math.cos(a) * sx, -.03 + .04 * math.sin(a), 0) for a in (TAU * i / 7 for i in range(8))]
            p.sweep(ring, [(-.009, -.009), (.009, -.009), (.009, .009), (-.009, .009)], lit("metal", .1), up=(0, 0, 1), caps=(None, None))

    # The back, which is what the player looks at all evening: a film door, two hinges, a latch and his accounts.
    door, z = dim("turquoise_dark", .12), -.222
    p.box((.035, -.065, -.212), (.60, .30, .03), .012, door, mix(door, "wood_light", .45), omit="Z")
    for y in (-.155, .025):
        chip(p, (.335, y, -.214), (.085, .055, .034), BRASS)
        disc(p, (.352, y, -.230), .011, .006, dim(BRASS, .5), 5, "Z")
    p.box((-.285, -.065, -.222), (.055, .085, .04), .01, p.tone(WOOD, .05), lit("wood_light", .25), omit="Z")
    disc(p, (-.285, -.065, -.240), .014, .01, BRASS, 6, "Z")
    z = -.2285
    chalk = C("#EFE3C6")
    for x, y, h, lean in ((-.235, -.075, .135, .006), (-.19, -.068, .14, -.008), (-.145, -.078, .13, .01), (-.10, -.07, .142, .004)):
        stroke(p, [(x + lean, y + h / 2), (x - lean, y - h / 2)], .022, chalk, z)
    stroke(p, [(-.27, -.115), (-.062, -.01)], .022, chalk, z - .0015)
    for x, y, h, lean in ((-.015, -.07, .14, .008), (.03, -.075, .13, -.004)):
        stroke(p, [(x + lean, y + h / 2), (x - lean, y - h / 2)], .022, chalk, z)
    # and the reason for the accounts
    with p.at(-.135, -.075, 0):
        hen = [(.055, .022), (.032, .012), (.0, .0), (-.03, .01), (-.062, .05), (-.05, -.022), (-.018, -.052), (.022, -.05), (.046, -.022)]
        mid = (-.002, -.018)
        for i in range(len(hen)):
            a, b = hen[i - 1], hen[i]
            p.face([(-a[0], a[1], z), (-b[0], b[1], z), (-mid[0], mid[1], z)], [dim(chalk, .1), dim(chalk, .1), lit(chalk, .2)], None, out=(0, 0, -1))
        head = [(.03, .01), (.055, .012), (.068, .04), (.055, .062), (.034, .058), (.026, .034)]
        p.face([(-x, y, z) for x, y in head], chalk, None, out=(0, 0, -1))
        p.face([(-x, y, z) for x, y in ((.066, .046), (.066, .032), (.09, .036))], C("orange"), None, out=(0, 0, -1))
        p.face([(-x, y, z) for x, y in ((.032, .058), (.056, .062), (.058, .078), (.046, .07), (.04, .082), (.033, .072))], C("comb"), None, out=(0, 0, -1))
        for x in (-.006, .014):
            stroke(p, [(x, -.052), (x + .003, -.084)], .008, C("orange"), z)
    # paint worn through: under the thumb, and along the lower edge
    with p.effects(grain=.4):
        for x, w in ((-.24, .11), (.06, .07), (.2, .12)):
            p.face([(x - w / 2, -.2425, -.2115), (x + w / 2, -.244, -.2115), (x + w * .36, -.225, -.2115), (x - w * .1, -.214, -.2115), (x - w * .3, -.23, -.2115)], [C("wood_light"), lit("wood_light", .1), mix(TURQ, "wood_light", .6), mix(TURQ, "wood_light", .6), C("wood_light")], None, out=(0, 0, -1))
        p.face([(-.318, .064, -.1965), (-.205, .064, -.1965), (-.235, .078, -.1965), (-.262, .074, -.1965), (-.30, .088, -.1965)], [lit("wood_light", .1), mix(TURQ, "wood_light", .5), mix(TURQ, "wood_light", .5), lit("wood_light", .05), C("wood_light")], None, out=(0, 0, -1))


def lens(p):
    b = BRASS
    with p.at(*LENS, rx=math.pi / 2):
        p.lathe([(.178, 0), (.178, .05), (.146, .062), (.146, .125), (.152, .14), (.118, .15), (.104, .115), (.07, .095)], 14,
                [dim(b, .3), lit(b, .25), (lit(b, .45), dim(b, .2)), dim(b, .05), lit(b, .5), (lit(b, .6), INK), INK, INK], crease=32)
        with p.effects(ao=0, grain=0, tint=0):
            glass = C("#1E3138")
            p.lathe([(.082, .098), (.05, .115), (0, .122)], 8, [glass, mix(glass, "turquoise", .25), dim(glass, .2)], crease=80)
    x, y, z = LENS
    with p.effects(ao=0, grain=0, tint=0):                         # a window that is not there, painted in
        p.face([(x + .018, y + .022, z + .1235), (x + .046, y + .02, z + .121), (x + .038, y + .05, z + .12), (x + .016, y + .05, z + .1215)], C("#DCEAE2"), None, out=(0, 0, 1))
        p.face([(x - .035, y - .04, z + .1205), (x - .02, y - .045, z + .1205), (x - .024, y - .03, z + .122)], C("#8FB9B4"), None, out=(0, 0, 1))
    for i in range(7):                                             # focus grips
        a = TAU * (i + .5) / 7
        with p.at(x, y, z + .094, rz=a):
            chip(p, (.149, 0, 0), (.024, .032, .05), dim(b, .12))


def crank(p):
    """Whittled from a rake. Turns about X."""
    x, y, z = CRANK
    with p.at(x, y, z):
        p.log((.0, 0, 0), (-.05, 0, 0), .05, .046, BRASS, 8, ends=lit(BRASS, .3), caps=(None, "flat"))
        up = (.0, .175, -.085)
        p.sweep([(-.062, -.045, .022), (-.064, .06, -.03), (-.066, up[1] + .035, up[2] - .018)], [(-.026, -.016), (.026, -.016), (.026, .016), (-.026, .016)], [dim(WOOD, .05), WOOD, lit("wood_light", .05)],
                ecol=lit("wood_light", .3), up=(1, 0, 0), b=.008, twist=[0, .06, -.04])
        with p.at(-.08, up[1], up[2], rz=math.pi / 2):
            w = C("wood_light")
            p.lathe([(.022, 0), (.036, .022), (.043, .06), (.04, .10), (.028, .122), (0, .128)], 8, [dim(w, .3), w, lit(w, .1), w, lit(w, .2), lit(w, .35)], crease=70)


def paper(p):
    """The jam. One print is folded up in the mouth, the next has burst out sideways and climbed up the photographer's
    left: from behind, the camera hides its own front, so the trouble has to come round the corner to be seen."""
    x, y, z = SLOT
    white, grey = C("#FBF5E6"), C("#D5CBB6")

    def strip(rows, cols, rough, tinted=()):
        grid = []
        for i, (cx, cy, cz, w, lean) in enumerate(rows):
            k = min(1, i / 2) * rough
            row = []
            for j in range(cols + 1):
                s = 2 * j / cols - 1
                row.append(v3(cx + s * w / 2 * math.cos(lean) + p.j(.012) * k, cy + s * w / 2 * math.sin(lean) + p.j(.016) * k, cz + p.j(.022) * k))
            grid.append(row)
        for i in range(len(rows) - 1):
            for j in range(cols):
                q = [grid[i][j], grid[i][j + 1], grid[i + 1][j + 1], grid[i + 1][j]]
                c0, c1 = (white, grey) if i % 2 == 0 else (grey, white)
                if (i, j) in tinted:                               # somebody's ear, half developed
                    c0, c1 = mix(c0, "turquoise_dark", .5), mix(c1, "turquoise_dark", .55)
                n = np.cross(q[1] - q[0], q[3] - q[0])
                for side in (1, -1):
                    p.face(q, [c0, c0, c1, c1], None, out=side * n)
    strip([(x, y, z, .44, 0), (x, y + .01, z + .08, .45, .02), (x - .01, y - .06, z + .10, .44, -.05), (x - .02, y - .02, z + .2, .46, .04), (x - .03, y - .13, z + .19, .44, -.06), (x - .04, y - .12, z + .28, .42, -.02)], 2, 1)
    strip([(.10, y + .002, z, .24, 0), (.19, y + .02, z + .11, .27, .1), (.31, y - .03, z + .05, .30, .2), (.41, y + .08, z + .13, .32, .3), (.47, y + .10, z + .0, .33, .2), (.52, y + .22, z + .12, .33, .34),
           (.55, y + .26, z - .02, .34, .2), (.575, y + .37, z + .09, .33, .36), (.585, y + .42, z - .04, .32, .22), (.60, y + .52, z + .05, .30, .42), (.60, y + .575, z - .03, .27, .3)], 2, 1, {(5, 0), (5, 1), (6, 0), (6, 1), (7, 1)})


def make():
    root = bpy.data.objects.new("camera", None)
    bpy.context.scene.collection.objects.link(root)
    total = 0
    for name, fn, at, seed, kw in (("body", body, (0, 0, 0), 3, {}), ("lens", lens, LENS, 4, dict(reach=.12)), ("crank", crank, CRANK, 5, dict(reach=.12)), ("paper", paper, SLOT, 6, dict(ao=.45, reach=.12))):
        p = Piece(name, seed)
        fn(p)
        ob = p.build(**{**dict(ao=.5, reach=.3, dust=0, grain=.07, ground=False, origin=at), **kw})
        ob.data.transform(Matrix.Scale(UNIT, 4))
        ob.location *= UNIT
        ob.parent = root
        total += p.tris()
        print(f"  {name:6s} {p.tris()} tris")
    slot = bpy.data.objects.new("slot", None)
    slot.empty_display_size = .02
    slot.location = (SLOT[0] * UNIT, -SLOT[2] * UNIT, SLOT[1] * UNIT)
    slot.parent = root
    bpy.context.scene.collection.objects.link(slot)
    return root, total


def export(path, blend):
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=blend, compress=True)
    bpy.ops.export_scene.gltf(
        filepath=path, export_format="GLB", export_yup=True, export_normals=True, export_texcoords=False, export_tangents=False,
        export_materials="EXPORT", export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_animations=False,
        export_skins=False, export_morph=False, export_extras=False)


def look(path, px):
    """Front, three-quarter front, back, three-quarter back and side in one picture."""
    from lib import _stage, _unit
    sc = bpy.context.scene
    src = [o for o in sc.objects if o.type == "MESH"]
    views = [((0, -1, .12), False), ((-.8, -1, .5), False), ((.8, -1, .3), True), ((0, 1, .18), False), ((.7, 1, .55), False), ((-.5, 1, .3), True)]
    size = .27
    for i, (d, jam) in enumerate(views):
        d = _unit(np.array(d, float))
        x = _unit(np.cross((0, 0, 1.0), d))
        R = np.stack((x, -d, np.cross(d, x)))
        at = np.array(((i % 3 - 1) * size, 0, (.5 - i // 3) * size))
        for o in src:
            if o.name == "paper" and not jam:
                continue
            q = bpy.data.objects.new("v", o.data)
            m = np.eye(4)
            m[:3, :3], m[:3, 3] = R, at + R @ np.array(o.location)
            q.matrix_world = Matrix(m)
            sc.collection.objects.link(q)
    for o in src:
        o.hide_render = True
    cam = _stage(sc, (0, -1, 0), size * 3)
    sc.render.resolution_x, sc.render.resolution_y = px * 3, px * 2
    cam.data.ortho_scale = size * 3
    sc.render.filepath = os.path.abspath(path)
    bpy.ops.render.render(write_still=True)


def main():
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    reset()
    _, total = make()
    print("camera", total, "tris")
    if args and args[0] == "look":
        look(args[1], int(args[2]) if len(args) > 2 else 560)
        return
    out = os.path.join(os.path.dirname(HERE), "public", "models", "camera.glb")
    export(out, os.path.join(HERE, "camera.blend"))
    print("camera.glb", os.path.getsize(out), "bytes")


if __name__ == "__main__":
    main()
