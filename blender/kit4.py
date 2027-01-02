"""The Farmer's own side of the farm: the house, its gate, and the trees around them -> public/models/kit4.glb (one node per name in docs/ART.md).

Build: blender -b --factory-startup --python blender/kit4.py
Look:  ... -- look out.png [px] [names...]        contact sheet, 3/4 front and back; pieces of kit.py and kit2.py may join by name
       ... -- line out.png [px per metre] [names...]   all on one meadow at true scale, seen from the front
Modelled in game axes; see hard.py, kit.py and kit2.py.
"""
import math, os, sys
import bpy
import numpy as np

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import kit  # noqa: E402
import kit2  # noqa: E402
from hard import C, Piece, TAU, blob, dim, export, lit, mix, ngon, noise3, rect, reset, smin, spheres, unit, v3  # noqa: E402
from kit import OLD, scatter, strip, wall  # noqa: E402
from kit2 import bar, post, settle, tyre, weeds  # noqa: E402

PIECES = {}


def piece(seed=1, **build):
    def deco(fn):
        PIECES[fn.__name__] = (fn, seed, build)
        return fn
    return deco


# ------------------------------------------------------------------ shared parts
PAINT = lit(mix("cream", "white", 0.45), 0.25)       # white, says the tin
TRIM = lit("white", 0.15)
SHUTTER = mix("leaf_dark", "turquoise_dark", 0.35)
SLATE = mix(mix("denim_dark", "stone_dark", 0.4), "ink", 0.12)
BRICK = mix(mix("barn_red", "orange_dark", 0.3), "stone_dark", 0.14)
GLOW = C("#F4BC62")                       # somebody is home
IRON = mix("ink", "metal_dark", 0.45)


def stick(p, pts, r, col, n=3, caps=(None, None), scale=None, **kw):
    """Thin bent rod."""
    d = unit(np.array(pts[-1], float) - np.array(pts[0], float))
    p.sweep(pts, ngon(r, n, 0.5), col, tags=[0] * n, caps=caps, up=(0, 0, 1) if abs(d[1]) > 0.75 else (0, 1, 0), scale=scale, **kw)


def chest(p, c, s, col, top=None, omit="", bottom=False, taper=1.0):
    """Box without chamfers, standing on c: four sides and a lid, ten triangles."""
    x, y, z = c
    hx, h, hz = s[0] / 2, s[1], s[2] / 2
    lo = [v3(x + a * hx, y, z + b * hz) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    hi = [v3(x + a * hx * taper, y + h, z + b * hz * taper) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    col = C(col) if isinstance(col, str) else col
    for i, k in enumerate("zXZx"):
        j = (i + 1) % 4
        if k not in omit:
            p.face([lo[i], lo[j], hi[j], hi[i]], [dim(col, 0.08)] * 2 + [lit(col, 0.05)] * 2, None, away=(x, y + h / 2, z))
    if "Y" not in omit:
        p.face(hi, lit(col, 0.2) if top is None else top, None, out=(0, 1, 0))
    if bottom:
        p.face(lo, dim(col, 0.35), None, out=(0, -1, 0))


def puffs(p, V, F, count, size, colour, n=6, min_y=0.3, flat=0.62, top=0.16, deep=0.14, body=None):
    """Rounded tufts sitting on a crown; colour(point, normal) paints each as a whole.
    body: distance to the crown; with it no tuft shows its open back."""
    spots = []
    for m, nn in scatter(p, np.asarray(V, float), F, count, min_y):
        nn = unit(nn + v3(0, 0.22, 0))
        r = size * (0.78 + 0.44 * p.rng.random())
        s = unit(np.cross(nn, v3(p.j(0.4), 1, p.j(0.4)) if abs(nn[1]) < 0.95 else v3(1, 0, 0)))
        t = np.cross(s, nn)
        c, ph = colour(m, nn), p.rng.random() * TAU
        ring = lambda rr, hh: [m + nn * hh + (s * math.cos(ph + TAU * i / n) + t * math.sin(ph + TAU * i / n)) * rr * (1 + p.j(0.08)) for i in range(n)]
        A, B, T = ring(r * 0.86, -r * 0.55), ring(r * 0.88, r * flat * 0.5), m + nn * r * flat * 1.1
        g, root = p.group(facet=0.12), m - nn * r * 0.45
        if body:
            if body(*root) > -0.12:
                continue
            A = [next((q for q in (root + (a - root) * t for t in (1, 0.75, 0.5, 0.25)) if body(*q) < -0.1), root) for a in A]

        def sh(q, k):
            k += top * np.dot(unit(q - m), (0, 1, 0))
            return lit(c, k) if k > 0 else dim(c, -k * 1.8)
        for i in range(n):
            j = (i + 1) % n
            p.face([A[i], A[j], B[j], B[i]], [sh(A[i], -deep), sh(A[j], -deep), sh(B[j], 0.03), sh(B[i], 0.03)], g, away=m)
            p.face([B[i], B[j], T], [sh(B[i], 0.03), sh(B[j], 0.03), sh(T, 0.13)], g, out=nn)
        spots.append(m)
    return spots


def limbs(rods, k=0.14):
    """Smooth union of tapering rods: (a, b, ra, rb)."""
    def f(x, y, z):
        out = None
        for a, b, ra, rb in rods:
            a, d = np.array(a, float), np.array(b, float) - np.array(a, float)
            t = np.clip(((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / np.dot(d, d), 0, 1)
            e = np.sqrt((x - a[0] - d[0] * t) ** 2 + (y - a[1] - d[1] * t) ** 2 + (z - a[2] - d[2] * t) ** 2) - (ra + (rb - ra) * t)
            out = e if out is None else smin(out, e, k)
        return out
    return f


def foil(p, q, cols, up):
    """Flat quad seen from both sides. Lit by `up` from both, so the two faces share their corners."""
    q = [np.array(a, float) for a in q]
    n = np.cross(q[2] - q[0], q[3] - q[1])
    p.face(q, cols, None, out=n, shade=up)
    for i in (1, 2):                                       # the other way round and in two pieces, or Blender takes it for a mistake
        p.face([q[0], q[i], q[i + 1]], [cols[0], cols[i], cols[i + 1]], None, out=-n, shade=up)


def blade(p, a, b, c, cols, up):
    """One leaf of grass: a single triangle, seen from both sides and lit by `up`."""
    n = np.cross(np.array(b, float) - a, np.array(c, float) - a)
    for k in (-1, 1):
        p.face([a, b, c], cols, None, out=n * k, shade=up)


def lantern(p, c, s=1.0):
    """Barn lantern: tin, glass, and a reason to walk home."""
    with p.at(*c, s=s):
        p.lathe([(0.085, 0), (0.095, 0.05), (0.07, 0.06)], 5, [dim(IRON, 0.1), IRON, lit(IRON, 0.2)], crease=60)
        with p.effects(ao=0.0, dust=0, tint=0.0):
            p.lathe([(0.068, 0.06), (0.078, 0.14), (0.06, 0.23)], 5, [GLOW, lit(GLOW, 0.5), lit(GLOW, 0.15)], crease=80)
        p.lathe([(0.1, 0.22), (0.0, 0.34)], 5, [lit(IRON, 0.1), lit(IRON, 0.25)], crease=60)


def sash(p, c, n, w, h, shut=None, split=1, small=False, slats=1):
    """Sash window with the lamp lit behind it. split: uprights in the glass; shut: colour of the shutters."""
    c, n, y = np.array(c, float), np.array(n, float), v3(0, 1, 0)
    u = v3(n[2], 0, -n[0])
    at = lambda a, b, d: c + u * a + y * b + n * d
    quad = lambda a0, b0, a1, b1, d: [at(a0, b0, d), at(a1, b0, d), at(a1, b1, d), at(a0, b1, d)]
    with p.effects(ao=0.15, dust=0, tint=0.2, grain=0.3):
        warm = mix(GLOW, "orange", 0.12 + p.j(0.1))
        p.face(quad(-w / 2 - 0.02, -h / 2 - 0.02, w / 2 + 0.02, h / 2 + 0.02, 0.03), [lit(warm, 0.3), lit(warm, 0.12), dim(warm, 0.3), dim(warm, 0.18)], None, out=n)
    f, g = p.tone(TRIM, 0.02, 0.01), p.group(crease=100)   # the casing is one piece: its edges borrow the light of its face
    W, H1, H0 = w / 2 + 0.095, h / 2 + 0.13, -h / 2 - 0.1
    O, I = quad(-W, H0, W, H1, 0.05), quad(-w / 2, -h / 2, w / 2, h / 2, 0.05)
    for i in range(4):
        j = (i + 1) % 4
        p.face([O[i], O[j], I[j], I[i]], f, g, out=n)
        p.face([O[i], O[j], O[j] - n * 0.05, O[i] - n * 0.05], [f, f, dim(f, 0.3), dim(f, 0.3)], g, 0.02, away=(O[0] + O[2]) / 2 - n * 0.02)
    if not small:
        p.face(quad(-w / 2, -0.03, w / 2, 0.03, 0.045), f, None, out=n)
    for i in range(split):
        a = w * ((i + 1) / (split + 1) - 0.5)
        p.face(quad(a - 0.02, -h / 2, a + 0.02, h / 2, 0.04), f, None, out=n)
    if shut is not None:
        for s in (-1, 1):
            k, sw = p.tone(shut, 0.07, 0.015), 0.33
            a, t, g = s * (W + 0.012 + sw / 2), p.j(0.012), p.group(crease=100)
            q = quad(a - sw / 2, H0 + 0.04, a + sw / 2, H1 - 0.02, 0.048)
            q = [q[0] + u * t, q[1] + u * t, q[2] - u * t, q[3] - u * t]
            p.face(q, k, g, out=n)
            for i, j in ((1, 2), (3, 0)):
                p.face([q[i], q[j], q[j] - n * 0.05, q[i] - n * 0.05], [k, k, dim(k, 0.3), dim(k, 0.3)], g, 0.02, away=(q[0] + q[2]) / 2 - n * 0.02)
            for i in range(slats):                         # louvres, or the memory of them
                b0, b1 = H0 + 0.1 + (H1 - H0 - 0.16) * i / slats, H0 + 0.04 + (H1 - H0 - 0.16) * (i + 1) / slats
                p.face(quad(a - sw * 0.3, b0, a + sw * 0.3, b1, 0.052), [dim(k, 0.06)] * 2 + [dim(k, 0.42)] * 2, None, out=n)


def clapboard(p, o, u, n, rows, span):
    """Lapped boards, each a finger thicker at its lower edge. rows: heights of the courses; span(y): where a course begins and ends."""
    o, u, n, y = np.array(o, float), np.array(u, float), np.array(n, float), v3(0, 1, 0)
    for r, (y0, y1) in enumerate(zip(rows, rows[1:])):
        (a0, b0), (a1, b1) = span(y0), span(min(y1 + 0.07, rows[-1]))
        k = max(1, round((b0 - a0) / 4.4))
        cuts = [0] + [(i + (0.17 if r % 2 else -0.17) + p.j(0.12)) / k for i in range(1, k)] + [1]
        for t0, t1 in zip(cuts, cuts[1:]):
            c = p.tone(PAINT, 0.022, 0.008)
            A, B = (o + u * (a0 + (b0 - a0) * t) + y * (y0 + (0 if t in (0, 1) else p.j(0.02))) + n * 0.028 for t in (t0, t1))
            D, E = (o + u * (a1 + (b1 - a1) * t) + y * min(y1 + 0.07, rows[-1]) for t in (t0, t1))
            p.face([A, B, E, D], [lit(c, 0.1), lit(c, 0.1), dim(c, 0.17), dim(c, 0.17)], None, out=n)


def shingles(p, a, along, up, n, rows, segs, col, thick, tone, wob):
    """kit's courses with even thickness: the edge of a slate shares its corners with the slate."""
    a, along, up, n = (np.array(x, float) for x in (a, along, up, n))
    for r in range(rows):
        cuts = [0] + sorted((i + p.j(0.28)) / segs for i in range(1, segs)) + [1]
        for s0, s1 in zip(cuts, cuts[1:]):
            c, g = p.tone(col, tone, 0.018), p.group(crease=120)
            e0, e1 = (p.j(wob) / rows if r else p.j(wob) * 0.2 for _ in range(2))
            hi = (r + 1) / rows + (0.25 / rows if r < rows - 1 else 0)
            A, B = a + along * s0 + up * (r / rows + e0) + n * thick, a + along * s1 + up * (r / rows + e1) + n * thick
            C2, D = a + along * s1 + up * hi + n * 0.004, a + along * s0 + up * hi + n * 0.004
            p.face([A, B, C2, D], [lit(c, 0.16), lit(c, 0.16), dim(c, 0.14), dim(c, 0.14)], g, out=n)
            p.face([A, B, B - n * (thick + 0.02), A - n * (thick + 0.02)], [lit(c, 0.16)] * 2 + [dim(c, 0.6)] * 2, g, 0.02, out=-up)


# ------------------------------------------------------------------ the Farmer's home
@piece(501, dust=0.22, reach=0.9, dust_h=0.45, ao=0.34, tol=0.13)
def house(p):
    X, ZB, ZF, M, W, H, R = 4.5, -3.0, 0.8, -1.1, 1.9, 5.2, 7.16
    slope = (R - H) / W
    rows = [0.28 + (H - 0.28) * i / 13 for i in range(14)]
    peak = lambda y: (max(0, (y - H) / slope), 2 * W - max(0, (y - H) / slope))
    tops = rows + [H + (R - H - 0.06) * i / 5 for i in range(1, 6)]
    for o, u, n, L in (((-X, 0, ZF), (1, 0, 0), (0, 0, 1), 9), ((X, 0, ZB), (-1, 0, 0), (0, 0, -1), 9), ((X, 0, ZF), (0, 0, -1), (1, 0, 0), 3.8), ((-X, 0, ZB), (0, 0, 1), (-1, 0, 0), 3.8)):
        clapboard(p, o, u, n, tops if L < 9 else rows, peak if L < 9 else lambda y: (0, 9))
        # Fieldstone under it, because the frost moves everything else.
        o, u, n = (np.array(a, float) for a in (o, u, n))
        k = 7 if L == 9 else 3
        cuts = [0] + [L * (i + p.j(0.22)) / k for i in range(1, k)] + [L]
        for a, b in zip(cuts, cuts[1:]):
            c = p.tone(mix("stone", "stone_dark", 0.3), 0.14, 0.03)
            p.face([o + u * a + n * 0.04, o + u * b + n * 0.04, o + u * b + n * 0.034 + v3(0, 0.3, 0), o + u * a + n * 0.034 + v3(0, 0.3, 0)], [dim(c, 0.1)] * 2 + [lit(c, 0.1)] * 2, None, out=n)
    t = lambda: p.tone(TRIM, 0.02, 0.01)
    for x in (-1, 1):
        for z, s in ((ZF, 1), (ZB, -1)):
            strip(p, (x * X, 0.02, z - s * 0.1), (x * X, H - 0.05, z - s * 0.1), (x, 0, 0), 0.24, 0.045, t())
            strip(p, (x * (X - 0.1), 0.02, z), (x * (X - 0.1), H - 0.1, z), (0, 0, s), 0.26, 0.045, t())
    # Roof. A storm took the old one; this one is from the same quarry.
    ov, E = 0.36, X + 0.34
    ye = H - ov * slope
    for s in (-1, 1):
        zf = M + s * (W + ov)
        up, n = v3(0, R + 0.06 - ye, M - zf), unit(v3(0, W + ov, s * (R + 0.06 - ye)))
        shingles(p, (-E, ye, zf), (2 * E, 0, 0), up, n, 5, 6, SLATE, thick=0.09, tone=0.1, wob=0.05)
        q = n * 0.05
        p.face([v3(-E, ye, zf) - q, v3(E, ye, zf) - q, v3(E, R + 0.05, M) - q, v3(-E, R + 0.05, M) - q], dim(PAINT, 0.4), None, out=-n)
        for x in (-1, 1):
            a, b = v3(x * E, ye - 0.06, zf), v3(x * E, R - 0.01, M)
            strip(p, a - n * 0.07, b - n * 0.07, (x, 0, 0), 0.25, 0.05, t(), bevel=0.025)
            p.face([a - n * 0.19, b - n * 0.19, b - n * 0.06 - (x * 0.3, 0, 0), a - n * 0.06 - (x * 0.3, 0, 0)], dim(TRIM, 0.35), None, out=-n)
        strip(p, (-E, ye - 0.06, zf), (E, ye - 0.06, zf), (0, 0, s), 0.18, 0.03, t())
        strip(p, (-X, H - 0.18, ZF if s > 0 else ZB), (X, H - 0.18, ZF if s > 0 else ZB), (0, 0, s), 0.26, 0.05, t())
        strip(p, (-E + 0.02, ye - 0.1, zf + s * 0.03), (E - 0.02, ye - 0.1, zf + s * 0.03), (0, 0, s), 0.1, 0.09, C("metal"), bevel=0.03)      # gutter
    bar(p, (-E - 0.03, R + 0.11, M), (E + 0.03, R + 0.11, M), 0.3, 0.16, lit(SLATE, 0.14), caps=("flat", "flat"))
    # Windows. Five upstairs: one for every goose that ever got in.
    N, B, Q = (0, 0, 1), (0, 0, -1), SHUTTER
    for x in (-3.45, -1.72, 0, 1.72, 3.45):
        sash(p, (x, 4.04, ZF), N, 0.74, 1.05, Q)
    for x in (-2.85, 2.85):
        sash(p, (x, 1.62, ZF), N, 1.2, 1.3, Q, split=2, slats=2)
    for x in (-2.75, 2.45):
        sash(p, (x, 4.05, ZB), B, 0.74, 1.05, Q)
        sash(p, (x, 1.65, ZB), B, 0.8, 1.1, Q)
    for x in (-1, 1):
        for z in (-2.1, -0.1):
            sash(p, (x * X, 4.05, z), (x, 0, 0), 0.7, 1.0, Q)
        sash(p, (x * X, 1.87, M), (x, 0, 0), 0.9, 1.05, Q)
        sash(p, (x * X, 6.02, M), (x, 0, 0), 0.46, 0.56, small=True)
    # Front door: red, like everything he is proud of.
    d, red = ZF + 0.045, C("barn_red")
    p.face([(-0.5, 0.04, d), (0.5, 0.04, d), (0.5, 2.12, d), (-0.5, 2.12, d)], [dim(red, 0.18)] * 2 + [red] * 2, None, out=N)
    for x in (-0.24, 0.24):
        for y0, y1 in ((0.2, 0.64), (0.74, 1.3)):
            strip(p, (x, y0, d), (x, y1, d), N, 0.38, 0.028, lit(red, 0.07), bevel=0.04)
    sash(p, (0, 1.73, d - 0.012), N, 0.62, 0.4, split=2, small=True)
    for x in (-0.6, 0.6):
        strip(p, (x, 0.02, ZF), (x, 2.2, ZF), N, 0.17, 0.12, t())
    strip(p, (-0.76, 2.28, ZF), (0.76, 2.28, ZF), N, 0.22, 0.15, t())
    chest(p, (0.4, 1.02, d + 0.03), (0.07, 0.07, 0.06), C("cart_yellow"), omit="z")
    bar(p, (1.0, 2.14, ZF), (1.0, 2.16, ZF + 0.2), 0.04, 0.04, IRON, caps=(None, "flat"))
    lantern(p, (1.0, 1.78, ZF + 0.15))
    # Back door, for boots.
    g = mix(SHUTTER, "wood_grey", 0.2)
    for i in range(3):
        a, c = -0.61 + 0.3 * i, p.tone(g, 0.09)
        p.face([(a + 0.008, 0.05, ZB - 0.034), (a + 0.292, 0.05, ZB - 0.034), (a + 0.292, 2.0, ZB - 0.034), (a + 0.008, 2.0, ZB - 0.034)], [dim(c, 0.2)] * 2 + [c] * 2, None, out=B)
    for a, b in (((-0.68, 0.02), (-0.68, 2.1)), ((0.36, 0.02), (0.36, 2.1)), ((-0.8, 2.13), (0.48, 2.13))):
        strip(p, (*a, ZB), (*b, ZB), B, 0.15, 0.05, t())
    for y in (0.5, 1.55):
        p.face([(-0.58, y, ZB - 0.042), (0.26, y, ZB - 0.042), (0.26, y + 0.11, ZB - 0.042), (-0.58, y + 0.11, ZB - 0.042)], lit(g, 0.12), None, out=B)
    bar(p, (-4.12, 0.1, ZB - 0.01), (-4.12, 4.75, ZB - 0.01), 0.085, 0.07, C("metal"), up=(0, 0, 1))      # drainpipe
    bar(p, (-4.12, 4.72, ZB - 0.01), (-4.12, ye - 0.1, M - W - ov), 0.085, 0.07, C("metal"))
    # Firewood, in a box let into the wall under the east window.
    wx = X + 0.034
    p.face([(wx, 0.06, M - 0.8), (wx, 0.06, M + 0.8), (wx, 1.0, M + 0.8), (wx, 1.0, M - 0.8)], dim("mud", 0.6), None, out=(1, 0, 0))
    for r, k in ((0, 5), (1, 6), (2, 5), (3, 6)):
        for i in range(k):
            z, y, rr, ph = M + (i - (k - 1) / 2) * 0.26, 0.17 + 0.223 * r, 0.128 + p.j(0.012), p.rng.random() * 6
            cut, g = p.tone("wood_light", 0.1), p.group()
            ring = [(wx + 0.004, y + rr * math.sin(ph + TAU * m / 5), z + rr * math.cos(ph + TAU * m / 5)) for m in range(5)]
            for m in range(5):
                p.face([(wx + 0.01, y, z), ring[m], ring[(m + 1) % 5]], [lit(cut, 0.25), dim(cut, 0.3), dim(cut, 0.3)], g, out=(1, 0, 0))
    c = p.tone(OLD, 0.05)
    for a, b in (((0.02, -0.86), (1.02, -0.86)), ((0.02, 0.86), (1.02, 0.86)), ((1.03, -0.94), (1.03, 0.94))):
        strip(p, (X, a[0], M + a[1]), (X, b[0], M + b[1]), (1, 0, 0), 0.13, 0.05, c)

    # Porch: boards level with the yard, so a pig may visit.
    w = mix("wood_grey", "wood_light", 0.25)
    for i in range(10):
        a, c = -4.5 + 0.9 * i, p.tone(w, 0.09, 0.02)
        p.face([(a + 0.012, 0.04, ZF), (a + 0.888, 0.04, ZF), (a + 0.888, 0.04, 3.0), (a + 0.012, 0.04, 3.0)], c, None, out=(0, 1, 0))
    for a, b, n in (((-4.5, 3.0), (4.5, 3.0), (0, 1)), ((4.5, ZF), (4.5, 3.0), (1, 0)), ((-4.5, ZF), (-4.5, 3.0), (-1, 0))):
        p.face([(a[0], 0.04, a[1]), (b[0], 0.04, b[1]), (b[0] + n[0] * 0.02, -0.02, b[1] + n[1] * 0.02), (a[0] + n[0] * 0.02, -0.02, a[1] + n[1] * 0.02)], dim(w, 0.3), None, out=(n[0], 0.3, n[1]))
    for x in (-4.2, -1.5, 1.5, 4.2):
        c = t()
        post(p, (x, 0.02, 2.75), (x + p.j(0.012), 2.62, 2.75), 0.24, c, bevel=0.04, cap=None)
        chest(p, (x, 0.02, 2.75), (0.29, 0.26, 0.29), c, taper=0.95)
        chest(p, (x, 2.42, 2.75), (0.29, 0.1, 0.29), c, bottom=True)
        for s in (-1, 1):
            if abs(x + s * 0.5) < 4.5:                     # little brackets, cut with the good saw
                q = [(x + s * 0.08, 2.61), (x + s * 0.55, 2.61), (x + s * 0.24, 2.4), (x + s * 0.08, 2.05)]
                for k in (-1, 1):
                    for i in (1, 2):
                        p.face([(*q[0], 2.75 + k * 0.03), (*q[i], 2.75 + k * 0.03), (*q[i + 1], 2.75 + k * 0.03)], c, None, out=(0, 0, k))
                for i in (1, 2):
                    p.face([(*q[i], 2.72), (*q[i + 1], 2.72), (*q[i + 1], 2.78), (*q[i], 2.78)], dim(c, 0.2), None, out=(s, -1, 0))
    bar(p, (-4.42, 2.7, 2.75), (4.42, 2.7, 2.75), 0.2, 0.2, t(), caps=("flat", "flat"))
    y0, z0, y1 = 2.72, 3.14, 3.28
    up, n = v3(0, y1 - y0, ZF - z0), unit(v3(0, z0 - ZF, y1 - y0))
    shingles(p, (-4.72, y0 + 0.04, z0), (9.44, 0, 0), up, n, 3, 6, SLATE, thick=0.085, tone=0.1, wob=0.05)
    p.face([(-4.66, y0, z0), (4.66, y0, z0), (4.66, y1 - 0.06, ZF), (-4.66, y1 - 0.06, ZF)], mix("turquoise_light", "white", 0.45), None, out=(0, -1, 0))      # wasps take it for the sky and move on
    strip(p, (-4.72, y0 - 0.02, z0), (4.72, y0 - 0.02, z0), (0, 0, 1), 0.18, 0.04, t())
    for s in (-1, 1):
        for k, e in ((1, 0.08), (-1, 0.35)):
            x = s * (4.69 + 0.01 * k)
            p.face([(x, y0 - 0.1, z0), (x, y0 + 0.06, z0), (x, y1 + 0.03, ZF), (x, y0 - 0.1, ZF)], dim(PAINT, e), None, out=(s * k, 0, 0))

    # Bench under the west window.
    c = p.tone(SHUTTER, 0.04)
    with p.at(-2.85, 0.04, ZF + 0.23):
        for z in (-0.03, 0.12):
            chest(p, (0, 0.42, z), (1.5, 0.05, 0.14), p.tone(c, 0.05))
        for y in (0.66, 0.84):
            strip(p, (-0.75, y, -0.14), (0.75, y, -0.16), (0, 0, 1), 0.13, 0.04, p.tone(c, 0.05), ecol=lit(c, 0.15))
        for s in (-1, 1):
            bar(p, (s * 0.62, 0, 0.15), (s * 0.62, 0.43, 0.13), 0.07, 0.07, dim(c, 0.15), up=(0, 0, 1))
            bar(p, (s * 0.62, 0, -0.12), (s * 0.62, 0.92, -0.17), 0.07, 0.06, dim(c, 0.15), up=(0, 0, 1))
    # Rocking chair. He watches the gate from it.
    c = C("wood")
    with p.at(3.72, 0.04, ZF + 0.235, ry=-0.06):
        for z in (-0.17, 0.17):
            p.sweep([(x, y, z) for x, y in ((-0.42, 0.1), (-0.16, 0.025), (0.1, 0.025), (0.34, 0.09))], [(-0.02, -0.025), (0.02, -0.025), (0.02, 0.025), (-0.02, 0.025)], lit(c, 0.05), tags=[0] * 4, caps=("flat", "flat"), skip=(0,))
            bar(p, (-0.2, 0.04, z), (-0.19, 0.64, z), 0.045, 0.045, c, up=(0, 0, 1))
            bar(p, (0.14, 0.04, z), (0.26, 1.16, z), 0.05, 0.045, c, up=(0, 0, 1), caps=(None, "flat"))
            bar(p, (-0.27, 0.66, z), (0.2, 0.64, z), 0.065, 0.035, lit(c, 0.12), caps=("flat", None))
        chest(p, (-0.02, 0.36, 0), (0.46, 0.05, 0.4), lit(c, 0.08))
        chest(p, (-0.03, 0.41, 0), (0.36, 0.06, 0.33), C("plaid"), taper=0.9)
        for y in (0.62, 0.82, 1.02):
            x = 0.14 + 0.12 * (y - 0.04) / 1.12
            bar(p, (x, y, -0.16), (x, y, 0.16), 0.03, 0.13, lit(c, 0.14))

    # Chimney. Every brick laid by somebody who was talking.
    cx, cz, cw, cd = 2.65, M + 0.1, 0.84, 0.66
    chest(p, (cx, 6.2, cz), (cw, 1.9, cd), BRICK, omit="Y")
    for s in (-1, 1):
        for r in range(6):
            y, k = 6.58 + 0.25 * r, 0.08 if r % 2 else -0.08
            for x in (-cw / 4 + k, cw / 4 + k):
                if p.rng.random() < 0.75:
                    z = cz + s * (cd / 2 + 0.012)
                    p.face([(cx + x - 0.16, y - 0.08, z), (cx + x + 0.16, y - 0.08, z), (cx + x + 0.16, y + 0.08, z), (cx + x - 0.16, y + 0.08, z)], p.tone(BRICK, 0.2, 0.03), None, out=(0, 0, s))
            if p.rng.random() < 0.8:
                x, z, y = cx + s * (cw / 2 + 0.012), cz - k, y + 0.12
                p.face([(x, y - 0.08, z - 0.16), (x, y - 0.08, z + 0.16), (x, y + 0.08, z + 0.16), (x, y + 0.08, z - 0.16)], p.tone(BRICK, 0.2, 0.03), None, out=(s, 0, 0))
    chest(p, (cx, 8.03, cz), (cw + 0.16, 0.14, cd + 0.16), lit(BRICK, 0.05), bottom=True)
    chest(p, (cx, 8.17, cz), (cw + 0.02, 0.1, cd + 0.02), mix("stone", BRICK, 0.2))
    p.face([(cx - 0.24, 8.275, cz - 0.15), (cx + 0.24, 8.275, cz - 0.15), (cx + 0.24, 8.275, cz + 0.15), (cx - 0.24, 8.275, cz + 0.15)], C("ink"), None, out=(0, 1, 0))
    weeds(p, [(-3.9, ZB - 0.02), (1.4, ZB - 0.03), (3.9, ZB - 0.02), (-4.5, -2.3), (4.5, 0.4)], h=0.3)


# ------------------------------------------------------------------ the gate
def rose(p, m, n, r, col):
    """Five petals and a darker thought in the middle."""
    n = unit(np.array(n, float))
    s = unit(np.cross(n, (0.3, 1, 0.2)))
    t, ph, m = np.cross(s, n), p.rng.random() * 6, np.array(m, float)
    rim = [m + (s * math.cos(ph + TAU * i / 5) + t * math.sin(ph + TAU * i / 5)) * r * (1 + p.j(0.12)) - n * r * 0.25 for i in range(5)]
    for i in range(5):
        k = 0.1 if i % 2 else -0.04
        c = lit(col, k) if k > 0 else dim(col, -k)
        p.face([m + n * r * 0.45, rim[i], rim[(i + 1) % 5]], [dim(col, 0.3), lit(c, 0.18), lit(c, 0.18)], None, out=n, shade=unit(n + v3(0, 0.3, 0)))


@piece(503, dust=0.3, reach=0.8, dust_h=0.5, ao=0.5, tol=0.11)
def ranchGate(p):
    w = mix(mix(OLD, "wood_dark", 0.5), "stone_dark", 0.22)
    st = mix("stone", "stone_dark", 0.25)
    for s in (-1, 1):
        x = s * 1.9
        chest(p, (x, 0, 0), (0.55, 0.47, 0.55), dim("mud", 0.4), top=lit(st, 0.1), taper=0.97)      # fieldstone foot
        for n in (v3(0, 0, 1), v3(1, 0, 0), v3(0, 0, -1), v3(-1, 0, 0)):
            u, o = v3(n[2], 0, -n[0]), v3(x, 0, 0) + n * 0.27
            for r, (y, h) in enumerate(((0.125, 0.24), (0.37, 0.23))):
                cut = (0.07 if r else -0.06) + p.j(0.06)
                for a, b in ((-0.29, cut), (cut, 0.29)):
                    c = p.tone(st, 0.15, 0.03)
                    strip(p, o + u * (a + 0.012) + v3(0, y, 0), o + u * (b - 0.012) + v3(0, y + p.j(0.008), 0), n, h, 0.034 + p.j(0.006), c, ecol=lit(c, 0.14), bevel=0.04, lower=False)
        # Posts that were trees not long ago
        c = p.tone(w, 0.05)
        p.sweep([(x, 0.4, 0), (x + 0.02 * s, 2.1, 0.01), (x, 3.98 if s < 0 else 3.92, 0)], rect(0.41, 0.41, 0.075), [dim(c, 0.14), lit(c, 0.06), lit(c, 0.02)], up=(0, 0, 1), caps=(None, "bevel"), b=0.1,
                cap_col=lit(c, 0.3), twist=[0, 0.05, -0.02], facet=0.25, ecol=lit(c, 0.2))
        for z in (-1, 1):                                  # where the grain gave way
            p.tent((x + 0.07 * s, 0.75, z * 0.196), (x + 0.02 * s, 2.5, z * 0.2), 0.045, dim(c, 0.55), dim(c, 0.3), side=(1, 0, 0))
        bar(p, (x - s * 0.17, 2.58, 0), (x - s * 0.74, 3.27, 0), 0.15, 0.14, p.tone(w, 0.08), up=(0, 0, 1))      # knee brace
    c = p.tone(w, 0.06)
    p.sweep([(-2.5, 3.4, 0), (0.1, 3.38, 0), (2.5, 3.41, 0)], rect(0.3, 0.3, 0.055), [lit(c, 0.05), c, lit(c, 0.05)], b=0.03, cap_col=lit(c, 0.4), twist=[0.03, 0, -0.03], facet=0.25, ecol=lit(c, 0.2))
    # Over it a low truss, because snow comes to gates too.
    for s in (-1, 1):
        bar(p, (s * 1.72, 3.74, 0), (-s * 0.05, 4.3, -s * 0.02), 0.17, 0.19, p.tone(w, 0.08), caps=(None, "flat"))
        bar(p, (s * 0.12, 3.5, 0), (s * 0.82, 3.98, 0), 0.11, 0.11, p.tone(w, 0.08))
    bar(p, (0, 3.48, 0), (0, 4.2, 0), 0.15, 0.15, p.tone(w, 0.08), up=(0, 0, 1))
    # The board. It had a name on it once; the horseshoe lasted longer.
    b = mix("barn_red", "wood_dark", 0.18)
    p.slab([(-0.78, 2.74), (-0.7, 2.64), (0.7, 2.64), (0.78, 2.74), (0.78, 2.98), (0.7, 3.08), (-0.7, 3.08), (-0.78, 2.98)], 0.08, b, side=dim(b, 0.25))
    for z in (-1, 1):
        d = z * 0.048
        for y in (2.685, 3.0):
            p.face([(-0.68, y, d), (0.68, y, d), (0.68, y + 0.035, d), (-0.68, y + 0.035, d)], C("cream"), None, out=(0, 0, z))
        f = lambda a, r: (math.sin(a) * r, 2.858 - math.cos(a) * r * 0.92, d)
        for k in range(6):
            a, e = -2.5 + 5 * k / 6, -2.5 + 5 * (k + 1) / 6
            p.face([f(a, 0.142), f(e, 0.142), f(e, 0.08), f(a, 0.08)], lit("cream", 0.15), None, out=(0, 0, z))
        for x in (-0.46, 0.46):                            # a star either side
            for a in (0, math.pi / 2):
                q, e, o = v3(math.cos(a), math.sin(a), 0) * 0.095, v3(-math.sin(a), math.cos(a), 0) * 0.03, v3(x, 2.86, d)
                p.face([o + q, o + e, o - q, o - e], C("cart_yellow"), None, out=(0, 0, z))
    for x in (-0.6, 0.6):                                  # chains
        for i in range(2):
            bar(p, (x, 3.27 - 0.11 * i, 0), (x, 3.15 - 0.11 * i, 0), 0.06 if i % 2 else 0.025, 0.025 if i % 2 else 0.06, IRON, up=(0, 0, 1))
    # Lantern on the right-hand post
    bar(p, (1.9, 2.64, 0.18), (1.9, 2.67, 0.52), 0.045, 0.045, IRON, caps=(None, "flat"))
    bar(p, (1.9, 2.66, 0.44), (1.9, 2.52, 0.44), 0.02, 0.02, IRON, up=(0, 0, 1))
    lantern(p, (1.9, 2.14, 0.44), 1.15)
    # Roses up the left-hand one. They were planted for the bees.
    stem = mix("wood_dark", "leaf_dark", 0.45)
    path = [(-1.9 + math.sin(a) * 0.25, y, math.cos(a) * 0.25) for a, y in ((-1.3, 0.0), (-0.6, 0.7), (0.15, 1.45), (0.9, 2.2), (1.6, 2.9), (2.2, 3.5))]
    stick(p, path + [(-1.1, 3.6, 0.08), (0.1, 3.58, 0.05)], 0.027, stem)
    reds, spots = (C("#C8505A"), C("#DB7A80"), C("#B93E48")), []
    for i in range(15):                                    # round the post
        y = 0.6 + 3.3 * ((i + 0.4) / 15) ** 0.85
        a = y - 1.3 + p.j(1.0)
        spots.append((v3(-1.9 + math.sin(a) * 0.222, y, math.cos(a) * 0.222), v3(math.sin(a), 0.25, math.cos(a)), 1.0 if y > 2.1 else 0.62))
    for i in range(13):                                    # and along the beam, where it is warmer
        a = (0.9 if i % 2 else -0.9) + p.j(0.5)
        spots.append((v3(-2.25 + 2.85 * (i / 12) ** 1.15, 3.5 + 0.08 * math.cos(a), 0.17 * math.sin(a)), v3(p.j(0.3), 0.3 + math.cos(a), math.sin(a) * 1.3), 1.05 - 0.3 * i / 12))
    with p.effects(ghost=True, ao=0.0, tint=0.0):
        for i, (q, n, f) in enumerate(spots):
            n, g = unit(n), p.tone(mix("leaf_dark", "leaf", 0.35 + 0.6 * p.rng.random()), 0.08, 0.01)
            d = unit(np.cross(n, v3(p.j(1), p.j(1) + 0.2, p.j(1))) + n * 0.25 + v3(0, 0.15, 0))
            for e, l, c in ((d, 0.4, g), (unit(n * 0.45 - d), 0.36, dim(g, 0.1)))[:1 + (i % 5 > 1)]:
                a = q + e * l * f * 0.45
                s = unit(np.cross(e, n)) * l * f * 0.32
                foil(p, [q, a + s, q + e * l * f, a - s], [dim(c, 0.3), c, lit(c, 0.2), dim(c, 0.08)], unit(n + v3(0, 0.3, 0)))
            if i % 3 != 1:
                rose(p, q + n * (0.07 * f + 0.02) + v3(p.j(0.05), p.j(0.05), p.j(0.05)), n, 0.125 * f + 0.015, p.tone(reds[i % 3], 0.05, 0.02))
    weeds(p, [(-2.18, 0.28), (1.64, 0.28), (2.18, -0.2)], h=0.26)


# ------------------------------------------------------------------ trees and what grows under them
@piece(509, dust=0.2, reach=1.0, dust_h=0.5, ao=0.55, tol=0.1)
def oak(p):
    bark = mix(mix("wood_dark", "stone_dark", 0.4), "ink", 0.04)
    rods = [((0, -0.1, 0), (0.05, 2.5, 0.02), 0.52, 0.42)]
    for i in range(6):                                     # root flare
        a = TAU * i / 6 + 0.35 * math.sin(i * 2.3)
        r = 0.72 - 0.07 * (i % 3)
        rods.append(((math.sin(a) * r, -0.08, math.cos(a) * r), (math.sin(a) * 0.2, 1.0 + 0.15 * (i % 2), math.cos(a) * 0.2), 0.2, 0.24))
    # Crooked limbs: nobody told them it was for life.
    limb = [[(0.05, 2.2, 0), (1.15, 3.25, 0.05), (2.3, 3.42, -0.05), (3.1, 3.7, -0.2), (3.5, 4.6, -0.4)],
            [(0.0, 2.3, 0), (-0.95, 3.3, 0.2), (-1.9, 3.5, 0.45), (-2.6, 4.3, 0.5)],
            [(0.05, 2.3, 0), (-0.25, 3.6, 0.5), (-0.1, 4.2, 1.5), (-0.3, 4.9, 2.1)],
            [(0.05, 2.3, 0), (0.45, 3.6, -0.6), (0.4, 4.2, -1.6), (0.5, 4.9, -2.2)],
            [(0.05, 2.4, 0), (0.2, 4.0, 0.05), (-0.1, 5.0, 0)]]
    for i, path in enumerate(limb):
        r0 = (0.3, 0.29, 0.25, 0.25, 0.33)[i]
        for k, (a, b) in enumerate(zip(path, path[1:])):
            m = len(path) - 1
            rods.append((a, b, r0 * (1 - 0.6 * k / m), r0 * (1 - 0.6 * (k + 1) / m)))
    V, F = blob(limbs(rods, 0.11), (-3.3, -0.15, -2.6), (3.9, 5.3, 2.6), 0.085, 480)
    V[:, 1] = np.maximum(V[:, 1], 0)
    F = [f for f in F if V[list(f)][:, 1].max() > 0.02]

    def wood(q, n):
        a = math.atan2(q[0], q[2])
        t = noise3((a * 3.2, q[1] * 0.5, 3)) * 0.6 + noise3(q * 2.7) * 0.5
        c = lit(bark, 0.08 + 0.3 * t) if t > -0.25 else dim(bark, -t * 0.9)
        return mix(c, mix("leaf", "grass", 0.4), 0.35 * max(0, n[1]) * (q[1] < 3.8) + (0.22 if q[1] < 0.45 and n[2] < 0 else 0))
    p.raw(V, F, wood, facet=0.15)

    # One crown, wider than it is high: a dome, its shoulders, and the clumps that got tired at the sides.
    balls = [(0.0, 6.3, 0.0, 2.6, 1.6, 2.5), (1.95, 5.65, 0.3, 1.5, 1.1, 1.6), (-1.95, 5.5, 0.2, 1.6, 1.15, 1.6), (0.5, 5.5, 1.95, 1.6, 1.1, 1.45), (-0.4, 5.55, -1.95, 1.65, 1.15, 1.5),
             (1.65, 5.7, -1.6, 1.25, 1.0, 1.25), (-1.5, 5.25, 1.75, 1.2, 1.0, 1.25), (-2.85, 4.7, -0.7, 0.85, 0.8, 1.0), (1.5, 4.75, 2.45, 0.85, 0.75, 0.8), (-1.5, 4.75, -2.5, 0.95, 0.8, 0.85), (2.95, 5.15, -0.5, 0.8, 0.75, 1.0)]
    gaps = [(v3(-0.35, 4.3, 2.7), 0.75), (v3(-2.5, 4.1, 1.0), 0.7), (v3(0.7, 4.3, -2.7), 0.8), (v3(2.7, 4.1, 0.7), 0.7)]      # where the limbs come out to look
    f = spheres(balls, 0.16)

    def crown(x, y, z):
        d = f(x, y, z)
        for c, r in gaps:
            d = np.maximum(d, r - np.sqrt((x - c[0]) ** 2 + (y - c[1]) ** 2 + (z - c[2]) ** 2))
        return d
    V, F = blob(crown, (-4.0, 3.6, -3.7), (4.0, 8.1, 3.7), 0.16, 180)
    dark, mid, light = mix("leaf_dark", "leaf", 0.5), mix("leaf", "grass", 0.4), mix(mix("leaf_light", "grass_light", 0.5), "hay", 0.1)

    def leaves(q, nn):
        k = np.clip(0.16 + 0.5 * (q[1] - 4.0) / 4.3 + 0.28 * nn[1] + 0.32 * noise3(q * 0.8 + 3), 0, 1)
        return p.tone(mix(dark, mid, k * 2) if k < 0.5 else mix(mid, light, k * 2 - 1), 0.04, 0.01)
    far = lambda spots, m: [t for t in F if min(np.linalg.norm(np.mean([V[i] for i in t], 0) - c) - r for c, r in spots) > m]
    with p.effects(ao=0.55, tint=0.35):
        p.raw(V, F, lambda q, nn: dim(leaves(q, nn), 0.14), facet=0.12)
        big = puffs(p, V, far(gaps, 0.7), 27, 1.14, leaves, n=6, min_y=4.5, flat=0.7, top=0.14, deep=0.08, body=crown)
        puffs(p, V, far(gaps + [(c, 0.9) for c in big], 0.05), 36, 0.8, leaves, n=5, min_y=4.1, flat=0.75, top=0.14, deep=0.08, body=crown)
    # The tyre. Two ropes, one of them newer.
    with p.at(2.7, 0.775, 0, rx=math.pi / 2):
        tyre(p, 0.35, 0.19, 0.24, 11, rings=False)
    for x, c in ((2.5, C("straw")), (2.9, dim("straw", 0.2))):
        stick(p, [(x, 1.05, 0), (x - 0.02, 2.4, 0.01), (x - 0.03, 3.55, -0.08)], 0.022, c)


@piece(507, dust=0.15, reach=0.8, dust_h=0.3, ao=0.45)
def spruce(p):
    deep = mix(mix("leaf_dark", "denim_dark", 0.5), "ink", 0.3)
    blue = mix("leaf_dark", "denim", 0.42)
    tip = mix(mix("leaf_light", "turquoise_light", 0.45), "white", 0.08)
    bark = mix("wood_dark", "stone_dark", 0.3)
    bend = lambda y: v3(0.16 * max(0, (y - 4.3) / 2.7) ** 2, 0, -0.05 * max(0, (y - 4.3) / 2.7) ** 2)
    p.lathe([(0.15, 0), (0.1, 0.7)], 5, [dim(bark, 0.1), dim(bark, 0.35)], crease=80)
    tiers = [(0.24, 0.92, 11), (0.97, 0.91, 11), (1.76, 0.86, 11), (2.56, 0.77, 10), (3.34, 0.66, 6), (4.1, 0.54, 5), (4.82, 0.41, 4), (5.48, 0.28, 4)]
    last = len(tiers) - 1
    for i, (y, r, m) in enumerate(tiers):                  # m boughs, and a shorter one behind every gap
        ph, g, o = 0.7 * i, p.group(facet=0.2, crease=80), bend(y)
        c = p.tone(mix(blue, tip, 0.03 * i), 0.05, 0.012)
        ring = lambda k, q, yy: v3(math.sin(ph + TAU * k / (2 * m)) * q, yy, math.cos(ph + TAU * k / (2 * m)) * q) + o
        hem, ec, tired = [], [], [p.rng.random() < 0.25 for _ in range(m)]
        for k in range(2 * m):
            far = k % 2 == 0
            q = min(0.945, r * ((0.95 if tired[k // 2] else 1.0) + p.j(0.05) if far else 0.76 + p.j(0.05)))
            hem.append(ring(k + p.j(0.16), q, max(0.03, y + (-(0.2 if tired[k // 2] else 0.08) + p.j(0.05) if far else (0.13 if i else 0.01) + p.j(0.04)))))
            ec.append(lit(mix(c, tip, 0.8), 0.06) if far else dim(c, 0.16))
        rows = [(r * (0.74 if i < 3 else 0.66), y + 0.42, mix(c, tip, 0.1))] if m > 6 else []
        rows += [(r * (0.5 if i < 3 else 0.24 if m > 6 else 0.3), y + 1.13 - 0.04 * i, dim(c, 0.36))] if i < last else []
        rings = [([ring(2 * k, q, yy) for k in range(m)], cc) for q, yy, cc in rows] or [([v3(0.2, 7.0, -0.05)] * m, mix(c, tip, 0.35))]
        core, (up, uc) = v3(0, y + 0.3, 0) + o, rings[0]
        for k in range(2 * m):
            a, b, j = k // 2, (k + 1) // 2 % m, (k + 1) % (2 * m)      # two edges of hem to every corner above
            p.face([hem[k], hem[j], up[b if k % 2 else a]], [ec[k], ec[j], uc], g, away=core)
            if k % 2:
                p.face([hem[k], up[b], up[a]], [ec[k], uc, uc], g, away=core)
            p.face([hem[k], hem[j], v3(0, y + 0.42, 0) + o], [dim(ec[k], 0.5), dim(ec[j], 0.5), deep], None, out=(0, -1, 0))
        if len(rings) > 1:
            (a, ac), (b, bc) = rings
            for k in range(m):
                j = (k + 1) % m
                p.face([a[k], a[j], b[j], b[k]], [ac, ac, bc, bc], g, away=core)


@piece(513, dust=0.0, reach=0.25, ao=0.0)
def wheat(p):
    straw, ripe, old = mix("hay", "hay_dark", 0.45), mix("hay_light", "sunflower", 0.14), mix("hay_dark", "wood_grey", 0.3)
    wave = lambda x, z: 0.5 + 0.5 * math.sin(x * TAU / 4 + 1.2 * math.sin(z * TAU / 2.5)) * math.cos(z * TAU / 2.5 + 0.6)     # the same at both ends of the tile
    up, n, m = unit(v3(0, 1, 0.22)), 36, 3
    root = mix(dim(straw, 0.42), "grass_dark", 0.35)
    with p.effects(ghost=True, tint=0.0):
        for r in range(6):
            z0 = -1.04 + 0.4165 * r
            # The straw: closed at the foot, because mice live there, and blades above.
            foot = [(v3(-2 + 4 * i / m, 0, z0 + 0.03 * math.sin(TAU * i / m + r)), v3(0, 0.145 + 0.015 * math.cos(TAU * i / m + r), 0)) for i in range(m + 1)]
            for (a, h), (b, k) in zip(foot, foot[1:]):
                foil(p, [a, b, b + k, a + h], [root, root, dim(straw, 0.24), dim(straw, 0.24)], up)
            base, tip = [], []
            for i in range(n + 1):
                x, end = -2 + 4 * i / n, i in (0, n)
                c = p.tone(mix(mix(straw, old, 0.8 * p.rng.random() ** 2), ripe, 0.35 * wave(x, z0)), 0.08, 0.015)
                base.append((v3(x + (0 if end else p.j(0.015)), 0.11, z0 + (0.035 if i % 2 else -0.035)), dim(c, 0.3)))
                tip.append((v3(x + (0 if end else p.j(0.055)), 0.39 + (0 if end else p.j(0.11)), z0 + p.j(0.07)), lit(c, 0.32)))
            for i in range(n):                             # a blade leans one way in front and the other way behind: two faces, the same corners
                for k in (-1, 1):
                    q = [base[i], base[i + 1], tip[i + (k > 0) if r % 2 else i + (k < 0)]]
                    p.face([a for a, _ in q], [c for _, c in q], None, out=(0, 0, k), shade=up)
            for i in range(22):                            # and the ears: pale, heavy, no two agreed
                x, nod = -1.88 + 3.76 * i / 21 + p.j(0.07), p.rng.random() ** 2
                z, h, l = z0 + p.j(0.1), 0.7 + p.j(0.1), 0.2 + p.j(0.02)
                c = p.tone(mix(mix(ripe, straw, 0.3 * (1 - wave(x, z0))), old, 0.4 if p.rng.random() < 0.15 else 0), 0.07, 0.015)
                d = unit(v3((0.1 + 0.5 * nod) * p.rng.choice((-1, 1)), 1.0, p.j(0.45)))
                t, a = v3(x, h, z), p.j(0.9)
                b, s = t - d * l, v3(math.cos(a), 0, math.sin(a)) * (0.025 + p.j(0.0025))
                w, neck = b + d * l * 0.34, dim(c, 0.14)
                foil(p, [b, w + s, t, w - s], [neck, c, lit(c, 0.55), c], up)
                o = v3(x - 0.4 * d[0] * h, 0.2, z)
                for k, e, ec in ((1, b, neck), (-1, w - s, c)):      # the stalk, seen from either side
                    p.face([o - s * 0.45, o + s * 0.45, e], [dim(straw, 0.1)] * 2 + [ec], None, out=(-s[2] * k, 0, s[0] * k), shade=up)


@piece(511, dust=0.2, reach=1.0, dust_h=0.5, ao=0.55)
def maple(p):
    bark = mix(mix("wood_grey", "stone", 0.4), "wood_dark", 0.3)
    p.sweep([(0, -0.02, 0), (-0.01, 0.3, 0.01), (0.04, 1.2, -0.02), (-0.02, 2.1, 0.02), (0, 3.2, 0)], ngon(1, 6, 0.3), [dim(bark, 0.2), bark, lit(bark, 0.14), bark, dim(bark, 0.3)], tags=[0] * 6, caps=(None, None), up=(0, 0, 1), scale=[0.3, 0.235, 0.205, 0.185, 0.12], facet=0.35)
    for a, l in ((0.6, 0.85), (2.8, 0.9), (4.7, 0.8)):
        stick(p, [(0.0, 1.85, 0), (math.sin(a) * l, 3.0, math.cos(a) * l)], 0.1, [bark, dim(bark, 0.25)], n=4, scale=[1, 0.6])
    balls = [(0.0, 3.5, 0.0, 1.35, 1.25, 1.35), (1.0, 3.15, 0.35, 0.8, 0.75, 0.8), (-0.95, 3.2, 0.45, 0.8, 0.78, 0.8), (0.1, 3.1, -1.05, 0.85, 0.75, 0.8), (-0.1, 2.95, 1.05, 0.8, 0.68, 0.75), (0.15, 4.5, 0.05, 0.85, 0.75, 0.85)]
    V, F = blob(spheres(balls, 0.1), (-2.1, 2.0, -2.1), (2.1, 5.5, 2.1), 0.13, 84)
    gold, orange, red, deep = C("#E3A83A"), C("#DB7A32"), C("#BE4A2E"), C("#8E3030")
    green = mix("leaf", "hay_dark", 0.25)

    def leaves(q, nn):
        # September began at the top and on the south side.
        k = np.clip(0.42 + 0.17 * (q[1] - 3.6) + 0.14 * q[0] + 0.5 * noise3(q * 0.9 + 21) + p.j(0.16), 0, 1)
        c = mix(gold, orange, k * 2.5) if k < 0.4 else mix(orange, red, (k - 0.4) * 2.5) if k < 0.8 else mix(red, deep, (k - 0.8) * 3)
        return p.tone(c, 0.05, 0.015)
    p.raw(V, F, lambda q, nn: mix(dim(green, 0.1), dim(leaves(q, nn), 0.25), 0.35 + 0.3 * nn[1]), facet=0.2)
    with p.effects(ao=0.8):
        puffs(p, V, F, 33, 0.6, leaves, n=5, min_y=2.55, flat=0.62, deep=0.13)
    for f in p.faces:
        if f.p[:, 1].min() > 1.2 and np.hypot(f.p[:, 0], f.p[:, 2]).max() > 0.7:
            f.p[:, 1] = np.maximum(f.p[:, 1], 2.12)
    # Sap bucket, forgotten since March.
    m = C("metal")
    with p.at(0.02, 0.78, 0.325, rx=0.03):
        p.lathe([(0.085, 0), (0.108, 0.2), (0.09, 0.2), (0, 0.17)], 7, [dim(m, 0.2), (lit(m, 0.05), lit(m, 0.4)), (lit(m, 0.2), dim(m, 0.4)), dim(m, 0.6)], crease=60)
    bar(p, (0.02, 1.02, 0.19), (0.02, 0.995, 0.34), 0.035, 0.035, C("metal_dark"), caps=(None, "flat"))


# ------------------------------------------------------------------ things that stand around
@piece(435, dust=0.25, reach=0.35, ao=0.5)
def beehive(p):
    w = C("wood_grey")
    for x in (-0.21, 0.21):
        for z in (-0.21, 0.21):
            bar(p, (x * 1.12, 0, z * 1.12), (x, 0.24, z), 0.06, 0.06, dim(w, 0.05), up=(0, 0, 1))
    chest(p, (0, 0.22, 0), (0.56, 0.05, 0.58), p.tone(w, 0.05), bottom=True)
    chest(p, (0, 0.235, 0.27), (0.4, 0.025, 0.08), p.tone("wood_light", 0.05), bottom=True)
    y = 0.27
    for i, (h, c) in enumerate(((0.28, mix("turquoise_light", "white", 0.35)), (0.22, mix("cart_yellow", "cream", 0.25)), (0.17, mix("turquoise_light", "white", 0.2)))):
        k = 0.5 - 0.008 * i
        dx = p.j(0.01)
        for s, out in ((-1, (0, 0, -1)), (1, (0, 0, 1)), (-1, (-1, 0, 0)), (1, (1, 0, 0))):
            n = v3(*out)
            u = v3(n[2], 0, -n[0]) * k / 2
            o = v3(dx, y, 0) + n * k / 2
            cc = p.tone(c, 0.05, 0.015)
            p.face([o - u, o + u, o + u + v3(0, h - 0.02, 0), o - u + v3(0, h - 0.02, 0)], [dim(cc, 0.16)] * 2 + [lit(cc, 0.1)] * 2, None, out=n)
            p.face([o - u + v3(0, h - 0.02, 0), o + u + v3(0, h - 0.02, 0), o + u + v3(0, h, 0) - n * 0.02, o - u + v3(0, h, 0) - n * 0.02], dim(cc, 0.6), None, out=n)
            if i < 2:                                      # a grip for bare hands
                q = o + v3(0, h * 0.6, 0) + n * 0.004
                v = unit(u) * 0.07
                p.face([q - v, q + v, q + v * 0.9 + v3(0, 0.035, 0), q - v * 0.9 + v3(0, 0.035, 0)], dim(cc, 0.55), None, out=n)
        y += h
    p.face([(-0.13, 0.275, 0.256), (0.13, 0.275, 0.256), (0.13, 0.31, 0.256), (-0.13, 0.31, 0.256)], C("ink"), None, out=(0, 0, 1))
    p.box((0, y + 0.02, 0), (0.6, 0.06, 0.6), 0.02, p.tone("metal", 0.04), omit="y")
    p.box((0.05, y + 0.075, -0.03), (0.2, 0.07, 0.14), 0.02, C("stone"), omit="y", r=(0, 0.4, 0))   # against the wind, and the cat
    for x, h_, z in ((-0.08, 0.34, 0.3), (0.16, 0.42, 0.33), (0.03, 0.56, 0.29), (-0.2, 0.3, 0.32)):
        p.tent((x, h_, z), (x + 0.045, h_ + 0.012, z + 0.01), 0.03, C("sunflower"), C("ink"))


@piece(437, dust=0.3, reach=0.4, dust_h=0.2, ao=0.6)
def sacks(p):
    jute = mix("hay", "wood_light", 0.5)

    def sack(c, L, W, H, ry, col, band=None):
        """Lies along x, full and a bit tired."""
        with p.at(*c, ry=ry):
            st = ((-0.5, 0.5), (-0.3, 1.0), (0.3, 1.0), (0.5, 0.5))
            g = p.group(facet=0.1)
            prof = [(-0.44, 0.0), (-0.52, 0.38), (-0.36, 0.88), (0.0, 1.0), (0.36, 0.88), (0.52, 0.38), (0.44, 0.0)]
            n, jig = len(prof), p.rng.random() * 9
            R = [[v3(x * L * (1 + 0.03 * noise3((z * 3, jig, x))), H * (0.42 + (y - 0.42) * (0.35 + 0.65 * k)) * (1 + 0.05 * noise3((x * 4, z * 4, jig))) if y else 0.0, z * W * (0.45 + 0.55 * k)) for z, y in prof] for x, k in st]
            sh = lambda q, e=0: lit(dim(col, 0.1 * e), 0.02 + 0.2 * q[1] / H + 0.1 * noise3(q * 5)) if q[1] > H * 0.3 else dim(col, 0.22)
            for i in range(3):
                for k in range(n - 1):
                    q = [R[i][k], R[i + 1][k], R[i + 1][k + 1], R[i][k + 1]]
                    e = (1, 0, 0, 1) if i == 0 else (0, 1, 1, 0) if i == 2 else (0, 0, 0, 0)
                    cc = [sh(a, 2 * b) for a, b in zip(q, e)]
                    if band is not None and i == 1:
                        cc = [mix(a, band, 0.5) for a in cc]
                    p.face(q, cc, g, away=((q[0][0] + q[1][0]) / 2, H * 0.3, 0))
            for r, s in ((R[0], -1), (R[-1], 1)):
                p.face(r, [dim(sh(a), 0.16) for a in r], g, 0.4, out=(s, 0, 0))
                for z in (-1, 1):                          # the ears one carries it by
                    a = v3(s * 0.47 * L, H * 0.62, z * W * 0.24)
                    p.tent(a, a + v3(s * 0.05, 0.05, z * 0.1), 0.12, dim(col, 0.06), lit(col, 0.28))
    a, b, c, d = jute, mix(jute, "cream", 0.5), mix(jute, "wood", 0.3), mix(jute, "cream", 0.25)
    q = math.pi / 2
    sack((-0.49, 0, 0.0), 0.98, 0.49, 0.4, q + 0.04, a)
    sack((0.0, 0, 0.01), 0.97, 0.49, 0.38, q - 0.03, c)
    sack((0.49, 0, -0.01), 0.98, 0.49, 0.4, q + 0.02, d)
    sack((-0.24, 0.35, -0.25), 0.99, 0.48, 0.39, 0.03, b, C("turquoise"))
    sack((-0.23, 0.35, 0.235), 0.98, 0.49, 0.38, -0.05, a)
    sack((0.5, 0.35, 0.0), 0.97, 0.48, 0.38, q - 0.05, b, C("barn_red"))


@piece(457, dust=0.2, reach=0.6, ao=0.35, dust_h=0.6)
def pole(p):
    c = mix("wood_dark", "wood_grey", 0.5)
    p.log((0, 0, 0), (0.1, 7.0, 0.03), 0.13, 0.085, [dim(c, 0.1), lit(c, 0.12)], n=5, caps=(None, "flat"))
    bar(p, (-0.85, 6.42, 0.1), (1.0, 6.5, 0.1), 0.11, 0.13, c, caps=("flat", "flat"))
    bar(p, (-0.42, 6.4, 0.11), (0.08, 5.85, 0.1), 0.06, 0.05, dim(c, 0.1), up=(0, 0, 1))
    for x, y in ((-0.72, 6.49), (0.86, 6.56)):
        with p.at(x, y, 0.1):
            p.lathe([(0.1, 0), (0.05, 0.22)], 4, [C("turquoise"), lit("turquoise_light", 0.4)])
    p.face([(-0.1, 2.1, 0.145), (0.16, 2.1, 0.145), (0.16, 2.5, 0.14), (-0.1, 2.5, 0.14)], C("cart_yellow"), None, out=(0, 0, 1))


# ------------------------------------------------------------------ in the yard
def rubble(p, o, u, n, L, h, rows, k, col=None, t=0.03, holes=()):
    """Fieldstones in mortar, flat enough to be cheap. holes: (from, to) along u where the wall stops."""
    o, u, n, col = np.array(o, float), np.array(u, float), np.array(n, float), mix("stone", "stone_dark", 0.3) if col is None else col
    at = lambda a, b, d: o + u * a + v3(0, b, 0) + n * d
    marks = [0, *(x for q in holes for x in q), L]
    for a, b in zip(marks[::2], marks[1::2]):
        p.face([at(a, 0, 0), at(b, 0, 0), at(b, h, 0), at(a, h, 0)], dim("mud", 0.35), None, out=n)
        for r in range(rows):
            m = max(1, round(k * (b - a) / L))
            cut = [a] + [a + (b - a) * (i + (0.22 if r % 2 else -0.18) + p.j(0.16)) / m for i in range(1, m)] + [b]
            for s0, s1 in zip(cut, cut[1:]):
                y0, y1, c, e, d = h * r / rows + 0.012, h * (r + 1) / rows - 0.012, p.tone(col, 0.17, 0.035), 0.012, t + p.j(0.008)
                q = [at(s0 + e + p.j(0.012), y0, d), at(s1 - e + p.j(0.012), y0, d), at(s1 - e - abs(p.j(0.03)), y1 + p.j(0.012), d * 0.8), at(s0 + e + abs(p.j(0.03)), y1 + p.j(0.012), d * 0.8)]
                p.face(q, [dim(c, 0.16)] * 2 + [lit(c, 0.16)] * 2, None, out=n)


@piece(521, dust=0.2, reach=0.7, dust_h=0.4, ao=0.4)
def greenhouse(p):
    X, Z, K, E, R, M = 2.5, 1.8, 0.5, 2.05, 3.12, 1.3
    air, leafy_, red = mix("turquoise_light", "white", 0.42), mix("leaf", "leaf_dark", 0.3), mix("comb", "orange", 0.15)
    bar_ = lambda: p.tone(TRIM, 0.02, 0.01)

    def pane(q, n, plants=0.0, shine=False):
        """Glass nobody can see through: sky above, tomatoes below, both out of focus."""
        q, n = [np.array(a, float) for a in q], np.array(n, float)
        g = [mix(p.tone(air, 0.04, 0.02), leafy_, np.clip(plants * (1.25 - 0.9 * (a[1] - K) / (E - K)), 0, 0.7)) for a in q]
        g = [lit(c, 0.25 * np.clip((a[1] - 1.2) / 1.6, 0, 1)) for a, c in zip(q, g)]
        with p.effects(ao=0.1, dust=0, tint=0.2, grain=0.5):
            if plants:
                m = sum(q) / len(q) + (q[1] - q[0]) * p.j(0.22) + v3(0, p.j(0.14), 0)
                c = mix(p.tone(leafy_, 0.12, 0.03), air, 0.1)
                for i in range(len(q)):
                    p.face([m, q[i], q[(i + 1) % len(q)]], [c, g[i], g[(i + 1) % len(q)]], None, out=n)
                for _ in range(1 + (p.rng.random() < 0.15)):
                    f, s = m + (q[1] - q[0]) * p.j(0.25) + v3(0, p.j(0.2), 0) + n * 0.006, unit(q[1] - q[0]) * 0.13
                    rim = [f + s, f + v3(0, 0.13, 0), f - s, f - v3(0, 0.13, 0)]
                    for i in range(4):
                        p.face([f, rim[i], rim[(i + 1) % 4]], [mix(red, c, 0.15), mix(c, air, 0.06), mix(c, air, 0.06)], None, out=n)
            else:
                p.face(q, g, None, out=n)
            if shine and len(q) == 4:                      # a cloud went by while this was painted
                a, w = 0.15 + 0.3 * p.rng.random(), 0.16 + 0.12 * p.rng.random()
                lo, hi = (lambda t: q[0] + (q[1] - q[0]) * t + n * 0.005), (lambda t: q[3] + (q[2] - q[3]) * t + n * 0.005)
                p.face([lo(a), lo(a + w), hi(a + w + 0.22), hi(a + 0.22)], [lit(mix(air, "white", 0.55), 0.1)] * 2 + [C("white")] * 2, None, out=n)

    for (o, u, n, L, xs) in (((-X, 0, Z), (1, 0, 0), (0, 0, 1), 5.0, None), ((X, 0, -Z), (-1, 0, 0), (0, 0, -1), 5.0, None), ((X, 0, Z), (0, 0, -1), (1, 0, 0), 3.6, (0, 0.68, 1.34, 2.26, 2.92, 3.6)), ((-X, 0, -Z), (0, 0, 1), (-1, 0, 0), 3.6, (0, 0.9, 1.8, 2.7, 3.6))):
        o, u, n = (np.array(a, float) for a in (o, u, n))
        door = xs is not None and len(xs) == 6
        rubble(p, o, u, n, L, K, 2, 7 if L == 5 else 5, holes=((1.34, 2.26),) if door else ())
        at = lambda s, y, d=-0.03: o + u * s + v3(0, y, 0) + n * d
        xs = xs or [5.0 * i / 6 for i in range(7)]
        top = lambda s: E + (R - E) * (1 - abs(s - 1.8) / 1.8) if L < 5 else E
        for i, (a, b) in enumerate(zip(xs, xs[1:])):
            if not (door and i == 2):
                pane([at(a, K), at(b, K), at(b, M), at(a, M)], n, 0.55)
                pane([at(a, M), at(b, M), at(b, E), at(a, E)], n, 0, shine=i % 2 == 0)
            if L < 5:
                q = [at(a, E), at(b, E), at(b, top(b)), at(a, top(a))]
                if a < 1.8 < b:
                    q.insert(3, at(1.8, R))
                pane([t for j, t in enumerate(q) if np.linalg.norm(t - q[j - 1]) > 1e-3], n)
        for s in xs[1:-1]:
            strip(p, at(s, 0.04 if door and abs(s - 1.8) < 0.5 else K, -0.035), at(s, top(s) - 0.02, -0.035), n, 0.075, 0.06, bar_())
        rails = ((0, L),) if not door else ((0, 1.34), (2.26, L))
        for a, b in rails:
            strip(p, at(a, M, -0.035), at(b, M, -0.035), n, 0.06, 0.05, bar_(), bevel=0.012)
            strip(p, at(a, K + 0.045, -0.035), at(b, K + 0.045, -0.035), n, 0.1, 0.1, bar_(), bevel=0.03)
        strip(p, at(0, E, -0.035), at(L, E, -0.035), n, 0.11, 0.08, bar_())
    for x in (-X, X):
        for z in (-Z, Z):
            bar(p, (x * 0.985, K, z * 0.98), (x * 0.985, E + 0.03, z * 0.98), 0.13, 0.13, bar_(), up=(0, 0, 1))
    # Roof of glass. The fourth pane is up, the tomatoes asked for it.
    ov, sl = 0.14, (R - E) / Z
    ye, W = E - ov * sl + 0.03, X + 0.1
    for s in (1, -1):
        foot, head, n = v3(0, ye, s * (Z + ov)), v3(0, R + 0.03, 0), unit(v3(0, Z, s * (R - E)))
        at = lambda x, t, d=0.0: v3(x, 0, 0) + foot + (head - foot) * t + n * d
        xs = [-W + 2 * W * i / 6 for i in range(7)]
        for i, (a, b) in enumerate(zip(xs, xs[1:])):
            for k, (t0, t1) in enumerate(((0, 0.5), (0.5, 1))):
                if s > 0 and i == 3 and k:
                    p.face([at(a, t0), at(b, t0), at(b, t1), at(a, t1)], [dim(leafy_, 0.35)] * 2 + [dim(leafy_, 0.6)] * 2, None, out=n)
                    h, f = at(0, 0.97, 0.05), at(0, 0.5, 0.42) # hinged at the ridge, resting on a stick
                    for d, e, c, c2 in ((0, 0.0, bar_(), dim(TRIM, 0.25)), (0.012, 0.07, lit(air, 0.3), mix(air, leafy_, 0.25))):
                        l = unit(f - h)
                        m = unit(np.cross(l, (1, 0, 0))) * (1 if np.cross(l, (1, 0, 0))[1] > 0 else -1)
                        for side, col in ((1, c), (-1, c2)):
                            q = [f + (a + e, 0, 0) - l * e, f + (b - e, 0, 0) - l * e, h + (b - e, 0, 0) + l * e, h + (a + e, 0, 0) + l * e]
                            p.face([t + m * (d * side) for t in q], col, None, out=m * side)
                    stick(p, [at((a + b) / 2 + 0.2, 0.55), f + ((a + b) / 2 + 0.2, 0, 0)], 0.018, C("wood"))
                else:
                    pane([at(a, t0), at(b, t0), at(b, t1), at(a, t1)], n, 0, shine=(i * 2 + k) % 3 == 0)
        for i, x in enumerate(xs):
            strip(p, at(x, 0, -0.01), at(x, 1, -0.01), n, 0.13 if i in (0, 6) else 0.07, 0.06, bar_())
        strip(p, at(-W, 0.5, -0.01), at(W, 0.5, -0.01), n, 0.05, 0.05, bar_(), bevel=0.01)
        strip(p, at(-W, 0, 0.0) - v3(0, 0.02, 0), at(W, 0, 0.0) - v3(0, 0.02, 0), (0, 0, s), 0.13, 0.03, bar_())
        p.face([at(-W, 0, -0.06), at(W, 0, -0.06), at(W, 0.2, -0.06), at(-W, 0.2, -0.06)], dim(TRIM, 0.4), None, out=-n)
    bar(p, (-W - 0.02, R + 0.07, 0), (W + 0.02, R + 0.07, 0), 0.16, 0.12, bar_(), caps=("flat", "flat"))
    # Door
    d, c = X + 0.005, C("turquoise_dark")
    p.face([(d, 0.04, 0.42), (d, 0.04, -0.42), (d, 1.98, -0.42), (d, 1.98, 0.42)], [dim(c, 0.2)] * 2 + [c] * 2, None, out=(1, 0, 0))
    strip(p, (d, 0.2, 0), (d, 0.95, 0), (1, 0, 0), 0.62, 0.02, lit(c, 0.12), bevel=0.05)
    strip(p, (d, 1.08, 0), (d, 1.84, 0), (1, 0, 0), 0.62, 0.02, bar_(), bevel=0.03)
    p.face([(d + 0.024, 1.14, 0.25), (d + 0.024, 1.14, -0.25), (d + 0.024, 1.78, -0.25), (d + 0.024, 1.78, 0.25)], [mix(air, leafy_, 0.4)] * 2 + [lit(air, 0.3)] * 2, None, out=(1, 0, 0))
    chest(p, (d + 0.02, 0.98, -0.34), (0.05, 0.06, 0.06), C("cart_yellow"), omit="x")


@piece(523, dust=0.28, reach=0.9, dust_h=0.45, ao=0.55)
def logShed(p):
    X, Z, zr, yr, yf, yb = 2.5, 1.8, 0.62, 2.93, 2.46, 2.19
    grey = mix("wood_grey", "stone", 0.35)
    line = lambda z: yr - (yr - yf) * (z - zr) / (Z - zr) if z > zr else yr - (yr - yb) * (zr - z) / (Z + zr)
    wall(p, (X, 0, -Z), (-1, 0, 0), (0, 0, -1), 2 * X, yb, grey, w=0.52, splits=(), tone=(0.13, 0.03))
    wall(p, (X, 0, Z), (0, 0, -1), (1, 0, 0), 2 * Z, lambda s: line(Z - s) - 0.03, grey, w=0.58, splits=(), breaks=(Z - zr,), tone=(0.13, 0.03))
    wall(p, (-X, 0, -Z), (0, 0, 1), (-1, 0, 0), 2 * Z, lambda s: line(s - Z) - 0.03, grey, w=0.58, splits=(), breaks=(Z + zr,), tone=(0.13, 0.03))
    dark = dim(grey, 0.5)
    for s in (-1, 1):
        p.face([(s * (X - 0.05), 0, Z), (s * (X - 0.05), yf, Z), (s * (X - 0.05), yr, zr), (s * (X - 0.05), yb, -Z), (s * (X - 0.05), 0, -Z)], dark, None, out=(-s, 0, 0))
        strip(p, (s * X, 0.0, Z - 0.09), (s * X, yf - 0.02, Z - 0.09), (s, 0, 0), 0.2, 0.045, p.tone(OLD, 0.05))
        strip(p, (s * X, 0.0, -Z + 0.09), (s * X, yb - 0.02, -Z + 0.09), (s, 0, 0), 0.2, 0.045, p.tone(OLD, 0.05))
    p.face([(-X, 0, -Z + 0.05), (X, 0, -Z + 0.05), (X, yb, -Z + 0.05), (-X, yb, -Z + 0.05)], dark, None, out=(0, 0, 1))
    # Roof: cedar shingles, silver since the second winter.
    W, ov = X + 0.24, 0.27
    cedar = mix(mix("wood_grey", "stone_dark", 0.5), "wood_dark", 0.15)
    for s, ye, ze, rows in ((1, line(Z + ov), Z + ov, 3), (-1, line(-Z - ov), -Z - ov, 5)):
        up = v3(0, yr + 0.06 - ye, zr - ze)
        n = unit(v3(0, abs(up[2]), s * up[1]))
        shingles(p, (-W, ye, ze), (2 * W, 0, 0), up, n, rows, 6, cedar, 0.07, 0.14, 0.09)
        p.face([v3(-W, ye, ze) - n * 0.04, v3(W, ye, ze) - n * 0.04, v3(W, yr + 0.05, zr) - n * 0.04, v3(-W, yr + 0.05, zr) - n * 0.04], dim(grey, 0.55), None, out=-n)
        for x in (-W, W):
            strip(p, v3(x, ye - 0.02, ze) - n * 0.05, v3(x, yr + 0.03, zr) - n * 0.05, (1 if x > 0 else -1, 0, 0), 0.17, 0.03, p.tone(OLD, 0.06))
    bar(p, (-W - 0.02, yr + 0.1, zr), (W + 0.02, yr + 0.1, zr), 0.22, 0.09, lit(cedar, 0.12), caps=("flat", "flat"))
    for x in (-X + 0.1, 0.0, X - 0.1):
        c = p.tone(OLD, 0.07)
        bar(p, (x, 0, Z - 0.09), (x + p.j(0.02), yf - 0.1, Z - 0.09), 0.17, 0.17, c, up=(0, 0, 1))
        if x == 0:
            for s in (-1, 1):
                bar(p, (0, 1.95, Z - 0.09), (s * 0.5, yf - 0.16, Z - 0.09), 0.1, 0.1, p.tone(OLD, 0.07), up=(0, 0, 1))
    bar(p, (-X, yf - 0.13, Z - 0.09), (X, yf - 0.13, Z - 0.09), 0.16, 0.2, p.tone(OLD, 0.05), caps=("flat", "flat"))
    # The wood. Split in March, paid for in January.
    bark, heart = mix("wood_dark", "wood_grey", 0.3), mix("wood_light", "hay_light", 0.3)

    def end(x, y, zf, w, h, kind):
        z, c, e = zf + p.j(0.035), p.tone(heart, 0.13, 0.03), dim(p.tone(bark, 0.12), 0.1)
        if kind == "round":
            n, ph = 7, p.rng.random() * 6
            rim = [(x + w / 2 * (1 + 0.94 * math.cos(ph + TAU * i / n)), y + h / 2 * (1 + 0.94 * math.sin(ph + TAU * i / n)), z) for i in range(n)]
            for i in range(n):
                p.face([(x + w * 0.52, y + h * 0.48, z + 0.01), rim[i], rim[(i + 1) % n]], [lit(c, 0.2), mix(c, e, 0.45), mix(c, e, 0.45)], None, out=(0, 0, 1))
            return
        pts = {"quarter": [(0.03, 0.03), (0.97, 0.06), (0.86, 0.72), (0.12, 0.97)], "half": [(0.02, 0.08), (0.98, 0.03), (0.84, 0.8), (0.3, 0.97)], "wedge": [(0.05, 0.94), (0.5, 0.02), (0.97, 0.86)]}[kind]
        flip = p.rng.random() < 0.5
        q = [(x + w * (1 - a if flip else a), y + h * b, z) for a, b in pts]
        k = [lit(c, 0.22), lit(c, 0.06), mix(c, e, 0.55), mix(c, e, 0.4)][:len(q)]
        p.face(q, k, None, out=(0, 0, 1))

    for x0, x1, tops, zf in ((-2.38, -0.1, 7, 1.15), (-0.1, 2.38, 4, 0.5)):
        p.face([(x0, 0, zf - 0.07), (x1, 0, zf - 0.07), (x1, 0.27 * tops + 0.16, zf - 0.07), (x0, 0.27 * tops + 0.16, zf - 0.07)], dim("mud", 0.72), None, out=(0, 0, 1))
        y = 0.02
        for r in range(tops):
            big = r == 0
            h, x = 0.4 if big else 0.262, x0
            while x < x1 - 0.12:
                w = min(0.4 + p.j(0.03) if big else 0.33 + p.j(0.07), x1 - x)
                if x1 - x - w < 0.15:
                    w = x1 - x
                if r < tops - 1 or p.rng.random() < 0.8:
                    end(x, y, zf, w, h * (1 + p.j(0.06)), "round" if big or p.rng.random() < 0.08 else p.rng.choice(("quarter", "half", "wedge", "quarter")))
                x += w
            y += h
        k = 7
        ys = [y - 0.03 + (0.06 if i % 2 else -0.03) + p.j(0.02) for i in range(k + 1)]
        for i in range(k):
            a, b = x0 + (x1 - x0) * i / k, x0 + (x1 - x0) * (i + 1) / k
            c = p.tone(bark, 0.14)
            p.face([(a, ys[i], zf), (b, ys[i + 1], zf), (b, ys[i + 1], -Z + 0.06), (a, ys[i], -Z + 0.06)], [c, lit(c, 0.1), dim(c, 0.3), dim(c, 0.35)], None, out=(0, 1, 0))
    for r in range(7):                                     # the flank of the tall stack
        y0, y1, c = (0 if r == 0 else 0.16 + 0.262 * r), 0.42 + 0.262 * r, p.tone(bark, 0.14)
        p.face([(-0.1, y0, 1.15), (-0.1, y0, 0.4), (-0.1, y1, 0.4), (-0.1, y1, 1.15)], [dim(c, 0.45)] * 2 + [lit(c, 0.05)] * 2, None, out=(1, 0, 0))
    # Chopping block, with the axe where he left it in the middle of a thought
    c = p.tone(bark, 0.06)
    with p.at(1.4, 0, 1.2):
        p.lathe([(0.3, 0), (0.265, 0.12), (0.27, 0.44)], 8, [dim(c, 0.2), c, lit(c, 0.1)], crease=60, facet=0.3)
        for i in range(8):
            a, b = (TAU * i / 8 for i in (i, i + 1))
            p.face([(0.02, 0.45, 0.01), (0.27 * math.sin(a), 0.44, 0.27 * math.cos(a)), (0.27 * math.sin(b), 0.44, 0.27 * math.cos(b))], [lit(heart, 0.25), dim(heart, 0.15), dim(heart, 0.15)], None, out=(0, 1, 0))
        with p.at(0.04, 0.45, 0.02, rz=0.62, ry=0.5):
            bar(p, (0, 0.06, 0), (0, 0.84, 0), 0.04, 0.05, C("wood_light"), up=(0, 0, 1), caps=(None, "flat"))
            m = C("metal")
            p.slab([(-0.16, -0.03), (-0.15, 0.2), (-0.03, 0.14), (0.07, 0.15), (0.07, 0.05), (-0.03, 0.05)], 0.05, m, side=lit(m, 0.35))
    for x, z, a in ((0.75, 1.42, 0.5), (2.0, 1.05, -0.9)):
        with p.at(x, 0.0, z, ry=a):
            c = p.tone(heart, 0.1)
            p.sweep([(0, 0.0, -0.2), (0, 0.0, 0.2)], [(-0.1, 0), (0.1, 0), (0.0, 0.15)], c, tags=[0] * 3, caps=("flat", "flat"), skip=(0,), cap_col=lit(c, 0.2))


@piece(525, dust=0.25, reach=0.5, dust_h=0.3, ao=0.5)
def pump(p):
    T, n = C("turquoise"), 7
    chest(p, (-0.5, 0, 0), (0.46, 0.1, 0.5), p.tone(mix("stone", "stone_dark", 0.25), 0.05), taper=0.92)
    with p.at(-0.5, 0.09, 0):
        p.lathe([(0.17, 0), (0.15, 0.05), (0.08, 0.1), (0.075, 0.6), (0.118, 0.64), (0.115, 0.87), (0.055, 0.95), (0.05, 1.04)], n,
                [dim(T, 0.25), lit(T, 0.15), dim(T, 0.15), T, lit(T, 0.2), lit(T, 0.05), dim(T, 0.1), lit(T, 0.2)], crease=50)
    p.sweep([(-0.42, 0.83, 0), (-0.22, 0.84, 0), (-0.1, 0.77, 0), (-0.08, 0.68, 0)], ngon(0.045, 5), [T, lit(T, 0.08), T, lit(T, 0.3)], tags=[0] * 5, caps=(None, "flat"), up=(0, 0, 1), scale=[1.2, 1, 0.9, 1.1], cap_col=C("ink"))
    # The handle. It goes up by itself on windy nights, or so the goose says.
    p.sweep([(-0.4, 1.1, 0), (-0.53, 1.2, 0), (-0.66, 1.15, 0), (-0.735, 0.96, 0), (-0.765, 0.66, 0)], [(-0.02, -0.027), (0.02, -0.027), (0.02, 0.027), (-0.02, 0.027)], [dim(T, 0.1), lit(T, 0.05), T, T, lit(T, 0.3)], tags=[0] * 4, caps=("flat", "flat"), up=(0, 0, 1), scale=[1, 1.25, 1.1, 1, 1.35], crease=70)
    bar(p, (-0.5, 1.1, 0), (-0.5, 1.32, 0), 0.03, 0.06, dim(T, 0.12), up=(0, 0, 1), caps=(None, "flat"))
    # Trough
    x0, x1, z1, H = -0.2, 0.72, 0.36, 0.49
    for o, u, n_, L, k in (((x0, 0, z1), (1, 0, 0), (0, 0, 1), 0.92, 3), ((x1, 0, -z1), (-1, 0, 0), (0, 0, -1), 0.92, 2), ((x1, 0, z1), (0, 0, -1), (1, 0, 0), 0.72, 2), ((x0, 0, -z1), (0, 0, 1), (-1, 0, 0), 0.72, 1)):
        rubble(p, o, u, n_, L, H, 2, k)
    st, O, I = mix("stone", "white", 0.12), (x0 - 0.03, x1 + 0.03, z1 + 0.03), (x0 + 0.11, x1 - 0.11, z1 - 0.11)
    ring = lambda q, y: [v3(q[0], y, q[2]), v3(q[1], y, q[2]), v3(q[1], y, -q[2]), v3(q[0], y, -q[2])]
    a, b, c, d = ring(O, 0.475), ring(O, 0.55), ring(I, 0.55), ring(I, 0.3)
    for i in range(4):
        j, k, m = (i + 1) % 4, p.tone(st, 0.08, 0.02), v3(0.26, 0.5, 0)
        p.face([b[i], b[j], c[j], c[i]], lit(k, 0.18), None, out=(0, 1, 0))
        p.face([a[i], a[j], b[j], b[i]], [k, k, lit(k, 0.12), lit(k, 0.12)], None, away=m)
        p.face([d[i], d[j], c[j], c[i]], [dim(k, 0.5)] * 2 + [dim(k, 0.2)] * 2, None, out=m - (d[i] + d[j]) / 2)
    with p.effects(ao=0.2, tint=0.2):
        w = mix("turquoise_dark", "denim", 0.35)
        p.face(ring(I, 0.47), [w, lit(w, 0.12), lit(w, 0.35), dim(w, 0.15)], None, out=(0, 1, 0))
        p.face([(0.1, 0.474, 0.06), (0.3, 0.474, 0.12), (0.5, 0.474, 0.1), (0.24, 0.474, 0.03)], lit(w, 0.4), None, out=(0, 1, 0))
    weeds(p, [(-0.24, 0.33)], h=0.2)


@piece(527, dust=0.2, reach=0.4, dust_h=0.2, ao=0.55)
def milkCans(p):
    w = mix("wood_grey", "wood", 0.4)
    for z in (-0.2, 0.2):
        chest(p, (p.j(0.01), 0.24, z), (1.48, 0.07, 0.37), p.tone(w, 0.08))
    for x in (-0.58, 0.58):
        chest(p, (x, 0, 0), (0.1, 0.24, 0.66), dim(p.tone(w, 0.08), 0.12), omit="Y", taper=0.94)
    bar(p, (-0.55, 0.13, 0), (0.55, 0.13, 0), 0.05, 0.09, dim(w, 0.15))
    for i, (x, z, s, ry) in enumerate(((-0.46, 0.02, 1.0, 0.3), (0.02, -0.07, 0.97, 0.9), (0.48, 0.06, 1.0, -0.5))):
        m, n = p.tone(mix("metal", "white", 0.22), 0.05, 0.01), 7
        dent = {(p.rng.randrange(n), 1): 0.84, (p.rng.randrange(n), 0): 0.92}
        with p.at(x, 0.31, z, ry=ry, s=s):
            p.lathe([(0.185, 0.0), (0.19, 0.35), (0.095, 0.49), (0.095, 0.57)], n, [dim(m, 0.25), m, lit(m, 0.12), dim(m, 0.15)], crease=55, radial=lambda k, r: dent.get((k, r), 1.0), phase=0.2)
            if i == 1:                                     # somebody looked inside
                p.face([(0.095 * math.sin(TAU * k / 7 + 0.2), 0.569, 0.095 * math.cos(TAU * k / 7 + 0.2)) for k in range(7)], dim(m, 0.75), None, out=(0, 1, 0))
            with p.at(0.07, 0.6, 0.02, rz=-0.42) if i == 1 else p.at(0, 0.54, 0):
                p.lathe([(0.13, 0.0), (0.135, 0.06), (0.05, 0.115), (0, 0.12)], n, [dim(m, 0.3), lit(m, 0.12), m, lit(m, 0.3)], crease=50, phase=0.2)
            for a in ((0.0, math.pi), (), (0.0,))[i]:
                stick(p, [(0.1 * math.cos(a), 0.53, 0), (0.2 * math.cos(a), 0.47, 0), (0.18 * math.cos(a), 0.36, 0)], 0.014, dim(m, 0.35))


@piece(529, dust=0.06, reach=0.4, dust_h=0.1, ao=0.35)
def hydrangea(p):
    deep, leaf_, young = (mix(c, "turquoise_dark", 0.14) for c in (mix("leaf_dark", "leaf", 0.35), mix("leaf_dark", "leaf", 0.75), mix("leaf", "leaf_light", 0.5)))
    out = lambda a, y: 0.5 * math.sqrt(max(0.0, 1 - (max(0.0, y) / 1.0) ** 2.4)) * (1 + 0.07 * math.sin(3 * a + 1) + 0.05 * math.sin(5 * a))
    at = lambda a, y, d=0.0: v3(math.sin(a) * (out(a, y) + d), y, math.cos(a) * (out(a, y) + d))
    lean = lambda a, y: unit(v3(math.sin(a), 0.15 + 1.6 * (max(0.0, y) / 1.0) ** 3, math.cos(a)))
    n, rows = 7, (-0.03, 0.4, 0.72, 0.92)
    g = p.group(facet=0.3)
    R = [[at(TAU * (i + 0.5 * (k % 2)) / n, y, -0.03) for i in range(n)] for k, y in enumerate(rows)]
    c = lambda q: mix(deep, leaf_, np.clip(q[1] * 1.1, 0, 1))
    for k, (A, B) in enumerate(zip(R, R[1:])):
        for i in range(n):
            j = (i + 1) % n
            for t in ((A[i], A[j], B[i]), (A[j], B[j], B[i])) if k % 2 == 0 else ((A[i], A[j], B[j]), (A[i], B[j], B[i])):
                p.face(t, [c(q) for q in t], g, away=(0, 0.2, 0))
    for i in range(n):
        p.face([R[-1][i], R[-1][(i + 1) % n], (0, 0.99, 0)], [c(q) for q in (R[-1][i], R[-1][i], (0, 0.99, 0))], g, out=(0, 1, 0))

    def leaf_at(a, y, l):
        """Folded along the rib, tip down. Its underside is nobody's business."""
        nn, o, k = lean(a, y), at(a, y, -0.03), p.tone(mix(leaf_, young, np.clip(y * 0.7 + p.j(0.3), 0, 1)), 0.1, 0.02)
        t, b = y, a + p.j(0.5) * l / max(0.15, out(a, y))
        while np.linalg.norm(at(b, t) - o) < l and t > 0:
            t -= 0.01
        e = at(b, t, 0.035)
        e[1] = max(e[1], 0.0)
        d = unit(e - o)
        s = unit(np.cross(d, nn))
        m, soft = o + d * l * 0.42 + nn * 0.05, unit(nn + v3(0, 0.5, 0))
        for w, sh in ((1, 0.1), (-1, -0.06)):
            p.face([o + nn * 0.03, m + s * w * l * 0.43 - nn * 0.035, e], [dim(k, 0.3), lit(k, 0.06 + sh), lit(k, 0.2 + sh)], None, out=nn, shade=unit(soft + s * w * 0.3))
    with p.effects(ao=0.25, tint=0.4):
        for i in range(13):                                # the skirt, down to the grass
            leaf_at(TAU * (i + p.j(0.2)) / 13, 0.27 + p.j(0.05), 0.33 + p.j(0.03))
        for k, y, l in ((12, 0.5, 0.35), (10, 0.75, 0.34), (6, 0.93, 0.3)):
            for i in range(k):
                leaf_at(TAU * (i + 0.5 * (k == 12) + p.j(0.25)) / k, y + p.j(0.05), l + p.j(0.03))
        hues = (C("#6486C4"), C("#9B86CC"), C("#7BA0D4"), C("#8A8FD2"), C("#B592CA"))
        for i in range(16):
            y = 0.24 + 0.71 * (1 - ((15 - i + 0.5) / 16) ** 1.15)
            a = TAU * i * 0.382 + 0.4 + p.j(0.2)
            nn = unit(lean(a, y) + v3(0, 0.35, 0))
            m, r = at(a, y, -0.005), 0.128 + p.j(0.022)
            if i == 15:
                m, nn = v3(0.03, 0.99, 0.02), unit(v3(0.2, 1, 0.25))
            k = p.tone(hues[(i * 3 + p.rng.randrange(2)) % 5], 0.05, 0.02)
            s = unit(np.cross(nn, v3(0.3, 1, 0.2) if abs(nn[1]) < 0.9 else v3(1, 0, 0)))
            t, ph = np.cross(s, nn), p.rng.random() * 6
            rim = lambda q, h, z, w: [m + nn * h + (s * math.cos(ph + TAU * (v + w) / z) + t * math.sin(ph + TAU * (v + w) / z)) * q * (1 + p.j(0.07)) for v in range(z)]
            A, B = rim(r, 0.0, 6, 0), rim(r * 0.52, r * 0.42, 3, 1 / 6)
            e = lambda v: p.tone(lit(k, v) if v > 0 else dim(k, -v), 0.05, 0.015)
            for v in range(3):                             # every flower in the head has its own opinion about blue
                a0, a1, a2, b0, b1 = A[2 * v], A[2 * v + 1], A[(2 * v + 2) % 6], B[v], B[(v + 1) % 3]
                p.face([a0, a1, b0], e(-0.04), None, out=nn)
                p.face([a1, a2, b0], e(0.06), None, out=nn)
                p.face([a2, b1, b0], e(-0.1), None, out=nn)
            p.face(B, e(0.16), None, out=nn)


@piece(531, dust=0.15, reach=0.8, dust_h=0.4, ao=0.5)
def poplar(p):
    bark = mix("wood_grey", "stone_dark", 0.4)
    p.sweep([(0, -0.02, 0), (0.01, 0.35, 0), (0.0, 1.7, 0.0)], ngon(1, 6), [dim(bark, 0.25), bark, dim(bark, 0.15)], tags=[0] * 6, caps=(None, None), up=(0, 0, 1), scale=[0.25, 0.165, 0.13], facet=0.35)
    deep, mid, light = mix("leaf_dark", "leaf", 0.6), mix("leaf", "leaf_light", 0.35), mix("leaf_light", "hay", 0.3)
    lean = lambda y: v3(0.26 * (max(0, y - 4) / 5) ** 2, 0, 0.08 * (max(0, y - 4) / 5) ** 2)
    paint = lambda y: (lambda k: mix(deep, mid, k * 2) if k < 0.5 else mix(mid, light, k * 2 - 1))(np.clip(0.15 + 0.62 * (y - 1.3) / 7 + p.j(0.12), 0, 1))
    with p.effects(ao=0.5, tint=0.5):
        # What holds it together
        n, g = 6, p.group(facet=0.25, crease=80)
        R = [[v3(math.sin(TAU * (i + 0.5 * (k % 2)) / n) * r, y, math.cos(TAU * (i + 0.5 * (k % 2)) / n) * r) + lean(y) for i in range(n)] for k, (y, r) in enumerate(((1.22, 0.12), (2.3, 0.4), (3.7, 0.5), (5.8, 0.34)))]
        for k, (A, B) in enumerate(zip(R, R[1:])):
            c, e = dim(paint(A[0][1]), 0.22), dim(paint(B[0][1]), 0.18)
            for i in range(n):
                j = (i + 1) % n
                for t in ((A[i], A[j], B[i]), (A[j], B[j], B[i])) if k % 2 == 0 else ((A[i], A[j], B[j]), (A[i], B[j], B[i])):
                    p.face(t, [c if q[1] < B[0][1] - 0.5 else e for q in t], g, away=(0, t[0][1], 0))

        def flame(a, d, y0, h, r):
            """Pointed above, pointed below, in a hurry to get up."""
            n, ph, g, o = 6, p.rng.random() * 6, p.group(facet=0.25, crease=85), v3(math.sin(a), 0, math.cos(a))
            c, ym = p.tone(paint(y0 + h * 0.45), 0.05, 0.012), y0 + h * 0.42
            m = o * d + lean(ym) + v3(0, ym, 0)
            rim = [m + v3(math.sin(ph + TAU * i / n), 0, math.cos(ph + TAU * i / n)) * r * (1 + p.j(0.13)) + v3(0, p.j(0.16), 0) for i in range(n)]
            lo, hi = o * d * 0.45 + v3(0, y0, 0) + lean(y0), o * d * 0.5 + v3(0, y0 + h, 0) + lean(y0 + h)
            for i in range(n):
                j = (i + 1) % n
                p.face([lo, rim[i], rim[j]], [dim(c, 0.36), dim(c, 0.06), dim(c, 0.06)], g, away=m)
                p.face([rim[i], rim[j], hi], [dim(c, 0.06), dim(c, 0.06), lit(c, 0.3)], g, away=m)
        for k, y0, h, d, r in ((4, 1.3, 2.3, 0.2, 0.3), (5, 1.95, 2.9, 0.42, 0.36), (4, 3.4, 2.9, 0.4, 0.37), (4, 4.9, 2.6, 0.26, 0.31), (2, 6.1, 2.5, 0.12, 0.27)):
            for i in range(k):
                flame(TAU * (i + 0.37 * y0) / k + p.j(0.15), d, y0 + p.j(0.14) + 0.16 * (i % 2), h + p.j(0.2), r)


@piece(533, dust=0.1, reach=0.3, dust_h=0.1, ao=0.35)
def lavender(p):
    sage, pale = mix("leaf_dark", "stone", 0.28), mix(mix("leaf", "grass_light", 0.4), "turquoise_light", 0.22)
    violet, rose_ = C("#6A4FB6"), C("#9C7CD6")
    for i in range(6):
        x, w = -1.66 + 0.664 * i + p.j(0.02), 0.31 + p.j(0.012)
        n, ph = 6, p.rng.random() * 6
        rag = [1 + p.j(0.08) for _ in range(n)]
        with p.at(x, 0, p.j(0.03)):
            p.lathe([(w, 0), (w * 0.88, 0.19), (0, 0.36)], n, [dim(sage, 0.4), mix(sage, pale, 0.45), pale], phase=ph, crease=85, facet=0.15, radial=lambda k, r: (rag[k] if r < 2 else 1, 0))
            with p.effects(ghost=True, ao=0.0, tint=0.0):
                for k in range(26):                        # the bees know every one of them
                    a, d = TAU * k * 0.382 + ph, 0.03 + 0.25 * math.sqrt((k + 0.5) / 26)
                    o = v3(math.sin(a) * d, 0.34 - d * 0.75, math.cos(a) * d * 1.15)
                    l = v3(math.sin(a) * d * 0.45 + p.j(0.03), 0.4 + p.j(0.05) - d * 0.3, math.cos(a) * d * 0.6)
                    s, c = v3(math.cos(a * 1.7), 0, -math.sin(a * 1.7)) * 0.062, p.tone(mix(violet, rose_, p.rng.random() * 0.7), 0.07, 0.02)
                    blade(p, o, o + l * 0.6 + s, o + l, [mix(pale, c, 0.15), c, lit(mix(c, rose_, 0.5), 0.15)], unit(v3(math.sin(a) * 0.3, 1, math.cos(a) * 0.3)))


@piece(535, dust=0.12, reach=0.8, dust_h=0.35, ao=0.45)
def birch(p):
    white, ink_ = mix("white", "stone", 0.12), mix("ink", "wood_dark", 0.35)
    spine = [(0, -0.02, 0), (0.02, 0.5, 0), (-0.05, 1.7, 0.03), (0.06, 3.1, -0.02), (0.05, 6.2, 0)]
    p.sweep(spine, ngon(1, 5), [dim(white, 0.45), dim(white, 0.05), white, lit(white, 0.1), dim(white, 0.25)], tags=[0] * 5, caps=(None, None), up=(0, 0, 1), scale=[0.21, 0.165, 0.145, 0.12, 0.03], crease=80, facet=0.1)
    at = lambda y: np.array([np.interp(y, [q[1] for q in spine], [q[k] for q in spine]) for k in range(3)])
    ends = []
    for a, y, l, h in ((0.7, 2.5, 1.05, 1.65), (2.9, 2.9, 1.0, 1.75), (4.9, 3.4, 0.9, 1.5)):
        o, d = at(y), v3(math.sin(a), 0, math.cos(a))
        stick(p, [o, o + d * l * 0.55 + v3(0, h * 0.4, 0), o + d * l + v3(0, h, 0)], 0.055, [dim(white, 0.12), dim(white, 0.05), dim(white, 0.25)], scale=[1, 0.75, 0.35], crease=90)
        ends.append(o + d * l + v3(0, h, 0))
        f, s = o + d * 0.16 + v3(0, -0.07, 0), v3(d[2], 0, -d[0]) * 0.085  # the dark brow under every limb
        p.face([f - s, f + s, f + v3(0, 0.17, 0) - d * 0.02], ink_, None, out=d)
    for i in range(10):                                    # somebody has been counting on it
        y, a = 0.3 + 0.3 * i + p.j(0.08), i * 2.4 + p.j(0.5)
        d, r = v3(math.sin(a), 0, math.cos(a)), np.interp(y, [0.5, 1.7, 3.1, 4.6], [0.165, 0.145, 0.12, 0.08])
        s, o, w, h = v3(d[2], 0, -d[0]), at(y) + d * (r * 0.96), r * (0.5 + 0.3 * p.rng.random()), 0.03 + 0.025 * p.rng.random()
        p.face([o - s * w, o - v3(0, h, 0) + s * w * 0.3, o + s * w, o + v3(0, h, 0) - s * w * 0.2], ink_, None, out=d)
    deep, light = mix(mix("leaf", "leaf_light", 0.5), "turquoise", 0.05), lit(mix(mix("leaf_light", "grass_light", 0.35), "turquoise_light", 0.08), 0.14)
    shade_ = lambda y: np.clip(0.2 + 0.22 * (y - 3.4) + p.j(0.15), 0, 1)
    spots = [(ends[0] + (0, 0.1, 0), 0.44), (ends[0] - (0.1, 0.55, 0.1), 0.38), (ends[1] + (0, 0.1, 0), 0.42), (ends[1] + (0.05, -0.6, 0.15), 0.36), (ends[2] + (0, 0.1, 0), 0.4), (at(6.1), 0.38)]
    spots += [(at(5.5) + (0.35, 0, 0.25), 0.4), (at(5.3) + (-0.35, 0, -0.3), 0.42), (at(4.7) + (0.3, 0, -0.6), 0.42), (at(4.5) + (-0.15, 0, 0.65), 0.42), (at(3.9) + (0.5, 0, -0.55), 0.34)]
    twigs = []
    with p.effects(ao=0.5, tint=0.5):
        for m, r in spots:
            n, ph, g = 5, p.rng.random() * 6, p.group(facet=0.45, crease=90)
            m = m + v3(p.j(0.06), p.j(0.08), p.j(0.06))
            c = p.tone(mix(deep, light, shade_(m[1])), 0.05, 0.015)
            ring = lambda y, q, o: [m + v3(math.sin(ph + TAU * (i + o) / n) * q * (1 + p.j(0.14)), y * r + p.j(0.05), math.cos(ph + TAU * (i + o) / n) * q * (1 + p.j(0.14))) for i in range(n)]
            A, B, lo, hi = ring(-0.3, r, 0), ring(0.45, r * 0.7, 0.5), m + v3(p.j(0.1), -1.5 * r, p.j(0.1)), m + v3(p.j(0.1), 1.2 * r, p.j(0.1))
            for i in range(n):
                j = (i + 1) % n
                p.face([lo, A[i], A[j]], [dim(c, 0.3), dim(c, 0.1), dim(c, 0.1)], g, away=m)
                p.face([A[i], A[j], B[i]], [dim(c, 0.1), dim(c, 0.1), lit(c, 0.1)], g, away=m)
                p.face([A[j], B[j], B[i]], [dim(c, 0.1), lit(c, 0.1), lit(c, 0.1)], g, away=m)
                p.face([B[i], B[j], hi], [lit(c, 0.1), lit(c, 0.1), lit(c, 0.28)], g, away=m)
            twigs += [(m, r)] * (r > 0.35)
    with p.effects(ghost=True, ao=0.0, tint=0.0):
        for i, (m, r) in enumerate(twigs):                 # loose leaves, hanging from twigs too thin to paint
            a = i * 2.4 + p.j(0.3)
            d = v3(math.sin(a), 0, math.cos(a))
            o = m + d * r * (0.78 + 0.12 * p.rng.random()) - v3(0, r * (0.25 + 0.25 * p.rng.random()), 0)
            s, c = v3(d[2], 0, -d[0]) * (0.15 + p.j(0.03)) + v3(0, p.j(0.05), 0), p.tone(mix(deep, light, shade_(o[1])), 0.08, 0.02)
            blade(p, o - s, o + s, o + d * (0.06 + p.j(0.05)) - v3(0, 0.42 + p.j(0.1), 0), [dim(c, 0.12), dim(c, 0.08), lit(c, 0.22)], unit(d + v3(0, 0.8, 0)))


@piece(537, dust=0.25, reach=0.4, dust_h=0.15, ao=0.5)
def stump(p):
    bark, wood = mix("wood_dark", "wood_grey", 0.35), mix("wood_light", "hay_light", 0.35)
    n, H = 9, 0.42
    root = [(1.0, 0.72, 0.8)[i % 3] + p.j(0.05) for i in range(n)]
    rag = [1 + p.j(0.05) for _ in range(n)]
    with p.at(ry=0.4):
        m0 = len(p.faces)
        p.lathe([(0.41, 0.0), (0.315, 0.12), (0.3, 0.3), (0.29, H)], n, [dim(bark, 0.25), bark, lit(bark, 0.08), lit(bark, 0.16)], crease=70, facet=0.35, radial=lambda k, r: root[k] * 0.98 if r == 0 else rag[k])
        moss = mix("leaf", "grass", 0.45)                  # on the shady side, as far up as it dared
        for f in p.faces[m0:]:
            for i, q in enumerate(f.p):
                k = np.clip(1.15 - q[1] * 3.4, 0, 1) * np.clip(-(q[0] * 0.5 + q[2]) * 4.5, 0, 1)
                f.c[i] = mix(f.c[i], p.tone(moss, 0.1), 0.85 * k)
        ring = lambda q, e=0.0: [v3(math.sin(TAU * k / n) * q * rag[k] + e, H + 0.001, math.cos(TAU * k / n) * q * rag[k] + e * 0.6) for k in range(n)]
        R = [ring(0.29), ring(0.25, 0.003), ring(0.12, 0.018)]
        cols = [(None, lit(bark, 0.05)), (lit(wood, 0.28), lit(wood, 0.28)), (dim(wood, 0.2), None)]
        with p.effects(ao=0.2, tint=0.3):
            for a, b, ca, cb in zip(R, R[1:], cols, cols[1:]):  # as many rings as we could count before tea
                for k in range(n):
                    j = (k + 1) % n
                    p.face([a[k], a[j], b[j], b[k]], [p.tone(ca[1], 0.03)] * 2 + [p.tone(cb[0], 0.03)] * 2, None, out=(0, 1, 0))
            p.face(R[-1], lit(wood, 0.16), None, out=(0, 1, 0))
            p.face([(0.03, H + 0.004, 0.0), (0.25, H + 0.004, 0.085), (0.24, H + 0.004, 0.115)], dim(bark, 0.4), None, out=(0, 1, 0))
    cap = mix("comb", "orange_dark", 0.45)
    for x, z, h, r in ((0.2, 0.33, 0.13, 0.062), (0.3, 0.27, 0.085, 0.045), (0.1, 0.375, 0.07, 0.04)):
        with p.at(x * 0.97, 0, z * 0.97, rz=-0.1, rx=0.1):
            stick(p, [(0, 0, 0), (0, h, 0)], r * 0.34, [dim("cream", 0.15), C("cream")])
            c = p.tone(cap, 0.08, 0.02)
            p.lathe([(r, h * 0.86), (r * 0.66, h * 0.86 + r * 0.55), (0, h * 0.86 + r * 0.72)], 5, [(dim("cream", 0.2), dim(c, 0.1)), lit(c, 0.1), lit(c, 0.35)], crease=80)


@piece(539, dust=0.15, reach=1.0, dust_h=0.45, ao=0.45)
def willow(p):
    bark = mix(mix("wood_grey", "stone_dark", 0.35), "wood_dark", 0.3)
    p.sweep([(0, -0.02, 0), (0.0, 0.4, 0), (-0.06, 1.5, 0.04), (0.04, 2.8, 0.0)], ngon(1, 6), [dim(bark, 0.3), bark, lit(bark, 0.12), bark], tags=[0] * 6, caps=(None, None), up=(0, 0, 1), scale=[0.44, 0.36, 0.32, 0.27], facet=0.45)
    top, tip = mix("leaf", "leaf_light", 0.3), lit(mix(mix("leaf_light", "grass_light", 0.5), "sunflower", 0.26), 0.12)
    deep, n = mix("leaf_dark", "leaf", 0.5), 10
    knots = []
    for k in range(n):                                     # where the limbs give up and the hair begins
        a, far = TAU * (k + p.j(0.16)) / n, k % 2 == 0
        knots.append((a, v3(math.sin(a), 0, math.cos(a)) * (1.95 if far else 1.3) + v3(0, (4.75 if far else 5.35) + p.j(0.2), 0)))
    for k in range(0, n, 2):
        a, e = knots[k]
        d = v3(math.sin(a), 0, math.cos(a))
        stick(p, [v3(0.04, 2.45, 0) + d * 0.1, d * 0.75 + v3(0.02, 3.9, 0), e - d * 0.12 - v3(0, 0.03, 0)], 0.15, [bark, lit(bark, 0.08), dim(bark, 0.15)], scale=[1, 0.72, 0.3], facet=0.3)
        stick(p, [d * 0.72 + v3(0.02, 3.8, 0), knots[k + 1][1] * (0.92, 1, 0.92)], 0.08, [bark, dim(bark, 0.2)], scale=[1, 0.4])

    def strand(o, a, reach, y1, w, bend):
        """Goes out a little, thinks better of it, and hangs."""
        d = v3(math.sin(a), 0, math.cos(a))
        s = unit(v3(d[2], 0, -d[0]) + d * p.j(0.8)) * w / 2
        sh = o + d * reach * 0.55 - v3(0, 0.05 + 0.36 * reach, 0)
        e, c, up = o + d * reach + v3(p.j(0.06), y1 - o[1], p.j(0.06)), p.tone(top, 0.09, 0.02), unit(d * 0.3 + v3(0, 1, 0))
        blade(p, o, sh - s, sh + s, [dim(c, 0.12), c, c], up)
        if bend:
            m = sh * 0.5 + e * 0.5 + d * 0.1 * reach
            foil(p, [sh - s, sh + s, m + s * 0.72, m - s * 0.72], [c, c, mix(c, tip, 0.5), mix(c, tip, 0.5)], up)
            sh, s, c = m, s * 0.72, mix(c, tip, 0.5)
        blade(p, sh - s, sh + s, e, [c, c, tip], up)
    with p.effects(ghost=True, ao=0.0, tint=0.0):
        for k, (a, o) in enumerate(knots):
            low = (0.85, 1.45, 1.1, 1.8, 0.95)[k * 3 % 5]
            for i in range(12):
                f = (i + 0.5) / 12 * 2 - 1
                strand(o + v3(p.j(0.08), 0.1 + p.j(0.1), p.j(0.08)), a + f * 1.25 + p.j(0.12), (0.92 if k % 2 == 0 else 0.8) * (0.45 + 0.55 * ((i * 5) % 12) / 11), low + 0.75 * p.rng.random() * (1 if i % 3 else 0.2), 0.19 + p.j(0.03), i % 6 == 2)
        for k in range(4):                                 # the parting
            b = TAU * k / 4 + 0.4
            o = v3(math.sin(b) * 0.4, 6.15 + p.j(0.12), math.cos(b) * 0.4)
            for i in range(9):
                strand(o, b + (i - 4) * 0.33 + p.j(0.1), 0.6 + 0.35 * p.rng.random(), 4.3 + p.j(0.45), 0.2 + p.j(0.02), False)
    with p.effects(ao=0.3, tint=0.5):
        for m, r in [(v3(0.05, 5.85, 0), 0.62)] + [(knots[k][1] * (0.86, 1, 0.86) + (0, 0.02, 0), 0.4) for k in (0, 3, 5, 8)]:
            z, ph, g = 5, p.rng.random() * 6, p.group(facet=0.35, crease=90)
            ring = lambda y, q, o: [m + v3(math.sin(ph + TAU * (i + o) / z) * q * (1 + p.j(0.14)), y * r + p.j(0.05), math.cos(ph + TAU * (i + o) / z) * q * (1 + p.j(0.14))) for i in range(z)]
            A, B, lo, hi = ring(-0.15, r, 0), ring(0.4, r * 0.75, 0.5), m - v3(0, 0.6 * r, 0), m + v3(0, 0.8 * r, 0)
            for i in range(z):
                j = (i + 1) % z
                p.face([lo, A[i], A[j]], [dim(deep, 0.2), deep, deep], g, away=m)
                p.face([A[i], A[j], B[i]], [deep, deep, mix(deep, top, 0.5)], g, away=m)
                p.face([A[j], B[j], B[i]], [deep, mix(deep, top, 0.5), mix(deep, top, 0.5)], g, away=m)
                p.face([B[i], B[j], hi], [mix(deep, top, 0.5), mix(deep, top, 0.5), top], g, away=m)


@piece(541, dust=0.2, reach=0.5, dust_h=0.2, ao=0.45)
def jetty(p):
    old = mix("wood_grey", "stone", 0.3)
    n, z0, z1 = 10, -2.2, 0.8
    for x in (-0.48, 0.48):
        chest(p, (x, -0.08, (z0 + z1) / 2), (0.12, 0.17, z1 - z0 - 0.06), dim(old, 0.35), omit="Y")
    for i in range(n):
        a, b = z0 + (z1 - z0) * i / n + 0.01, z0 + (z1 - z0) * (i + 1) / n - 0.01
        w0, w1, t, y = 0.64 + p.j(0.02), 0.64 + p.j(0.02), p.j(0.01), 0.155 + p.j(0.006)
        c = p.tone(old, 0.13, 0.03)
        q = [v3(-w0, y, a + t), v3(w1, y, a - t), v3(w1, y + p.j(0.006), b - t), v3(-w0, y, b + t)]
        p.face(q, [lit(c, 0.15 + p.j(0.08)) for _ in q], None, out=(0, 1, 0))
        lo = [v - v3(0, 0.07, 0) for v in q]
        for k, m in ((1, 1), (3, -1)):
            p.face([lo[k], lo[(k + 1) % 4], q[(k + 1) % 4], q[k]], [dim(c, 0.2)] * 2 + [c] * 2, None, out=(m, 0, 0))
        p.face([lo[0], lo[1], q[1], q[0]], [dim(c, 0.3)] * 2 + [dim(c, 0.05)] * 2, None, out=(0, 0, -1))
    p.face([(-0.64, 0.08, z1 - 0.012), (0.64, 0.08, z1 - 0.012), (0.64, 0.155, z1 - 0.012), (-0.64, 0.155, z1 - 0.012)], dim(old, 0.15), None, out=(0, 0, 1))
    for x, h in ((-0.55, 0.75), (0.55, 0.7)):
        c = p.tone(mix("wood_dark", "wood_grey", 0.45), 0.06)
        p.sweep([(x, -0.75, -2.02), (x + p.j(0.02), h, -2.02)], ngon(0.088, 5), [dim(c, 0.35), lit(c, 0.1)], tags=[0] * 5, caps=(None, "flat"), up=(0, 0, 1), crease=75, facet=0.3, cap_col=lit(old, 0.35), scale=[1, 0.94])
        chest(p, (x * 0.87, -0.75, 0.05), (0.13, 0.84, 0.13), dim(c, 0.2), omit="Y" + ("X" if x < 0 else "x"))
    # The rope. Nobody admits to having coiled it.
    R = mix("hay", "cream", 0.35)
    with p.at(0.24, 0.155, -1.5, ry=0.5):
        p.lathe([(0.2, 0), (0.205, 0.05), (0.15, 0.06), (0.14, 0.095), (0.07, 0.085)], 7, [dim(R, 0.3), (R, lit(R, 0.2)), (dim(R, 0.45), R), lit(R, 0.22), dim(R, 0.5)], crease=40)
        p.face([(0.07 * math.sin(TAU * k / 5), 0.084, 0.07 * math.cos(TAU * k / 5)) for k in range(5)], dim(old, 0.45), None, out=(0, 1, 0))
    stick(p, [(0.38, 0.2, -1.64), (0.5, 0.18, -1.84), (0.5, 0.36, -1.94)], 0.02, [R, dim(R, 0.1), R])
    with p.at(0.55, 0.34, -2.02, rx=0.15):
        p.lathe([(0.112, 0), (0.112, 0.07)], 5, [dim(R, 0.2), lit(R, 0.15)], crease=90)


@piece(543, dust=0.15, reach=0.5, dust_h=0.1, ao=0.5)
def rowboat(p):
    red, cream = mix(mix("barn_red", "comb", 0.25), "stone", 0.18), mix("cream", "wood_light", 0.12)
    zs = [-1.33, -0.95, -0.45, 0.1, 0.6, 1.02, 1.35]
    half = [0.38, 0.47, 0.52, 0.52, 0.44, 0.26, 0.015]
    rim = [0.44, 0.41, 0.395, 0.395, 0.41, 0.435, 0.47]
    keel = [-0.06, -0.12, -0.15, -0.15, -0.13, -0.06, 0.1]
    T = (0.0, 0.26, 0.5, 0.75, 1.0)

    def rib(i, t):
        """t: 0 at the keel, 1 at the rim."""
        return np.interp(t, T, (0.0, 0.58, 0.82, 0.94, 1.0)) * half[i], keel[i] + (rim[i] - keel[i]) * np.interp(t, T, (0, 0.14, 0.4, 0.7, 1))
    for s in (-1, 1):
        for k, (t0, t1) in enumerate(zip(T, T[1:])):
            c = p.tone(red, 0.06, 0.012)
            for i in range(6):                             # planks lap like slates; each throws its own thin shadow
                q = []
                for m, t, o in ((i, t0, 0.026 * (k > 0)), (i + 1, t0, 0.026 * (k > 0)), (i + 1, t1, 0.0), (i, t1, 0.0)):
                    x, y = rib(m, t)
                    q.append(v3(s * max(x + (o if m < 6 else 0), 0.0), y - o * 0.3, zs[m]))
                e = p.tone(c, 0.04)
                p.face(q, [lit(e, 0.1), lit(e, 0.1), dim(e, 0.38 if k < 3 else 0.05), dim(e, 0.38 if k < 3 else 0.05)], None, out=(s, -0.3 if k else -1.5, 0.15 if i == 5 else 0))
        for i in range(6):
            o = lambda m, t: (lambda x, y: v3(s * max(x - 0.035, 0.0), max(y + 0.012, -0.03), zs[m]))(*rib(m, t))
            e, f = p.tone(cream, 0.04), dim(p.tone(cream, 0.04), 0.2)
            p.face([o(i, 0.5), o(i + 1, 0.5), o(i + 1, 1), o(i, 1)], [dim(e, 0.24)] * 2 + [e] * 2, None, out=(-s, 0.4, 0))
            p.face([o(i, 0), o(i + 1, 0), o(i + 1, 0.5), o(i, 0.5)], [f, f, dim(e, 0.24), dim(e, 0.24)], None, out=(-s * 0.3, 1, 0))
            x0, x1 = rib(i, 1)[0], rib(i + 1, 1)[0]
            a = [v3(s * (x0 + 0.025), rim[i] + 0.006, zs[i]), v3(s * (x1 + 0.025), rim[i + 1] + 0.006, zs[i + 1]), v3(s * max(x1 - 0.045, 0), rim[i + 1] + 0.006, zs[i + 1]), v3(s * (x0 - 0.045), rim[i] + 0.006, zs[i])]
            p.face(a, lit(p.tone("wood_light", 0.05), 0.2), None, out=(0, 1, 0))
            p.face([a[0] - v3(0, 0.05, 0), a[1] - v3(0, 0.05, 0), a[1], a[0]], p.tone("wood", 0.05), None, out=(s, 0, 0.2 if i == 5 else 0))
    # Transom
    out = [v3(rib(0, t)[0] + 0.026 * (0 < t < 1), rib(0, t)[1], zs[0]) for t in T]
    ring = out + [v * (-1, 1, 1) for v in out[:0:-1]]
    p.face(ring, [dim(red, 0.12) if v[1] < 0.2 else lit(red, 0.1) for v in ring], None, out=(0, 0, -1))
    p.face([v * (0.94, 1, 1) + (0, 0, 0.04) for v in ring if v[1] > -0.04], dim(cream, 0.1), None, out=(0, 0, 1))
    strip(p, (-half[0] - 0.02, rim[0] + 0.012, zs[0] + 0.02), (half[0] + 0.02, rim[0] + 0.012, zs[0] + 0.02), (0, 1, 0), 0.07, 0.01, lit("wood_light", 0.15), bevel=0.01)
    bar(p, (0, 0.08, 1.335), (0, 0.5, 1.365), 0.05, 0.05, p.tone("wood", 0.05), up=(0, 0, 1), caps=(None, "flat"))
    for z, w in ((-0.62, 0.42), (0.36, 0.42)):
        chest(p, (0, 0.22, z), (w * 2, 0.045, 0.22), p.tone("wood_light", 0.06), omit="xX")
    for s, a in ((-1, 0.05), (1, -0.07)):
        with p.at(s * 0.17, 0.29, -0.1, ry=a):
            c = p.tone(mix("wood_light", "hay_light", 0.3), 0.05)
            stick(p, [(0, 0.01, -0.98), (0, 0.0, 0.62)], 0.022, c, caps=("flat", None))
            q = [(-0.02, 0.0, 0.5), (0.02, 0.0, 0.5), (0.065, -0.005, 1.0), (-0.065, -0.005, 1.0)]
            p.face([v3(*v) + (0, 0.02, 0) for v in q], [c, c, lit(red, 0.1), lit(red, 0.1)], None, out=(0, 1, 0))


@piece(545, dust=0.12, reach=0.4, dust_h=0.15, ao=0.45, tol=0.04)
def stoneWall(p):
    hues = (mix("stone", "stone_dark", 0.35), mix("stone", "wood_light", 0.35), mix("stone", "denim", 0.16), mix("stone", "white", 0.2), mix("stone_dark", "wood", 0.25))
    moss = mix("leaf", "grass_dark", 0.35)
    knots = np.linspace(-1, 1, 7)
    bed = [np.zeros(7)] + [np.array([y] + [y + p.j(e) for _ in range(5)] + [y]) for y, e in ((0.27, 0.05), (0.47, 0.055), (0.67, 0.035))]
    line = lambda r, x: np.interp(x, knots, bed[r])
    chest(p, (0, 0, 0), (1.94, 0.6, 0.3), dim(hues[0], 0.6), omit="xXY")  # the dark between the stones

    def green(q, c, k):
        return mix(c, p.tone(moss, 0.1), np.clip(k * (noise3(q * 2.6 + 5) * 1.7 + 0.35), 0, 0.85))
    for r, cuts in enumerate(((-1.0, -0.3, 0.42, 1.0), (-1.0, -0.62, 0.05, 1.0), (-1.0, -0.42, 0.24, 0.66, 1.0), (-1.0, -0.27, 0.45, 1.0))):
        slant = [0.0] + [p.j(0.045) for _ in cuts[2:]] + [0.0]
        for i, (a, b) in enumerate(zip(cuts, cuts[1:])):
            c, cap = p.tone(hues[p.rng.randrange(5)], 0.1, 0.015), r == 3
            e0, e1 = (0 if i == 0 else 0.01), (0 if i == len(cuts) - 2 else 0.01)
            x0, x1, x2, x3 = a + e0 - slant[i], b - e1 - slant[i + 1], b - e1 + slant[i + 1], a + e0 + slant[i]
            t = (line(3, x0) + 0.13 + p.j(0.035), line(3, x1) + 0.13 + p.j(0.035)) if cap else (line(r + 1, x3) - 0.008, line(r + 1, x2) - 0.008)
            d = [(0.25 if cap else 0.225 - 0.01 * r) + p.j(0.025) for _ in range(4)]
            y0, y1, mid = line(r, x0) + 0.004, line(r, x1) + 0.004, v3((a + b) / 2, line(r, (a + b) / 2) + 0.1, 0)
            lo = [v3(x0, y0, -d[0]), v3(x1, y1, -d[1]), v3(x1, y1, d[2]), v3(x0, y0, d[3])]
            hi = [v3(x3, t[0], -d[0] + 0.015), v3(x2, t[1], -d[1] + 0.015), v3(x2, t[1], d[2] - 0.015), v3(x3, t[0], d[3] - 0.015)]
            rows = [lo, hi]
            if cap:                                        # rounded by everybody who ever sat on it
                end = lambda q: abs(q[0]) > 0.999
                top = [v3(q[0] if end(q) else mid[0] + (q[0] - mid[0]) * 0.9, q[1], q[2] * 0.8) for q in hi]
                rows = [lo, [q - v3(0, 0.05, 0) for q in hi], top]
            g = p.group(crease=28, facet=0.4)
            for u, (A, B) in enumerate(zip(rows, rows[1:])):
                ca, cb = (dim(c, 0.22), lit(c, 0.1)) if u == 0 else (lit(c, 0.1), lit(c, 0.24))
                for m in range(4):
                    n = (m + 1) % 4
                    p.face([A[m], A[n], B[n], B[m]], [green(q, k, 0.35 + 0.3 * u) for q, k in ((A[m], ca), (A[n], ca), (B[n], cb), (B[m], cb))], g, away=mid)
            k = [green(q * 1.0, lit(p.tone(c, 0.04), 0.24), 1.0) for q in rows[-1]]
            if cap:
                m = sum(rows[-1]) / 4 + v3(p.j(0.1), 0.012, p.j(0.05))
                for v in range(4):
                    p.face([m, rows[-1][v], rows[-1][(v + 1) % 4]], [green(m, lit(c, 0.28), 1.3), k[v], k[(v + 1) % 4]], g, out=(0, 1, 0))
            else:
                p.face(rows[-1], k, None, out=(0, 1, 0))
    weeds(p, [(-0.5, 0.25), (0.62, -0.25)], h=0.22)


@piece(547, dust=0.0, reach=0.25, ao=0.0)
def lupine(p):
    petal, dusk, leaf_ = mix("white", "cream", 0.1), C("#A98FD0"), mix("leaf", "leaf_light", 0.4)
    with p.effects(ghost=True, ao=0.0, tint=0.0):
        for k, (x, z, h, t, n) in enumerate(((0.0, 0.03, 0.55, 0.03, 4), (-0.13, -0.05, 0.43, 0.14, 3), (0.11, -0.07, 0.47, -0.12, 3))):
            with p.at(x, 0, z, rz=t, ry=k * 0.9):
                y0, m = h * 0.34, 4
                blade(p, (-0.012, 0, 0), (0.012, 0, 0), (0, y0 + 0.06, 0), [dim(leaf_, 0.3)] * 2 + [leaf_], (0, 1, 0))
                for i in range(m):                         # one storey of flowers on top of the other, the attic still in bud
                    y, r = y0 + (h - y0) * i / m * 0.92, (0.06, 0.056, 0.047, 0.034)[i] * (1 if n == 4 else 1.08)
                    top, g = v3(0, h if i == m - 1 else y + (h - y0) * 0.46, 0), p.group(crease=90)
                    rim = [v3(math.sin(TAU * (j + i * 0.5) / n) * r, y + p.j(0.008), math.cos(TAU * (j + i * 0.5) / n) * r) for j in range(n)]
                    a, b = mix(petal, dusk, 0.75 - 0.18 * i), mix(petal, leaf_, 0.06 * i)
                    for j in range(n):
                        p.face([rim[j], rim[(j + 1) % n], top], [a, mix(a, petal, 0.25), b], g, away=(0, y, 0))
        for k in range(3):                                 # counting on their fingers
            a = TAU * k / 3 + 0.5
            o = v3(math.sin(a) * 0.12, 0.13 + p.j(0.025), math.cos(a) * 0.12)
            for f in range(4):
                b = a + (f - 1.5) * 1.1 + p.j(0.1)
                d, c = v3(math.sin(b), 0, math.cos(b)), p.tone(leaf_, 0.07, 0.015)
                s = v3(d[2], 0, -d[0]) * 0.045
                blade(p, o - s * 0.45 - d * 0.02, o + s + d * 0.07 + v3(0, 0.02, 0), o + d * 0.17 - v3(0, 0.05, 0), [dim(c, 0.25), c, lit(c, 0.18)], v3(0, 1, 0))


# ------------------------------------------------------------------ beyond the fence
# Nobody gets nearer than fifteen metres to these. Big shapes, full colour, no small print.
SKYLIT = mix("denim_dark", "turquoise_light", 0.25)


def light(p, c, n, w, h, trim, shut=None, arch=0.0, bar_=True, lit_=False):
    """Window for people who stay on the other side of the fence: casing, glass, one rail."""
    c, n, y = np.array(c, float), np.array(n, float), v3(0, 1, 0)
    u = v3(n[2], 0, -n[0])
    shape = lambda g, d: [c + u * a + y * b + n * d for a, b in [(-w / 2 - g, -h / 2 - g), (w / 2 + g, -h / 2 - g), (w / 2 + g, h / 2 + g * 0.3)] + ([(0, h / 2 + arch + g * 1.3)] if arch else []) + [(-w / 2 - g, h / 2 + g * 0.3)]]
    with p.effects(ao=0.15, dust=0, tint=0.25):
        p.face(shape(0.13, 0.03), trim, None, out=n)
        q, g = shape(0.0, 0.045), mix(GLOW, "orange", 0.15) if lit_ else SKYLIT
        p.face(q, [lit(g, 0.3 if lit_ else 0.02)] * 2 + [lit(g, 0.1 if lit_ else 0.34)] * (len(q) - 2), None, out=n)
        if bar_:
            p.face([c + u * a + y * b + n * 0.055 for a, b in ((-w / 2, -0.04), (w / 2, -0.04), (w / 2, 0.04), (-w / 2, 0.04))], trim, None, out=n)
        if shut is not None:
            for s in (-1, 1):
                k, m = p.tone(shut, 0.05), c + u * s * (w / 2 + 0.3) + n * 0.05
                p.face([m + u * a + y * b for a, b in ((-0.17, -h / 2 - 0.08), (0.17, -h / 2 - 0.08), (0.17, h / 2 + 0.08), (-0.17, h / 2 + 0.08))], [dim(k, 0.12)] * 2 + [lit(k, 0.1)] * 2, None, out=n)


def siding(p, o, u, n, rows, span, col):
    """Lapped boards, one a storey or so; the laps are painted."""
    o, u, n, y = np.array(o, float), np.array(u, float), np.array(n, float), v3(0, 1, 0)
    for y0, y1 in zip(rows, rows[1:]):
        (a0, b0), (a1, b1), c = span(y0), span(y1), p.tone(col, 0.02, 0.006)
        p.face([o + u * a0 + y * y0 + n * 0.03, o + u * b0 + y * y0 + n * 0.03, o + u * b1 + y * y1, o + u * a1 + y * y1], [lit(c, 0.1)] * 2 + [dim(c, 0.13)] * 2, None, out=n)


def lid(p, a, b, up, n, col, rows, segs, trim, t=0.1):
    """Roof slope from the eave a-b upwards: tiles, a white edge below and at both ends."""
    a, b, up, n = (np.array(x, float) for x in (a, b, up, n))
    shingles(p, a, b - a, up, n, rows, segs, col, 0.06, 0.1, 0.0)
    p.face([a + n * 0.02, b + n * 0.02, b - v3(0, t * 1.6, 0), a - v3(0, t * 1.6, 0)], trim, None, out=-up * (1, 0, 1))
    for q, s in ((a, -1), (b, 1)):
        p.face([q + n * 0.06, q + up + n * 0.02, q + up - v3(0, t * 2.2, 0), q - v3(0, t * 2.2, 0)], [trim, trim, dim(trim, 0.06), dim(trim, 0.06)], None, out=(b - a) * s)
    p.face([a - v3(0, t, 0), b - v3(0, t, 0), b + up - v3(0, t, 0), a + up - v3(0, t, 0)], dim(trim, 0.35), None, out=-n)


@piece(551, dust=0.08, reach=1.2, dust_h=0.5, ao=0.3)
def church(p):
    X, Z, H, R, P = 3.0, 5.0, 4.4, 7.5, PAINT
    st = mix("stone", "stone_dark", 0.3)
    for o, u, n, L in (((-X, 0, Z), (1, 0, 0), (0, 0, 1), 6), ((X, 0, -Z), (-1, 0, 0), (0, 0, -1), 6), ((X, 0, Z), (0, 0, -1), (1, 0, 0), 10), ((-X, 0, -Z), (0, 0, 1), (-1, 0, 0), 10)):
        o, u, n = (np.array(a, float) for a in (o, u, n))
        p.face([o + n * 0.07 + u * -0.07, o + n * 0.07 + u * (L + 0.07), o + n * 0.05 + u * L + v3(0, 0.5, 0), o + n * 0.05 + v3(0, 0.5, 0)], [dim(st, 0.2)] * 2 + [lit(st, 0.12)] * 2, None, out=n)
        rows = [0.5, 1.5, 2.5, 3.5, H] if L == 10 else [0.5, 1.5, 2.5, 3.5, H, 5.45, 6.5, R]
        siding(p, o, u, n, rows, (lambda y: (0, 10)) if L == 10 else (lambda y: (0, 6) if y <= H else (3 * (y - H) / (R - H), 6 - 3 * (y - H) / (R - H))), P)
    for s in (-1, 1):
        for z in (-3.3, -0.5, 2.3):
            light(p, (s * X, 2.35, z), (s, 0, 0), 0.85, 2.0, TRIM, arch=0.5)
        light(p, (s * 2.15, 2.1, Z), (0, 0, 1), 0.6, 1.5, TRIM, arch=0.35)
        light(p, (s * 1.3, 2.35, -Z), (0, 0, -1), 0.8, 1.9, TRIM, arch=0.45)
        up = v3(-s * (X + 0.35), (R - H) * (X + 0.35) / X + 0.1, 0)
        lid(p, (s * (X + 0.35), R + 0.1 - up[1], -Z - 0.35), (s * (X + 0.35), R + 0.1 - up[1], Z + 0.35), up, unit(v3(s * up[1], abs(up[0]), 0)), SLATE, 4, 3, TRIM)
    # Tower: half in the nave, half in the weather
    T, z0, top = 1.25, Z - 0.35, 9.0
    for n in ((0, 0, 1), (1, 0, 0), (-1, 0, 0), (0, 0, -1)):
        n = np.array(n, float)
        u = v3(n[2], 0, -n[0])
        siding(p, v3(0, 0, z0) + n * T - u * T, u, n, [0.0, 1.5, 3.0, 4.5, 6.0, 7.5, top] if n[2] >= 0 else [6.9, 8.0, top], lambda y: (0, 2 * T), P)
    strip(p, (0, top, z0 + T), (0, top, z0 - T), (0, 1, 0), 2 * T, 0.05, SLATE)
    for y, w, h in ((top, 2 * T + 0.36, 0.2), (11.3, 2.3, 0.18)):   # cornices
        chest(p, (0, y, z0), (w, h, w), TRIM, bottom=True)
    for n in ((0, 0, 1), (1, 0, 0), (-1, 0, 0), (0, 0, -1)):
        n = np.array(n, float)
        u, c = v3(n[2], 0, -n[0]), v3(0, 0, z0) + n * 0.95
        siding(p, c - u * 0.95, u, n, [top + 0.2, 11.3], lambda y: (0, 1.9), P)
        q = [c + n * 0.045 + u * a + v3(0, b, 0) for a, b in ((-0.45, 9.55), (0.45, 9.55), (0.45, 10.6), (0, 10.98), (-0.45, 10.6))]
        p.face(q, [dim(SLATE, 0.35)] * 2 + [dim(SLATE, 0.6)] * 3, None, out=n)
        for k in range(3):                                 # the bell is in there. It is not allowed out before eight
            y = 9.72 + 0.34 * k
            p.face([c + n * 0.09 + u * a + v3(0, b, 0) for a, b in ((-0.45, y), (0.45, y), (0.45, y + 0.13), (-0.45, y + 0.13))], dim(TRIM, 0.06), None, out=n)
    with p.at(0, 0, z0):
        p.lathe([(1.2, 11.46), (0.72, 12.0), (0, 14.75)], 8, [lit(SLATE, 0.06), SLATE, lit(SLATE, 0.22)], phase=TAU / 16, flat=True)
        g = C("cart_yellow")
        stick(p, [(0, 14.55, 0), (0, 15.05, 0)], 0.045, g)
        p.face([(-0.38, 14.84, 0), (0.1, 14.78, 0), (0.42, 14.95, 0), (0.1, 15.0, 0)], lit(g, 0.2), None, out=(0, 0, 1))
        p.face([(-0.38, 14.84, 0), (0.1, 14.78, 0), (0.42, 14.95, 0), (0.1, 15.0, 0)], g, None, out=(0, 0, -1))
    f = z0 + T
    for k, (w, d) in enumerate(((2.3, 1.0), (1.9, 0.6))):
        chest(p, (0, 0.2 * k, f + d / 2), (w, 0.2, d), lit(st, 0.15))
    light(p, (0, 1.65, f), (0, 0, 1), 1.25, 2.4, TRIM, arch=0.55, bar_=False)
    c = C("barn_red")
    for s in (-1, 1):
        p.face([(s * 0.03, 0.45, f + 0.07), (s * 0.6, 0.45, f + 0.07), (s * 0.6, 2.7, f + 0.07), (s * 0.03, 2.7, f + 0.07)], [dim(c, 0.15)] * 2 + [lit(c, 0.1)] * 2, None, out=(0, 0, 1))
    light(p, (0, 5.3, f), (0, 0, 1), 0.7, 1.2, TRIM, arch=0.4)


@piece(553, dust=0.08, reach=1.0, dust_h=0.4, ao=0.3)
def townHouse1(p):
    X, Z, H, R, P = 3.5, 2.6, 4.3, 6.5, PAINT
    slope = lambda y: (0, 2 * Z) if y <= H else (Z * (y - H) / (R - H), 2 * Z - Z * (y - H) / (R - H))
    siding(p, (-X, 0, Z), (1, 0, 0), (0, 0, 1), [0, 1.0, 2.1, 3.2, H], lambda y: (0, 2 * X), P)
    siding(p, (X, 0, -Z), (-1, 0, 0), (0, 0, -1), [0, 1.0, 2.1, 3.2, H], lambda y: (0, 2 * X), P)
    siding(p, (X, 0, Z), (0, 0, -1), (1, 0, 0), [0, 1.4, 2.8, H, 5.4, R], slope, P)
    siding(p, (-X, 0, -Z), (0, 0, 1), (-1, 0, 0), [0, 1.4, 2.8, H, 5.4, R], slope, P)
    for s in (-1, 1):
        up = v3(0, (R - H) * (Z + 0.3) / Z + 0.08, -s * (Z + 0.3))
        a, b = v3(-X - 0.3, R + 0.08 - up[1], s * (Z + 0.3)), v3(X + 0.3, R + 0.08 - up[1], s * (Z + 0.3))
        lid(p, a, b, up, unit(v3(0, abs(up[2]), s * up[1])), SLATE, 3, 2, TRIM)
        for x in (-2.4, 0, 2.4):
            light(p, (x, 3.45, s * Z), (0, 0, s), 0.75, 1.15, TRIM, SHUTTER if s > 0 else None, lit_=s > 0 and x < 0)
        for z in (-1.2, 1.2):
            light(p, (s * X, 3.35, z), (s, 0, 0), 0.7, 1.1, TRIM, bar_=False)
        light(p, (s * 2.1, 1.45, Z), (0, 0, 1), 0.85, 1.35, TRIM)
    light(p, (0, 1.35, Z), (0, 0, 1), 0.9, 1.9, TRIM, bar_=False)
    c = C("turquoise_dark")
    p.face([(-0.42, 0.35, Z + 0.07), (0.42, 0.35, Z + 0.07), (0.42, 2.25, Z + 0.07), (-0.42, 2.25, Z + 0.07)], [dim(c, 0.1)] * 2 + [lit(c, 0.12)] * 2, None, out=(0, 0, 1))
    # Porch, with the chair everybody can see and nobody sits in
    w = mix("wood_grey", "stone", 0.4)
    chest(p, (0, 0, Z + 0.8), (6.4, 0.34, 1.6), w)
    chest(p, (0, 0, Z + 1.8), (1.5, 0.17, 0.5), lit(w, 0.1))
    for x in (-3.05, -1.05, 1.05, 3.05):
        chest(p, (x, 0.34, Z + 1.42), (0.15, 2.05, 0.15), TRIM, omit="Yz")
    chest(p, (0, 2.36, Z + 1.42), (6.5, 0.16, 0.2), TRIM, omit="Y")
    q = [v3(-3.4, 2.48, Z + 1.72), v3(3.4, 2.48, Z + 1.72), v3(3.4, 2.98, Z), v3(-3.4, 2.98, Z)]
    p.face(q, [lit(SLATE, 0.14)] * 2 + [dim(SLATE, 0.08)] * 2, None, out=(0, 1, 0))
    p.face([v - v3(0, 0.1, 0) for v in q], dim(TRIM, 0.3), None, out=(0, -1, 0))
    p.face([q[0], q[1], q[1] - v3(0, 0.14, 0), q[0] - v3(0, 0.14, 0)], TRIM, None, out=(0, 0, 1))
    for i, j in ((0, 3), (1, 2)):
        p.face([q[i], q[j], q[j] - v3(0, 0.6, 0), q[i] - v3(0, 0.14, 0)], P, None, out=(q[i][0], 0, 0))
    chest(p, (1.9, 5.3, -0.5), (0.8, 2.0, 0.6), BRICK, top=dim(BRICK, 0.6))


@piece(555, dust=0.08, reach=1.0, dust_h=0.4, ao=0.3)
def townHouse2(p):
    """Saltbox: two storeys for the street, one for the wind."""
    X, zf, zb, zr, yf, yb, R = 3.4, 2.4, -3.3, 0.9, 4.4, 2.1, 6.3
    red, roof = mix("barn_red", "comb", 0.12), mix(SLATE, "wood_grey", 0.22)
    siding(p, (-X, 0, zf), (1, 0, 0), (0, 0, 1), [0, 1.1, 2.2, 3.3, yf], lambda y: (0, 2 * X), red)
    siding(p, (X, 0, zb), (-1, 0, 0), (0, 0, -1), [0, 1.0, yb], lambda y: (0, 2 * X), red)
    f = lambda y: zf - max(0, y - yf) / (R - yf) * (zf - zr)
    b = lambda y: zb + max(0, y - yb) / (R - yb) * (zr - zb)
    rows = [0, yb / 2, yb, 3.2, yf, 5.3, R]
    siding(p, (X, 0, 0), (0, 0, -1), (1, 0, 0), rows, lambda y: (-f(y), -b(y)), red)
    siding(p, (-X, 0, 0), (0, 0, 1), (-1, 0, 0), rows, lambda y: (b(y), f(y)), red)
    for s, ze, ye, n in ((1, zf, yf, 2), (-1, zb, yb, 4)):
        k = 0.3 / abs(ze - zr) + 1
        up = v3(0, (R - ye) * k + 0.08, (zr - ze) * k)
        a = v3(-X - 0.25, R + 0.08 - up[1], zr - up[2])
        lid(p, a, a + (2 * X + 0.5, 0, 0), up, unit(v3(0, abs(up[2]), s * up[1])), roof, n, 2, TRIM)
    for s in (-1, 1):                                      # corner boards
        for z, h in ((zf, yf), (zb, yb)):
            m = 1 if z > 0 else -1
            p.face([(s * (X + 0.045), 0, z + 0.045 * m), (s * (X + 0.045), 0, z - 0.2 * m), (s * (X + 0.03), h, z - 0.2 * m), (s * (X + 0.03), h, z + 0.045 * m)], TRIM, None, out=(s, 0, 0))
            p.face([(s * (X + 0.045), 0, z + 0.045 * m), (s * (X - 0.2), 0, z + 0.045 * m), (s * (X - 0.2), h, z + 0.045 * m), (s * (X + 0.045), h, z + 0.045 * m)], TRIM, None, out=(0, 0, m))
        for z, y in ((1.2, 3.35), (1.2, 1.35), (-1.3, 1.35)):
            light(p, (s * X, y, z), (s, 0, 0), 0.7, 1.05, TRIM, bar_=False)
        light(p, (s * 1.9, 1.15, zb), (0, 0, -1), 0.75, 0.95, TRIM)
        for x in (1.25, 2.5):
            light(p, (s * x, 1.45, zf), (0, 0, 1), 0.7, 1.2, TRIM, lit_=s > 0 and x < 2)
    for x in (-2.4, -1.2, 0, 1.2, 2.4):
        light(p, (x, 3.3, zf), (0, 0, 1), 0.7, 1.1, TRIM)
    light(p, (0, 1.15, zf), (0, 0, 1), 0.95, 1.85, TRIM, arch=0.3, bar_=False)
    c = mix("leaf_dark", "ink", 0.25)
    p.face([(-0.42, 0.25, zf + 0.06), (0.42, 0.25, zf + 0.06), (0.42, 2.02, zf + 0.06), (-0.42, 2.02, zf + 0.06)], [c, c, lit(c, 0.12), lit(c, 0.12)], None, out=(0, 0, 1))
    chest(p, (0, 0, zf + 0.4), (1.6, 0.2, 0.8), mix("stone", "stone_dark", 0.2))
    chest(p, (0, 5.4, zr - 0.1), (1.1, 1.75, 0.75), BRICK, top=dim(BRICK, 0.6))


@piece(557, dust=0.1, reach=0.6, dust_h=0.3, ao=0.35)
def roundBale(p):
    n, r, L = 12, 0.65, 0.6
    hay, lo, hi = mix("hay", "sunflower", 0.12), C("hay_dark"), C("hay_light")
    at = lambda i, q, x: v3(x, r - 0.01 + math.cos(TAU * i / n) * q, math.sin(TAU * i / n) * q)
    for i in range(n):
        c = p.tone(hay, 0.09)
        p.face([at(i, r, -L), at(i + 1, r, -L), at(i + 1, r, L), at(i, r, L)], [c, lit(c, 0.08), lit(c, 0.02), dim(c, 0.06)], None, away=(0, r, 0))
    for s in (-1, 1):
        x = s * L
        rim = [at(i, r, x) for i in range(n)]
        p.face(rim, [lit(mix(hay, hi, 0.5), 0.1) for _ in rim], None, out=(s, 0, 0))
        m = 11                                             # rolled up from the inside, like a good excuse
        for i in range(m):
            a0, a1, q0, q1 = i * 1.25, (i + 1) * 1.25, 0.58 * r * (1 - i / m) ** 0.9 * 1.55, 0.58 * r * (1 - (i + 1) / m) ** 0.9 * 1.55
            e = x + s * 0.008
            p.face([at(a0, q0, e), at(a1, q1, e), at(a1, max(q1 - 0.07, 0.0), e), at(a0, max(q0 - 0.07, 0.0), e)], lo, None, out=(s, 0, 0))


def beast(p, rods, balls, k, lo, hi, voxel, tris, colour):
    """Body, neck and head in one skin. Colours go by the face, so a patch has an edge."""
    body, neck = spheres(balls, k), limbs(rods, k)
    V, F = blob(lambda x, y, z: smin(body(x, y, z), neck(x, y, z), k), lo, hi, voxel, tris)
    i0 = len(p.faces)
    p.raw(V, F, lambda q, n: C("white"), facet=0.1, crease=70)
    for f in p.faces[i0:]:
        m = f.p.mean(0)
        c = colour(m)
        for i, q in enumerate(f.p):
            e = 0.22 * np.clip((q[1] - lo[1]) / (hi[1] - lo[1]) * 1.6 - 0.9, -1, 0.6)
            f.c[i] = lit(c, e) if e > 0 else dim(c, -e * 1.6)


@piece(559, dust=0.08, reach=0.5, dust_h=0.25, ao=0.35)
def farCow(p):
    white, black, pink = mix("white", "cream", 0.25), mix("ink", "denim_dark", 0.2), mix("pink", "white", 0.15)

    def coat(q):
        if q[1] < 0.24 and q[2] > 1.1:
            return pink
        if q[2] > 0.95:                                    # black head, white blaze
            return white if abs(q[0]) < 0.07 and q[1] > 0.3 and q[2] > 1.2 else black
        return black if noise3(v3(q[0] * 1.7 + 1.3, q[1] * 1.2, q[2] * 2.6 + 2.4)) > 0.0 and q[1] > 0.66 else white
    beast(p, [((0, 1.05, 0.55), (0, 0.56, 1.14), 0.24, 0.14), ((0, 0.56, 1.1), (0, 0.17, 1.36), 0.15, 0.1)],
          [(0, 0.97, -0.5, 0.36, 0.4, 0.42), (0, 0.95, 0.0, 0.4, 0.4, 0.5), (0, 0.98, 0.5, 0.32, 0.4, 0.34), (0, 0.63, -0.42, 0.17, 0.14, 0.18)], 0.1, (-0.5, 0.02, -1.1), (0.5, 1.5, 1.6), 0.055, 138, coat)
    for x, z, k in ((-0.2, 0.52, 0.06), (0.2, 0.44, -0.03), (-0.2, -0.6, -0.05), (0.2, -0.68, 0.06)):
        p.sweep([(x, 0.8, z), (x, 0.1, z + k), (x, 0, z + k)], ngon(0.085, 4, 0.78), [white, dim(white, 0.06), dim(white, 0.5)], tags=[0] * 4, caps=(None, None), up=(0, 0, 1), scale=[1.05, 0.72, 0.85], crease=70)
    for s in (-1, 1):
        p.tent((s * 0.1, 0.63, 1.14), (s * 0.33, 0.58, 1.1), 0.13, black, lit(black, 0.1))
    stick(p, [(0, 1.18, -0.86), (0.02, 0.95, -0.97), (0.05, 0.45, -0.95)], 0.03, [white, white, black], scale=[1, 0.8, 1.6])


@piece(561, dust=0.08, reach=0.4, dust_h=0.2, ao=0.35)
def farSheep(p):
    wool, face_ = mix("cream", "white", 0.5), mix("ink", "wood_dark", 0.35)
    beast(p, [((0, 0.6, 0.3), (0, 0.45, 0.52), 0.17, 0.12)], [(0, 0.56, -0.22, 0.27, 0.28, 0.28), (0, 0.58, 0.12, 0.28, 0.28, 0.27)], 0.07, (-0.35, 0.2, -0.6), (0.35, 0.95, 0.75), 0.05, 74, lambda q: p.tone(wool, 0.035))
    p.sweep([(0, 0.5, 0.5), (0, 0.38, 0.62), (0, 0.13, 0.74)], ngon(0.085, 5), [face_, lit(face_, 0.08), face_], tags=[0] * 5, caps=(None, "flat"), up=(0, 1, 0), scale=[1.05, 1.0, 0.6], crease=80)
    for s in (-1, 1):
        p.tent((s * 0.06, 0.45, 0.58), (s * 0.2, 0.4, 0.57), 0.08, face_, lit(face_, 0.1))
        for z, k in ((0.2, 0.03), (-0.34, -0.03)):
            stick(p, [(s * 0.13, 0.4, z), (s * 0.13, 0, z + k)], 0.042, [face_, dim(face_, 0.2)], scale=[1.2, 0.8])
    p.tent((0, 0.66, -0.47), (0, 0.42, -0.58), 0.12, wool, dim(wool, 0.1))


@piece(563, dust=0.12, reach=0.7, dust_h=0.3, ao=0.4)
def horseCart(p):
    brown, dark = mix("wood_dark", "barn_red", 0.3), mix("ink", "wood_dark", 0.45)
    chestnut = lit(mix(brown, "orange_dark", 0.3), 0.06)

    def coat(q):
        return dark if q[2] > 2.36 and q[1] < 1.42 else C("white") if abs(q[0]) < 0.05 and q[2] > 2.2 and q[1] > 1.5 else chestnut
    beast(p, [((0, 1.25, 1.66), (0, 1.78, 2.08), 0.25, 0.14), ((0, 1.78, 2.06), (0, 1.4, 2.42), 0.14, 0.085)],
          [(0, 1.14, 0.72, 0.31, 0.34, 0.38), (0, 1.1, 1.2, 0.3, 0.32, 0.5), (0, 1.14, 1.62, 0.28, 0.35, 0.32)], 0.1, (-0.45, 0.6, 0.2), (0.45, 2.05, 2.65), 0.055, 118, coat)
    for x, z, a, b in ((-0.17, 1.7, 0.0, 0.08), (0.17, 1.66, 0.1, 0.02), (-0.18, 0.6, -0.1, -0.06), (0.18, 0.64, 0.02, -0.12)):
        p.sweep([(x, 0.98, z), (x, 0.5, z + a), (x, 0.0, z + b)], ngon(0.08, 4, 0.78), [chestnut, dim(chestnut, 0.1), dark], tags=[0] * 4, caps=(None, None), up=(0, 0, 1), scale=[1.5, 0.75, 0.8], crease=70)
    for s in (-1, 1):
        p.tent((s * 0.07, 1.88, 2.06), (s * 0.1, 2.08, 2.08), 0.09, chestnut, dark)
    for a, b, c in (((0, 1.98, 2.05), (0, 1.5, 1.55), (0.13, 1.5, 1.7)), ((0, 1.98, 2.05), (0, 1.5, 1.55), (-0.13, 1.5, 1.7))):
        p.face([v3(*a), v3(*b), v3(*c) + (0.1 if c[0] > 0 else -0.1, 0.02, 0)], dark, None, out=(c[0], 0.3, 0))
    p.tent((0, 1.34, 0.4), (0, 0.55, 0.18), 0.17, dark, lit(dark, 0.1))
    # Collar: the one thing he dresses up for
    with p.at(0, 1.29, 1.7, rx=0.95):
        p.lathe([(0.27, -0.08), (0.36, 0.0), (0.27, 0.08)], 8, [dim("barn_red", 0.2), lit("barn_red", 0.1), C("cart_yellow")], crease=70)
    w = C("wood")
    for s in (-1, 1):
        bar(p, (s * 0.52, 0.8, -0.3), (s * 0.4, 1.02, 1.68), 0.07, 0.08, p.tone("wood_light", 0.05), caps=(None, "flat"))
        # Wheel
        R, c = 0.68, C("cart_yellow")
        with p.at(s * 0.84, R, -1.3, rz=-s * TAU / 4):
            n, t = 10, 0.05
            p.lathe([(R - 0.13, -t), (R, -t), (R, t), (R - 0.13, t)], n, [dim(c, 0.3), (dim(c, 0.25), dim("metal_dark", 0.1)), (C("metal_dark"), lit(c, 0.08)), dim(c, 0.05)], flat=True)
            for k in range(3):
                a = TAU * (k + 0.25) / 6
                d, q = v3(math.sin(a), 0, math.cos(a)), v3(math.cos(a), 0, -math.sin(a)) * 0.045
                e = d * (R - 0.12)
                for m in (1, -1):
                    p.face([-e - q, e - q, e + q, -e + q], dim(c, 0.02 if m > 0 else 0.3), None, out=(0, m, 0))
            p.lathe([(0.12, 0.02), (0, 0.13)], 5, [C("wood_dark"), C("metal")], flat=True)
    chest(p, (0, 0.72, -1.35), (1.36, 0.12, 2.2), w, bottom=True)
    for s in (-1, 1):
        for y0, y1, x in ((0.9, 1.06, 0.72), (1.18, 1.34, 0.79)):
            q = [(s * x, y0, -2.46), (s * x, y0, -0.24), (s * (x + 0.03), y1, -0.24), (s * (x + 0.03), y1, -2.46)]
            k = p.tone(lit(w, 0.08), 0.07)
            p.face(q, [dim(k, 0.1)] * 2 + [lit(k, 0.12)] * 2, None, out=(s, 0, 0))
        for z in (-2.35, -0.35):
            bar(p, (s * 0.69, 0.8, z), (s * 0.84, 1.45, z), 0.08, 0.08, p.tone(OLD, 0.05), up=(0, 0, 1), caps=(None, "flat"))
    hay, lo, hi = C("hay"), C("hay_dark"), lit("hay_light", 0.08)
    with p.at(0, 0, -1.35, s=(0.8, 1, 1.18), ry=0):        # two storeys, like his excuses
        prof = [(0.84, 0.84), (1.0, 1.2), (1.06, 1.5), (0.9, 1.56), (0.72, 2.05), (0, 2.3)]
        kit2.thatch(p, 9, prof, [dim(lo, 0.3), hay, (lit(hay, 0.1), dim(lo, 0.2)), (lo, hay), (hi, hi), lit(hi, 0.1)], kit2.boxy(3.2), (2,), sway=0.08)
    for x, y, z, a in ((0.84, 1.5, -0.75, 1.4), (-0.84, 1.48, -1.9, -1.5), (0.8, 1.55, -1.9, 1.7), (-0.82, 1.5, -0.8, -1.3), (0.2, 1.45, -2.5, 3.1), (-0.3, 1.5, -0.15, 0.2)):
        d = v3(math.sin(a), 0, math.cos(a))
        p.tent(v3(x, y, z) - d * 0.12, v3(x, y - 0.3, z) + d * 0.12, 0.16, hay, hi)


@piece(565, dust=0.0, reach=0.8, ao=0.25, ground=False)
def balloon(p):
    """The first passengers were a sheep, a duck and a cock. The duck liked it and went again."""
    n = 16
    red, cream, turq = mix("barn_red", "comb", 0.5), mix("cream", "white", 0.4), mix("turquoise", "turquoise_light", 0.15)
    gore = lambda k: (red, cream, turq, cream)[k % 4]
    prof = [(0.5, 2.05), (1.45, 2.95), (2.65, 4.2), (3.3, 5.5), (3.3, 6.7), (2.55, 7.95), (1.2, 8.8), (0, 9.0)]
    w = [0.0, -0.3, -0.16, -0.05, 0.05, 0.14, 0.22, 0.26]   # shade for each ring; gores bulge between their seams
    pts = lambda i, k: v3(prof[i][0] * math.sin(TAU * k / n), prof[i][1], prof[i][0] * math.cos(TAU * k / n))
    for k in range(n):
        c = p.tone(gore(k), 0.03, 0.01)
        for i in range(len(prof) - 1):
            f = [(lit(c, w[m]) if w[m] > 0 else dim(c, -w[m] * 1.3)) for m in (i, i + 1)]
            if i == 0:
                f = [dim(turq, 0.25), turq]                # the skirt is one colour
            p.face([pts(i, k), pts(i, k + 1), pts(i + 1, k + 1), pts(i + 1, k)], [lit(f[0], 0.07), dim(f[0], 0.07), dim(f[1], 0.07), lit(f[1], 0.07)], None, away=(0, 5.5, 0), shade=unit((pts(i, k + 0.5) + pts(i + 1, k + 0.5)) / 2 - v3(0, 5.6, 0)))
    p.face([pts(0, k) + v3(0, 0.05, 0) for k in range(0, n, 2)], dim("wood_dark", 0.4), None, out=(0, -1, 0))
    wick, h = mix("wood_light", "hay_dark", 0.3), 0.8
    chest(p, (0, 0, 0), (0.86, h, 0.86), wick, top=dim("wood_dark", 0.3), bottom=True, taper=1.14)
    for a, b in (((-1, 1), (1, 1)), ((1, 1), (1, -1)), ((1, -1), (-1, -1)), ((-1, -1), (-1, 1))):
        bar(p, (a[0] * 0.5, h, a[1] * 0.5), (b[0] * 0.5, h, b[1] * 0.5), 0.11, 0.11, C("barn_red"), caps=(None, None))
    for x in (-1, 1):
        for z in (-1, 1):
            stick(p, [(x * 0.46, h, z * 0.46), (x * 0.34, 2.1, z * 0.34)], 0.02, C("wood_dark"))
            p.tent((x * 0.5, 0.42, z * 0.5), (x * 0.47, 0.72, z * 0.47), 0.2, C("hay"), dim("hay", 0.2))
    p.tent((0, 1.5, 0), (0, 2.05, 0), 0.2, C("sunflower"), C("orange"))
    with p.at(0.2, h - 0.05, 0.26):
        p.lathe([(0.11, 0), (0.09, 0.25), (0.13, 0.36), (0.08, 0.5), (0, 0.53)], 5, [C("white")] * 5, crease=80)
        p.tent((0, 0.37, 0.08), (0.02, 0.35, 0.27), 0.1, C("orange"), lit("orange", 0.2))


# ------------------------------------------------------------------ fewer corners
def weld(ob, tol=0.092, cone=0.972):
    """kit2's settle with a looser grip, and every spike shares its corners."""
    me = ob.data
    n = len(me.loops)
    vi, N, K = np.empty(n, int), np.empty(n * 3, np.float32), np.empty(n * 4, np.float32)
    me.loops.foreach_get("vertex_index", vi)
    me.corner_normals.foreach_get("vector", N)
    data = me.color_attributes["Col"].data
    data.foreach_get("color", K)
    N, K = N.reshape(-1, 3).astype(float), K.reshape(-1, 4).astype(float)
    S = np.clip(K[:, :3], 0, 1) ** (1 / 2.2)
    boss = list(range(len(me.vertices)))

    def find(i):
        while boss[i] != i:
            boss[i] = boss[boss[i]]
            i = boss[i]
        return i
    for f in me.polygons:
        for a in f.vertices[1:]:
            boss[find(a)] = find(f.vertices[0])
    size = {}
    for f in me.polygons:
        size.setdefault(find(f.vertices[0]), []).append(len(f.vertices))
    spike = {k for k, v in size.items() if v == [3, 3, 3]}
    heaps = {}
    for i in range(n):
        loose = find(vi[i]) in spike
        for h in heaps.setdefault(vi[i], []):
            if loose or (np.dot(N[h[0]], N[i]) > cone and np.abs(S[h[0]] - S[i]).max() < tol):
                h.append(i)
                break
        else:
            heaps[vi[i]].append([i])
    for hs in heaps.values():
        for h in hs:
            if len(h) > 1:
                N[h], K[h] = unit(N[h].mean(0)), K[h].mean(0)
    data.foreach_set("color", K.astype(np.float32).ravel())
    old = me.attributes.get("custom_normal")
    if old:
        me.attributes.remove(old)
    me.attributes.new("custom_normal", "FLOAT_VECTOR", "CORNER").data.foreach_set("vector", N.astype(np.float32).ravel())
    me.update()
    return sum(map(len, heaps.values()))


# ------------------------------------------------------------------ pictures, for the jury
def grab(name):
    """A piece from here or from the older kits."""
    fn, seed, kw = PIECES.get(name) or kit2.PIECES.get(name) or kit.PIECES[name]
    p = Piece(name, seed)
    fn(p)
    kw = dict(kw)
    grip = {k: kw.pop(k) for k in ("tol", "cone") if k in kw}
    ob = p.build(**kw)
    ob["corners"] = weld(ob, **grip) if name in PIECES else settle(ob) or 0
    return p, ob


def main():
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    reset()
    if args and args[0] in ("look", "line"):
        kit2.grab = grab                                   # the camera and the cloth are kit2's
        px = int(args[2]) if len(args) > 2 else (420 if args[0] == "look" else 60)
        (kit2.look if args[0] == "look" else kit2.line)(args[1], px, args[3:] or list(PIECES))
        return
    total = 0
    for name in PIECES:
        p, ob = grab(name)
        total += p.tris()
        co = np.array([v.co[:] for v in ob.data.vertices])
        low = co[co[:, 2] < 1.9]
        print(f"{name:12s} {p.tris():5d} tris {ob['corners']:5d} corners  below 1.9 m: x {low[:, 0].min():.2f}..{low[:, 0].max():.2f}  z {-low[:, 1].max():.2f}..{-low[:, 1].min():.2f}  r {np.hypot(low[:, 0], low[:, 1]).max():.2f}  |  y {co[:, 2].min():.2f}..{co[:, 2].max():.2f}  R {np.hypot(co[:, 0], co[:, 1]).max():.2f}")
    print("total", total)
    out = os.path.join(os.path.dirname(HERE), "public", "models", "kit4.glb")
    export(out, os.path.join(bpy.app.tempdir, "kit4.blend"))
    print("kit4.glb", os.path.getsize(out))


if __name__ == "__main__":
    main()
