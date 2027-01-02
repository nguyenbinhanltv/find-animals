"""What people put out for the season -> public/models/summer.glb, autumn.glb, winter.glb, spring.glb.

Build: blender -b --factory-startup --python blender/seasons_props.py
Look:  ... -- look out.png [px] [names...]        contact sheet, 3/4 front and back; kit pieces may join by name
       ... -- line out.png [px per metre] [names...]   on one meadow, true to scale
Modelled in game axes; see hard.py and kit2.py. Where things stand is the business of src/client/scene/season-props.ts.
A node whose name ends in `Lit` shines by itself: a candle in a pumpkin, a lamp, embers. It is a node of its own
because the client has to know which paint to light, and paint cannot tell.
"""
import json, math, os, struct, sys
import bpy
import numpy as np

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import kit  # noqa: E402
import kit2  # noqa: E402
from hard import C, TAU, dim, export, lit, mix, ngon, noise3, reset, unit, v3  # noqa: E402
from kit import OLD  # noqa: E402
from kit2 import ROPE, bar, boxy  # noqa: E402

PIECES, FILES = {}, {}


def piece(season, seed=1, **build):
    def deco(fn):
        PIECES[fn.__name__] = (fn, seed, build)
        FILES.setdefault(season, []).append(fn.__name__)
        return fn
    return deco


# ------------------------------------------------------------------ shared parts
CHAR, ASH = mix("ink", "stone_dark", 0.12), mix("stone", "metal", 0.4)
IRON, HEWN = C("metal_dark"), mix("wood", OLD, 0.35)
AIR = dict(dust=0, ground=False)                 # for whatever never touches the ground
OWN = dict(ao=0, tint=0)                         # shade is painted by hand: then corners that meet are one corner, and the file is half the size
HOT, WARM, GLOW = C("#FFB43A"), C("#E8541A"), C("#FFD668")
clamp01 = lambda x: max(0.0, min(1.0, x))


def turn(p, rings, n, paint, bend=None, crease=70, phase=0.0):
    """Like lathe(), but every corner has one paint. rings: (r, y), outside bottom up; paint(i, k, q) -> colour; bend(i, a) -> (factor, dy)."""
    g, A = p.group(crease), [phase + TAU * k / n for k in range(n)]
    P = [[(lambda f: v3(r * f[0] * math.sin(a), y + f[1], r * f[0] * math.cos(a)))(bend(i, a) if bend else (1, 0)) for a in A] for i, (r, y) in enumerate(rings)]
    K = [[paint(i, k, P[i][k]) for k in range(n)] for i in range(len(rings))]
    K = [[C(c) if isinstance(c, str) else c for c in row] for row in K]
    for i, row in enumerate(K):                            # a pole is one corner, whoever asks
        if rings[i][0] < 1e-6:
            K[i] = [row[0]] * n
    with p.effects(**OWN):
        for i in range(len(rings) - 1):
            dr, dy = rings[i + 1][0] - rings[i][0], rings[i + 1][1] - rings[i][1]
            for k in range(n):
                j, a = (k + 1) % n, A[k] + math.pi / n
                p.face([P[i][k], P[i][j], P[i + 1][j], P[i + 1][k]], [K[i][k], K[i][j], K[i + 1][j], K[i + 1][k]], g, out=(dy * math.sin(a), -dr, dy * math.cos(a)))
    return P


def spike(p, a, tip, w, col, tipcol=None, side=None):
    """tent() on four corners. side: which way it is broad."""
    a, tip = v3(*a), v3(*tip)
    d = unit(tip - a)
    s = unit(np.cross(d, (0, 1, 0) if abs(d[1]) < 0.9 else (1, 0, 0))) if side is None else unit(v3(*side))
    o = np.cross(s, d)
    col = C(col) if isinstance(col, str) else col
    tipcol = lit(col, 0.3) if tipcol is None else tipcol
    q = [a - s * w / 2 - o * w * 0.16, a + s * w / 2 - o * w * 0.16, a + o * w * 0.3]
    g = p.group()
    with p.effects(**OWN, ghost=True):
        for k in range(3):
            p.face([q[k], q[(k + 1) % 3], tip], [col, col, tipcol], g, away=a * 0.6 + tip * 0.4)


def spindle(p, a, b, r, col, tip=None, n=4, at=0.35):
    """Thick where it matters: an ear of wheat, a cob, a lemon."""
    a, b = v3(*a), v3(*b)
    d = unit(b - a)
    u = unit(np.cross(d, (0, 1, 0) if abs(d[1]) < 0.9 else (1, 0, 0)))
    w = np.cross(d, u)
    col = C(col) if isinstance(col, str) else col
    tip = lit(col, 0.3) if tip is None else tip
    M = [a + (b - a) * at + (u * math.cos(TAU * k / n) + w * math.sin(TAU * k / n)) * r for k in range(n)]
    g = p.group()
    with p.effects(**OWN, ghost=True):
        for k in range(n):
            j = (k + 1) % n
            m = (a + b) / 2
            p.face([a, M[k], M[j]], [dim(col, 0.3), col, col], g, away=m)
            p.face([b, M[k], M[j]], [tip, col, col], g, away=m)


def tube(p, pts, r, col, n=5, caps=(None, None), scale=None, ends=None):
    """A bent stick, a wire, a stem."""
    with p.effects(**OWN):
        d = v3(*pts[-1]) - v3(*pts[0])
        p.sweep(pts, ngon(r, n), col, tags=[0] * n, caps=caps, scale=scale, cap_col=ends, up=(0, 0, 1) if abs(unit(d)[1]) > 0.8 else (0, 1, 0))


def plank(p, c, s, col, omit="", r=(0, 0, 0)):
    """A box without manners: no chamfers, but a lighter upper edge. omit as in box()."""
    col = C(col) if isinstance(col, str) else col
    h = v3(*s) / 2
    with p.at(*c, *r):
        for a in range(3):
            for sg in (-1, 1):
                if "XxYyZz"[a * 2 + (0 if sg > 0 else 1)] in omit:
                    continue
                t1, t2 = (a + 1) % 3, (a + 2) % 3
                q = [np.zeros(3) for _ in range(4)]
                for k, (s1, s2) in enumerate(((-1, -1), (1, -1), (1, 1), (-1, 1))):
                    q[k][a], q[k][t1], q[k][t2] = sg * h[a], s1 * h[t1], s2 * h[t2]
                p.face(q, [lit(col, 0.1) if v[1] > 0 else dim(col, 0.1) for v in q] if a != 1 else lit(col, 0.12) if sg > 0 else dim(col, 0.3), None, away=(0, 0, 0))


def hewn(p, a, b, r0, r1, col=HEWN, n=6, caps=(None, "flat")):
    """A pole somebody took the bark off, with an axe and in a hurry."""
    a, b = v3(*a), v3(*b)
    c = p.tone(col, 0.06)
    m = a + (b - a) * 0.5 + v3(p.j(0.3), 0, p.j(0.3)) * r0
    with p.effects(tint=0):
        p.sweep([a, m, b], ngon(r0, n, 0.3), [dim(c, 0.16), lit(c, 0.06), c], tags=[0] * n, caps=caps, up=(0, 0, 1) if abs(unit(b - a)[1]) > 0.8 else (0, 1, 0), scale=[1, (1 + r1 / r0) / 2, r1 / r0], cap_col=lit("wood_light", 0.28), crease=50, facet=0.3)


def split(p, a, b, r, col=None, phase=None):
    """A quarter of a log: bark on the back, pale where the axe went."""
    a, b = v3(*a), v3(*b)
    bark, cut = p.tone(mix("wood_dark", "wood_grey", 0.2) if col is None else col, 0.1), p.tone(lit("wood_light", 0.1), 0.08)
    d = unit(b - a)
    u = unit(np.cross(d, (0, 1, 0) if abs(d[1]) < 0.9 else (1, 0, 0)))
    w = np.cross(u, d)
    f = p.rng.random() * TAU if phase is None else phase
    o = [(u * math.cos(f + t) + w * math.sin(f + t)) * r * k for t, k in ((0, 1.05), (1.0, 0.95), (2.0, 1.0), (4.15, 0.8))]
    for i in range(4):
        j = (i + 1) % 4
        c = bark if i < 2 else cut
        p.face([a + o[i], a + o[j], b + o[j], b + o[i]], [dim(c, 0.08), dim(c, 0.08), lit(c, 0.05), lit(c, 0.05)], None, away=(a + b) / 2)
    for q, s in ((a, -1), (b, 1)):
        p.face([q + x for x in o], lit(cut, 0.12), None, out=d * s)


def wisps(p, spots, size, w=0.07, cols=("hay_light", "straw", "hay", "hay_dark")):
    """Loose ends. spots: (point, direction)."""
    for q, d in spots:
        c = p.tone(p.rng.choice(cols), 0.07)
        spike(p, q, v3(*q) + unit(v3(*d)) * size * (0.65 + 0.7 * p.rng.random()), w, c, lit(c, 0.28))


def staves(p, prof, n, cols, hoops=(), hoop=IRON, seam=0.16):
    """A barrel or a tub: boards side by side, each with a shaded edge. prof: (r, y) over the rim and in."""
    for k in range(n):
        g, c = p.group(50), p.tone(cols, 0.12, 0.03)
        at = lambda a, i: v3(math.sin(a) * prof[i][0], prof[i][1], math.cos(a) * prof[i][0])
        a0, a1 = TAU * k / n, TAU * (k + 1) / n
        top = max(range(len(prof)), key=lambda i: prof[i][1])
        with p.effects(**OWN):
            for i in range(len(prof) - 1):
                tone = lambda i: dim(c, 0.34) if i == 0 else lit(c, 0.3) if i in (top, top + 1) else dim(c, 0.55) if i > top + 1 else c
                lo, hi = tone(i), tone(i + 1)
                p.face([at(a0, i), at(a1, i), at(a1, i + 1), at(a0, i + 1)], [dim(lo, seam), lit(lo, 0.05), lit(hi, 0.05), dim(hi, seam)], g, out=(lambda m, dr, dy: (dy * math.sin(m), -dr, dy * math.cos(m)))((a0 + a1) / 2, prof[i + 1][0] - prof[i][0], prof[i + 1][1] - prof[i][1]))
    R = lambda y: float(np.interp(y, [q[1] for q in prof[:top + 1]], [q[0] for q in prof[:top + 1]]))
    for y in hoops:
        h = C(hoop) if isinstance(hoop, str) else hoop
        turn(p, [(R(y) + 0.012, y), (R(y + 0.065) + 0.014, y + 0.065), (R(y + 0.07) - 0.01, y + 0.072)], n, lambda i, k, q: (dim(h, 0.15), lit(h, 0.12), lit(h, 0.4))[i], crease=40)


def embers(p, r, y, n=9):
    """A bed of something one does not step into."""
    ring = lambda q, h, o: [v3(math.sin(TAU * (k + o) / n) * q * (1 + p.j(0.2)), h, math.cos(TAU * (k + o) / n) * q * (1 + p.j(0.2))) for k in range(n)]
    A, B, g = ring(r, y, 0), ring(r * 0.52, y + 0.02, 0.5), p.group()
    for k in range(n):
        j = (k + 1) % n
        p.face([A[k], A[j], B[k]], [WARM, WARM, HOT], g, out=(0, 1, 0))
        p.face([B[k], A[j], B[j]], [HOT, WARM, HOT], g, out=(0, 1, 0))
        p.face([B[k], B[j], (0, y + 0.035, 0)], [HOT, HOT, lit(HOT, 0.3)], g, out=(0, 1, 0))


# ------------------------------------------------------------------ summer
GREEN_HAY = mix("hay", "leaf_light", 0.3)


@piece("summer", 3, dust=0, ao=0, grain=0.1)
def hayRows(p):
    """Cut this morning, turned at noon, 4.6 x 3 in four rows, and nowhere higher than a thumb is thick: everybody walks over it."""
    n, W, gap = 11, 0.56, 0.81
    prof = ((-0.5, 0.002), (-0.26, 0.018), (0.02, 0.026), (0.27, 0.019), (0.5, 0.002))
    low, top = mix("hay_dark", "leaf", 0.3), lit(GREEN_HAY, 0.2)

    def stalk(x, z, yaw, L, y, w=0.016):
        d = v3(math.cos(yaw), 0, math.sin(yaw)) * L
        q = unit(v3(-d[2], 0, d[0])) * w
        c = lit(p.tone(p.rng.choice((GREEN_HAY, C("hay_light"), C("straw"), mix("leaf_light", "hay", 0.35), C("hay_dark"))), 0.08), 0.12)
        m = v3(x, y, z)
        p.face([m - q, m + q, m + d], [dim(c, 0.14), dim(c, 0.14), c], None, out=(0, 1, 0))
    for r in range(4):
        z0, L0, L1 = (r - 1.5) * gap, -2.12 + p.j(0.14), 2.12 + p.j(0.14)
        wave = lambda x: 0.05 * math.sin(x * 1.7 + r * 2.1) + 0.03 * math.sin(x * 4.1 + r)
        wide = [0.28 if k in (0, n) else 1 + p.j(0.14) for k in range(n + 1)]
        P = [[(lambda x: v3(x, 0.002 if k in (0, n) else h, z0 + wave(x) + t * W * wide[k]))(L0 + (L1 - L0) * k / n) for t, h in prof] for k in range(n + 1)]
        K = [[p.tone(mix(low, top, clamp01(h / 0.02)), 0.09) for _, h in prof] for k in range(n + 1)]
        g = p.group(crease=80)
        with p.effects(**OWN):
            for k in range(n):
                for i in range(len(prof) - 1):
                    p.face([P[k][i], P[k + 1][i], P[k + 1][i + 1], P[k][i + 1]], [K[k][i], K[k + 1][i], K[k + 1][i + 1], K[k][i + 1]], g, out=(0, 1, 0))
        for _ in range(54):                                # the scythe lays them all the same way, the rake does not
            x, t = L0 + (L1 - L0) * p.rng.random(), p.j(0.42)
            stalk(x, z0 + wave(x) + t * W, (1.15 if p.rng.random() < 0.7 else -0.6) + p.j(0.45) + (math.pi if p.rng.random() < 0.5 else 0), 0.17 + 0.17 * p.rng.random(), 0.028)
        for k in range(24):                                # the edges stay ragged
            x, s = L0 + (L1 - L0) * (k + 0.5) / 24 + p.j(0.06), 1 if k % 2 else -1
            stalk(x, z0 + wave(x) + s * W * 0.42, s * (1.2 + p.j(0.7)), 0.13 + 0.12 * p.rng.random(), 0.012, 0.02)
        for s, x in ((-1, L0), (1, L1)):
            for _ in range(6):
                stalk(x - s * 0.08, z0 + wave(x) + p.j(0.14), (math.pi if s < 0 else 0) + p.j(0.5), 0.16 + 0.2 * p.rng.random(), 0.01, 0.022)
    # The rake, lying where its owner remembered lunch.
    with p.at(-0.9, 0, 1.88, ry=0.1):
        c = C("wood_light")
        plank(p, (0.05, 0.013, 0), (1.8, 0.024, 0.036), c, omit="yx")
        plank(p, (0.95, 0.013, 0), (0.05, 0.026, 0.6), p.tone("wood", 0.05), omit="y")
        for k in range(8):
            z = -0.27 + 0.077 * k
            p.face([(0.97, 0.018, z - 0.012), (0.97, 0.018, z + 0.012), (1.1, 0.012, z + 0.006), (1.1, 0.012, z - 0.006)], lit("wood_light", 0.2), None, out=(0, 1, 0))


@piece("summer", 7, dust=0.2, reach=0.5)
def rainBarrel(p):
    """Rain water for whoever passes, and a tin dipper on a nail. It has been full since April."""
    w = mix("wood", "wood_grey", 0.3)
    for x in (-0.27, 0.27):
        plank(p, (x, 0.07, 0), (0.17, 0.14, 0.8), p.tone(OLD, 0.08), omit="y")
    with p.at(0, 0.14, 0):
        staves(p, [(0.36, 0), (0.425, 0.22), (0.45, 0.5), (0.425, 0.78), (0.375, 1.02), (0.335, 1.02), (0.345, 0.9)], 16, w, hoops=(0.1, 0.34, 0.66, 0.87))
        t = C("turquoise")
        turn(p, [(0.35, 0.93), (0.19, 0.932), (0, 0.932)], 16, lambda i, k, q: (dim(t, 0.35), t if k % 3 else lit("turquoise_light", 0.3), lit("turquoise_light", 0.1))[i])
        # Half a lid, and on it what one drinks from
        c = lit(OLD, 0.08)
        for k, (x0, x1) in enumerate(((-0.39, -0.24), (-0.23, -0.05))):
            f = lambda x: math.sqrt(max(0.0, 0.4 ** 2 - x * x))
            q = p.tone(c, 0.08)
            pts = [(x0, f(x0)), (x1, f(x1)), (x1, -f(x1)), (x0, -f(x0))]
            p.face([(x, 1.065, z) for x, z in pts], lit(q, 0.1), None, out=(0, 1, 0))
            for (ax, az), (bx, bz) in zip(pts, pts[1:] + pts[:1]):
                p.face([(ax, 1.065, az), (bx, 1.065, bz), (bx, 1.02, bz), (ax, 1.02, az)], dim(q, 0.18), None, out=(ax + bx - x0 - x1, 0, az + bz))
        plank(p, (-0.22, 1.082, 0), (0.3, 0.035, 0.07), p.tone("wood", 0.06), omit="y")
        # The dipper hangs over the rim by its hook: a cup as big as a fist, and a handle as long as an arm.
        tin = lit("metal", 0.3)
        with p.at(0.19, 0, 0.405, ry=0.44):
            tube(p, [(0, 1.0, -0.05), (0, 1.1, -0.02), (0, 1.07, 0.035), (0, 0.5, 0.075)], 0.016, [tin, lit(tin, 0.3), lit(tin, 0.2), dim(tin, 0.1)], n=4)
            with p.at(0, 0.36, 0.155):
                turn(p, [(0.0, 0.0), (0.085, 0.005), (0.1, 0.15), (0.088, 0.15), (0.07, 0.03), (0, 0.025)], 9, lambda i, k, q: (dim(tin, 0.4), dim(tin, 0.1), lit(tin, 0.45), lit(tin, 0.4), dim(tin, 0.45), dim(tin, 0.4))[i], crease=50)
        # A tap, for those who cannot reach, and the bucket it drips into
        brass = C("cart_shade")
        tube(p, [(-0.14, 0.2, 0.4), (-0.17, 0.2, 0.53), (-0.17, 0.13, 0.55)], 0.027, [brass, lit(brass, 0.35), dim(brass, 0.1)], n=5, caps=(None, "flat"))
        plank(p, (-0.168, 0.255, 0.51), (0.1, 0.022, 0.03), lit(brass, 0.3))
    with p.at(-0.24, 0, 0.72):
        m = C("metal")
        turn(p, [(0.135, 0), (0.185, 0.25), (0.195, 0.262), (0.17, 0.262), (0.155, 0.18)], 11, lambda i, k, q: (dim(m, 0.4), lit(m, 0.12), lit(m, 0.45), lit(m, 0.3), dim(m, 0.5))[i], crease=50)
        turn(p, [(0.16, 0.19), (0, 0.192)], 11, lambda i, k, q: (dim(t, 0.3), lit("turquoise_light", 0.2))[i])


LEMON, CUP = C("#F2C93A"), C("#F7E27A")


def lemon(p, q, r, yaw=0.0, tilt=0.15):
    d = v3(math.cos(yaw) * math.cos(tilt), math.sin(tilt), math.sin(yaw) * math.cos(tilt)) * r * 1.42
    q = v3(*q)
    c = p.tone(LEMON, 0.05, 0.01)
    spindle(p, q - d, q + d, r, c, lit(c, 0.15), n=6, at=0.5)


def canopy(p, X, prof, n, cols, drop=0.16, back=True):
    """Striped cloth over two poles and a wish. prof: (z, y) from the front hem to the back one; each stripe ends in a tongue."""
    xs = [-X + 2 * X * i / n for i in range(n + 1)]
    for i in range(n):
        c = p.tone(cols[i % len(cols)], 0.03, 0.008)
        for under in (0, 1):
            g, k = p.group(60), (dim(c, 0.3) if under else c)
            o = v3(0, -0.012 * under, 0)
            with p.effects(**OWN):
                for (za, ya), (zb, yb) in zip(prof, prof[1:]):
                    f = lambda y: dim(k, 0.12 * (1 - clamp01((y - prof[0][1]) / max(0.01, max(q[1] for q in prof) - prof[0][1]))))
                    p.face([v3(xs[i], ya, za) + o, v3(xs[i + 1], ya, za) + o, v3(xs[i + 1], yb, zb) + o, v3(xs[i], yb, zb) + o], [f(ya), f(ya), lit(f(yb), 0.06), lit(f(yb), 0.06)], g, out=(0, -1 if under else 1, 0))
                for (z, y), s in ((prof[0], 1),) + (((prof[-1], -1),) if back else ()):
                    q = [v3(xs[i], y, z), v3(xs[i + 1], y, z), v3(xs[i + 1], y - drop * 0.6, z + s * 0.025), v3((xs[i] + xs[i + 1]) / 2, y - drop, z + s * 0.03), v3(xs[i], y - drop * 0.6, z + s * 0.025)]
                    p.face([v - v3(0, 0, s * 0.01 * under) for v in q], [lit(k, 0.06)] * 2 + [dim(k, 0.05)] * 3, g, out=(0, 0, -s if under else s))


@piece("summer", 13, dust=0.24, reach=0.6)
def lemonade(p):
    """Five cents. The seller has gone to look for change. 1.9 x 0.9 x 2.45."""
    w, white = C("wood_light"), mix("white", "cream", 0.4)
    X, Z, H = 0.86, 0.3, 0.9
    for s in (1, -1):                                      # boards from somebody's old fence, painted on a Sunday
        for k in range(6):
            x = (k - 2.5) * 0.287
            c = p.tone(white if k % 2 else LEMON, 0.06, 0.01)
            p.face([(x - 0.137, 0.03, s * Z), (x + 0.137, 0.03, s * Z), (x + 0.137, H, s * Z), (x - 0.137, H, s * Z)], [dim(c, 0.18)] * 2 + [lit(c, 0.05)] * 2, None, out=(0, 0, s))
        p.face([(-X, 0.02, s * (Z - 0.02)), (X, 0.02, s * (Z - 0.02)), (X, H, s * (Z - 0.02)), (-X, H, s * (Z - 0.02))], dim(w, 0.65), None, out=(0, 0, s))
        p.face([(s * X, 0.02, -Z), (s * X, 0.02, Z), (s * X, H, Z), (s * X, H, -Z)], [dim(white, 0.2)] * 2 + [white] * 2, None, out=(s, 0, 0))
    p.box((0, H + 0.03, 0.02), (1.92, 0.06, 0.8), 0.016, lit(w, 0.05), omit="y")
    for s in (-1, 1):
        for z, y in ((0.28, 2.0), (-0.28, 2.16)):
            plank(p, (s * 0.84, (y + (H + 0.06 if z > 0 else 0)) / 2, z), (0.06, y - (H + 0.06 if z > 0 else 0), 0.06), p.tone(white, 0.04), omit="yY")
    canopy(p, 1.02, ((0.62, 1.95), (0.1, 2.2), (-0.4, 2.1)), 9, (LEMON, lit(white, 0.1)))
    # A sign without a word on it: a lemon is a lemon in any language.
    with p.at(0, 2.33, 0.1, rx=-0.06):
        plank(p, (0, 0, 0), (1.1, 0.46, 0.04), C("turquoise"), omit="y")
        p.face([(-0.5, -0.19, 0.024), (0.5, -0.19, 0.024), (0.5, 0.19, 0.024), (-0.5, 0.19, 0.024)], lit(white, 0.15), None, out=(0, 0, 1))
        for x, r in ((-0.27, 0.115), (0.08, 0.145)):
            e = [(x + math.cos(a) * r * (1.3 if abs(math.cos(a)) > 0.95 else 1.02), math.sin(a) * r * 0.86 + 0.0, 0.028) for a in (TAU * k / 10 for k in range(10))]
            p.face(e, [lit(LEMON, 0.1) if y > 0 else dim(LEMON, 0.14) for _, y, _ in e], None, out=(0, 0, 1))
            p.face([(x + 0.02, r * 0.8, 0.03), (x + 0.16, r * 0.8 + 0.07, 0.03), (x + 0.12, r * 0.8 - 0.03, 0.03)], C("leaf"), None, out=(0, 0, 1))
        half = lambda r, z: [(0.36 + math.cos(a) * r, -0.05 + math.sin(a) * r, z) for a in (math.pi * k / 8 for k in range(9))]
        p.face(half(0.125, 0.028), LEMON, None, out=(0, 0, 1))
        p.face(half(0.1, 0.031), lit(CUP, 0.5), None, out=(0, 0, 1))
        for k in range(4):
            a = math.pi * (k + 0.5) / 4
            p.face([(0.36 + math.cos(a + e) * r, -0.05 + math.sin(a + e) * r, 0.034) for e, r in ((0, 0.015), (-0.3, 0.085), (0.3, 0.085))], LEMON, None, out=(0, 0, 1))
    # What is for sale: one jug, three glasses, a bowl
    glass = mix("turquoise_light", "white", 0.65)
    with p.at(-0.3, H + 0.06, 0.16):
        turn(p, [(0.1, 0), (0.135, 0.1), (0.12, 0.24), (0.095, 0.3)], 9, lambda i, k, q: (dim(CUP, 0.12), CUP, lit(CUP, 0.3), glass)[i])
        turn(p, [(0.095, 0.3), (0.118, 0.37), (0.098, 0.365), (0.085, 0.29), (0, 0.285)], 9, lambda i, k, q: (glass, lit(glass, 0.4), glass, CUP, lit(CUP, 0.3))[i], crease=50)
        tube(p, [(0.1, 0.33, 0), (0.21, 0.31, 0), (0.2, 0.13, 0), (0.125, 0.08, 0)], 0.016, lit(glass, 0.2), n=4)
        for a in (0.5, -0.5):                              # slices that lean on the glass from inside
            q = v3(math.sin(a) * 0.136, 0.13 + a * 0.08, math.cos(a) * 0.136)
            o, s = v3(math.sin(a), 0.1, math.cos(a)), v3(math.cos(a), 0, -math.sin(a))
            p.face([q + s * math.cos(t) * 0.05 + v3(0, math.sin(t) * 0.05, 0) for t in (TAU * k / 7 for k in range(7))], lit(LEMON, 0.1), None, out=o)
    for x, z, full in ((0.02, 0.24, 1), (0.16, 0.14, 1), (0.06, 0.04, 0)):
        with p.at(x, H + 0.06, z):
            turn(p, [(0.042, 0), (0.052, 0.1), (0.056, 0.145), (0.047, 0.14), (0, 0.11 if full else 0.02)], 7, lambda i, k, q: ((dim(CUP, 0.1), CUP) if full else (dim(glass, 0.15), glass))[i] if i < 2 else lit(glass, 0.4) if i == 2 else glass if i == 3 else lit(CUP, 0.2) if full else dim(glass, 0.2), crease=60)
    with p.at(0.52, H + 0.06, 0.12):
        b = C("denim")
        turn(p, [(0.1, 0), (0.2, 0.09), (0.215, 0.1), (0.18, 0.095), (0, 0.05)], 11, lambda i, k, q: (dim(b, 0.3), lit(b, 0.1), lit(b, 0.5), b, dim(b, 0.4))[i], crease=50)
        for k, (x, y, z) in enumerate(((-0.085, 0.13, 0.05), (0.08, 0.13, 0.065), (0.0, 0.13, -0.09), (0.0, 0.215, 0.015))):
            lemon(p, (x, y, z), 0.07, k * 1.9 + 0.3)
    # More of them beside the stand, and something to sit on
    with p.at(1.3, 0, 0.16, ry=-0.2):
        c = p.tone(HEWN, 0.05)
        for s in (-1, 1):
            p.face([(s * 0.25, 0.02, -0.18), (s * 0.25, 0.02, 0.18), (s * 0.25, 0.3, 0.18), (s * 0.25, 0.3, -0.18)], dim(c, 0.1), None, out=(s, 0, 0))
            p.face([(-0.25, 0.02, s * 0.17), (0.25, 0.02, s * 0.17), (0.25, 0.3, s * 0.17), (-0.25, 0.3, s * 0.17)], dim(c, 0.7), None, out=(0, 0, s))
            for y in (0.09, 0.24):
                plank(p, (0, y, s * 0.185), (0.54, 0.11, 0.024), p.tone(HEWN, 0.08), omit="z" if s > 0 else "Z")
        p.face([(-0.25, 0.25, -0.18), (0.25, 0.25, -0.18), (0.25, 0.25, 0.18), (-0.25, 0.25, 0.18)], dim(LEMON, 0.5), None, out=(0, 1, 0))
        for k, (x, z) in enumerate(((-0.17, 0.08), (0.0, 0.09), (0.17, 0.07), (-0.15, -0.08), (0.02, -0.07), (0.17, -0.09), (-0.07, 0.01), (0.1, 0.0))):
            lemon(p, (x, 0.29 if k < 6 else 0.375, z), 0.082, k * 2.3, 0.2)


# ------------------------------------------------------------------ autumn
def clip(poly, piece):
    """What of a polygon lies inside a convex piece, seen from the front."""
    for (ax, ay), (bx, by) in zip(piece, piece[1:] + piece[:1]):
        side, out = (lambda q: (bx - ax) * (q[1] - ay) - (by - ay) * (q[0] - ax)), []
        for a, b in zip(poly, poly[1:] + poly[:1]):
            sa, sb = side(a), side(b)
            if sa >= 0:
                out.append(a)
            if (sa >= 0) != (sb >= 0):
                out.append(a + (b - a) * (sa / (sa - sb)))
        if len(out) < 3:
            return []
        poly = out
    return poly


def jaws(x, mid, bow, fat, teeth, square=False):
    """A mouth from -x to x in convex pieces. bow > 0 smiles. Coordinates as in FACES."""
    n, out = teeth, []
    at = lambda k: (lambda u: (x * u, mid + bow * u * u, fat * (1 - 0.62 * u * u)))(2 * k / n - 1)
    for k in range(n):
        (xa, ya, ta), (xb, yb, tb) = at(k), at(k + 1)
        if square:                                         # every other piece has lost a tooth, above or below
            u, l = (0.3 if k % 4 == 1 else 1), (0.3 if k % 4 == 3 else 1)
            out.append([(xa, ya - ta * l), (xb, yb - tb * l), (xb, yb + tb * u), (xa, ya + ta * u)])
        else:
            ea, eb = (1, 0.1) if k % 2 else (0.1, 1), (1, 0.1) if k % 2 == 0 else (0.1, 1)
            out.append([(xa, ya - ta * ea[1]), (xb, yb - tb * eb[1]), (xb, yb + tb * eb[0]), (xa, ya + ta * ea[0])])
    return out


both = lambda *shapes: [s for q in shapes for s in (q, [(-x, y) for x, y in q])]
round_ = lambda x, y, rx, ry, n=7: [(x + math.sin(TAU * k / n) * rx, y + math.cos(TAU * k / n) * ry) for k in range(n)]
# What has been cut out of them: x in radii, y in heights. They have been given the same look as everybody else here: it is a serious matter.
FACES = dict(
    grin=both([(0.14, 0.6), (0.64, 0.62), (0.34, 0.88)]) + [[(-0.11, 0.49), (0.11, 0.49), (0, 0.62)]] + jaws(0.82, 0.265, 0.21, 0.165, 10),
    grump=both([(0.1, 0.62), (0.56, 0.6), (0.68, 0.86), (0.1, 0.71)]) + jaws(0.7, 0.4, -0.12, 0.15, 9, square=True),
    gasp=both(round_(0.36, 0.72, 0.21, 0.135)) + [round_(0, 0.34, 0.28, 0.17, 8)],
    sly=both([(0.12, 0.62), (0.66, 0.66), (0.64, 0.8), (0.2, 0.76)]) + [[(-0.09, 0.49), (0.09, 0.49), (0, 0.59)]] + jaws(0.78, 0.28, 0.18, 0.14, 7, square=True),
)


def jack(p, R, H, ribs, front, back, glow, rows=7, y0=0.0, knot=None):
    """A pumpkin with a face on both sides: it has an eye on the yard and another one on the road.
    The cuts follow the skin facet by facet; the pale edge below and beside them is how thick it is."""
    m, skin = ribs * 2, C("#E5701F")
    deep = lambda a: 1 - abs(math.cos(ribs * a / 2))
    bend = lambda i, a: (1 - (0.17 * deep(a) ** 1.5 if 0 < i < rows + 1 else 0), 0)
    phis = [math.radians(-74 + 146 * k / (rows - 1)) for k in range(rows)]
    rings = [(0, H * 0.05)] + [(R * math.cos(f) ** 0.72, H * (0.5 + 0.5 * math.copysign(abs(math.sin(f)) ** 0.92, f))) for f in phis] + [(0.1 * R, H * 0.9)]

    def paint(i, k, q):
        t, d = clamp01(q[1] / H), deep(math.atan2(q[0], q[2]))
        c = dim(mix(skin, "#F09A34", 0.5 * t * t), 0.3 * (1 - t) ** 1.6 + 0.36 * d * d)
        return lit(c, 0.1 * t * (1 - d)) if i < len(rings) - 1 else dim(c, 0.35)
    with p.at(0, y0, 0):
        P = turn(p if not glow else kit2.Piece("nobody"), rings, m, paint, bend, crease=75)
        # Lifted off the skin in the direction of the point and not of the facet, or there would be a crack at every rib.
        thick, lift = 0.055, lambda v: v + unit(v3(v[0], (v[1] - H / 2) * 0.6, v[2])) * (0.014 if glow else 0.007) * R / 0.4
        for face, yaw in ((front, 0.0), (back, math.pi)):
            cuts = [q if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(q, q[1:] + q[:1])) > 0 else q[::-1] for q in ([(x * R, y * H) for x, y in s] for s in FACES[face])]
            g = p.group(70)
            with p.at(ry=yaw), p.effects(**OWN, ghost=True, grain=0):
                for i in range(1, len(P) - 2):
                    for k in range(m):
                        j = (k + 1) % m
                        # Half a turn on, the skin is the same again, because there is an even number of ribs.
                        quad = [P[i][k], P[i][j], P[i + 1][j], P[i + 1][k]]
                        if np.mean([v[2] for v in quad]) < R * 0.28:
                            continue
                        for tri in ([quad[0], quad[1], quad[2]], [quad[0], quad[2], quad[3]]):
                            n = unit(np.cross(tri[1] - tri[0], tri[2] - tri[0]))
                            n = n if n[2] > 0 else -n
                            for a in cuts:
                                part = clip(tri, a)
                                if not part:
                                    continue
                                if glow:
                                    s = 1 if sum(x for x, _ in a) < 0 else -1
                                    for b in cuts:
                                        q = clip(part, [(x + s * thick * R * 0.6 * (abs(sum(x for x, _ in a)) > 0.05 * R), y + thick * R) for x, y in b])
                                        if q:
                                            e = lambda v: clamp01(math.hypot(v[0] / R, (v[1] - 0.34 * H) / H * 1.5) * 1.15)
                                            p.face([lift(v) for v in q], [mix(GLOW, "#F2861C", e(v)) for v in q], g, out=n)
                                else:
                                    p.face([lift(v) for v in part], [mix("#F6CE7C", "#E59A3C", clamp01(0.3 + 0.7 * abs(v[0]) / R)) for v in part], g, out=n)
        if glow:
            return
        s, top = C("leaf_dark"), H * 0.9
        tube(p, [(0, top - 0.02, 0), (0.0, top + 0.12 * R / 0.4, 0), (0.07 * R / 0.4, top + 0.24 * R / 0.4, 0.02)], 0.062 * R / 0.4, [dim(s, 0.1), mix(s, "wood_light", 0.35), C("wood_light")], n=6, caps=(None, "flat"), scale=[1.35, 0.8, 1.0], ends=lit("wood_light", 0.3))
        if knot is not None:
            tube(p, [(0, top + 0.06, 0), (0, knot, 0)], 0.012, mix(ROPE, "wood_dark", 0.3), n=3)
            turn(p, [(0.03, top + 0.06), (0.036, top + 0.085), (0.02, top + 0.11)], 5, lambda i, k, q: lit(ROPE, 0.1))


# Two-faced, all of them: turned round, each is another one.
JACKS = dict(jackBig=(0.42, 0.62, 10, "grin", "grump"), jackTall=(0.3, 0.6, 8, "gasp", "sly"), jackLamp=(0.25, 0.36, 8, "grin", "gasp"))
for _i, (_n, _s) in enumerate(JACKS.items()):
    for _g in (0, 1):
        # The one that hangs is measured from the knot down: its middle is 0.42 below.
        _f = (lambda s, g, lamp: lambda p: jack(p, *s, g, rows=6 if lamp else 7, y0=-0.6 if lamp else 0.0, knot=0.6 if lamp else None))(_s, _g, _n == "jackLamp")
        _f.__name__ = f"{_n}{'Lit' if _g else ''}"
        piece("autumn", 11 + _i, ao=0, grain=0.04, **AIR)(_f)


@piece("winter", 17, dust=0.2, reach=0.3)
@piece("autumn", 17, dust=0.2, reach=0.3)
def pole(p):
    """Hewn wood, 3.3 high, with the smith's hook in its head. One hangs things at (0.42, 3.44, 0)."""
    hewn(p, (0, 0, 0), (0.0, 3.3, 0), 0.052, 0.04, mix("wood", OLD, 0.5))
    i = dim(IRON, 0.1)
    tube(p, [(0.0, 2.9, 0), (0.05, 3.28, 0), (0.1, 3.5, 0), (0.24, 3.62, 0), (0.38, 3.58, 0), (0.425, 3.45, 0)], 0.016, [i, i, lit(i, 0.1), lit(i, 0.3), lit(i, 0.15), i], n=4, caps=(None, "flat"))
    for y in (2.94, 3.2):                                  # two staples and a prayer
        turn(p, [(0.05, y), (0.056, y + 0.02), (0.048, y + 0.045)], 6, lambda k, j, q: dim(IRON, 0.15))


LEAVES = ("#C8452A", "#DE8A35", "#E8B13A", "#B5602A")


@piece("autumn", 19, **AIR, ao=0, grain=0.02)
def garland(p):
    """One metre along x: cord, wheat and whatever the maple had to spare. The client cuts it to length."""
    tube(p, [(0, 0, 0), (1, 0, 0)], 0.011, mix(ROPE, "wood_dark", 0.35), n=3)
    for k in range(11):
        x, s = (k + 0.5) / 11, 1 if k % 2 else -1
        a = k * 2.4
        c = p.tone(C(LEAVES[k % 4]), 0.07)
        with p.effects(**OWN):
            p.leaf((x, 0, 0), (0.45 * s, -0.5 + 0.55 * math.sin(a), 0.9 * math.cos(a)), (0.2, 0.9, 0.3), 0.15, 0.115, c, curl=0.2)
        if k % 3 == 1:
            e = p.tone(EAR, 0.07)
            q = v3(x, -0.01, 0)
            d = unit(v3(0.5 * s, -0.55, 0.6 * math.sin(a)))
            spindle(p, q, q + d * 0.19, 0.024, e)


WHEAT, EAR = mix("hay", "straw", 0.4), mix("cart_yellow", "hay", 0.45)


def ears(p, q, n, r, up, out, size=0.2, rim=False):
    """Heads of wheat around a point, heavy enough to bow."""
    for k in range(n):
        a = TAU * (k + r * 7) / n if rim else k * 2.39996
        t = 1 if rim else math.sqrt((k + 0.5) / n)
        o = v3(math.sin(a), 0, math.cos(a))
        b = q + o * r * t
        d = unit(v3(0, up, 0) + o * out * (0.25 + t) + v3(p.j(0.12), 0, p.j(0.12)))
        m = b + d * (0.1 + 0.05 * p.rng.random())
        spike(p, b - d * 0.05, m + d * 0.03, 0.018, dim(WHEAT, 0.1), WHEAT)
        e = p.tone(EAR, 0.1)
        spindle(p, m, m + unit(d + v3(0, -0.28 * t * (1 if up > 0 else -0.4), 0) + o * 0.25 * t) * size * (0.85 + 0.3 * p.rng.random()), 0.04, e, lit(e, 0.35))


@piece("autumn", 23, dust=0.2, reach=0.45)
def sheaf(p):
    """One sheaf of wheat, as on every coat of arms: tied at the waist, 1.15 high. They look best in threes."""
    col = lambda i, k, q: lit(c, 0.1) if k % 2 and i != 2 else dim(c, (0.34, 0.1, 0.42, 0.12, 0.05)[i])
    c = p.tone(WHEAT, 0.05)
    turn(p, [(0.33, 0), (0.24, 0.3), (0.135, 0.54), (0.19, 0.72), (0.23, 0.84), (0.12, 1.0), (0.0, 1.02)], 12, lambda i, k, q: col(i, k, q) if i < 5 else dim(EAR, 0.22 if k % 2 else 0.05), lambda i, a: (1 + (0.1 * math.sin(a * 6) if i < 5 else 0), 0.03 * math.sin(a * 3 + 1) if i == 0 else 0), crease=60)
    turn(p, [(0.15, 0.49), (0.166, 0.54), (0.152, 0.6)], 10, lambda i, k, q: (dim("barn_red", 0.2), lit("barn_red", 0.1), C("barn_red"))[i])
    for s in (-1, 1):                                      # a bow, since it is for show
        spike(p, (0, 0.55, 0.15), (s * 0.17, 0.6, 0.17), 0.08, C("barn_red"), lit("barn_red", 0.2), side=(0, 1, 0))
        spike(p, (s * 0.01, 0.55, 0.155), (s * 0.08, 0.36, 0.23), 0.06, C("barn_red"), dim("barn_red", 0.1), side=(1, 0, 0))
    for n, r, y, out in ((11, 0.2, 0.84, 1.25), (10, 0.15, 0.93, 0.7), (5, 0.07, 1.0, 0.3)):      # three storeys of ears
        ears(p, v3(0, y, 0), n, r, 1.0, out, 0.23, rim=True)
    wisps(p, [((math.sin(a) * 0.3, 0.05, math.cos(a) * 0.3), (math.sin(a), 0.2, math.cos(a))) for a in (0.5, 1.5, 2.6, 3.7, 4.6, 5.6)], 0.18, cols=("straw", "hay"))


@piece("autumn", 29, **AIR, ao=0, reach=0.25)
def bunch(p):
    """A handful of wheat that hangs by its feet, 0.66 long. Its origin is the nail."""
    c = p.tone(WHEAT, 0.05)
    turn(p, [(0, 0.03), (0.105, 0.0), (0.062, -0.12), (0.1, -0.3), (0.12, -0.42), (0, -0.46)][::-1], 8, lambda i, k, q: (dim(EAR, 0.3), EAR, c if k % 2 else lit(c, 0.12), dim(c, 0.25), lit(c, 0.25), dim(c, 0.1))[i], crease=60)
    turn(p, [(0.068, -0.155), (0.078, -0.12), (0.066, -0.085)], 7, lambda i, k, q: lit("barn_red", 0.1 if i == 1 else 0))
    ears(p, v3(0, -0.37, 0), 11, 0.1, -1.0, 0.45, 0.17)


@piece("autumn", 31, **AIR, ao=0)
def cobs(p):
    """Three ears of corn hung up by their husks, 0.62 long: a yellow one, a red one, and one that could not decide."""
    husk = lit(mix("hay_light", "leaf_light", 0.16), 0.12)
    for k, (c, tip) in enumerate(((C("sunflower"), lit("sunflower", 0.2)), (mix("barn_dark", "barn_red", 0.45), C("barn_red")), (C("orange"), lit("hay_light", 0.2)))):
        a = TAU * k / 3 + 0.5
        o = v3(math.sin(a), 0, math.cos(a))
        q, e = o * 0.045 + v3(0, -0.2, 0), o * (0.12 + 0.02 * k) + v3(0, -0.56 - 0.03 * k, 0)
        up, d = v3(o[2], 0, -o[0]), unit(e - q)
        g = p.group(70)
        rs, L = (0.05, 0.068, 0.062, 0.03), np.linalg.norm(e - q)
        w = np.cross(d, up)
        P = [[q + d * L * t + (up * math.cos(TAU * j / 6) + w * math.sin(TAU * j / 6)) * r for j in range(6)] for t, r in zip((0.0, 0.3, 0.68, 1.0), rs)]
        K = [[(dim(c, 0.14) if (i + j) % 2 else lit(c, 0.14)) if i < 3 else tip for j in range(6)] for i in range(4)]
        with p.effects(**OWN):
            for i in range(3):
                for j in range(6):
                    n = (j + 1) % 6
                    p.face([P[i][j], P[i][n], P[i + 1][n], P[i + 1][j]], [K[i][j], K[i][n], K[i + 1][n], K[i + 1][j]], g, away=q + d * L * 0.5)
            p.face(P[3], tip, None, out=d)
        for s in (-1, 1):                                  # paper, folded back
            spike(p, q + d * 0.02, q + o * 0.07 + up * s * 0.09 + v3(0, 0.15 - 0.03 * (s > 0), 0), 0.1, dim(husk, 0.12), lit(husk, 0.25))
        spike(p, q + d * 0.02 + o * 0.03, q + d * 0.27 + o * 0.085, 0.09, husk, lit(husk, 0.3), side=up)
    spike(p, (0, -0.22, 0), (0, 0.0, 0), 0.06, husk, dim(husk, 0.1))
    turn(p, [(0.05, -0.2), (0.058, -0.17), (0.042, -0.13)], 6, lambda i, k, q: lit("barn_red", 0.1 if i == 1 else 0))


@piece("autumn", 37, dust=0.2, reach=0.5)
def shock(p):
    """Corn that has been cut and stood up to dry, tied two thirds up, 2.2 high. From inside one hears mice, and nothing else, whatever anybody says."""
    dry, pale, dark = mix("hay", "wood_light", 0.35), lit(mix("hay_light", "cream", 0.3), 0.05), mix("hay_dark", "wood_dark", 0.35)
    turn(p, [(0.66, 0), (0.46, 0.55), (0.23, 1.22), (0.24, 1.42), (0.12, 1.72), (0, 1.8)], 12, lambda i, k, q: dim(dark, (0.45, 0.3, 0.45, 0.25, 0.1, 0.1)[i]) if k % 2 else mix(dark, dry, 0.5), lambda i, a: (1 + 0.07 * math.sin(a * 6), 0), crease=50)
    R = lambda y: float(np.interp(y, (0, 0.55, 1.22, 1.5, 1.8), (0.74, 0.54, 0.28, 0.3, 0.34)))
    for k in range(20):                                    # stalks, foot to tassel
        a = TAU * k / 20 + p.j(0.1)
        o, t = v3(math.sin(a), 0, math.cos(a)), v3(math.cos(a), 0, -math.sin(a))
        c = p.tone(mix(dry, pale, p.rng.random() * 0.7), 0.08)
        tie = o * 0.255 + v3(0, 1.22, 0)
        spike(p, o * (0.74 + p.j(0.05)) + t * p.j(0.06), tie + v3(0, 0.3, 0), 0.12, dim(c, 0.3), lit(c, 0.08), side=t)
        head = o * (0.33 + p.j(0.1)) + t * p.j(0.1) + v3(0, 1.92 + p.j(0.14), 0)
        spike(p, tie - v3(0, 0.1, 0), head, 0.12, dim(c, 0.25), lit(c, 0.15), side=t)
        if k % 2:                                          # tassel
            for s in (-1, 0, 1):
                spike(p, head - v3(0, 0.14, 0), head + o * 0.07 + t * s * 0.1 + v3(0, 0.17 + p.j(0.05), 0), 0.035, C("hay_dark"), lit("hay_light", 0.1))
    for k in range(36):                                    # leaves that let go: up a little, then a long way down
        a = k * 2.39996
        y = 0.5 + 1.35 * ((k * 0.7549) % 1)
        o, t = v3(math.sin(a), 0, math.cos(a)), v3(math.cos(a), 0, -math.sin(a))
        c = p.tone(mix(mix(dry, pale, 0.3 + 0.5 * p.rng.random()), C("leaf_light"), 0.3 if k % 4 == 0 else 0.08), 0.08)
        q, e = o * (R(y) - 0.04) + v3(0, y, 0), t * p.j(0.16)
        m = q + o * (0.14 + p.j(0.03)) + e * 0.6 + v3(0, 0.05, 0)
        spike(p, m + o * 0.015, q, 0.1, c, dim(c, 0.25), side=t)
        spike(p, m, m + o * (0.07 + p.j(0.05)) + e - v3(0, 0.42 + p.j(0.1), 0), 0.115, c, lit(c, 0.2), side=t)
    for k, a in enumerate((0.3, -0.7, 2.2, 3.6, 4.7)):     # and some that were left on, for show
        o = v3(math.sin(a), 0, math.cos(a))
        y = (1.0, 0.72, 0.9, 0.8, 1.02)[k]
        q = o * (float(np.interp(y, (0, 0.55, 1.22), (0.72, 0.52, 0.27))) + 0.03) + v3(0, y, 0)
        spindle(p, q + v3(0, 0.1, 0), q + o * 0.12 - v3(0, 0.17, 0), 0.05, C("sunflower"), lit("sunflower", 0.25), n=5)
        spike(p, q + v3(0, 0.15, 0), q + o * 0.14 - v3(0, 0.05, 0), 0.1, pale, lit(pale, 0.2))
    turn(p, [(0.27, 1.14), (0.295, 1.2), (0.27, 1.27)], 11, lambda i, k, q: lit(ROPE, 0.15) if k % 2 else dim(ROPE, 0.12))


@piece("autumn", 41, dust=0.26, reach=0.5)
def strawBale(p):
    """Something to sit on, if one is a pumpkin. 1.25 x 0.6 x 0.72."""
    c = C("hay")
    p.box((0, 0.3, 0), (1.25, 0.6, 0.72), 0.05, c, ecol=lit("hay_light", 0.1), omit="y", ends=lit("hay_light", 0.05))
    for x in (-0.3, 0.3):
        for a, b, o in (((x, 0.605, -0.33), (x, 0.605, 0.33), (0, 1, 0)), ((x, 0.02, 0.365), (x, 0.57, 0.365), (0, 0, 1)), ((x, 0.02, -0.365), (x, 0.57, -0.365), (0, 0, -1))):
            a, b = v3(*a), v3(*b)
            p.face([a - (0.014, 0, 0), a + (0.014, 0, 0), b + (0.014, 0, 0), b - (0.014, 0, 0)], C("turquoise"), None, out=o)
    wisps(p, [((p.j(0.6), 0.1 + 0.48 * p.rng.random(), s * 0.35), (p.j(0.8), 0.3 + p.j(0.6), s)) for s in (1, 1, 1, 1, 1, 1, 1, -1, -1, -1, -1)] + [((p.j(0.6), 0.59, p.j(0.34)), (p.j(1), 0.35, p.j(1))) for _ in range(7)], 0.16, w=0.05)


# ------------------------------------------------------------------ winter
@piece("winter", 31, dust=0.16, reach=0.6, dust_h=0.2)
def fireBarrel(p):
    """An old oil drum with holes, a fire in it, and the wood for tonight. Who stands here is warm on one side. Drum at the origin, 1.05 high."""
    rust, soot = mix("barn_dark", "wood_dark", 0.5), mix(CHAR, "metal_dark", 0.2)
    for a in (0.5, 2.6, 4.7):
        with p.at(math.sin(a) * 0.24, 0, math.cos(a) * 0.24, ry=a):
            plank(p, (0, 0.06, 0), (0.26, 0.12, 0.15), p.tone(C("barn_red"), 0.12), omit="yY")
    R = 0.36
    rings = [(R - 0.01, 0.12), (R, 0.14), (R, 0.4), (R + 0.022, 0.425), (R, 0.45), (R, 0.7), (R + 0.022, 0.725), (R, 0.75), (R, 0.99), (R + 0.025, 1.01), (R + 0.018, 1.045), (R - 0.03, 1.03), (R - 0.04, 0.86)]

    def paint(i, k, q):
        y, e = q[1], noise3(q * 4.3 + 5)
        c = mix(mix(IRON, "turquoise_dark", 0.35), rust, clamp01(0.55 + 0.8 * e))             # it was turquoise once, like everything
        c = mix(c, soot, clamp01(1.25 * (y - 0.62) + 0.3 * e))
        return dim(soot, 0.3) if i == len(rings) - 1 else lit(c, 0.24) if i in (3, 6, 9, 10) else dim(c, 0.2) if i < 2 else c
    turn(p, rings, 16, paint, lambda i, a: (1 - 0.035 * max(0, math.cos(a - 1.1)) ** 8 * (i in (4, 5)), 0), crease=42)
    for k in range(6):                                     # what is burning
        a, c = TAU * k / 6 + p.j(0.3), mix(CHAR, "wood_dark", 0.3)
        o = v3(math.sin(a), 0, math.cos(a))
        q, e = -o * 0.16 + v3(0, 0.8, 0), o * (0.27 + p.j(0.05)) + v3(0, 1.22 + p.j(0.14), 0)
        with p.effects(ao=0.3):
            split(p, q, e, 0.07, c)
    # The block, the axe, and what the two of them have done
    with p.at(0.98, 0, 0.16):
        b = mix("wood_dark", "wood_grey", 0.3)
        turn(p, [(0.27, 0), (0.235, 0.12), (0.225, 0.42)], 11, lambda i, k, q: dim(b, 0.35) if i == 0 else lit(b, 0.05) if k % 2 else dim(b, 0.14), lambda i, a: (1 + (0.1 if i == 0 else 0.03) * math.sin(a * 4), 0), crease=60)
        turn(p, [(0.225, 0.42), (0.2, 0.425), (0.1, 0.425), (0, 0.425)], 11, lambda i, k, q: (b, lit("wood_light", 0.22), lit("wood_light", 0.05), lit("wood_light", 0.3))[i], lambda i, a: (1 + 0.03 * math.sin(a * 4), 0))
        tube(p, [(-0.03, 0.46, 0.02), (0.16, 0.78, 0.02), (0.36, 1.03, 0.02)], 0.02, [C("wood"), lit("wood_light", 0.1), C("wood_light")], n=5, caps=(None, "flat"), scale=[0.9, 1, 1.2])
        m = C("metal")
        for s in (-1, 1):
            p.face([(-0.13, 0.52, 0.02 + s * 0.022), (-0.03, 0.4, 0.02 + s * 0.004), (0.06, 0.38, 0.02 + s * 0.004), (0.02, 0.5, 0.02 + s * 0.024), (-0.05, 0.56, 0.02 + s * 0.024)], [C("barn_red"), lit(m, 0.5), lit(m, 0.5), C("barn_red"), C("barn_red")], None, out=(0, 0, s))
        p.face([(-0.13, 0.52, -0.002), (-0.13, 0.52, 0.042), (-0.05, 0.56, 0.044), (-0.05, 0.56, -0.004)], lit("barn_red", 0.2), None, out=(-0.4, 1, 0))
        p.face([(-0.05, 0.56, -0.004), (-0.05, 0.56, 0.044), (0.02, 0.5, 0.044), (0.02, 0.5, -0.004)], lit("barn_red", 0.15), None, out=(0.5, 1, 0))
    with p.at(-1.12, 0, -0.06, ry=0.2):
        for k, (x, y) in enumerate(((-0.33, 0.09), (-0.11, 0.09), (0.11, 0.09), (0.33, 0.09), (-0.22, 0.25), (0.0, 0.25), (0.22, 0.25), (-0.1, 0.41), (0.12, 0.41), (0.0, 0.56))):
            split(p, (x, y, -0.27 + p.j(0.04)), (x + p.j(0.02), y, 0.27 + p.j(0.04)), 0.118)
        for s in (-1, 1):
            hewn(p, (s * 0.47, 0, 0.1), (s * 0.5, 0.62, 0.1), 0.032, 0.028, OLD, n=5)
    with p.at(0.62, 0, 0.72, ry=0.7):                      # one that got away
        split(p, (-0.2, 0.08, 0), (0.24, 0.085, 0), 0.1, phase=0.6)


@piece("winter", 31, **AIR, ao=0, grain=0.0)
def fireBarrelLit(p):
    """What one sees through the holes, and over the rim."""
    R = 0.364
    for y, n, o, s in ((0.24, 8, 0.0, 1.0), (0.575, 8, 0.5, 1.12), (0.86, 8, 0.0, 0.9)):
        for k in range(n):
            a = TAU * (k + o) / n
            u, e = v3(math.sin(a), 0, math.cos(a)), v3(math.cos(a), 0, -math.sin(a))
            q, r = u * (R + 0.006) + v3(0, y, 0), 0.05 * s
            g = p.group()
            ring = [q + e * math.cos(TAU * j / 6) * r + v3(0, math.sin(TAU * j / 6) * r * 1.15, 0) - u * abs(math.cos(TAU * j / 6)) * 0.004 for j in range(6)]
            p.face(ring, [WARM if j in (0, 1, 2, 3) else HOT for j in range(6)], g, out=u)
    embers(p, 0.3, 0.9)
    for k in range(6):                                     # the lower ends of the logs are no longer wood
        a = TAU * k / 6 + 0.5
        o = v3(math.sin(a), 0, math.cos(a))
        spike(p, o * 0.1 + v3(0, 0.9, 0), o * 0.24 + v3(0, 1.14, 0), 0.1, HOT, WARM)


HEAP = ((0.0, 0.118), (0.1, 0.112), (0.21, 0.08), (0.33, 0.018))      # r and height of the ash, from the middle out


@piece("winter", 59, dust=0.12, reach=0.25, dust_h=0.06)
def fireRing(p):
    """What is left of last night's fire, in a ring of field stones. It lies inside the fence and the herd lies round it, so it is a small thing: radius under 0.5, nothing above 0.25."""
    turn(p, HEAP[::-1], 13, lambda i, k, q: (dim(CHAR, 0.1), mix(CHAR, ASH, 0.3 + 0.25 * (k % 3 == 0)), mix(CHAR, ASH, 0.55 - 0.25 * (k % 2)), mix(CHAR, ASH, 0.5))[i])
    for k in range(9):
        a = TAU * k / 9 + p.j(0.05)
        with p.at(math.sin(a) * 0.37, 0, math.cos(a) * 0.37, ry=a):
            c, h, soot = p.tone(C("stone"), 0.14, 0.015), 0.125 + p.j(0.025), lambda q: 0.5 * clamp01(-q[2] * 9)      # black on the side of the fire
            turn(p, [(0.1, 0), (0.108, h * 0.45), (0.062, h * 0.95), (0, h)], 6, lambda i, n, q: dim((dim(c, 0.4), c, lit(c, 0.2), lit(c, 0.25))[i], soot(q)), lambda i, a: (1 + 0.1 * math.sin(a * 2 + k * 1.7), 0), crease=100)
    for a, l, y in ((0.5, 0.27, 0.15), (2.5, 0.24, 0.155), (4.4, 0.26, 0.15)):      # three ends of logs that did not make it through the night
        o = v3(math.sin(a), 0, math.cos(a))
        tube(p, [o * 0.05 + v3(0, y, 0), o * 0.17 + v3(0, y - 0.012, 0), o * l + v3(0, y - 0.04, 0)], 0.04, [dim(CHAR, 0.3), CHAR, mix(CHAR, "wood_dark", 0.6)], n=5, caps=("flat", "flat"), ends=mix(CHAR, "wood", 0.5))


@piece("winter", 59, **AIR, ao=0, grain=0.0)
def fireRingLit(p):
    """Thin cracks in the ash. They are never straight, and they are hot only in the middle."""
    def on(r, a, side=0.0):
        r = max(0.0, r)
        y = next(y0 + (y1 - y0) * (r - r0) / (r1 - r0) for (r0, y0), (r1, y1) in zip(HEAP, HEAP[1:]) if r <= r1)
        return v3(math.sin(a) * r + math.cos(a) * side, y + 0.007, math.cos(a) * r - math.sin(a) * side)
    ends = C("#8A2410")
    for k in range(17):
        a, r = TAU * k * 0.618, 0.05 + 0.23 * ((k + 0.5) / 17) ** 0.6
        L, w, b = 0.035 + 0.04 * p.rng.random(), 0.006 + 0.005 * p.rng.random(), p.j(0.02)
        hot = C(p.rng.choice(("#FFB43A", "#FF8A22", "#F26A1C")))
        if k % 3:                                          # away from the middle
            A, m0, m1, B = on(r - L, a), on(r, a, b - w), on(r, a, b + w), on(min(r + L, 0.325), a, b * 0.4)
        else:                                              # and across
            A, m0, m1, B = on(r + b, a, -L), on(r - w, a), on(r + w, a), on(r - b, a, L)
        p.face([A, m0, m1], [ends, hot, hot], None, out=(0, 1, 0))
        p.face([m0, m1, B], [hot, hot, ends], None, out=(0, 1, 0))


@piece("winter", 47, **AIR, ao=0)
def stormLamp(p):
    """A barn lantern on its hook: tin, a wire, and a flame that does not mind the wind. Hangs from its own origin, 0.72 long."""
    red, tin = C("barn_red"), C("metal")
    tube(p, [(0, 0, 0), (0, -0.06, 0)], 0.014, IRON, n=4)
    pts = [(math.sin(a) * 0.135, -0.19 + math.cos(a) * 0.13, 0) for a in (-1.7, -1.1, -0.5, 0.0, 0.5, 1.1, 1.7)]
    tube(p, pts, 0.009, lit(IRON, 0.1), n=3)
    with p.at(0, -0.72, 0):
        turn(p, [(0.12, 0), (0.145, 0.02), (0.145, 0.075), (0.11, 0.12), (0.06, 0.14), (0.065, 0.17)], 10, lambda i, k, q: (dim(red, 0.45), dim(red, 0.1), lit(red, 0.12), lit(red, 0.25), dim(red, 0.1), lit(tin, 0.1))[i], crease=45)
        turn(p, [(0.075, 0.415), (0.085, 0.43), (0.07, 0.5), (0.1, 0.51), (0.055, 0.565), (0, 0.575)], 10, lambda i, k, q: (dim(red, 0.3), red, lit(red, 0.1), lit(red, 0.35), lit(red, 0.15), lit(red, 0.2))[i], crease=45)
        for s in (-1, 1):                                  # the two pipes at its sides, without which it is only a bottle
            tube(p, [(s * 0.1, 0.1, 0), (s * 0.165, 0.16, 0), (s * 0.165, 0.42, 0), (s * 0.07, 0.49, 0)], 0.019, [red, dim(red, 0.05), lit(red, 0.1), lit(red, 0.15)], n=5)
        for y in (0.24, 0.35):                             # wire round the glass
            turn(p, [(0.112, y), (0.117, y + 0.007), (0.112, y + 0.014)], 8, lambda i, k, q: lit(IRON, 0.2))


@piece("winter", 47, **AIR, ao=0, grain=0.0)
def stormLampLit(p):
    with p.at(0, -0.72, 0):
        turn(p, [(0.06, 0.17), (0.1, 0.23), (0.108, 0.29), (0.09, 0.36), (0.07, 0.415)], 8, lambda i, k, q: (C("#F2A23A"), HOT, GLOW, lit(HOT, 0.1), C("#F0B05A"))[i], crease=120)


LO, HAY, HI = C("hay_dark"), C("hay"), C("hay_light")


@piece("winter", 37, dust=0.24, reach=0.6, dust_h=0.3)
def hayRack(p):
    """Two trestles, five poles, and a winter's worth of hay hung over them in three coats. 3.5 x 1.5 x 2.2."""
    for s in (-1, 1):
        x = s * 1.42
        for z in (-1, 1):
            hewn(p, (x + s * 0.06, 0, z * 0.7), (x - s * 0.02, 2.2, -z * 0.14), 0.055, 0.042, OLD)
        bar(p, (x + s * 0.05, 0.42, -0.56), (x + s * 0.05, 0.42, 0.56), 0.05, 0.08, p.tone(OLD, 0.06), caps=("flat", "flat"))
    for y, z in ((1.99, 0.0), (1.42, 0.27), (0.84, 0.47)):
        for s in ((1, -1) if z else (1,)):
            hewn(p, (-1.74, y + p.j(0.015), s * z), (1.74, y + p.j(0.015), s * z), 0.037, 0.032, n=5, caps=("flat", "flat"))
    X = 1.34
    # From the bottom up: each coat covers the hem of the one below.
    for y0, y1, z0, z1, fat in ((0.98, 0.2, 0.44, 0.66, 0.1), (1.56, 0.74, 0.24, 0.55, 0.11), (2.1, 1.3, 0.0, 0.4, 0.12)):
        for s in (-1, 1):
            at = lambda t: (y0 - (y0 - y1) * t, z0 + (z1 - z0) * t)
            with p.effects(**OWN):                         # what is behind: one never sees it, but one would see if it were not there
                (ya, za), (yb, zb) = at(0), at(0.86)
                p.face([(-X, ya, s * za), (X, ya, s * za), (X, yb, s * zb), (-X, yb, s * zb)], [dim(LO, 0.3)] * 2 + [dim(LO, 0.6)] * 2, None, out=(0, 0, s))
                x, k = -X - 0.06, 0
                while x < X - 0.12:                        # armfuls, one beside the other, none like the other
                    w = (0.3 if s > 0 else 0.62) * (0.8 + 0.5 * p.rng.random()); c = lit(p.tone(mix(p.rng.choice((HI, HI, HAY, "straw")), "#F2C25A", 0.35), 0.09), 0.1)
                    lie, drop, lean = fat * (0.75 + 0.5 * (k % 2) + p.j(0.15)), 1 + p.j(0.12), p.j(0.07)
                    armful(p, [(x + w * 0.5 + lean * t * t, *at(t * drop), q, u) for t, q, u in ((-0.07, 0.3, 0.84), (0.1, 0.95, 1.0), (0.42, 1.25, 1.18), (0.74, 1.0, 1.08), (1.04, 0.5, 0.62))], w, lie, s, c)
                    x += w * 0.8; k += 1
            wisps(p, [((p.j(X), at(0.95)[0], s * (z1 + fat * 0.6)), (p.j(0.3), -1, s * 0.12)) for _ in range(13)], 0.22, w=0.06)
    wisps(p, [((p.j(1.25), 2.15, p.j(0.12)), (p.j(1), 0.55, p.j(1))) for _ in range(16)], 0.22)


def armful(p, rows, w, fat, s, c):
    """A tuft of hay that hangs over a pole. rows: (x, y, z, how far it stands out, how wide), from the top down; s: to which side."""
    us, dark = (-1, -0.4, 0.3, 1), (0.36, 0.0, 0.1, 0.3)
    last, tip = len(rows) - 1, [-0.04, 0.09, -0.07, 0.06]
    P = [[v3(x + u * w * 0.5 * wide, y + (tip[(j + int(x * 7)) % 4] if i == last else 0), s * (z + fat * out * (1 - 0.8 * u * u) + 0.01)) for j, u in enumerate(us)] for i, (x, y, z, out, wide) in enumerate(rows)]
    shade = lambda i, j: dim(lit(c, 0.16 if i < 2 else 0.0), min(0.75, dark[j] * (0.4 if i == 0 else 1) + (0, 0, 0, 0.08, 0.24)[i]))
    g = p.group(crease=70)
    for i in range(last):
        for j in range(3):
            p.face([P[i][j], P[i][j + 1], P[i + 1][j + 1], P[i + 1][j]], [shade(i, j), shade(i, j + 1), shade(i + 1, j + 1), shade(i + 1, j)], g, out=(us[j] + us[j + 1], 0.6, s * 2))


def heaped(p, n, prof, cols, form, hems, sway=0.035):
    """thatch() with one paint for each corner of a strip."""
    tones = [(0.05 if k % 2 else -0.05) + p.j(0.07) for k in range(n)]
    drop = [[p.j(sway) + sway * 0.8 * math.sin(3 * TAU * k / n + 2 * i) if i in hems else 0.0 for k in range(n)] for i in range(len(prof))]
    P = [[v3(r * (form(TAU * k / n)) * math.sin(TAU * k / n), y + drop[i][k], r * form(TAU * k / n) * math.cos(TAU * k / n)) for k in range(n)] for i, (r, y) in enumerate(prof)]
    g = p.group(crease=50, facet=0.3)
    with p.effects(**OWN):
        for k in range(n):
            j, a = (k + 1) % n, TAU * (k + 0.5) / n
            f = lambda c: lit(c, tones[k]) if tones[k] > 0 else dim(c, -tones[k] * 1.9)
            for i in range(len(prof) - 1):
                lo, hi = f(cols[i]), f(cols[i + 1])
                dr, dy = prof[i + 1][0] - prof[i][0], prof[i + 1][1] - prof[i][1]
                p.face([P[i][k], P[i][j], P[i + 1][j], P[i + 1][k]], [lo, lo, hi, hi], g, out=(dy * math.sin(a), -dr, dy * math.cos(a)))


@piece("winter", 41, **AIR, ao=0.5, reach=0.6)
def hayLoft(p):
    """The same hay under the floor of the watchtower, out of everybody's reach. Everything above 2.2 m."""
    with p.at(0, 0, -0.21, s=(1, 1, 0.8)):                 # pushed to the back: the Farmer's head comes up the ladder in front
        for z in (-0.72, 0.0, 0.72):
            hewn(p, (-1.26, 2.33, z), (1.26, 2.33, z), 0.042, 0.038, n=5, caps=("flat", "flat"))
        with p.at(0, 0, 0, s=(1.07, 1, 1.0)):
            heaped(p, 18, [(0.0, 2.38), (0.8, 2.36), (0.98, 2.42), (1.04, 2.56), (1.0, 2.66), (1.07, 2.6), (1.02, 2.72), (0.86, 2.84)], [dim(LO, 0.5), dim(LO, 0.35), dim(HAY, 0.12), lit(HAY, 0.05), dim(LO, 0.2), lit(HI, 0.05), HI, HAY], boxy(5), (2, 5))
        spots = []
        for k in range(36):
            a = TAU * (k + 0.5 + p.j(0.3)) / 36
            f = boxy(5)(a)
            spots.append(((math.sin(a) * 1.0 * f, 2.47 + p.j(0.03), math.cos(a) * 0.95 * f), (math.sin(a) * 0.35 + p.j(0.2), -1, math.cos(a) * 0.35 + p.j(0.2))))
        wisps(p, spots, 0.165, w=0.12)
        wisps(p, [((math.sin(a) * 1.08 * boxy(5)(a), 2.66, math.cos(a) * 1.0 * boxy(5)(a)), (math.sin(a), 0.1 + p.j(0.5), math.cos(a))) for a in (TAU * (k + p.j(0.3)) / 14 for k in range(14)) if math.cos(a) < 0.75], 0.2, w=0.08)


@piece("winter", 67, **AIR, ao=0.5, reach=0.4)
def hayBundle(p):
    """A whole week of hay on one hook, 1.35 from the nail to the last stalk. It was to go up on Friday."""
    with p.at(0, -1.2, 0):
        heaped(p, 13, [(0.0, 0.06), (0.3, 0.03), (0.5, 0.2), (0.57, 0.44), (0.47, 0.6), (0.53, 0.56), (0.49, 0.74), (0.26, 0.92), (0.1, 1.0), (0.15, 1.1), (0, 1.1)], [dim(LO, 0.5), dim(LO, 0.4), dim(HAY, 0.15), lit(HAY, 0.04), dim(LO, 0.35), lit(HI, 0.04), HI, lit(HI, 0.06), dim(HAY, 0.2), HI, HAY], lambda a: 1.0, (5,))
        for t in (0, TAU / 4):                             # tied crosswise
            pts = [v3(math.sin(a) * 0.585 * (1.0 if y < 0.6 else 0.86), y, 0) for a, y in ((0.35, 0.02), (1.0, 0.16), (1.57, 0.42), (1.4, 0.72), (0.55, 0.93), (0.1, 1.02))]
            for s in (-1, 1):
                with p.at(ry=t), p.effects(**OWN):
                    p.sweep([q * (s, 1, 1) for q in pts], [(-0.022, -0.012), (0.022, -0.012), (0.022, 0.016), (-0.022, 0.016)], ROPE, tags=[0] * 4, caps=(None, None), up=(0, 0, 1))
        tube(p, [(0, 0.98, 0), (0, 1.2, 0)], 0.02, ROPE, n=4)
        wisps(p, [((math.sin(a) * 0.5, 0.25 + p.j(0.15), math.cos(a) * 0.5), (math.sin(a), -0.9 + p.j(0.5), math.cos(a))) for a in (TAU * (k + p.j(0.3)) / 15 for k in range(15))], 0.19, w=0.09)
        wisps(p, [((math.sin(a) * 0.3, 0.07, math.cos(a) * 0.3), (math.sin(a) * 0.3, -1, math.cos(a) * 0.3)) for a in (TAU * k / 7 for k in range(7))], 0.17, w=0.1)


# ------------------------------------------------------------------ spring
COPPER = C("#C4683A")
LOGS = tuple((TAU * (k + 0.5) / 6 + e, l) for k, (e, l) in enumerate(((0.1, 0.9), (-0.12, 0.75), (0.05, 0.95), (0.15, 0.8), (-0.08, 0.92), (0.1, 0.78))))


@piece("spring", 43, dust=0.16, reach=0.6, dust_h=0.15)
def kettle(p):
    """Maple syrup: forty buckets in, one bucket out, and somebody has to stay up with it. Kettle at the origin under a tripod of 2.35, bottles to the right."""
    bed = mix(CHAR, ASH, 0.35)
    turn(p, [(0.8, 0.0), (0.58, 0.035), (0.3, 0.05), (0, 0.05)], 14, lambda i, k, q: (mix(bed, "mud", 0.5), bed, dim(bed, 0.3), dim(bed, 0.4))[i], lambda i, a: (1 + 0.09 * math.sin(a * 6 + i), 0))
    for k in range(8):                                     # a ring of stones, so that the fire knows where it ends
        a = TAU * (k + 0.5) / 8 + p.j(0.06)
        with p.at(math.sin(a) * 0.74, 0, math.cos(a) * 0.74, ry=a):
            c = p.tone(C("stone"), 0.12, 0.01)
            turn(p, [(0.14, 0), (0.15, 0.07), (0.07, 0.14), (0, 0.145)], 5, lambda i, k, q: (dim(c, 0.4), c, lit(c, 0.2), lit(c, 0.25))[i], lambda i, a: (1 + 0.14 * math.sin(a * 2 + k), 0), crease=100)
    for a, l in LOGS:
        o = v3(math.sin(a), 0, math.cos(a))
        c = p.tone(mix("wood_dark", "wood", 0.4), 0.14)
        i0, e0 = o * 0.15 + v3(0, 0.13, 0), o * (0.15 + l * 0.62) + v3(0, 0.1, 0)
        m = i0 + (e0 - i0) * 0.45
        tube(p, [i0, m, e0], 0.06, [dim(CHAR, 0.2), mix(CHAR, c, 0.35), c], n=6, caps=("flat", "flat"), ends=lit("wood_light", 0.1))
    top = v3(0, 2.2, 0)
    for k in range(3):
        a = TAU * k / 3 + TAU / 6
        o = v3(math.sin(a), 0, math.cos(a))
        hewn(p, o * 1.02, top - o * 0.1 + v3(0, 0.14 + 0.03 * k, 0), 0.055, 0.04, mix("wood", OLD, 0.45))
    for y in (2.08, 2.13, 2.18):
        turn(p, [(0.085, y - 0.025), (0.1, y), (0.085, y + 0.025)], 7, lambda i, k, q: lit(ROPE, 0.12) if i == 1 else dim(ROPE, 0.15))
    links = [(0, 2.08 - 0.07 * k, 0) for k in range(12)]   # a chain, from where anybody will ever stand
    tube(p, links, 0.03, [lit(IRON, 0.3) if k % 2 else dim(IRON, 0.1) for k in range(12)], n=4, scale=[0.35 if k % 2 else 1 for k in range(12)])
    with p.at(0, 0.4, 0):                                  # bottom black, middle brown, rim like a new penny
        soot = mix(CHAR, COPPER, 0.15)
        # Metal is what it mirrors: a bright stripe, a dark one, and the yard in between.
        shine = [dim(COPPER, 0.1), COPPER, C("#F3B183"), C("#E8925C"), COPPER, dim(COPPER, 0.35), dim(COPPER, 0.5), dim(COPPER, 0.2), C("#DB8048")]
        prof = [(0, 0), (0.2, 0.015), (0.36, 0.11), (0.44, 0.28), (0.44, 0.42), (0.4, 0.56), (0.4, 0.6), (0.47, 0.645), (0.465, 0.675), (0.385, 0.62), (0.37, 0.54), (0, 0.54)]
        pay = [dim(soot, 0.3), dim(soot, 0.2), soot, mix(COPPER, soot, 0.45), COPPER, lit(COPPER, 0.18), dim(COPPER, 0.12), lit(COPPER, 0.5), lit(COPPER, 0.6), dim(COPPER, 0.15), mix("cart_shade", "barn_dark", 0.4), lit("cart_shade", 0.15)]
        turn(p, prof, 18, lambda i, k, q: mix(pay[i], shine[k % 9], (0, 0, 0, 0.3, 0.75, 0.75, 0.6, 0.2, 0.2, 0, 0, 0)[i]), crease=48)
        for s in (-1, 1):
            turn_at = v3(s * 0.43, 0.55, 0)
            with p.at(*turn_at):
                plank(p, (0, 0, 0), (0.05, 0.1, 0.1), dim(COPPER, 0.2))
        tube(p, [(math.sin(a) * 0.45, 0.56 + max(0, math.cos(a)) * 0.42, 0) for a in (-1.57, -1.15, -0.7, 0, 0.7, 1.15, 1.57)], 0.016, lit(IRON, 0.08), n=4)
    # A bench with what has been boiled down so far
    with p.at(1.72, 0, 0.1, ry=-0.16):
        w = mix("wood", OLD, 0.25)
        for k in range(2):
            plank(p, (0, 0.46, (k - 0.5) * 0.23), (1.1, 0.05, 0.22), p.tone(w, 0.09))
        for s in (-1, 1):
            plank(p, (s * 0.42, 0.22, 0), (0.06, 0.44, 0.4), p.tone(w, 0.07), omit="yY")
        amber = C("#C9741E")
        for x, z, s in ((-0.4, 0.04, 1.0), (-0.22, -0.06, 1.12), (-0.05, 0.06, 1.0)):
            with p.at(x, 0.485, z, s=s):
                turn(p, [(0.075, 0), (0.08, 0.02), (0.08, 0.16), (0.032, 0.23), (0.03, 0.285)], 8, lambda i, k, q: (dim(amber, 0.4), dim(amber, 0.12), lit(amber, 0.16), lit(amber, 0.3), lit(amber, 0.4))[i], crease=50)
                turn(p, [(0.036, 0.275), (0.038, 0.325), (0, 0.33)], 6, lambda i, k, q: lit("cream", 0.1))
                p.face([(-0.045, 0.05, 0.081), (0.045, 0.05, 0.081), (0.045, 0.13, 0.081), (-0.045, 0.13, 0.081)], lit("cream", 0.2), None, out=(0, 0, 1))
        m = C("metal")
        with p.at(0.3, 0.485, 0):                          # a pail of sap, still to come
            turn(p, [(0.12, 0), (0.165, 0.25), (0.175, 0.262), (0.15, 0.26), (0.14, 0.2), (0, 0.2)], 11, lambda i, k, q: (dim(m, 0.4), lit(m, 0.14), lit(m, 0.45), lit(m, 0.3), dim(m, 0.45), lit("cream", 0.1))[i], crease=50)
            tube(p, [(-0.165, 0.25, 0), (-0.12, 0.38, 0.04), (0.12, 0.38, 0.04), (0.165, 0.25, 0)], 0.01, lit(m, 0.1), n=3)
    with p.at(-1.5, 0, -0.1, ry=0.3):                      # wood for the rest of the night
        for x, y in ((-0.26, 0.09), (-0.05, 0.09), (0.17, 0.09), (-0.16, 0.25), (0.06, 0.25), (-0.04, 0.41)):
            split(p, (x, y, -0.3 + p.j(0.04)), (x + p.j(0.02), y, 0.3 + p.j(0.04)), 0.118)


@piece("spring", 43, **AIR, ao=0, grain=0.0)
def kettleLit(p):
    """Embers, and the inner ends of the logs."""
    embers(p, 0.36, 0.056)
    for a, l in LOGS:
        o = v3(math.sin(a), 0, math.cos(a))
        s = v3(o[2], 0, -o[0])
        q = o * 0.16 + v3(0, 0.195, 0)
        p.face([q - s * 0.03, q + s * 0.03, q + o * 0.17 - v3(0, 0.006, 0)], [HOT, HOT, WARM], None, out=(0, 1, 0))


LEAF = mix("leaf", "leaf_light", 0.45)


def tulip(p, q, d, r, col, inside=None):
    """Six petals, three of them in front. q: where the stem ends; d: where it looks."""
    d = unit(v3(*d))
    u = unit(np.cross(d, (0.3, 0.1, 1)))
    w = np.cross(d, u)
    c = p.tone(col, 0.06, 0.01)
    n, h = 6, r * 2.5
    f = p.rng.random() * TAU
    at = lambda k, rad, y: q + (u * math.cos(f + TAU * k / n) + w * math.sin(f + TAU * k / n)) * rad + d * y
    A = [at(k, r * 1.02, h * 0.36) for k in range(n)]
    B = [at(k, r * (0.66 if k % 2 == 0 else 0.86), h * (1.0 if k % 2 == 0 else 0.74)) for k in range(n)]
    g, m = p.group(), q + d * h * 0.45
    ca, cb = dim(c, 0.14), [lit(c, 0.34) if k % 2 == 0 else c for k in range(n)]
    with p.effects(**OWN, ghost=True):
        for k in range(n):
            j = (k + 1) % n
            p.face([q, A[k], A[j]], [mix(c, LEAF, 0.45), ca, ca], g, away=m)
            p.face([A[k], A[j], B[j], B[k]], [ca, ca, cb[j], cb[k]], g, away=m)
            p.face([B[k], B[j], m], [cb[k], cb[j], dim(c, 0.5) if inside is None else inside], g, out=d)


def daffodil(p, q, d, r, col=C("#F4CF3F"), cup=C("#EE8F22")):
    """A star with a trumpet, and it looks at whoever comes."""
    d = unit(v3(*d))
    u = unit(np.cross(d, (0.3, 1, 0.1)))
    w = np.cross(d, u)
    c = p.tone(col, 0.05, 0.01)
    f = p.rng.random() * TAU
    at = lambda a, rad, y: q + (u * math.cos(f + a) + w * math.sin(f + a)) * rad + d * y
    T = [at(TAU * k / 12, r * (1 if k % 2 == 0 else 0.56), r * (0.16 if k % 2 == 0 else 0.05)) for k in range(12)]
    K = [lit(c, 0.3) if k % 2 == 0 else dim(c, 0.1) for k in range(12)]
    with p.effects(**OWN, ghost=True):
        for s in (1, -1):
            g = p.group()
            for k in range(12):
                p.face([T[k], T[(k + 1) % 12], q + d * r * (0.04 if s > 0 else -0.14)], [K[k], K[(k + 1) % 12], mix(c, cup, 0.3) if s > 0 else LEAF], g, out=d * s)
        g, n = p.group(), 6
        A, B = [at(TAU * k / n, r * 0.22, r * 0.03) for k in range(n)], [at(TAU * k / n, r * 0.36, r * 0.52) for k in range(n)]
        for k in range(n):
            j = (k + 1) % n
            p.face([A[k], A[j], B[j], B[k]], [cup, cup, lit(cup, 0.3), lit(cup, 0.3)], g, away=q + d * r * 0.25)
            p.face([B[k], B[j], q + d * r * 0.16], [lit(cup, 0.3), lit(cup, 0.3), dim(cup, 0.35)], g, out=d)


def bed(p, spots, y0, kind, cols, high=0.3, lean=0.5, size=0.062):
    """Flowers on their stems. spots: (x, z); they lean away from the middle, each a little."""
    for k, (x, z) in enumerate(spots):
        o = v3(x, 0, z)
        h = high * (1 + p.j(0.14)) - 0.35 * (x * x + z * z) ** 0.5 * 0.3
        foot = v3(x * 0.8, y0 - 0.02, z * 0.8)
        d = unit(v3(0, 1, 0) + o * lean * 1.6 + v3(p.j(0.12), 0, p.j(0.12)))
        head = foot + v3(0, 0.02, 0) + d * h
        g = p.tone(LEAF, 0.08, 0.01)
        spike(p, head + d * 0.02, foot, 0.022, lit(g, 0.1), dim(g, 0.35))
        if kind == "tulip":
            tulip(p, head, d, size * (1 + p.j(0.1)), C(cols[k % len(cols)]))
        else:
            daffodil(p, head, d * 0.5 + unit(v3(x * 1.2 + p.j(0.3), 0.15, abs(z) * 0.3 + 0.55 if k % 3 else -0.6)) * 0.9, size * 1.55)
        for s in range(2 if k % 2 else 1):
            a = p.rng.random() * TAU
            b = v3(math.sin(a), 0, math.cos(a))
            c = p.tone(mix("leaf", "leaf_light", 0.25 + 0.5 * p.rng.random()), 0.08, 0.01)
            spike(p, foot + b * 0.02, foot + b * (0.1 + p.j(0.03)) + o * 0.25 + v3(0, h * (0.72 + p.j(0.14)), 0), 0.058, dim(c, 0.35), lit(c, 0.15), side=(b[2], 0, -b[0]))


CRATE = [(x, z) for z, xs in ((0.1, (-0.24, -0.12, 0.01, 0.13, 0.25)), (-0.0, (-0.19, -0.05, 0.07, 0.2)), (-0.1, (-0.23, -0.1, 0.03, 0.17))) for x in xs]


def crated(p, paint, kind, cols):
    """A crate of 0.64 x 0.38 x 0.24 with thirteen flowers in it, 0.62 high with them."""
    c = C(paint) if isinstance(paint, str) else paint
    for s in (-1, 1):
        for y in (0.06, 0.175):
            plank(p, (0, y, s * 0.18), (0.64, 0.105, 0.022), p.tone(c, 0.07), omit="z" if s > 0 else "Z")
        p.face([(-0.31, 0.01, s * 0.172), (0.31, 0.01, s * 0.172), (0.31, 0.23, s * 0.172), (-0.31, 0.23, s * 0.172)], dim(c, 0.7), None, out=(0, 0, s))
        p.face([(s * 0.315, 0, -0.18), (s * 0.315, 0, 0.18), (s * 0.315, 0.235, 0.18), (s * 0.315, 0.235, -0.18)], [dim(c, 0.2)] * 2 + [lit(c, 0.05)] * 2, None, out=(s, 0, 0))
        for x in (-0.285, 0.285):
            plank(p, (x, 0.118, s * 0.197), (0.05, 0.236, 0.014), lit(c, 0.12), omit="yYz" if s > 0 else "yYZ")
    p.face([(-0.315, 0.222, -0.18), (0.315, 0.222, -0.18), (0.315, 0.222, 0.18), (-0.315, 0.222, 0.18)], dim("leaf_dark", 0.35), None, out=(0, 1, 0))
    bed(p, CRATE, 0.22, kind, cols, high=0.32)


BOXES = dict(tulipsRed=("turquoise", "tulip", ("#CE2F2B", "#DB4A2C", "#C62433")), tulipsPink=(lit("cream", 0.1), "tulip", ("#E2668C", "#F0E4D8", "#D9487A")), daffodils=("denim", "daffodil", ()))
for _i, (_n, (_p, _k, _c)) in enumerate(BOXES.items()):
    _f = (lambda *s: lambda p: crated(p, *s))(_p, _k, _c)
    _f.__name__ = _n
    piece("spring", 51 + _i, **AIR, ao=0.3, reach=0.3)(_f)


@piece("spring", 57, **AIR, ao=0)
def pail(p):
    """A zinc pail of 0.3 with the yellow tulips that were left over. 0.72 high. It stands, or it hangs by its handle."""
    m = C("metal")
    turn(p, [(0.12, 0), (0.165, 0.26), (0.178, 0.275), (0.152, 0.27), (0.145, 0.2), (0, 0.2)], 12, lambda i, k, q: (dim(m, 0.45), lit(m, 0.16), lit(m, 0.5), lit(m, 0.3), dim(m, 0.5), dim("leaf_dark", 0.35))[i], crease=50)
    turn(p, [(0.137, 0.09), (0.146, 0.1), (0.14, 0.112)], 12, lambda i, k, q: lit(m, 0.35 if i == 1 else 0.05))
    bed(p, [(math.sin(k * 2.39996) * 0.13 * math.sqrt((k + 0.3) / 11), math.cos(k * 2.39996) * 0.13 * math.sqrt((k + 0.3) / 11)) for k in range(11)], 0.2, "tulip", ("#F0B92E", "#F5CF57", "#E8862E"), high=0.34, lean=2.0, size=0.064)


@piece("spring", 59, **AIR, ao=0)
def hanger(p):
    """Two cords for one pail. The nail is at 0.95 above its foot."""
    for s in (-1, 1):
        tube(p, [(s * 0.17, 0.27, 0), (s * 0.2, 0.52, 0), (0, 0.95, 0)], 0.011, mix(ROPE, "wood_dark", 0.3), n=3)


@piece("spring", 61, **AIR, ao=0)
def swag(p):
    """Green and tulips on a string, 1.6 wide, from nail to nail along x, 0.3 deep."""
    at = lambda u: v3(-0.8 + 1.6 * u, -0.3 * 4 * u * (1 - u), 0)
    tube(p, [at(k / 8) for k in range(9)], 0.018, dim(LEAF, 0.2), n=4)
    for k in range(34):
        u = (k + 0.5) / 34
        t, a = unit(at(u + 0.01) - at(u - 0.01)) * (1 if k % 2 else -1), k * 2.1
        c = p.tone(mix("leaf", "leaf_light", 0.2 + 0.6 * p.rng.random()), 0.08, 0.01)
        d = unit(t * 0.9 + v3(0, math.cos(a) * 0.8, 0.35 + 0.5 * abs(math.sin(a))))
        spike(p, at(u), at(u) + d * (0.15 + p.j(0.03)), 0.06, dim(c, 0.2), lit(c, 0.2))
    for k in range(9):
        u = (k + 0.5) / 9
        tulip(p, at(u) + v3(0, 0.0, 0.05), (p.j(0.5), -0.25 + p.j(0.5), 1), 0.062, C(("#CE2F2B", "#F0B92E", "#E2668C")[k % 3]))
    for s in (0, 1):
        q = at(s)
        for e in (-1, 1):
            spike(p, q, q + v3(e * 0.12, -0.02, 0.05), 0.07, C("cream"), lit("cream", 0.2), side=(0, 1, 0))
            spike(p, q, q + v3(e * 0.05, -0.24, 0.04), 0.055, lit("cream", 0.1), C("cream"), side=(1, 0, 0))


@piece("spring", 47, dust=0.24, reach=0.6)
def flowerCart(p):
    """The flower seller's cart: two wheels, two legs, two shelves and a striped roof. 2.7 x 1.1 x 2.45. What is for sale comes separately."""
    teal, rose, white = C("turquoise"), C("#D9708A"), lit("cream", 0.1)
    for s in (-1, 1):                                      # wheels, in the paint that was left from the barn
        with p.at(-0.38, 0.5, s * 0.52, rx=s * TAU / 4):
            R, n, w = 0.5, 14, C("barn_red")
            turn(p, [(R - 0.075, -0.03), (R, -0.03), (R, 0.03), (R - 0.075, 0.03), (R - 0.075, -0.03)], n, lambda i, k, q: (dim(w, 0.3), dim(IRON, 0.05), lit(IRON, 0.25), lit(w, 0.16), dim(w, 0.35))[i], crease=40)
            for k in range(8):
                a = TAU * (k + 0.5) / 8
                d = v3(math.sin(a), 0, math.cos(a))
                bar(p, d * 0.05, d * 0.43, 0.055, 0.04, p.tone(w, 0.06), up=(0, 1, 0))
            turn(p, [(0.1, -0.05), (0.09, 0.07), (0.05, 0.085), (0, 0.085)], 8, lambda i, k, q: (dim(w, 0.3), lit(w, 0.15), lit(IRON, 0.3), IRON)[i], crease=45)
        plank(p, (0.98, 0.29, s * 0.36), (0.075, 0.58, 0.075), p.tone(HEWN, 0.06), omit="yY")
        hewn(p, (1.05, 0.62, s * 0.38), (1.72, 0.7, s * 0.34), 0.035, 0.028, "wood_light", n=5)
    # Bed: a box of boards with a pale edge
    for s in (-1, 1):
        plank(p, (0, 0.655, s * 0.44), (2.3, 0.2, 0.04), p.tone(teal, 0.05), omit="z" if s > 0 else "Z")
        p.face([(-1.15, 0.72, s * 0.462), (1.15, 0.72, s * 0.462), (1.15, 0.75, s * 0.462), (-1.15, 0.75, s * 0.462)], white, None, out=(0, 0, s))
        plank(p, (s * 1.15, 0.655, 0), (0.04, 0.2, 0.9), p.tone(teal, 0.05), omit="x" if s > 0 else "X")
    p.face([(-1.15, 0.735, -0.45), (1.15, 0.735, -0.45), (1.15, 0.735, 0.45), (-1.15, 0.735, 0.45)], dim(HEWN, 0.15), None, out=(0, 1, 0))
    p.face([(-1.15, 0.555, -0.45), (1.15, 0.555, -0.45), (1.15, 0.555, 0.45), (-1.15, 0.555, 0.45)], dim(HEWN, 0.6), None, out=(0, -1, 0))
    # The shelf at the back, on a step
    plank(p, (0, 1.02, -0.2), (2.2, 0.045, 0.42), p.tone(HEWN, 0.05))
    p.face([(-1.08, 0.74, -0.01), (1.08, 0.74, -0.01), (1.08, 1.0, -0.01), (-1.08, 1.0, -0.01)], [dim(teal, 0.4)] * 2 + [dim(teal, 0.15)] * 2, None, out=(0, 0, 1))
    for s in (-1, 1):
        for z, y in ((0.4, 2.1), (-0.4, 2.1)):
            plank(p, (s * 1.08, (0.74 + y) / 2, z), (0.055, y - 0.74, 0.055), p.tone(white, 0.04), omit="yY")
    canopy(p, 1.3, ((0.66, 2.04), (0.0, 2.44), (-0.66, 2.04)), 9, (rose, white), drop=0.19)
    for s in (-1, 1):                                      # gable cloth
        for o in (1, -1):
            p.face([(s * 1.28 - s * 0.01 * (o < 0), 2.03, 0.62), (s * 1.28 - s * 0.01 * (o < 0), 2.41, 0), (s * 1.28 - s * 0.01 * (o < 0), 2.03, -0.62)], rose if o > 0 else dim(rose, 0.25), None, out=(s * o, 0, 0))
    # Price board. It says nothing, because the price depends.
    with p.at(0.62, 0.5, 0.47, rx=-0.08):
        plank(p, (0, 0, 0), (0.44, 0.24, 0.02), C("ink"), omit="z")
        for s in (-1, 1):
            plank(p, (0, s * 0.125, 0.004), (0.48, 0.03, 0.03), C("wood_light"), omit="z")


# ------------------------------------------------------------------ entry point
def slim(path):
    """Corners in tenths of a millimetre and normals in bytes instead of floats: nobody can tell, and a third of the file stays at home (KHR_mesh_quantization)."""
    b = open(path, "rb").read()
    n = struct.unpack_from("<I", b, 12)[0]
    j, data, out = json.loads(b[20:20 + n]), b[28 + n:], bytearray()
    small = {}
    for node in j["nodes"]:
        at = j["meshes"][node["mesh"]]["primitives"][0]["attributes"]
        top = j["accessors"][at["POSITION"]]
        size = max(map(abs, top["min"] + top["max"]))
        node["scale"] = [size] * 3                         # the node blows it up again
        small[at["POSITION"]], small[at["NORMAL"]] = (5122, "<i2", 32767 / size), (5120, "i1", 127)
    for i, a in enumerate(j["accessors"]):
        v = j["bufferViews"][a["bufferView"]]
        raw = data[v["byteOffset"]:v["byteOffset"] + v["byteLength"]]
        if i in small:
            kind, dtype, k = small[i]
            q = np.round(np.frombuffer(raw, "<f4").reshape(-1, 3) * k).astype(dtype)
            a.update(componentType=kind, normalized=True)
            if "min" in a:
                a.update(min=q.min(0).tolist(), max=q.max(0).tolist())
            raw = np.c_[q, np.zeros(len(q), dtype)].tobytes()
            v["byteStride"] = 4 * q.itemsize
        v.update(byteOffset=len(out), byteLength=len(raw))
        out += raw + b"\0" * (-len(raw) % 4)
    j["buffers"] = [dict(byteLength=len(out))]
    for k in ("extensionsUsed", "extensionsRequired"):
        j[k] = [*j.get(k, []), "KHR_mesh_quantization"]
    head = json.dumps(j, separators=(",", ":")).encode()
    head += b" " * (-len(head) % 4)
    with open(path, "wb") as f:
        f.write(struct.pack("<4sIIII", b"glTF", 2, 28 + len(head) + len(out), len(head), 0x4E4F534A) + head + struct.pack("<II", len(out), 0x004E4942) + out)


def main():
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    kit2.PIECES.update(PIECES)
    reset()
    if args and args[0] in ("look", "line"):
        px = int(args[2]) if len(args) > 2 else (420 if args[0] == "look" else 60)
        for name, (fn, seed, kw) in PIECES.items():        # to look at, a thing and its light are one
            if f"{name}Lit" in PIECES:
                kit2.PIECES[name] = ((lambda a, b: lambda p: (a(p), b(p)))(fn, PIECES[f"{name}Lit"][0]), seed, kw)
        (kit2.look if args[0] == "look" else kit2.line)(args[1], px, args[3:] or [n for n in PIECES if not n.endswith("Lit") and n != "garland"])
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
        slim(out)
        print(f"{season}.glb", total, "tris", os.path.getsize(out))


if __name__ == "__main__":
    main()
