"""Hard-surface helpers for the farm kit and the feed cart.

Everything is modelled in GAME axes (+X right, +Y up, +Z toward the viewer) as a soup of
coloured faces; `Piece.build()` paints it, works out the normals and makes the Blender
mesh in Blender axes. Colours are sRGB triples until the very last step, because mixing
paint in linear light looks like mixing lamps.
"""
import math, os, random, sys
from contextlib import contextmanager
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from palette import HEX  # noqa: E402

TAU = math.tau


# ------------------------------------------------------------------ colour
def C(name):
    h = HEX.get(name, name).lstrip("#")
    return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])


def mix(a, b, t):
    a = C(a) if isinstance(a, str) else a
    b = C(b) if isinstance(b, str) else b
    return a * (1 - t) + b * t


LIGHT, DARK = C("#FFE9BE"), C("#33222F")


def lit(c, k=0.25):
    """Toward warm light: the lighter stroke on an edge."""
    return mix(c, LIGHT, k)


def dim(c, k=0.3):
    """Into shade: same hue, a breath of plum."""
    c = C(c) if isinstance(c, str) else c
    return mix(c, c * (0.40, 0.385, 0.45) + DARK * 0.10, k)


def to_linear(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


# ------------------------------------------------------------------ small maths
def v3(*a):
    return np.array(a, dtype=float)


def unit(v):
    return v / (np.linalg.norm(v) or 1)


def rot(rx=0.0, ry=0.0, rz=0.0):
    """Ry·Rx·Rz; ry turns like Object3D.rotation.y."""
    cx, sx, cy, sy, cz, sz = math.cos(rx), math.sin(rx), math.cos(ry), math.sin(ry), math.cos(rz), math.sin(rz)
    X = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    Y = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    Z = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return Y @ X @ Z


_P = np.random.default_rng(5).permutation(256)
_P = np.concatenate([_P, _P, _P])


def noise3(p):
    """Value noise in -1..1."""
    p = np.asarray(p, float)
    i = np.floor(p).astype(int)
    f = p - i
    f = f * f * (3 - 2 * f)
    i &= 255
    out = 0.0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                h = _P[_P[_P[(i[0] + dx) & 255] + ((i[1] + dy) & 255)] + ((i[2] + dz) & 255)]
                out += h * (f[0] if dx else 1 - f[0]) * (f[1] if dy else 1 - f[1]) * (f[2] if dz else 1 - f[2])
    return out / 127.5 - 1


# ------------------------------------------------------------------ profiles
def rect(w, h, b):
    """Chamfered rectangle, counter-clockwise; odd edges are the chamfers."""
    x, y = w / 2, h / 2
    return [(-x + b, -y), (x - b, -y), (x, -y + b), (x, y - b), (x - b, y), (-x + b, y), (-x, y - b), (-x, -y + b)]


RECT_TAGS = [0, 1, 0, 1, 0, 1, 0, 1]


def ngon(r, n, phase=0.0, squash=1.0):
    return [(r * math.cos(phase + TAU * i / n), r * squash * math.sin(phase + TAU * i / n)) for i in range(n)]


class Face:
    __slots__ = ("p", "c", "g", "w", "fx", "n")

    def __init__(self, p, c, g, w, fx, n=None):
        self.p, self.c, self.g, self.w, self.fx, self.n = p, c, g, w, fx, n


class Piece:
    """One exported node."""

    def __init__(self, name, seed=1):
        self.name = name
        self.faces = []
        self.rng = random.Random(seed)
        self._m = np.eye(4)
        self._g = 0
        self._crease = {}
        self._facet = {}
        self.fx = {}

    # -- placement
    @contextmanager
    def at(self, x=0.0, y=0.0, z=0.0, rx=0.0, ry=0.0, rz=0.0, s=1.0):
        old = self._m
        m = np.eye(4)
        m[:3, :3] = rot(rx, ry, rz) * (s if np.isscalar(s) else np.array(s))
        m[:3, 3] = (x, y, z)
        self._m = old @ m
        yield self
        self._m = old

    @contextmanager
    def effects(self, **kw):
        """Overrides for the paint pass: ao, dust, grain, tint are multipliers, reach is metres,
        ghost keeps a part from shading the others."""
        old = self.fx
        self.fx = {**old, **kw}
        yield self
        self.fx = old

    def j(self, a):
        return self.rng.uniform(-a, a)

    def tone(self, c, v=0.07, h=0.03):
        """A plank is never quite the colour of its neighbour."""
        c = C(c) if isinstance(c, str) else c
        k = self.j(v)
        c = lit(c, k) if k > 0 else dim(c, -k * 2.2)
        return np.clip(c + self.j(h) * np.array([1.0, 0.15, -0.8]), 0, 1)   # warm or cool, never green or pink

    # -- faces
    def group(self, crease=None, facet=0.0):
        self._g += 1
        if crease is not None:
            self._crease[self._g] = math.cos(math.radians(crease))
        if facet:
            self._facet[self._g] = facet
        return self._g

    def face(self, pts, col, g=None, w=1.0, out=None, away=None, shade=None):
        """col: one colour or one per corner. out: direction the face must look at;
        away: point it must look away from. shade: borrowed normal for lighting."""
        p = np.array(pts, float)
        c = np.array(col, float)
        if c.ndim == 1:
            c = np.repeat(c[None], len(p), 0)
        # Drop repeated corners (poles of lathes, collapsed chamfers).
        keep = [i for i in range(len(p)) if np.linalg.norm(p[i] - p[i - 1]) > 1e-5]
        if len(keep) < 3:
            return
        p, c = p[keep], c[keep]
        n = newell(p)
        if away is not None:
            out = p.mean(0) - np.asarray(away, float)
        if out is not None and np.dot(n, out) < 0:
            p, c = p[::-1], c[::-1]
        p = p @ self._m[:3, :3].T + self._m[:3, 3]
        if np.linalg.det(self._m[:3, :3]) < 0:
            p, c = p[::-1], c[::-1]
        self.faces.append(Face(p, c, g, w, self.fx, None if shade is None else unit(self._m[:3, :3] @ shade)))

    # -- primitives
    def box(self, c, s, b=0.02, col=None, ecol=None, omit="", r=(0, 0, 0), ends=None):
        """Chamfered box. omit: letters of faces to leave out, from 'x+ x- y+ y- z+ z-'
        written as XxYyZz (capital = positive side). ends: colour of the X end faces."""
        col = C(col) if isinstance(col, str) else col
        ecol = lit(col, 0.3) if ecol is None else ecol
        skip = {("XxYyZz".index(ch) // 2, 1 if ch.isupper() else -1) for ch in omit}
        h = np.array(s, float) / 2
        b = min(b, h.min() * 0.9)
        g = self.group()
        with self.at(*c, *r):
            for a in range(3):
                t1, t2 = (a + 1) % 3, (a + 2) % 3
                for sg in (-1, 1):
                    if (a, sg) in skip:
                        continue
                    pts = []
                    for s1, s2 in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                        q = np.zeros(3)
                        q[a] = sg * h[a]
                        q[t1] = s1 * (h[t1] - (0 if (t1, s1) in skip else b))
                        q[t2] = s2 * (h[t2] - (0 if (t2, s2) in skip else b))
                        pts.append(q)
                    self.face(pts, col if a or ends is None else ends, g, 1, away=(0, 0, 0))
                for s1 in (-1, 1):                # chamfers running along axis a
                    for s2 in (-1, 1):
                        if (t1, s1) in skip or (t2, s2) in skip:
                            continue
                        lo = -h[a] + (0 if (a, -1) in skip else b)
                        hi = h[a] - (0 if (a, 1) in skip else b)
                        q = np.zeros((4, 3))
                        q[:, a] = (lo, hi, hi, lo)
                        q[:, t1] = s1 * (h[t1] - np.array([0, 0, b, b]))
                        q[:, t2] = s2 * (h[t2] - np.array([b, b, 0, 0]))
                        self.face(q, ecol, g, 0.03, away=(0, 0, 0))
            for sx in (-1, 1):
                for sy in (-1, 1):
                    for sz in (-1, 1):
                        sg = (sx, sy, sz)
                        if any((a, sg[a]) in skip for a in range(3)):
                            continue
                        q = np.array([[sg[k] * (h[k] - (0 if k == a else b)) for k in range(3)] for a in range(3)])
                        self.face(q, ecol, g, 0.02, away=(0, 0, 0))

    def sweep(self, path, prof, col, tags=None, ecol=None, caps=("bevel", "bevel"), b=0.015, up=(0, 1, 0),
              scale=None, twist=None, skip=(), cap_col=None, crease=None, facet=0.0):
        """Push a convex profile along a path. prof is in (side, up) coordinates."""
        path = [np.array(p, float) for p in path]
        n, m = len(path), len(prof)
        cols = [C(c) if isinstance(c, str) else np.asarray(c, float) for c in (col if isinstance(col, list) else [col] * n)]
        scale = scale or [1.0] * n
        twist = twist or [0.0] * n
        tags = tags or ([1 if i % 2 else 0 for i in range(m)] if m == 8 and prof[0][1] == prof[1][1] else [0] * m)
        g = self.group(crease, facet)
        rings, dirs = [], []
        for i in range(n):
            t = unit(path[min(i + 1, n - 1)] - path[max(i - 1, 0)])
            u = unit(np.cross(np.array(up, float), t))
            w = np.cross(t, u)
            ca, sa = math.cos(twist[i]), math.sin(twist[i])
            sc = scale[i] if not np.isscalar(scale[i]) else (scale[i], scale[i])
            rings.append([path[i] + u * (x * sc[0] * ca - y * sc[1] * sa) + w * (x * sc[0] * sa + y * sc[1] * ca) for x, y in prof])
            dirs.append(t)

        def ring_pair(ra, rb, ca, cb, ea=None, eb=None, weight=1.0):
            mid = (np.mean(ra, 0) + np.mean(rb, 0)) / 2
            for k in range(m):
                if k in skip:
                    continue
                k2 = (k + 1) % m
                bevel = tags[k] or weight < 1
                a, bb = (ca, cb) if not bevel else (ea, eb)
                self.face([ra[k], ra[k2], rb[k2], rb[k]], [a, a, bb, bb], g, 0.03 if bevel else 1.0, away=mid)

        edge = [lit(c, 0.3) if ecol is None else ecol for c in cols]
        for i in range(n - 1):
            ring_pair(rings[i], rings[i + 1], cols[i], cols[i + 1], edge[i], edge[i + 1])
        for end, style in ((0, caps[0]), (n - 1, caps[1])):
            if not style:
                continue
            d = -dirs[0] if end == 0 else dirs[-1]
            ring, cc = rings[end], cols[end] if cap_col is None else (C(cap_col) if isinstance(cap_col, str) else cap_col)
            if style == "bevel":
                mid = np.mean(ring, 0)
                size = max(np.linalg.norm(q - mid) for q in ring)
                inner = [mid + (q - mid) * max(0.1, 1 - 1.4 * b / size) + d * b for q in ring]
                for k in range(m):
                    k2 = (k + 1) % m
                    self.face([ring[k], ring[k2], inner[k2], inner[k]], edge[end], g, 0.03, away=mid - d * 10 * b)
                ring = inner
            self.face(ring, cc, g if style == "bevel" else None, 1, out=d)

    def log(self, a, b, r0, r1, col, n=7, ends=None, phase=0.0, caps=("flat", "flat"), bend=None, facet=0.0):
        """Round stick from a to b."""
        a, b = np.array(a, float), np.array(b, float)
        up = (0, 1, 0) if abs(unit(b - a)[1]) < 0.9 else (0, 0, 1)
        path, sc = [a, b], [1, r1 / r0]
        if bend is not None:
            path, sc = [a, (a + b) / 2 + np.array(bend, float), b], [1, (1 + r1 / r0) / 2, r1 / r0]
        self.sweep(path, ngon(r0, n, phase), col, tags=[0] * n, caps=caps, up=up, scale=sc, cap_col=ends, facet=facet)

    def lathe(self, rings, n, cols, phase=0.0, crease=40, facet=0.0, radial=None, seg=None, flat=False):
        """rings: (r, y) from the outside bottom up, over the rim and down the inside.
        cols: one per ring (corner colours) or a list of (below, above) pairs for hard steps.
        radial(k, ring) -> radius factor; seg(k) -> colour function per segment."""
        g = None if flat else self.group(crease, facet)

        def pt(i, k):
            r, y = rings[i]
            a = phase + TAU * k / n
            f = radial(k % n, i) if radial else 1.0
            dy = 0.0
            if isinstance(f, tuple):
                f, dy = f
            return np.array([r * f * math.sin(a), y + dy, r * f * math.cos(a)])

        cols = [C(c) if isinstance(c, str) else c for c in cols]
        for i in range(len(rings) - 1):
            dr, dy = rings[i + 1][0] - rings[i][0], rings[i + 1][1] - rings[i][1]
            lo = cols[i][1] if isinstance(cols[i], tuple) else cols[i]
            hi = cols[i + 1][0] if isinstance(cols[i + 1], tuple) else cols[i + 1]
            lo, hi = (C(c) if isinstance(c, str) else c for c in (lo, hi))
            for k in range(n):
                f = seg(k) if seg else (lambda c: c)
                a = phase + TAU * (k + 0.5) / n
                q = [pt(i, k), pt(i, k + 1), pt(i + 1, k + 1), pt(i + 1, k)]
                self.face(q, [f(lo), f(lo), f(hi), f(hi)], g, 1.0,
                          out=(dy * math.sin(a), -dr, dy * math.cos(a)))

    def tent(self, p, tip, w, col, tipcol=None, side=None):
        """Three-sided spike: grass, straw, a leaf. Visible from everywhere, no base."""
        p, tip = np.array(p, float), np.array(tip, float)
        d = unit(tip - p)
        s = unit(np.cross(d, (0, 1, 0) if abs(d[1]) < 0.9 else (1, 0, 0))) if side is None else unit(np.array(side, float))
        o = np.cross(s, d)
        col = C(col) if isinstance(col, str) else col
        tipcol = lit(col, 0.3) if tipcol is None else tipcol
        q = [p - s * w / 2 - o * w * 0.16, p + s * w / 2 - o * w * 0.16, p + o * w * 0.3]
        for k in range(3):
            self.face([q[k], q[(k + 1) % 3], tip], [col, col, tipcol], None, away=p * 0.6 + tip * 0.4)

    def leaf(self, p, d, n, l, w, col, tip=None, curl=0.12):
        """Folded leaf, four triangles, both sides painted. d: direction, n: which way is up.
        It borrows the normal of the mass it grows on, so foliage shades as one body."""
        d, n = unit(np.array(d, float)), unit(np.array(n, float))
        s = unit(np.cross(d, n))
        up = np.cross(s, d)
        p = np.array(p, float)
        a, e = p, p + d * l - n * l * curl
        m = p + d * l * 0.42
        q0, q1 = m - s * w / 2 - up * w * 0.14, m + s * w / 2 - up * w * 0.14
        col = C(col) if isinstance(col, str) else col
        tip = lit(col, 0.22) if tip is None else tip
        for q, k in ((q0, 0.0), (q1, 0.12)):
            c = [dim(col, 0.15 + k), dim(col, k), dim(tip, k)]
            self.face([a, q, e], c, None, out=up, shade=unit(n + up * 0.4))
            self.face([a, q, e], [dim(x, 0.12) for x in c], None, out=-up, shade=unit(n + up * 0.2))

    def slab(self, outline, depth, col, back=None, side=None, z=0.0):
        """Flat cut-out in the XY plane, extruded along Z (weathervane, signs)."""
        pts = np.array(outline, float)
        front = np.c_[pts, np.full(len(pts), z + depth / 2)]
        rear = np.c_[pts, np.full(len(pts), z - depth / 2)]
        tris = triangulate(pts)
        for t in tris:
            self.face(front[list(t)], col, None, out=(0, 0, 1))
            self.face(rear[list(t)], col if back is None else back, None, out=(0, 0, -1))
        area = sum(pts[i - 1][0] * pts[i][1] - pts[i][0] * pts[i - 1][1] for i in range(len(pts)))
        for i in range(len(pts)):
            e = pts[i] - pts[i - 1]
            o = np.array([e[1], -e[0], 0]) * (1 if area > 0 else -1)
            self.face([front[i - 1], front[i], rear[i], rear[i - 1]], side if side is not None else lit(col, 0.2), None, out=o)

    def raw(self, V, F, colour, facet=0.0, crease=None):
        """Arbitrary closed mesh, e.g. from `blob`. colour(point, normal) -> sRGB."""
        g = self.group(crease, facet)
        V = np.asarray(V, float)
        N = np.zeros_like(V)
        for f in F:
            n = newell(V[list(f)])
            for i in f:
                N[i] += n
        cs = [colour(V[i], unit(N[i])) for i in range(len(V))]
        for f in F:
            self.face(V[list(f)], [cs[i] for i in f], g)

    # -- finishing
    def tris(self):
        return sum(len(f.p) - 2 for f in self.faces)

    def build(self, ao=0.55, reach=0.7, dust=0.3, dust_h=0.3, grain=0.05, origin=(0, 0, 0), ground=True, rays=28):
        fs = self.faces
        flat = [newell(f.p) for f in fs]
        fn = [unit(n) for n in flat]
        # Face-weighted normals: big faces stay flat, chamfers roll between them.
        bucket = {}
        for f, n, u in zip(fs, flat, fn):
            if f.g is None:
                continue
            for p in f.p:
                bucket.setdefault((f.g, *np.round(p, 4)), []).append((n * f.w, u))
        V, I, N, K = [], [], [], []
        index, seen = {}, set()
        bvh = None
        if ao:
            bv, bf = [], []
            for f in fs:
                if f.fx.get("ghost"):                       # thin dressing casts no painted shade
                    continue
                bf.append(tuple(range(len(bv), len(bv) + len(f.p))))
                bv += [tuple(p) for p in f.p]
            if ground:
                bf.append(tuple(range(len(bv), len(bv) + 4)))
                bv += [(-60, 0, -60), (60, 0, -60), (60, 0, 60), (-60, 0, 60)]
            bvh = BVHTree.FromPolygons([Vector(p) for p in bv], bf)
        dirs = hemisphere(rays)
        for f, u in zip(fs, fn):
            mid = f.p.mean(0)
            ids = []
            for p, c in zip(f.p, f.c):
                n = u
                if f.g is not None:
                    lim = self._crease.get(f.g, -2)
                    n = unit(sum((a for a, b in bucket[(f.g, *np.round(p, 4))] if np.dot(b, u) > lim), np.zeros(3)))
                    if f.g in self._facet:
                        n = unit(n * (1 - self._facet[f.g]) + u * self._facet[f.g])
                elif f.n is not None:
                    n = f.n
                c = np.array(c)
                fx = f.fx
                k = ao * fx.get("ao", 1)
                if bvh and k:
                    c = dim(c, min(0.95, k * occlusion(bvh, p + (mid - p) * 0.06 + u * 0.012, u, dirs, fx.get("reach", reach))))
                g = grain * fx.get("grain", 1)
                if g:
                    a = noise3(p * 1.7 + 11) * 0.6 + noise3(p * (5.1, 1.9, 5.1) + 3) * 0.4
                    c = lit(c, a * g * 2) if a > 0 else dim(c, -a * g * 3.2)
                t = 0.5 + 0.5 * u[1]                    # warm tops, plum undersides
                k = fx.get("tint", 1)
                c = lit(c, 0.07 * k * max(0, t - 0.55) / 0.45) if t > 0.55 else dim(c, 0.3 * k * max(0, 0.42 - t) / 0.42)
                if dust and p[1] < dust_h and fx.get("dust", 1):
                    c = mix(c, mix("mud", "dirt", 0.55), dust * fx.get("dust", 1) * (1 - max(0, p[1]) / dust_h) ** 1.3)
                key = tuple(np.round(p, 5))
                if key not in index:
                    index[key] = len(V)
                    V.append(p - np.array(origin))
                ids.append(index[key])
                N.append(n)
                K.append(c)
            # A two-sided leaf is two faces on the same corners; Blender only accepts that on separate vertices.
            if frozenset(ids) in seen:
                V += [V[i] for i in ids]
                ids = list(range(len(V) - len(ids), len(V)))
            seen.add(frozenset(ids))
            I.append(ids)
        return make_mesh(self.name, V, I, N, K, origin)


def newell(p):
    q = np.roll(p, -1, 0)
    return np.array([np.sum((p[:, 1] - q[:, 1]) * (p[:, 2] + q[:, 2])), np.sum((p[:, 2] - q[:, 2]) * (p[:, 0] + q[:, 0])),
                     np.sum((p[:, 0] - q[:, 0]) * (p[:, 1] + q[:, 1]))]) / 2


def hemisphere(n):
    """Cosine-weighted directions around +Z."""
    out = []
    for i in range(n):
        r, a = math.sqrt((i + 0.5) / n), i * 2.39996
        out.append((r * math.cos(a), r * math.sin(a), math.sqrt(1 - r * r)))
    return np.array(out)


def occlusion(bvh, p, n, dirs, reach):
    t = unit(np.cross(n, (0, 1, 0) if abs(n[1]) < 0.9 else (1, 0, 0)))
    b = np.cross(n, t)
    o, s = Vector(p), 0.0
    for d in dirs:
        hit = bvh.ray_cast(o, Vector(t * d[0] + b * d[1] + n * d[2]), reach)
        if hit[0] is not None:
            s += 1 - 0.7 * hit[3] / reach
    return s / len(dirs)


def triangulate(pts):
    """Ear clipping for the few concave outlines we have."""
    idx = list(range(len(pts)))
    if sum(pts[i - 1][0] * pts[i][1] - pts[i][0] * pts[i - 1][1] for i in idx) < 0:
        idx.reverse()
    cross = lambda a, b, c: (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    out = []
    while len(idx) > 3:
        for i in range(len(idx)):
            a, b, c = idx[i - 1], idx[i], idx[(i + 1) % len(idx)]
            if cross(pts[a], pts[b], pts[c]) <= 1e-9:
                continue
            if any(cross(pts[a], pts[b], pts[q]) >= 0 and cross(pts[b], pts[c], pts[q]) >= 0 and cross(pts[c], pts[a], pts[q]) >= 0
                   for q in idx if q not in (a, b, c)):
                continue
            out.append((a, b, c))
            idx.pop(i)
            break
        else:
            break
    return out + [tuple(idx)]


def blob(sdf, lo, hi, voxel, tris, seed=0):
    """Mesh the zero level of sdf(x, y, z arrays) and reduce it to about `tris` triangles."""
    import openvdb as vdb
    lo, hi = np.array(lo, float), np.array(hi, float)
    n = np.ceil((hi - lo) / voxel).astype(int) + 1
    ax = [lo[i] + voxel * np.arange(n[i]) for i in range(3)]
    f = sdf(*np.meshgrid(*ax, indexing="ij")).astype(np.float32)
    # Close the volume at the walls of the grid.
    for i in range(3):
        s = [slice(None)] * 3
        for e in (0, -1):
            s[i] = e
            f[tuple(s)] = np.maximum(f[tuple(s)], voxel)
            s[i] = slice(None)
    grid = vdb.FloatGrid(4.0)
    grid.copyFromArray(np.clip(f, -4, 4))
    V, Q = grid.convertToQuads(0.0)
    V = V * voxel + lo
    me = bpy.data.meshes.new("tmp")
    me.from_pydata(V.tolist(), [], Q.tolist())
    me.update()
    ob = bpy.data.objects.new("tmp", me)
    bpy.context.scene.collection.objects.link(ob)
    md = ob.modifiers.new("d", "DECIMATE")
    md.ratio = min(1, tris / (len(Q) * 2))
    md.use_collapse_triangulate = True
    ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get())
    m2 = ev.to_mesh()
    V = np.array([v.co[:] for v in m2.vertices])
    F = [tuple(p.vertices) for p in m2.polygons]
    ev.to_mesh_clear()
    bpy.data.objects.remove(ob)
    # convertToQuads winds inward or outward depending on the sign convention; settle it by volume.
    vol = sum(np.dot(V[f[0]], np.cross(V[f[1]], V[f[2]])) for f in F)
    return V, [f[::-1] for f in F] if vol < 0 else F


def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)


def spheres(balls, k=0.12):
    """Smooth union; each ball is (x, y, z, r) or (x, y, z, rx, ry, rz)."""
    def f(x, y, z):
        out = None
        for b in balls:
            r = (b[3],) * 3 if len(b) == 4 else b[3:6]
            d = (np.sqrt(((x - b[0]) / r[0]) ** 2 + ((y - b[1]) / r[1]) ** 2 + ((z - b[2]) / r[2]) ** 2) - 1) * min(r)
            out = d if out is None else smin(out, d, k)
        return out
    return f


# ------------------------------------------------------------------ Blender side
def material():
    m = bpy.data.materials.get("paint")
    if m:
        return m
    m = bpy.data.materials.new("paint")
    m.use_backface_culling = True
    nt = m.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Roughness"].default_value = 0.9
    bsdf.inputs["Specular IOR Level"].default_value = 0.1
    vc = nt.nodes.new("ShaderNodeVertexColor")
    vc.layer_name = "Col"
    nt.links.new(vc.outputs[0], bsdf.inputs["Base Color"])
    return m


def make_mesh(name, V, I, N, K, origin=(0, 0, 0)):
    """Game axes in, Blender axes out: (x, y, z) -> (x, -z, y)."""
    flip = lambda p: (p[0], -p[2], p[1])
    me = bpy.data.meshes.new(name)
    me.from_pydata([flip(p) for p in V], [], I)
    if me.validate(verbose=True):
        print('WARNING: invalid geometry removed from', name)
    attr = me.color_attributes.new("Col", "BYTE_COLOR", "CORNER")
    lin = to_linear(np.array(K))
    attr.data.foreach_set("color", np.c_[lin, np.ones(len(lin))].astype(np.float32).ravel())
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    me.normals_split_custom_set([flip(n) for n in N])
    me.materials.append(material())
    me.update()
    ob = bpy.data.objects.new(name, me)
    ob.location = flip(origin)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def export(path, blend):
    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=blend, compress=True)
    bpy.ops.export_scene.gltf(
        filepath=path, export_format="GLB", export_yup=True, export_normals=True, export_texcoords=False,
        export_tangents=False, export_materials="EXPORT", export_vertex_color="ACTIVE", export_all_vertex_colors=False,
        export_animations=False, export_skins=False, export_morph=False, export_extras=False)
