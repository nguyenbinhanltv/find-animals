"""What people put out for the season -> public/models/summer.glb, autumn.glb, winter.glb, spring.glb.

Build: blender -b --factory-startup --python blender/seasons_props.py
Look:  ... -- look out.png [px] [names...]        contact sheet, 3/4 front and back; kit pieces may join by name
       ... -- line out.png [px per metre] [names...]   on one meadow, true to scale
Modelled in game axes; see hard.py and kit2.py. Where things stand is the business of src/client/scene/season-props.ts.
A node whose name ends in `Lit` shines by itself: cellophane with a candle behind it, embers. It is a node of its own
because the client has to know which paint to light, and paint cannot tell.
"""
import math, os, sys
import bpy
import numpy as np

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import kit  # noqa: E402
import kit2  # noqa: E402
from hard import C, TAU, blob, dim, export, lit, mix, ngon, noise3, rect, reset, spheres, unit, v3  # noqa: E402
from kit import OLD, board, leafy, strip  # noqa: E402
from kit2 import ROPE, bar, boxy, orb, post, thatch  # noqa: E402

PIECES, FILES = {}, {}


def piece(season, seed=1, **build):
    def deco(fn):
        PIECES[fn.__name__] = (fn, seed, build)
        FILES.setdefault(season, []).append(fn.__name__)
        return fn
    return deco


# ------------------------------------------------------------------ shared parts
BAMBOO = mix("leaf_light", "hay_light", 0.62)
CHAR, ASH = mix("ink", "stone_dark", 0.12), mix("stone", "metal", 0.4)
AIR = dict(dust=0, ground=False)                 # for whatever never touches the ground


def cane(p, a, b, r0, r1, col=BAMBOO, n=5, knots=True):
    """A bamboo pole with the rings that make it one."""
    a, b = v3(*a), v3(*b)
    L = np.linalg.norm(b - a)
    k = max(1, round(L / 0.7)) if knots else 1
    c = p.tone(col, 0.06)
    for i in range(k):
        t0, t1 = i / k, (i + 1) / k
        r = lambda t: r0 + (r1 - r0) * t
        p.log(a + (b - a) * t0, a + (b - a) * t1, r(t0) * 1.0, r(t1) * 0.9, [lit(c, 0.18), dim(c, 0.14)], n=n, caps=(None, "flat" if i == k - 1 else None), ends=lit("hay_light", 0.3))


def wisps(p, spots, size, w=0.07, cols=("hay_light", "straw", "hay", "hay_dark")):
    """Loose ends. spots: (point, direction)."""
    for q, d in spots:
        c = p.tone(p.rng.choice(cols), 0.07)
        p.tent(q, v3(*q) + unit(v3(*d)) * size * (0.65 + 0.7 * p.rng.random()), w, c, lit(c, 0.28))


clamp01 = lambda x: max(0.0, min(1.0, x))


# ------------------------------------------------------------------ summer
@piece("summer", 3, dust=0, ao=0, grain=0.11)
def straw(p):
    """Raked out to dry, 4.6 x 3, and nowhere higher than a thumb is thick: everybody walks over it."""
    n, rows, W = 12, 7, 0.42
    prof = ((-1, 0.009), (-0.45, 0.019), (0.1, 0.024), (0.6, 0.017), (1, 0.009))
    low, top = mix("hay", "hay_dark", 0.25), lit(C("hay"), 0.16)
    wave = lambda x, z: 0.05 * math.sin(x * 2.1 + z * 2.3) + 0.03 * math.sin(x * 5.3 + z)
    # One blanket with the marks of the rake in it, ragged all round.
    zs = [((i + 0.5 + t * 0.5) - rows / 2) * W for i in range(rows) for t, _ in prof[:-1]] + [rows / 2 * W]
    hs = [h for _ in range(rows) for _, h in prof[:-1]] + [0.003]
    hs[0] = 0.003
    ends = [[s * (2.25 * math.sqrt(max(0.06, 1 - (z / (W * rows * 0.56)) ** 2)) + p.j(0.17)) for z in zs] for s in (-1, 1)]
    cols = [[lit(p.tone(mix(low, top, clamp01((hs[j] - 0.007) / 0.017)), 0.075), 0.0) for _ in range(n + 1)] for j in range(len(zs))]
    at = lambda j, k: v3(ends[0][j] + (ends[1][j] - ends[0][j]) * k / n, 0.002 if k in (0, n) else hs[j], zs[j] + wave(ends[0][j] + (ends[1][j] - ends[0][j]) * k / n, zs[j]))
    g = p.group(crease=80)
    for j in range(len(zs) - 1):
        for k in range(n):
            p.face([at(j, k), at(j, k + 1), at(j + 1, k + 1), at(j + 1, k)], [cols[j][k], cols[j][k + 1], cols[j + 1][k + 1], cols[j + 1][k]], g, out=(0, 1, 0))
    def stalk(x, z, yaw, L, y, w=0.017):
        d = v3(math.cos(yaw), 0, math.sin(yaw)) * L
        q = unit(v3(-d[2], 0, d[0])) * w
        c = lit(p.tone(p.rng.choice(("hay_light", "straw", "hay", "hay_dark")), 0.08), 0.14)
        m = v3(x, y, z)
        p.face([m - q, m + q, m + d], [dim(c, 0.12), dim(c, 0.12), c], None, out=(0, 1, 0))
    for j in range(len(zs)):                               # the fringe
        for s in (0, 1):
            for _ in range(2):
                stalk(ends[s][j] * 0.95, zs[j] + p.j(0.06), (math.pi if s == 0 else 0) + p.j(0.5), 0.24 + 0.22 * p.rng.random(), 0.012, 0.024)
    for s in (-1, 1):
        for _ in range(16):
            stalk(p.j(1.15), s * (rows / 2 * W - 0.05), s * (0.5 + 0.9 * p.rng.random()) + (math.pi if p.rng.random() < 0.5 else 0) * 1.0, 0.2 + 0.2 * p.rng.random(), 0.012, 0.022)
    for _ in range(230):                                   # stalks the rake has missed, mostly where it went
        a, r = p.rng.random() * TAU, math.sqrt(p.rng.random()) * 1.12
        stalk(math.sin(a) * 2.3 * r, math.cos(a) * 1.5 * r, p.j(0.55) + (math.pi if p.rng.random() < 0.5 else 0), 0.2 + 0.28 * p.rng.random(), 0.027 if r < 0.86 else 0.012)
    # The rake, lying where its owner remembered lunch.
    with p.at(-1.0, 0, 1.86, ry=0.13):
        c = C("wood_light")
        p.sweep([(-0.85, 0.014, 0), (0.95, 0.014, 0)], [(-0.019, -0.011), (0.019, -0.011), (0.013, 0.012), (-0.013, 0.012)], [dim(c, 0.1), lit(c, 0.1)], tags=[0] * 4, caps=("flat", "flat"))
        p.sweep([(0.95, 0.013, -0.3), (0.95, 0.013, 0.3)], [(-0.026, -0.012), (0.026, -0.012), (0.02, 0.013), (-0.02, 0.013)], p.tone("wood", 0.05), tags=[0] * 4, caps=("flat", "flat"))
        for k in range(8):
            z = -0.27 + 0.077 * k
            p.face([(0.97, 0.018, z - 0.012), (0.97, 0.018, z + 0.012), (1.1, 0.012, z + 0.006), (1.1, 0.012, z - 0.006)], lit("wood_light", 0.2), None, out=(0, 1, 0))


@piece("summer", 7, dust=0.22, reach=0.5)
def jar(p):
    """Rain water for whoever passes. The ladle is half a coconut, and the other half of it is next door."""
    w = mix("wood", OLD, 0.4)
    for sx in (-1, 1):
        for sz in (-1, 1):
            post(p, (sx * 0.36, 0, sz * 0.33), (sx * 0.31, 0.5, sz * 0.29), 0.1, p.tone(w, 0.07), cap="flat")
    for s in (-1, 1):
        bar(p, (s * 0.335, 0.2, -0.3), (s * 0.335, 0.2, 0.3), 0.045, 0.08, p.tone(w, 0.07))
        bar(p, (-0.33, 0.27, s * 0.31), (0.33, 0.27, s * 0.31), 0.045, 0.08, p.tone(w, 0.07))
    for k in range(4):                                     # shelf
        x = (k - 1.5) * 0.215
        p.box((x, 0.525, 0), (0.2, 0.055, 0.84 + p.j(0.02)), 0.014, p.tone(w, 0.09), omit="")
    clay, glaze, drip = mix("barn_dark", "orange_dark", 0.35), mix("wood_dark", "barn_dark", 0.5), mix("cart_shade", "wood_dark", 0.35)
    with p.at(0, 0.553, 0):
        prof = [(0.2, 0), (0.33, 0.2), (0.375, 0.38), (0.35, 0.53), (0.24, 0.665), (0.225, 0.71), (0.27, 0.755), (0.265, 0.785), (0.215, 0.775), (0.2, 0.69)]
        p.lathe(prof, 16, [dim(clay, 0.35), clay, (lit(clay, 0.08), mix(clay, glaze, 0.55)), (glaze, lit(drip, 0.05)), (drip, dim(drip, 0.15)), glaze, lit(glaze, 0.25), lit(drip, 0.35), dim(glaze, 0.3), dim(glaze, 0.75)], crease=55,
                radial=lambda k, i: (1.0, (0.035 * math.sin(k * 2.4) + 0.02 * math.sin(k * 4.1)) if i == 3 else 0))      # the glaze ran, as it does
        t = C("turquoise")
        p.lathe([(0.212, 0.725), (0, 0.725)], 10, [dim(t, 0.3), lit("turquoise_light", 0.25)])
        # Half a lid of boards
        c = lit(OLD, 0.1)
        for k, (x0, x1) in enumerate(((-0.285, -0.14), (-0.13, 0.03))):
            f = lambda x: math.sqrt(max(0.0, 0.29 ** 2 - x * x))
            q = p.tone(c, 0.08)
            pts = [(x0, f(x0)), (x1, f(x1)), (x1, -f(x1)), (x0, -f(x0))]
            p.face([(x, 0.825, z) for x, z in pts], lit(q, 0.1), None, out=(0, 1, 0))
            for (ax, az), (bx, bz) in zip(pts, pts[1:] + pts[:1]):
                p.face([(ax, 0.825, az), (bx, 0.825, bz), (bx, 0.79, bz), (ax, 0.79, az)], dim(q, 0.18), None, out=(ax + bx - x0 - x1, 0, az + bz))
        strip(p, (-0.27, 0.825, 0), (0.02, 0.825, 0), (0, 1, 0), 0.07, 0.03, p.tone("wood", 0.06), bevel=0.01)
        # The ladle lies across the boards with its mouth to the sun.
        shell = mix("wood_dark", "ink", 0.35)
        with p.at(-0.03, 0.845, 0.21, rx=0.62, rz=-0.14):
            p.lathe([(0.0, -0.015), (0.085, 0.01), (0.128, 0.07), (0.122, 0.118), (0.1, 0.116), (0.07, 0.04), (0, 0.022)], 9, [dim(shell, 0.3), shell, lit(shell, 0.1), lit(shell, 0.4), (lit("cream", 0.1), C("cream")), dim("cream", 0.12), dim("cream", 0.25)], crease=48)
        cane(p, (-0.12, 0.895, 0.2), (-0.7, 0.99, 0.13), 0.017, 0.015, "wood_light", n=5, knots=False)
    with p.at(0.3, 0.553, 0.26):                           # and a bowl, because there are manners
        p.lathe([(0.05, 0), (0.105, 0.075), (0.092, 0.075), (0, 0.035)], 8, [dim("white", 0.3), (C("white"), lit("turquoise", 0.15)), C("turquoise"), dim("white", 0.22)], crease=45)


# ------------------------------------------------------------------ autumn
def star(p, glass, front, back, heart, trim):
    """Five points, a hoop, two tassels. Hangs from its own origin; 0.72 across."""
    R, r, D, y0 = 0.36, 0.155, 0.1, -0.41
    at = lambda q, a, z=0.0: v3(math.sin(a) * q, y0 + math.cos(a) * q, z)
    T, I = [at(R, TAU * i / 5) for i in range(5)], [at(r, TAU * (i + 0.5) / 5) for i in range(5)]
    if glass:
        for s, col in ((1, front), (-1, back)):
            m = v3(0, y0, s * D)
            H = [at(0.085, TAU * (i + 0.5) / 5, s * D * 0.72) for i in range(5)]
            for i in range(5):                             # cellophane, lighter where the candle is
                for e, k in ((I[i - 1], 0.0), (I[i], 0.16)):
                    h = H[i - 1] if k == 0.0 else H[i]
                    top = v3(0, y0, s * D * 0.8) * 0.45 + T[i] * 0.55 + v3(0, 0, s * 0.022)
                    c = dim(C(col), k)
                    p.face([h, e, top], [lit(c, 0.35), c, lit(c, 0.16)], None, out=(0, 0, s))
                    p.face([e, T[i], top], [c, dim(c, 0.12), lit(c, 0.16)], None, out=(0, 0, s))
                    p.face([m, h, top], [lit(C(heart), 0.3), C(heart), lit(c, 0.16)], None, out=(0, 0, s))
                p.face([m, H[i - 1], H[i]], [lit(C(heart), 0.42), C(heart), C(heart)], None, out=(0, 0, s))
        return
    b = lit(BAMBOO, 0.12)
    for i in range(5):
        for e in (I[i - 1], I[i]):
            p.log(e, T[i], 0.0095, 0.0095, b, n=3, caps=(None, None))
    n = 15
    for k in range(n):                                     # the hoop, wound with paper in two colours
        c = C(trim[k % 2])
        p.log(at(R + 0.01, TAU * k / n), at(R + 0.01, TAU * (k + 1) / n), 0.015, 0.015, c, n=3, caps=(None, None))
    for k in range(10):                                    # paper fringe
        a = TAU * (k + 0.5) / 10
        c = C(trim[(k + 1) % 2])
        p.tent(at(R + 0.012, a), at(R + 0.085, a + p.j(0.12), p.j(0.02)), 0.055, c, lit(c, 0.3), side=(0, 0, 1))
    for s in (-1, 1):
        q = T[2] if s > 0 else T[3]
        for k in range(3):
            c = C(trim[k % 2])
            p.tent(q + v3(0, 0.01, 0), q + v3(p.j(0.03) + s * 0.01, -0.2 - p.j(0.03), p.j(0.03)), 0.045, dim(c, 0.1), lit(c, 0.2))
        p.log(q, q + v3(0, -0.03, 0), 0.02, 0.02, C("cart_yellow"), n=4)
    p.log((0, y0 + R, 0), (0, 0.0, 0), 0.006, 0.006, ROPE, n=3, caps=(None, None))


STARS = dict(Red=("#D63A2C", "#D63A2C", "#F4C233", ("#E9B93A", "#3F9E63")), Green=("#3FA05C", "#3FA05C", "#E8607E", ("#E0485A", "#E9B93A")), Gold=("#EDB02C", "#EDB02C", "#D63A2C", ("#3E8FB0", "#D9443A")))
for _i, (_n, (_a, _b, _h, _t)) in enumerate(STARS.items()):
    for _g in (0, 1):
        _f = (lambda g, a, b, h, t: lambda p: star(p, g, a, b, h, t))(_g, _a, _b, _h, _t)
        _f.__name__ = f"star{_n}{'Lit' if _g else ''}"
        piece("autumn", 11 + _i, ao=0, grain=0.06 if _g else 0.03, **AIR)(_f)


@piece("autumn", 17, dust=0.2, reach=0.3)
def pole(p):
    """Bamboo, 3.5 high, bent at the top like a fishing rod. The hook is at (0.42, 3.44, 0)."""
    cane(p, (0, 0, 0), (0.02, 2.95, 0), 0.03, 0.022)
    cane(p, (0.02, 2.94, 0), (0.14, 3.34, 0), 0.021, 0.016, knots=False)
    cane(p, (0.135, 3.33, 0), (0.43, 3.45, 0), 0.016, 0.01, knots=False)
    for y in (0.62, 0.9):                                  # tied to whatever it leans on
        p.log((0.002, y - 0.025, 0), (0.002, y + 0.03, 0), 0.041, 0.041, ROPE, n=6)
    for s, h in ((-1, 3.02), (1, 3.16)):                   # it was alive last week
        p.leaf((0.04, h, 0), (-0.5, 0.35, s * 0.6), (0, 1, 0), 0.3, 0.07, p.tone("leaf_light", 0.08), curl=0.25)


@piece("autumn", 19, **AIR, ao=0, grain=0.02)
def cord(p):
    """One metre along x. The client cuts it to length."""
    p.log((0, 0, 0), (1, 0, 0), 0.0095, 0.0095, mix(ROPE, "wood_dark", 0.45), n=3, caps=(None, None))


RICE, EAR = mix("hay", "leaf_light", 0.34), mix("cart_yellow", "cart_shade", 0.4)


@piece("autumn", 23, dust=0.24, reach=0.45)
def sheaf(p):
    """Six bundles that lean on each other. Heads up, so that the ears dry and the mice have to climb."""
    for k in range(6):
        a = TAU * k / 6 + p.j(0.12)
        d = v3(math.sin(a), 0, math.cos(a))
        foot, knee, neck, head = d * (0.43 + p.j(0.03)), d * 0.28 + v3(0, 0.36, 0), d * 0.14 + v3(0, 0.66, 0), d * 0.12 + v3(p.j(0.04), 0.9 + p.j(0.07), p.j(0.04))
        c = p.tone(RICE, 0.08)
        p.sweep([foot, knee, neck, head], ngon(0.165, 6, p.j(0.5)), [dim(mix(c, "hay_dark", 0.5), 0.2), c, dim(mix(c, EAR, 0.3), 0.12), lit(EAR, 0.05)], tags=[0] * 6, caps=(None, "flat"), up=(d[2], 0, -d[0]), scale=[1.12, 0.92, 0.62, 1.02], crease=60, facet=0.35, cap_col=lit(EAR, 0.2))
        p.sweep([neck - (head - neck) * 0.08, neck + (head - neck) * 0.1], ngon(0.113, 6, 0.3), dim("hay_dark", 0.18), tags=[0] * 6, caps=(None, None), up=(d[2], 0, -d[0]))
        for j in range(5):                                 # ears, heavy enough to bow
            b = a + (j - 2) * 0.55 + p.j(0.2)
            o = v3(math.sin(b), 0, math.cos(b))
            up = 0.1 + 0.14 * p.rng.random()
            q = head + o * 0.05
            e = p.tone(EAR, 0.12)
            m = q + o * (0.1 + 0.07 * p.rng.random()) + v3(0, up, 0)
            p.tent(q - v3(0, 0.05, 0), m, 0.1, dim(e, 0.15), e)
            p.tent(m - v3(0, 0.02, 0) - o * 0.02, m + o * 0.13 - v3(0, 0.16 + p.j(0.05), 0), 0.085, e, lit(e, 0.3))
    wisps(p, [((math.sin(a) * 0.45, 0.03, math.cos(a) * 0.45), (math.sin(a), 0.25, math.cos(a))) for a in (0.5, 1.7, 2.8, 4.1, 5.4)], 0.2, cols=("straw", "hay"))


@piece("autumn", 29, **AIR, ao=0.5, reach=0.25)
def bunch(p):
    """A bundle that hangs by its feet, 0.66 long. Its origin is the nail."""
    c = p.tone(RICE, 0.06)
    p.sweep([(0, 0.0, 0), (0, -0.12, 0), (0, -0.34, 0), (0, -0.46, 0)], ngon(0.1, 6), [dim(c, 0.1), dim(c, 0.3), c, EAR], tags=[0] * 6, caps=("flat", None), up=(0, 0, 1), scale=[1.15, 0.6, 1.1, 1.25], crease=60, facet=0.3, cap_col=lit(c, 0.3))
    p.sweep([(0, -0.09, 0), (0, -0.15, 0)], ngon(0.068, 6), C("barn_red"), tags=[0] * 6, caps=(None, None), up=(0, 0, 1))
    for k in range(9):
        a = TAU * k / 9
        e = p.tone(EAR, 0.1)
        o = v3(math.sin(a), 0, math.cos(a))
        p.tent(o * 0.07 + v3(0, -0.4, 0), o * (0.17 + p.j(0.03)) + v3(0, -0.63 + p.j(0.04), 0), 0.085, dim(e, 0.08), lit(e, 0.25))


# ------------------------------------------------------------------ winter
def slope(r):
    """Height of the heap of husks at a distance r from its middle."""
    return float(np.interp(r, (0.0, 0.16, 0.42, 0.74, 1.0, 1.14), (0.66, 0.63, 0.47, 0.27, 0.1, 0.0)))


HUSK = dim(mix("wood_light", "hay", 0.72), 0.06)


@piece("winter", 31, dust=0.12, reach=0.6, dust_h=0.12)
def husks(p):
    """Rice husks that burn from the inside for three days, with a tin pipe for the smoke and a basket of more."""
    n = 18
    rs = (1.14, 1.0, 0.84, 0.66, 0.48, 0.3, 0.13)
    wob = [[1 + p.j(0.035) for _ in range(n)] for _ in rs]

    def paint(q):
        r, k = math.hypot(q[0], q[2]), noise3(q * 3.1 + 7)
        burnt = np.clip((0.66 + 0.24 * k - r) * 4.0, 0, 1)
        c = mix(p.tone(HUSK, 0.09), mix(CHAR, ASH, np.clip(0.28 + 0.9 * noise3(q * 5.3 + 20), 0, 0.85)), burnt)
        return mix(c, mix("orange_dark", "barn_dark", 0.4), 0.55 * max(0.0, 1 - abs(burnt - 0.35) * 3.4))
    g = p.group(crease=60, facet=0.35)
    pts = [[v3(math.sin(TAU * k / n) * r * wob[i][k], slope(r) + (p.j(0.018) if 0 < i < len(rs) - 1 else 0), math.cos(TAU * k / n) * r * wob[i][k]) for k in range(n)] for i, r in enumerate(rs)]
    cs = [[paint(q) for q in ring] for ring in pts]
    for i in range(len(rs) - 1):
        for k in range(n):
            j = (k + 1) % n
            p.face([pts[i][k], pts[i][j], pts[i + 1][j], pts[i + 1][k]], [cs[i][k], cs[i][j], cs[i + 1][j], cs[i + 1][k]], g, out=(0, 1, 0))
    m = C("metal")
    with p.at(0.0, 0.5, 0.0, rz=-0.05, rx=0.04):
        soot = mix(m, CHAR, 0.75)
        p.lathe([(0.125, 0), (0.122, 0.22), (0.118, 0.9), (0.135, 0.905), (0.135, 0.94), (0.1, 0.94), (0.095, 0.7)], 9, [mix(soot, "orange_dark", 0.35), mix(m, soot, 0.55), lit(m, 0.06), lit(m, 0.3), dim(m, 0.35), (dim(m, 0.3), dim(soot, 0.4)), dim(soot, 0.8)], crease=42)
        for y in (0.3, 0.6):
            p.lathe([(0.119, y), (0.128, y + 0.012), (0.118, y + 0.03)], 9, [dim(m, 0.2), lit(m, 0.3), dim(m, 0.15)], crease=80)
        for k, (a, y) in enumerate(((0.2, 0.17), (1.5, 0.24), (2.9, 0.16), (4.2, 0.23), (5.4, 0.18))):      # holes for the air
            o = v3(math.sin(a), 0, math.cos(a))
            s = v3(o[2], 0, -o[0])
            q = o * 0.1265 + v3(0, y, 0)
            p.face([q - s * 0.022, q - v3(0, 0.026, 0), q + s * 0.022, q + v3(0, 0.026, 0)], dim(CHAR, 0.3), None, out=o)
    # Shovel, left standing in it
    p.log((0.62, 0.24, -0.34), (1.0, 1.36, -0.62), 0.024, 0.02, C("wood_light"), n=5, caps=(None, "flat"))
    p.log((0.95, 1.345, -0.505), (1.06, 1.385, -0.73), 0.021, 0.021, C("wood"), n=5)
    for a, r, t in ((0.35, 1.13, 0.4), (0.66, 1.19, 1.5), (0.52, 1.0, 0.9)):        # sweet potatoes. Somebody is coming back for these.
        c = p.tone(mix("barn_dark", "pink_dark", 0.35), 0.1)
        y = max(0.05, slope(r - 0.05) + 0.02)
        d = v3(math.sin(t), 0.05, math.cos(t)) * 0.1
        q = v3(math.sin(a) * r, y, math.cos(a) * r)
        p.sweep([q - d, q - d * 0.1, q + d], ngon(0.05, 5), [dim(c, 0.2), lit(c, 0.1), c], tags=[0] * 5, caps=("flat", "flat"), scale=[0.35, 1.05, 0.3], crease=80)
    with p.at(-1.02, 0, 0.62, ry=0.4, rz=0.03):            # a basket of more
        b = C("hay_dark")
        p.lathe([(0.17, 0), (0.25, 0.12), (0.29, 0.25), (0.31, 0.255), (0.31, 0.285), (0.275, 0.285), (0.26, 0.23), (0.0, 0.31)], 12, [dim(b, 0.4), b, lit(b, 0.1), lit(b, 0.45), lit(b, 0.35), dim(b, 0.3), (dim(b, 0.4), dim(HUSK, 0.12)), lit(HUSK, 0.18)], crease=50,
                seg=lambda k: (lambda c: c if k % 2 else dim(c, 0.14)))


@piece("winter", 31, **AIR, ao=0, grain=0.0)
def husksLit(p):
    """Where the crust has cracked, one can see what it is thinking."""
    for k in range(15):
        a, r = TAU * k / 15 + p.j(0.2), 0.47 + p.j(0.14)
        L, w, t = 0.09 + 0.07 * p.rng.random(), 0.018 + 0.016 * p.rng.random(), p.j(0.9) + a
        at = lambda u, v: (lambda x, z: v3(x, slope(math.hypot(x, z)) + 0.016, z))(math.sin(a) * r + math.cos(t) * u + math.sin(t) * v, math.cos(a) * r - math.sin(t) * u + math.cos(t) * v)
        q = [at(-L, 0), at(-L * 0.2, w), at(L, 0.0), at(L * 0.15, -w)]
        c = [C("#E8541A"), C("#FFB43A"), C("#E8541A"), C("#FF8A22")]
        p.face(q, c, None, out=(0, 1, 0))
    with p.at(0.0, 0.5, 0.0, rz=-0.05, rx=0.04):           # and through the holes of the pipe
        for a, y in ((0.2, 0.17), (2.9, 0.16), (5.4, 0.18)):
            o = v3(math.sin(a), 0, math.cos(a))
            s = v3(o[2], 0, -o[0])
            q = o * 0.129 + v3(0, y - 0.004, 0)
            p.face([q - s * 0.014, q - v3(0, 0.017, 0), q + s * 0.014, q + v3(0, 0.017, 0)], C("#FF8A22"), None, out=o)


@piece("winter", 37, dust=0.24, reach=0.6, dust_h=0.3)
def hayRack(p):
    """Two trestles, five poles, and a winter's worth of hay hung over them in three coats. 3.5 x 1.5 x 2.2."""
    for s in (-1, 1):
        x = s * 1.42
        for z in (-1, 1):
            cane(p, (x + s * 0.06, 0, z * 0.7), (x - s * 0.02, 2.2, -z * 0.14), 0.05, 0.036, p.tone(OLD, 0.06), n=6, knots=False)
        bar(p, (x + s * 0.05, 0.42, -0.56), (x + s * 0.05, 0.42, 0.56), 0.05, 0.08, p.tone(OLD, 0.06), caps=("flat", "flat"))
    poles = ((1.99, 0.0), (1.42, 0.27), (0.84, 0.47))
    for y, z in poles:
        for s in ((1, -1) if z else (1,)):
            cane(p, (-1.74, y + p.j(0.015), s * z), (1.74, y + p.j(0.015), s * z), 0.033, 0.028, BAMBOO, n=5)
    n, X = 11, 1.3
    xs = [-X + 2 * X * k / n + (p.j(0.04) if 0 < k < n else 0) for k in range(n + 1)]
    lo, hay, hi = C("hay_dark"), C("hay"), C("hay_light")
    # From the bottom up: each coat covers the hem of the one below.
    for y0, y1, z0, z1, fat in ((0.98, 0.2, 0.44, 0.66, 0.13), (1.56, 0.78, 0.24, 0.55, 0.14), (2.12, 1.34, 0.0, 0.4, 0.15)):
        for s in (-1, 1):
            hem = [y1 + 0.05 * math.sin(k * 2.2 + y0 * 3 + s) + p.j(0.05) for k in range(n + 1)]
            puff = [1 + p.j(0.14) - 0.32 * (k in (0, n)) for k in range(n + 1)]
            g = p.group(crease=62, facet=0.3)
            P = lambda k, t: [v3(xs[k] * 0.985, y0, s * (z0 + 0.02)), v3(xs[k], y0 - (y0 - y1) * 0.3, s * (z0 + (z1 - z0) * 0.3 + fat * puff[k])), v3(xs[k] * 1.01, y0 - (y0 - y1) * 0.72, s * (z0 + (z1 - z0) * 0.72 + fat * 1.02 * puff[k])), v3(xs[k] * 1.015, hem[k], s * (z1 + fat * 0.72)), v3(xs[k], hem[k] + 0.13, s * (z1 - 0.03))][t]
            for k in range(n):
                tone = (0.022 if k % 2 else -0.016) + p.j(0.03)
                sh = lambda c: lit(c, tone) if tone > 0 else dim(c, -tone * 1.9)
                cols = [lit(hi, 0.14), hi, hay, dim(lo, 0.05), dim(lo, 0.6)]
                for t in range(4):
                    a, b = sh(C(cols[t]) if isinstance(cols[t], str) else cols[t]), sh(cols[t + 1])
                    q = [P(k, t), P(k + 1, t), P(k + 1, t + 1), P(k, t + 1)]
                    p.face(q, [a, a, b, b], g if t < 3 else None, out=(0, 0.25, s) if t < 3 else (0, -1, -s * 0.2))
            for k, o in ((0, -1), (n, 1)):                 # ends of the coat
                q = [P(k, t) for t in range(5)]
                p.face(q, [dim(hay, 0.12), dim(hay, 0.05), dim(hay, 0.1), dim(lo, 0.2), dim(lo, 0.5)], None, out=(o, 0, 0))
            wisps(p, [((xs[k] + p.j(0.08), hem[k] + 0.06, s * (z1 + fat * 0.66)), (p.j(0.3), -1, s * 0.16)) for k in range(0, n + 1)], 0.17, w=0.11)
    cap = [(-0.27, -0.1), (-0.16, 0.05), (0.0, 0.11), (0.16, 0.05), (0.27, -0.1)]
    g = p.group(crease=70, facet=0.3)
    for k in range(n):                                     # the ridge, patted down
        e0, e1 = 0.02 * math.sin(k * 1.7), 0.02 * math.sin((k + 1) * 1.7)
        c = p.tone(hi, 0.09)
        for (za, ya), (zb, yb) in zip(cap, cap[1:]):
            p.face([(xs[k], 2.1 + ya + e0, za), (xs[k + 1], 2.1 + ya + e1, za), (xs[k + 1], 2.1 + yb + e1, zb), (xs[k], 2.1 + yb + e0, zb)], [dim(c, 0.14 if ya < 0 else 0), dim(c, 0.14 if ya < 0 else 0), lit(c, 0.12), lit(c, 0.12)], g, out=(0, 1, 0))
    for o, k in ((-1, 0), (1, n)):
        p.face([(xs[k], 2.1 + y, z) for z, y in cap], dim(hay, 0.1), None, out=(o, 0, 0))
    wisps(p, [((p.j(1.25), 2.15, p.j(0.16)), (p.j(1), 0.55, p.j(1))) for _ in range(12)], 0.2)


@piece("winter", 41, **AIR, ao=0.5, reach=0.6)
def hayLoft(p):
    """The same hay under the floor of the watchtower, out of everybody's reach. Everything above 2.2 m."""
    with p.at(0, 0, -0.17, s=(1, 1, 0.8)):                 # pushed to the back: the Farmer's head comes up the ladder in front
        for z in (-0.72, 0.0, 0.72):
            cane(p, (-1.26, 2.33, z), (1.26, 2.33, z), 0.036, 0.032, BAMBOO)
        lo, hay, hi = C("hay_dark"), C("hay"), C("hay_light")
        with p.at(0, 0, 0, s=(1.07, 1, 1.0)):
            prof = [(0.0, 2.38), (0.8, 2.36), (0.98, 2.42), (1.04, 2.56), (1.0, 2.66), (1.07, 2.6), (1.02, 2.72), (0.86, 2.84)]
            thatch(p, 18, prof, [dim(lo, 0.5), dim(lo, 0.35), dim(hay, 0.12), (lit(hay, 0.05), lit(hay, 0.05)), (dim(lo, 0.2), dim(lo, 0.2)), (hay, lit(hi, 0.1)), hi, hay], boxy(5), (2, 5), sway=0.035)
        spots = []
        for k in range(40):
            a = TAU * (k + 0.5 + p.j(0.3)) / 40
            f = boxy(5)(a)
            spots.append(((math.sin(a) * 1.0 * f, 2.47 + p.j(0.03), math.cos(a) * 0.95 * f), (math.sin(a) * 0.35 + p.j(0.2), -1, math.cos(a) * 0.35 + p.j(0.2))))
        wisps(p, spots, 0.165, w=0.12)
        wisps(p, [((math.sin(a) * 1.08 * boxy(5)(a), 2.66, math.cos(a) * 1.0 * boxy(5)(a)), (math.sin(a), 0.1 + p.j(0.5), math.cos(a))) for a in (TAU * (k + p.j(0.3)) / 14 for k in range(14))], 0.2, w=0.08)


@piece("winter", 67, **AIR, ao=0.5, reach=0.4)
def hayBundle(p):
    """A whole week of hay on one hook, 1.35 from the nail to the last stalk. It was to go up on Friday."""
    lo, hay, hi = C("hay_dark"), C("hay"), C("hay_light")
    with p.at(0, -1.2, 0):
        prof = [(0.0, 0.06), (0.3, 0.03), (0.5, 0.2), (0.57, 0.44), (0.47, 0.6), (0.53, 0.56), (0.49, 0.74), (0.26, 0.92), (0.1, 1.0), (0.15, 1.1)]
        thatch(p, 13, prof, [dim(lo, 0.5), dim(lo, 0.4), dim(hay, 0.15), (lit(hay, 0.06), dim(lo, 0.1)), (dim(lo, 0.35), dim(lo, 0.35)), (lo, lit(hi, 0.1)), hi, lit(hi, 0.06), dim(hay, 0.2), hi], lambda a: 1.0, (5,), sway=0.035)
        for t in (0, TAU / 4):                             # tied crosswise
            pts = [v3(math.sin(a) * 0.585 * (1.0 if y < 0.6 else 0.86), y, 0) for a, y in ((0.35, 0.02), (1.0, 0.16), (1.57, 0.42), (1.4, 0.72), (0.55, 0.93), (0.1, 1.02))]
            for s in (-1, 1):
                with p.at(ry=t):
                    p.sweep([q * (s, 1, 1) for q in pts], [(-0.022, -0.012), (0.022, -0.012), (0.022, 0.016), (-0.022, 0.016)], ROPE, tags=[0] * 4, caps=(None, None), up=(0, 0, 1))
        p.log((0, 0.98, 0), (0, 1.2, 0), 0.02, 0.02, ROPE, n=4, caps=(None, None))
        wisps(p, [((math.sin(a) * 0.5, 0.25 + p.j(0.15), math.cos(a) * 0.5), (math.sin(a), -0.9 + p.j(0.5), math.cos(a))) for a in (TAU * (k + p.j(0.3)) / 15 for k in range(15))], 0.19, w=0.09)
        wisps(p, [((math.sin(a) * 0.3, 0.07, math.cos(a) * 0.3), (math.sin(a) * 0.3, -1, math.cos(a) * 0.3)) for a in (TAU * k / 7 for k in range(7))], 0.17, w=0.1)


# ------------------------------------------------------------------ spring
def cake(p, c, ry, s=1.0):
    """Sticky rice in leaves, square, tied twice each way."""
    g = p.tone(mix("leaf_dark", "leaf", 0.35), 0.1, 0.01)
    with p.at(*c, ry=ry, s=s):
        p.box((0, 0.05, 0), (0.24, 0.1, 0.24), 0.018, g, ecol=lit(g, 0.16), omit="y")
        t = lit("hay_light", 0.3)
        for k in (-0.045, 0.045):
            for a, b in (((-0.122, k), (0.122, k)), ((k, -0.122), (k, 0.122))):
                q = v3(b[0] - a[0], 0, b[1] - a[1])
                e = unit(v3(-q[2], 0, q[0])) * 0.008
                A, B = v3(a[0], 0.104, a[1]), v3(b[0], 0.104, b[1])
                p.face([A - e, A + e, B + e, B - e], t, None, out=(0, 1, 0))
                for Q, o in ((A, -q), (B, q)):
                    p.face([Q - e, Q + e, Q + e - v3(0, 0.09, 0), Q - e - v3(0, 0.09, 0)], dim(t, 0.2), None, out=o)


LOGS = tuple((TAU * (k + 0.5) / 7 + e, l) for k, (e, l) in enumerate(((0.1, 0.95), (-0.12, 0.8), (0.05, 1.02), (0.15, 0.86), (-0.08, 0.98), (0.1, 0.84), (-0.1, 0.92))))


@piece("spring", 43, dust=0.16, reach=0.6, dust_h=0.15)
def cakePot(p):
    """Fourteen hours on a wood fire, and somebody has to stay up with it. Pot at the origin, the finished ones to the right."""
    bed = mix(CHAR, ASH, 0.35)
    p.lathe([(0.86, 0.0), (0.62, 0.035), (0.3, 0.05), (0, 0.05)], 14, [mix(bed, "mud", 0.5), bed, dim(bed, 0.3), dim(bed, 0.4)], crease=80, radial=lambda k, i: 1 + 0.09 * math.sin(k * 2.7 + i))
    for k in range(3):                                     # three stones, as since the beginning of cooking
        a = TAU * k / 3 + 0.5
        c = mix("stone", CHAR, 0.3)
        with p.at(math.sin(a) * 0.4, 0, math.cos(a) * 0.4, ry=a):
            p.box((0, 0.17, 0), (0.26, 0.34, 0.2), 0.05, p.tone(c, 0.1), omit="y")
    for a, l in LOGS:
        o = v3(math.sin(a), 0, math.cos(a))
        c = p.tone(mix("wood_dark", "wood", 0.4), 0.14)
        i0, e0 = o * 0.2 + v3(0, 0.13, 0), o * (0.2 + l * 0.85) + v3(0, 0.065, 0)
        m = i0 + (e0 - i0) * 0.4
        p.log(i0, m, 0.055, 0.062, [dim(CHAR, 0.2), mix(CHAR, c, 0.25)], n=6, caps=("flat", None), ends=CHAR)
        p.log(m, e0, 0.062, 0.064, [mix(CHAR, c, 0.35), c], n=6, caps=(None, "flat"), ends=lit("wood_light", 0.2))
    m, soot = C("metal"), mix(CHAR, "metal_dark", 0.15)
    with p.at(0, 0.33, 0):
        prof = [(0.0, 0.0), (0.4, 0.01), (0.46, 0.08), (0.475, 0.34), (0.465, 0.74), (0.5, 0.76), (0.5, 0.8), (0.455, 0.8), (0.44, 0.7), (0, 0.7)]
        run = lambda k, i: (1.0, (0.06 * math.sin(k * 2.1) + 0.035 * math.sin(k * 3.7)) if i == 3 else 0)
        p.lathe(prof, 18, [dim(soot, 0.4), dim(soot, 0.2), soot, (mix(soot, m, 0.35), mix(m, soot, 0.5)), lit(m, 0.16), lit(m, 0.4), lit(m, 0.5), lit(m, 0.2), dim(m, 0.35), mix("leaf_dark", "metal_dark", 0.4)], crease=44, radial=run)
        p.lathe([(0.474, 0.56), (0.488, 0.575), (0.472, 0.6)], 18, [dim(m, 0.1), lit(m, 0.4), dim(m, 0.05)], crease=80)
        for s in (-1, 1):                                  # handles
            pts = [v3(s * 0.465, 0.52, -0.11), v3(s * 0.58, 0.53, -0.09), v3(s * 0.58, 0.53, 0.09), v3(s * 0.465, 0.52, 0.11)]
            p.sweep(pts, ngon(0.02, 5), dim(m, 0.15), tags=[0] * 5, caps=(None, None))
        with p.at(-0.05, 0.84, -0.03, rz=0.1, rx=-0.05):   # the lid does not fit, which is the point
            p.lathe([(0.5, 0.0), (0.505, 0.03), (0.3, 0.105), (0.0, 0.13)], 18, [dim(m, 0.25), lit(m, 0.45), lit(m, 0.18), lit(m, 0.28)], crease=40)
            p.lathe([(0.5, 0.0), (0.0, 0.03)], 9, [dim(m, 0.5), dim(m, 0.6)])
            p.log((-0.07, 0.17, 0), (0.07, 0.17, 0), 0.025, 0.025, C("wood_dark"), n=5)
            for s in (-1, 1):
                p.log((s * 0.06, 0.115, 0), (s * 0.06, 0.17, 0), 0.015, 0.015, dim(m, 0.3), n=4, caps=(None, None))
    # Bench with a tray of finished ones
    w = mix("wood", OLD, 0.25)
    with p.at(1.5, 0, 0.1, ry=-0.16):
        for k in range(3):
            p.box((0, 0.405, (k - 1) * 0.215), (1.12 + p.j(0.02), 0.05, 0.205), 0.014, p.tone(w, 0.09))
        for s in (-1, 1):
            p.box((s * 0.45, 0.19, 0), (0.07, 0.38, 0.54), 0.018, p.tone(w, 0.07), omit="yY")
        bar(p, (-0.42, 0.17, 0), (0.42, 0.17, 0), 0.05, 0.1, p.tone(w, 0.07))
        b = C("hay")
        with p.at(-0.1, 0.43, 0):
            p.lathe([(0.3, 0), (0.37, 0.05), (0.35, 0.055), (0.31, 0.025), (0, 0.025)], 14, [dim(b, 0.3), lit(b, 0.3), lit(b, 0.1), dim(b, 0.15), b], crease=50, seg=lambda k: (lambda c: c if k % 2 else dim(c, 0.12)))
        for x, y, z, r in ((-0.235, 0.455, 0.125, 0.1), (0.03, 0.455, 0.13, -0.08), (-0.23, 0.455, -0.13, -0.05), (0.03, 0.455, -0.125, 0.12), (-0.1, 0.557, 0.02, 0.5), (0.41, 0.43, -0.03, 0.7)):
            cake(p, (x, y, z), r)
    # Firewood for the rest of the night
    with p.at(-1.35, 0, -0.1, ry=0.3):
        for k, (x, y) in enumerate(((-0.26, 0.08), (-0.09, 0.085), (0.09, 0.08), (0.26, 0.082), (-0.17, 0.225), (0.01, 0.23), (0.18, 0.222), (-0.08, 0.365), (0.1, 0.36))):
            c = p.tone(mix("wood_dark", "wood", 0.45), 0.12)
            p.log((x, y, -0.42 + p.j(0.04)), (x + p.j(0.02), y, 0.42 + p.j(0.04)), 0.082, 0.078, c, n=6, ends=p.tone(lit("wood_light", 0.14), 0.07), phase=p.j(0.5))


@piece("spring", 43, **AIR, ao=0, grain=0.0)
def cakePotLit(p):
    """Embers, and the inner ends of the logs."""
    hot, warm = C("#FFB43A"), C("#E8541A")
    ring = lambda r, y, o: [v3(math.sin(TAU * (k + o) / 9) * r * (1 + p.j(0.22)), y, math.cos(TAU * (k + o) / 9) * r * (1 + p.j(0.22))) for k in range(9)]
    A, B = ring(0.36, 0.056, 0), ring(0.19, 0.075, 0.5)
    for k in range(9):
        j = (k + 1) % 9
        p.face([A[k], A[j], B[k]], [warm, warm, hot], None, out=(0, 1, 0))
        p.face([B[k], A[j], B[j]], [hot, warm, hot], None, out=(0, 1, 0))
        p.face([B[k], B[j], (0, 0.09, 0)], [hot, hot, lit(hot, 0.3)], None, out=(0, 1, 0))
    for a, l in LOGS:
        o = v3(math.sin(a), 0, math.cos(a))
        s = v3(o[2], 0, -o[0])
        q = o * 0.235 + v3(0, 0.19, 0)
        p.face([q - s * 0.03, q + s * 0.03, q + o * 0.17 - v3(0, 0.008, 0)], [hot, hot, warm], None, out=(0, 1, 0))


@piece("spring", 47, dust=0.24, reach=0.6)
def stand(p):
    """The flower seller's table: red cloth, two vases, a parasol. What is for sale comes separately."""
    w = mix("wood", OLD, 0.2)
    for sx in (-1, 1):
        for sz in (-1, 1):
            post(p, (sx * 1.2, 0, sz * 0.34), (sx * 1.2, 0.74, sz * 0.34), 0.09, p.tone(w, 0.06), cap=None)
    p.box((0, 0.76, 0), (2.7, 0.06, 0.92), 0.016, p.tone(w, 0.05))
    red, gold = C("#B93A2E"), C("cart_yellow")
    n = 10
    for s in (1, -1):                                      # cloth, in the folds it was stored in
        g = p.group(crease=75)
        X = [-1.33 + 2.66 * k / n for k in range(n + 1)]
        z = lambda k, t: s * (0.475 + 0.028 * t * (1 if k % 2 else -1))
        yb = [0.24 + 0.02 * math.sin(k * 1.9) for k in range(n + 1)]
        for k in range(n):
            c = lit(red, 0.06) if k % 2 else dim(red, 0.12)
            f = lambda j, y, t: v3(X[j], y, z(j, t))
            p.face([f(k, 0.795, 0), f(k + 1, 0.795, 0), f(k + 1, yb[k + 1] + 0.07, 1), f(k, yb[k] + 0.07, 1)], [lit(c, 0.12), lit(c, 0.12), c, c], g, out=(0, 0, s))
            e = lit(gold, 0.1) if k % 2 else dim(gold, 0.12)
            p.face([f(k, yb[k] + 0.07, 1), f(k + 1, yb[k + 1] + 0.07, 1), f(k + 1, yb[k + 1], 1), f(k, yb[k], 1)], e, None, out=(0, 0, s))
        p.face([(X[0], 0.795, s * 0.475), (X[-1], 0.795, s * 0.475), (X[-1], 0.797, 0), (X[0], 0.797, 0)], [lit(red, 0.12)] * 2 + [red] * 2, None, out=(0, 1, 0))
    for s in (-1, 1):
        p.face([(s * 1.345, 0.795, -0.46), (s * 1.345, 0.795, 0.46), (s * 1.345, 0.34, 0.47), (s * 1.345, 0.34, -0.47)], [lit(red, 0.05)] * 2 + [dim(red, 0.12)] * 2, None, out=(s, 0, 0))
        b = C("white")
        blue = C("denim")
        with p.at(s * 0.78, 0.797, 0.02):                  # two vases, blue on white
            p.lathe([(0.1, 0), (0.165, 0.12), (0.15, 0.25), (0.08, 0.36), (0.075, 0.42), (0.105, 0.47), (0.085, 0.47), (0.06, 0.38)], 10, [dim(b, 0.25), (b, blue), (blue, lit(b, 0.1)), b, (b, blue), lit(blue, 0.15), dim(b, 0.2), dim(b, 0.6)], crease=55)
    # Price board. It says nothing, because the price depends.
    with p.at(0.0, 0.8, 0.3, rx=-0.2):
        p.box((0, 0.13, 0), (0.42, 0.24, 0.03), 0.008, C("cream"), ecol=C("barn_red"))
    # Parasol
    p.log((0, 0.8, -0.3), (0.06, 2.62, -0.3), 0.032, 0.026, C("wood_light"), n=6, caps=(None, None))
    with p.at(0.06, 2.1, -0.3, rz=-0.05, rx=0.1):
        m = 12
        cols = (C("#C9473A"), lit("cream", 0.08))
        for k in range(m):
            a0, a1 = TAU * k / m, TAU * (k + 1) / m
            c = p.tone(cols[k % 2], 0.04, 0.01)
            P = lambda a, r, y: v3(math.sin(a) * r, y, math.cos(a) * r)
            g = p.group(crease=50)
            p.face([P(a0, 1.42, 0), P(a1, 1.42, 0), P(a1, 0.7, 0.36), P(a0, 0.7, 0.36)], [c, c, lit(c, 0.08), lit(c, 0.08)], g, out=P((a0 + a1) / 2, 1, 1.2))
            p.face([P(a0, 0.7, 0.36), P(a1, 0.7, 0.36), (0, 0.54, 0)], lit(c, 0.12), g, out=(0, 1, 0))
            p.face([P(a0, 1.42, 0), P(a1, 1.42, 0), P((a0 + a1) / 2, 1.43, -0.17)], dim(c, 0.08), None, out=P((a0 + a1) / 2, 1, 0))
            p.face([P(a0, 1.41, 0), P(a1, 1.41, 0), P((a0 + a1) / 2, 1.42, -0.17)], dim(c, 0.3), None, out=-P((a0 + a1) / 2, 1, 0))
            p.face([P(a0, 1.41, -0.004), P(a1, 1.41, -0.004), (0, 0.5, 0)], dim(c, 0.36), None, out=(0, -1, 0))
        p.log((0, 0.5, 0), (0, 0.62, 0), 0.035, 0.02, C("wood"), n=6)


PETALS = ("#E8859E", "#F0A5B5", "#DD6C8C", "#F4BBC6")


@piece("spring", 53, **AIR, ao=0.35, reach=0.2)
def peach(p):
    """Branches in flower, 1.35 high from where somebody ties them on."""
    bark = mix("wood_dark", "barn_dark", 0.45)
    twigs, tips = [], []

    def grow(a, d, l, r, depth):
        b = a + unit(d) * l * 0.5 + v3(p.j(0.03), 0, p.j(0.03))
        e = b + unit(unit(d) + v3(p.j(0.3), 0.22, p.j(0.3))) * l * 0.5
        twigs.append((a, b, e, r))
        if depth == 2:
            tips.extend(((b + e) / 2, e) if l > 0.2 else (e,))
            return
        k = 5 if depth == 0 else 3
        ph = p.rng.random() * TAU
        for i in range(k):
            t = ph + TAU * i / k + p.j(0.3)
            o = v3(math.sin(t), 0, math.cos(t))
            at = (b, e, a + (b - a) * 0.7)[i % 3] if depth else (e, b, e, b, e)[i]
            grow(at, unit(d) * 0.9 + o * (0.85 if depth else 0.72) + v3(0, 0.25, 0), l * (0.72 if depth else 0.95) * (1 + p.j(0.16)), r * 0.55, depth + 1)
    grow(v3(0, -0.06, 0), v3(0.05, 1, 0.02), 0.44, 0.03, 0)
    for a, b, e, r in twigs:
        c = p.tone(bark, 0.08)
        if r > 0.012:
            p.log(a, b, r, r * 0.8, [c, lit(c, 0.05)], n=4, caps=(None, None))
            p.log(b, e, r * 0.8, r * 0.5, [lit(c, 0.05), lit(c, 0.12)], n=3, caps=(None, None))
        else:
            p.log(a, e, r, r * 0.45, [c, lit(c, 0.12)], n=3, caps=(None, None))

    def bloom(q, d, s):
        d = unit(d)
        u = unit(np.cross(d, v3(0.3, 1, 0.2)))
        w = np.cross(d, u)
        c = p.tone(p.rng.choice(PETALS), 0.05, 0.01)
        ph = p.rng.random() * TAU
        P = [q + (u * math.cos(ph + TAU * i / 5) + w * math.sin(ph + TAU * i / 5)) * s + d * s * 0.42 for i in range(5)]
        for i in range(5):
            p.face([P[i], P[(i + 1) % 5], q + d * s * 0.16], [lit(c, 0.22), lit(c, 0.22), mix(c, "#B83A5E", 0.55)], None, out=d, shade=unit(d + v3(0, 0.5, 0)))
        p.face(P, dim(c, 0.12), None, out=-d, shade=unit(-d + v3(0, 0.6, 0)))
    for q in tips:
        d = v3(p.j(1), 0.35 + p.j(0.5), p.j(1))
        bloom(q, d, 0.062 + p.j(0.012))
        if p.rng.random() < 0.62:
            bloom(q + v3(p.j(0.08), -0.05 + p.j(0.05), p.j(0.08)), v3(-d[0], 0.2, -d[2]), 0.055 + p.j(0.012))
    for a, b, e, r in twigs[1:]:
        if p.rng.random() < 0.5:
            bloom(b + v3(p.j(0.02), 0.01, p.j(0.02)), v3(p.j(1), 0.4, p.j(1)), 0.055)
        if p.rng.random() < 0.55:
            c = p.tone("leaf_light", 0.08, 0.01)
            p.tent(e, e + unit(v3(p.j(1), 0.8, p.j(1))) * 0.11, 0.032, c, lit(c, 0.2))


@piece("spring", 59, dust=0.1, reach=0.35, dust_h=0.1)
def kumquat(p):
    """A small tree with more fruit than leaves, in its good pot. 1.1 high."""
    b, blue = C("white"), C("denim")
    p.lathe([(0.125, 0), (0.18, 0.11), (0.205, 0.22), (0.225, 0.225), (0.225, 0.265), (0.19, 0.265), (0.18, 0.225), (0, 0.235)], 12, [dim(b, 0.3), (b, blue), (lit(blue, 0.06), lit(b, 0.05)), lit(b, 0.2), lit(b, 0.3), dim(b, 0.25), dim("mud", 0.3), C("mud")], crease=48)
    strip(p, (-0.075, 0.13, 0.192), (0.075, 0.13, 0.192), (0, 0.15, 1), 0.13, 0.012, C("#C9402F"), bevel=0.006)         # red paper, for luck
    p.log((0, 0.22, 0), (0.015, 0.46, 0), 0.027, 0.022, C("wood_dark"), n=5, caps=(None, None))
    # Round, not pointed: the pointed kind belongs to another feast, in another country.
    balls = [(0, 0.6, 0, 0.3, 0.2, 0.3), (0.02, 0.8, 0.01, 0.27, 0.22, 0.27)]
    V, F = blob(spheres(balls, 0.07), (-0.4, 0.3, -0.4), (0.4, 1.2, 0.4), 0.05, 96)
    leafy(p, V, F, 0.62, y0=0.35, facet=0.5, seed=3, dark="leaf", mid=mix("leaf", "leaf_light", 0.5), light="leaf_light")
    V = np.asarray(V, float)
    N = [unit(v3(v[0], (v[1] - 0.7) * 0.5, v[2])) for v in V]
    for k in range(18):
        i = p.rng.randrange(len(V))
        p.leaf(V[i], N[i] + v3(p.j(0.6), 0.25, p.j(0.6)), N[i] + v3(0, 0.6, 0), 0.11, 0.08, p.tone("leaf_light", 0.1, 0.01), curl=0.1)
    used = []
    for _ in range(400):
        i = p.rng.randrange(len(V))
        q = V[i] + N[i] * 0.018
        if len(used) >= 34 or any(np.linalg.norm(q - u) < 0.1 for u in used):
            continue
        used.append(q)
        c = p.tone(mix("orange", "#F2A02C", 0.55 + 0.4 * p.rng.random()), 0.06)
        r = 0.05 + p.j(0.006)
        with p.at(*q, ry=p.rng.random() * TAU):
            p.lathe([(0, -r * 1.15), (r, 0), (0, r * 1.15)], 4, [dim(c, 0.3), c, lit(c, 0.35)], crease=140)


# ------------------------------------------------------------------ entry point
def main():
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    kit2.PIECES.update(PIECES)
    reset()
    if args and args[0] in ("look", "line"):
        px = int(args[2]) if len(args) > 2 else (420 if args[0] == "look" else 60)
        (kit2.look if args[0] == "look" else kit2.line)(args[1], px, args[3:] or [n for n in PIECES if not n.endswith("Lit") and n != "cord"])
        return
    for season, names in FILES.items():
        reset()
        total = 0
        for name in names:
            p, _ = kit2.grab(name)
            total += p.tris()
            print(f"{name:14s} {p.tris():5d} tris")
        out = os.path.join(os.path.dirname(HERE), "public", "models", f"{season}.glb")
        export(out, os.path.join(bpy.app.tempdir, f"{season}.blend"))
        print(f"{season}.glb", total, "tris", os.path.getsize(out))


if __name__ == "__main__":
    main()
