"""All static props of Three O'Clock Farm -> public/models/kit.glb (one node per Kind).

Run: blender -b --factory-startup --python blender/kit.py
Modelled in game axes; see hard.py. Collision volumes live in src/shared/map.ts.
"""
import math, os, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from hard import (C, Piece, TAU, blob, dim, export, lit, mix, ngon, noise3, rect, reset, smin, spheres, unit, v3)  # noqa: E402

PIECES = {}


def piece(seed=1, **build):
    def deco(fn):
        PIECES[fn.__name__] = (fn, seed, build)
        return fn
    return deco


# ------------------------------------------------------------------ shared parts
OLD = mix("wood_grey", "wood", 0.45)      # sun-bleached timber


def mound(p, x0, x1, z0, z1, nx, nz, h, col, facet=0.5, speckle=False):
    """Loose heap as a height field. h(u, v) and col(u, v) with u, v in 0..1."""
    g = p.group(facet=facet)
    P = [[v3(x0 + (x1 - x0) * i / nx, h(i / nx, k / nz), z0 + (z1 - z0) * k / nz) for k in range(nz + 1)] for i in range(nx + 1)]
    K = [[col(i / nx, k / nz) for k in range(nz + 1)] for i in range(nx + 1)]
    for i in range(nx):
        for k in range(nz):
            q, c = [P[i][k], P[i + 1][k], P[i + 1][k + 1], P[i][k + 1]], [K[i][k], K[i + 1][k], K[i + 1][k + 1], K[i][k + 1]]
            if speckle:                                    # two triangles, two handfuls
                for a in ((0, 1, 2), (0, 2, 3)) if (i + k) % 2 else ((0, 1, 3), (1, 2, 3)):
                    p.face([q[j] for j in a], col(0, 0), g, out=(0, 1, 0))
            else:
                p.face(q, c, g, out=(0, 1, 0))


def wall(p, o, u, n, L, top, col, w=0.5, splits=(0.55,), bevel=0.022, groove=0.03, jitter=0.014, breaks=(), holes=(), ecol=None,
         foot=0.0, plain=False, tone=(0.08, 0.02)):
    """Vertical planks. top(s) gives the roof line; holes are (s0, s1, v0, v1)."""
    o, u, n = (np.array(a, float) for a in (o, u, n))
    top = top if callable(top) else (lambda s, t=top: t)
    marks = sorted({0.0, L, *breaks, *(h[0] for h in holes), *(h[1] for h in holes)})
    at = lambda s, v, d: o + u * s + v3(0, v, 0) + n * d
    for a, b in zip(marks, marks[1:]):
        cnt = max(1, round((b - a) / w))
        xs = [a + (b - a) * i / cnt + (p.j(0.07 * w) if 0 < i < cnt else 0) for i in range(cnt + 1)]
        for s0, s1 in zip(xs, xs[1:]):
            mid = (s0 + s1) / 2
            spans, lo = [], foot
            for h in sorted((h for h in holes if h[0] < mid < h[1]), key=lambda h: h[2]):
                if h[2] > lo + 1e-6:
                    spans.append((lo, h[2]))
                lo = h[3]
            spans.append((lo, None))
            c = p.tone(col, *tone)
            e = lit(c, 0.22) if ecol is None else ecol
            d = 0 if plain else p.j(jitter)
            g = None if plain else p.group()
            for lo, hi in spans:
                vs = [lo, *(v for v in splits if v > lo + 0.2 and v < (hi or min(top(s0), top(s1))) - 0.2), hi]
                for v0, v1 in zip(vs, vs[1:]):
                    t0, t1 = (v1, v1) if v1 is not None else (top(s0), top(s1))
                    k0, k1 = (s0, s1) if plain else (s0 + bevel, s1 - bevel)
                    c0 = dim(c, 0.10) if v0 <= 0.01 else c
                    c1 = lit(c, 0.05)
                    p.face([at(k0, v0, d), at(k1, v0, d), at(k1, t1, d), at(k0, t0, d)], [c0, c0, c1, c1], g, out=n)
                    for k, s, t in () if plain else ((k0, s0, t0), (k1, s1, t1)):
                        p.face([at(k, v0, d), at(s, v0, -groove), at(s, t, -groove), at(k, t, d)], e, g, 0.03, out=n)


def courses(p, a, along, up, n, rows, segs, col, thick=0.06, tone=0.07, wob=0.035):
    """Overlapping roof boards from the eave upward. a: eave corner; along, up: full edge vectors; n: outward normal."""
    a, along, up, n = (np.array(x, float) for x in (a, along, up, n))
    for r in range(rows):
        cuts = [0] + sorted((i + p.j(0.28)) / segs for i in range(1, segs)) + [1]
        last = None
        for s0, s1 in zip(cuts, cuts[1:]):
            c = p.tone(col, tone, 0.018)
            e0, e1 = (p.j(wob) / rows if r else p.j(wob) * 0.2 for _ in range(2))
            lo, hi = r / rows, (r + 1) / rows + (0.25 / rows if r < rows - 1 else 0)
            f = thick * (1 + p.j(0.25))
            A, B = a + along * s0 + up * (lo + e0), a + along * s1 + up * (lo + e1)
            A2, B2 = a + along * s0 + up * hi, a + along * s1 + up * hi
            g = p.group()
            p.face([A + n * f, B + n * f, B2 + n * 0.004, A2 + n * 0.004], [lit(c, 0.08), lit(c, 0.08), dim(c, 0.12), dim(c, 0.12)], g, out=n)
            p.face([A + n * f, B + n * f, B - n * 0.02, A - n * 0.02], [lit(c, 0.3)] * 2 + [dim(c, 0.2)] * 2, None, out=-up)
            if last:                                       # sliver that closes the step to the neighbour
                q, fq, cq = last
                hi_ = f > fq
                p.face([q, A + n * f, A2 + n * 0.004], dim(c if hi_ else cq, 0.3), None, out=-along if hi_ else along)
            last = (B + n * f, f, c)


def board(p, a, b, w, t, col, up=(0, 1, 0), bevel=0.014, caps=("flat", "flat"), **kw):
    """Straight plank from a to b: w across (side), t along `up`."""
    p.sweep([a, b], rect(w, t, bevel), col, up=up, caps=caps, **kw)


def strip(p, a, b, n, w, t, col, ecol=None, bevel=0.016, lower=True):
    """Trim nailed on a surface: top face and two chamfers only (6 triangles). n: outward normal."""
    a, b, n = (np.array(x, float) for x in (a, b, n))
    s = unit(np.cross(unit(b - a), n)) * w / 2
    i = unit(s) * bevel
    g = p.group()
    e = lit(col, 0.3) if ecol is None else ecol
    p.face([a - s + i + n * t, b - s + i + n * t, b + s - i + n * t, a + s - i + n * t], col, g, out=n)
    for k in (-1, 1):
        if not lower and k * s[1] < 0:
            continue
        p.face([a + k * (s - i) + n * t, b + k * (s - i) + n * t, b + k * s - n * 0.01, a + k * s - n * 0.01], e, g, 0.03, out=s * k + n * 0.3)


# ------------------------------------------------------------------ fences and hedges
def fence_posts(p, lean):
    for x, h, l in ((-0.62, 1.0, lean[0]), (0.62, 0.965, lean[1])):
        c = p.tone(OLD, 0.05)
        p.sweep([(x, 0, 0), (x + l, h - 0.035, 0)], rect(0.135, 0.125, 0.032), [dim(c, 0.12), lit(c, 0.05)], up=(0, 0, 1),
                caps=(None, "bevel"), b=0.035, cap_col=lit(c, 0.3))


def rail(p, pts, c, h=0.15, t=0.056, twist=(0, 0, 0), caps=("flat", "flat"), scale=None, cap_col=None):
    b = 0.022
    prof = [(-t / 2, -h / 2), (t / 2, -h / 2), (t / 2, h / 2 - b), (t / 2 - b, h / 2), (-t / 2 + b, h / 2), (-t / 2, h / 2 - b)]
    p.sweep(pts, prof, c, tags=[0, 0, 1, 0, 1, 0], caps=caps, twist=list(twist)[:len(pts)], scale=scale, cap_col=cap_col)


@piece(3, dust=0.34)
def fence(p):
    fence_posts(p, (0.012, -0.03))
    c = p.tone(lit(OLD, 0.1), 0.04)
    rail(p, [(-1.01, 0.775, 0.004), (0.12, 0.735, -0.008), (1.01, 0.79, 0.006)], [c, lit(c, 0.06), dim(c, 0.08)], twist=(0.03, -0.1, 0.05))
    c = p.tone(OLD, 0.05)
    rail(p, [(-1.01, 0.33, -0.006), (-0.1, 0.355, 0.01), (1.01, 0.315, 0.0)], [dim(c, 0.05), c, lit(c, 0.05)], h=0.16, twist=(-0.05, 0.08, -0.03))


@piece(9, dust=0.34)
def fenceGap(p):
    fence_posts(p, (-0.05, 0.045))
    c = p.tone(lit(OLD, 0.1), 0.04)
    rail(p, [(-1.01, 0.775, 0.004), (0.0, 0.83, 0.0), (1.01, 0.79, 0.006)], [c, lit(c, 0.08), c], twist=(0.03, 0.09, 0.05))
    c, fresh = p.tone(OLD, 0.05), C("wood_light")
    # Snapped lower rail: pale splintered ends say "somebody small goes through here".
    rail(p, [(-1.01, 0.33, 0), (-0.47, 0.30, 0.0)], [c, lit(c, 0.1)], twist=(0, 0.1), cap_col=lit(fresh, 0.35))
    rail(p, [(1.01, 0.315, 0), (0.53, 0.375, 0.0)], [c, lit(c, 0.1)], twist=(0, 0.16), cap_col=lit(fresh, 0.35))
    for x, y, dx, dy, w in ((-0.48, 0.345, 0.15, 0.02, 0.06), (-0.48, 0.285, 0.09, -0.03, 0.06), (0.54, 0.41, -0.10, 0.05, 0.055), (0.54, 0.35, -0.15, 0.0, 0.065)):
        p.tent((x, y, 0), (x + dx, y + dy, 0), w, mix(fresh, c, 0.3), lit(fresh, 0.55))
    # A white feather on the splinter.
    p.tent((0.44, 0.43, 0.03), (0.33, 0.52, 0.05), 0.05, C("white"), lit(C("white"), 0.3))


def outermost(p, q):
    """The painted corner closest to q; aim from outside to land on the surface."""
    pts = np.concatenate([f.p for f in p.faces])
    return pts[np.argmin(np.linalg.norm(pts - np.asarray(q, float), axis=1))]


def scatter(p, V, F, count, min_y):
    """Points spread over a mesh: even, but not regular. Yields (point, normal)."""
    normal = lambda f: np.cross(V[f[1]] - V[f[0]], V[f[2]] - V[f[0]])
    fs = [f for f in F if V[list(f)].mean(0)[1] > min_y]
    area = [np.linalg.norm(normal(f)) for f in fs]
    taken = []
    for _ in range(count):
        best = None
        for f in p.rng.choices(fs, area, k=14):
            u, v = sorted((p.rng.random(), p.rng.random()))
            m = V[f[0]] * u + V[f[1]] * (v - u) + V[f[2]] * (1 - v)
            d = min((np.linalg.norm(m - t) for t in taken), default=9)
            if best is None or d > best[0]:
                best = (d, m, unit(normal(f)))
        taken.append(best[1])
        yield best[1], best[2]


def leafy(p, V, F, h, dark="leaf_dark", mid="leaf", light="leaf_light", facet=0.45, seed=0.0, y0=0.0,
          puffs=0, size=0.3, n=5, leaves=0, leaf=0.4, min_y=0.3, flat=0.5):
    """Painted foliage: a dark core, rounded puffs each with its own light top, or big hanging leaves."""
    V = np.asarray(V, float)

    def colour(q, nn):
        t = (q[1] - y0) / h
        k = 0.22 + 0.55 * t + 0.28 * nn[1] + 0.34 * noise3(q * 2.1 + seed)
        c = mix(dark, mid, np.clip(k * 2, 0, 1)) if k < 0.5 else mix(mid, light, np.clip(k * 2 - 1, 0, 1))
        return lit(c, 0.12 * max(0, nn[1]) * t)
    p.raw(V, F, colour if not puffs else lambda q, nn: dim(colour(q, nn), 0.12), facet=facet)

    for m, nn in scatter(p, V, F, puffs, min_y):
        nn = unit(nn + v3(0, 0.25, 0))
        r = size * (0.8 + 0.4 * p.rng.random())
        s = unit(np.cross(nn, v3(p.j(0.4), 1, p.j(0.4)) if abs(nn[1]) < 0.95 else v3(1, 0, 0)))
        t = np.cross(s, nn)
        c = p.tone(colour(m, nn), 0.05, 0.01)
        ph = p.rng.random() * TAU
        ring = lambda rr, hh, o: [m + nn * hh + (s * math.cos(ph + TAU * (i + o) / n) + t * math.sin(ph + TAU * (i + o) / n)) * rr * (1 + p.j(0.1)) for i in range(n)]
        A, B, T = ring(r * 0.9, -r * 0.62, 0), ring(r * 0.9, r * flat * 0.5, 0), m + nn * r * flat * 1.08
        g = p.group(facet=0.3)
        up = lambda q: 0.16 * np.dot(unit(q - m), (0, 1, 0))      # the sky side of each puff is lighter
        sh = lambda q, k: lit(c, k + up(q)) if k + up(q) > 0 else dim(c, -(k + up(q)) * 1.8)
        for i in range(n):
            j = (i + 1) % n
            p.face([A[i], A[j], B[j], B[i]], [sh(A[i], -0.14), sh(A[j], -0.14), sh(B[j], 0.03), sh(B[i], 0.03)], g, away=m - nn * r)
            p.face([B[i], B[j], T], [sh(B[i], 0.03), sh(B[j], 0.03), sh(T, 0.12)], g, out=nn)

    for m, nn in scatter(p, V, F, leaves, min_y):
        if abs(nn[0]) > 0.8:                               # not out of the ends, the next row starts there
            continue
        side = unit(np.cross(nn, v3(p.j(0.3), 1, p.j(0.3))))
        down = np.cross(side, nn)
        d = unit(side * p.j(0.6) - down * (1 if np.dot(down, (0, 1, 0)) > 0 else -1) + nn * 0.3)
        s = min(leaf * (0.75 + 0.5 * p.rng.random()), m[1] - 0.06)
        c = lit(p.tone(colour(m, nn), 0.04, 0.01), 0.06)
        with p.effects(ao=0.5, tint=0.5, ghost=True):
            p.leaf(m + nn * 0.01, d, nn + v3(0, 0.3, 0), s, s * 0.8, c, tip=lit(c, 0.14))


@piece(4, dust=0.25, reach=0.45, ao=0.8)
def hedge(p):
    balls = []
    for row, (y, xs) in enumerate(((0.37, 7), (1.03, 6))):
        for i in range(xs):
            x = -1.98 + 3.96 * (i + 0.5) / xs
            balls.append((x + p.j(0.05), y + p.j(0.06), p.j(0.03), 0.37 + 0.03 * row, 0.44 + p.j(0.03), 0.47))
    puffy = spheres(balls, 0.035)
    V, F = blob(lambda x, y, z: np.minimum(puffy(x, y, z), np.maximum(np.maximum(np.abs(x) - 1.99, np.abs(y - 0.6) - 0.66), np.abs(z) - 0.27)),
                (-2.1, -0.1, -0.6), (2.1, 1.6, 0.6), 0.05, 276)
    F = [f for f in F if V[list(f)][:, 1].max() > 0.06]
    leafy(p, V, F, 1.45, seed=3, facet=0.3)


@piece(6, dust=0.25, reach=0.8)
def bush(p):
    with p.at(s=(0.88, 0.92, 0.88)):
        bush_body(p)


def bush_body(p):
    V, F = blob(spheres([(-0.2, 0.36, 0.1, 0.4), (0.24, 0.38, -0.08, 0.37), (0.0, 0.62, -0.05, 0.33), (0.1, 0.3, 0.27, 0.32), (-0.12, 0.3, -0.28, 0.31)], 0.07),
                (-0.75, -0.1, -0.75), (0.75, 1.1, 0.75), 0.045, 90)
    F = [f for f in F if V[list(f)][:, 1].max() > 0.05]
    leafy(p, V, F, 0.95, seed=8, puffs=22, size=0.24, min_y=0.15, flat=0.55)
    for i in range(7):                                     # a few stubborn white blossoms
        a, y = i * 2.4, 0.42 + 0.06 * (i % 5)
        r = 0.5 if y < 0.6 else 0.38
        q = v3(math.sin(a) * r, y, math.cos(a) * r)
        near = outermost(p, q * (1.5, 1.15, 1.5)) / (0.88, 0.92, 0.88)
        n = unit(near - v3(0, 0.35, 0))
        s = unit(np.cross(n, (0, 1, 0)))
        t = np.cross(s, n)
        ring = [near + n * 0.02 + (s * math.cos(TAU * k / 5) + t * math.sin(TAU * k / 5)) * 0.048 for k in range(5)]
        for k in range(5):
            p.face([near + n * 0.055, ring[k], ring[(k + 1) % 5]], [C("sunflower"), C("white"), C("white")], None, out=n)


# ------------------------------------------------------------------ hay
def straw(p, count, where, size, cols=("hay_light", "straw", "hay")):
    for _ in range(count):
        q, n = where()
        s = unit(np.cross(n, v3(p.j(1), p.j(0.6), p.j(1))))
        d = unit(n * 0.5 + s * 0.6 - v3(0, 0.45, 0))
        c = p.tone(p.rng.choice(cols), 0.06)
        p.tent(q - n * 0.03, q + d * size * (0.7 + 0.6 * p.rng.random()), size * 0.15, c, lit(c, 0.35))


@piece(12, dust=0.3, reach=1.0)
def haystack(p):
    n = 14
    prof = [(1.57, 0), (1.65, 0.42), (1.56, 1.08), (1.625, 1.0), (1.44, 1.62), (1.15, 2.0), (1.215, 1.92), (0.84, 2.38), (0.42, 2.62), (0.0, 2.7)]
    wob = [[p.j(0.035) for _ in range(n)] for _ in prof]
    slant = lambda i, k: {3: 0.1, 2: 0.08, 6: -0.1, 5: -0.08}.get(i, 0) * math.sin(TAU * k / n + 0.7 * i)
    drop = [[slant(i, k) + ((0.055 if k % 2 else -0.055) + p.j(0.05) if i in (3, 6) else p.j(0.025)) for k in range(n)] for i in range(len(prof))]
    hay, hi, lo = C("hay"), C("hay_light"), C("hay_dark")
    shades = [(0.06 if k % 2 else -0.05) + p.j(0.07) for k in range(n)]
    p.lathe(prof, n, [dim(hay, 0.2), hay, (dim(lo, 0.45), dim(lo, 0.45)), (lo, lit(hi, 0.12)), hay, (dim(lo, 0.4), dim(lo, 0.4)), (lo, lit(hi, 0.15)), hay, hi, lit(hi, 0.2)],
            crease=46, facet=0.3, radial=lambda k, i: (1 - abs(wob[i][k]) if i not in (3, 6) else 1 - abs(wob[i][k]) * 0.4, drop[i][k] if i < 9 else 0),
            seg=lambda k: (lambda c: lit(c, shades[k]) if shades[k] > 0 else dim(c, -shades[k] * 1.9)))
    p.log((0.05, 2.5, 0), (0.16, 3.16, 0.05), 0.055, 0.045, C("wood"), n=5, ends=C("wood_light"))

    def spot():
        i = p.rng.choice([3, 3, 3, 6, 6, 1])
        a = p.rng.random() * TAU
        r, y = prof[i]
        return v3(math.sin(a) * r * 0.97, y + 0.02, math.cos(a) * r * 0.97), unit(v3(math.sin(a), -0.35, math.cos(a)))
    straw(p, 24, spot, 0.22)


def bale_part(p, c, size=(1.3, 0.62, 0.75), ry=0.0, tufts=5, bottom=True, twine="turquoise"):
    """Square bale, belly between two twines."""
    L, H, D = size
    hay = p.tone("hay", 0.06)
    x = L / 2
    st = [(-x, 0.89), (-x + 0.055, 1), (-0.225, 0.925), (0.21, 0.93), (x - 0.055, 1), (x, 0.89)]
    with p.at(c[0], c[1] + H / 2, c[2], ry=ry):
        prof = rect(D, H, 0.055)
        g = p.group(crease=50)
        rings = [[v3(px, y * s, z * s) + v3(0, 0 if y < 0 else p.j(0.012), p.j(0.01)) for z, y in prof] for px, s in st]
        for i in range(len(st) - 1):
            for k in range(0 if bottom else 1, 8):
                k2 = (k + 1) % 8
                a, b = p.tone(hay, 0.06, 0.012), p.tone(hay, 0.06, 0.012)
                if k % 2:
                    a, b = lit(a, 0.25), lit(b, 0.25)
                if k == 0:
                    a, b = dim(a, 0.4), dim(b, 0.4)
                p.face([rings[i][k], rings[i][k2], rings[i + 1][k2], rings[i + 1][k]], [a, a, b, b], g, 0.1 if k % 2 or i in (0, 4) else 1, away=((st[i][0] + st[i + 1][0]) / 2, 0, 0))
        for s, r in ((-1, rings[0]), (1, rings[-1])):
            e = [p.tone(lit(hay, 0.12), 0.1) for _ in r]
            p.face(r, e, g, out=(s, 0, 0))
        tw = C(twine)
        for px in (-0.225, 0.21):                       # twine: top and the two long sides
          with p.effects(ghost=True):
            for z0, y0, z1, y1, n in ((-D / 2 + 0.03, H / 2 * 0.93 + 0.008, D / 2 - 0.03, H / 2 * 0.93 + 0.008, (0, 1, 0)), (D / 2 * 0.93 + 0.008, H / 2 - 0.045, D / 2 * 0.93 + 0.008, -H / 2, (0, 0, 1)), (-D / 2 * 0.93 - 0.008, H / 2 - 0.045, -D / 2 * 0.93 - 0.008, -H / 2, (0, 0, -1))):
                p.face([(px - 0.017, y0, z0), (px + 0.017, y0, z0), (px + 0.017, y1, z1), (px - 0.017, y1, z1)], tw, None, out=n)

        def spot():
            s = p.rng.choice((-1, 1))
            return v3(s * (x - 0.02), p.j(H * 0.35), p.j(D * 0.4)), v3(s, 0.3, 0)
        straw(p, tufts, spot, 0.2)


@piece(15, dust=0.3)
def bale(p):
    bale_part(p, (0, 0, 0), bottom=False)


@piece(18, dust=0.3, reach=0.5)
def baleStack(p):
    bale_part(p, (-0.655, 0, 0.0), bottom=False, size=(1.29, 0.62, 0.79), tufts=3)
    bale_part(p, (0.655, 0, 0.005), bottom=False, size=(1.29, 0.62, 0.78), tufts=3)
    bale_part(p, (-0.64, 0.615, -0.01), ry=0.035, size=(1.3, 0.62, 0.76), tufts=4)
    bale_part(p, (0.665, 0.615, 0.0), ry=-0.05, size=(1.26, 0.61, 0.75), tufts=4)


# ------------------------------------------------------------------ feed and water
def grainy(p, a="hay", b="hay_light", c="orange"):
    def f(u, v):
        r = p.rng.random()
        return p.tone(C(a) if r < 0.5 else C(b) if r < 0.9 else mix(a, c, 0.5), 0.08)
    return f


@piece(21, dust=0.3, reach=0.5)
def trough(p):
    w = C("wood")
    for s in (-1, 1):                                     # slanted long sides, two boards each
        for y, h, z in ((0.145, 0.19, 0.265), (0.325, 0.175, 0.302)):
            c = p.tone(w, 0.09)
            with p.at(0, y, s * z, rx=s * 0.2, rz=p.j(0.008)):
                board(p, (-1.02 - p.rng.random() * 0.02, 0, 0), (1.02 + p.rng.random() * 0.02, 0, 0), 0.05, h, [c, lit(c, 0.06)], bevel=0.014, cap_col=lit(c, 0.3))
    for s in (-1, 1):                                     # chunky ends
        c = p.tone(w, 0.06)
        p.box((s * 1.045, 0.215, 0), (0.09, 0.40, 0.655), 0.025, c, r=(0, 0, s * -0.03), omit="y")
        for z in (-0.17, 0.17):
            p.box((s * 0.9, 0.035, z), (0.2, 0.08, 0.12), 0.015, dim(w, 0.25), omit="yY")
    with p.effects(tint=0.6, ao=0.75, grain=0.3):
        mound(p, -1.0, 1.0, -0.285, 0.285, 11, 3, lambda u, v: 0.335 + 0.045 * math.sin(u * 9 + 1) * math.sin(v * 3.1) + 0.05 * (1 - abs(2 * v - 1)) + p.j(0.014), grainy(p), speckle=True)
        for x, z, r in ((-0.62, 0.05, 0.3), (0.1, -0.06, -0.5), (0.68, 0.06, 0.9)):    # carrots nobody was meant to get
            d = v3(math.cos(r), 0.10, math.sin(r)) * 0.2
            p.log((x, 0.40, z), v3(x, 0.40, z) + d, 0.038, 0.008, C("orange"), n=5, caps=("flat", None))
            p.tent((x, 0.41, z), v3(x, 0.42, z) - d * 0.55 + v3(0, 0.05, 0), 0.06, C("leaf"), C("leaf_light"))


@piece(23, dust=0.2, reach=0.3, dust_h=0.1)
def coopTray(p):
    c = C("turquoise")
    for s in (-1, 1):
        p.box((0, 0.065, s * 0.18), (1.5, 0.13, 0.045), 0.012, p.tone(c, 0.06), omit="y")
        p.box((s * 0.725, 0.068, 0), (0.05, 0.14, 0.33), 0.012, p.tone(c, 0.06), omit="yZz")
    with p.effects(tint=0.5, grain=0.3):
        mound(p, -0.71, 0.71, -0.16, 0.16, 10, 2, lambda u, v: 0.06 + 0.03 * math.sin(u * 8 + 2) * (v == 0.5) + 0.02 * (v == 0.5) + p.j(0.006), grainy(p, c="wood_light"), speckle=True)
        for i in range(7):
            x, z = p.j(0.6), p.j(0.1)
            p.tent((x, 0.07, z), (x + p.j(0.03), 0.115, z + p.j(0.03)), 0.04, C("sunflower"))


@piece(25, dust=0.25, reach=0.3, dust_h=0.12)
def bucket(p):
    m, d = C("metal"), C("metal_dark")
    p.lathe([(0.165, 0), (0.172, 0.03), (0.2, 0.2), (0.21, 0.2), (0.215, 0.235), (0.205, 0.235), (0.226, 0.335), (0.24, 0.34), (0.238, 0.36), (0.218, 0.355), (0.2, 0.285)], 12,
            [dim(m, 0.35), m, (lit(m, 0.1), lit(m, 0.2)), lit(m, 0.45), (lit(m, 0.3), dim(m, 0.1)), m, (lit(m, 0.1), lit(m, 0.3)), lit(m, 0.55), lit(m, 0.5), (lit(m, 0.2), d), dim(d, 0.3)], crease=42)
    w = C("turquoise")
    p.lathe([(0.203, 0.3), (0.11, 0.303), (0, 0.303)], 12, [dim(w, 0.25), w, lit("turquoise_light", 0.3)])
    for s in (-1, 1):
        p.box((s * 0.232, 0.315, 0), (0.03, 0.07, 0.06), 0.01, d, omit="x" if s > 0 else "X")
    arc = [v3(-0.235 * math.cos(a), 0.33 + 0.045 * math.sin(a), 0.2 * math.sin(a)) for a in np.linspace(0, math.pi, 7)]
    p.sweep(arc, ngon(0.013, 4), d, tags=[0] * 4, caps=(None, None))
    p.log(arc[3] - v3(0.06, 0, 0), arc[3] + v3(0.06, 0, 0), 0.023, 0.023, C("wood_light"), n=5)


@piece(27, dust=0.25, reach=0.5)
def barrel(p):
    n = 14
    w, iron = C("wood"), C("metal_dark")
    tops = [p.j(0.012) for _ in range(n)]
    tones = [p.tone(w, 0.12, 0.03) for _ in range(n)]
    prof = [(0.285, 0), (0.315, 0.13), (0.345, 0.32), (0.354, 0.475), (0.345, 0.63), (0.315, 0.82), (0.298, 0.935), (0.262, 0.935), (0.258, 0.88)]
    g = p.group(crease=50)
    for k in range(n):                                    # staves with a dark seam between them
        a0, a1 = TAU * k / n, TAU * (k + 1) / n
        for i in range(len(prof) - 1):
            (r0, y0), (r1, y1) = prof[i], prof[i + 1]
            y0, y1 = y0 + (tops[k] if i >= 6 else 0), y1 + (tops[k] if i >= 5 else 0)
            q = [v3(math.sin(a) * r, y, math.cos(a) * r) for a, r, y in ((a0, r0, y0), (a1, r0, y0), (a1, r1, y1), (a0, r1, y1))]
            c0 = c1 = tones[k] if i < 6 else lit(tones[k], 0.35)
            if i == 0:
                c0 = dim(c0, 0.3)
            if i == 7:
                c0 = c1 = dim(c0, 0.5)
            dr, dy = r1 - r0, y1 - y0
            m = (a0 + a1) / 2
            p.face(q, [dim(c0, 0.16), lit(c0, 0.06), lit(c1, 0.06), dim(c1, 0.16)], g, out=(dy * math.sin(m), -dr, dy * math.cos(m)))
    for y, r0, r1 in ((0.15, 0.322, 0.335), (0.74, 0.335, 0.322)):
        p.lathe([(r0 - 0.005, y), (r0 + 0.011, y + 0.004), (r1 + 0.011, y + 0.066), (r1 - 0.005, y + 0.07)], n, [dim(iron, 0.2), iron, lit(iron, 0.14), lit(iron, 0.4)], crease=40)
    for k, (x0, x1) in enumerate(((-0.262, -0.09), (-0.09, 0.085), (0.085, 0.262))):    # lid boards
        f = lambda x: math.sqrt(max(0, 0.262 ** 2 - x * x))
        xs = [x0, (x0 + x1) / 2, x1]
        c = p.tone(w, 0.1)
        p.face([(x, 0.885, f(x)) for x in xs] + [(x, 0.885, -f(x)) for x in xs[::-1]], lit(c, 0.05), None, out=(0, 1, 0))


@piece(29, dust=0.3, reach=0.5)
def crates(p):
    def crate(c, s, ry, slats, hide="", fill=None, col="wood_light", lid=True):
        w, h, d = s
        base = C(col)
        with p.at(*c, ry=ry):
            inner = dim("wood_dark", 0.45)
            faces = [("Z", (0, 0, 1), (1, 0, 0), w, d), ("z", (0, 0, -1), (1, 0, 0), w, d), ("X", (1, 0, 0), (0, 0, 1), d, w), ("x", (-1, 0, 0), (0, 0, 1), d, w)]
            for name, n, u, L, D in faces:
                if name in hide:
                    continue
                n, u = np.array(n, float), np.array(u, float)
                q = n * (D / 2 - 0.035)
                p.face([q - u * L / 2, q + u * L / 2, q + u * L / 2 + v3(0, h - 0.03, 0), q - u * L / 2 + v3(0, h - 0.03, 0)], inner, None, out=n)
                gap, sh = 0.03, (h - 0.03 * (slats - 1)) / slats
                for i in range(slats):
                    y = sh / 2 + i * (sh + gap)
                    t = p.j(0.012)
                    strip(p, q + v3(0, y - t, 0) - u * (L / 2 - 0.1), q + v3(0, y + t, 0) + u * (L / 2 - 0.1), n, sh, 0.02 + p.j(0.004), p.tone(base, 0.09), lower=False)
                for e in (-1, 1):                          # upright battens
                    strip(p, q + n * 0.015 + u * e * (L / 2 - 0.05), q + n * 0.015 + u * e * (L / 2 - 0.05) + v3(0, h, 0), n, 0.1, 0.024, p.tone(dim(base, 0.1), 0.05))
            if not lid:
                return
            if fill is None:
                for i in range(3):
                    z = (i - 1) * d / 3
                    strip(p, (-w / 2, h - 0.02, z), (w / 2, h - 0.02, z), v3(0, 1, 0), d / 3 - 0.02, 0.02, p.tone(base, 0.09))
                p.face([(-w / 2, h - 0.03, -d / 2), (w / 2, h - 0.03, -d / 2), (w / 2, h - 0.03, d / 2), (-w / 2, h - 0.03, d / 2)], inner, None, out=(0, 1, 0))
            else:
                fill(w, h, d)

    def apples(w, h, d):
        p.face([(-w / 2 + 0.03, h - 0.1, -d / 2 + 0.03), (w / 2 - 0.03, h - 0.1, -d / 2 + 0.03), (w / 2 - 0.03, h - 0.1, d / 2 - 0.03), (-w / 2 + 0.03, h - 0.1, d / 2 - 0.03)], dim("comb", 0.6), None, out=(0, 1, 0))
        for i in range(3):
            for k in range(3):
                c = p.tone(mix("comb", "sunflower", p.rng.random() * 0.5), 0.08)
                x, z = (i - 1) * 0.12 + p.j(0.01), (k - 1) * 0.24 + p.j(0.02)
                with p.at(x, h - 0.1 + p.j(0.02), z, ry=p.j(1)):
                    p.lathe([(0.115, 0), (0.085, 0.085), (0, 0.09)], 5, [dim(c, 0.3), c, lit(c, 0.3)])

    crate((-0.372, 0, 0), (0.735, 0.74, 0.97), 0.0, 3, hide="X", lid=False)
    crate((0.375, 0, 0.0), (0.735, 0.72, 0.95), 0.0, 3, hide="x", col="wood", lid=False)
    crate((-0.28, 0.74, 0.0), (0.9, 0.75, 0.9), 0.05, 3, col="wood")
    crate((0.46, 0.72, 0.03), (0.54, 0.66, 0.84), -0.06, 2, hide="x", fill=apples)


@piece(31, dust=0.25, reach=0.6)
def well(p):
    st = C("stone")
    for row, (y0, y1, r0, r1, n) in enumerate(((0, 0.42, 0.85, 0.825, 8), (0.42, 0.8, 0.82, 0.80, 8))):
        for k in range(n):
            a0, a1 = TAU * (k + row * 0.5) / n, TAU * (k + 1 + row * 0.5) / n
            c = p.tone(st, 0.13, 0.03)
            pr = p.j(0.012)
            at = lambda a, y, r: v3(math.sin(a) * r, y, math.cos(a) * r)
            g = p.group()
            da, dy = 0.055, 0.035
            outer = [at(a0, y0, r0 - 0.05), at(a1, y0, r0 - 0.05), at(a1, y1, r1 - 0.05), at(a0, y1, r1 - 0.05)]
            m = (a0 + a1) / 2
            q = [at(a0 + da, y0 + dy, r0 + pr), at(a1 - da, y0 + dy, r0 + pr), at(a1 - da, y1 - dy, r1 + pr), at(a0 + da, y1 - dy, r1 + pr)]
            # Bulge the long face so the ring stays round with few stones.
            mb, mt = at(m, y0 + dy, r0 + pr), at(m, y1 - dy, r1 + pr)
            out = at(m, 0, 1)
            p.face([q[0], mb, mt, q[3]], [dim(c, 0.08), dim(c, 0.08), lit(c, 0.05), lit(c, 0.05)], g, out=out)
            p.face([mb, q[1], q[2], mt], [dim(c, 0.08), dim(c, 0.08), lit(c, 0.05), lit(c, 0.05)], g, out=out)
            for i, e in enumerate((dim(c, 0.35), dim(c, 0.25), lit(c, 0.35), dim(c, 0.15))):
                if row == 0 and i == 0:                    # below the grass line
                    continue
                i2 = (i + 1) % 4
                p.face([outer[i], outer[i2], q[i2], q[i]], [dim("stone_dark", 0.4)] * 2 + [e] * 2, g, 0.05, out=out)
    p.lathe([(0.765, 0), (0.75, 0.8)], 8, [dim("stone_dark", 0.5)] * 2, crease=60)    # mortar: no daylight between courses
    wd = C("wood")
    n = 10
    tones = [p.tone(wd, 0.1) for _ in range(n)]
    p.lathe([(0.8, 0.79), (0.85, 0.81), (0.84, 0.925), (0.815, 0.95), (0.6, 0.945), (0.58, 0.35)], n, [dim(wd, 0.4), wd, lit(wd, 0.1), lit(wd, 0.4), (lit(wd, 0.2), dim("stone_dark", 0.2)), dim("stone_dark", 0.8)],
            crease=35, seg=lambda k: (lambda c: mix(c, tones[k] * (c.mean() / wd.mean()), 0.5)))
    w = C("turquoise_dark")
    p.lathe([(0.585, 0.5), (0, 0.5)], n, [dim(w, 0.5), lit(w, 0.05)])
    for s in (-1, 1):
        c = p.tone(wd, 0.05)
        p.sweep([(s * 0.71, 0.9, 0), (s * 0.69, 2.34, 0)], [(-0.055, -0.06), (0.055, -0.06), (0.055, 0.06), (-0.055, 0.06)], [dim(c, 0.1), c], up=(0, 0, 1), caps=(None, None))
    p.log((-0.86, 1.62, 0), (0.78, 1.62, 0), 0.05, 0.05, C("wood_light"), n=5)
    p.log((0.02, 1.62, 0), (0.24, 1.62, 0), 0.085, 0.08, C("straw"), n=5)          # wound rope
    p.log((-0.9, 1.62, 0), (-0.9, 1.44, 0.1), 0.022, 0.022, C("metal_dark"), n=4)
    p.log((0.13, 1.6, 0.07), (0.13, 1.30, 0.07), 0.013, 0.013, C("straw"), n=3, caps=(None, None))
    with p.at(0.13, 1.08, 0.07, rz=0.08):
        b = C("metal")
        p.lathe([(0.0, 0), (0.1, 0.0), (0.13, 0.2), (0.0, 0.08)], 7, [dim(b, 0.4), dim(b, 0.1), (lit(b, 0.35), dim(b, 0.3)), dim(b, 0.7)], crease=40)
    for s in (-1, 1):
        n_ = unit(v3(0, 0.78, s * 0.62))
        courses(p, (-0.95, 2.02, s * 0.74), (1.9, 0, 0), (0, 0.58, -s * 0.74), n_, 2, 3, "roof_shade", thick=0.05)
        p.face([(-0.93, 2.02, s * 0.74), (0.93, 2.02, s * 0.74), (0.93, 2.58, 0), (-0.93, 2.58, 0)], dim(wd, 0.35), None, out=-n_)
        for x in (-0.94, 0.94):
            p.face([(x, 2.02, s * 0.74), (x, 2.6, 0), (x, 2.52, 0), (x, 1.96, s * 0.74)], C("trim"), None, out=(x, 0, 0))
    board(p, (-0.98, 2.60, 0), (0.98, 2.60, 0), 0.14, 0.12, lit("roof_shade", 0.1), skip=(0,))


# ------------------------------------------------------------------ plants
@piece(35, dust=0.2, reach=1.1, dust_h=0.5)
def tree(p):
    bark = mix("wood_dark", "wood_grey", 0.35)
    n = 7
    flare = [0.41, 0.345, 0.315, 0.295, 0.25]
    p.sweep([(0, -0.02, 0), (0.015, 0.3, 0.01), (-0.03, 1.1, 0.02), (0.05, 1.9, -0.02), (0.02, 2.7, 0.05)], ngon(1, n, 0.3),
            [dim(bark, 0.2), bark, lit(bark, 0.12), bark, dim(bark, 0.3)], tags=[0] * n, caps=(None, None), up=(0, 0, 1), scale=flare, facet=0.45)
    p.log((0.0, 1.75, 0), (0.95, 2.65, 0.35), 0.13, 0.08, bark, n=5, caps=(None, None))
    p.log((0.0, 1.9, 0), (-0.8, 2.7, -0.3), 0.12, 0.08, bark, n=5, caps=(None, None))
    balls = [(0.0, 3.35, 0.0, 1.45, 0.95, 1.4), (1.1, 3.05, 0.45, 0.98, 0.78, 0.95), (-1.05, 3.1, 0.35, 1.0, 0.8, 0.95), (0.25, 3.05, -1.05, 1.0, 0.78, 0.98),
             (-0.45, 3.0, 1.15, 0.9, 0.72, 0.85), (0.35, 4.15, -0.1, 0.95, 0.72, 0.92), (-0.55, 3.85, -0.45, 0.85, 0.7, 0.8)]
    V, F = blob(spheres(balls, 0.1), (-2.4, 1.9, -2.4), (2.4, 5.1, 2.4), 0.13, 100)
    leafy(p, V, F, 2.5, seed=5, y0=2.25, facet=0.4, puffs=24, size=0.72, min_y=2.6, flat=0.5)
    for f in p.faces:                                      # nothing leafy hangs below 2.1 m
        if f.p[:, 1].min() > 1.2 and np.hypot(f.p[:, 0], f.p[:, 2]).max() > 0.9:
            f.p[:, 1] = np.maximum(f.p[:, 1], 2.12)
    spots = [(0.3, 2.5, 1.95), (1.75, 2.75, 0.95), (-1.6, 2.7, 1.0), (0.95, 2.55, -1.6), (-1.75, 2.9, -0.6), (1.9, 3.1, -0.5), (-0.5, 3.35, 1.8), (0.9, 3.7, 1.25)]
    for q in spots:
        m = outermost(p, v3(*q) * (1.35, 1, 1.35)) * (0.95, 1, 0.95) - (0, 0.05, 0)
        c = p.tone(mix("comb", "orange", p.rng.random() * 0.35), 0.06)
        with p.at(*m, ry=p.j(3)):
            p.lathe([(0, -0.17), (0.16, -0.06), (0.14, 0.09), (0, 0.11)], 5, [dim(c, 0.35), c, lit(c, 0.18), dim(c, 0.3)], crease=80)


def flower_head(p, r, n=9, petal=("orange", "sunflower"), disc="wood_dark", back=True):
    """Star of petals around a dark disc; faces local +Z."""
    a, b = C(petal[0]), C(petal[1])
    out = []
    for i in range(2 * n):
        t = TAU * (i + 0.5) / (2 * n)
        q = r * (1 + p.j(0.07)) if i % 2 == 0 else r * 0.74
        out.append(v3(q * math.cos(t), q * math.sin(t), -0.025 if i % 2 == 0 else 0.0))
    for i in range(2 * n):
        q0, q1 = out[i], out[(i + 1) % (2 * n)]
        tip0 = i % 2 == 0
        cf = [mix(a, b, 0.3), lit(b, 0.18) if tip0 else mix(a, b, 0.55), mix(a, b, 0.55) if tip0 else lit(b, 0.18)]
        k = 0.07 if tip0 else -0.07                       # light one side of every petal
        cf = [lit(c, k) if k > 0 else dim(c, -k * 2) for c in cf]
        p.face([(0, 0, 0.055), q0, q1], cf, None, out=(0, 0, 1))
        if back:
            p.face([(0, 0, -0.07), q0, q1], [C("leaf"), *((dim(b, 0.06), mix(a, b, 0.45)) if tip0 else (mix(a, b, 0.45), dim(b, 0.06)))], None, out=(0, 0, -1))
    d = C(disc)
    R = [(r * 0.47, 0.045), (r * 0.36, 0.085), (0, 0.075)]
    K = [dim(d, 0.45), lit(d, 0.12), dim(d, 0.25)]
    m = 7
    g = p.group(crease=50)
    for (r0, z0), (r1, z1), c0, c1 in zip(R, R[1:], K, K[1:]):
        for i in range(m):
            t0, t1 = TAU * i / m, TAU * (i + 1) / m
            p.face([(r0 * math.cos(t0), r0 * math.sin(t0), z0), (r0 * math.cos(t1), r0 * math.sin(t1), z0), (r1 * math.cos(t1), r1 * math.sin(t1), z1), (r1 * math.cos(t0), r1 * math.sin(t0), z1)], [c0, c0, c1, c1], g, out=(0, 0, 1))


def heart(p, o, tip, nn, w, c):
    """One big heart-shaped leaf, folded along the rib. nn: the side that looks at the sky."""
    o, tip = np.array(o, float), np.array(tip, float)
    d = tip - o
    s = unit(np.cross(d, nn))
    n, back = unit(np.cross(s, d) * (1 if np.dot(np.cross(s, d), nn) > 0 else -1)), []
    for k in (1, -1):
        lobe, side = o - d * 0.12 + s * k * w * 0.3 + n * 0.02, o + d * 0.3 + s * k * w * 0.5 - n * 0.045
        a = lit(c, 0.09) if k > 0 else dim(c, 0.07)
        cols = [dim(a, 0.16), a, lit(a, 0.05), lit(a, 0.2)]
        soft = unit(n + s * k * 0.35 + v3(0, 0.45, 0))
        p.face([o, lobe, side, tip], cols, None, out=n, shade=soft)
        back.append((side, dim(a, 0.18)))
    p.face([o, back[0][0], tip, back[1][0]], [dim(c, 0.3), back[0][1], dim(c, 0.1), back[1][1]], None, out=-n, shade=unit(v3(0, 0.45, 0) - n))


def sun_head(p, r, n=8):
    """Cheaper than flower_head and with a green back; faces local +Z."""
    a, b, d = C("orange"), lit("sunflower", 0.04), C("wood_dark")
    rim = []
    for i in range(2 * n):
        t, q = TAU * (i + 0.5) / (2 * n), r * (1 + p.j(0.07)) if i % 2 == 0 else r * 0.7
        rim.append(v3(q * math.cos(t), q * math.sin(t), -0.03 if i % 2 == 0 else 0.0))
    for i in range(2 * n):
        odd = i % 2
        k = lit if odd else (lambda c, v: dim(c, v * 1.6))
        cols = [mix(a, b, 0.25), lit(b, 0.16), mix(a, b, 0.55)] if not odd else [mix(a, b, 0.25), mix(a, b, 0.55), lit(b, 0.16)]
        p.face([(0, 0, 0.05), rim[i], rim[(i + 1) % (2 * n)]], [k(c, 0.07) for c in cols], None, out=(0, 0, 1))
    p.face(rim, [mix(a, b, 0.5) if i % 2 == 0 else C("leaf") for i in range(2 * n)], None, out=(0, 0, -1))
    eye = [v3(r * 0.43 * math.cos(TAU * i / 7), r * 0.43 * math.sin(TAU * i / 7), 0.055) for i in range(7)]
    g = p.group(crease=60)
    for i in range(7):
        p.face([(0, 0, 0.1), eye[i], eye[(i + 1) % 7]], [lit(d, 0.16), dim(d, 0.4), dim(d, 0.4)], g, out=(0, 0, 1))


@piece(37, dust=0.06, reach=0.35, ao=0.5)
def sunflowers(p):
    deep, leaf_, light = mix("leaf_dark", "ink", 0.12), mix(mix("leaf_dark", "leaf", 0.7), "turquoise_dark", 0.12), mix(mix("leaf", "leaf_light", 0.5), "turquoise", 0.1)
    # The dark between the stalks. Nobody in there, as far as the farmer knows.
    k = 9
    xs = [-1.84 + 3.68 * i / k for i in range(k + 1)]
    top = [(0.98 if i in (0, k) else 1.3 if i % 2 else 1.02) + p.j(0.05) for i in range(k + 1)]
    zig = [0.07 * (1 if i % 2 else -1) for i in range(k + 1)]
    for i in range(k):
        q = [(xs[i], 0, zig[i]), (xs[i + 1], 0, zig[i + 1]), (xs[i + 1], top[i + 1], zig[i + 1]), (xs[i], top[i], zig[i])]
        for s in (1, -1):
            p.face(q, [dim(deep, 0.1)] * 2 + [mix(leaf_, light, 0.1)] * 2, None, out=(0, 0, s))
    heads = [(-1.74, 1.33, 0.29, -0.12, 0.08), (-1.24, 1.47, 0.295, 0.16, -0.06), (-0.74, 1.3, 0.3, 0.3, 0.2), (-0.24, 1.46, 0.3, -0.1, 0.0), (0.27, 1.31, 0.29, -0.35, 0.12), (0.77, 1.47, 0.295, 0.12, -0.1), (1.26, 1.29, 0.29, 2.85, 0.1), (1.74, 1.44, 0.29, -0.15, 0.06)]
    for i, (x, y, r, yaw, pitch) in enumerate(heads):
        z, f = (0.1, 1) if abs(yaw) < 2 else (-0.1, -1)
        c = p.tone(mix("leaf_light", "grass_light", 0.3), 0.06)
        a, b = v3(x + p.j(0.1), -0.01, z * 1.1), v3(x, y - 0.02, z * 0.8)
        p.sweep([a, b], ngon(0.032, 3), [dim(c, 0.3), c], tags=[0] * 3, caps=(None, None), up=(0, 0, 1), scale=[1.25, 0.8], crease=80)
        with p.at(x, y, z * 1.5, ry=yaw):
            with p.at(rx=pitch, rz=p.j(0.5)):
                sun_head(p, r)
    spots = [(-1.86, 0.5, -1), (-1.86, 0.98, -1), (1.86, 0.62, 1), (1.86, 1.08, 1)]
    for s, rows in ((1, ((0.47, 7), (0.84, 8), (1.2, 8))), (-1, ((0.48, 7), (0.85, 7), (1.2, 7)))):
        for k, (y, m) in enumerate(rows):
            for i in range(m):
                x = (-1.72 + 0.26 * (k % 2)) + (3.44 - 0.26 * (k % 2) - 0.2 * (k == 2)) * i / (m - 1) + p.j(0.07)
                spots.append((x, y + p.j(0.06), s * 1j))
    for x, y, s in spots:                                  # j: front or back; otherwise one of the ends
        l, out = 0.5 + p.j(0.05), v3(0, 0, s.imag) if isinstance(s, complex) else v3(s, 0, 0)
        o = v3(x, y, 0) + out * ((0.12 + p.j(0.02)) if out[2] else 0)
        sway = np.clip(p.j(0.2), -1.95 - x, 1.95 - x) if out[2] else 0
        tip = o + v3(sway, -l * 0.9, 0 if out[2] else p.j(0.12)) + out * (0.18 + p.j(0.02))
        tip[1] = max(tip[1], 0.02)
        c = p.tone(mix(leaf_, light, np.clip(0.1 + 0.62 * y / 1.2 + p.j(0.2), 0, 1)), 0.07, 0.02)
        heart(p, o, tip, out + v3(0, 0.55, 0), 0.54 + p.j(0.05), c)
    for f in p.faces:
        f.p[:, 0] = np.clip(f.p[:, 0], -2.05, 2.05)


@piece(39, dust=0.25, reach=0.35, dust_h=0.12)
def pumpkin(p):
    c = C("pumpkin")
    n = 18
    prof = [(0.1, 0.0), (0.225, 0.035), (0.298, 0.13), (0.29, 0.22), (0.2, 0.305), (0.07, 0.315), (0.02, 0.285)]
    p.lathe(prof, n, [dim(c, 0.5), dim(c, 0.2), c, lit(c, 0.1), lit(c, 0.24), c, dim(c, 0.3)], crease=75,
            radial=lambda k, i: (1.0 if k % 3 else 0.87 if 0 < i < 5 else 0.95, 0 if k % 3 else -0.012 if i > 3 else 0),
            seg=lambda k: (lambda q: dim(q, 0.16) if k % 3 != 1 else lit(q, 0.06)))
    s = C("leaf_dark")
    p.sweep([(0, 0.28, 0), (0.01, 0.35, 0.0), (0.06, 0.415, 0.02)], ngon(0.035, 5), [s, mix(s, "wood_light", 0.3), C("wood_light")], tags=[0] * 5, caps=(None, "flat"), up=(0, 0, 1), scale=[1.25, 0.8, 0.9], cap_col=lit("wood_light", 0.3))
    for a, l in ((0.6, 0.2), (2.5, 0.16)):
        p.tent((math.sin(a) * 0.05, 0.325, math.cos(a) * 0.05), (math.sin(a) * l, 0.37, math.cos(a) * l), 0.15, C("leaf"), C("leaf_light"))


@piece(41, dust=0.3, reach=0.4)
def woodpile(p):
    rows = [(0.19, [-1.0, -0.6, -0.2, 0.2, 0.6, 1.0]), (0.535, [-0.8, -0.4, 0.0, 0.4, 0.8]), (0.88, [-1.0, -0.6, -0.2, 0.2, 0.6, 1.0])]
    for r_i, (y, xs) in enumerate(rows):
        for x in xs:
            r = 0.2 + p.j(0.012)
            bark = p.tone(mix("wood_dark", "wood_grey", 0.25), 0.1)
            cut = p.tone("wood_light", 0.08)
            d = 0.385 + p.j(0.025)
            dz = p.j(0.02)
            n = 7
            ph = p.rng.random()
            g = p.group(facet=0.5)
            ring = [v3(x + r * math.cos(ph + TAU * k / n) * (1 + p.j(0.05)), y + r * math.sin(ph + TAU * k / n) * (1 + p.j(0.05)), 0) for k in range(n)]
            for k in range(n):
                a, b = ring[k], ring[(k + 1) % n]
                m = (a + b) / 2 - v3(x, y, 0)
                if not (r_i == 0 and m[1] < -0.1):
                    p.face([a + v3(0, 0, -d + dz), b + v3(0, 0, -d + dz), b + v3(0, 0, d + dz), a + v3(0, 0, d + dz)], bark, g, out=m)
                for s in (-1, 1):                         # cut face: light core, darker rings at the bark
                    e = v3(0, 0, s * d + dz)
                    c = v3(x + 0.03, y + 0.02, s * (d + 0.015) + dz)
                    p.face([c, a + e, b + e], [lit(cut, 0.25), dim(cut, 0.22), dim(cut, 0.22)], None, out=(0, 0, s))
    # Wedge stakes keep the ends from rolling off, and close the row above the gaps.
    dark = dim("wood_dark", 0.6)
    p.face([(-1.15, 0, 0.3), (1.15, 0, 0.3), (1.15, 1.0, 0.3), (-1.15, 1.0, 0.3)], dark, None, out=(0, 0, 1))
    p.face([(-1.15, 0, -0.3), (1.15, 0, -0.3), (1.15, 1.0, -0.3), (-1.15, 1.0, -0.3)], dark, None, out=(0, 0, -1))
    for x in (-1.16, 1.16):
        for z in (-0.2, 0.2):
            p.sweep([(x, 0, z), (x * 1.01, 0.62, z)], [(-0.035, -0.04), (0.035, -0.04), (0.035, 0.04), (-0.035, 0.04)], p.tone(OLD, 0.05), up=(0, 0, 1), caps=(None, "flat"))


# ------------------------------------------------------------------ small decoration
@piece(51, dust=0, ao=0.3)
def grassTuft(p):
    for i in range(8):
        a = i * 2.4
        r = 0.05 + 0.04 * (i % 3)
        h = 0.3 - 0.035 * (i % 4)
        c = p.tone(mix("grass", "grass_light", 0.3 * (i % 3)), 0.05, 0.01)
        lean = 0.5 + 0.35 * (i % 3)
        p.tent((math.sin(a) * r, 0, math.cos(a) * r), (math.sin(a) * (r + lean * 0.17), h, math.cos(a) * (r + lean * 0.17)), 0.085, mix(c, "grass_dark", 0.75), lit(c, 0.16))


@piece(53, dust=0, ao=0.3)
def flower(p):
    p.log((0, 0, 0), (0.02, 0.27, 0.01), 0.012, 0.009, C("leaf"), n=3, caps=(None, None))
    with p.at(0.02, 0.28, 0.02, rx=-0.75):
        for i in range(6):
            t0, t1 = TAU * i / 6, TAU * (i + 1) / 6
            m = (t0 + t1) / 2
            a, b = v3(math.cos(t0) * 0.045, math.sin(t0) * 0.045, 0), v3(math.cos(t1) * 0.045, math.sin(t1) * 0.045, 0)
            tips = [v3(math.cos(m + e) * 0.1, math.sin(m + e) * 0.1, -0.012) for e in (-0.3, 0.3)]
            for s in (1, -1):
                p.face([a, *tips, b], [dim("white", 0.14), lit("white", 0.2), lit("white", 0.2), dim("white", 0.14)], None, out=(0, 0, s), shade=v3(0, 0.5, 1))
        for i in range(5):
            t0, t1 = TAU * i / 5, TAU * (i + 1) / 5
            p.face([(0, 0, 0.03), (math.cos(t0) * 0.045, math.sin(t0) * 0.045, 0), (math.cos(t1) * 0.045, math.sin(t1) * 0.045, 0)], [lit("sunflower", 0.2), C("orange"), C("orange")], None, out=(0, 0, 1))
    p.tent((0, 0.03, 0), (0.1, 0.14, 0.02), 0.05, C("leaf"), C("leaf_light"))
    p.tent((0, 0.05, 0), (-0.08, 0.13, 0.05), 0.045, C("leaf"), C("leaf_light"))


@piece(55, dust=0, ao=0.35)
def reed(p):
    for i, (a, h, l) in enumerate(((0.2, 1.0, 0.25), (1.9, 0.8, 0.32), (3.3, 1.12, 0.2), (4.6, 0.7, 0.34), (5.5, 0.92, 0.15))):
        c = p.tone(mix("leaf", "turquoise_dark", 0.15), 0.08)
        b = v3(math.sin(a) * 0.07, 0, math.cos(a) * 0.07)
        p.tent(b, b + v3(math.sin(a) * l, h, math.cos(a) * l), 0.06, dim(c, 0.3), lit(c, 0.3))
    for x, z, h, t in ((0.03, 0.02, 1.16, 0.05), (-0.08, -0.05, 0.94, -0.1)):
        top = v3(x + t, h, z + 0.02)
        p.log((x, 0, z), top, 0.013, 0.01, C("leaf"), n=3, caps=(None, None))
        d = unit(top - v3(x, 0, z))
        p.log(top - d * 0.06, top + d * 0.16, 0.036, 0.03, C("wood_dark"), n=5, caps=("flat", "flat"), ends=lit("wood_dark", 0.15))


@piece(57, dust=0, ao=0, grain=0.03)
def lilypad(p):
    g = mix("leaf", "turquoise", 0.25)
    n = 9
    ang = [0.28 + (TAU - 0.56) * i / n for i in range(n + 1)]
    rim = [v3(math.sin(a) * 0.3 * (1 + p.j(0.04)), 0.03, math.cos(a) * 0.3 * (1 + p.j(0.04))) for a in ang]
    for i in range(n):
        k = 0.1 if i % 2 else 0.0
        p.face([(0, 0.018, 0.03), rim[i], rim[i + 1]], [lit("leaf_light", 0.15), lit(g, k), lit(g, k)], None, out=(0, 1, 0))
        p.face([rim[i], rim[i + 1], rim[i + 1] * v3(0.93, 0, 0.93), rim[i] * v3(0.93, 0, 0.93)], [lit(g, 0.25)] * 2 + [dim(g, 0.3)] * 2, None, out=rim[i])


@piece(59, dust=0.25, dust_h=0.1, ao=0.4)
def stone(p):
    c = C("stone")
    V, F = blob(lambda x, y, z: np.sqrt((x / 0.3) ** 2 + (y / 0.24) ** 2 + (z / 0.22) ** 2) * 0.22 - 0.22 + 0.025 * np.sin(x * 9 + 1) * np.sin(z * 11) + 0.02 * np.sin(y * 13 + x * 6),
                (-0.42, -0.1, -0.35), (0.42, 0.3, 0.35), 0.03, 44)
    F = [f for f in F if V[list(f)][:, 1].max() > 0.015]
    p.raw(V, F, lambda q, n: lit(c, 0.25 * max(0, n[1])) if n[1] > 0 else dim(c, 0.2), facet=0.6)


@piece(61, dust=0, reach=2.0, ao=0.5)
def hillTree(p):
    V, F = blob(spheres([(0, 3.1, 0, 1.6, 1.5, 1.5), (0.35, 4.6, 0.1, 1.05, 1.1, 1.05), (-0.85, 2.5, 0.3, 1.1, 0.95, 1.1)], 0.3), (-2.6, 1.0, -2.3), (2.4, 6.2, 2.3), 0.22, 44)
    leafy(p, V, F, 4.2, y0=1.4, facet=0.35, seed=4)
    p.log((0, 0, 0), (0.05, 2.2, 0), 0.24, 0.17, C("wood_dark"), n=4, caps=(None, None))


# ------------------------------------------------------------------ gate and scarecrow
@piece(65, dust=0.3, reach=0.7, dust_h=0.6)
def gate(p):
    w = C("wood")
    for s in (-1, 1):
        c = p.tone(w, 0.05)
        p.sweep([(s * 2.9, 0, 0), (s * 2.91, 1.9, 0.0), (s * 2.9, 4.0, 0)], rect(0.35, 0.34, 0.05), [dim(c, 0.18), lit(c, 0.04), c], up=(0, 0, 1), caps=(None, None))
        p.box((s * 2.9, 0.13, 0), (0.43, 0.26, 0.42), 0.05, C("stone"), omit="yY")
        b = p.tone(w, 0.05)                                # knee brace outside the sign
        board(p, (s * 3.0, 3.35, 0), (s * 3.42, 4.02, 0), 0.13, 0.13, b, caps=(None, None), skip=())
    c = lit(w, 0.05)
    p.sweep([(-3.55, 4.1, 0), (0.1, 4.15, 0), (3.55, 4.1, 0)], rect(0.3, 0.28, 0.045), [dim(c, 0.05), c, dim(c, 0.05)], cap_col=lit("wood_light", 0.25), caps=("flat", "flat"))
    # Sign: four flush boards, front exactly at z = 0.14 so the client can paint on them.
    X, y0, H = 2.3, 3.25 - 0.625, 1.25
    hs = [0.3, 0.33, 0.31, 0.31]
    for i, h in enumerate(hs):
        g = p.group()
        c = p.tone("cream", 0.045, 0.01)
        y1, bv = y0 + h, 0.009
        x0, x1 = -X, X
        xs = [x0, -0.8, 0.85, x1]
        for a, b in zip(xs, xs[1:]):
            ca, cb = (dim(c, 0.07) if abs(q) > 2 else lit(c, 0.05) for q in (a, b))
            p.face([(a, y0 + bv, 0.14), (b, y0 + bv, 0.14), (b, y1 - bv, 0.14), (a, y1 - bv, 0.14)], [ca, cb, cb, ca], g, out=(0, 0, 1))
        for ya, yb in ((y0 + bv, y0), (y1 - bv, y1)):
            p.face([(x0, ya, 0.14), (x1, ya, 0.14), (x1, yb, 0.128), (x0, yb, 0.128)], dim(c, 0.5), None, out=(0, 0, 1))
        cb = p.tone("wood", 0.09)
        p.face([(x0, y0, 0.04), (x1, y0, 0.04), (x1, y1, 0.04), (x0, y1, 0.04)], [cb, cb, lit(cb, 0.1), lit(cb, 0.1)], None, out=(0, 0, -1))
        y0 = y1
    f = C("barn_red")
    for y in (3.25 - 0.625 - 0.065, 3.25 + 0.625 + 0.065):
        p.box((0, y, 0.095), (4.84, 0.14, 0.15), 0.022, p.tone(f, 0.04))
    for s in (-1, 1):
        p.box((s * 2.36, 3.25, 0.095), (0.13, 1.25, 0.15), 0.022, p.tone(f, 0.04), omit="yY")
        strip(p, (s * 1.7, 3.80, 0.178), (s * 1.7, 4.02, 0.178), (0, 0, 1), 0.11, 0.012, C("metal_dark"))    # iron straps
    # The farm's clock. It is always three.
    with p.at(0, 4.62, 0.0):
        p.box((0, -0.36, 0), (0.5, 0.16, 0.24), 0.03, C("wood"), omit="y")
        n = 11
        for s in (1, -1):
            for i in range(n):
                t0, t1 = TAU * i / n, TAU * (i + 1) / n
                a, b = v3(math.cos(t0), math.sin(t0), 0), v3(math.cos(t1), math.sin(t1), 0)
                z = v3(0, 0, 0.1 * s)
                o = a + b
                if s > 0:
                    p.face([a * 0.38 - z, b * 0.38 - z, b * 0.38 + z, a * 0.38 + z], C("turquoise"), None, out=o)
                p.face([a * 0.38 + z, b * 0.38 + z, b * 0.31 + z * 1.25, a * 0.31 + z * 1.25], [C("turquoise")] * 2 + [lit("turquoise", 0.35)] * 2, None, out=(0, 0, s))
                p.face([a * 0.31 + z * 1.1, b * 0.31 + z * 1.1, (0, 0, z[2] * 1.1)], [C("white"), C("white"), lit("white", 0.3)], None, out=(0, 0, s))
        for s in (1, -1):
            k = s * 0.118
            for a, l, w_ in ((0.0, 0.17, 0.045), (math.pi / 2, 0.25, 0.034)):
                d, q = v3(math.cos(a) * (s if a == 0 else 1), math.sin(a), 0), v3(-math.sin(a), math.cos(a), 0)
                with p.effects(ghost=True):
                    p.face([v3(0, 0, k) - d * 0.04 - q * w_ / 2, v3(0, 0, k) - d * 0.04 + q * w_ / 2, v3(0, 0, k) + d * l], C("ink"), None, out=(0, 0, s))
                    for i in range(4):
                        e, h = v3(math.cos(i * TAU / 4), math.sin(i * TAU / 4), 0), v3(-math.sin(i * TAU / 4), math.cos(i * TAU / 4), 0)
                        if a == 0:
                            p.face([v3(0, 0, k) + e * 0.235 - h * 0.014, v3(0, 0, k) + e * 0.235 + h * 0.014, v3(0, 0, k) + e * 0.285 + h * 0.014, v3(0, 0, k) + e * 0.285 - h * 0.014], C("ink"), None, out=(0, 0, s))


def bucket_head(p, r, h, col="metal"):
    """Upside-down pail with a painted face looking along +Z. Origin: the chin."""
    m = C(col)
    p.lathe([(r * 0.9, h * 0.06), (r * 1.06, 0), (r * 1.06, h * 0.1), (r * 0.99, h * 0.11), (r * 0.82, h * 0.93), (r * 0.74, h), (r * 0.66, h * 0.965), (0, h * 0.965)], 10,
            [dim(m, 0.6), lit(m, 0.1), (lit(m, 0.3), lit(m, 0.45)), m, lit(m, 0.12), (lit(m, 0.35), dim(m, 0.1)), dim(m, 0.15), lit(m, 0.05)], phase=TAU / 20, crease=42)
    k = C("ink")
    with p.effects(ghost=True, ao=0, grain=0):
        for x, y, w, e in ((-0.37, 0.56, 0.1, 0.085), (0.37, 0.56, 0.1, 0.085), (0.0, 0.29, 0.34, 0.03)):   # two small serious eyes, one flat mouth
            z = math.sqrt(max(0, 0.93 - x * x)) * r * (1.0 - 0.15 * y) + 0.012
            c = v3(x * r, y * h, z)
            s = unit(v3(1, 0, -x * 0.9))
            u = v3(0, 1, -0.1)
            n = 6 if w < 0.2 else 4
            ph = 0 if n == 6 else TAU / 8
            sx, sy = (w * r, e * h) if n == 6 else (w * r * 1.4, e * h * 1.4)
            p.face([c + s * sx * math.cos(ph + TAU * i / n) + u * sy * math.sin(ph + TAU * i / n) for i in range(n)], k, None, out=(x, 0, 1))


def sleeve(p, a, b, r0, r1, col, n=5):
    """Arm of a shirt in two plaid tones, open cuff."""
    a, b = np.array(a, float), np.array(b, float)
    d = b - a
    c2 = mix(col, "ink", 0.45)
    pts = [a, a + d * 0.35, a + d * 0.5, a + d * 0.85, b]
    for i in range(4):
        r = lambda t: r0 + (r1 - r0) * t
        ts = (0, 0.35, 0.5, 0.85, 1)
        p.log(pts[i], pts[i + 1], r(ts[i]), r(ts[i + 1]), C(col) if i % 2 == 0 else c2, n=n, caps=(None, "flat" if i == 3 else None), ends=dim(col, 0.6))


@piece(67, dust=0.3, reach=0.5)
def scarecrow(p):
    w = mix("wood", "wood_grey", 0.4)
    p.sweep([(0, 0, 0), (0.01, 0.95, 0), (0, 1.66, 0)], rect(0.095, 0.095, 0.02), [dim(w, 0.15), w, w], up=(0, 0, 1), caps=(None, None))
    p.log((-0.9, 1.38, 0), (0.9, 1.43, 0), 0.032, 0.03, w, n=5)
    red, dk = C("plaid"), mix("plaid", "ink", 0.5)
    rings = [(0.235, 0.80), (0.2, 0.98), (0.185, 1.04), (0.165, 1.2), (0.17, 1.26), (0.185, 1.4), (0.12, 1.53), (0.05, 1.56)]
    n = 8
    fold = [0.06 if k % 2 else -0.05 for k in range(n)]
    with p.at(s=(1, 1, 0.68)):
        p.lathe(rings, n, [dim(red, 0.25), (red, dk), (dk, red), (red, dk), (dk, red), red, dim(red, 0.1), dim(red, 0.4)], crease=60,
                radial=lambda k, i: (1 + fold[k] * (1 if i < 2 else 0.4), -0.05 if i == 0 and k % 2 else 0),
                seg=lambda k: (lambda c: mix(c, "ink", 0.28) if k % 3 == 0 else c))
    p.face([(0.02, 1.08, 0.135), (0.11, 1.06, 0.128), (0.12, 1.16, 0.125), (0.03, 1.18, 0.132)], C("denim"), None, out=(0, 0, 1))
    for s in (-1, 1):
        sleeve(p, (s * 0.1, 1.45, 0), (s * 0.7, 1.40 + s * 0.02, 0), 0.085, 0.062, "plaid")
        for i in range(5):                                 # straw hands
            a = i * 1.26
            p.tent((s * 0.69, 1.40 + s * 0.02, 0), (s * (0.84 + 0.03 * (i % 2)), 1.37 + s * 0.02 + 0.08 * math.sin(a), 0.08 * math.cos(a)), 0.05, C("straw"))
    for i in range(5):
        a = TAU * i / 5
        p.tent((0.04 * math.sin(a), 1.60, 0.04 * math.cos(a)), (0.15 * math.sin(a), 1.50, 0.13 * math.cos(a)), 0.07, C("straw"))
    for i in range(4):
        a = TAU * (i + 0.5) / 4
        p.tent((0.08 * math.sin(a), 0.9, 0.06 * math.cos(a)), (0.13 * math.sin(a), 0.68 + 0.03 * i, 0.1 * math.cos(a)), 0.07, C("hay"))
    with p.at(0.0, 1.575, 0.02, rz=-0.14, rx=0.1):
        bucket_head(p, 0.165, 0.36)
    # A crow. It has read the manual.
    with p.at(0.52, 1.44, 0.0, ry=-0.5):
        k, kl = C("ink"), mix("ink", "denim", 0.35)
        p.lathe([(0, 0.0), (0.05, 0.02), (0.064, 0.08), (0.038, 0.145), (0.047, 0.19), (0, 0.23)], 5, [k, k, kl, k, kl, kl], crease=90)
        p.tent((0, 0.06, -0.03), (0, -0.02, -0.2), 0.08, k, kl)
        p.tent((0, 0.19, 0.025), (0, 0.165, 0.14), 0.045, C("horn"), C("metal_dark"))
        for s in (-1, 1):
            p.face([(s * 0.037, 0.205, 0.012), (s * 0.036, 0.19, 0.012), (s * 0.033, 0.198, 0.026)], C("white"), None, out=(s, 0, 0.2))


# ------------------------------------------------------------------ hen house
def window(p, c, u, n, w, h, glass="turquoise_dark", frame="cream", cross=True, t=0.05, sill=True):
    """Painted window on a wall: dark glass, frame, mullions."""
    c, u, n = (np.array(a, float) for a in (c, u, n))
    y = v3(0, 1, 0)
    g0, g1 = dim(glass, 0.55), mix(glass, "ink", 0.35)
    q = c + n * 0.012
    with p.effects(ao=0.3, dust=0):
        p.face([q - u * w / 2 - y * h / 2, q + u * w / 2 - y * h / 2, q + u * w / 2 + y * h / 2, q - u * w / 2 + y * h / 2], [g0, g0, g1, lit(g1, 0.2)], None, out=n)
    f = C(frame)
    for s in (-1, 1):
        strip(p, c + u * s * (w / 2 + 0.035) - y * h / 2, c + u * s * (w / 2 + 0.035) + y * h / 2, n, 0.1, t, p.tone(f, 0.03, 0.01))
    strip(p, c + y * (h / 2 + 0.03) - u * (w / 2 + 0.09), c + y * (h / 2 + 0.03) + u * (w / 2 + 0.09), n, 0.11, t * 1.15, p.tone(f, 0.03, 0.01))
    strip(p, c - y * (h / 2 + 0.03) - u * (w / 2 + 0.11), c - y * (h / 2 + 0.03) + u * (w / 2 + 0.11), n, 0.1, t * (1.7 if sill else 1.1), p.tone(f, 0.03, 0.01))
    if cross:
        strip(p, c - y * h / 2, c + y * h / 2, n, 0.045, t * 0.6, f, bevel=0.01)
        strip(p, c - u * w / 2, c + u * w / 2, n, 0.045, t * 0.6, f, bevel=0.01)


@piece(69, dust=0.3, reach=0.8, dust_h=0.4)
def coop(p):
    wl, trim = C("turquoise_light"), C("cream")
    X, Z0, Z1, Y0, Y1, YR, ZR = 1.5, -1.12, 0.84, 0.36, 1.74, 2.5, -0.14
    prof = lambda z: Y1 + (YR - Y1) * (1 - abs(z - ZR) / (Z1 - ZR))
    wall(p, (-X, 0, Z1), (1, 0, 0), (0, 0, 1), 2 * X, Y1, wl, w=0.5, foot=Y0, splits=())
    wall(p, (X, 0, Z0), (-1, 0, 0), (0, 0, -1), 2 * X, Y1, wl, w=0.6, foot=Y0, splits=())
    wall(p, (X, 0, Z1), (0, 0, -1), (1, 0, 0), Z1 - Z0, lambda s: prof(Z1 - s), wl, w=0.6, foot=Y0, splits=(), breaks=(Z1 - ZR,))
    wall(p, (-X, 0, Z0), (0, 0, 1), (-1, 0, 0), Z1 - Z0, lambda s: prof(Z0 + s), wl, w=0.6, foot=Y0, splits=(), breaks=(ZR - Z0,))
    # Floor beam, legs and the dark crawl space (solid to the eye, as in the collision data).
    d = dim("wood_dark", 0.55)
    for a, b, n in (((-1.44, 0.78), (1.44, 0.78), (0, 0, 1)), ((-1.44, -1.06), (1.44, -1.06), (0, 0, -1)), ((1.44, 0.78), (1.44, -1.06), (1, 0, 0)), ((-1.44, 0.78), (-1.44, -1.06), (-1, 0, 0))):
        p.face([(a[0], 0, a[1]), (b[0], 0, b[1]), (b[0], Y0, b[1]), (a[0], Y0, a[1])], d, None, out=n)
    w = C("wood")
    for (x0, z0), (x1, z1), n in (((-1.56, Z1), (1.56, Z1), (0, 0, 1)), ((1.56, Z0), (-1.56, Z0), (0, 0, -1)), ((X, Z1), (X, Z0), (1, 0, 0)), ((-X, Z0), (-X, Z1), (-1, 0, 0))):
        strip(p, (x0, Y0 + 0.01, z0), (x1, Y0 + 0.01, z1), n, 0.14, 0.05, p.tone(w, 0.06))
    for x in (-1.42, 1.42):
        for z in (Z0 + 0.06, Z1 - 0.06):
            p.sweep([(x * 1.02, 0, z * 1.03), (x, Y0, z)], [(-0.07, -0.07), (0.07, -0.07), (0.07, 0.07), (-0.07, 0.07)], [dim(w, 0.2), w], up=(0, 0, 1), caps=(None, None))
    for x in (-X, X):                                      # cream corner boards and gable edges
        strip(p, (x - np.sign(x) * 0.05, Y0, Z1), (x - np.sign(x) * 0.05, Y1, Z1), (0, 0, 1), 0.11, 0.03, trim)
    # Roof
    for s, z in ((1, Z1 + 0.30), (-1, Z0 - 0.17)):
        y = prof(ZR + s * (Z1 - ZR)) - 0.16 * (1 if s > 0 else 0.84)
        ze = z if s > 0 else z
        up = v3(0, 2.58 - y, ZR - ze)
        n = unit(np.cross(up, (1, 0, 0)) * (1 if s < 0 else -1))
        n = n if n[1] > 0 else -n
        courses(p, (-1.68, y, ze), (3.36, 0, 0), up, n, 3, 4 if s > 0 else 2, "roof_shade", thick=0.055)
        p.face([(-1.66, y - 0.01, ze), (1.66, y - 0.01, ze), (1.66, 2.55, ZR), (-1.66, 2.55, ZR)], dim("wood", 0.4), None, out=-n)
        for x in (-1.69, 1.69):
            strip(p, (x, y - 0.03, ze), (x, 2.55, ZR), (np.sign(x), 0, 0), 0.13, 0.02, trim)
    board(p, (-1.72, 2.58, ZR), (1.72, 2.58, ZR), 0.17, 0.14, lit("roof_shade", 0.1), skip=(0,))
    # Hatch: dark doorway, sliding door stuck half open.
    hx, hw, hh = 0.95, 0.46, 0.62
    q = Y0 + 0.07
    p.face([(hx - hw / 2, q, Z1 + 0.02), (hx + hw / 2, q, Z1 + 0.02), (hx + hw / 2, q + hh, Z1 + 0.02), (hx - hw / 2, q + hh, Z1 + 0.02)], [dim("ink", 0.2)] * 2 + [C("ink")] * 2, None, out=(0, 0, 1))
    for s in (-1, 1):
        strip(p, (hx + s * (hw / 2 + 0.05), q, Z1), (hx + s * (hw / 2 + 0.05), q + hh + 0.34, Z1), (0, 0, 1), 0.1, 0.055, trim)
    strip(p, (hx - hw / 2 - 0.13, q + hh + 0.33, Z1), (hx + hw / 2 + 0.13, q + hh + 0.33, Z1), (0, 0, 1), 0.1, 0.065, trim)
    strip(p, (hx, q + hh - 0.14, Z1), (hx + 0.012, q + hh + 0.28, Z1), (0, 0, 1), hw, 0.035, C("barn_red"))
    window(p, (-0.62, 1.16, Z1), (1, 0, 0), (0, 0, 1), 0.72, 0.42)
    window(p, (X, 1.75, ZR), (0, 0, -1), (1, 0, 0), 0.34, 0.3, cross=False, sill=False)
    # Landing and ramp run along the front so the whole footprint is really there.
    c = p.tone(w, 0.05)
    p.box((0.98, Y0 + 0.03, 1.02), (1.02, 0.07, 0.34), 0.016, c, omit="zy")
    for x in (0.55, 1.4):
        p.sweep([(x, 0, 1.12), (x, Y0, 1.12)], [(-0.045, -0.045), (0.045, -0.045), (0.045, 0.045), (-0.045, 0.045)], dim(c, 0.15), up=(0, 0, 1), caps=(None, None))
    p.face([(0.5, 0, 1.03), (1.46, 0, 1.03), (1.46, Y0, 1.03), (0.5, Y0, 1.03)], d, None, out=(0, 0, 1))
    a, b = v3(-1.5, 0.03, 1.02), v3(0.5, Y0 + 0.05, 1.02)
    board(p, a, b, 0.34, 0.045, lit(c, 0.06), bevel=0.012, skip=(0,))
    for i in range(5):
        m = a + (b - a) * (i + 0.7) / 5.6 + v3(0, 0.036, 0)
        t = unit(b - a) * 0.026                            # cleats
        z = v3(0, 0, 0.145)
        p.face([m - t - z, m - t + z, m + t + z, m + t - z], lit("wood_light", 0.3), None, out=(0, 1, 0))
    p.face([a + v3(0, -0.03, 0.15), b + v3(0, -0.03, 0.15), (0.5, 0, 1.17)], d, None, out=(0, 0, 1))


# ------------------------------------------------------------------ barn
def barn_roof(z):
    a = abs(z)
    return 5.95 + (3.42 - 5.95) * (a - 3.45) / 1.5 if a > 3.45 else 7.42 + (5.95 - 7.42) * a / 3.45


@piece(71, dust=0.34, dust_h=0.55, reach=1.3, ao=0.55, rays=40)
def barn(p):
    red, trim, inn = C("barn_red"), C("cream"), mix("wood", "wood_dark", 0.45)
    X, Z, H = 5.93, 4.93, 3.4
    xi, zi = 5.71, 4.71
    DZ, DH = 1.5, 3.05                                     # east door
    NX, NH = 1.2, 2.75                                     # north door
    P = lambda *a: np.array(a, float)
    inside = dict(reach=6.0, ao=0.95, grain=0.8)

    # Lower walls, outside
    wall(p, (X, 0, Z), (0, 0, -1), (1, 0, 0), 2 * Z, H, red, w=0.56, holes=[(Z - DZ, Z + DZ, 0, DH)], splits=(0.6,))
    wall(p, (-X, 0, -Z), (0, 0, 1), (-1, 0, 0), 2 * Z, H, red, w=0.66, splits=(0.6,))
    wall(p, (-X, 0, Z), (1, 0, 0), (0, 0, 1), 2 * X, H, red, w=0.64, splits=(0.6,))
    wall(p, (X, 0, -Z), (-1, 0, 0), (0, 0, -1), 2 * X, H, red, w=0.6, holes=[(X - NX, X + NX, 0, NH)], splits=(0.6,))
    # Lower walls, inside
    with p.effects(**inside):
        kw = dict(plain=True, splits=(1.2,), w=0.66, tone=(0.085, 0.02))
        wall(p, (xi, 0, -zi), (0, 0, 1), (-1, 0, 0), 2 * zi, H, inn, holes=[(zi - DZ, zi + DZ, 0, DH)], **kw)
        wall(p, (-xi, 0, zi), (0, 0, -1), (1, 0, 0), 2 * zi, H, inn, **kw)
        wall(p, (xi, 0, zi), (-1, 0, 0), (0, 0, -1), 2 * xi, H, inn, **kw)
        wall(p, (-xi, 0, -zi), (1, 0, 0), (0, 0, 1), 2 * xi, H, inn, holes=[(xi - NX, xi + NX, 0, NH)], **kw)

    # Gables: single boards with real gaps, so the afternoon gets in.
    for s in (1, -1):
        cuts = [-4.9, -4.25, -3.45, -2.85, -2.25, -1.55, -0.78, -0.26, 0.26, 0.78, 1.55, 2.25, 2.85, 3.45, 4.25, 4.9]
        gaps = {-2.25: 0.05, -1.55: 0.035, 1.55: 0.06, 2.85: 0.045, -3.45: 0.03, 0.26: 0.045} if s < 0 else {-2.25: 0.045, 2.25: 0.06, 2.85: 0.03, -2.85: 0.035}
        for a, b in zip(cuts, cuts[1:]):
            za, zb = a + gaps.get(a, 0) / 2, b - gaps.get(b, 0) / 2
            hatch = s > 0 and -0.79 < (a + b) / 2 < 0.79
            c, ci = p.tone(red, 0.08, 0.02), p.tone(inn, 0.1, 0.025)
            d = p.j(0.014)
            for y0, y1 in ((H, 4.25), (5.75, None)) if hatch else ((H, None),):
                ta, tb = (y1, y1) if y1 else (barn_roof(za) - 0.02, barn_roof(zb) - 0.02)
                g = p.group()
                k = 0.022
                fa, fb = X + d, X - 0.03
                p.face([(s * fa, y0, za + k), (s * fa, y0, zb - k), (s * fa, tb, zb - k), (s * fa, ta, za + k)], [c, c, lit(c, 0.04), lit(c, 0.04)], g, out=(s, 0, 0))
                for zc, zd, t in ((za + k, za, ta), (zb - k, zb, tb)):
                    p.face([(s * fa, y0, zc), (s * fb, y0, zd), (s * fb, t, zd), (s * fa, t, zc)], lit(c, 0.22), g, 0.03, out=(s, 0, 0))
                with p.effects(**inside):
                    p.face([(s * (X - 0.07), y0, za), (s * (X - 0.07), y0, zb), (s * (X - 0.07), tb, zb), (s * (X - 0.07), ta, za)], ci, None, out=(-s, 0, 0))
        with p.effects(**inside):                          # top plate covers the step between thick wall and thin gable
            p.face([(s * xi, H, -4.75), (s * xi, H, 4.75), (s * (X - 0.06), H, 4.75), (s * (X - 0.06), H, -4.75)], lit(inn, 0.1), None, out=(0, 1, 0))

    # Roof: red courses, cream bargeboards
    R = 6.28
    rr = mix("roof_red", "roof_shade", 0.45)
    for s in (-1, 1):
        for (z0, y0), (z1, y1), rows in (((5.34, 3.05), (3.5, 6.03), 4), ((3.56, 5.99), (0.0, 7.53), 4)):
            up = P(0, y1 - y0, s * (z1 - z0))
            n = unit(P(0, z0 - z1, s * (y1 - y0)))
            courses(p, (-R, y0, s * z0), (2 * R, 0, 0), up, n, rows, 7, rr, thick=0.085, tone=0.085, wob=0.05)
            with p.effects(**inside):
                m = 6
                for i in range(m):                         # underside boards
                    a, b = -R + 2 * R * i / m, -R + 2 * R * (i + 1) / m
                    q = -n * 0.03
                    p.face([P(a, y0, s * z0) + q, P(b, y0, s * z0) + q, P(b, y1, s * z1) + q, P(a, y1, s * z1) + q], p.tone(dim(inn, 0.1), 0.1), None, out=-n)
            for x in (-1, 1):
                e0, e1 = P(x * (R + 0.01), y0 - 0.02, s * z0) - n * 0.06, P(x * (R + 0.01), y1 - 0.02, s * z1) - n * 0.06
                strip(p, e0, e1, (x, 0, 0), 0.27, 0.05, p.tone(trim, 0.03, 0.01), bevel=0.025)
                i = P(x * 0.06, 0, 0)
                p.face([e0 - n * 0.13, e1 - n * 0.13, e1 - n * 0.13 - i, e0 - n * 0.13 - i], dim(trim, 0.3), None, out=-n)
                p.face([e0 - n * 0.13 - i, e1 - n * 0.13 - i, e1 - i, e0 - i], dim(trim, 0.45), None, out=(-x, 0, 0))
        strip(p, (-R, 3.0, s * 5.34), (R, 3.0, s * 5.34), (0, 0, s), 0.17, 0.03, p.tone(trim, 0.03, 0.01))
        p.face([(-R, 2.915, s * 5.335), (R, 2.915, s * 5.335), (R, 3.09, s * 5.335), (-R, 3.09, s * 5.335)], dim(trim, 0.45), None, out=(0, 0, -s))
    board(p, (-R - 0.05, 7.545, 0), (R + 0.05, 7.545, 0), 0.34, 0.2, lit(rr, 0.12), bevel=0.04, skip=(0,))

    # Corner boards, belts, door frames
    for x in (-1, 1):
        for z in (-1, 1):
            strip(p, (x * X, 0, z * (Z - 0.11)), (x * X, H, z * (Z - 0.11)), (x, 0, 0), 0.24, 0.05, p.tone(trim, 0.03, 0.01))
            strip(p, (x * (X - 0.09), 0, z * Z), (x * (X - 0.09), H, z * Z), (0, 0, z), 0.24, 0.05, p.tone(trim, 0.03, 0.01))
        strip(p, (x * X, H, -Z), (x * X, H, Z), (x, 0, 0), 0.2, 0.06, p.tone(trim, 0.03, 0.01))
    for z in (-1, 1):
        p.box((5.825, DH / 2, z * (DZ + 0.09)), (0.31, DH, 0.2), 0.025, p.tone(trim, 0.03, 0.01), omit="yY" + ("Z" if z > 0 else "z"))
    p.box((5.835, DH + 0.08, 0), (0.36, 0.26, 2 * DZ + 0.66), 0.03, p.tone(trim, 0.03, 0.01))
    for x in (-1, 1):
        p.box((x * (NX + 0.09), NH / 2, -4.825), (0.2, NH, 0.31), 0.025, p.tone(trim, 0.03, 0.01), omit="yY" + ("X" if x > 0 else "x"))
    p.box((0, NH + 0.08, -4.835), (2 * NX + 0.66, 0.26, 0.36), 0.03, p.tone(trim, 0.03, 0.01))

    def leaf_door(c, u, n, w, h):
        """Open door folded flat against the wall, battens and a cross."""
        c, u, n = P(*c), P(*u), P(*n)
        y = P(0, 1, 0)
        for i in range(3):
            q = c + u * (i - 1) * w / 3
            strip(p, q + y * 0.05, q + y * h, n, w / 3, 0.05 + p.j(0.006), p.tone(dim(red, 0.18), 0.07), bevel=0.02)
        q = c + n * 0.045
        a, b = w / 2 - 0.09, 0.15
        for x0, y0, x1, y1, ww in ((-a, 0.05, -a, h, 0.17), (a, 0.05, a, h, 0.17), (-a, b, a, b, 0.19), (-a, h - 0.09, a, h - 0.09, 0.18), (-a, h * 0.52, a, h * 0.52, 0.17),
                                   (-a + 0.08, b + 0.1, a - 0.08, h * 0.52 - 0.09, 0.14), (-a + 0.08, h - 0.2, a - 0.08, h * 0.52 + 0.09, 0.14)):
            strip(p, q + u * x0 + y * y0, q + u * x1 + y * y1, n, ww, 0.03 if ww > 0.15 else 0.022, p.tone(trim, 0.035, 0.01))
    for z in (-1, 1):
        leaf_door((X, 0, z * 2.5), (0, 0, z), (1, 0, 0), 1.5, 2.95)
    for x in (-1, 1):
        leaf_door((x * 2.02, 0, -Z), (x, 0, 0), (0, 0, -1), 1.2, 2.65)

    # Loft hatch with hay leaking out, hoist beam above
    for z in (-1, 1):
        p.box((X, 5.0, z * 0.82), (0.16, 1.5, 0.15), 0.025, trim, omit="yYx")
        q = P(X, 4.28, z * 1.28)
        strip(p, q, q + P(0, 1.44, 0), (1, 0, 0), 0.7, 0.045, p.tone(dim(red, 0.15), 0.05), bevel=0.02)
        for a, b in ((P(0, 0.05, -0.3), P(0, 0.05, 0.3)), (P(0, 1.39, -0.3), P(0, 1.39, 0.3)), (P(0, 0.12, -0.27 * z), P(0, 1.32, 0.27 * z))):
            strip(p, q + a + P(0.04, 0, 0), q + b + P(0.04, 0, 0), (1, 0, 0), 0.13, 0.025, trim)
    p.box((X + 0.02, 4.2, 0), (0.24, 0.16, 1.95), 0.025, trim)
    p.box((X, 5.8, 0), (0.18, 0.16, 1.9), 0.025, trim)
    board(p, (5.6, 6.42, 0), (7.0, 6.45, 0), 0.19, 0.2, C("wood"), bevel=0.03, caps=(None, "flat"), cap_col=lit("wood_light", 0.25))
    p.log((6.82, 6.38, 0), (6.82, 5.55, 0), 0.02, 0.02, C("straw"), n=3, caps=(None, None))
    p.log((6.82, 5.56, -0.07), (6.82, 5.56, 0.07), 0.07, 0.07, C("metal_dark"), n=6)
    p.tent((6.82, 5.5, 0), (6.9, 5.3, 0), 0.06, C("metal_dark"))

    with p.effects(reach=5.0, ao=1.1):
        # Hay loft over the entrance
        L0, LY = 2.3, 3.5
        for i in range(6):
            a, b = -zi + 2 * zi * i / 6, -zi + 2 * zi * (i + 1) / 6
            p.face([(L0, LY - 0.1, a), (xi, LY - 0.1, a), (xi, LY - 0.1, b), (L0, LY - 0.1, b)], p.tone(inn, 0.1), None, out=(0, -1, 0))
        board(p, (L0, LY - 0.08, -zi), (L0, LY - 0.08, zi), 0.2, 0.3, mix("wood", "wood_dark", 0.2), bevel=0.035, caps=(None, None))
        hay = lambda u, v: LY + (0 if u == 0 else (1.25 if u > 0.4 else 0.7) * (0.35 + 0.65 * math.exp(-((v - 0.52) / 0.2) ** 2) + 0.3 * math.exp(-((v - 0.12) / 0.13) ** 2)) * (0.35 if v in (0, 1) else 1) + p.j(0.07))
        mound(p, L0 + 0.08, 5.84, -4.55, 4.55, 4, 8, hay, lambda u, v: p.tone("hay", 0.12), facet=0.55)
        zs, hs = (-0.74, -0.34, 0.1, 0.44, 0.74), (4.62, 4.98, 4.86, 5.05, 4.55)
        for z0, z1, h0, h1 in zip(zs, zs[1:], hs, hs[1:]):     # hay leaning on the sill, bright enough to read from the yard
            c = p.tone("hay_light", 0.08)
            p.face([(5.93, 4.26, z0), (5.93, 4.26, z1), (5.80, h1, z1), (5.80, h0, z0)], [dim(c, 0.12)] * 2 + [lit(c, 0.1)] * 2, None, out=(1, 0.2, 0))
        for z, y in ((-0.5, 4.32), (0.14, 4.36), (0.52, 4.3), (-0.16, 4.34), (0.32, 4.32)):
            p.tent((5.85, y, z), (6.2, y - 0.24 - 0.14 * p.rng.random(), z + p.j(0.14)), 0.22, C("hay"), C("hay_light"))
        # Frames
        bm = mix("wood", "wood_dark", 0.3)
        sq = [(-0.08, -0.09), (0.08, -0.09), (0.08, 0.09), (-0.08, 0.09)]
        for x in (-5.6, -3.0, -0.4, 2.2):
            c = p.tone(bm, 0.06)
            for s in (-1, 1):
                if s > 0 or abs(x) > NX + 0.2:             # the middle frame rests on the north door's header
                    p.sweep([(x, 0, s * 4.66), (x, 3.3, s * 4.66)], sq, c, up=(0, 0, 1), caps=(None, None))
                p.sweep([(x, 3.2, s * 4.72), (x, 5.78, s * 3.3)], sq, c, up=(1, 0, 0), caps=(None, None))
                p.sweep([(x, 5.72, s * 3.4), (x, 7.28, 0)], sq, c, up=(1, 0, 0), caps=(None, None))
            p.sweep([(x, 3.3, -4.7), (x, 3.3, 4.7)], sq, c, caps=(None, None))
            p.sweep([(x, 5.7, -3.3), (x, 5.7, 3.3)], [(-0.06, -0.07), (0.06, -0.07), (0.06, 0.07), (-0.06, 0.07)], c, caps=(None, None))
    with p.effects(reach=0.8, ao=0.7):
        # Stall partitions: solid boards between two posts
        for x, z0, z1 in ((-3.4, -0.5, 2.9), (0.2, 1.1, 4.7)):
            y = 0.03
            for h in (0.33, 0.3, 0.34, 0.28):
                c = p.tone(OLD, 0.08)
                board(p, (x + p.j(0.008), y + h / 2, z0 + 0.05), (x + p.j(0.008), y + h / 2 + p.j(0.01), z1 - 0.05), 0.085, h - 0.012, c, bevel=0.014, caps=(None, None))
                y += h
            board(p, (x, 1.31, z0 + 0.1), (x, 1.31, z1 - 0.1), 0.15, 0.06, lit(OLD, 0.15), caps=(None, None), bevel=0.016)
            for z in (z0 + 0.08, z1 - 0.08):
                p.sweep([(x, 0, z), (x, 1.4, z)], rect(0.16, 0.16, 0.025), p.tone(OLD, 0.05), up=(0, 0, 1), caps=(None, "bevel"), b=0.03)

    window(p, (-3.0, 1.95, Z), (1, 0, 0), (0, 0, 1), 1.0, 1.0, t=0.06)
    window(p, (2.6, 1.95, Z), (1, 0, 0), (0, 0, 1), 1.0, 1.0, t=0.06)
    window(p, (-X, 1.95, 1.2), (0, 0, 1), (-1, 0, 0), 1.0, 1.0, t=0.06)
    window(p, (-4.2, 1.95, -Z), (-1, 0, 0), (0, 0, -1), 0.9, 0.9, t=0.06)


# ------------------------------------------------------------------ backdrop
@piece(73, dust=0.15, reach=1.2, ao=0.45)
def waterTower(p):
    w, T, TL, TD = C("wood"), C("turquoise"), C("turquoise_light"), C("turquoise_dark")
    sq = lambda a: [(-a, -a), (a, -a), (a, a), (-a, a)]
    foot, head = 2.25, 1.45
    at = lambda y: foot + (head - foot) * y / 7.1
    for i in range(4):
        a = TAU * (i + 0.5) / 4
        sx, sz = np.sign(math.sin(a)), np.sign(math.cos(a))
        c = p.tone(OLD, 0.05)
        p.sweep([(sx * foot, 0, sz * foot), (sx * head, 7.1, sz * head)], rect(0.3, 0.3, 0.05), [dim(c, 0.1), c], up=(0, 0, 1), caps=(None, None))
        b = TAU * (i + 1.5) / 4
        tx, tz = np.sign(math.sin(b)), np.sign(math.cos(b))
        for y0, y1 in ((0.5, 3.5), (3.5, 6.7)):
            k0, k1 = at(y0), at(y1)
            p.sweep([(sx * k0, y0, sz * k0), (tx * k1, y1, tz * k1)], sq(0.06), p.tone(OLD, 0.06), caps=(None, None))
            p.sweep([(tx * k0, y0, tz * k0), (sx * k1, y1, sz * k1)], sq(0.06), p.tone(OLD, 0.06), caps=(None, None))
            if y0 < 1:
                p.sweep([(sx * k1, y1, sz * k1), (tx * k1, y1, tz * k1)], sq(0.09), p.tone(OLD, 0.06), caps=(None, None))
    n = 16
    shades = [p.j(0.1) for _ in range(n)]
    sg = lambda k: (lambda c: lit(c, shades[k]) if shades[k] > 0 else dim(c, -shades[k] * 1.8))
    p.lathe([(0.0, 7.1), (2.45, 7.1), (2.45, 7.28), (2.1, 7.28)], n, [dim(w, 0.45), (dim(w, 0.45), w), (lit(w, 0.1), lit(w, 0.3)), dim(w, 0.3)], seg=sg, crease=30)
    p.lathe([(2.08, 7.28), (2.12, 8.6)], n, [dim(T, 0.18), T], seg=sg, crease=40)
    p.lathe([(2.1, 9.4), (2.02, 10.75)], n, [T, lit(T, 0.12)], seg=sg, crease=40)
    for k in range(n):                                     # painted bunting band
        a0, a1 = TAU * k / n, TAU * (k + 1) / n
        q = lambda a, r, y: v3(math.sin(a) * r, y, math.cos(a) * r)
        o = q((a0 + a1) / 2, 1, 0)
        cr = C("cream")
        m = (a0 + a1) / 2
        A, B, D, E, M = q(a0, 2.12, 8.6), q(a1, 2.12, 8.6), q(a1, 2.1, 9.4), q(a0, 2.1, 9.4), q(m, 2.10, 8.78)
        bc = C("cart_yellow") if k % 2 else C("barn_red")
        p.face([A, B, M], cr, None, out=o)
        p.face([A, M, E], cr, None, out=o)
        p.face([B, D, M], cr, None, out=o)
        p.face([E, M, D], [lit(bc, 0.05), bc, lit(bc, 0.05)], None, out=o)
    iron = C("metal_dark")
    for y, r in ((7.75, 2.1), (8.58, 2.12), (9.42, 2.1), (10.3, 2.05)):
        p.lathe([(r + 0.05, y - 0.05), (r + 0.05, y + 0.05)], n, [iron, lit(iron, 0.3)], crease=30)
    rf = C("turquoise_dark")
    p.lathe([(2.0, 10.66), (2.42, 10.62), (2.44, 10.72), (1.3, 11.75), (1.36, 11.72), (0.0, 12.75)], n, [dim(rf, 0.5), (dim(rf, 0.4), lit(rf, 0.3)), lit(rf, 0.15), (rf, lit(rf, 0.3)), lit(rf, 0.15), lit(rf, 0.1)], seg=sg, crease=35)
    p.log((0, 12.6, 0), (0, 13.15, 0), 0.05, 0.03, iron, n=4, caps=(None, None))
    p.lathe([(0, 13.0), (0.12, 13.12), (0, 13.26)], 6, [C("cart_yellow"), lit("cart_yellow", 0.1), lit("cart_yellow", 0.4)], crease=90)
    # Ladder up the front leg side
    for s in (-1, 1):
        p.sweep([(s * 0.24, 0, 2.5), (s * 0.24, 7.3, 2.2)], sq(0.035), OLD, up=(0, 0, 1), caps=(None, None), skip=())
    for i in range(13):
        y = 0.4 + i * 0.52
        z = 2.5 - 0.3 * y / 7.3
        p.face([(-0.24, y, z + 0.03), (0.24, y, z + 0.03), (0.24, y + 0.08, z + 0.03), (-0.24, y + 0.08, z + 0.03)], lit(OLD, 0.1), None, out=(0, 0, 1))


@piece(75, dust=0.25, reach=1.0, ao=0.4, dust_h=1.0)
def silo(p):
    b, m = mix("cream", "stone", 0.45), C("metal")
    n = 16
    shades = [p.j(0.09) for _ in range(n)]
    sg = lambda k: (lambda c: lit(c, shades[k]) if shades[k] > 0 else dim(c, -shades[k] * 1.8))
    p.lathe([(2.02, 0), (2.0, 2.0), (2.0, 8.9)], n, [dim(b, 0.14), b, lit(b, 0.05)], seg=sg, crease=40)
    for i in range(5):
        y = 1.1 + i * 1.65
        p.lathe([(2.05, y - 0.06), (2.05, y + 0.06)], n, [dim("orange_dark", 0.35), lit("orange_dark", 0.05)], crease=30)
    rib = [0.06 if k % 2 else -0.06 for k in range(n)]
    rs = lambda k: (lambda c: lit(c, rib[k]) if rib[k] > 0 else dim(c, -rib[k] * 2))
    p.lathe([(1.95, 8.82), (2.16, 8.8), (2.16, 8.95), (1.98, 9.65), (1.5, 10.35), (0.8, 10.8), (0.0, 10.95)], n, [dim(m, 0.5), (dim(m, 0.4), lit(m, 0.3)), lit(m, 0.1), m, lit(m, 0.1), lit(m, 0.2), lit(m, 0.25)], seg=rs, crease=40)
    p.lathe([(0.26, 10.8), (0.26, 11.1), (0.34, 11.1), (0, 11.32)], 7, [dim(m, 0.2), m, (dim(m, 0.3), m), lit(m, 0.3)], crease=40)
    # Covered ladder chute
    for i in range(5):
        a0, a1 = math.pi * i / 5, math.pi * (i + 1) / 5
        q = lambda a, y: v3(0.42 * math.cos(a), y, 1.9 + 0.5 * math.sin(a))
        o = q((a0 + a1) / 2, 0) - v3(0, 0, 1.9)
        c = p.tone("barn_red", 0.08)
        p.face([q(a0, 0.4), q(a1, 0.4), q(a1, 9.1), q(a0, 9.1)], [dim(c, 0.1)] * 2 + [lit(c, 0.05)] * 2, None, out=o)
        p.face([q(a0, 9.1), q(a1, 9.1), (0, 9.6, 1.85)], lit(m, 0.05), None, out=o + v3(0, 0.5, 0))
    window(p, (0, 8.2, 2.41), (1, 0, 0), (0, 0, 1), 0.3, 0.45, cross=False, t=0.04)


@piece(77, dust=0.2, reach=1.2, ao=0.45, dust_h=0.6)
def farmhouse(p):
    cr, trim = C("cream"), lit("white", 0.2)
    X, Z, H, R = 4.2, 3.0, 4.6, 7.0
    gab = lambda s: H + (R - H) * (1 - abs(s - Z) / Z)
    kw = dict(w=0.85, splits=(), bevel=0.03, ecol=dim(cr, 0.22), tone=(0.05, 0.01))
    wall(p, (-X, 0, Z), (1, 0, 0), (0, 0, 1), 2 * X, H, cr, **kw)
    wall(p, (X, 0, -Z), (-1, 0, 0), (0, 0, -1), 2 * X, H, cr, **{**kw, "w": 1.4})
    wall(p, (X, 0, Z), (0, 0, -1), (1, 0, 0), 2 * Z, gab, cr, breaks=(Z,), **kw)
    wall(p, (-X, 0, -Z), (0, 0, 1), (-1, 0, 0), 2 * Z, gab, cr, breaks=(Z,), **kw)
    rc = mix("denim_dark", "stone_dark", 0.45)
    for s in (-1, 1):
        up = v3(0, R + 0.12 - 4.18, -s * 3.55)
        n = unit(v3(0, 3.55, s * (R + 0.12 - 4.18)))
        courses(p, (-X - 0.45, 4.18, s * 3.55), (2 * X + 0.9, 0, 0), up, n, 4, 6, rc, thick=0.09)
        p.face([(-X - 0.44, 4.16, s * 3.55), (X + 0.44, 4.16, s * 3.55), (X + 0.44, R + 0.08, 0), (-X - 0.44, R + 0.08, 0)], dim(cr, 0.35), None, out=-n)
        for x in (-1, 1):
            strip(p, (x * (X + 0.46), 4.1, s * 3.55), (x * (X + 0.46), R + 0.02, 0), (x, 0, 0), 0.26, 0.04, trim)
    board(p, (-X - 0.5, R + 0.13, 0), (X + 0.5, R + 0.13, 0), 0.3, 0.26, lit(rc, 0.15), skip=(0,))

    def shutters(c, n, w, h):
        u = v3(n[2], 0, -n[0])
        for s in (-1, 1):
            q = v3(*c) + u * s * (w / 2 + 0.27)
            strip(p, q - v3(0, h / 2 + 0.05, 0), q + v3(0, h / 2 + 0.05, 0), n, 0.34, 0.06, p.tone("turquoise", 0.06), bevel=0.025)
    for x, y in ((-2.7, 3.35), (0.0, 3.35), (2.7, 3.35), (-2.7, 1.35), (2.7, 1.35)):
        window(p, (x, y, Z), (1, 0, 0), (0, 0, 1), 0.8, 1.05, t=0.06)
        shutters((x, y, Z), (0, 0, 1), 0.8, 1.05)
    for x, n in ((X, 1), (-X, -1)):
        for z, y in ((-1.3, 3.2), (1.3, 3.2), (0.0, 5.3)):
            window(p, (x, y, z), (0, 0, -n), (n, 0, 0), 0.7, 0.9, t=0.06, cross=False)
            if y < 5:
                shutters((x, y, z), (n, 0, 0), 0.7, 0.9)
    # Porch
    p.box((0, 0.2, Z + 0.95), (5.6, 0.4, 1.9), 0.04, C("wood_grey"), omit="yz")
    p.box((0, 0.1, Z + 2.05), (1.6, 0.2, 0.4), 0.03, C("wood_grey"), omit="yz")
    for x in (-2.65, -0.9, 0.9, 2.65):
        board(p, (x, 0.4, Z + 1.75), (x, 2.45, Z + 1.75), 0.15, 0.15, trim, up=(0, 0, 1), caps=(None, None), bevel=0.03)
    up = v3(0, 0.55, -2.05)
    courses(p, (-2.95, 2.5, Z + 2.05), (5.9, 0, 0), up, unit(v3(0, 2.05, 0.55)), 2, 5, rc, thick=0.08)
    p.face([(-2.9, 2.48, Z + 2.0), (2.9, 2.48, Z + 2.0), (2.9, 3.0, Z), (-2.9, 3.0, Z)], C("turquoise_light"), None, out=(0, -1, 0.2))
    strip(p, (-2.95, 2.42, Z + 2.0), (2.95, 2.42, Z + 2.0), (0, 0, 1), 0.2, 0.05, trim)
    for s in (-1, 1):
        p.face([(s * 2.9, 2.4, Z + 2.0), (s * 2.9, 2.5, Z + 2.0), (s * 2.9, 3.05, Z), (s * 2.9, 2.9, Z)], trim, None, out=(s, 0, 0))
    strip(p, (0, 0.4, Z), (0, 2.25, Z), (0, 0, 1), 0.95, 0.07, C("barn_red"), bevel=0.05)
    strip(p, (0, 1.35, Z + 0.07), (0, 2.05, Z + 0.07), (0, 0, 1), 0.5, 0.02, dim("turquoise_dark", 0.4), bevel=0.02)
    # A chimney that has given up on vertical
    p.sweep([(2.5, 5.2, -1.0), (2.56, 7.3, -1.0), (2.68, 8.1, -1.0)], rect(0.75, 0.65, 0.06), [C("stone"), lit("stone", 0.05), C("stone")], up=(0, 0, 1), caps=(None, None))
    p.box((2.7, 8.17, -1.0), (0.95, 0.2, 0.85), 0.05, C("stone_dark"), r=(0, 0, -0.13))


@piece(79, dust=0, ao=0.2, grain=0.04)
def weathervane(p):
    k = mix("ink", "metal_dark", 0.5)
    p.log((0, 0, 0), (0, 1.35, 0), 0.035, 0.022, k, n=5, caps=(None, None))
    p.lathe([(0.12, 0), (0.05, 0.16), (0, 0.18)], 6, [k, lit(k, 0.1), k], crease=50)
    for a in (0, math.pi / 2):
        d = v3(math.cos(a), 0, math.sin(a)) * 0.42
        p.log(v3(0, 0.55, 0) - d, v3(0, 0.55, 0) + d, 0.018, 0.018, k, n=3)
    for a in range(4):
        d = v3(math.cos(a * math.pi / 2), 0, math.sin(a * math.pi / 2)) * 0.46
        p.box((d[0], 0.55, d[2]), (0.09, 0.09, 0.09), 0.02, C("cart_yellow") if a == 0 else k, omit="")
    # Arrow and rooster, cut from one sheet of iron, facing +X
    p.log((-0.62, 0.86, 0), (0.62, 0.86, 0), 0.022, 0.022, k, n=4)
    p.slab([(0.58, 0.97), (0.84, 0.86), (0.58, 0.75)], 0.03, k)
    p.slab([(-0.52, 0.86), (-0.72, 1.0), (-0.84, 1.0), (-0.7, 0.86), (-0.84, 0.72), (-0.72, 0.72)], 0.03, k)
    bird = [(-0.06, 0.9), (0.06, 0.9), (0.2, 1.02), (0.3, 1.2), (0.3, 1.4), (0.36, 1.5), (0.5, 1.475), (0.38, 1.57), (0.37, 1.66), (0.31, 1.62), (0.29, 1.72), (0.235, 1.65), (0.19, 1.71), (0.18, 1.56),
            (0.1, 1.36), (-0.06, 1.27), (-0.22, 1.33), (-0.28, 1.52), (-0.42, 1.68), (-0.6, 1.66), (-0.5, 1.58), (-0.62, 1.5), (-0.52, 1.42), (-0.58, 1.3), (-0.42, 1.24), (-0.34, 1.08), (-0.18, 0.97)]
    p.slab(bird, 0.035, C("barn_dark"), side=lit("barn_dark", 0.3))


# ------------------------------------------------------------------ entry point
def make(name):
    fn, seed, kw = PIECES[name]
    p = Piece(name, seed)
    fn(p)
    return p, p.build(**kw)


def main():
    reset()
    total = 0
    for name in PIECES:
        p, _ = make(name)
        total += p.tris()
        print(f"{name:12s} {p.tris():5d} tris")
    print("total", total)
    root = os.path.dirname(HERE)
    out = os.path.join(root, "public", "models", "kit.glb")
    export(out, os.path.join(HERE, "kit.blend"))
    print("kit.glb", os.path.getsize(out))


if __name__ == "__main__":
    main()
