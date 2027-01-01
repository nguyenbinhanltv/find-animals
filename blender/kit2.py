"""Landmarks: everything people steer by -> public/models/kit2.glb (one node per name in docs/ART.md).

Build: blender -b --factory-startup --python blender/kit2.py
Look:  ... -- look out.png [px] [names...]        contact sheet, 3/4 front and back; kit.py pieces may join by name
       ... -- line out.png [px per metre] [names...]   all on one meadow at true scale, seen from the front
Modelled in game axes; see hard.py and kit.py.
"""
import math, os, sys
import bpy
import numpy as np
from mathutils import Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import kit  # noqa: E402
from hard import C, Piece, TAU, blob, dim, export, lit, mix, ngon, noise3, rect, reset, spheres, unit, v3  # noqa: E402
from kit import OLD, board, flower_head, leafy, strip, wall, window  # noqa: E402

PIECES = {}


def piece(seed=1, **build):
    def deco(fn):
        PIECES[fn.__name__] = (fn, seed, build)
        return fn
    return deco


# ------------------------------------------------------------------ shared parts
RUST, RUST_DARK = mix("orange_dark", "barn_dark", 0.35), mix("barn_dark", "mud", 0.5)
RUBBER = mix("ink", "stone_dark", 0.3)
ROPE = C("straw")
LIME = mix("white", "cream", 0.35)        # whitewash, tenth coat


def bar(p, a, b, w, t, col, up=(0, 1, 0), caps=(None, None), crease=50, **kw):
    """Four-sided stick for everything too thin to deserve a chamfer."""
    p.sweep([a, b], [(-w / 2, -t / 2), (w / 2, -t / 2), (w / 2, t / 2), (-w / 2, t / 2)], col, up=up, caps=caps, crease=crease, **kw)


def post(p, a, b, w, col, bevel=0.03, cap="bevel", **kw):
    """Chamfered upright, no underside."""
    c = C(col) if isinstance(col, str) else col
    p.sweep([a, b], rect(w, w, bevel), [dim(c, 0.14), lit(c, 0.04)], up=(0, 0, 1), caps=(None, cap), b=min(0.03, w * 0.2), cap_col=lit(c, 0.3), **kw)


def rusting(p, start, k=0.5, freq=2.6, to=None, seed=0.0):
    """Lets the weather at everything painted since face `start`."""
    a, b = (RUST, RUST_DARK) if to is None else to
    for f in p.faces[start:]:
        for i, q in enumerate(f.p):
            n = noise3(q * freq + seed) * 0.65 + noise3(q * freq * 2.7 + seed + 9) * 0.5 + k - 0.5
            f.c[i] = mix(f.c[i], mix(a, b, np.clip(n * 1.4, 0, 1)), np.clip(n * 3.2, 0, 0.92))


def weeds(p, spots, h=0.3, cols=("grass", "leaf", "grass_light")):
    """Blades that found a way. spots: (x, z)."""
    for x, z in spots:
        c = p.tone(p.rng.choice(cols), 0.06, 0.01)
        t = h * (0.65 + 0.7 * p.rng.random())
        p.tent((x, 0, z), (x + p.j(0.14), t, z + p.j(0.14)), 0.08, mix(c, "grass_dark", 0.7), lit(c, 0.16))


def orb(p, c, r, col, n=6, sy=0.9, ry=0.0):
    """Round produce. The underside stays at home."""
    col = C(col) if isinstance(col, str) else col
    with p.at(*c, ry=ry):
        p.lathe([(0.72 * r, -0.55 * r * sy), (r, 0.05 * r), (0.66 * r, 0.72 * r * sy), (0, 0.9 * r * sy)], n, [dim(col, 0.35), col, lit(col, 0.16), lit(col, 0.3)], crease=90)


def tyre(p, R, r, w, n, rings=True, lug=0.045):
    """Axle along local +Y, which is also the outside."""
    k = RUBBER
    prof = [(r, -w * 0.38), (R * 0.86, -w / 2), (R, -w * 0.3), (R, w * 0.3), (R * 0.86, w / 2), (r, w * 0.38)]
    p.lathe(prof, n, [dim(k, 0.4), lit(k, 0.06), lit(k, 0.14), lit(k, 0.14), lit(k, 0.1), dim(k, 0.2)], crease=48,
            radial=(lambda j, i: 1 - lug * ((j + i) % 2) if i in (2, 3) else 1.0) if rings else None, seg=lambda j: (lambda c: c if j % 2 else dim(c, 0.4)))


def flatten(p, start, xc, zc, by=0.04):
    """Lets the air out: what would be below ground spreads sideways instead."""
    for f in p.faces[start:]:
        q = f.p
        low = np.clip((0.2 - q[:, 1]) / 0.22, 0, 1)
        q[:, 0] += np.sign(q[:, 0] - xc) * low * by
        q[:, 2] += np.sign(q[:, 2] - zc) * low * by * 0.5
        q[:, 1] = np.maximum(q[:, 1], 0.0)


def thatch(p, n, prof, cols, form, edges, sway=0.07, shade=0.07):
    """Hay in storeys, each with a ragged hem. form(angle) -> radius factor; edges: rings that are hems."""
    tones = [(0.05 if k % 2 else -0.05) + p.j(shade) for k in range(n)]
    drop = [[p.j(sway) + sway * 0.8 * math.sin(3 * TAU * k / n + 2 * i) if i in edges else p.j(0.012) for k in range(n)] for i in range(len(prof))]
    for i in edges:                                        # the shadow line under a hem follows the hem
        if i and i - 1 not in edges and prof[i][0] > prof[i - 1][0]:
            drop[i - 1] = [d * 0.5 for d in drop[i]]
    last = len(prof) - 1
    p.lathe(prof, n, cols, crease=50, facet=0.3, radial=lambda k, i: (form(TAU * k / n) if i < last else 1.0, drop[i][k] if i < last else 0),
            seg=lambda k: (lambda c: lit(c, tones[k]) if tones[k] > 0 else dim(c, -tones[k] * 1.9)))


def boxy(e):
    """Radius of a rounded square over the angle; the higher e, the squarer."""
    return lambda a: 1 / (abs(math.sin(a)) ** e + abs(math.cos(a)) ** e) ** (1 / e)


# ------------------------------------------------------------------ bridge
@piece(101, dust=0.2, dust_h=0.1, reach=0.5, ground=False)
def bridge(p):
    w = mix("wood", OLD, 0.45)
    L = 3.2
    n = 17
    zs = [-L + 2 * L * i / n + (p.j(0.03) if 0 < i < n else 0) for i in range(n + 1)]
    for i, (a, b) in enumerate(zip(zs, zs[1:])):           # one board is new; nobody admits why
        c = lit("wood_light", 0.18) if i == 11 else p.tone(w, 0.1)
        z, d, e, y = (a + b) / 2, b - a - 0.022, 0.016, 0.03 + p.j(0.004)
        x0, x1 = -1.5 + p.j(0.02), 1.5 + p.j(0.02)
        g = p.group()
        p.face([(x0, y, z - d / 2 + e), (x1, y, z - d / 2 + e), (x1, y, z + d / 2 - e), (x0, y, z + d / 2 - e)], [c, lit(c, 0.05), lit(c, 0.05), c], g, out=(0, 1, 0))
        for s in (-1, 1):
            p.face([(x0, y, z + s * (d / 2 - e)), (x1, y, z + s * (d / 2 - e)), (x1, y - 0.1, z + s * d / 2), (x0, y - 0.1, z + s * d / 2)], lit(c, 0.18), g, 0.03, out=(0, 0.4, s))
        for x in (x0, x1):
            p.face([(x, y, z - d / 2 + e), (x, y, z + d / 2 - e), (x, y - 0.1, z + d / 2), (x, y - 0.1, z - d / 2)], lit(c, 0.3), None, out=(x, 0, 0))
    dark = dim(w, 0.5)
    p.face([(-1.5, -0.075, -L), (1.5, -0.075, -L), (1.5, -0.075, L), (-1.5, -0.075, L)], dark, None, out=(0, -1, 0))
    p.face([(-1.5, -0.06, -L), (1.5, -0.06, -L), (1.5, -0.06, L), (-1.5, -0.06, L)], dark, None, out=(0, 1, 0))
    for x in (-1.38, 1.38):                                # stringers, and piles standing in the stream
        bar(p, (x, -0.19, -L), (x, -0.19, L), 0.16, 0.24, dim(w, 0.15), caps=("flat", "flat"))
    for z in (-1.45, 1.45):
        bar(p, (-1.5, -0.36, z), (1.5, -0.36, z), 0.16, 0.14, dim(w, 0.2), caps=("flat", "flat"))
        for x in (-1.1, 1.1):
            p.log((x, -1.0, z), (x, -0.3, z), 0.12, 0.11, dim(w, 0.25), n=6, caps=(None, None))
    for s in (-1, 1):
        ps = [-3.06, -1.55, 0.02, 1.5, 3.06]
        tops = [0.85, 0.77, 0.76, 0.775, 0.85]
        for i, (z, h) in enumerate(zip(ps, tops)):
            c = p.tone(w, 0.06)
            big = i in (0, 4)
            lean = p.j(0.012)
            post(p, (s * 1.55, -0.28, z), (s * (1.55 + lean), h - (0.03 if big else 0), z), 0.17 if big else 0.125, c, cap="bevel" if big else "flat")
        for (y, t, h) in ((0.70, 0.07, 0.13), (0.37, 0.05, 0.11)):
            for k, (a, b) in enumerate(((-3.12, 0.06), (-0.02, 3.12))):
                c = p.tone(lit(w, 0.16), 0.05)
                x = s * (1.46 + 0.006 * k)
                m = (a + b) / 2 + p.j(0.2)
                sag = -0.022 if y > 0.5 else 0.02
                p.sweep([(x, y + p.j(0.008), a), (x, y + sag, m), (x, y + p.j(0.008), b)], [(-t / 2, -h / 2), (t / 2, -h / 2), (t / 2, h / 2 - 0.02), (t / 2 - 0.02, h / 2), (-t / 2 + 0.02, h / 2), (-t / 2, h / 2 - 0.02)],
                        [c, lit(c, 0.07), c], tags=[0, 0, 1, 0, 1, 0], caps=("flat", "flat"), cap_col=lit("wood_light", 0.2))
    # A tin can, for the person who counts the chickens.
    with p.at(1.52, 0.44, -1.38, rz=-0.1):
        p.lathe([(0.062, 0), (0.066, 0.15), (0.05, 0.15), (0, 0.08)], 7, [dim("metal", 0.3), (lit("metal", 0.1), lit("metal", 0.5)), dim("metal", 0.3), dim("metal_dark", 0.5)], crease=40)


# ------------------------------------------------------------------ maize
@piece(103, dust=0.25, reach=0.4, dust_h=0.25, ao=0.6)
def corn(p):
    dark, dry = mix("leaf_dark", "ink", 0.3), mix("leaf_light", "hay", 0.6)
    with p.effects(ghost=True):                            # the dark in the middle is what hides the pig
        for s in (-1, 1):
            p.face([(-1.97, 0, s * 0.05), (1.97, 0, s * 0.05), (1.93, 0.56, s * 0.03), (-1.93, 0.56, s * 0.03)], [dark, dark, lit(dark, 0.06), lit(dark, 0.06)], None, out=(0, 0, s))
    for i in range(8):
        x, z, h = -1.75 + 0.5 * i + p.j(0.05), 0.1 * (1 if i % 2 else -1) + p.j(0.04), 1.9 + 0.2 * ((i * 5) % 3) / 2
        stem = p.tone(mix("leaf_light", "hay", 0.25), 0.05, 0.01)
        p.log((x, 0, z), (x + p.j(0.05), h - 0.2, z), 0.045, 0.022, [dim(stem, 0.25), lit(stem, 0.1)], n=3, caps=(None, None))
        top = v3(x, h - 0.27, z)
        for k in range(2):                                 # tassel
            a = math.pi * k + 0.8 * i
            p.tent(top, top + v3(math.sin(a) * 0.12, 0.27 - 0.05 * k, math.cos(a) * 0.1), 0.075, C("hay_dark"), lit("hay_light", 0.1))
        with p.effects(ghost=True, ao=0.7):
            for k, (dx, lean, t) in enumerate(((-0.17, -0.4, 1.0), (0.0, -0.12, 1.36), (0.08, 0.2, 1.24), (0.19, 0.42, 0.94))):       # a sheaf of blades from the foot
                c = p.tone(mix("leaf_dark", "leaf", 0.25 + 0.6 * p.rng.random()), 0.08, 0.01)
                zz = 0.15 * (1 if (i + k) % 2 else -1)
                p.tent((x + dx, 0, zz), (x + lean + p.j(0.06), t + p.j(0.1), zz * 1.7), 0.34, mix(c, dark, 0.65), lit(mix(c, dry, 0.5), 0.08), side=(1, 0, p.j(0.4)))
        with p.effects(ao=0.5, tint=0.5, ghost=True):
            for k, (y, l, w) in enumerate(((1.5, 0.5, 0.26), (1.2, 0.9, 0.25), (0.86, 1.0, 0.28), (0.5, 0.62, 0.34))):       # and the ones that gave in
                s = 1 if (i + k) % 2 else -1
                a = (0.45, 1.15, 0.8, 1.0)[(i + 2 * k) % 4] * (1 if (i // 2 + k + k // 2) % 2 else -1)
                c = p.tone(mix(mix("leaf", "leaf_light", 0.5), dry, (0.1, 0.25, 0.45, 0.9)[k] * (0.5 + 0.7 * p.rng.random())), 0.09, 0.01)
                if k in (1, 2):
                    arch(p, (x, y, z), v3(s * math.cos(a), 0.95 - 0.14 * k, 1.05 * math.sin(a)), l, w, c)
                else:
                    p.leaf((x, y, z), (s * math.cos(a), 0.55 if k == 0 else 0.1, math.sin(a)), (0, 1, 0), l, w, c, curl=0.3)
        if i not in (2, 6):                                # an ear, where the leaf meets the stalk
            s = 1 if i % 2 == 0 else -1
            y = 0.98 + 0.2 * ((i * 3) % 4) / 3
            cob(p, (x + 0.02, y, z + s * 0.05), (x + 0.1 * (1 if i % 4 < 2 else -1), y + 0.32, z + s * 0.2), 0.082, n=4)
    for f in p.faces:                                      # the next row starts where this one ends
        f.p[:, 0] = np.clip(f.p[:, 0], -2.12, 2.12)
        f.p[:, 2] = np.clip(f.p[:, 2], -0.72, 0.72)


def arch(p, a, d, l, w, col):
    """A maize leaf: up, over and down. Folded along the rib, painted on both sides."""
    a, d = np.array(a, float), unit(np.array(d, float))
    flat = unit(v3(d[0], 0, d[2]))
    s = np.cross(flat, (0, 1, 0))
    m, e = a + d * l * 0.55, a + d * l * 0.55 + flat * l * 0.48 - v3(0, l * 0.24, 0)
    c = [dim(col, 0.3), lit(col, 0.06), lit(col, 0.3)]
    for k, t in ((-1, 0.0), (1, 0.12)):
        q = m + s * k * w / 2 - v3(0, w * 0.16, 0)
        cc = [dim(x, t) for x in c]
        n = unit(v3(0, 1, 0) + s * k * 0.5)
        for o in (1, -1):
            p.face([a, q, m], [cc[0], cc[1], cc[1]], None, out=n * o, shade=unit(n + v3(0, 0.5, 0)) if o > 0 else unit(n * 0.6 + flat * 0.4))
            p.face([m, q, e], [cc[1], cc[1], cc[2]], None, out=n * o, shade=unit(n + v3(0, 0.5, 0)) if o > 0 else unit(n * 0.6 + flat * 0.4))


def cob(p, a, b, r, husk=True, n=5):
    """Ripe ear: gold at the tip, paper at the bottom."""
    a, b = np.array(a, float), np.array(b, float)
    y = C("sunflower")
    p.sweep([a, a + (b - a) * 0.4, b], ngon(r, n), [dim(y, 0.25), y, lit(y, 0.25)], tags=[0] * n, caps=(None, None), scale=[0.8, 1.0, 0.25], up=(0, 0, 1))
    if husk:
        h = mix("leaf_light", "hay_light", 0.5)
        d = unit(b - a)
        s = unit(np.cross(d, v3(0, 0, 1) if abs(d[2]) < 0.9 else v3(1, 0, 0)))
        for k in (-1, 1):
            p.tent(a - d * 0.05, a + (b - a) * 0.62 + s * k * r * 1.5, r * 1.7, dim(h, 0.15), lit(h, 0.2), side=np.cross(d, s))


# ------------------------------------------------------------------ windmill
def mill_r(y):
    return 2.06 - 0.06 * y if y < 0.45 else float(np.interp(y, (0.45, 2.4, 4.4, 6.5), (1.99, 1.74, 1.56, 1.42)))


@piece(107, dust=0.22, reach=1.0, ao=0.5, dust_h=0.7)
def windmill(p):
    n = 16
    st, T, trim = C("stone"), C("turquoise"), C("cream")
    shades = [p.j(0.06) for _ in range(n)]
    sg = lambda k: (lambda c: lit(c, shades[k]) if shades[k] > 0 else dim(c, -shades[k] * 1.8))
    ph = -TAU / (2 * n)
    stain = mix(LIME, "grass", 0.28)
    p.lathe([(2.1, 0), (2.07, 0.4), (1.99, 0.46)], n, [dim(st, 0.25), lit(st, 0.05), lit(st, 0.3)], phase=ph, crease=35, seg=lambda k: (lambda c: lit(c, shades[k] * 2) if shades[k] > 0 else dim(c, -shades[k] * 3)))
    ys = (0.46, 1.1, 2.4, 4.4, 6.35)
    p.lathe([(mill_r(y), y) for y in ys], n, [stain, LIME, LIME, lit(LIME, 0.06), dim(LIME, 0.06)], phase=ph, seg=sg, crease=40)

    def on(k, y, off=0.0):
        """Frame on facet k at height y: x along the wall, y up the slope, z out."""
        slope = math.atan((mill_r(y - 0.3) - mill_r(y + 0.3)) / 0.6)
        a = TAU * k / n
        r = mill_r(y) * math.cos(math.pi / n) + off
        return p.at(math.sin(a) * r, y, math.cos(a) * r, rx=-slope, ry=a)

    # Where the plaster gave up. Grouped, because plaster gives up in company.
    for k, y0, rows in ((2, 0.62, 5), (3, 0.62, 3), (1, 0.62, 2), (5, 3.9, 4), (6, 4.25, 3), (9, 0.62, 3), (10, 0.62, 4), (13, 2.3, 4), (14, 2.65, 2), (12, 2.65, 2), (15, 5.0, 3), (7, 1.7, 3), (11, 5.2, 2)):
        for r in range(rows):
            y = y0 + r * 0.24
            wide = 2 * mill_r(y) * math.sin(math.pi / n) * 0.9
            with on(k, y):
                cut = p.j(0.2) * wide
                for a, b in ((-wide / 2, cut), (cut, wide / 2)):
                    if b - a < 0.16 or p.rng.random() < 0.16 * (r in (0, rows - 1)) + 0.1:
                        continue
                    strip(p, (a + 0.014, 0, 0), (b - 0.014, 0, 0), (0, 0, 1), 0.205, 0.03 + p.j(0.008), p.tone(mix(st, LIME, 0.12), 0.12), bevel=0.03)

    # Door: stone arch, red boards
    W, H = 0.5, 1.45
    arc = lambda r, k0, k1, m: [(r * math.cos(math.pi * i / m), H + r * math.sin(math.pi * i / m)) for i in range(k0, k1)]
    outer = [(W + 0.22, 0)] + arc(W + 0.22, 0, 7, 6) + [(-W - 0.22, 0)]
    inner = [(-W, 0)] + arc(W, 0, 7, 6)[::-1] + [(W, 0)]
    p.slab(outer + inner, 0.5, lit(st, 0.12), z=1.86, side=dim(st, 0.1))
    dz = 1.97
    for i in range(4):
        x0, x1 = -W + 2 * W * i / 4, -W + 2 * W * (i + 1) / 4
        top = lambda x: H + math.sqrt(max(0, W * W - x * x))
        c = p.tone("barn_red", 0.1)
        p.face([(x0 + 0.012, 0, dz), (x1 - 0.012, 0, dz), (x1 - 0.012, top(x1), dz), (x0 + 0.012, top(x0), dz)], [dim(c, 0.1)] * 2 + [lit(c, 0.08)] * 2, None, out=(0, 0, 1))
    p.face([(-W, 0, dz - 0.015), (W, 0, dz - 0.015), (W, H + W, dz - 0.015), (-W, H + W, dz - 0.015)], dim("barn_dark", 0.6), None, out=(0, 0, 1))
    for y in (0.42, 1.36):
        strip(p, (-W + 0.02, y, dz), (W * 0.5, y, dz), (0, 0, 1), 0.09, 0.025, C("metal_dark"))
    strip(p, (W * 0.66, 0.8, dz), (W * 0.66, 0.98, dz), (0, 0, 1), 0.06, 0.05, C("metal_dark"))

    for k, y in ((0, 3.55), (4, 2.5), (12, 4.6), (8, 3.3), (4, 5.0)):     # small windows, well shuttered
        with on(k, y, 0.0):
            window(p, (0, 0, 0), (1, 0, 0), (0, 0, 1), 0.36, 0.56, frame="trim", cross=False, t=0.08)
            for s in (-1, 1):
                strip(p, (s * 0.37, -0.34, -0.05), (s * 0.37, 0.34, -0.05), (0, 0, 1), 0.24, 0.12, p.tone("turquoise_dark", 0.08), bevel=0.02)

    # Curb ring, then a cap like a boat that has seen the sky and turned over
    w = C("wood_dark")
    p.lathe([(1.40, 6.25), (1.56, 6.33), (1.56, 6.48)], n, [dim(w, 0.45), w, lit(w, 0.2)], phase=ph, crease=30)
    Y0 = 6.44
    prof = [(1.0, 0.0), (1.02, 0.27), (0.89, 0.55), (0.58, 0.82), (0.0, 1.0)]
    hull = [(1.6, 1.36, 1.93), (0.95, 1.6, 2.02), (0.0, 1.68, 2.03), (-0.9, 1.48, 1.86), (-1.55, 1.02, 1.5), (-1.95, 0.5, 1.02)]
    P = lambda i, j, s: v3(s * hull[i][1] * prof[j][0], Y0 + hull[i][2] * prof[j][1], hull[i][0])
    for s in (-1, 1):
        for j in range(4):
            g = p.group(crease=55)
            c = p.tone(T, 0.1, 0.02) if j else p.tone("turquoise_dark", 0.06)
            o = lambda i: unit(v3(s * prof[j][0], 0.25 + 0.4 * j, hull[i][0] * 0.12)) * 0.055      # every strake laps the one below
            for i in range(len(hull) - 1):
                a, b, e, d = P(i, j, s) + o(i), P(i + 1, j, s) + o(i + 1), P(i + 1, j + 1, s), P(i, j + 1, s)
                m = (a + b) / 2 - v3(0, Y0 + 0.5, 0)
                k = 0.05 if i % 2 else -0.04
                cc = lit(c, k) if k > 0 else dim(c, -k * 2)
                p.face([a, b, e, d], [dim(cc, 0.06), dim(cc, 0.06), lit(cc, 0.08), lit(cc, 0.08)], g, out=m)
                p.face([a, b, P(i + 1, j, s), P(i, j, s)], [lit(cc, 0.3)] * 2 + [dim(cc, 0.35)] * 2, None, out=(0, -1, 0))
            a, d, k = P(-1, j, s), P(-1, j + 1, s), len(hull) - 1
            p.face([a + o(k), d + o(k) * (1, 0.3, 1), d, a], lit(c, 0.2), None, out=(0, 0, -1))
            a, d = P(0, j, s), P(0, j + 1, s)                # front edge of the strakes
            b, e = a * (1, 1, 0) + v3(0, 0, 1.44), d * (1, 1, 0) + v3(0, 0, 1.44)
            p.face([a + o(0), d + o(0) * (1, 0.3, 1), d, a], lit(c, 0.35), None, out=(0, 0, 1))
            p.face([a, d, e, b], dim(c, 0.4), None, out=(-s * prof[j][0], -0.5 * j, 0))
    ridge = [P(i, 4, 1) + v3(0, 0.0, 0) for i in range(len(hull))]
    p.sweep(ridge, [(-0.09, -0.04), (0.09, -0.04), (0.05, 0.05), (-0.05, 0.05)], lit("turquoise_light", 0.1), tags=[0] * 4, caps=("flat", "flat"), crease=50)
    for a, b in zip(range(len(hull)), range(1, len(hull))):  # underside
        p.face([P(a, 0, -1), P(a, 0, 1), P(b, 0, 1), P(b, 0, -1)], dim(w, 0.45), None, out=(0, -1, 0))
    i = len(hull) - 1
    p.face([P(i, j, 1) for j in range(5)] + [P(i, j, -1) for j in (3, 2, 1, 0)], C("turquoise_dark"), None, out=(0, 0, -1))
    fw = hull[0][1]
    line = lambda s: float(np.interp(abs(s - fw) / fw, [q[0] for q in prof[::-1]][:-2] + [1.0], [q[1] for q in prof[::-1]][:-2] + [0.1])) * hull[0][2] - 0.02
    wall(p, (-fw, Y0, 1.46), (1, 0, 0), (0, 0, 1), 2 * fw, line, trim, w=0.45, splits=(), bevel=0.018, ecol=dim(trim, 0.25), breaks=(fw * 0.11, fw, fw * 1.89), groove=0.02)
    p.face([P(0, j, 1) * (1, 1, 0) + v3(0, 0, 1.435) for j in range(5)] + [P(0, j, -1) * (1, 1, 0) + v3(0, 0, 1.435) for j in (3, 2, 1, 0)], dim(trim, 0.3), None, out=(0, 0, 1))
    # Windshaft, tail beam with its rope
    p.log((0, 7.21, 1.2), (0, 7.29, 1.98), 0.2, 0.17, C("wood_dark"), n=8, caps=(None, "flat"))
    p.log((0, 7.255, 1.47), (0, 7.262, 1.56), 0.3, 0.29, C("metal_dark"), n=8, caps=(None, "flat"))
    bar(p, (0, 6.95, -1.6), (0, 6.7, -2.75), 0.15, 0.16, C("wood"), caps=(None, "flat"))
    p.log((0, 6.72, -2.62), (0.05, 5.3, -2.58), 0.022, 0.022, ROPE, n=3, caps=(None, None))
    p.log((0.05, 5.34, -2.58), (0.05, 5.1, -2.58), 0.05, 0.03, ROPE, n=5, caps=("flat", "flat"))
    # Ivy, on the shady side where nobody prunes
    with p.effects(ao=0.5, ghost=True):
        for q in range(30):
            t = (q + 0.5) / 30
            a = TAU * (13.9 + 1.5 * math.sin(q * 2.4) * (1 - t * 0.75) + t * 0.9) / n
            y = 0.42 + 1.75 * t ** 1.4 + 0.12 * math.sin(q * 5.1)
            r = mill_r(y) + 0.055
            o = v3(math.sin(a), 0.1, math.cos(a))
            c = p.tone(mix("leaf_dark", "leaf", 0.3 + 0.6 * t), 0.08, 0.01)
            p.leaf((math.sin(a) * r, y, math.cos(a) * r), v3(math.cos(a) * p.j(0.9), -0.8 + p.j(0.5), -math.sin(a) * p.j(0.9)) + o * 0.16, o, 0.42, 0.42, c, curl=0.0)


@piece(109, dust=0, ground=False, reach=0.5, ao=0.35)
def windmillSails(p):
    wd, lt = mix("wood", "wood_dark", 0.55), mix("wood", "wood_dark", 0.2)
    tw = lambda y: 0.36 - 0.075 * y                        # weather: steep at the hub, lazy at the tip
    for i in range(4):
        with p.at(rz=i * TAU / 4):
            c = p.tone(wd, 0.05)
            p.sweep([(0, 0.05, 0.02), (0, 4.1, 0.02)], rect(0.2, 0.18, 0.035), [dim(c, 0.1), lit(c, 0.06)], up=(0, 0, 1), caps=(None, "flat"), scale=[1, 0.66], cap_col=lit("wood_light", 0.2))
            P = lambda s, y, z=0.0: v3(s * math.cos(tw(y)), y, -s * math.sin(tw(y)) + z)
            N = lambda y: v3(math.sin(tw(y)), 0, math.cos(tw(y)))
            ys = [0.86 + 3.16 * k / 7 for k in range(8)]
            for k, y in enumerate(ys):
                e = p.j(0.02)
                bar(p, P(-0.24, y + e), P(0.9, y - e), 0.085, 0.075, p.tone(lt, 0.08), up=N(y), caps=("flat", "flat"))
            for s, a, b in ((0.47, 0, 7), (0.86, 0, 7), (-0.2, 0, 7)):
                m = (ys[a] + ys[b]) / 2
                q = p.tone(lt, 0.06)
                p.sweep([P(s, ys[a] - 0.06), P(s, m), P(s, ys[b] + 0.05)], [(-0.04, -0.035), (0.04, -0.035), (0.04, 0.035), (-0.04, 0.035)], q, up=N(m), caps=("flat", "flat"), crease=50)
            # Canvas lies between the laths, so the lattice shows on both sides.
            reef = ((0, 0, 7), (0.45, 3, 7), (0, 0, 7), (0.3, 1, 7))[i]
            cl = p.tone(lit("cream", 0.15), 0.04, 0.01)
            for k in range(reef[1], reef[2]):
                y0, y1 = ys[k], ys[k + 1]
                s0 = 0.84 - reef[0] * (1 if k == reef[1] else 0)
                col = C("barn_red") if (i, k) in ((2, 4), (0, 1)) else p.tone(cl, 0.035, 0.01)
                q = [P(0.06, y0), P(s0, y0), P(0.86, y1), P(0.06, y1)]
                mid = np.mean(q, 0) - N((y0 + y1) / 2) * 0.05
                for o in (1, -1):
                    for a in range(4):
                        p.face([q[a], q[(a + 1) % 4], mid], [col, col, dim(col, 0.07)], None, out=N(y0) * o)
    k = C("barn_red")
    R = lambda a, r, z: v3(r * math.cos(a), r * math.sin(a), z)
    rings = [(0.25, -0.12, dim("metal_dark", 0.2)), (0.31, -0.05, C("metal_dark")), (0.31, 0.15, lit("metal_dark", 0.15)), (0.24, 0.21, C("cart_yellow")), (0.0, 0.33, lit("cart_yellow", 0.25))]
    g = p.group(crease=45)
    for (r0, z0, c0), (r1, z1, c1) in zip(rings, rings[1:]):
        for j in range(8):
            a0, a1 = TAU * (j + 0.5) / 8, TAU * (j + 1.5) / 8
            p.face([R(a0, r0, z0), R(a1, r0, z0), R(a1, r1, z1), R(a0, r1, z1)], [c0, c0, c1, c1], g, out=R((a0 + a1) / 2, 1, (r0 - r1) * 3))
    p.face([R(TAU * (j + 0.5) / 8, 0.25, -0.12) for j in range(8)], dim("metal_dark", 0.3), None, out=(0, 0, -1))


# ------------------------------------------------------------------ market
def stall(p, cloth, second):
    wd = C("wood")
    X, Z = 1.48, 0.53
    kw = dict(w=0.5, splits=(), groove=0.025, foot=0.0)
    wall(p, (-X, 0, Z), (1, 0, 0), (0, 0, 1), 2 * X, 0.95, wd, **kw)
    wall(p, (X, 0, -Z), (-1, 0, 0), (0, 0, -1), 2 * X, 0.95, wd, **{**kw, "w": 0.75})
    wall(p, (X, 0, Z), (0, 0, -1), (1, 0, 0), 2 * Z, 0.95, wd, **kw)
    wall(p, (-X, 0, -Z), (0, 0, 1), (-1, 0, 0), 2 * Z, 0.95, wd, **kw)
    p.box((0, 0.962, 0), (3.08, 0.076, 1.17), 0.02, lit(mix("wood", "wood_light", 0.5), 0.05))
    for s in (1, -1):                                      # painted board, so the lane knows which stall this is
        strip(p, (-X + 0.05, 0.5, s * Z), (X - 0.05, 0.5, s * Z), (0, 0, s), 0.3, 0.03, p.tone(cloth, 0.04), bevel=0.02)
        strip(p, (s * X, 0.5, -Z + 0.05), (s * X, 0.5, Z - 0.05), (s, 0, 0), 0.3, 0.03, p.tone(cloth, 0.04), bevel=0.02)
    prof = [(0.84, 2.37), (0.42, 2.535), (-0.08, 2.735), (-0.42, 2.57), (-0.74, 2.42)]
    roof = lambda z: float(np.interp(z, [q[0] for q in prof[::-1]], [q[1] for q in prof[::-1]]))
    for x in (-1.45, 1.45):
        for z in (-0.5, 0.5):
            c = p.tone("cream", 0.04)
            p.sweep([(x, 0, z), (x + p.j(0.01), roof(z) - 0.04, z)], rect(0.115, 0.115, 0.025), [dim(c, 0.16), c], up=(0, 0, 1), caps=(None, None))
    for z in (0.8, -0.08, -0.7):
        bar(p, (-1.6, roof(z) - 0.055, z), (1.6, roof(z) - 0.055, z), 0.06, 0.06, OLD, caps=("flat", "flat"))

    # Awning: nine stripes, each with its own opinion about the wind
    n, A = 9, 1.64
    xs = [-A + 2 * A * i / n for i in range(n + 1)]
    dip = [[p.j(0.018) for _ in prof] for _ in xs]
    cream = lit("cream", 0.12)
    for i in range(n):
        c = p.tone(cloth if i % 2 == 0 else cream, 0.03, 0.008)
        g, gu = p.group(crease=60), p.group(crease=60)
        V = lambda k, e, o=0.0: v3(xs[i + e], prof[k][1] + dip[i + e][k] - o, prof[k][0])
        for k in range(len(prof) - 1):
            q = [V(k, 0), V(k, 1), V(k + 1, 1), V(k + 1, 0)]
            p.face(q, [c, c, lit(c, 0.06), lit(c, 0.06)], g, out=(0, 1, 0))
            p.face([v - v3(0, 0.014, 0) for v in q], dim(c, 0.25), gu, out=(0, -1, 0))
        for k, s in ((0, 1), (len(prof) - 1, -1)):         # scalloped valance
            a, b = V(k, 0), V(k, 1)
            z = prof[k][0] + s * 0.03
            lo = 2.2 if s > 0 else 2.27
            f = [a, b, v3(b[0], lo + 0.06, z), v3(xs[i] * 0.3 + xs[i + 1] * 0.7, lo, z), v3(xs[i] * 0.7 + xs[i + 1] * 0.3, lo, z), v3(a[0], lo + 0.06, z)]
            p.face(f, [lit(c, 0.05)] * 2 + [c] * 4, g, out=(0, 0.2, s))
            p.face([v - v3(0, 0, s * 0.012) for v in f], dim(c, 0.22), gu, out=(0, 0, -s))
    c = p.tone(second, 0.03)
    for s in (-1, 1):                                      # gable cloth
        e = 0 if s < 0 else n
        q = [v3(s * A, prof[k][1] + dip[e][k] - 0.01, prof[k][0]) for k in range(len(prof))]
        q = [v3(s * (A - 0.02), 2.3, 0.84), *q, v3(s * (A - 0.02), 2.34, -0.74)]
        for o in (1, -1):
            for a, b in zip(q, q[1:]):
                p.face([a - v3(o * s * 0.006 * (o < 0), 0, 0), b, (s * (A - 0.02), 2.36, 0)], c if o > 0 else dim(c, 0.2), None, out=(s * o, 0, 0))
    return roof


def crate_of(p, x0, x1, z0, z1, h, col, tilt=0.09):
    """Display box on the counter: four rims and a dark inside. Returns the height of its floor."""
    y = 1.0
    c = C(col)
    for z, hh in ((z0, h + tilt), (z1, h)):
        board(p, (x0, y + hh / 2, z), (x1, y + hh / 2, z), 0.035, hh, p.tone(c, 0.07), bevel=0.01)
    for x in (x0 + 0.018, x1 - 0.018):
        q = [(x - 0.018, y, z0), (x - 0.018, y, z1), (x - 0.018, y + h, z1), (x - 0.018, y + h + tilt, z0)]
        k = p.tone(c, 0.07)
        for s in (-1, 1):
            p.face([v3(*a) + v3(0.036 * (s > 0), 0, 0) for a in q], k, None, out=(s, 0, 0))
        p.face([q[2], q[3], v3(*q[3]) + v3(0.036, 0, 0), v3(*q[2]) + v3(0.036, 0, 0)], lit(k, 0.3), None, out=(0, 1, 0))
    p.face([(x0, y + h * 0.45, z1), (x1, y + h * 0.45, z1), (x1, y + h * 0.45 + tilt, z0), (x0, y + h * 0.45 + tilt, z0)], dim(c, 0.6), None, out=(0, 1, 0))
    return lambda z: y + h * 0.45 + tilt * (z1 - z) / (z1 - z0)


@piece(113, dust=0.28, reach=0.7, dust_h=0.35)
def stallRed(p):
    roof = stall(p, C("barn_red"), C("barn_red"))
    f = crate_of(p, -1.36, -0.72, -0.28, 0.44, 0.14, "wood_light")
    for x, z, r in ((-1.2, 0.27, 0.125), (-0.91, 0.28, 0.13), (-1.18, 0.0, 0.12), (-0.88, 0.0, 0.125), (-1.02, 0.17, 0.125), (-1.03, -0.16, 0.115)):   # tomatoes, all of them blushing
        orb(p, (x, f(z) + 0.09 + (0.1 if (x, z) == (-1.02, 0.17) else 0), z), r, p.tone(mix("comb", "orange", p.rng.random() * 0.35), 0.06), n=5, sy=0.85, ry=p.j(1))
    f = crate_of(p, -0.68, 0.02, -0.28, 0.44, 0.14, "wood")
    for x, z, r in ((-0.51, 0.24, 0.155), (-0.17, 0.25, 0.165), (-0.35, -0.06, 0.17)):           # cabbages
        cc = p.tone("leaf_light", 0.06, 0.01)
        orb(p, (x, f(z) + 0.11, z), r, lit(cc, 0.15), n=6, sy=0.95, ry=p.j(1))
        for k in range(4):
            a = TAU * k / 4 + p.j(0.4)
            p.leaf((x + math.sin(a) * r * 0.75, f(z) + 0.02, z + math.cos(a) * r * 0.75), (math.sin(a) * 0.3, 1, math.cos(a) * 0.3), (math.sin(a), 0, math.cos(a)), r * 1.55, r * 1.5, p.tone("leaf", 0.08), curl=-0.25)
    f = crate_of(p, 0.06, 0.66, -0.28, 0.44, 0.13, "wood_light")
    for i in range(6):                                     # carrots at attention
        x, y = 0.145 + 0.086 * i, f(0.1) + 0.07 + 0.035 * (i % 2)
        c = p.tone("orange", 0.07)
        p.log((x, y + 0.03, -0.1), (x + p.j(0.02), y - 0.01, 0.43 + p.j(0.02)), 0.055, 0.012, c, n=5, caps=("flat", None))
        for k in (-1, 1):
            p.tent((x, y + 0.03, -0.08), (x + k * 0.04, y + 0.13 + 0.03 * (i % 3), -0.3 + p.j(0.03)), 0.06, C("leaf"), C("leaf_light"))
    for x, z, r, s in ((0.95, 0.22, 0.25, 1), (1.27, -0.14, 0.17, 1)):
        pumpkin(p, (x, 1.0, z), r)
    cob(p, (1.18, 1.05, 0.2), (1.35, 1.06, 0.46), 0.06)
    cob(p, (1.3, 1.05, 0.14), (1.45, 1.05, 0.4), 0.06)
    # Onions on a string and a bunch of corn from the front beam
    for x, l in ((-1.02, 4), (-0.82, 3)):
        for k in range(l):
            c = p.tone(mix("pink_dark", "hay", 0.35), 0.08)
            with p.at(x + (0.035 if k % 2 else -0.035), 2.04 - 0.125 * k, 0.66, ry=p.j(1)):
                p.lathe([(0, -0.065), (0.078, 0.0), (0, 0.1)], 6, [dim(c, 0.3), c, lit(c, 0.3)], crease=140)
        p.log((x, 2.05, 0.66), (x, roof(0.66) - 0.03, 0.66), 0.012, 0.012, ROPE, n=3, caps=(None, None))
    for k in (-1, 0, 1):
        cob(p, (0.02 + k * 0.05, 2.17, 0.66), (0.02 + k * 0.15, 1.9 + 0.03 * abs(k), 0.68), 0.055)
    p.log((0.02, 2.13, 0.66), (0.02, roof(0.66) - 0.03, 0.66), 0.014, 0.014, ROPE, n=3, caps=(None, None))
    # Scales. They have heard every excuse.
    x, m = 0.98, C("metal")
    p.log((x, 2.02, 0.6), (x, roof(0.6) - 0.03, 0.6), 0.014, 0.014, C("metal_dark"), n=3, caps=(None, None))
    with p.at(x, 1.94, 0.6, rx=TAU / 4):
        p.lathe([(0.12, -0.04), (0.12, 0.04), (0.095, 0.045), (0, 0.045)], 9, [dim("turquoise", 0.3), (C("turquoise"), lit("turquoise", 0.3)), (lit("turquoise", 0.3), lit("white", 0.3)), lit("white", 0.3)], crease=40)
        p.face([(0.0, 0.05, 0.02), (0.014, 0.05, 0.0), (0.0, 0.05, -0.08), (-0.014, 0.05, 0.0)], C("barn_red"), None, out=(0, 1, 0))
    with p.at(x, 1.94, 0.6):
        p.face([(-0.1, -0.06, -0.045), (0.1, -0.06, -0.045), (0.07, 0.09, -0.045), (-0.07, 0.09, -0.045)], dim("turquoise", 0.2), None, out=(0, 0, -1))
    for a in range(3):
        d = v3(math.sin(TAU * a / 3), 0, math.cos(TAU * a / 3)) * 0.15
        p.log((x, 1.84, 0.6), v3(x, 1.62, 0.6) + d, 0.008, 0.008, C("metal_dark"), n=3, caps=(None, None))
    with p.at(x, 1.56, 0.6):
        p.lathe([(0, 0), (0.1, 0.01), (0.17, 0.065), (0.155, 0.065), (0, 0.025)], 9, [dim(m, 0.4), dim(m, 0.2), lit(m, 0.45), lit(m, 0.1), dim(m, 0.1)], crease=45)
    crateside(p)


def crateside(p):
    """Something for the seller's side: two sacks' worth of nothing in particular."""
    for x, z, h in ((-0.62, -0.38, 0.3), (-0.3, -0.42, 0.24)):
        c = p.tone(mix("trim", "wood_light", 0.35), 0.05)
        with p.at(x, 1.0, z, ry=p.j(0.5)):
            p.lathe([(0.115, 0), (0.14, h * 0.35), (0.1, h * 0.78), (0.05, h * 0.84), (0.09, h)], 6, [dim(c, 0.3), c, c, dim(c, 0.25), lit(c, 0.2)], crease=70)


def pumpkin(p, at, r):
    c = C("pumpkin")
    n = 9
    with p.at(*at, ry=0.4, s=r / 0.3):
        p.lathe([(0.2, 0.0), (0.3, 0.13), (0.27, 0.25), (0.07, 0.3), (0, 0.27)], n, [dim(c, 0.45), c, lit(c, 0.14), lit(c, 0.05), dim(c, 0.3)], crease=75,
                radial=lambda k, i: 1.0 if k % 3 else 0.86, seg=lambda k: (lambda q: q if k % 3 == 1 else dim(q, 0.1)))
        p.log((0, 0.26, 0), (0.05, 0.4, 0.02), 0.04, 0.028, C("leaf_dark"), n=4, caps=(None, "flat"), ends=lit("wood_light", 0.2))


def fish(p, L, col, belly="white", sides=(1, -1)):
    """Lies along local +X. Took the matter seriously to the end."""
    c, b = col, C(belly)
    path = [(-0.3 * L, 0, 0), (-0.03 * L, 0.01 * L, 0), (0.26 * L, 0.012 * L, 0), (0.5 * L, -0.012 * L, 0)]
    sc = [(0.25, 0.3), (0.95, 1.02), (0.95, 0.9), (0.14, 0.16)]
    i0 = len(p.faces)
    p.sweep(path, ngon(1, 6), c, tags=[0] * 6, caps=(None, "flat"), scale=[(a * L * 0.085, h * L * 0.16) for a, h in sc], crease=75)
    inv = np.linalg.inv(p._m)
    for f in p.faces[i0:]:                                 # dark back, pale belly
        for i, q in enumerate(f.p):
            y = (inv[:3, :3] @ q + inv[:3, 3])[1] / L
            f.c[i] = mix(f.c[i], b, np.clip(0.45 - y * 5.5, 0, 0.9))
    for o in sides:
        z = o * 0.004
        p.face([(-0.27 * L, 0, z), (-0.5 * L, 0.16 * L, z), (-0.44 * L, 0, z)], [c, lit(c, 0.2), c], None, out=(0, 0, o))
        p.face([(-0.27 * L, 0, z), (-0.44 * L, 0, z), (-0.5 * L, -0.15 * L, z)], [c, c, lit(c, 0.2)], None, out=(0, 0, o))
        p.face([(0.16 * L, 0.15 * L, z), (-0.14 * L, 0.235 * L, z), (-0.12 * L, 0.12 * L, z)], [c, dim(c, 0.2), c], None, out=(0, 0, o))
        e = v3(0.355 * L, 0.035 * L, o * 0.068 * L)
        n = v3(0.35, 0.2, o)
        for r, k, d in ((0.034 * L, C("white"), 0), (0.019 * L, C("ink"), 0.004)):
            p.face([e + n * (d + 0.004) + v3(r * math.cos(t) * 1.0, r * math.sin(t), -o * r * math.cos(t) * 0.45) for t in (0.4, 1.97, 3.54, 5.11)], k, None, out=n)


@piece(127, dust=0.28, reach=0.7, dust_h=0.35)
def stallBlue(p):
    blue = mix("denim", "denim_dark", 0.25)
    roof = stall(p, blue, blue)
    # Pots, in order of importance
    terra, glaze, tq = mix("orange_dark", "barn_red", 0.3), mix("wood_dark", "barn_dark", 0.4), C("turquoise")
    with p.at(-1.15, 1.0, 0.08):
        p.lathe([(0.13, 0), (0.25, 0.2), (0.24, 0.36), (0.13, 0.5), (0.16, 0.56), (0.12, 0.56), (0.1, 0.4)], 10, [dim(terra, 0.35), terra, (terra, glaze), (lit(glaze, 0.1), lit(terra, 0.1)), lit(terra, 0.35), dim(terra, 0.3), dim(terra, 0.75)], crease=50)
    with p.at(-0.72, 1.0, 0.26):
        p.lathe([(0.09, 0), (0.17, 0.12), (0.15, 0.24), (0.1, 0.3), (0.125, 0.34), (0.09, 0.34), (0.07, 0.2)], 8, [dim(tq, 0.3), tq, lit(tq, 0.1), dim(tq, 0.1), lit(tq, 0.4), dim(tq, 0.3), dim(tq, 0.75)], crease=50)
    with p.at(-0.72, 1.0, -0.2):
        p.lathe([(0.11, 0), (0.2, 0.18), (0.13, 0.36), (0.07, 0.42), (0.1, 0.5), (0, 0.47)], 8, [dim(glaze, 0.3), glaze, (lit(glaze, 0.1), lit(terra, 0.1)), terra, lit(terra, 0.3), dim(terra, 0.7)], crease=55)
    for k in range(3):                                     # bowls nobody has dropped yet
        c = (C("white"), C("turquoise_light"), C("white"))[k]
        with p.at(-1.02 + 0.01 * k, 1.0 + 0.075 * k, 0.4, rz=p.j(0.05)):
            p.lathe([(0.06, 0), (0.13, 0.1), (0.115, 0.1), (0, 0.06)] if k == 2 else [(0.06, 0), (0.13, 0.1), (0.07, 0.085)], 8, [dim(c, 0.3), (c, lit(c, 0.3)), dim(c, 0.2), dim(c, 0.3)][:4 if k == 2 else 3], crease=45)
    # Fish on banana leaves
    f = crate_of(p, -0.34, 1.36, -0.24, 0.45, 0.1, "wood_light", tilt=0.1)
    ice = lit(mix("turquoise_light", "white", 0.75), 0.1)
    p.face([(-0.31, f(0.43) + 0.03, 0.43), (1.33, f(0.43) + 0.03, 0.43), (1.33, f(-0.22) + 0.03, -0.22), (-0.31, f(-0.22) + 0.03, -0.22)], ice, None, out=(0, 1, 0))
    for x in (-0.1, 0.35, 0.8, 1.2):
        p.leaf((x, f(-0.2) + 0.05, -0.22), (0.15, -0.12, 1), (0, 1, 0), 0.62, 0.36, p.tone("leaf", 0.1), curl=0.0)
    silver, slate, gold = mix("metal", "denim", 0.4), mix("denim_dark", "turquoise_dark", 0.3), mix("orange", "pink_dark", 0.4)
    for i, (x, L, c) in enumerate(((-0.08, 0.5, silver), (0.24, 0.56, slate), (0.56, 0.5, gold), (0.86, 0.58, silver), (1.16, 0.5, slate))):
        with p.at(x, f(0.1) + 0.085, 0.12 + p.j(0.02), ry=-TAU / 4 + p.j(0.14), rx=0.0):
            with p.at(rx=TAU / 4 * (0.92 if i % 2 else 1.06)):
                fish(p, L, c, sides=(-1,))
    # And three that hang by the tail, facing the customer
    for x, L, c in ((-0.62, 0.52, slate), (0.06, 0.62, silver), (0.66, 0.54, gold)):
        y = 2.16 - L * 0.44
        with p.at(x, y, 0.68, ry=p.j(0.5) + 0.25, rz=-TAU / 4):
            fish(p, L, c)
        p.log((x, 2.16, 0.68), (x, roof(0.68) - 0.03, 0.68), 0.014, 0.014, ROPE, n=3, caps=(None, None))
    for x, r, c in ((1.17, 0.13, terra), (-1.1, 0.12, tq)):   # jugs on hooks
        with p.at(x, 1.8, 0.66, rz=0.1):
            p.lathe([(0.0, 0), (r * 0.8, 0.0), (r, 0.1), (r * 0.5, 0.2), (r * 0.62, 0.26), (0, 0.2)], 7, [dim(c, 0.5), dim(c, 0.35), c, lit(c, 0.05), lit(c, 0.35), dim(c, 0.7)], crease=55)
        p.log((x - 0.02, 2.0, 0.66), (x, roof(0.66) - 0.03, 0.66), 0.014, 0.014, ROPE, n=3, caps=(None, None))


# ------------------------------------------------------------------ machinery that has retired
@piece(131, dust=0.3, reach=0.6, dust_h=0.35, ao=0.6)
def tractor(p):
    yel, red, iron = C("cart_yellow"), C("barn_red"), C("metal_dark")
    # Bonnet: flat on top, because somebody will want to stand there
    i0 = len(p.faces)
    prof = [(-0.33, -0.17), (0.33, -0.17), (0.35, 0.0), (0.35, 0.1), (0.29, 0.17), (0.02, 0.17), (-0.29, 0.17), (-0.35, 0.1), (-0.35, 0.0)]
    zs = [-0.02, 0.22, 0.44, 0.7, 0.96, 1.24]
    p.sweep([(0, 0.88, z) for z in zs], prof, [p.tone(yel, 0.05) for _ in zs], tags=[0] * 9, caps=(None, None), crease=35)
    for s in (-1, 1):
        strip(p, (s * 0.35, 0.855, 0.02), (s * 0.35, 0.855, 1.2), (s, 0, 0), 0.1, 0.012, red, bevel=0.01)
    rusting(p, i0, 0.52, freq=3.4, seed=4)
    for s in (-1, 1):                                      # louvres
        for k in range(4):
            z = 0.28 + 0.1 * k
            with p.effects(ghost=True):
                p.face([(s * 0.366, 0.77, z), (s * 0.366, 0.77, z + 0.05), (s * 0.366, 0.945, z + 0.05), (s * 0.366, 0.945, z)], dim(iron, 0.6), None, out=(s, 0, 0))
    i0 = len(p.faces)
    board(p, (-0.36, 0.875, 1.275), (0.36, 0.875, 1.275), 0.09, 0.37, red, bevel=0.035)         # radiator shell
    rusting(p, i0, 0.25, seed=1)
    with p.effects(ghost=True, ao=0.4):
        p.face([(-0.25, 0.74, 1.324), (0.25, 0.74, 1.324), (0.25, 1.01, 1.324), (-0.25, 1.01, 1.324)], dim(iron, 0.7), None, out=(0, 0, 1))
    for k in range(5):
        x = -0.2 + 0.1 * k
        p.face([(x - 0.02, 0.74, 1.332), (x + 0.02, 0.74, 1.332), (x + 0.02, 1.01, 1.332), (x - 0.02, 1.01, 1.332)], p.tone(lit(yel, 0.05), 0.08), None, out=(0, 0, 1))
    for s in (-1, 1):                                      # lamps: one dead, one pretending
        with p.at(s * 0.47, 0.86 + (0.02 if s > 0 else -0.03), 1.16, rz=-0.1 * s, rx=0.28 if s < 0 else 0.02, ry=-0.22 if s < 0 else 0):
            with p.at(rx=TAU / 4):
                lens = lit("trim", 0.3) if s > 0 else dim(iron, 0.7)
                p.lathe([(0.04, -0.13), (0.105, -0.02), (0.115, 0.06), (0.088, 0.065), (0, 0.075 if s > 0 else 0.0)], 8, [dim(red, 0.3), red, (lit(red, 0.1), lit("metal", 0.4)), (lit("metal", 0.4), lens), lit(lens, 0.3) if s > 0 else lens], crease=45)
        bar(p, (s * 0.34, 0.8, 1.15), (s * 0.45, 0.82, 1.13), 0.04, 0.04, iron)
    # Engine, belly, axles
    i0 = len(p.faces)
    board(p, (0, 0.57, -0.05), (0, 0.57, 1.14), 0.4, 0.34, iron, bevel=0.05)
    for s in (-1, 1):
        for k in range(2):
            p.log((s * 0.18, 0.63, 0.4 + 0.3 * k), (s * 0.31, 0.66, 0.4 + 0.3 * k), 0.06, 0.055, lit(iron, 0.1), n=4, caps=(None, "flat"))
    board(p, (0, 0.6, -1.12), (0, 0.6, 0.0), 0.46, 0.4, dim(red, 0.15), bevel=0.06)
    bar(p, (-0.5, 0.36, 0.86), (0.5, 0.36, 0.86), 0.1, 0.1, iron)
    bar(p, (0, 0.42, 0.86), (0, 0.3, 0.86), 0.16, 0.2, iron, up=(0, 0, 1))
    p.log((-0.5, 0.52, -0.72), (0.5, 0.52, -0.72), 0.11, 0.11, dim(red, 0.25), n=6, caps=(None, None))
    rusting(p, i0, 0.62, seed=7)
    # Wheels; the air left years ago
    for s in (-1, 1):
        i0 = len(p.faces)
        with p.at(s * 0.57, 0.5, -0.72, rz=-s * TAU / 4, ry=0):
            tyre(p, 0.63, 0.36, 0.3, 16, lug=0.065)
            j0 = len(p.faces)
            p.lathe([(0.405, 0.085), (0.335, 0.125), (0.29, 0.03), (0.13, 0.06), (0.11, 0.14), (0, 0.15)], 9, [red, lit(red, 0.25), (dim(red, 0.2), dim(yel, 0.1)), yel, (red, lit(red, 0.1)), lit(red, 0.15)], crease=40)
            p.face([(0.39 * math.sin(a), -0.08, 0.39 * math.cos(a)) for a in np.linspace(0, TAU, 9)[:-1]], dim(iron, 0.3), None, out=(0, -1, 0))
            rusting(p, j0, 0.5, seed=3 + s)
        flatten(p, i0, s * 0.57, -0.72, 0.075)
        i0 = len(p.faces)
        with p.at(s * 0.57, 0.275, 0.86, rz=-s * TAU / 4 + 0.05, rx=0.0):
            tyre(p, 0.355, 0.18, 0.2, 12)
            j0 = len(p.faces)
            p.face([(0.21 * math.sin(a), -0.05, 0.21 * math.cos(a)) for a in np.linspace(0, TAU, 8)[:-1]], dim(iron, 0.3), None, out=(0, -1, 0))
            p.lathe([(0.215, 0.055), (0.155, 0.085), (0.12, 0.02), (0, 0.11)], 7, [red, lit(red, 0.25), (dim(red, 0.2), dim(yel, 0.1)), yel], crease=40)
            rusting(p, j0, 0.5, seed=s)
        flatten(p, i0, s * 0.57, 0.86, 0.06)
        # Mudguards
        i0 = len(p.faces)
        arc = [v3(s * 0.57, 0.535 + 0.69 * math.sin(t), -0.70 + 0.67 * math.cos(t)) for t in np.linspace(0.28, 2.75, 7)]
        arc[-1] = np.maximum(arc[-1], v3(-9, 0, -1.33))
        t = 0.02
        p.sweep(arc, [(-0.165, -t), (0.165, -t), (0.165, t), (-0.165, t)], [p.tone(yel, 0.05) for _ in arc], tags=[0] * 4, caps=("flat", "flat"), crease=40)
        lip = [q + v3(s * 0.15, 0, 0) for q in arc]
        g = p.group(crease=60)
        for a, b in zip(arc, arc[1:]):                     # inner skirt
            c0 = v3(s * 0.57, 0.535, -0.70)
            a2, b2 = a + (c0 - a) * 0.16, b + (c0 - b) * 0.16
            e = v3(-s * 0.155, 0, 0)
            for o in (1, -1):
                p.face([a + e, b + e, b2 + e, a2 + e], dim(yel, 0.1 if o > 0 else 0.35), g if o > 0 else None, out=(-s * o, 0, 0))
        rusting(p, i0, 0.5, freq=3.2, seed=12 * s)
        board(p, (s * 0.34, 0.5, -0.24), (s * 0.34, 0.5, 0.16), 0.24, 0.045, dim(iron, 0.05), bevel=0.012)
    # Cowl, steering wheel, seat
    i0 = len(p.faces)
    board(p, (-0.3, 1.0, -0.09), (0.3, 1.0, -0.09), 0.15, 0.38, yel, bevel=0.045)
    rusting(p, i0, 0.5, seed=5)
    p.log((0, 1.04, -0.12), (0, 1.33, -0.36), 0.026, 0.026, iron, n=5, caps=(None, None))
    with p.at(0, 1.34, -0.37, rx=-0.72):                   # the one part still in use
        ring(p, 0.22, 0.028, 10, dim(iron, 0.35), 3)
        for a in (0.5, 0.5 + TAU / 3, 0.5 + 2 * TAU / 3):
            bar(p, (0, 0, 0), (0.21 * math.sin(a), 0, 0.21 * math.cos(a)), 0.035, 0.022, iron)
        p.lathe([(0.05, -0.02), (0.05, 0.03), (0, 0.035)], 6, [iron, red, lit(red, 0.2)], crease=40)
    i0 = len(p.faces)
    bar(p, (0, 0.76, -0.95), (0, 0.97, -0.74), 0.09, 0.035, iron)
    with p.at(0, 0.98, -0.76, rx=-0.08):
        seat = lambda k, i: (1.0, 0.10 * max(0, -math.cos(TAU * k / 10)) ** 1.5 * (i in (1, 2)))
        p.lathe([(0.04, -0.03), (0.235, 0.05), (0.225, 0.07), (0.0, 0.01)], 10, [dim(red, 0.4), dim(red, 0.1), lit(red, 0.3), red], crease=70, radial=seat)
    rusting(p, i0, 0.3, seed=2)
    # Exhaust with a hat
    i0 = len(p.faces)
    p.log((0.415, 0.72, 0.24), (0.43, 1.2, 0.24), 0.042, 0.042, iron, n=6, caps=(None, None))
    p.log((0.43, 1.12, 0.24), (0.438, 1.38, 0.24), 0.066, 0.066, iron, n=7)
    p.log((0.438, 1.36, 0.24), (0.47, 1.68, 0.235), 0.04, 0.04, iron, n=6, caps=(None, "flat"), ends=dim(iron, 0.7))
    rusting(p, i0, 0.75, seed=8)
    # Where the driver used to be there is now a sunflower. Nobody has noticed a difference.
    leaf = C("leaf")
    p.sweep([(0.04, 0.3, -1.19), (0.06, 1.1, -1.14), (0.02, 1.5, -1.02)], ngon(0.024, 4), [dim(leaf, 0.3), leaf, lit(leaf, 0.1)], tags=[0] * 4, caps=(None, None), up=(0, 0, 1))
    for s, y in ((1, 0.98), (-1, 1.14)):
        p.leaf((0.05, y, -1.14), (s, 0.35, 0.25), (0, 1, 0), 0.3, 0.22, p.tone(leaf, 0.06))
    with p.at(0.02, 1.53, -0.99, rx=0.1, ry=0.08):
        flower_head(p, 0.22, n=7)
    weeds(p, [(0.3, 1.2), (-0.36, 1.18), (-0.2, 1.12), (0.36, 0.45), (-0.38, 0.4), (-0.42, -0.1), (0.4, 0.1), (-0.3, -1.22), (0.25, -1.25), (0.68, -0.25), (-0.68, 0.45)], h=0.34)


def ring(p, R, r, n, col, sides=4):
    """Torus lying flat, axis +Y."""
    g = p.group(crease=70)
    q = lambda i, j: v3(math.sin(TAU * i / n) * (R + r * math.cos(TAU * j / sides)), r * math.sin(TAU * j / sides), math.cos(TAU * i / n) * (R + r * math.cos(TAU * j / sides)))
    for i in range(n):
        m = v3(math.sin(TAU * (i + 0.5) / n), 0, math.cos(TAU * (i + 0.5) / n)) * R
        for j in range(sides):
            p.face([q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1)], [lit(col, 0.12 * (j in (0, 1)))] * 4, g, away=m)


@piece(137, dust=0.14, reach=0.3, dust_h=0.15, ao=0.55)
def tyres(p):
    n = 14
    for i, (x, z, R) in enumerate(((0.0, 0.0, 0.60), (-0.02, 0.018, 0.585), (0.018, -0.012, 0.58))):
        k = lit(mix(RUBBER, "metal_dark", 0.25), 0.05 * i)
        y, h = 0.24 * i, 0.24
        with p.at(x, y, z, ry=0.5 * i):
            prof = [(R * 0.86, 0.01 if i == 0 else -0.012), (R, h * 0.24), (R, h * 0.76), (R * 0.86, h), (0.385, h - 0.006), (0.35, 0.15)]
            cols = [dim(k, 0.6), dim(k, 0.3), dim(k, 0.22), lit(k, 0.14), lit(k, 0.22), dim(k, 0.4)]
            if i < 2:                                      # only the top one shows its bead
                prof, cols = prof[:4] + [(0.45, h - 0.004)], cols[:5]
            p.lathe(prof, n, cols, crease=38)
            m = 11
            for a in range(m):                             # slanted lugs, half of them bald
                t0, t1 = TAU * a / m, TAU * (a + 0.34 * (-1 if i == 1 else 1)) / m
                c = math.cos(math.pi / n)
                at = lambda t, yy, r: v3(math.sin(t) * r, yy, math.cos(t) * r)
                strip(p, at(t0, h * 0.17, R * 0.985 * c), at(t1, h * 0.83, R * 0.985 * c), at((t0 + t1) / 2, 0, 1), 0.12, 0.034, p.tone(lit(k, 0.08), 0.05, 0.01), ecol=lit(k, 0.22), bevel=0.02)
    # Filled with the best earth. Nothing was ever planted.
    m = C("mud")
    with p.at(0.018, 0, -0.012):
        p.lathe([(0.36, 0.655), (0.2, 0.705), (0.0, 0.71)], 9, [dim(m, 0.3), m, lit(m, 0.1)], facet=0.5)
    for x, z in ((0.12, 0.09), (-0.14, 0.02), (0.02, -0.16)):
        p.tent((x, 0.69, z), (x + p.j(0.06), 0.79, z + p.j(0.06)), 0.05, C("grass_dark"), C("grass_light"))
    weeds(p, [(0.6 * math.sin(a), 0.6 * math.cos(a)) for a in (0.5, 1.9, 2.3, 3.9, 5.2)], h=0.2)


@piece(139, dust=0.35, reach=0.5, dust_h=0.3, ao=0.5)
def harrow(p):
    iron = mix("metal_dark", RUST, 0.35)
    i0 = len(p.faces)

    def disc(x, z, r, yaw):
        n = 10
        with p.at(x, r * 0.94, z, ry=yaw, rz=-TAU / 4, rx=0):
            with p.at(ry=p.j(0.5)):
                q = [v3(math.sin(TAU * k / n), 0, math.cos(TAU * k / n)) * r * (1 if k % 2 else 0.9) for k in range(n)]
                c = p.tone(iron, 0.1)
                for k in range(n):
                    a, b = q[k], q[(k + 1) % n]
                    p.face([(0, -0.075, 0), a, b], [dim(c, 0.3), lit(c, 0.4), lit(c, 0.4)], None, out=(0, 1, 0))     # hollow side
                    p.face([(0, -0.09, 0), a, b], [dim(c, 0.1), lit(c, 0.25), lit(c, 0.25)], None, out=(0, -1, 0))
    for z, yaw, xs in ((0.27, 0.16, (-0.92, -0.55, -0.18, 0.18, 0.55, 0.92)), (-0.27, -0.16, (-0.74, -0.37, 0.0, 0.37, 0.74))):
        for x in xs:
            disc(x, z + math.sin(yaw) * -x * 0.0, 0.285, yaw)
        p.log((-1.02, 0.27, z), (1.02, 0.27, z), 0.04, 0.04, iron, n=5)
    for z in (0.27, -0.27):
        board(p, (-1.08, 0.57, z), (1.08, 0.575, z), 0.1, 0.085, iron, bevel=0.018)
        for x in (-1.0, 0.0, 1.0):
            bar(p, (x, 0.55, z), (x, 0.25, z), 0.05, 0.07, iron, up=(0, 0, 1))
    for x in (-0.62, 0.62):
        board(p, (x, 0.635, -0.5), (x * 0.9, 0.635, 0.5), 0.09, 0.06, iron, bevel=0.014)
    bar(p, (-0.55, 0.62, 0.5), (0.55, 0.62, 0.5), 0.06, 0.06, iron, caps=("flat", "flat"))
    p.log((0.28, 0.58, -0.1), (0.36, 0.72, -0.5), 0.022, 0.022, iron, n=4)                      # lever, stuck in "hard"
    rusting(p, i0, 0.62, freq=3.5, seed=3)
    for x, z, r in ((-0.72, 0.0, 0.5), (0.2, 0.05, 0.62), (0.86, -0.1, 0.42), (-0.2, -0.42, 0.45), (-1.0, 0.4, 0.3), (0.42, 0.45, 0.4)):       # the meadow is winning
        for k in range(4):
            a = k * 1.7 + x * 5
            c = p.tone(p.rng.choice(("grass", "leaf", "grass_light")), 0.06, 0.01)
            h = r * (1.15 - 0.17 * k)
            p.tent((x + math.sin(a) * 0.05, 0, z + math.cos(a) * 0.05), (x + math.sin(a) * 0.17, h, z + math.cos(a) * 0.14), 0.085, mix(c, "grass_dark", 0.7), lit(c, 0.18))
    for x, y, z in ((0.2, 0.69, 0.08), (-0.71, 0.58, 0.04)):                                     # and has decorated
        p.log((x, 0.1, z), (x, y, z), 0.012, 0.01, C("leaf"), n=3, caps=(None, None))
        with p.at(x, y - 0.01, z, rx=-0.9, s=0.9):
            for k in range(6):
                t0, t1 = TAU * k / 6, TAU * (k + 1) / 6
                for o in (1, -1):
                    p.face([(0, 0, 0.03 * o), (math.cos(t0) * 0.07, math.sin(t0) * 0.07, 0), (math.cos(t1) * 0.07, math.sin(t1) * 0.07, 0)], [C("orange"), lit("white", 0.1), lit("white", 0.1)], None, out=(0, 0, o))


# ------------------------------------------------------------------ hay wagon
def cartwheel(p, R, n=16, spokes=8, t=0.045):
    """Spoked wheel, axle along local Y."""
    w, iron = C("barn_red"), C("metal_dark")
    Ri = R - 0.085
    p.lathe([(Ri, -t), (R, -t), (R, t), (Ri, t), (Ri, -t)], n, [dim(w, 0.2), (w, dim(iron, 0.1)), (lit(iron, 0.1), lit(w, 0.1)), (w, dim(w, 0.3)), dim(w, 0.35)], crease=40)
    for k in range(spokes):
        a = TAU * (k + 0.5) / spokes
        d = v3(math.sin(a), 0, math.cos(a))
        bar(p, d * 0.07, d * (Ri + 0.01), 0.07, 0.05, p.tone(w, 0.06), up=(0, 1, 0))
    p.log((0, -0.09, 0), (0, 0.10, 0), 0.115, 0.085, C("wood_dark"), n=8, caps=(None, "flat"), ends=C("metal_dark"))


@piece(149, dust=0.3, reach=0.7, dust_h=0.35)
def hayWagon(p):
    w = C("wood")
    for s in (-1, 1):
        with p.at(s * 0.775, 0.62, -0.12, rz=-s * TAU / 4, ry=0):
            cartwheel(p, 0.62)
    p.log((-0.74, 0.62, -0.12), (0.74, 0.62, -0.12), 0.05, 0.05, C("metal_dark"), n=5, caps=(None, None))
    # Bed
    for i in range(4):
        x = (i - 1.5) * 0.325
        c = p.tone(w, 0.08)
        board(p, (x, 0.755, -1.47), (x, 0.755, 1.46), 0.315, 0.06, c, caps=("flat", "flat"), cap_col=lit(c, 0.25))
    for x in (-0.42, 0.42):
        bar(p, (x, 0.67, -1.35), (x, 0.67, 1.35), 0.1, 0.13, dim(w, 0.2), caps=("flat", "flat"))
    for z in (-1.38, 1.38):
        board(p, (-0.7, 0.81, z), (0.7, 0.81, z), 0.1, 0.1, p.tone(w, 0.05), bevel=0.02)
    # Ladder sides, leaning out over the wheels
    for s in (-1, 1):
        for z in (-1.38, -0.76, 0.5, 1.38):
            bar(p, (s * 0.64, 0.74, z), (s * 0.84, 1.4 if abs(z) > 1 else 1.34, z * 1.03), 0.075, 0.075, p.tone(OLD, 0.06), up=(0, 0, 1), caps=(None, "flat"))
        for y, x in ((1.06, 0.765), (1.3, 0.838)):
            board(p, (s * x, y, -1.49), (s * x, y + p.j(0.015), 1.49), 0.05, 0.1, p.tone(lit(OLD, 0.1), 0.05), bevel=0.012)
    # The load: two storeys, both slipping
    lo, hay, hi = C("hay_dark"), C("hay"), C("hay_light")
    with p.at(0.0, 0, 0.0, s=(0.79, 1, 1.4)):
        prof = [(0.86, 0.79), (1.0, 1.02), (0.98, 1.26), (1.06, 1.18), (1.0, 1.38), (0.86, 1.57), (0.93, 1.5), (0.68, 1.71), (0.3, 1.8), (0, 1.81)]
        thatch(p, 18, prof, [dim(lo, 0.35), dim(hay, 0.08), (dim(lo, 0.45), dim(lo, 0.45)), (lo, lit(hi, 0.1)), hay, (dim(lo, 0.35), dim(lo, 0.35)), (lo, lit(hi, 0.15)), hay, hi, lit(hi, 0.15)], boxy(3.4), (3, 6), sway=0.07)

    def spot():
        a = p.rng.random() * TAU
        f, (r, y) = boxy(3.4)(a), p.rng.choice(((1.05, 1.18), (1.05, 1.16), (0.93, 1.5), (0.92, 1.5), (1.0, 1.02)))
        return v3(math.sin(a) * r * f * 0.78, y, math.cos(a) * r * f * 1.38), unit(v3(math.sin(a), 0.1, math.cos(a)))
    i0 = len(p.faces)
    kit.straw(p, 34, spot, 0.3)
    for f in p.faces[i0:]:
        f.p[:] = np.clip(f.p, (-0.97, 0, -1.62), (0.97, 9, 1.62))
    for s, z in ((1, 0.9), (1, -0.35), (-1, 0.3), (-1, -0.95), (1, 0.3), (-1, 1.1)):             # leaking through the rungs
        p.tent((s * 0.72, 0.93, z), (s * 0.87, 0.62 + p.j(0.06), z + p.j(0.14)), 0.1, hay, hi)
    for x, d in ((-0.35, -1), (0.25, -1), (0.0, 1), (0.45, 1)):
        p.tent((x, 0.95, d * 1.38), (x + p.j(0.1), 0.58 + p.j(0.05), d * 1.52), 0.12, hay, hi)
    # Shafts, held up by a stick and a promise
    for s in (-1, 1):
        c = p.tone(w, 0.05)
        p.sweep([(s * 0.42, 0.68, 1.2), (s * 0.43, 0.63, 1.75), (s * 0.35, 0.5, 2.75)], ngon(0.052, 6, 0.3), [dim(c, 0.1), c, lit(c, 0.1)], tags=[0] * 6, caps=(None, "flat"), scale=[1.15, 1, 0.85], cap_col=lit("wood_light", 0.25), facet=0.3)
    bar(p, (-0.44, 0.645, 1.68), (0.44, 0.645, 1.68), 0.07, 0.07, p.tone(w, 0.05), caps=("flat", "flat"))
    bar(p, (0.3, 0, 1.47), (0.24, 0.7, 1.42), 0.07, 0.07, OLD, up=(0, 0, 1))
    # Fork, left standing in it
    p.log((-0.25, 1.45, -0.5), (-0.5, 2.28, -0.78), 0.026, 0.022, C("wood_light"), n=5, caps=(None, "flat"))


# ------------------------------------------------------------------ watchtower
@piece(151, dust=0.3, reach=0.9, dust_h=0.5, ao=0.5)
def watchtower(p):
    w = mix("wood", "wood_dark", 0.15)
    bark = mix(w, OLD, 0.5)
    A, D = 1.1, 3.0
    for sx in (-1, 1):
        for sz in (-1, 1):
            c = p.tone(bark, 0.07)
            p.sweep([(sx * (A + 0.06), 0, sz * (A + 0.06)), (sx * (A + p.j(0.03)), 1.6, sz * (A + p.j(0.03))), (sx * A, 2.86, sz * A)], ngon(0.14, 7, 0.2), [dim(c, 0.15), c, lit(c, 0.05)], tags=[0] * 7,
                    caps=(None, None), up=(0, 0, 1), scale=[1.12, 0.98, 0.9], facet=0.35)
            p.sweep([(sx * 1.17, 2.98, sz * 1.17), (sx * 1.15, 4.36, sz * 1.15)], rect(0.15, 0.15, 0.03), [dim(c, 0.05), c], up=(0, 0, 1), caps=(None, None))
    # Crossed braces on three sides; the fourth has the ladder
    for (ax, az), (bx, bz) in (((-1, -1), (1, -1)), ((1, -1), (1, 1)), ((-1, 1), (-1, -1))):
        o = unit(v3(ax + bx, 0, az + bz)) * 0.06
        q = lambda x, z, y: v3(x * A, y, z * A)
        bar(p, q(ax, az, 0.55) + o, q(bx, bz, 2.45) + o, 0.085, 0.13, p.tone(OLD, 0.06), caps=("flat", "flat"))
        bar(p, q(bx, bz, 0.55) - o, q(ax, az, 2.45) - o, 0.085, 0.13, p.tone(OLD, 0.06), caps=("flat", "flat"))
    for z in (-A, A):
        board(p, (-1.3, 2.76, z), (1.3, 2.76, z), 0.16, 0.2, p.tone(w, 0.05), bevel=0.03)
    for x in (-A, 0, A):
        bar(p, (x, 2.87, -1.27), (x, 2.87, 1.27), 0.12, 0.1, dim(w, 0.12), caps=("flat", "flat"))
    for i in range(8):                                     # floor
        x = -1.3 + 2.6 * (i + 0.5) / 8
        c = p.tone(w, 0.1)
        e = p.j(0.015)
        p.sweep([(x, 2.955, -1.3 + e), (x, 2.955, 1.3 + e)], [(-0.157, -0.035), (0.157, -0.035), (0.157, 0.02), (0.14, 0.045), (-0.14, 0.045), (-0.157, 0.02)], c, tags=[0, 0, 1, 0, 1, 0], caps=("flat", "flat"), cap_col=lit(c, 0.25))
    # Railing
    gap = 0.36
    for (ax, az), (bx, bz) in (((-1, -1), (1, -1)), ((1, -1), (1, 1)), ((-1, 1), (-1, -1))):
        a, b = v3(ax * 1.17, 0, az * 1.17), v3(bx * 1.17, 0, bz * 1.17)
        for y, h in ((3.93, 0.12), (3.5, 0.1)):
            board(p, a + v3(0, y, 0), b + v3(0, y + p.j(0.02), 0), 0.07, h, p.tone(lit(w, 0.08), 0.06), bevel=0.014, caps=(None, None))
        m = (a + b) / 2
        bar(p, m + v3(0, 3.0, 0), m + v3(0, 3.9, 0), 0.09, 0.09, p.tone(w, 0.05), up=(0, 0, 1))
    for s in (-1, 1):
        for y, h in ((3.93, 0.12), (3.5, 0.1)):
            board(p, (s * 1.17, y, 1.17), (s * gap, y, 1.17), 0.07, h, p.tone(lit(w, 0.08), 0.06), bevel=0.014, caps=(None, None))
        bar(p, (s * gap, 3.0, 1.19), (s * gap, 4.0, 1.19), 0.085, 0.085, p.tone(w, 0.05), up=(0, 0, 1), caps=(None, "flat"))
    # Ladder, flat against the front
    for s in (-1, 1):
        bar(p, (s * 0.25, 0, 1.325), (s * 0.235, 3.62, 1.285), 0.075, 0.06, p.tone(lit(OLD, 0.12), 0.04), up=(0, 0, 1), caps=(None, "flat"))
    for i in range(10):
        y = 0.28 + i * 0.3
        z = 1.33 - 0.04 * y / 3.6
        bar(p, (-0.3 + p.j(0.015), y + p.j(0.012), z + 0.02), (0.3 + p.j(0.015), y + p.j(0.012), z + 0.02), 0.045, 0.06, p.tone("wood_light", 0.06), caps=("flat", "flat"))
    # Thatch, three coats
    beam = dim(w, 0.15)
    for s in (-1, 1):
        bar(p, (-1.2, 4.32, s * 1.14), (1.2, 4.32, s * 1.14), 0.1, 0.12, beam, caps=("flat", "flat"))
        bar(p, (s * 1.14, 4.32, -1.15), (s * 1.14, 4.32, 1.15), 0.1, 0.12, beam)
    hay, hi, lo = mix("hay", OLD, 0.22), mix("hay_light", OLD, 0.12), C("hay_dark")
    prof = [(0.0, 4.5), (1.38, 4.33), (1.47, 4.33), (1.0, 4.81), (1.08, 4.73), (0.5, 5.13), (0.16, 5.24), (0.0, 5.27)]
    thatch(p, 16, prof, [dim(lo, 0.7), dim(lo, 0.5), (dim(lo, 0.1), lit(hi, 0.05)), (hay, dim(lo, 0.5)), (lo, lit(hi, 0.1)), hay, hi, lit(hi, 0.1)], boxy(7), (2, 4), sway=0.055)
    for k in range(24):                                    # loose ends under the eaves
        a = TAU * (k + 0.5 + p.j(0.3)) / 24
        o = v3(math.sin(a), 0, math.cos(a)) * boxy(7)(a)
        c = p.tone(hay, 0.1)
        p.tent(o * 1.38 + v3(0, 4.4, 0), o * 1.43 + v3(p.j(0.08), 4.17 + p.j(0.05), p.j(0.08)), 0.18, c, lit(c, 0.2))
    p.log((0, 5.1, 0), (0.01, 5.3, 0), 0.1, 0.07, ROPE, n=6, ends=lit("hay_light", 0.2))
    # The watchman's blanket. The watchman is at lunch.
    g = p.group(crease=70)
    zs = np.linspace(-0.78, -0.12, 5)
    bl = C("plaid")
    for z0, z1, i in zip(zs, zs[1:], range(4)):
        c = bl if i % 2 == 0 else lit("cream", 0.05)
        dy = lambda z: 0.025 * math.sin(z * 9)
        q = lambda x, y, z: v3(x + 0.02 * math.sin(z * 11), y + dy(z), z)
        rows = [(1.225, 3.36), (1.235, 3.7), (1.225, 4.0), (1.115, 4.0), (1.105, 3.6)]
        for (x0, y0), (x1, y1) in zip(rows, rows[1:]):
            o = (1, 0, 0) if x0 > 1.2 and x1 > 1.2 else (0, 1, 0) if y0 == y1 else (-1, 0, 0)
            p.face([q(x0, y0, z0), q(x0, y0, z1), q(x1, y1, z1), q(x1, y1, z0)], c, g, out=o)
        p.face([q(1.215, 3.36, z0), q(1.215, 3.36, z1), q(1.215, 3.9, z1), q(1.215, 3.9, z0)], dim(c, 0.3), None, out=(-1, 0, 0))
    # Dinner comes up on a rope
    p.log((-1.26, 3.93, 0.5), (-1.27, 2.3, 0.5), 0.015, 0.015, ROPE, n=3, caps=(None, None))
    with p.at(-1.27, 2.02, 0.5, rz=0.06):
        m = C("metal")
        p.lathe([(0.0, 0), (0.1, 0.0), (0.135, 0.22), (0.0, 0.1)], 8, [dim(m, 0.5), dim(m, 0.15), (lit(m, 0.35), dim(m, 0.3)), dim(m, 0.7)], crease=40)
        for s in (-1, 1):
            p.log((0, 0.3, 0), (0, 0.2, s * 0.13), 0.01, 0.01, C("metal_dark"), n=3, caps=(None, None))


# ------------------------------------------------------------------ tool shed
def shed_roof(z):
    return 2.64 - (z + 0.45) * 0.375 if z > -0.45 else 2.64 - (-0.45 - z) * 0.95


def tin(p, a, along, up, n, waves, sheets, amp=0.028):
    """Corrugated sheets from the eave upward, each with its own history."""
    a, along, up, n = (np.array(x, float) for x in (a, along, up, n))
    m = C("metal")
    per = waves // sheets
    for s in range(sheets):
        g = p.group(crease=80, facet=0.25)
        base = p.tone(m, 0.09, 0.02)
        k = 0.12 + 0.75 * p.rng.random() ** 1.5
        lo, mid, hi = mix(base, RUST, min(0.9, k + 0.25)), mix(base, RUST, k * 0.55), mix(base, RUST_DARK, k * 0.35)
        e0, lift = p.j(0.012), 0.016 * (s % 2)
        for w in range(per):
            i = s * per + w
            x0, x1 = (i + 0.0) / waves, (i + 1.0) / waves
            h0, h1 = (amp if (i + o) % 2 else -amp for o in (0, 1))
            q = lambda x, t, h: a + along * x + up * t + n * (h + lift)
            for t0, t1, c0, c1 in ((e0, 0.42, lo, mid), (0.42, 1.0, mid, hi)):
                f = lambda c, h: lit(c, 0.16) if h > 0 else dim(c, 0.2)
                p.face([q(x0, t0, h0), q(x1, t0, h1), q(x1, t1, h1), q(x0, t1, h0)], [f(c0, h0), f(c0, h1), f(c1, h1), f(c1, h0)], g, out=n)


@piece(157, dust=0.32, reach=0.8, dust_h=0.45)
def shed(p):
    w, trim = mix(OLD, "wood", 0.3), C("trim")
    X, Zb, Zf = 1.5, -1.14, 0.2
    top = lambda z: shed_roof(z) - 0.03
    kw = dict(w=0.42, splits=(), tone=(0.1, 0.025))
    wall(p, (-X, 0, Zf), (1, 0, 0), (0, 0, 1), 2 * X, top(Zf), w, **kw)
    wall(p, (X, 0, Zb), (-1, 0, 0), (0, 0, -1), 2 * X, top(Zb), w, **kw)
    wall(p, (X, 0, Zf), (0, 0, -1), (1, 0, 0), Zf - Zb, lambda s: top(Zf - s), w, breaks=(Zf + 0.45,), **kw)
    wall(p, (-X, 0, Zb), (0, 0, 1), (-1, 0, 0), Zf - Zb, lambda s: top(Zb + s), w, breaks=(-0.45 - Zb,), **kw)
    for s in (-1, 1):
        for z in (Zf, Zb):                                 # corner boards, both ways round
            o, t = np.sign(z), p.tone(trim, 0.05)
            strip(p, (s * (X - 0.045), 0, z), (s * (X - 0.045), top(z), z), (0, 0, o), 0.13, 0.03, t)
            strip(p, (s * X, 0, z - o * 0.045), (s * X, top(z), z - o * 0.045), (s, 0, 0), 0.13, 0.03, t)
    # Porch: boards, two posts, a beam
    for i in range(7):
        x = -1.56 + 3.12 * (i + 0.5) / 7
        c = p.tone(w, 0.09)
        strip(p, (x, 0, Zf), (x, 0, 1.2), (0, 1, 0), 0.435, 0.035, c, bevel=0.012)
        p.face([(x - 0.21, 0, 1.2), (x + 0.21, 0, 1.2), (x + 0.205, 0.035, 1.2), (x - 0.205, 0.035, 1.2)], lit(c, 0.25), None, out=(0, 0, 1))
    for s in (-1, 1):
        c = p.tone(w, 0.05)
        p.sweep([(s * 1.5, 0, 1.1), (s * 1.49, 1.0, 1.1), (s * 1.5, 1.94, 1.1)], rect(0.14, 0.14, 0.03), [dim(c, 0.15), c, lit(c, 0.05)], up=(0, 0, 1), caps=(None, None))
        bar(p, (s * 1.46, 1.62, 1.1), (s * 1.12, 1.94, 1.1), 0.08, 0.09, p.tone(w, 0.05), up=(0, 0, 1))
        board(p, (s * 1.5, 2.1, Zf), (s * 1.5, 1.99, 1.14), 0.1, 0.13, p.tone(w, 0.05), bevel=0.02, caps=(None, "flat"))
    board(p, (-1.6, 1.965, 1.1), (1.6, 1.965, 1.1), 0.13, 0.15, lit(w, 0.05), bevel=0.025)
    # Roof
    zr, R = -0.45, 1.64
    for z1, seg in ((1.25, 30), (-1.24, 30)):
        y1, yr = shed_roof(z1), shed_roof(zr)
        up = v3(0, yr - y1, zr - z1)
        n = unit(v3(0, abs(zr - z1), np.sign(z1 - zr) * (yr - y1)))
        tin(p, v3(-R, y1, z1) + n * 0.04, (2 * R, 0, 0), up, n, seg, 5)
        for o in (-1, 1):                                  # boarding: ceiling below, no daylight above
            p.face([v3(-R, y1, z1) + n * 0.004 * o, v3(R, y1, z1) + n * 0.004 * o, v3(R, yr, zr) + n * 0.004 * o, v3(-R, yr, zr) + n * 0.004 * o], dim(w, 0.4) if o < 0 else RUST_DARK, None, out=n * o)
        for s in (-1, 1):
            strip(p, v3(s * R, y1 - 0.02, z1), v3(s * R, yr - 0.02, zr), (s, 0, 0), 0.13, 0.03, p.tone(trim, 0.05))
        strip(p, v3(-R, y1 - 0.02, z1), v3(R, y1 - 0.02, z1), (0, 0, np.sign(z1)), 0.1, 0.02, p.tone(trim, 0.05))
    for s in (-1, 1):                                      # ridge tin
        y = shed_roof(zr) + 0.1
        q = [(-R - 0.02, y, zr), (R + 0.02, y, zr), (R + 0.02, y - (0.075 if s > 0 else 0.13), zr + s * 0.2), (-R - 0.02, y - (0.075 if s > 0 else 0.13), zr + s * 0.2)]
        c = mix("metal", RUST, 0.45)
        p.face(q, [lit(c, 0.3), lit(c, 0.3), c, c], None, out=(0, 1, s * 0.5))
    p.box((0.9, shed_roof(0.9) + 0.13, 0.9), (0.3, 0.13, 0.22), 0.045, p.tone("stone", 0.08), r=(0.34, 0.4, 0))      # a stone keeps the tin in its place
    # Door
    dx = -0.88
    for i in range(3):
        strip(p, (dx + (i - 1) * 0.27, 0.06, Zf), (dx + (i - 1) * 0.27, 1.82, Zf), (0, 0, 1), 0.265, 0.045, p.tone("turquoise", 0.08), bevel=0.016)
    for y in (0.35, 1.5):
        strip(p, (dx - 0.37, y, Zf + 0.045), (dx + 0.37, y, Zf + 0.045), (0, 0, 1), 0.13, 0.025, p.tone("turquoise_dark", 0.05))
    strip(p, (dx - 0.33, 0.45, Zf + 0.045), (dx + 0.33, 1.42, Zf + 0.045), (0, 0, 1), 0.11, 0.022, p.tone("turquoise_dark", 0.05))
    for s in (-1, 1):
        strip(p, (dx + s * 0.46, 0, Zf), (dx + s * 0.46, 1.87, Zf), (0, 0, 1), 0.1, 0.06, p.tone(trim, 0.04))
    strip(p, (dx - 0.54, 1.91, Zf), (dx + 0.54, 1.91, Zf), (0, 0, 1), 0.11, 0.07, p.tone(trim, 0.04))
    strip(p, (dx + 0.3, 0.86, Zf + 0.045), (dx + 0.3, 1.0, Zf + 0.045), (0, 0, 1), 0.06, 0.05, C("metal_dark"))
    window(p, (X, 1.35, -0.5), (0, 0, -1), (1, 0, 0), 0.5, 0.45, frame="trim", t=0.045)
    window(p, (-X, 1.35, -0.5), (0, 0, 1), (-1, 0, 0), 0.5, 0.45, frame="trim", t=0.045)
    tools(p, Zf)
    weeds(p, [(1.53, -0.9), (1.53, -0.2), (-1.53, -0.75), (-1.53, -1.0), (-1.0, -1.18), (0.3, -1.18), (0.5, -1.18), (1.56, 0.1)], h=0.3)


HOOK = (1.0, 1.64, 0.36)                   # where a key would hang, if there were one


def tools(p, zf):
    """Everything in its place, and one place without a thing."""
    iron, hd = C("metal_dark"), C("wood_light")
    z = zf + 0.03
    strip(p, (-0.28, 1.64, zf), (1.36, 1.64, zf), (0, 0, 1), 0.15, 0.04, p.tone("wood", 0.05))
    peg = lambda x, y=1.66: p.log((x, y, z), (x, y + 0.03, z + 0.11), 0.02, 0.02, hd, n=4, caps=(None, "flat"))
    zt = z + 0.07
    # Rake
    x = -0.12
    p.log((x, 0.42, zt), (x + 0.02, 1.84, zt), 0.022, 0.022, p.tone(hd, 0.06), n=5)
    board(p, (x - 0.2, 1.85, zt), (x + 0.24, 1.86, zt), 0.05, 0.06, p.tone("wood", 0.05), bevel=0.012)
    for k in range(5):
        q = x - 0.16 + 0.09 * k
        p.tent((q, 1.84, zt), (q, 1.72, zt + 0.06), 0.035, iron, lit(iron, 0.3))
    # Spade
    x = 0.24
    p.log((x, 0.95, zt), (x, 1.78, zt), 0.024, 0.022, p.tone(hd, 0.06), n=5, caps=(None, None))
    bar(p, (x - 0.085, 1.8, zt), (x + 0.085, 1.8, zt), 0.04, 0.045, hd, caps=("flat", "flat"))
    with p.at(0, 0, zt):
        p.slab([(x - 0.13, 1.0), (x - 0.125, 0.68), (x, 0.56), (x + 0.125, 0.68), (x + 0.13, 1.0)], 0.022, mix("metal", RUST, 0.2), side=lit("metal", 0.3))
    # Fork
    x = 0.56
    p.log((x, 0.4, zt), (x + 0.01, 1.52, zt), 0.022, 0.022, p.tone(hd, 0.06), n=5)
    bar(p, (x - 0.1, 1.53, zt), (x + 0.12, 1.53, zt), 0.035, 0.035, iron, caps=("flat", "flat"))
    for q in (-0.085, 0.01, 0.105):
        p.tent((x + q, 1.53, zt), (x + q * 1.05, 1.86, zt + 0.02), 0.04, iron, lit("metal", 0.3))
    for q, y in ((-0.12, 1.66), (0.24, 1.6), (0.56, 1.66)):
        peg(q - 0.04, y)
    # The hook. The wood behind it never saw the sun, so everyone knows the shape of what is missing.
    hx, hy = HOOK[:2]
    pale = lit("wood_light", 0.4)
    with p.effects(ghost=True):
        zz = zf + 0.018
        for k in range(8):
            a0, a1 = TAU * k / 8, TAU * (k + 1) / 8
            q = lambda a, r: (hx + math.sin(a) * r, hy - 0.12 + math.cos(a) * r, zz)
            p.face([q(a0, 0.07), q(a1, 0.07), q(a1, 0.036), q(a0, 0.036)], pale, None, out=(0, 0, 1))
        for x0, x1, y0, y1 in ((-0.016, 0.016, -0.42, -0.19), (0.016, 0.075, -0.415, -0.38), (0.016, 0.06, -0.35, -0.318)):
            p.face([(hx + x0, hy + y0, zz), (hx + x1, hy + y0, zz), (hx + x1, hy + y1, zz), (hx + x0, hy + y1, zz)], pale, None, out=(0, 0, 1))
    strip(p, (hx, hy - 0.05, zf + 0.04), (hx, hy + 0.1, zf + 0.04), (0, 0, 1), 0.09, 0.014, iron)
    p.sweep([(hx, hy + 0.05, zf + 0.05), (hx, hy + 0.04, zf + 0.12), (hx, hy - 0.03, zf + 0.16), (hx, hy - 0.035, zf + 0.215), (hx, hy + 0.035, zf + 0.24)], ngon(0.02, 4), lit(iron, 0.15), tags=[0] * 4, caps=(None, "flat"), up=(1, 0, 0), crease=70)
    # Boots, waiting
    for s, x in ((-1, -0.2), (1, 0.0)):
        c = C("leaf_dark")
        with p.at(x, 0.035, zf + 0.14, ry=0.1 * s):
            p.sweep([(0, 0, -0.01), (0, 0.16, -0.015), (0, 0.33, -0.01)], ngon(0.062, 6), [dim(c, 0.3), c, lit(c, 0.15)], tags=[0] * 6, caps=(None, "flat"), up=(0, 0, 1), scale=[1.0, 0.9, 1.08], cap_col=dim(c, 0.7))
            p.sweep([(0, 0.045, -0.03), (0, 0.045, 0.1), (0, 0.035, 0.17)], ngon(1, 6), [c, c, lit(c, 0.1)], tags=[0] * 6, caps=(None, "flat"), scale=[(0.06, 0.06), (0.062, 0.055), (0.035, 0.03)])


# ------------------------------------------------------------------ side gate
@piece(163, dust=0.34, reach=0.5)
def sideGate(p):
    for s in (-1, 1):
        c = p.tone(OLD, 0.05)
        post(p, (s * 1.3, 0, 0), (s * 1.3 + (0.012 if s > 0 else 0.0), 1.07 if s > 0 else 1.09, 0), 0.165, c, bevel=0.035)
    c = lit(mix(OLD, "wood", 0.4), 0.06)
    for x in (-1.145, 1.145):
        q = p.tone(c, 0.05)
        post(p, (x, 0.1, 0), (x, 1.02, 0), 0.085, q, bevel=0.018)
    for i, y in enumerate((0.2, 0.42, 0.66, 0.9)):         # slats
        q = p.tone(c, 0.07)
        board(p, (-1.19, y + p.j(0.008), 0.035), (1.19, y - 0.008 + p.j(0.008), 0.035), 0.045, 0.14, [q, lit(q, 0.06)], bevel=0.014, cap_col=lit(q, 0.3))
    q = p.tone(lit(c, 0.08), 0.03)
    board(p, (-1.1, 0.2, -0.03), (1.1, 0.9, -0.03), 0.04, 0.13, q, bevel=0.012)                  # brace
    board(p, (-0.02, 0.13, -0.032), (-0.02, 0.98, -0.032), 0.12, 0.04, p.tone(c, 0.05), up=(0, 0, 1), bevel=0.012)
    for y in (0.32, 0.84):                                 # hinges
        strip(p, (-1.37, y, 0.082), (-1.22, y, 0.082), (0, 0, 1), 0.07, 0.012, C("metal_dark"))
        strip(p, (-1.2, y - 0.002, 0.058), (-0.72, y - 0.01, 0.058), (0, 0, 1), 0.06, 0.012, C("metal_dark"))
        p.log((-1.212, y - 0.05, 0.08), (-1.212, y + 0.05, 0.08), 0.022, 0.022, C("metal_dark"), n=5)
    # A patch in barn red. It was the nearest board.
    strip(p, (0.35, 0.655, 0.058), (0.8, 0.66, 0.058), (0, 0, 1), 0.17, 0.02, p.tone("barn_red", 0.05), bevel=0.014)
    weeds(p, [(-1.3, 0.11), (-1.2, -0.1), (1.32, 0.1), (1.24, -0.1), (1.38, -0.05), (-1.38, 0.05)], h=0.24)


KNOT = (1.205, 0.75, 0.115)               # where the client hangs gateRope on sideGate


@piece(167, dust=0, ao=0.45, reach=0.12, ground=False, grain=0.04)
def gateRope(p):
    k = v3(*KNOT)
    r = 0.023
    loop = [(1.205, 0.10), (1.30, 0.104), (1.395, 0.092), (1.412, 0.0), (1.395, -0.092), (1.30, -0.104), (1.16, -0.07), (1.082, -0.062), (1.066, 0.0), (1.085, 0.082)]
    for t in range(3):                                     # three turns round post and stile
        y, tilt = (-0.052, 0.0, 0.052)[t], (0.03, -0.02, 0.025)[t]
        path = [v3(x, 0.75 + y + tilt * (x - 1.24) / 0.17, z) - k for x, z in loop]
        rope(p, path + path[:1], r, 0.16)
    for s in (-1, 1):                                      # the bow: somebody took trouble over this
        rope(p, [v3(0, 0.0, 0.01), v3(s * 0.065, 0.06, 0.045), v3(s * 0.135, 0.062, 0.055), v3(s * 0.165, 0.012, 0.055), v3(s * 0.13, -0.03, 0.05), v3(s * 0.06, -0.025, 0.035), v3(0, 0.0, 0.01)], r, 0.11, up=(0, 0, 1))
        rope(p, [v3(0, 0, 0.01), v3(s * 0.045, -0.085, 0.035), v3(s * 0.065, -0.14, 0.03), v3(s * 0.085, -0.2, 0.02)], r, 0.11, up=(0, 0, 1))
        for j in (-1, 0, 1):
            p.tent(v3(s * 0.083, -0.19, 0.02), v3(s * 0.095 + j * 0.025, -0.25, 0.022), 0.035, ROPE, lit("hay_light", 0.3))
    with p.at(0, 0, 0.024, rx=TAU / 4):
        p.lathe([(0.032, -0.03), (0.046, 0.0), (0.03, 0.032), (0, 0.038)], 6, [mix(ROPE, "hay_dark", 0.5), ROPE, lit(ROPE, 0.15), lit(ROPE, 0.3)], crease=80)


def rope(p, path, r, step, up=(0, 1, 0)):
    """Two strands, one light, one dark, about `step` metres a turn. The seams run on the slant."""
    a, b = lit(ROPE, 0.14), mix(ROPE, "hay_dark", 0.7)
    knots = [0.0]
    for q0, q1 in zip(path, path[1:]):
        knots.append(knots[-1] + np.linalg.norm(q1 - q0))
    n = 2 * max(1, round(knots[-1] / step))
    at = lambda s: v3(*(np.interp(s, knots, [q[i] for q in path]) for i in range(3)))
    closed, rings, g = np.linalg.norm(path[0] - path[-1]) < 1e-6, [], p.group(crease=100)
    for i in range(n + 1):
        s, e = knots[-1] * i / n, knots[-1] * 0.02
        t = unit(at(e) - at(knots[-1] - e)) if closed and i in (0, n) else unit(at(s + e) - at(s - e))
        u = unit(np.cross(np.array(up, float), t))
        w = np.cross(t, u)
        rings.append([at(s) + (u * math.cos(h) + w * math.sin(h)) * r + t * r * 0.8 * math.cos(h - 0.6) for h in (TAU * (j + 0.5) / 4 for j in range(4))])
    for i in range(n):
        mid, c = np.mean(rings[i] + rings[i + 1], 0), p.tone(b if i % 2 else a, 0.04, 0.01)
        for j in range(4):
            p.face([rings[i][j], rings[i][(j + 1) % 4], rings[i + 1][(j + 1) % 4], rings[i + 1][j]], c, g, away=mid)


# ------------------------------------------------------------------ pictures, for the jury
def settle(ob, tol=0.05):
    """Corners that differ by less than an eye can see become one corner: a fifth less to download."""
    me = ob.data
    n = len(me.loops)
    vi, N, K = np.empty(n, int), np.empty(n * 3, np.float32), np.empty(n * 4, np.float32)
    me.loops.foreach_get("vertex_index", vi)
    me.corner_normals.foreach_get("vector", N)
    col = me.color_attributes["Col"].data
    col.foreach_get("color", K)
    N, K = N.reshape(-1, 3).astype(float), K.reshape(-1, 4).astype(float)
    S = np.clip(K[:, :3], 0, 1) ** (1 / 2.2)
    heaps = {}
    for i in range(n):
        for h in heaps.setdefault(vi[i], []):
            if np.dot(N[h[0]], N[i]) > 0.9986 and np.abs(S[h[0]] - S[i]).max() < tol:
                h.append(i)
                break
        else:
            heaps[vi[i]].append([i])
    for hs in heaps.values():
        for h in hs:
            if len(h) > 1:
                N[h], K[h] = unit(N[h].mean(0)), K[h].mean(0)
    col.foreach_set("color", K.astype(np.float32).ravel())
    old = me.attributes.get("custom_normal")
    if old:
        me.attributes.remove(old)
    me.attributes.new("custom_normal", "FLOAT_VECTOR", "CORNER").data.foreach_set("vector", N.astype(np.float32).ravel())
    me.update()


def grab(name):
    """A piece from here or from kit.py."""
    fn, seed, kw = PIECES.get(name) or kit.PIECES[name]
    p = Piece(name, seed)
    fn(p)
    ob = p.build(**kw)
    if name in PIECES:
        settle(ob)
    return p, ob


def flat(name, col):
    m = bpy.data.materials.new(name)
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*(float(x) ** 2.2 for x in C(col)), 1)
    b.inputs["Roughness"].default_value = 1
    return m


def patch(name, r, n=40):
    me = bpy.data.meshes.new(name)
    me.from_pydata([(r * math.cos(TAU * i / n), r * math.sin(TAU * i / n), -0.004) for i in range(n)], [], [tuple(range(n))])
    return me


def shoot(path, direction, scale, rx, ry):
    from lib import _stage
    sc = bpy.context.scene
    cam = _stage(sc, direction, scale)
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = rx, ry, 100
    cam.data.ortho_scale = scale
    sc.render.filepath = os.path.abspath(path)
    os.makedirs(os.path.dirname(sc.render.filepath), exist_ok=True)
    bpy.ops.render.render(write_still=True)


def look(path, px, names, views=((0.75, -1, 0.42), (-0.8, 1, 0.5))):
    """Every piece filled into its own cell, from the front quarter and the back quarter."""
    obs = []
    for n in names:
        p, o = grab(n)
        print(f"{n:14s} {p.tris():5d} tris")
        obs.append(o)
    per = min(len(obs), 2 if len(obs) < 9 else 4)
    cols, rows = per * len(views), math.ceil(len(obs) / per)
    sc = bpy.context.scene
    green = flat("meadow", "grass")
    for i, o in enumerate(obs):
        co = np.array([v.co[:] for v in o.data.vertices])
        for j, d in enumerate(views):
            d = unit(np.array(d, float))
            x = unit(np.cross((0, 0, 1.0), d))
            R = np.stack((x, -d, np.cross(d, x)))
            q = co @ R.T
            lo, hi = q.min(0), q.max(0)
            s = 0.9 / max(hi[0] - lo[0], hi[2] - lo[2])
            cell = np.array((i % per * len(views) + j - (cols - 1) / 2, 0, (rows - 1) / 2 - i // per))
            m = np.eye(4)
            m[:3, :3], m[:3, 3] = R * s, cell - (lo + hi) / 2 * s
            r = np.hypot(co[:, 0], co[:, 1]).max() * 1.05
            for data, mat in ((o.data, None), (patch("g", min(r, 0.49 / s)), green)):
                if data is not o.data and names[i] in ("windmillSails", "gateRope"):
                    continue
                if mat:
                    data.materials.append(mat)
                v = bpy.data.objects.new("v", data)
                v.matrix_world = Matrix(m.tolist())
                sc.collection.objects.link(v)
        o.hide_render = True
    shoot(path, (0, -1, 0), max(cols, rows), cols * px, rows * px)


def line(path, ppm, names, d=(0.12, -1, 0.05)):
    """True scale, side by side. 19 px per metre is what a 1080p player gets at 60 m."""
    x, sc = 2.2 if "windmillSails" in names else 0.0, bpy.context.scene
    hi = 0.0
    for n in names:
        p, o = grab(n)
        co = np.array([v.co[:] for v in o.data.vertices])
        o.location = (x - co[:, 0].min(), 0, 0)
        if n == "gateRope":                                # tied to the gate it follows
            o.location = (x - 1.0 - 1.385 + KNOT[0], -KNOT[2], KNOT[1])
            continue
        if n == "windmillSails":
            o.location = (x - 1.0 - 2.1, -2.05, 7.3)
            o.rotation_euler = (0, 0.35, 0)
            hi = 11.5
            continue
        x += np.ptp(co[:, 0]) + 1.0
        hi = max(hi, co[:, 2].max())
    g = bpy.data.objects.new("g", patch("g", 400))
    g.data.materials.append(flat("meadow", "grass"))
    g.location = (x / 2, 0, 0)
    sc.collection.objects.link(g)
    for o in sc.objects:
        o.location.x -= x / 2
        o.location.z -= hi * 0.45
    shoot(path, d, max(x + 1, hi + 2), int((x + 1) * ppm), int((hi + 2) * ppm))


# ------------------------------------------------------------------ entry point
def main():
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    reset()
    if args and args[0] in ("look", "line"):
        px = int(args[2]) if len(args) > 2 else (420 if args[0] == "look" else 60)
        (look if args[0] == "look" else line)(args[1], px, args[3:] or list(PIECES))
        return
    total = 0
    for name in PIECES:
        p, _ = grab(name)
        total += p.tris()
        print(f"{name:14s} {p.tris():5d} tris")
    print("total", total)
    out = os.path.join(os.path.dirname(HERE), "public", "models", "kit2.glb")
    export(out, os.path.join(bpy.app.tempdir, "kit2.blend"))
    print("kit2.glb", os.path.getsize(out))


if __name__ == "__main__":
    main()
