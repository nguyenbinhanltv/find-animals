"""Small things and visitors -> public/models/kit3.glb (one node per name in docs/ART.md).

Run: blender -b --factory-startup --python blender/kit3.py
     ... -- look out.png [name,name+,name:b] [px]   every piece from the front left, in neutral light
     ... -- lineup out.png              all of them on one lawn, true to scale, next to the old kit
Modelled in game axes; see hard.py. Everything stands on the origin unless it turns, then the origin is where it turns.
"""
import math, os, sys
import numpy as np

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy  # noqa: E402
from hard import (C, Piece, TAU, blob, dim, export, lit, mix, ngon, rect, reset, smin, spheres, unit, v3)  # noqa: E402
from kit import OLD, board, strip  # noqa: E402

PIECES = {}


def piece(seed=1, **build):
    def deco(fn):
        PIECES[fn.__name__] = (fn, seed, build)
        return fn
    return deco


# ------------------------------------------------------------------ shared parts
EARTH, FRESH = mix("mud", "dirt", 0.32), mix("mud", "dirt", 0.12)
BRASS = mix("cart_yellow", "cart_shade", 0.35)
GRIN = dict(dust=0, ground=False)                 # for whatever never touches the ground


def polar(p, rings, n, col, shape=None, crease=None, facet=0.0, phase=0.0, weave=False, split=False):
    """A lathe with opinions. rings: (r, y) from the outside bottom up and inward. shape(i, a, r, y) -> (r, y) bends it,
    col(point, i, a) paints it. weave: every other ring is turned half a step. split: one colour per triangle, as in grain."""
    g = p.group(crease, facet)
    P, K, A = [], [], []
    for i, (r, y) in enumerate(rings):
        a = [phase + TAU * (k + (0.5 if weave and i % 2 else 0)) / n for k in range(n)]
        q = []
        for t in a:
            r1, y1 = shape(i, t, r, y) if shape and r > 0 else (r, y)
            q.append(v3(math.sin(t) * r1, y1, math.cos(t) * r1))
        P.append(q)
        A.append(a)
        K.append([col(q[k], i, a[k]) for k in range(n)])
    for i in range(len(rings) - 1):
        dr, dy = rings[i + 1][0] - rings[i][0], rings[i + 1][1] - rings[i][1]
        for k in range(n):
            j = (k + 1) % n
            t = A[i][k] + TAU * 0.5 / n
            out = (dy * math.sin(t), -dr, dy * math.cos(t))
            L, H = (P[i], K[i]), (P[i + 1], K[i + 1])
            if weave and i % 2:
                T = [((L, k), (L, j), (H, j)), ((L, k), (H, j), (H, k))]
            else:
                T = [((L, k), (L, j), (H, k)), ((L, j), (H, j), (H, k))]
            if not weave and not split:
                p.face([L[0][k], L[0][j], H[0][j], H[0][k]], [L[1][k], L[1][j], H[1][j], H[1][k]], g, out=out)
                continue
            for tri in T:
                q = [X[0][m] for X, m in tri]
                p.face(q, col(np.mean(q, 0), i, t) if split else [X[1][m] for X, m in tri], g, out=out)


def loft(p, rings, cols, caps=(True, True), crease=None, facet=0.0):
    """Skin over a row of closed outlines with the same number of corners. cols per ring: one colour, one per corner,
    or a (before, after) tuple of those for a hard step."""
    g = p.group(crease, facet)
    rings = [[np.array(q, float) for q in r] for r in rings]
    m = len(rings[0])

    def spread(c):
        c = [c] * m if isinstance(c, str) or np.ndim(c[0]) == 0 and not isinstance(c[0], str) else c
        return [C(x) if isinstance(x, str) else x for x in c]
    K = [tuple(spread(x) for x in c) if isinstance(c, tuple) else (spread(c),) * 2 for c in cols]
    for i in range(len(rings) - 1):
        mid = (np.mean(rings[i], 0) + np.mean(rings[i + 1], 0)) / 2
        A, B = K[i][1], K[i + 1][0]
        for k in range(m):
            j = (k + 1) % m
            p.face([rings[i][k], rings[i][j], rings[i + 1][j], rings[i + 1][k]], [A[k], A[j], B[j], B[k]], g, away=mid)
    for e, o, on in ((0, 1, caps[0]), (-1, -2, caps[1])):
        if on:
            p.face(rings[e], K[e][0], g, 0.5, out=np.mean(rings[e], 0) - np.mean(rings[o], 0))


def tube(p, pts, r, col, n=5, caps=(None, None), up=None, scale=None, **kw):
    """Bent pipe."""
    if up is None:
        d = unit(np.array(pts[-1], float) - np.array(pts[0], float))
        up = (0, 1, 0) if abs(d[1]) < 0.8 else (0, 0, 1)
    p.sweep(pts, ngon(r, n, TAU / 4), col, tags=[0] * n, caps=caps, up=up, scale=scale, **kw)


def bar(p, a, b, w, h, col, up=(0, 1, 0), caps=("flat", "flat"), **kw):
    """Four-sided stick, 12 triangles, for everything too small to deserve a chamfer."""
    p.sweep([a, b], [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)], col, tags=[0] * 4, up=up, caps=caps, **kw)


def clod(p, c, r, col, n=5):
    """A lump of earth or a small stone: five sides and a top, no bottom."""
    ph = p.rng.random() * TAU
    g = p.group(facet=0.6)
    c = np.array(c, float)
    lo = [c + v3(math.sin(ph + TAU * k / n) * r * (1 + p.j(0.18)), -0.2 * r, math.cos(ph + TAU * k / n) * r * (1 + p.j(0.18))) for k in range(n)]
    hi = [c + v3(math.sin(ph + TAU * k / n) * r * 0.66, r * (0.55 + p.j(0.12)), math.cos(ph + TAU * k / n) * r * 0.66) for k in range(n)]
    k0 = p.tone(col, 0.08)
    for k in range(n):
        j = (k + 1) % n
        p.face([lo[k], lo[j], hi[j], hi[k]], [dim(k0, 0.25)] * 2 + [lit(k0, 0.06)] * 2, g, away=c - v3(0, r, 0))
    p.face(hi, lit(k0, 0.14), g, out=(0, 1, 0))


def tuft(p, c, count, h, spread, cols=("grass", "grass_light"), w=0.07, lean=0.55):
    for i in range(count):
        a = i * 2.4 + p.j(0.4)
        k = p.tone(p.rng.choice(cols), 0.06, 0.01)
        b = v3(*c) + v3(math.sin(a), 0, math.cos(a)) * spread * (0.3 + 0.3 * (i % 3))
        hh = h * (1 - 0.13 * (i % 4))
        p.tent(b, b + v3(math.sin(a) * lean * hh, hh, math.cos(a) * lean * hh), w, mix(k, "grass_dark", 0.7), lit(k, 0.16))


def flat(p, c, u, v, pts, col, n=None):
    """Painted shape on a surface: pts in (u, v), facing u x v."""
    c, u, v = (np.array(q, float) for q in (c, u, v))
    p.face([c + u * x + v * y for x, y in pts], col, None, out=np.cross(u, v) if n is None else n)


def post(p, h, w, col, foot=0.0, lean=(0, 0), cap=0.03, n=2):
    """Square timber, chamfered, darker where it meets the weather."""
    ys = [foot + (h - foot) * i / n for i in range(n + 1)]
    ys[-1] -= cap
    f = lambda y: v3(lean[0] * max(0, y) / h, y, lean[1] * max(0, y) / h)
    c = [dim(col, 0.14)] + [lit(col, 0.05 * i / n) for i in range(1, n + 1)]
    p.sweep([f(y) for y in ys], rect(w, w, w * 0.2), c, up=(0, 0, 1), caps=(None, "bevel"), b=cap, cap_col=lit(col, 0.3))


# ------------------------------------------------------------------ holes and heaps
@piece(3, dust=0.1, reach=0.4, ao=0.75)
def burrow(p):
    """Three rooms, no view. The doorstep was somebody's idea of a proper address."""
    dome = lambda x, z: 0.33 * np.clip(np.cos(np.clip(np.sqrt(x * x + (z + 0.04) ** 2) / 0.7, 0, 1) * math.pi / 2), 0, 1) ** 1.35
    brow = spheres([(0, 0.15, 0.2, 0.3, 0.2, 0.25), (-0.24, 0.05, 0.28, 0.15, 0.13, 0.2), (0.24, 0.05, 0.28, 0.15, 0.13, 0.2)], 0.08)

    def hole(x, y, z):                                     # a tunnel that dips, arched, with a floor
        t = np.clip((0.75 - z) / 0.95, 0, 1)
        yy = 0.105 - 0.02 * t
        r = 0.175 - 0.02 * t
        d = np.sqrt((x * 0.98) ** 2 + ((y - yy) * 1.02) ** 2) - r
        return np.maximum(np.maximum(d, 0.014 - y), -0.2 - z)

    def sdf(x, y, z):
        lump = 0.012 * np.sin(x * 15 + 1) * np.sin(z * 13 + 2) * np.clip(y * 8, 0, 1)
        d = smin((y - dome(x, z)) * 0.8, brow(x, y, z), 0.06) + lump
        d = np.minimum(d, np.maximum(y - 0.014, np.sqrt(x * x + z * z) - 0.68))
        return np.maximum(np.maximum(d, -hole(x, y, z)), -0.05 - y)
    V, F = blob(sdf, (-0.8, -0.08, -0.8), (0.8, 0.42, 0.8), 0.028, 232)
    F = [f for f in F if V[list(f)][:, 1].max() > 0.008]

    def paint(q, n):
        inside = hole(*q) < 0.012 and q[2] < 0.5
        if inside:
            return mix(dim(FRESH, 0.35), dim("ink", 0.55), np.clip((0.47 - q[2]) / 0.13, 0, 1))
        k = 0.5 + 0.5 * math.sin(q[0] * 11 + q[2] * 7) * math.sin(q[2] * 9)
        c = mix(FRESH, "dirt", 0.1 + 0.25 * k + 0.25 * max(0, n[1]))
        return lit(c, 0.16) if q[1] > 0.17 and q[2] > 0.25 else c
    p.raw(V, F, paint, facet=0.4)
    with p.effects(dust=0):
        # One flat stone in front of the door.
        st = p.tone("stone", 0.05)
        out = [(-0.17, 0.545), (-0.06, 0.515), (0.1, 0.52), (0.18, 0.57), (0.14, 0.665), (-0.02, 0.69), (-0.15, 0.65)]
        g = p.group()
        up = [v3(x * 0.93, 0.042, (z - 0.6) * 0.9 + 0.6) for x, z in out]
        for i in range(len(out)):
            j = (i + 1) % len(out)
            p.face([(out[i][0], 0, out[i][1]), (out[j][0], 0, out[j][1]), up[j], up[i]], [dim(st, 0.3)] * 2 + [lit(st, 0.25)] * 2, g, 0.1, away=(0, 0.01, 0.6))
        p.face(up, lit(st, 0.1), g, out=(0, 1, 0))
        for x, z, h in ((-0.2, -0.02, 0.17), (0.16, -0.16, 0.14), (-0.45, 0.22, 0.13), (0.47, 0.16, 0.14), (0.05, -0.5, 0.13)):
            tuft(p, (x, float(dome(x, z)) + (0.01 if abs(x) < 0.3 else -0.01), z), 4, h * 1.1, 0.09, w=0.065)
        for s, y in ((-1, 0.245), (1, 0.262)):                # roots over the door
            tube(p, [(s * 0.03, 0.275, 0.36), (s * 0.07, y + 0.015, 0.455), (s * 0.085, y - 0.055, 0.46)], 0.011, dim("wood", 0.15), n=3, caps=(None, "flat"), up=(1, 0, 0), scale=[1.2, 1, 0.5])
        for x, z, r in ((-0.4, 0.5, 0.05), (0.36, 0.56, 0.035), (0.31, 0.5, 0.055)):
            clod(p, (x, 0.012, z), r, EARTH)


@piece(9, dust=0.05, reach=0.25, dust_h=0.1)
def dirtHeap(p):
    def col(q, i, a):
        return p.tone(mix(FRESH, "dirt", 0.12 + 0.6 * q[1] / 0.2), 0.09, 0.015)
    polar(p, [(0.33, 0), (0.25, 0.07), (0.15, 0.155), (0.05, 0.195), (0, 0.2)], 9, col, weave=True, facet=0.55,
          shape=lambda i, a, r, y: (r * (1 + p.j(0.05 if i else 0.03)), y + (p.j(0.012) if 0 < i < 3 else 0)))
    for x, z, r in ((0.24, 0.17, 0.042), (-0.27, 0.1, 0.034), (0.02, 0.29, 0.03), (-0.12, -0.27, 0.035)):
        clod(p, (x, 0.01, z), r, EARTH)
    # A worm, taking stock.
    w = [v3(0.06, 0.13, 0.13), v3(0.07, 0.19, 0.15), v3(0.09, 0.225, 0.19), v3(0.125, 0.215, 0.215)]
    tube(p, w, 0.014, [C("pink_dark"), C("pink"), lit("pink", 0.1), C("pink")], n=4, caps=(None, "flat"), up=(1, 0, 0), scale=[1, 1.1, 1, 0.7])


@piece(5, dust=0.04, reach=0.5, dust_h=0.1)
def grainHeap(p):
    """Lunch for everybody, and nobody asks who paid."""
    def col(q, i, a):
        r = p.rng.random()
        c = C("hay") if r < 0.5 else C("hay_light") if r < 0.9 else mix("hay", "orange", 0.45)
        return p.tone(c, 0.07)
    lobes = lambda a: 1 + 0.035 * math.sin(a * 3 + 1) + 0.03 * math.sin(a * 5 + 2.2)
    with p.effects(tint=0.6, grain=0.4, ao=0.7):
        polar(p, [(1.62, 0.0), (1.42, 0.10), (1.08, 0.27), (0.74, 0.48), (0.40, 0.66), (0.0, 0.75)], 15, col, weave=True, split=True, facet=0.5,
              shape=lambda i, a, r, y: (r * (lobes(a) if i < 4 else 1) * (1 + p.j(0.02)), max(0, y + (p.j(0.022) if i else 0))))
    for i in range(22):                                    # what did not stay on the heap
        a, r = i * 2.4, 1.5 + 0.19 * p.rng.random()
        q = v3(math.sin(a) * r, 0.0, math.cos(a) * r)
        d = v3(p.j(1), 0, p.j(1))
        c = p.tone(p.rng.choice(("hay", "hay_light", "hay_dark")), 0.06)
        p.tent(q - unit(d) * 0.05, q + unit(d) * 0.05 + v3(0, 0.035, 0), 0.07, c, lit(c, 0.2))
    # The sack it came in, lying down with its mouth open. It said nothing either.
    sk, r = mix("trim", "wood", 0.34), C("barn_red")
    dk = dim(sk, 0.3)
    with p.at(0.74, 0.27, 0.98, ry=-1.0, rz=-0.16):
        n = 9
        sec = []
        for x, h, d, y in ((-0.46, 0.08, 0.17, -0.03), (-0.38, 0.19, 0.28, 0.01), (-0.14, 0.255, 0.33, 0.03), (-0.02, 0.255, 0.33, 0.03), (0.24, 0.2, 0.28, 0.0), (0.37, 0.215, 0.315, -0.01)):
            sec.append([v3(x + 0.03 * math.sin(k * 2.1) * (x > 0.3), y + h * math.sin(TAU * k / n + 0.39) * (1 + p.j(0.04)), d * math.cos(TAU * k / n + 0.39)) for k in range(n)])
        loft(p, sec, [dk, sk, (lit(sk, 0.1), lit(r, 0.05)), (r, lit(sk, 0.1)), dk, lit(sk, 0.25)], caps=(True, False), facet=0.3)
        rim, deep = sec[-1], [q * v3(0.72, 0.78, 0.78) for q in sec[-1]]
        for k in range(n):
            j = (k + 1) % n
            p.face([rim[k], rim[j], deep[j], deep[k]], [lit(sk, 0.3)] * 2 + [dim(sk, 0.75)] * 2, None, out=v3(1, 0, 0) - 0.8 * unit((rim[k] + rim[j]) * v3(0, 1, 1)))
        p.face(deep, [dim("hay", 0.15 if q[1] < 0 else 0.55) for q in deep], None, out=(1, 0, 0))


@piece(11, dust=0, reach=0.12, ao=0.7)
def carrotHole(p):
    ramp = [dim(FRESH, 0.1), lit(EARTH, 0.1), lit(EARTH, 0.18), dim("ink", 0.1), dim("ink", 0.4)]
    polar(p, [(0.12, 0), (0.1, 0.03), (0.075, 0.042), (0.045, 0.012), (0, 0.006)], 9, lambda q, i, a: p.tone(ramp[i], 0.06, 0.01),
          facet=0.5, shape=lambda i, a, r, y: (r * (1 + p.j(0.07)), y * (1 + p.j(0.22))))
    for x, z, r in ((0.095, 0.06, 0.022), (-0.1, 0.045, 0.018), (0.02, -0.11, 0.02)):
        clod(p, (x, 0.004, z), r, EARTH, n=4)


# ------------------------------------------------------------------ the vegetable garden
def carrot_top(p, c, h, n=6):
    """A fountain of feathery leaves: each rises, then thinks better of it."""
    for i in range(n):
        a = i * 2.4 + p.j(0.25)
        k = mix(p.tone(mix("leaf", "leaf_light", (0.1, 0.9, 0.5)[i % 3]), 0.05, 0.01), "sunflower", 0.13)
        o = 0.22 + 0.42 * (i % 3)
        f, up = v3(math.sin(a), 0, math.cos(a)), v3(0, 1, 0)
        hh = h * (1.05 - 0.1 * (i % 3))
        p.leaf(v3(*c) + f * 0.012, f * o + up, up * 0.9 - f * 0.5, hh, hh * 0.36, lit(k, 0.08), tip=lit(k, 0.3), curl=0.2)


TUFTS = [(-1.2, 0.15), (-0.72, -0.15), (-0.24, 0.14), (0.24, -0.15), (0.72, 0.15), (1.2, -0.14)]


@piece(13, dust=0.15, reach=0.35, dust_h=0.12)
def carrotBed(p):
    """Six carrots, all accounted for."""
    w = C("wood")
    for s in (-1, 1):
        c = p.tone(w, 0.08)
        board(p, (-1.5, 0.075, s * 0.422), (1.5, 0.08 + p.j(0.006), s * 0.422), 0.055, 0.155, [c, lit(c, 0.06)], bevel=0.014, cap_col=lit(c, 0.3), skip=(0,))
        c = p.tone(w, 0.08)
        board(p, (s * 1.468, 0.075, -0.39), (s * 1.468, 0.075, 0.39), 0.06, 0.14, c, bevel=0.014, caps=(None, None), skip=(0,))
        for z in (-0.385, 0.385):
            bar(p, (s * 1.428, 0.06, z), (s * 1.428, 0.185, z), 0.07, 0.07, lit(OLD, 0.1), up=(0, 0, 1), caps=(None, "flat"))
    nx, zs = 6, (-0.4, -0.2, 0.0, 0.2, 0.4)
    ridge = lambda x, k: (0.095, 0.15, 0.105, 0.15, 0.095)[k]
    g = p.group(facet=0.45)
    P = [[v3(-1.44 + 2.88 * i / nx, ridge(0, k) + p.j(0.012), z + (p.j(0.02) if 0 < k < 4 else 0)) for k, z in enumerate(zs)] for i in range(nx + 1)]
    K = [[p.tone(mix(FRESH, "dirt", 0.1 if k % 2 == 0 else 0.34), 0.07, 0.01) for k in range(5)] for _ in range(nx + 1)]
    for i in range(nx):
        for k in range(4):
            p.face([P[i][k], P[i + 1][k], P[i + 1][k + 1], P[i][k + 1]], [K[i][k], K[i + 1][k], K[i + 1][k + 1], K[i][k + 1]], g, out=(0, 1, 0))
    for x, z in TUFTS:
        y = 0.14
        o = p.tone("orange", 0.05)
        with p.at(x, 0, z):
            p.lathe([(0.082, y - 0.02), (0.0, y + 0.14)], 5, [dim(o, 0.1), lit(o, 0.12)], crease=70, phase=p.rng.random())
            with p.effects(ao=0.2, tint=0.3, ghost=True):
                carrot_top(p, (0, y + 0.07, 0), 0.4, 6)


@piece(15, dust=0, reach=0.1, ao=0.5)
def carrot(p):
    """Evidence. Lies along x, crown towards -x."""
    o = C("orange")
    y = 0.027
    path = [(-0.045, y, 0), (-0.03, y + 0.001, 0), (0.03, y - 0.003, 0.003), (0.085, y - 0.011, 0.002), (0.125, 0.007, -0.006)]
    p.sweep(path, ngon(0.027, 7, 0.2), [dim(o, 0.12), lit(o, 0.06), o, lit(o, 0.05), dim(o, 0.1)], tags=[0] * 7, caps=("flat", "flat"),
            scale=[0.72, 1.0, 0.86, 0.52, 0.14], cap_col=dim(mix(o, "leaf", 0.3), 0.15))
    for x, t in ((-0.005, 0.5), (0.04, -0.4), (0.07, 0.3)):      # growth rings, in case anyone asks its age
        r = 0.0265 - max(0, x) * 0.1
        a0, a1 = 0.3 + t, 1.5 + t
        q = [v3(x + e, y + math.cos(a) * r * 1.03 - max(0, x) * 0.09, math.sin(a) * r * 1.03) for e, a in ((-0.003, a0), (0.003, a0), (0.003, (a0 + a1) / 2), (0.002, a1), (-0.002, a1), (-0.003, (a0 + a1) / 2))]
        p.face(q, dim(o, 0.45), None, out=(0, math.cos((a0 + a1) / 2), math.sin((a0 + a1) / 2)))
    for i, (b, up, l) in enumerate(((0.0, 0.35, 0.10), (0.55, 0.12, 0.095), (-0.55, 0.16, 0.1), (0.25, 0.75, 0.075), (-0.25, 0.02, 0.085))):
        k = p.tone(p.rng.choice(("leaf", "leaf_light")), 0.06, 0.01)
        p.leaf((-0.043, y, 0), (-math.cos(b), up, math.sin(b)), (0, 1, 0), l, 0.036, k, tip=lit(k, 0.2), curl=0.25)


# ------------------------------------------------------------------ nest
@piece(17, dust=0.12, reach=0.25, dust_h=0.1)
def nest(p):
    hay, hi, lo = C("hay"), C("hay_light"), C("hay_dark")
    ramp = [dim(lo, 0.2), hay, hi, lit(hi, 0.1), hay, dim(lo, 0.12), lo]
    polar(p, [(0.33, 0), (0.41, 0.075), (0.37, 0.155), (0.29, 0.19), (0.215, 0.14), (0.16, 0.06), (0, 0.045)], 12,
          lambda q, i, a: p.tone(ramp[i], 0.07, 0.015), facet=0.4, shape=lambda i, a, r, y: (r * (1 + p.j(0.03)), y * (1 + p.j(0.07))))

    for i in range(46):                                    # every straw has been considered
        a = i * 2.4 + p.j(0.2)
        row = i % 4
        r, y = ((0.40, 0.06), (0.375, 0.135), (0.3, 0.188), (0.2, 0.11))[row]
        s = 1 if p.rng.random() < 0.7 else -1
        out = v3(math.sin(a), 0, math.cos(a))
        t = v3(math.cos(a), 0, -math.sin(a)) * s
        l = 0.17 + 0.07 * p.rng.random()
        c = p.tone(p.rng.choice(("hay_light", "straw", "hay", "hay_dark")), 0.06)
        b = out * r + v3(0, y, 0)
        e = b + t * l + out * ((-0.01, 0.015, 0.02, -0.01)[row] + p.j(0.015)) + v3(0, p.j(0.03) + (0.012 if row else 0), 0)
        rr = math.hypot(e[0], e[2])
        if rr > 0.44:
            e[0], e[2] = e[0] * 0.44 / rr, e[2] * 0.44 / rr
        p.tent(b - t * 0.03, e, 0.034, c, lit(c, 0.3))
    for i in range(7):                                     # soft bottom
        a = i * 0.9
        p.tent((math.sin(a) * 0.14, 0.05, math.cos(a) * 0.14), (math.sin(a + 2.6) * 0.1, 0.075, math.cos(a + 2.6) * 0.1), 0.04, C("hay"), C("hay_light"))
    w = C("white")                                         # one feather, left as a receipt
    p.leaf((0.2, 0.2, 0.2), (0.5, 0.5, 0.35), (-0.3, 0.8, 0.5), 0.13, 0.045, w, tip=lit(w, 0.3), curl=0.3)


@piece(19, dust=0, ao=0.35, reach=0.06, grain=0.03)
def egg(p):
    c = mix("cream", "orange", 0.16)
    p.lathe([(0, 0), (0.0135, 0.003), (0.0218, 0.0165), (0.0222, 0.029), (0.0172, 0.046), (0.0085, 0.057), (0, 0.06)], 9,
            [dim(c, 0.3), dim(c, 0.22), c, lit(c, 0.12), lit(c, 0.25), lit(c, 0.35), lit(c, 0.4)], crease=90)


# ------------------------------------------------------------------ posts
@piece(21, dust=0.25, reach=0.35)
def loosePost(p):
    """Has been holding up the fence out of habit. Goes below ground, so that it can be tipped over."""
    c = p.tone(OLD, 0.04)
    p.sweep([(0, -0.16, 0), (0.012, 0.5, 0), (0.02, 1.02, 0)], rect(0.132, 0.126, 0.03), [dim(c, 0.3), c, lit(c, 0.08)], up=(0, 0, 1), caps=("flat", "bevel"), b=0.032, cap_col=lit(c, 0.32))
    # A clump that comes along when the post goes.
    ramp = [dim(FRESH, 0.5), dim(FRESH, 0.35), FRESH, lit(EARTH, 0.12), EARTH, dim(FRESH, 0.3)]
    polar(p, [(0, -0.17), (0.13, -0.13), (0.215, -0.02), (0.2, 0.045), (0.115, 0.085), (0.06, 0.05)], 9, lambda q, i, a: p.tone(ramp[i], 0.07, 0.01),
          facet=0.55, shape=lambda i, a, r, y: (r * (1 + p.j(0.09)), y + (p.j(0.015) if i > 1 else 0)))
    for x, z, r in ((0.2, 0.1, 0.045), (-0.19, 0.12, 0.05), (-0.1, -0.2, 0.045), (0.13, -0.17, 0.035)):
        clod(p, (x, 0.012, z), r, EARTH)
    for y, h in ((0.77, 0.15), (0.33, 0.15)):               # mortises where the rails used to be
        for s in (-1, 1):
            x = s * 0.0675 + 0.012 * y / 0.5
            flat(p, (x + s * 0.003, y, 0), (0, 0, -s), (0, 1, 0), [(-0.03, -h / 2), (0.03, -h / 2), (0.03, h / 2), (-0.03, h / 2)], [dim("wood_dark", 0.65)] * 2 + [dim("wood_dark", 0.4)] * 2)
    fresh = C("wood_light")
    bar(p, (0.05, 0.765, 0), (0.17, 0.745, 0.004), 0.05, 0.115, [p.tone(OLD, 0.05), lit(fresh, 0.2)], caps=(None, "flat"), cap_col=lit(fresh, 0.35))
    for y, l in ((0.79, 0.09), (0.735, 0.06), (0.71, 0.1)):
        p.tent((0.155, y, 0), (0.17 + l, y - 0.01, 0.004), 0.045, mix(fresh, OLD, 0.3), lit(fresh, 0.5))
    # Split along the grain, and a red rag so that somebody would fix it. Nobody did.
    flat(p, (0.0, 0.74, 0.0665), (1, 0, 0), (0, 1, 0), [(0.012, -0.2), (0.022, 0.02), (0.02, 0.26), (0.008, 0.05)], dim("wood_dark", 0.55))
    r = C("barn_red")
    p.lathe([(0.094, 0.545), (0.1, 0.57), (0.094, 0.605)], 4, [dim(r, 0.3), lit(r, 0.08), lit(r, 0.2)], phase=TAU / 8, crease=30)
    for dx, l in ((0.02, 0.15), (-0.035, 0.11)):
        q = v3(0.04, 0.57, 0.078)
        p.leaf(q, (dx * 6, -1, 0.25), (0, 0.1, 1), l, 0.06, r, tip=lit(r, 0.12), curl=0.1)


@piece(23, dust=0.25, reach=0.3)
def rubPost(p):
    """Every back on this farm has an appointment here. Two bands of sisal, and between them the place."""
    n = 8
    w, s = C("wood"), C("straw")
    pol, gap = lit("wood_light", 0.22), dim(s, 0.62)
    rings, cols, tilt = [(0.13, 0), (0.122, 0.13)], [dim(w, 0.35), dim(w, 0.12)], [0, 0]

    def wind(y, turns, pitch=0.1):
        for _ in range(turns):
            k = p.tone(s, 0.07)
            rings.extend([(0.12, y), (0.139, y + pitch * 0.45)])
            cols.extend([(gap, dim(k, 0.35)), lit(k, 0.14)])
            tilt.extend([0.022, 0.022])
            y += pitch
        rings.append((0.12, y))
        cols.append((gap, dim(w, 0.1)))
        tilt.append(0.022)
    wind(0.15, 3)
    rings += [(0.101, 0.56), (0.103, 0.68)]
    cols += [pol, lit(pol, 0.1)]
    tilt += [0, 0]
    wind(0.75, 2)
    rings += [(0.122, 1.095), (0.1, 1.118), (0, 1.118)]    # sawn off by eye
    cols += [lit(w, 0.05), (lit(w, 0.35), dim("wood_light", 0.1)), lit("wood_light", 0.3)]
    tilt += [0.032, 0.03, 0]
    p.lathe(rings, n, cols, crease=42, phase=TAU / 16, radial=lambda k, i: (1, tilt[i] * math.sin(TAU * k / n + (0.9 if i > 12 else 0))),
            seg=lambda k: (lambda c: dim(c, 0.07) if k % 3 == 0 else c))
    tube(p, [(0.10, 0.94, 0.085), (0.125, 0.85, 0.11), (0.11, 0.76, 0.125)], 0.018, [s, lit(s, 0.1), s], n=3, caps=(None, "flat"), scale=[1, 1, 0.9])
    for a, yy, c in ((0.25, 0.74, "white"), (-0.9, 0.40, "orange_dark"), (-0.5, 0.86, "white")):   # hair, various
        q = v3(math.sin(a) * 0.13, yy, math.cos(a) * 0.13)
        p.tent(q + v3(0, 0.02, 0), q * v3(1.12, 1, 1.12) + v3(0.012, -0.075, 0), 0.04, dim(c, 0.12), lit(c, 0.1))
    for a, r in ((0.5, 0.045), (2.6, 0.05), (4.6, 0.045)):
        clod(p, (math.sin(a) * 0.14, 0.008, math.cos(a) * 0.14), r, EARTH, n=4)


@piece(25, dust=0.25, reach=0.4)
def trapcam(p):
    """Patient. Has no opinion about what it sees, only pictures."""
    w, lea = C("wood"), dim("wood_dark", 0.15)
    post(p, 1.03, 0.115, p.tone(OLD, 0.04), lean=(0.0, 0.0), cap=0.01)
    for s in (-1, 1):                                      # wedges
        bar(p, (s * 0.15, 0, 0.0), (s * 0.055, 0.2, 0.0), 0.07, 0.05, dim(OLD, 0.12), up=(0, 0, 1), caps=(None, "flat"))
    bar(p, (-0.17, 1.03, 0), (0.17, 1.03, 0), 0.25, 0.035, lit(w, 0.12))
    Y = 1.15
    b = p.tone(mix(w, "wood_dark", 0.3), 0.03)
    p.box((0, Y, 0), (0.285, 0.205, 0.205), 0.018, b, ecol=lit("wood_light", 0.1), omit="y")
    strip(p, (0, Y - 0.085, 0.1), (0, Y + 0.085, 0.1), (0, 0, 1), 0.2, 0.012, C("turquoise_dark"), bevel=0.01)
    with p.at(0, Y, 0.108, rx=math.pi / 2):                # the eye
        m = BRASS
        p.lathe([(0.082, 0), (0.076, 0.022), (0.06, 0.026), (0.058, 0.07), (0.071, 0.088), (0.05, 0.092), (0.04, 0.055), (0, 0.066)], 8,
                [dim(m, 0.2), lit(m, 0.25), dim(m, 0.25), (m, lit(m, 0.1)), lit(m, 0.45), (lit(m, 0.2), dim("ink", 0.2)), C("ink"), mix("ink", "turquoise_dark", 0.5)], crease=45)
    with p.effects(ao=0, tint=0, grain=0, ghost=True):
        flat(p, (-0.015, Y + 0.017, 0.177), (1, 0, 0), (0, 1, 0), [(-0.011, -0.004), (0.0, -0.01), (0.012, 0.006), (0.0, 0.011)], lit("white", 0.3))
    for x in (-0.117, 0.117):                              # belts
        d = 0.014
        for a, e, n in (((x, 1.03, 0.1025), (x, 1.2525, 0.1025), (0, 0, 1)), ((x, 1.2525, 0.11), (x, 1.2525, -0.11), (0, 1, 0)), ((x, 1.2525, -0.1025), (x, 1.03, -0.1025), (0, 0, -1))):
            strip(p, a, e, n, 0.03, d, lea, bevel=0.006)
    for y in (0.965, 0.89):
        p.lathe([(0.0885, y - 0.02), (0.0885, y + 0.02)], 4, [dim(lea, 0.1), lit(lea, 0.15)], phase=TAU / 8, crease=30)
    bar(p, (0.01, 1.277, -0.03), (0.01, 1.277, 0.08), 0.085, 0.046, lit(b, 0.1))            # viewfinder
    flat(p, (0.01, 1.277, 0.0815), (1, 0, 0), (0, 1, 0), [(-0.024, -0.011), (0.024, -0.011), (0.024, 0.012), (-0.024, 0.012)], dim("turquoise_dark", 0.5))
    # Flash dish on its own little arm
    bar(p, (0.13, 1.19, 0.03), (0.215, 1.19, 0.03), 0.02, 0.02, C("metal_dark"), caps=(None, None))
    with p.at(0.215, 1.19, 0.03, rx=math.pi / 2):
        m = C("metal")
        p.lathe([(0.0, -0.02), (0.03, -0.01), (0.068, 0.05), (0.06, 0.05), (0, 0.012)], 8, [dim(m, 0.3), dim(m, 0.15), lit(m, 0.3), (lit(m, 0.5), lit("cream", 0.3)), C("sunflower")], crease=60)


@piece(27, dust=0.25, reach=0.5)
def bellPost(p):
    """Rung for lunch, and for reasons."""
    c = p.tone(OLD, 0.03)
    w = 0.145
    p.sweep([(0, 0, 0), (0, 1.0, 0), (0, 1.86, 0)], rect(w, w, 0.028), [dim(c, 0.14), c, lit(c, 0.06)], up=(0, 0, 1), caps=(None, None))
    t = C("turquoise")
    p.lathe([(0.098, 1.1), (0.108, 1.11), (0.108, 1.235), (0.098, 1.245)], 4, [dim(t, 0.3), t, lit(t, 0.1), lit(t, 0.35)], phase=TAU / 8, crease=30)
    r = C("roof_shade")                                    # a hat, for the weather
    p.lathe([(0, 1.835), (0.155, 1.835), (0.165, 1.86), (0, 1.95)], 4, [dim(c, 0.4), (dim(c, 0.4), lit(r, 0.2)), (lit(r, 0.3), r), lit(r, 0.15)], phase=TAU / 8, crease=20)
    a = p.tone("wood", 0.03)
    board(p, (0, 1.79, 0.0), (0, 1.79, 0.42), 0.075, 0.085, a, bevel=0.014, caps=(None, "flat"), cap_col=lit(a, 0.3))
    p.sweep([(0, 1.5, 0.05), (0, 1.57, 0.11), (0, 1.75, 0.17)], [(-0.028, -0.03), (0.028, -0.03), (0.028, 0.03), (-0.028, 0.03)], dim(a, 0.1), tags=[0] * 4, up=(1, 0, 0), caps=(None, None))
    iron = C("metal_dark")
    bar(p, (0, 1.8, 0.3), (0, 1.715, 0.3), 0.03, 0.03, iron, up=(0, 0, 1))
    strip(p, (-0.04, 1.833, 0.3), (0.04, 1.833, 0.3), (0, 1, 0), 0.06, 0.012, iron, bevel=0.008)
    for s in (-1, 1):
        flat(p, (s * 0.0385, 1.79, 0.3), (0, 0, -s), (0, 1, 0), [(-0.03, -0.045), (0.03, -0.045), (0.03, 0.045), (-0.03, 0.045)], iron)
    # A hook for the rope, never used
    bar(p, (0, 0.98, 0.07), (0, 0.98, 0.115), 0.03, 0.03, iron)
    bar(p, (-0.045, 0.98, 0.115), (0.045, 0.98, 0.115), 0.022, 0.022, iron)
    for x, z, r_ in ((0.12, 0.07, 0.075), (-0.11, 0.1, 0.085), (-0.1, -0.1, 0.07), (0.09, -0.12, 0.08)):
        clod(p, (x, 0.01, z), r_, C("stone"))


@piece(29, reach=0.15, ao=0.5, **GRIN)
def bellSwing(p):
    b = BRASS
    n = 11
    p.lathe([(0, -0.085), (0.075, -0.125), (0.115, -0.265), (0.14, -0.278), (0.15, -0.262), (0.128, -0.225), (0.103, -0.17), (0.092, -0.1), (0.06, -0.055), (0, -0.045)], n,
            [dim(b, 0.9), dim(b, 0.85), dim(b, 0.6), (lit(b, 0.1), lit(b, 0.2)), lit(b, 0.4), (b, dim(b, 0.18)), lit(b, 0.05), lit(b, 0.1), lit(b, 0.3), b], crease=42,
            seg=lambda k: (lambda c: lit(c, 0.14) if k in (1, 2) else dim(c, 0.1) if k in (6, 7, 8) else c))
    for i in range(6):                                     # the eye it hangs by
        t0, t1 = TAU * i / 6, TAU * (i + 1) / 6
        q = lambda t, r, z: v3(math.sin(t) * r, -0.022 + math.cos(t) * r, z)
        for z in (-0.013, 0.013):
            p.face([q(t0, 0.032, z), q(t1, 0.032, z), q(t1, 0.014, z), q(t0, 0.014, z)], dim(b, 0.25), None, out=(0, 0, z))
        p.face([q(t0, 0.032, -0.013), q(t1, 0.032, -0.013), q(t1, 0.032, 0.013), q(t0, 0.032, 0.013)], dim(b, 0.05), None, out=q((t0 + t1) / 2, 1, 0))
    tube(p, [(0, -0.09, 0), (0.0, -0.27, 0)], 0.01, C("metal_dark"), n=3)
    p.lathe([(0, -0.325), (0.032, -0.3), (0.03, -0.272), (0, -0.25)], 6, [C("metal_dark"), C("metal_dark"), lit("metal_dark", 0.2), C("metal_dark")], crease=90)
    s = C("straw")
    tube(p, [(0, -0.31, 0), (0.008, -0.5, 0.004), (0.0, -0.66, 0)], 0.012, [dim(s, 0.1), s, lit(s, 0.1)], n=4)
    t = C("turquoise")                                     # a tassel at muzzle height
    p.lathe([(0.0, -0.765), (0.036, -0.76), (0.02, -0.675), (0.026, -0.66), (0, -0.635)], 6, [dim(t, 0.4), (dim(t, 0.4), t), lit(t, 0.15), lit(t, 0.3), t], crease=50)


@piece(31, dust=0.25, reach=0.5, dust_h=0.4)
def loudspeaker(p):
    """The voice of the cooperative. Sees everything, repeats most of it."""
    c = p.tone(OLD, 0.02)
    p.log((0, 0, 0), (0.0, 3.06, 0), 0.085, 0.058, [dim(c, 0.12), lit(c, 0.06)], n=7, caps=(None, None))
    p.lathe([(0.064, 3.03), (0.066, 3.06), (0, 3.1)], 7, [dim("roof_shade", 0.2), C("roof_shade"), lit("roof_shade", 0.25)], crease=50)
    bar(p, (-0.34, 2.72, 0.07), (0.34, 2.72, 0.07), 0.055, 0.07, p.tone("wood", 0.04))
    for s, yy, turn in ((-1, 2.72, -0.5), (1, 2.74, 0.55)):
        m = p.tone(mix("metal", "stone", 0.35), 0.03)
        md = C("metal_dark")
        with p.at(s * 0.235, yy + 0.02, 0.1, ry=turn):
            with p.at(rx=math.pi / 2 + 0.1):
                p.lathe([(0, -0.115), (0.09, -0.1), (0.092, 0.035), (0.062, 0.05), (0.13, 0.21), (0.27, 0.385), (0.25, 0.405), (0.09, 0.2), (0, 0.15)], 9,
                        [dim(md, 0.1), lit(md, 0.1), (lit(md, 0.05), lit(md, 0.3)), (dim(md, 0.2), dim(m, 0.25)), m, (lit(m, 0.1), lit(m, 0.3)), (lit(m, 0.5), lit(m, 0.15)), dim(m, 0.45), dim("ink", 0.2)],
                        crease=44, seg=lambda k: (lambda q: dim(q, 0.07) if k % 2 else q))
    iron = C("metal_dark")
    bar(p, (0, 1.22, 0.09), (0, 1.42, 0.09), 0.15, 0.075, C("turquoise"), up=(0, 0, 1))                   # junction box, do not touch
    strip(p, (-0.085, 1.425, 0.095), (0.085, 1.425, 0.095), (0, 1, 0), 0.11, 0.015, lit("turquoise", 0.25), bevel=0.01)
    tube(p, [(0.03, 1.4, 0.095), (0.055, 2.0, 0.085), (0.03, 2.68, 0.085)], 0.011, C("ink"), n=3, up=(0, 0, 1))
    for x, z, r in ((0.1, 0.05, 0.07), (-0.07, 0.1, 0.08)):
        clod(p, (x, 0.01, z), r, C("stone"), n=4)


@piece(33, dust=0.2, reach=0.2, dust_h=0.15)
def sprinkler(p):
    """Three legs and a grudge. Points at +z."""
    iron, b, h = C("metal_dark"), BRASS, C("turquoise")
    for i in range(3):
        a = TAU * i / 3 + math.pi
        d = v3(math.sin(a), 0, math.cos(a))
        tube(p, [d * 0.022 + v3(0, 0.3, 0), d * 0.19 + v3(0, 0.02, 0)], 0.015, [iron, dim(iron, 0.1)], n=4)
        q = d * 0.19
        bar(p, q - d * 0.03 + v3(0, 0.008, 0), q + d * 0.035 + v3(0, 0.008, 0), 0.05, 0.016, lit(iron, 0.1))
    p.lathe([(0.02, 0.1), (0.02, 0.27), (0.038, 0.28), (0.038, 0.315), (0.022, 0.325), (0.022, 0.385), (0.034, 0.39), (0.034, 0.44), (0.018, 0.452), (0, 0.452)], 7,
            [dim(iron, 0.3), iron, (dim(b, 0.3), b), lit(b, 0.2), dim(b, 0.1), b, (dim(b, 0.3), b), lit(b, 0.25), lit(b, 0.35), b], crease=42)
    # Head: nozzle forward and up, counterweight arm behind
    tube(p, [(0, 0.415, -0.03), (0, 0.428, 0.06), (0, 0.447, 0.125)], 0.024, [dim(b, 0.15), b, lit(b, 0.2)], n=6, caps=("flat", "flat"), scale=[1, 0.9, 0.62], cap_col=dim(b, 0.7))
    bar(p, (0.0, 0.437, -0.13), (0.0, 0.446, 0.0), 0.022, 0.02, dim(b, 0.2))
    bar(p, (0.0, 0.42, -0.165), (0.0, 0.424, -0.115), 0.05, 0.055, C("barn_red"))
    bar(p, (0.034, 0.43, 0.0), (0.03, 0.447, 0.14), 0.012, 0.022, lit(iron, 0.15), caps=(None, "flat"))
    bar(p, (0.036, 0.447, 0.136), (-0.022, 0.449, 0.168), 0.012, 0.036, lit(iron, 0.25))
    # Hose: in at the bottom, one lazy loop, off it goes
    tube(p, [(0, 0.12, 0.0), (0.03, 0.045, -0.05), (0.11, 0.02, -0.12), (0.2, 0.02, -0.04), (0.17, 0.021, 0.08), (0.05, 0.02, 0.13), (-0.08, 0.02, 0.09), (-0.16, 0.02, -0.06), (-0.13, 0.02, -0.22)], 0.02,
         [dim(h, 0.2), h, lit(h, 0.05), h, lit(h, 0.05), h, lit(h, 0.05), h, lit(h, 0.05)], n=5, caps=(None, "flat"), up=(0, 1, 0), cap_col=BRASS)


# ------------------------------------------------------------------ pinwheel
@piece(35, dust=0.25, reach=0.3)
def pinwheel(p):
    """Official instrument for wind. Calibrated by a child."""
    b = mix("hay", "leaf_light", 0.4)
    rings, cols = [], []
    for i, y in enumerate((0.0, 0.42, 0.84, 1.24)):        # bamboo
        y1 = (0.42, 0.84, 1.24, 1.64)[i]
        k = p.tone(b, 0.05, 0.01)
        r = 0.037 - 0.0025 * i
        rings += [(r, y + 0.012 * (i > 0)), (r - 0.003, y1 - 0.02), (r + 0.006, y1)]
        cols += [(dim(k, 0.25), dim(k, 0.16)), lit(k, 0.1), (lit(k, 0.4), dim(k, 0.4))]
    p.lathe(rings, 6, cols, crease=40)
    y = C("cart_yellow")
    p.lathe([(0.03, 1.64), (0.046, 1.66), (0.03, 1.69), (0, 1.7)], 6, [dim(y, 0.2), y, lit(y, 0.2), lit(y, 0.3)], crease=80)
    tube(p, [(0, 1.62, -0.045), (0, 1.62, 0.105)], 0.014, C("metal_dark"), n=4, caps=("flat", "flat"))
    r = C("barn_red")                                      # two ribbons
    p.lathe([(0.036, 1.49), (0.042, 1.51), (0.036, 1.53)], 5, [dim(r, 0.2), r, lit(r, 0.2)])
    for d, l in (((-0.5, -0.8, 0.25), 0.26), ((-0.25, -1, 0.1), 0.2)):
        p.leaf((-0.03, 1.51, 0.015), d, (0.1, 0.3, 1), l, 0.06, r, tip=lit(r, 0.15), curl=0.12)
    for a, rr in ((0.4, 0.06), (1.7, 0.05), (2.9, 0.06), (4.1, 0.05), (5.3, 0.055)):
        clod(p, (math.sin(a) * 0.068, 0.01, math.cos(a) * 0.068), rr, C("stone"))


@piece(37, reach=0.2, ao=0.3, grain=0.03, **GRIN)
def pinwheelVanes(p):
    cols = ("barn_red", "cream", "turquoise", "cart_yellow")
    R = 0.42
    for i in range(8):
        a = TAU * i / 8
        c = p.tone(cols[i % 4], 0.03, 0.01)
        at = lambda t, r, z: v3(math.cos(a + t) * r, math.sin(a + t) * r, z)
        q = TAU / 8
        O, A, B = at(0, 0.03, 0.0), at(-0.04, R, -0.018), at(q * 0.6, R * 0.93, 0.02)
        E, F = at(q * 1.02, R * 0.72, 0.08), at(q * 1.5, R * 0.34, 0.085)                        # the corner that curls back to the pin
        for t, k in (((O, A, B), (-0.08, 0.05, 0.1)), ((O, B, E), (-0.08, 0.1, 0.3)), ((O, E, F), None)):
            fold = mix(c, "cream" if i % 4 != 1 else "hay", 0.5)
            p.face(t, [lit(c, x) if x > 0 else dim(c, -x * 2) for x in k] if k else [dim(fold, 0.2), lit(fold, 0.2), fold], None, out=(0, 0, 1))
            p.face(t, [dim(c, 0.18)] * 3, None, out=(0, 0, -1))
    b = C("cart_yellow")
    with p.at(rx=math.pi / 2):
        p.lathe([(0.055, 0.03), (0.06, 0.075), (0.04, 0.095), (0, 0.105)], 8, [dim(b, 0.35), b, lit(b, 0.3), lit(b, 0.4)], crease=50)
        p.lathe([(0, -0.02), (0.05, -0.016), (0.05, 0.0)], 6, [dim(b, 0.5)] * 3, crease=50)


# ------------------------------------------------------------------ things carried in a mouth
@piece(39, reach=0.08, ao=0.45, **GRIN)
def key(p):
    """Opens the gate. Everybody knows; that is why it hangs so high."""
    b = lit(BRASS, 0.05)
    X, n, r, t = -0.058, 9, 0.034, 0.0115
    for i in range(n):                                     # the bow, a proper ring
        a0, a1 = TAU * i / n, TAU * (i + 1) / n
        ring = lambda a: [v3(X + math.cos(a) * (r + dx), math.sin(a) * (r + dx), dz) for dx, dz in ((t, 0), (0, t * 0.9), (-t * 0.9, 0), (0, -t * 0.9))]
        g = 1000
        A, B = ring(a0), ring(a1)
        mid = v3(X + math.cos((a0 + a1) / 2) * r, math.sin((a0 + a1) / 2) * r, 0)
        for k in range(4):
            j = (k + 1) % 4
            p.face([A[k], A[j], B[j], B[k]], lit(b, 0.16) if k in (0, 3) else dim(b, 0.1), g, away=mid)
    p.log((X + r, 0, 0), (0.095, 0, 0), 0.0105, 0.0105, b, n=6, caps=(None, "flat"), ends=lit(b, 0.3))
    for x, rr in ((-0.008, 0.019), (0.008, 0.016)):         # collars
        p.log((x - 0.005, 0, 0), (x + 0.005, 0, 0), rr, rr, lit(b, 0.2), n=6)
    bit = [(0.048, -0.004), (0.048, -0.056), (0.057, -0.056), (0.057, -0.036), (0.064, -0.036), (0.064, -0.05), (0.073, -0.05), (0.073, -0.03), (0.079, -0.03), (0.079, -0.058), (0.09, -0.058), (0.09, -0.004)]
    p.slab(bit, 0.015, b, side=lit(b, 0.3))
    # Luggage label, blank for security reasons
    s = C("trim")
    tube(p, [(X - 0.004, -0.03, 0), (X - 0.011, -0.064, 0)], 0.0035, C("barn_red"), n=3)
    p.slab([(X - 0.026, -0.064), (X - 0.016, -0.054), (X - 0.004, -0.054), (X + 0.006, -0.066), (X + 0.002, -0.105), (X - 0.03, -0.103)], 0.004, s, side=C("barn_red"))


@piece(41, reach=0.1, ao=0.35, **GRIN)
def stick(p):
    """The same errand, without the consequences."""
    w = mix("wood_dark", "wood", 0.4)
    p.sweep([(-0.25, -0.012, 0.0), (-0.1, 0.008, 0.006), (0.06, -0.004, -0.006), (0.25, 0.014, 0.004)], ngon(0.019, 6, 0.3), [dim(w, 0.1), w, lit(w, 0.08), w], tags=[0] * 6, caps=("flat", "flat"),
            scale=[1.0, 1.08, 0.95, 0.72], cap_col=lit("wood_light", 0.25), facet=0.4)
    tube(p, [(0.05, 0.0, -0.004), (0.105, 0.045, 0.008), (0.14, 0.085, 0.01)], 0.011, [w, lit(w, 0.06), lit(w, 0.1)], n=4, caps=(None, "flat"), scale=[1.1, 0.9, 0.6])
    tube(p, [(-0.12, 0.0, 0.0), (-0.15, -0.035, 0.014)], 0.012, [w, lit(w, 0.1)], n=4, caps=(None, "flat"), scale=[1, 0.7], up=(0, 0, 1), cap_col=lit("wood_light", 0.25))
    for q, d, l in (((0.138, 0.082, 0.01), (0.85, 0.5, 0.2), 0.125), ((0.122, 0.066, 0.01), (-0.55, 0.8, 0.25), 0.105)):
        k = p.tone("leaf", 0.05, 0.01)
        p.leaf(q, d, (-0.2, 0.5, 1), l, l * 0.5, lit(k, 0.06), tip=lit("leaf_light", 0.15), curl=0.12)


@piece(43, reach=0.07, ao=0.5, grain=0.03, **GRIN)
def redBow(p):
    """Satin. Worn by the suspect, or by somebody with taste."""
    r = mix("comb", "barn_red", 0.2)
    sheen = lambda k: (0.04, 0.3, 0.1, -0.1, -0.3, -0.35, -0.12, 0.2)[k]
    sh = lambda c, k: lit(c, k) if k > 0 else dim(c, -k * 1.4)
    for s in (-1, 1):
        sec, col = [], []
        for x, h, d, y, base in ((0.012, 0.02, 0.014, 0.0, -0.3), (0.045, 0.042, 0.024, 0.004, -0.08), (0.088, 0.066, 0.03, 0.01, 0.06), (0.118, 0.06, 0.024, 0.012, 0.1), (0.13, 0.034, 0.009, 0.012, 0.0)):
            ring, c = [], []
            for k in range(8):
                a = TAU * (k + 0.5) / 8
                pinch = 0.55 if k in (1, 2) and x < 0.1 else 1.0          # the pleat down the middle
                ring.append(v3(s * x, y + math.cos(a) * h * (1.0 if k not in (1, 2) else 0.8), math.sin(a) * d * pinch))
                c.append(sh(r, base + sheen(k) * 0.7))
            sec.append(ring)
            col.append(c)
        loft(p, sec, col, caps=(False, True), crease=70)
        # Tail, cut like a swallow's
        q = [v3(s * 0.004, -0.004, 0.006), v3(s * 0.026, 0.0, 0.004), v3(s * 0.062, -0.06, 0.016), v3(s * 0.03, -0.068, 0.012), v3(s * 0.1, -0.112, 0.004), v3(s * 0.066, -0.104, 0.008), v3(s * 0.052, -0.13, 0.002)]
        for f, k in (((0, 1, 2, 3), -0.12), ((3, 2, 4, 5), 0.16), ((3, 5, 6), 0.08)):
            p.face([q[i] for i in f], [sh(r, k + (0.1 if i in (2, 4) else 0)) for i in f], None, out=(0, 0, 1))
            p.face([q[i] - v3(0, 0, 0.003) for i in f], dim(r, 0.4), None, out=(0, 0, -1))
    c = lit(r, 0.05)
    loft(p, [[v3(math.cos(TAU * (k + 0.5) / 8) * w, y, math.sin(TAU * (k + 0.5) / 8) * d + 0.002) for k in range(8)] for y, w, d in ((-0.027, 0.014, 0.014), (-0.014, 0.022, 0.03), (0.014, 0.022, 0.03), (0.027, 0.014, 0.014))],
         [dim(c, 0.35), lit(c, 0.02), lit(c, 0.2), lit(c, 0.28)], crease=80)


# ------------------------------------------------------------------ on the ground
@piece(45, dust=0.2, reach=0.5)
def meetSign(p):
    """Everybody of that species, please. The board is blank; the game writes on it."""
    c = p.tone(OLD, 0.03)
    w = C("wood")
    p.sweep([(0, 0, -0.06), (0, 1.0, -0.06), (0, 1.86, -0.06)], rect(0.115, 0.1, 0.022), [dim(c, 0.14), c, c], up=(0, 0, 1), caps=(None, "flat"))
    y0, y1 = 1.225, 1.775
    tops = [y0 + (y1 - y0) * i / 3 for i in range(4)]
    for i in range(3):                                     # three boards behind the paint
        k = p.tone(w, 0.07)
        board(p, (-0.5 + p.j(0.006), (tops[i] + tops[i + 1]) / 2, 0.0), (0.5 + p.j(0.006), (tops[i] + tops[i + 1]) / 2, 0.0), 0.036, 0.178, k, bevel=0.01, cap_col=lit(k, 0.3))
    for x in (-0.36, 0.36):
        strip(p, (x, y0 - 0.02, -0.018), (x, y1 + 0.02, -0.018), (0, 0, -1), 0.07, 0.022, dim(w, 0.1))
    g = C("cream")
    for i in range(3):                                     # the blank part
        k = p.tone(g, 0.03, 0.01)
        strip(p, (-0.455, (tops[i] + tops[i + 1]) / 2, 0.018), (0.455, (tops[i] + tops[i + 1]) / 2, 0.018), (0, 0, 1), 0.17, 0.006, k, bevel=0.006)
    # Crest with the paw
    t = C("turquoise")
    arch = [(-0.21, y1 - 0.005), (0.21, y1 - 0.005), (0.19, 1.87), (0.13, 1.95), (0.05, 1.99), (-0.05, 1.99), (-0.13, 1.95), (-0.19, 1.87)]
    p.slab(arch, 0.04, t, back=dim(t, 0.2), side=lit(t, 0.35))
    o = v3(0, 1.855, 0.0235)
    with p.effects(ao=0.2, ghost=True):
        pad = lambda x, y, rx, ry, n, ph=0.0: flat(p, o + v3(x, y, 0), (1, 0, 0), (0, 1, 0), [(rx * math.cos(ph + TAU * i / n), ry * math.sin(ph + TAU * i / n)) for i in range(n)], lit("cream", 0.15))
        flat(p, o, (1, 0, 0), (0, 1, 0), [(-0.055, -0.035), (-0.03, -0.056), (0.03, -0.056), (0.055, -0.035), (0.038, 0.004), (0, 0.022), (-0.038, 0.004)], lit("cream", 0.15))
        for x, y, r in ((-0.078, 0.03, 0.021), (-0.03, 0.068, 0.023), (0.03, 0.068, 0.023), (0.078, 0.03, 0.021)):
            pad(x, y, r, r * 1.3, 6)
    for x, z, r in ((0.09, 0.0, 0.065), (-0.08, 0.02, 0.075), (-0.03, -0.14, 0.065)):
        clod(p, (x, 0.01, z), r, C("stone"))


@piece(47, dust=0.1, reach=0.15, dust_h=0.05)
def bowl(p):
    """Leftovers of the day before yesterday. Three stars."""
    e, blue = lit("white", 0.15), C("denim")
    n = 14
    p.lathe([(0.115, 0), (0.125, 0.012), (0.175, 0.055), (0.198, 0.085), (0.2, 0.094), (0.188, 0.095), (0.16, 0.06), (0, 0.055)], n,
            [dim(e, 0.35), dim(e, 0.15), e, (lit(e, 0.1), blue), lit(blue, 0.15), (lit(blue, 0.25), e), dim(e, 0.25), dim(e, 0.3)], crease=48,
            seg=lambda k: (lambda c: mix(c, "ink", 0.55) if k == 2 else dim(c, 0.04) if k % 2 else c))
    rice = lit("cream", 0.25)
    polar(p, [(0.165, 0.066), (0.11, 0.093), (0.05, 0.112), (0, 0.116)], 8, lambda q, i, a: p.tone(rice if p.rng.random() < 0.75 else mix(rice, "orange", 0.35), 0.05), weave=True, split=True, facet=0.5,
          shape=lambda i, a, r, y: (r * (1 + p.j(0.06)), y + p.j(0.005)))
    # Most of a fish
    f, bn = C("metal"), lit("white", 0.1)
    with p.at(0.0, 0.118, 0.0, ry=0.5, rz=0.1, rx=0.1):
        bar(p, (-0.1, 0.004, 0), (0.12, 0.012, 0), 0.012, 0.012, bn, caps=(None, None))
        for x, l in ((-0.055, 0.046), (-0.018, 0.05), (0.02, 0.043), (0.055, 0.032)):
            for s in (-1, 1):
                p.tent((x, 0.008, s * 0.004), (x + 0.02, 0.006, s * l), 0.014, bn, lit(bn, 0.2))
        g = p.group(facet=0.3)
        nose, top, bot, l, r = v3(-0.185, 0.004, 0), v3(-0.125, 0.032, 0), v3(-0.125, -0.016, 0), v3(-0.115, 0.006, -0.034), v3(-0.115, 0.006, 0.034)
        for a, b_ in ((top, l), (l, bot), (bot, r), (r, top)):
            p.face([nose, a, b_], [lit(f, 0.2), f, dim(f, 0.1)], g, away=(-0.13, 0.005, 0))
            p.face([(-0.09, 0.006, 0), a, b_], dim(f, 0.25), g, away=(-0.12, 0.005, 0))
        for s in (-1, 1):
            flat(p, (-0.137, 0.018, s * 0.0185), (-s, 0, -0.5), (0, 1, -s * 0.7), [(-0.007, 0), (0, -0.007), (0.007, 0), (0, 0.007)], C("ink"), n=(-0.3, 0.6, s))
        for s in (-1, 1):
            p.tent((0.115, 0.012, 0), (0.17, 0.02, s * 0.035), 0.03, f, lit(f, 0.3))
    p.tent((0.07, 0.095, 0.09), (0.12, 0.13, 0.11), 0.05, C("orange"), lit("orange", 0.2))
    p.leaf((-0.08, 0.1, 0.07), (-0.6, 0.35, 0.5), (0, 1, 0), 0.09, 0.05, C("leaf"), curl=0.2)


@piece(49, dust=0.12, reach=0.3, dust_h=0.06)
def cushion(p):
    """Reserved."""
    base, red = mix("trim", "straw", 0.3), mix("barn_red", "cream", 0.16)
    cuts = (-1.0, -0.8, -0.52, -0.34, 0.0, 0.34, 0.52, 0.8, 1.0)                        # seams fall on the edges of the stripes
    m = len(cuts)

    def at(u, v, under=False):
        e = max(abs(u), abs(v))                              # 0 in the middle, 1 on the seam
        r = math.hypot(u, v) or 1
        k = 0.415 * (e / r * 0.55 + 0.45) * (1 + 0.1 * (abs(u) * abs(v)) ** 3)    # a sack is a square that ate well
        x, z = u * k, v * k
        if under:
            return v3(x * 0.78, 0, z * 0.78)
        d = math.hypot(x + 0.02, z + 0.02)
        y = 0.066 + 0.088 * max(0, 1 - e ** 3.2) ** 0.55 - 0.098 * math.exp(-(d / 0.19) ** 2)
        if e == 1:
            y = 0.06 - 0.02 * (abs(u) * abs(v)) ** 4
        return v3(x, y + (p.j(0.006) if e < 1 else 0), z)
    P = [[at(u, v) for v in cuts] for u in cuts]
    g = p.group(crease=75)
    hue = lambda i: red if i in (2, 5) else base
    for i in range(m - 1):
        for k in range(m - 1):
            q = [P[i][k], P[i + 1][k], P[i + 1][k + 1], P[i][k + 1]]
            c = p.tone("turquoise" if (i, k) == (6, 6) else hue(i), 0.025, 0.01)
            mid = np.mean(q, 0)
            c = dim(c, 0.4 * math.exp(-((mid[0] ** 2 + mid[2] ** 2) ** 0.5 / 0.15) ** 2))
            p.face(q, [lit(c, 0.25) if a in (0, m - 1) or b in (0, m - 1) else c for a, b in ((i, k), (i + 1, k), (i + 1, k + 1), (i, k + 1))], g, out=(0, 1, 0))
    rim = [(i, 0) for i in range(m - 1)] + [(m - 1, k) for k in range(m - 1)] + [(m - 1 - i, m - 1) for i in range(m - 1)] + [(0, m - 1 - k) for k in range(m - 1)]
    rim = rim[::2]                                           # underneath nobody counts the corners
    low = [at(cuts[i], cuts[k], True) for i, k in rim]
    full = [(i, 0) for i in range(m - 1)] + [(m - 1, k) for k in range(m - 1)] + [(m - 1 - i, m - 1) for i in range(m - 1)] + [(0, m - 1 - k) for k in range(m - 1)]
    for s in range(len(rim)):
        a, b, c = (P[i][k] for i, k in (full[2 * s], full[2 * s + 1], full[(2 * s + 2) % len(full)]))
        l0, l1 = low[s], low[(s + 1) % len(low)]
        o = (b * v3(1, 0, 1)) - v3(0, 0.1, 0)
        k = dim(base, 0.12)
        for t, cc in (((a, b, l0), (k, k, dim(k, 0.3))), ((b, c, l1), (k, k, dim(k, 0.3))), ((b, l1, l0), (k, dim(k, 0.3), dim(k, 0.3)))):
            p.face(t, cc, g, out=o)
    for i in range(6):                                       # what the last guest left behind
        a = i * 2.4
        q = v3(math.sin(a) * 0.1 - 0.02, 0.08, math.cos(a) * 0.1 - 0.02)
        p.tent(q, q + v3(p.j(0.07), 0.03, p.j(0.07)), 0.024, C("orange"), lit("orange", 0.3))


# ------------------------------------------------------------------ bicycle
STEM = v3(0, 1.03, 0.30)                                  # where the handlebars sit, origin of bikeBars
FRAME = C("turquoise")


def bars(p):
    """Handlebars, bell, basket with today's bread. Origin: the clamp."""
    m = lit("metal", 0.12)
    half = [v3(0.06, 0.003, 0.008), v3(0.17, 0.05, 0.03), v3(0.25, 0.06, -0.025), v3(0.285, 0.035, -0.14)]
    path = [q * v3(-1, 1, 1) for q in half[::-1]] + half
    tube(p, path, 0.0135, m, n=4, up=(0, 1, 0))
    for s in (-1, 1):
        k = C("barn_dark")
        p.log((s * 0.2845, 0.0365, -0.135), (s * 0.292, 0.0155, -0.245), 0.0215, 0.024, [lit(k, 0.06), k], n=5, ends=lit(k, 0.25))
        tube(p, [(s * 0.275, 0.035, -0.06), (s * 0.3, 0.002, -0.19)], 0.008, lit("metal_dark", 0.2), n=3)    # brake lever
    # Stem with a wedge bolt
    p.log((0, -0.1, 0.018), (0, 0.006, 0), 0.021, 0.021, dim(m, 0.1), n=4, caps=(None, None))
    p.log((-0.032, 0, 0), (0.032, 0, 0), 0.024, 0.024, m, n=5)
    with p.at(0.118, 0.045, 0.02, rx=-0.15, rz=-0.1):       # the bell
        b = BRASS
        p.lathe([(0.03, -0.006), (0.043, 0.004), (0.034, 0.033), (0, 0.05)], 8, [dim(b, 0.4), lit(b, 0.25), lit(b, 0.1), lit(b, 0.5)], crease=50)
        bar(p, (0.03, 0.0, -0.01), (0.03, 0.003, -0.07), 0.016, 0.009, C("metal_dark"), caps=(None, "flat"))
    # Basket: woven in two tones, leaning a little
    w, wd = C("wood_light"), C("wood")
    with p.at(0, -0.015, 0.225, rx=0.05):
        T, B = (0.185, 0.0, 0.13), (0.145, -0.235, 0.098)                                     # half width, y, half depth
        cor = lambda t, sx, sz: v3(sx * (B[0] + (T[0] - B[0]) * t), B[1] + (T[1] - B[1]) * t, sz * (B[2] + (T[2] - B[2]) * t))
        for a, b_, nn, cnt in (((-1, 1), (1, 1), (0, 0, 1), 4), ((1, -1), (-1, -1), (0, 0, -1), 4), ((1, 1), (1, -1), (1, 0, 0), 3), ((-1, -1), (-1, 1), (-1, 0, 0), 3)):
            for r in range(3):
                for c in range(cnt):
                    t0, t1, u0, u1 = r / 3, (r + 1) / 3, c / cnt, (c + 1) / cnt
                    f = lambda u, t: cor(t, *a) * (1 - u) + cor(t, *b_) * u
                    k = p.tone(w if (r + c) % 2 else wd, 0.04)
                    p.face([f(u0, t0), f(u1, t0), f(u1, t1), f(u0, t1)], [dim(k, 0.22), lit(k, 0.06), lit(k, 0.06), dim(k, 0.22)], None, out=nn)
            i = lambda s_, t: cor(t, *s_) - np.array(nn) * 0.012
            p.face([i(a, 0.02), i(b_, 0.02), i(b_, 1), i(a, 1)], [dim(wd, 0.6)] * 2 + [dim(wd, 0.2)] * 2, None, out=-np.array(nn))
        for dy, o in ((0.012, 1), (-0.001, -1)):
            p.face([cor(0, sx, sz) + v3(0, dy, 0) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))], dim(wd, 0.55), None, out=(0, o, 0))
        rim = lit(w, 0.15)
        for a, b_ in (((-1, 1), (1, 1)), ((1, -1), (-1, -1)), ((1, 1), (1, -1)), ((-1, -1), (-1, 1))):
            d = unit(cor(1, *b_) - cor(1, *a)) * 0.012
            bar(p, cor(1, *a) - d, cor(1, *b_) + d, 0.03, 0.026, rim, caps=(None, None), skip=(0,))
        for s in (-1, 1):                                  # leather loops to the bar
            bar(p, (s * 0.06, -0.01, -0.13), (s * 0.06, 0.022, -0.222), 0.028, 0.012, dim("wood_dark", 0.1), caps=(None, None), skip=(0,))
        # Two loaves and a folded paper, all three looking out
        for x, z, dx, l, k in ((-0.075, 0.03, -0.06, 0.2, 0.0), (0.0, -0.035, 0.05, 0.17, 0.1)):
            c = p.tone(mix("orange_dark", "wood_light", 0.45), 0.05)
            a, e = v3(x, -0.15, z), v3(x + dx, l * 0.75, z + 0.03)
            p.sweep([a, a + (e - a) * 0.8, e], ngon(0.038, 5), [dim(c, 0.3), c, lit(c, 0.25)], tags=[0] * 5, caps=(None, "flat"), up=(0, 0, 1), scale=[1, 1, 0.45])
        q = C("white")
        bar(p, (0.1, -0.17, 0.02), (0.115, 0.075, 0.03), 0.09, 0.035, [dim(q, 0.2), q], up=(0, 0.1, 1), cap_col=dim(q, 0.15))
        flat(p, (0.1115, 0.035, 0.0485), (1, 0, 0), (0, 1, 0), [(-0.03, -0.006), (0.03, -0.006), (0.03, 0.01), (-0.03, 0.01)], C("metal_dark"), n=(0, 0, 1))


@piece(51, reach=0.25, ao=0.5, **GRIN)
def bikeBars(p):
    bars(p)


@piece(53, reach=0.1, ao=0.45, grain=0.06, **GRIN)
def bikeWheel(p):
    n = 16
    tread, wall, rim = mix("ink", "metal_dark", 0.3), mix("cream", "dirt", 0.25), lit("metal", 0.15)
    prof = [(0.262, 0.0), (0.284, -0.019), (0.308, -0.024), (0.326, -0.014), (0.33, 0.0), (0.326, 0.014), (0.308, 0.024), (0.284, 0.019), (0.262, 0.0)]
    cols = [(rim, lit(rim, 0.2)), (wall, lit(wall, 0.1)), (tread, tread), (lit(tread, 0.1), dim(tread, 0.1)), (dim(tread, 0.1), lit(tread, 0.1)), (tread, tread), (lit(wall, 0.1), wall), (lit(rim, 0.2), rim)]
    g = p.group(crease=50)
    q = lambda a, r, x: v3(x, math.cos(a) * r, math.sin(a) * r)
    for i in range(n):
        a0, a1 = TAU * i / n, TAU * (i + 1) / n
        k = -0.05 if i % 4 == 0 else 0.03 * (i % 2)
        for (r0, x0), (r1, x1), (c0, c1) in zip(prof, prof[1:], cols):
            c0, c1 = ((dim(c, -k * 2) if k < 0 else lit(c, k)) for c in (c0, c1))
            p.face([q(a0, r0, x0), q(a1, r0, x0), q(a1, r1, x1), q(a0, r1, x1)], [c0, c0, c1, c1], g, away=q((a0 + a1) / 2, 0.295, 0))
    for i in range(8):
        a = TAU * (i + 0.5) / 8
        s = 1 if i % 2 else -1
        b = a + 0.16 * s
        tube(p, [q(b, 0.02, s * 0.022), q(a, 0.272, 0)], 0.0062, lit("metal", 0.3), n=3, up=(1, 0, 0))
    p.log((-0.036, 0, 0), (0.036, 0, 0), 0.027, 0.027, C("metal"), n=7, ends=lit("metal", 0.3))
    p.log((-0.062, 0, 0), (0.062, 0, 0), 0.013, 0.013, C("metal_dark"), n=4)


def guard(p, cz, a0, a1, col, tip=None, R=0.362, segs=7):
    """Mudguard: a strip bent round the axle at cz. Angles from +z over the top."""
    th = [a0 + (a1 - a0) * i / segs for i in range(segs + 1)]
    path = [v3(0, 0.33 + math.sin(t) * R, cz + math.cos(t) * R) for t in th]
    hue = lambda c: C(c) if isinstance(c, str) else c
    cols = [hue(col) if tip is None or i < segs - 1 else hue(tip) for i in range(segs + 1)]
    p.sweep(path, [(-0.006, -0.043), (0.008, -0.026), (0.008, 0.026), (-0.006, 0.043)], cols, tags=[1, 0, 1, 0], up=(1, 0, 0), caps=("flat", "flat"))


@piece(55, reach=0.3, ao=0.5, dust=0.2, dust_h=0.25)
def bike(p):
    """A 1974 model. So is the rider."""
    f, m, dk = FRAME, lit("metal", 0.1), C("metal_dark")
    BB, RA, FA = v3(0, 0.31, -0.06), v3(0, 0.33, -0.56), v3(0, 0.33, 0.56)
    top, bot = v3(0, 0.93, 0.318), v3(0, 0.715, 0.39)
    seat = v3(0, 0.83, -0.225)
    T = lambda a, b, r, **kw: tube(p, [a, b], r, p.tone(f, 0.025, 0.01), n=5, up=(1, 0, 0), **kw)
    T(BB, seat, 0.021)
    T(BB, bot + v3(0, 0.035, -0.012), 0.024)
    T(seat - v3(0, 0.04, -0.012), top - v3(0, 0.07, -0.023), 0.021)
    p.log(bot, top, 0.029, 0.029, f, n=6, ends=C("cream"), caps=(None, "flat"))
    for y in (0.08, 0.92):                                 # lugs, cream
        q = bot + (top - bot) * y
        p.log(q - unit(top - bot) * 0.018, q + unit(top - bot) * 0.018, 0.034, 0.034, C("cream"), n=5)
    p.log((-0.045, 0.31, -0.06), (0.045, 0.31, -0.06), 0.034, 0.034, dim(f, 0.1), n=6)
    for s in (-1, 1):
        tube(p, [(s * 0.026, 0.79, -0.215), (s * 0.05, 0.62, -0.335), (s * 0.055, 0.33, -0.56)], 0.0125, p.tone(f, 0.02), n=4, up=(1, 0, 0), caps=(None, "flat"))
        tube(p, [(s * 0.03, 0.31, -0.08), (s * 0.055, 0.32, -0.3), (s * 0.055, 0.33, -0.585)], 0.0125, p.tone(f, 0.02), n=4, up=(0, 1, 0), caps=(None, "flat"))
        tube(p, [(s * 0.02, 0.715, 0.392), (s * 0.055, 0.68, 0.408), (s * 0.055, 0.47, 0.482), (s * 0.055, 0.325, 0.562)], 0.0175, [f, f, lit(f, 0.05), C("cream")], n=4, up=(1, 0, 0), caps=(None, "flat"), scale=[1.2, 1.1, 0.95, 0.75])
    bar(p, (-0.066, 0.703, 0.398), (0.066, 0.703, 0.398), 0.04, 0.04, f)
    guard(p, 0.56, math.radians(38), math.radians(168), f)
    guard(p, -0.56, math.radians(20), math.radians(155), f, tip="cream")
    for s in (-1, 1):                                      # guard stays
        t = math.radians(150)
        tube(p, [(s * 0.056, 0.335, -0.57), (s * 0.04, 0.33 + math.sin(t) * 0.36, -0.56 + math.cos(t) * 0.36)], 0.006, dk, n=3, up=(1, 0, 0))
    t = math.radians(146)                                  # tail reflector
    q = v3(0, 0.33 + math.sin(t) * 0.36, -0.56 + math.cos(t) * 0.36)
    p.log(q, q + v3(0, 0.02, -0.032), 0.024, 0.02, C("comb"), n=6, caps=(None, "flat"), ends=lit("comb", 0.3))
    # Chain case: cream, the one part that is still straight
    o = []
    for c, r, t0, t1, k in ((-0.06, 0.098, -80, 80, 4), (-0.56, 0.05, 97, 263, 3)):
        for i in range(k + 1):
            t = math.radians(t0 + (t1 - t0) * i / k)
            o.append((-(c + math.cos(t) * r), (0.31 if c > -0.3 else 0.33) + math.sin(t) * r))
    cr = C("cream")
    with p.at(0.062, 0, 0, ry=math.pi / 2):
        p.slab(o, 0.028, cr, back=dim(cr, 0.3), side=dim(cr, 0.08))
        r = C("barn_red")
        flat(p, (0.06, 0.31, 0.0155), (1, 0, 0), (0, 1, 0), [(0.05 * math.cos(TAU * i / 7), 0.05 * math.sin(TAU * i / 7)) for i in range(7)], r)
    for s, a in ((1, 0.5), (-1, 0.5 + math.pi)):           # cranks and pedals
        e = v3(s * 0.095, 0.31 + math.sin(a) * 0.15, -0.06 + math.cos(a) * 0.15)
        bar(p, (s * 0.088, 0.31, -0.06), e, 0.02, 0.026, m, up=(1, 0, 0))
        bar(p, e + v3(s * 0.01, 0, 0), e + v3(s * 0.11, 0, 0), 0.07, 0.026, C("ink"), up=(0, 1, 0))
    # Saddle with springs
    p.log(seat - v3(0, 0.02, 0), (0, 0.905, -0.25), 0.014, 0.014, m, n=5, caps=(None, None))
    for s in (-1, 1):
        p.log((s * 0.05, 0.885, -0.33), (s * 0.055, 0.935, -0.335), 0.02, 0.02, dk, n=5)
    k = mix("wood_dark", "barn_dark", 0.35)
    prof = [(-1, -0.35), (-0.5, -0.5), (0.5, -0.5), (1, -0.35), (0.75, 0.35), (0, 0.5), (-0.75, 0.35)]
    p.sweep([(0, 0.958, -0.395), (0, 0.966, -0.35), (0, 0.952, -0.21), (0, 0.94, -0.085)], prof, [dim(k, 0.1), lit(k, 0.06), lit(k, 0.06), k], tags=[0] * 7, caps=("flat", "flat"),
            scale=[(0.078, 0.045), (0.108, 0.06), (0.045, 0.048), (0.022, 0.034)])
    # Carrier, and a bale that has to be somewhere by five
    for s in (-1, 1):
        bar(p, (s * 0.075, 0.733, -0.33), (s * 0.075, 0.733, -0.87), 0.016, 0.018, dk)
        tube(p, [(s * 0.075, 0.73, -0.78), (s * 0.062, 0.34, -0.58)], 0.008, dk, n=3, up=(1, 0, 0))
    for z in (-0.38, -0.84):
        bar(p, (-0.1, 0.742, z), (0.1, 0.742, z), 0.05, 0.016, p.tone("wood_light", 0.05))
    bar(p, (0, 0.735, -0.33), (0, 0.735, -0.21), 0.05, 0.016, dk)
    zs = (-0.875, -0.85, -0.76, -0.655, -0.55, -0.46, -0.435)
    h = p.tone("hay", 0.03)
    with p.at(0, 0.853, 0):
        p.sweep([(0, 0, z) for z in zs], rect(0.25, 0.205, 0.026), [p.tone(h, 0.07) for _ in zs], scale=[0.9, 1, 0.93, 1, 0.93, 1, 0.9], caps=("flat", "flat"), cap_col=lit(h, 0.2), skip=(0,))
        t = C("barn_red")
        for z in (zs[2], zs[4]):                             # twine, pulled tight
            x, y = 0.25 / 2 * 0.93 + 0.003, 0.205 / 2 * 0.93 + 0.003
            for a, b, n_ in (((-x + 0.02, y, z), (x - 0.02, y, z), (0, 1, 0)), ((x, y - 0.02, z), (x, -y, z), (1, 0, 0)), ((-x, y - 0.02, z), (-x, -y, z), (-1, 0, 0))):
                e = v3(0, 0, 0.01)
                p.face([a - e, a + e, b + e, b - e], t, None, out=n_)
        for x, y, z in ((0.07, 0.03, -0.875), (-0.08, -0.04, -0.875), (-0.05, 0.06, -0.875), (0.06, -0.02, -0.435)):
            d = v3(p.j(0.04), 0.03, -0.07 if z < -0.6 else 0.05)
            p.tent((x, y, z), v3(x, y, z) + d, 0.022, C("straw"), C("hay_light"))
    # Lamp on the front guard
    with p.at(0, 0.735, 0.56, rx=math.pi / 2 - 0.05):
        p.lathe([(0, -0.055), (0.03, -0.045), (0.046, 0.01), (0.05, 0.03), (0.04, 0.032), (0, 0.04)], 8, [dim(m, 0.2), m, lit(m, 0.2), lit(m, 0.45), (lit(m, 0.3), C("sunflower")), lit("sunflower", 0.5)], crease=50)
    # A playing card on the stay: that is the noise
    bar(p, (0.05, 0.555, -0.375), (0.078, 0.585, -0.35), 0.022, 0.022, C("wood_light"), up=(0, 0, 1))
    for o_ in (1, -1):
        p.face([(0.055, 0.545, -0.41), (0.055, 0.6, -0.375), (0.006, 0.585, -0.368), (0.006, 0.53, -0.403)], C("white") if o_ > 0 else C("barn_red"), None, out=(0, 0.5 * o_, -0.85 * o_))
    with p.at(*STEM):
        bars(p)


# ------------------------------------------------------------------ the visitors from above
@piece(57, reach=0.8, ao=0.4, **GRIN)
def ufo(p):
    """Came a long way. Built, by the look of it, from our silo."""
    n = 16
    m, dk, w = C("metal"), C("metal_dark"), C("wood")
    half = TAU / n / 2
    top = {0: "barn_red", 1: "barn_red", 5: "turquoise", 9: "cart_yellow", 12: "wood", 13: "wood"}
    low = {1: "cart_yellow", 6: "barn_red", 7: "barn_red", 11: "turquoise", 15: "wood"}
    shade = [p.j(0.07) + (0.06 if k % 2 else -0.05) for k in range(n)]
    sh = lambda c, x: lit(c, x) if x > 0 else dim(c, -x * 1.9)
    hull = lambda table: (lambda k: (lambda c: sh(mix(c, table[k], 0.88) if k in table else c, shade[k])))
    S = lambda a, r, y: v3(math.sin(a) * r, y, math.cos(a) * r)

    # Washtub underneath, lamp inside
    glow = lit("sunflower", 0.35)
    with p.effects(ao=0.2, tint=0):
        p.lathe([(0, -0.49), (0.43, -0.53)], n, [lit(glow, 0.45), C("sunflower")], crease=60)
    p.lathe([(0.43, -0.53), (0.47, -0.6), (0.55, -0.58), (0.60, -0.34)], n, [dim(m, 0.3), lit(m, 0.3), (lit(m, 0.35), m), dim(m, 0.2)], crease=40)
    # Hull: two silo lids, rim to rim
    p.lathe([(0.58, -0.36), (1.3, -0.25), (2.02, -0.06)], n, [dim(m, 0.35), dim(m, 0.12), m], crease=40, seg=hull(low))
    p.lathe([(1.95, -0.07), (2.1, -0.085), (2.1, 0.075), (1.96, 0.1)], n, [dim(dk, 0.3), dk, lit(dk, 0.15), lit(dk, 0.35)], crease=40)
    p.lathe([(2.02, 0.085), (1.42, 0.28), (0.97, 0.47)], n, [lit(m, 0.05), m, dim(m, 0.12)], crease=40, seg=hull(top))
    # Half a barrel for a collar, a greenhouse for a dome
    st = [p.tone(w, 0.12) for _ in range(n)]
    p.lathe([(1.02, 0.42), (1.05, 0.65), (0.86, 0.66)], n, [dim(w, 0.3), (w, lit(w, 0.35)), lit(w, 0.05)], crease=35, seg=lambda k: (lambda c: mix(c, st[k], 0.5)))
    p.lathe([(1.055, 0.5), (1.07, 0.58)], n, [dk, lit(dk, 0.25)], crease=30)
    gl, gh = mix("turquoise_dark", "ink", 0.4), C("turquoise_light")
    dome = [(0.9, 0.65), (0.83, 0.96), (0.53, 1.25), (0, 1.38)]
    shine = {1: 0.5, 2: 0.2, 15: 0.5, 14: 0.28}
    with p.effects(ao=0.25, grain=0.3):
        p.lathe(dome, n, [dim(gl, 0.2), mix(gl, gh, 0.22), mix(gl, gh, 0.58), lit(gh, 0.15)], crease=62,
                seg=lambda k: (lambda c: mix(c, lit("turquoise_light", 0.5), shine[k]) if k in shine else c))
    fr = C("cream")
    for i in range(n // 2):                                # glazing bars, on the corners of the glass
        a = TAU * i * 2 / n
        t = S(a + math.pi / 2, 1, 0) * 0.03
        for (r0, y0), (r1, y1) in zip(dome[:2], dome[1:3]):
            A, B = S(a, r0 + 0.014, y0), S(a, r1 + 0.012, y1 + 0.014)
            p.face([A - t, A + t, B + t, B - t], [fr, fr, lit(fr, 0.2), lit(fr, 0.2)], None, out=S(a, 1, 0.3))
    # Ridge seams and rivets
    for k in range(0, n, 2):
        a = TAU * k / n
        strip(p, S(a, 1.03, 0.445), S(a, 2.0, 0.092), unit(S(a, 0.35, 1)), 0.07, 0.025, sh(m, 0.12), bevel=0.016)
    for k in range(n):
        q = S(TAU * k / n + half, 1.86, 0.135)
        u, v = S(TAU * k / n + half + math.pi / 2, 0.055, 0), S(TAU * k / n + half, 0.055, -0.018)
        cc = lit(dk, 0.15)
        for s0, s1 in ((u, v), (v, -u), (-u, -v), (-v, u)):
            p.face([q + s0, q + s1, q + v3(0, 0.045, 0)], [cc, cc, lit(cc, 0.6)], None, out=s0 + s1 + v3(0, 0.03, 0))
    # Jam jars along the underside, lit
    for i in range(8):
        a = TAU * (i + 0.5) / 8
        c = C(("sunflower", "comb", "turquoise_light", "orange")[i % 4])
        with p.effects(ao=0.1, tint=0.1), p.at(*S(a, 1.68, -0.14), ry=a), p.at(rx=math.pi + 0.22):
            p.lathe([(0.115, 0), (0.1, 0.11), (0, 0.15)], 6, [(c, dk), (c, lit(c, 0.25)), lit(c, 0.5)], crease=60)
    # Three legs off a milking stool
    for i in range(3):
        a = TAU * i / 3 + math.pi
        c = p.tone("wood", 0.06)
        p.log(S(a, 0.8, -0.26), S(a, 1.08, -0.9), 0.082, 0.055, [dim(c, 0.2), lit(c, 0.08)], n=6, ends=lit("wood_light", 0.2), caps=(None, "flat"))
    # A churn for fuel, a stove pipe for the rest of it
    e = S(math.pi * 0.84, 1.36, 0.25)
    p.log(e, e + v3(0, 0.45, 0), 0.085, 0.08, dim(m, 0.3), n=6, caps=(None, None))
    with p.at(*(e + v3(0, 0.45, 0))):
        p.lathe([(0.08, 0), (0.16, 0.0), (0, 0.13)], 6, [dim(dk, 0.5), (dim(dk, 0.3), lit("barn_red", 0.1)), lit("barn_red", 0.25)], crease=30)
    with p.at(*S(-math.pi * 0.82, 1.36, 0.22)):
        c = lit(m, 0.16)
        p.lathe([(0.2, 0), (0.2, 0.28), (0.115, 0.38), (0.15, 0.41), (0.13, 0.46), (0, 0.47)], 8, [dim(c, 0.3), lit(c, 0.05), dim(c, 0.15), lit(c, 0.3), lit(c, 0.4), c], crease=42)
    # Hayfork for an aerial
    p.lathe([(0.12, 1.34), (0.05, 1.44), (0, 1.45)], 6, [fr, lit(fr, 0.1), fr], crease=60)
    p.log((0, 1.36, 0), (0, 1.72, 0), 0.036, 0.032, w, n=5, caps=(None, None))
    bar(p, (-0.2, 1.73, 0), (0.2, 1.73, 0), 0.05, 0.05, lit(dk, 0.05))
    for x in (-0.18, 0.0, 0.18):
        p.log((x, 1.74, 0), (x * 1.1, 2.08, 0), 0.027, 0.01, [dk, lit(dk, 0.35)], n=4, caps=(None, "flat"))
    # A horseshoe over the front, because one never knows
    arc = lambda r, k, q: [(r * math.cos(t), k * r * math.sin(t)) for t in q]
    with p.at(0, 0.45, 1.085):
        p.slab(arc(0.15, 1.1, np.linspace(-0.9, math.pi + 0.9, 7)) + arc(0.09, 1.2, np.linspace(math.pi + 0.9, -0.9, 7)), 0.045, BRASS, side=lit(BRASS, 0.3))


# ------------------------------------------------------------------ pictures, never during the build
TOGETHER = dict(bike=(("bikeWheel", (0, 0.33, 0.56)), ("bikeWheel", (0, 0.33, -0.56))), bellPost=(("bellSwing", (0, 1.72, 0.3)),), pinwheel=(("pinwheelVanes", (0, 1.62, 0.1)),))
VIEWS = {"": (-0.62, -1, 0.5), "f": (0, -1, 0.15), "r": (0.8, -1, 0.3), "b": (0.5, 1, 0.5), "s": (-1, 0, 0.1), "u": (-0.5, -1, -0.45), "t": (0, 0.55, 1)}


def look(path, names, px=360, cols=6):
    """One small photo studio per piece, pasted into a contact sheet. name+ adds the loose parts, name:f r b s u t is the
    front, right, back, side, worm's and rider's view; anything unknown here comes from kit.py."""
    import tempfile
    import kit
    from lib import _material, _stage
    from mathutils import Vector
    cells = []
    for arg in names:
        nm, _, view = arg.partition(":")
        nm, whole = nm.rstrip("+"), "+" in nm
        reset()
        mk = make if nm in PIECES else kit.make
        p, _ob = mk(nm)
        P = [f.p for f in p.faces]
        for part, at in TOGETHER.get(nm, ()) if whole else ():
            q, ob = make(part)
            ob.location = (at[0], -at[2], at[1])
            P += [f.p + np.array(at) for f in q.faces]
        P = np.concatenate(P)
        lo, hi = P.min(0), P.max(0)
        d = np.array(VIEWS[view], float)
        air = nm in PIECES and not PIECES[nm][2].get("ground", True)
        if view != "u":
            bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, lo[1] - 0.25 * (hi - lo).max() if air else 0.0))
            bpy.context.object.data.materials.append(_material("#9A9B6C", lit=True))
        sc = bpy.context.scene
        r = unit(np.cross((0, 0, 1.0), d))
        u = np.cross(unit(d), r)
        B = np.c_[P[:, 0], -P[:, 2], P[:, 1]]
        X, Y = B @ r, B @ u
        cam = _stage(sc, d, max(np.ptp(X), np.ptp(Y)) * 1.14)
        cam.location = Vector(unit(d) * 40 + r * (X.max() + X.min()) / 2 + u * (Y.max() + Y.min()) / 2)
        sc.render.resolution_x = sc.render.resolution_y = px
        f = os.path.join(tempfile.gettempdir(), "kit3_cell.png")
        sc.render.filepath = f
        bpy.ops.render.render(write_still=True)
        im = bpy.data.images.load(f)
        a = np.empty(px * px * 4, np.float32)
        im.pixels.foreach_get(a)
        cells.append(a.reshape(px, px, 4))
        os.remove(f)
        print(nm, p.tris())
    cols = min(cols, len(cells))
    rows = math.ceil(len(cells) / cols)
    S = np.ones((rows * px, cols * px, 4), np.float32)
    for i, a in enumerate(cells):
        r, c = rows - 1 - i // cols, i % cols
        S[r * px:(r + 1) * px, c * px:(c + 1) * px] = a
    im = bpy.data.images.new("sheet", cols * px, rows * px)
    im.pixels.foreach_set(S.ravel())
    im.filepath_raw = os.path.abspath(path)
    im.file_format = "PNG"
    im.save()


def lineup(path):
    """Everything on one lawn at eye height, with old acquaintances from kit.py for scale and brushwork."""
    import kit
    from lib import _material, _stage
    from mathutils import Vector
    reset()
    sc = bpy.context.scene
    spots = dict(coop=(-7.2, -4.5), well=(-3.8, -4.2), ufo=(4.9, -5.2), loudspeaker=(0.9, -4.0), scarecrow=(-1.6, -3.4), crates=(-5.6, -1.9), grainHeap=(2.0, -2.0), barrel=(-4.2, -1.9), bellPost=(-3.2, -1.7),
                 meetSign=(-1.9, -1.6), pinwheel=(-0.6, -1.5), bike=(5.3, -1.6), trapcam=(4.2, -0.9), carrotBed=(-4.4, 0.0), rubPost=(-2.3, 0.0), loosePost=(-1.5, 0.1), burrow=(-0.3, 0.2), dirtHeap=(0.9, 0.5),
                 nest=(1.9, 0.5), sprinkler=(2.8, 0.5), cushion=(3.7, 0.6), bowl=(4.5, 0.9), pumpkin=(-3.4, 1.0), carrot=(-1.4, 1.4), carrotHole=(-1.0, 1.4), egg=(1.9, 0.5), bucket=(-2.5, 1.1), key=(0.2, 1.5), stick=(0.8, 1.5), redBow=(1.4, 1.5))
    lift = dict(ufo=3.2, key=0.12, stick=0.1, redBow=0.14, egg=0.05)
    turn = dict(bike=-0.9, trapcam=-0.3, burrow=0.1, meetSign=0.15)

    def put(ob, x, y, z, r=0.0):
        ob.location = (x, -z, y)
        ob.rotation_euler = (0, 0, r)
    for nm, (x, z) in spots.items():
        _, ob = (make if nm in PIECES else kit.make)(nm)
        put(ob, x, lift.get(nm, 0), z, turn.get(nm, 0))
    for s in (-1, 1):
        a = turn["bike"]
        put(make("bikeWheel")[1], spots["bike"][0] + math.sin(a) * 0.56 * s, 0.33, spots["bike"][1] + math.cos(a) * 0.56 * s, a)
    put(make("bellSwing")[1], spots["bellPost"][0], 1.72, spots["bellPost"][1] + 0.3)
    put(make("pinwheelVanes")[1], spots["pinwheel"][0], 1.62, spots["pinwheel"][1] + 0.1)
    bpy.ops.mesh.primitive_plane_add(size=300)
    bpy.context.object.data.materials.append(_material("#9A9B6C", lit=True))
    cam = _stage(sc, (0.0, -1, 0.26), 10)
    cam.data.type = "PERSP"
    cam.data.angle = math.radians(62)
    cam.location = Vector((-0.4, -9.6, 3.2))
    cam.rotation_euler = (math.radians(82), 0, 0)
    sc.render.resolution_x, sc.render.resolution_y = 1900, 950
    sc.render.filepath = os.path.abspath(path)
    bpy.ops.render.render(write_still=True)


# ------------------------------------------------------------------ entry point
def make(name):
    fn, seed, kw = PIECES[name]
    p = Piece(name, seed)
    fn(p)
    return p, p.build(**kw)


def main():
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    if args and args[0] == "look":
        return look(args[1], args[2].split(",") if len(args) > 2 and args[2] != "all" else list(PIECES), *map(int, args[3:5]))
    if args and args[0] == "lineup":
        return lineup(args[1])
    reset()
    total = 0
    for name in PIECES:
        p, _ = make(name)
        total += p.tris()
        print(f"{name:14s} {p.tris():5d} tris")
    print("total", total)
    out = os.path.join(os.path.dirname(HERE), "public", "models", "kit3.glb")
    export(out, os.path.join(bpy.app.tempdir, "kit3.blend"))
    print("kit3.glb", os.path.getsize(out))


if __name__ == "__main__":
    main()
