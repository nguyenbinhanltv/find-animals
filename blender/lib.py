"""
lib.py - the character factory for Lo Duoi. One Python file per character, no downloads, same output every run.

A character is a list of soft PARTS (balls and rounded cones, melted together as one smooth-min SDF), a list of
CRISP pieces (eyes, beak, horns, hooves: small exact meshes), a BONE table and CLIPS (functions of time that pose
the bones). Skin weights and colours come from the distance to each part, so a part carries its bone and its paint.

COORDINATES. Everything you type is (x, f, u) in metres: x = the animal's LEFT, f = forward, u = up, ground at u=0.
    (Blender gets (x, -f, u), glTF gets (x, u, f): it faces -Y in the .blend and +Z in the game.)
ANGLES are degrees about the character's own axes, whatever way the bone points:
    pitch + = nose up / limb swings forward,  yaw + = turns to its left,  roll + = leans to its left.
    The GLB stores every joint with an identity rest rotation, so game code can do the same: in three.js
    bone.rotation.set(-pitch, yaw, -roll, "YXZ") in radians, plus the bone's own rest position.

USAGE (blender -b --factory-startup --python pig.py -- build | look out.png | sheet outdir [Clip,Clip] | check)
    import sys, os; sys.dont_write_bytecode = True; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from lib import *
    c = Character("pig", tris=2500, voxel=0.011, coats=4)
    c.bones(                                                        # parents first; *L names also create *R
        ("root", None, (0, 0, 0), (0, .2, 0)),      ("body", "root", (0, -.2, .45), (0, .2, .45)),
        ("belly", "body", (0, -.1, .44), (0, .1, .44)),             # leaf bone: breathe by scaling it
        ("neck", "body", (0, .28, .48), (0, .36, .5)), ("head", "neck", (0, .36, .5), (0, .6, .46)),
        ("eyeL", "head", (.1, .55, .56), (.1, .55, .6)),            # points up, so scale(u=) is a blink
        ("earL", "head", (.1, .42, .62), (.17, .44, .74)),
        ("legFL", "body", (.15, .2, .36), (.15, .215, .18)), ("shinFL", "legFL", (.15, .215, .18), (.15, .2, 0)))
    PINK = ["pink", "#8a5a44", "white", "ink"]                      # one palette name or #hex per coat
    c.soft(ball("belly", (0, -.1, .46), (.27, .36, .27), PINK), ball("head", (0, .45, .5), .17, PINK, k=.08))
    c.soft(*mirror(cone("legFL", (.15, .2, .36), (.15, .215, .18), .09, .065, PINK, k=.05),
                   cone("shinFL", (.15, .215, .18), (.15, .2, .05), .06, .05, PINK)))
    c.crisp(*mirror(sphere("eyeL", (.1, .55, .57), .018, "ink", raw=True)))
    c.limb("FL", "legFL", "shinFL", sole=.05); c.limb("FR", "legFR", "shinFR", sole=.05)    # IK, planted by default
    @c.stance                                                       # neutral pose, applied before every clip
    def stand(p): p.rot("head", pitch=5)
    @c.clip("Idle", 6, loop=True)
    def idle(t, p):                                                 # p adds on top of the stance
        p.scale("belly", u=1 + .02 * wave(t, 3)); p.blink(t, 1.3, 4.4)
        p.rot("head", yaw=keys(t, (1, 0), (1.3, 25), (2.5, 25), (2.9, 0)))
    WALK = c.gait("walk", period=.45, stride=.4, duty=.55)          # records stride/(duty*period) m/s for anim.json
    @c.clip("Walk", .45, loop=True)
    def walk(t, p): WALK.step(p, t, "FL", 0, lift=.07); WALK.step(p, t, "FR", .5, lift=.07)
    c.jiggle("earL", stiff=160, damp=9)                             # follows late, overshoots, settles; loops cleanly
    main(c)                                                         # build writes .glb, .blend and anim.json
Birds: c.limb("L", "legL", None, foot="footL") (one bone aims and slides into the body, foot stays flat on the ground).
People: c.limb("L", "legL", "shinL", foot="footL"), and arms: c.limb("handL", "armL", "foreL", space="body").
Markings: @c.stencil("patch") cuts a crisp paint edge into the mesh, @c.paint colours the sides of it (see goat.py).
Mouths: put the jaw in its own group, let it overlap the muzzle, and stencil "mouth" with -v.other (see goat.py).
More on a Pose: move, both (pairs), foot, free, eyes, ground. Curves: keys, ease, bump, wave, spring.
Scripts never touch the scene until main(), so a character file can be imported and inspected.
"""
import json
import math
import os
import struct
import sys
import time

import bmesh
import bpy
import numpy as np
import openvdb as vdb
from mathutils import Matrix

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from palette import rgb  # noqa: E402

FPS = 30
HERE = os.path.dirname(os.path.abspath(__file__))
MODELS = os.path.normpath(os.path.join(HERE, "..", "public", "models"))

__all__ = [
    "Character", "ball", "cone", "sphere", "dome", "tube", "lathe", "block", "dabs", "seal", "mirror", "main", "rgb", "np", "math", "FPS",
    "wave", "keys", "ease", "bump", "spring", "mix", "clamp",
]


# ---------------------------------------------------------------- small maths
def V(p):
    """(x, f, u) -> Blender (x, -f, u). Also works on N x 3 arrays."""
    return np.asarray(p, float) * (1, -1, 1)


def _rot(pitch=0.0, yaw=0.0, roll=0.0):
    a, b, c = np.radians((-pitch, yaw, roll))
    ca, sa, cb, sb, cc, sc = math.cos(a), math.sin(a), math.cos(b), math.sin(b), math.cos(c), math.sin(c)
    return (np.array([[cb, -sb, 0], [sb, cb, 0], [0, 0, 1.0]])
            @ np.array([[1.0, 0, 0], [0, ca, -sa], [0, sa, ca]])
            @ np.array([[cc, 0, sc], [0, 1.0, 0], [-sc, 0, cc]]))


def _mat(R=None, t=None):
    m = np.eye(4)
    if R is not None:
        m[:3, :3] = R
    if t is not None:
        m[:3, 3] = t
    return m


def _inv(m):
    return np.linalg.inv(m)


def _unit(v):
    return v / max(float(np.linalg.norm(v)), 1e-9)


def _between(a, b):
    """Smallest rotation taking direction a to direction b."""
    a, b = _unit(a), _unit(b)
    v, c = np.cross(a, b), float(a @ b)
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + K + K @ K / (1 + c) if c > -0.9999 else np.diag((1.0, -1.0, -1.0))


def clamp(x, lo=0.0, hi=1.0):
    return lo if x < lo else hi if x > hi else x


def mix(a, b, k):
    return a + (b - a) * k


def ease(t, a=0.0, b=1.0):
    """0 before a, 1 after b, smooth in between."""
    k = clamp((t - a) / (b - a))
    return k * k * (3 - 2 * k)


def wave(t, period, phase=0.0):
    """Sine, phase in cycles."""
    return math.sin(2 * math.pi * (t / period + phase))


def bump(t, a, peak, b):
    """0 -> 1 at peak -> 0."""
    return ease(t, a, peak) * (1 - ease(t, peak, b))


def spring(t, t0, hz=3.0, decay=5.0):
    """Ringing that starts at t0: 0 before, then a damped sine with first peak near 1."""
    s = t - t0
    return 0.0 if s <= 0 else math.exp(-decay * s) * math.sin(2 * math.pi * hz * s) * 1.25


_EASE = {
    "io": lambda k: k * k * (3 - 2 * k), "lin": lambda k: k, "in": lambda k: k * k, "out": lambda k: 1 - (1 - k) ** 2,
    "snap": lambda k: 1 - (1 - k) ** 4, "fall": lambda k: k ** 3,
    "back": lambda k: 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2, "hold": lambda k: 0.0,
}


def keys(t, *ks):
    """Hand-posed curve: keys(t, (time, value), (time, value, easing), ...). Values may be numbers or tuples.
    The easing (io, in, out, lin, snap, back, fall, hold) shapes the move INTO that key."""
    if t <= ks[0][0]:
        return ks[0][1]
    for a, b in zip(ks, ks[1:]):
        if t < b[0]:
            k = _EASE[b[2] if len(b) > 2 else "io"]((t - a[0]) / (b[0] - a[0]))
            return tuple(mix(x, y, k) for x, y in zip(a[1], b[1])) if isinstance(a[1], tuple) else mix(a[1], b[1], k)
    return ks[-1][1]


def _noise(p, seed=0):
    """Value noise, 0..1, no state: the same point always gives the same number."""
    i = np.floor(p).astype(np.int64)
    f = p - i
    f = f * f * (3 - 2 * f)
    out = np.zeros(len(p))
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                n = ((i[:, 0] + dx) * 374761393 + (i[:, 1] + dy) * 668265263 + (i[:, 2] + dz) * 1440662683 + seed * 362437) & 0xFFFFFFFF
                n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
                h = ((n ^ (n >> 16)) & 0xFFFF) / 65535.0
                w = np.abs(1 - dx - f[:, 0]) * np.abs(1 - dy - f[:, 1]) * np.abs(1 - dz - f[:, 2])
                out += h * w
    return out


# ---------------------------------------------------------------- parts
class Part:
    """One soft lump. Extra keywords shared by ball() and cone():
    k      how softly it melts into what came before it (m, default .04)
    joint  width of the skin-weight blend towards neighbouring bones (m, default: Character.joint)
    edge   width of the colour blend towards neighbouring parts (m, default: Character.edge)
    group  parts only melt inside their group; each group is its own closed shell (e.g. a jaw that opens)
    dig    True carves the shape out instead of adding it
    tag    name to find it again in paint()
    detail >1 keeps more triangles here, <1 fewer"""

    def __init__(self, kind, bone, col, k=0.04, joint=None, edge=None, group="skin", dig=False, tag="", detail=1.0, **geo):
        self.kind, self.bone, self.col, self.k, self.joint, self.edge = kind, bone, col, k, joint, edge
        self.group, self.dig, self.tag, self.detail, self.geo = group, dig, tag, detail, geo

    def dist(self, P):
        g = self.geo
        if self.kind == "ball":
            q = (P - g["c"]) @ g["R"]
            r = g["r"]
            k0 = np.linalg.norm(q / r, axis=1)
            k1 = np.maximum(np.linalg.norm(q / (r * r), axis=1), 1e-9)
            return np.where(k0 < 1e-4, -r.min(), k0 * (k0 - 1) / k1)
        a, b, r1, r2 = g["a"], g["b"], g["ra"], g["rb"]
        flat = g["flat"]
        if flat is not None:
            n, s = flat
            P = P + np.outer((P - a) @ n, n) * (1 / s - 1)
        ba = b - a
        l2 = float(ba @ ba)
        rr = r1 - r2
        a2, il2 = l2 - rr * rr, 1 / l2
        pa = P - a
        y = pa @ ba
        z = y - l2
        x2 = ((pa * l2 - np.outer(y, ba)) ** 2).sum(1)
        y2, z2 = y * y * l2, z * z * l2
        k = np.sign(rr) * rr * rr * x2
        d = (np.sqrt(np.maximum(x2 * a2 * il2, 0)) + y * rr) * il2 - r1
        d = np.where(np.sign(y) * a2 * y2 < k, np.sqrt(x2 + y2) * il2 - r1, d)
        d = np.where(np.sign(z) * a2 * z2 > k, np.sqrt(x2 + z2) * il2 - r2, d)
        return d * (flat[1] if flat is not None else 1)

    def bounds(self):
        g = self.geo
        if self.kind == "ball":
            e = np.abs(g["R"]) @ g["r"]
            return g["c"] - e, g["c"] + e
        r = np.array([[g["ra"]], [g["rb"]]])
        q = np.stack((g["a"], g["b"]))
        return (q - r).min(0), (q + r).max(0)

    def mirrored(self):
        g = dict(self.geo)
        M = np.diag((-1.0, 1, 1))
        for n in ("c", "a", "b"):
            if n in g:
                g[n] = g[n] * (-1, 1, 1)
        if "R" in g:
            g["R"] = M @ g["R"] @ M
        if g.get("flat") is not None:
            g["flat"] = (g["flat"][0] * (-1, 1, 1), g["flat"][1])
        return Part(self.kind, _flip(self.bone), self.col, self.k, self.joint, self.edge, self.group, self.dig, self.tag, self.detail, **g)


def ball(bone, c, r, col, rot=(0, 0, 0), **kw):
    """Ellipsoid. r = radius or (rx, rf, ru), rot = (pitch, yaw, roll). bone = name or {name: share}."""
    return Part("ball", bone, col, c=V(c), r=np.ones(3) * r if np.isscalar(r) else np.asarray(r, float), R=_rot(*rot), **kw)


def cone(bone, a, b, ra, rb, col, flat=None, **kw):
    """Rounded cone from a to b. flat = ((x, f, u) direction, factor) squashes it, e.g. for ears."""
    if flat is not None:
        flat = (_unit(V(flat[0])), flat[1])
    return Part("cone", bone, col, a=V(a), b=V(b), ra=ra, rb=rb, flat=flat, **kw)


class Crisp:
    """A small exact mesh, rigid on one bone. Keywords shared by all crisp builders:
    sharp  edges steeper than this many degrees stay hard (default 50)
    raw    True: keep the flat palette colour, no painted shading (eyes)
    tag    name to find it again in paint()"""

    def __init__(self, bone, v, faces, col, sharp=50.0, raw=False, tag=""):
        self.bone, self.v, self.faces, self.col, self.sharp, self.raw, self.tag = bone, np.asarray(v, float), faces, col, sharp, raw, tag

    def mirrored(self):
        return Crisp(_flip(self.bone), self.v * (-1, 1, 1), [tuple(reversed(f)) for f in self.faces], self.col, self.sharp, self.raw, self.tag)


def _loft(rings, cap=(True, True)):
    """Faces for a stack of equal rings; single-point rings become fans."""
    v, idx = [], []
    for r in rings:
        idx.append(range(len(v), len(v) + len(r)))
        v.extend(r)
    faces = []
    for a, b in zip(idx, idx[1:]):
        n = max(len(a), len(b))
        for i in range(n):
            j = (i + 1) % n
            if len(a) == 1:
                faces.append((a[0], b[j], b[i]))
            elif len(b) == 1:
                faces.append((a[i], a[j], b[0]))
            else:
                faces.append((a[i], a[j], b[j], b[i]))
    if cap[0] and len(idx[0]) > 2:
        faces.append(tuple(reversed(idx[0])))
    if cap[1] and len(idx[-1]) > 2:
        faces.append(tuple(idx[-1]))
    return np.array(v), faces


def _outward(v, faces):
    """Flip everything if the signed volume says the mesh is inside out."""
    vol = sum(float(np.dot(v[f[0]], np.cross(v[f[i]], v[f[i + 1]]))) for f in faces for i in range(1, len(f) - 1))
    return faces if vol > 0 else [tuple(reversed(f)) for f in faces]


def sphere(bone, c, r, col, rot=(0, 0, 0), seg=8, rings=5, top=0.0, **kw):
    """UV sphere or ellipsoid. top in 0..1 cuts that much off the bottom (see dome)."""
    R = _rot(*rot)
    r = np.ones(3) * r if np.isscalar(r) else np.asarray(r, float)
    rows = []
    end = math.pi * (1 - top)
    for i in range(rings + 1):
        a = end * i / rings
        if i == 0 or (i == rings and top == 0):
            rows.append([(0, 0, math.cos(a))])
        else:
            rows.append([(math.sin(a) * math.cos(2 * math.pi * j / seg), math.sin(a) * math.sin(2 * math.pi * j / seg), math.cos(a)) for j in range(seg)])
    v, f = _loft(rows, (True, True))
    v = (v * r) @ R.T + V(c)
    return Crisp(bone, v, _outward(v - v.mean(0), f), col, **kw)


def dome(bone, c, r, col, rot=(0, 0, 0), seg=8, rings=3, **kw):
    """Upper half of a sphere with a flat bottom: eyelids, caps, toe beans."""
    return sphere(bone, c, r, col, rot, seg, rings, top=0.5, **kw)


def tube(bone, pts, radii, col, seg=8, flat=1.0, up=(0, 0, 1), tip=False, **kw):
    """Swept tube through pts: horns, straps, toes, rims. radii per point; flat squashes the section along `up`;
    tip=True closes the end in a point."""
    P = V(pts)
    n = len(P)
    radii = [radii] * n if np.isscalar(radii) else radii
    U = V(up)
    rows = []
    for i in range(n):
        d = _unit(P[min(i + 1, n - 1)] - P[max(i - 1, 0)])
        s = np.cross(d, U)
        s = _unit(s) if np.linalg.norm(s) > 1e-3 else np.array((1.0, 0, 0))
        w = np.cross(s, d)
        if tip and i == n - 1:
            rows.append([P[i]])
        else:
            rows.append([P[i] + radii[i] * (math.cos(a) * s + flat * math.sin(a) * w) for a in (2 * math.pi * (j + .5) / seg for j in range(seg))])
    v, f = _loft(rows)
    return Crisp(bone, v, _outward(v - v.mean(0), f), col, **kw)


def lathe(bone, c, profile, col, rot=(0, 0, 0), seg=10, squash=(1, 1), **kw):
    """Turned shape: profile = [(radius, height), ...] from bottom to top around the up axis through c.
    radius 0 closes it. squash = (x, f) section scale. Hooves, hats, buckets."""
    R = _rot(*rot)
    rows = [[(0, 0, h)] if r <= 0 else
            [(r * squash[0] * math.cos(a), r * squash[1] * math.sin(a), h) for a in (2 * math.pi * (j + .5) / seg for j in range(seg))]
            for r, h in profile]
    v, f = _loft(rows)
    v = v @ R.T + V(c)
    return Crisp(bone, v, _outward(v - v.mean(0), f), col, **kw)


def block(bone, c, size, col, rot=(0, 0, 0), bevel=0.0, taper=1.0, **kw):
    """Box of (x, f, u) size, optional chamfer and top taper."""
    h = np.asarray(size, float) / 2
    b = min(bevel, h.min() * .98)

    def ring(z, inset, s):
        x, y = (h[0] - inset) * s, (h[1] - inset) * s
        e = b * s if b else 0
        return [(x, y - e, z), (x - e, y, z), (-x + e, y, z), (-x, y - e, z), (-x, -y + e, z), (-x + e, -y, z), (x - e, -y, z), (x, -y + e, z)] if b else [(x, y, z), (-x, y, z), (-x, -y, z), (x, -y, z)]
    rows = [ring(-h[2], b, 1), ring(-h[2] + b, 0, 1), ring(h[2] - b, 0, taper), ring(h[2], b, taper)] if b else [ring(-h[2], 0, 1), ring(h[2], 0, taper)]
    v, f = _loft(rows)
    v = v @ _rot(*rot).T + V(c)
    return Crisp(bone, v, _outward(v - v.mean(0), f), col, **kw)


def dabs(c, n, size, col, group="skin", where=None, flow=(0, -1, -.3), spacing=.03, lift=.0022, seed=1, tag="dab"):
    """Up to n flat kite-shaped brush dabs (2 triangles each) lying on the soft surface: feather tips, speckles, flecks.
    They follow the skin (same weights), point along `flow`, and cost nothing where a coat paints them like their
    surroundings. size = (length, width). where(v: Skin) -> bool picks the area. Call after c.bones() and c.soft():
    c.crisp(*dabs(c, 60, (.03, .018), COLOURS, where=lambda v: v.u > .2))"""
    ps = [q for q in c.parts if q.group == group]
    add = np.array([not q.dig for q in ps])
    lo, hi = np.min([q.bounds()[0] for q in ps], 0), np.max([q.bounds()[1] for q in ps], 0)
    P = lo + np.random.default_rng(seed).random((max(n * 80, 8000), 3)) * (hi - lo)

    def onto(P, times=8):
        for _ in range(times):
            P = P - c._normal(ps, P) * np.clip(c._field(ps, P), -.04, .04)[:, None]
        return P
    P = onto(P)
    P = P[np.abs(c._field(ps, P)) < .0015]
    if where is not None:
        P = P[np.asarray(where(c._skin(ps, P, c._normal(ps, P))[0]), bool)]
    keep = []
    for p in P:
        if len(keep) < n and all(float(np.linalg.norm(p - q)) > spacing for q in keep):
            keep.append(p)
    if not keep:
        return []
    P = np.array(keep)
    N = c._normal(ps, P)
    D = np.array([q.dist(P) for q in ps])
    jt = np.array([q.joint or c.joint for q in ps])[:, None]
    wb = np.where(add[:, None], np.clip(1 - (D - D[add].min(0)) / jt, 0, 1) ** 2, 0)
    W = wb.T @ np.stack([c._bone_row(q.bone) for q in ps])
    out, (length, width) = [], size
    for p, m, w in zip(P, N, W):
        t = V(flow)
        t = _unit(t - m * float(t @ m))
        s = np.cross(m, t)
        k = onto(np.array([p - t * length * .5, p - s * width * .5 + t * length * .08, p + t * length * .5, p + s * width * .5 + t * length * .08]), 2)
        k = k + c._normal(ps, k) * (((_noise(k / (c.voxel * 11) + 11.5, c.seed) - .5) * 2 * c.wonk)[:, None] + lift)
        f = (0, 1, 2, 3)
        if float(np.cross(k[1] - k[0], k[2] - k[0]) @ m) < 0:
            f = (3, 2, 1, 0)
        out.append(Crisp({c.names[i]: float(x) for i, x in enumerate(w) if x > 0}, k, [f], col, sharp=80, tag=tag))
    return out


def seal(c):
    """Closes the hairline cracks (about 0.01 mm) that decimation leaves along x = 0 between the two mirrored halves.
    Call once, right before main(c)."""
    build = c.build

    def sealed():
        if c.built:
            return c
        build()
        near = np.nonzero(np.abs(c.P[:, 0]) < 2e-4 + 2 * c.wonk)[0]
        left = set(near.tolist())
        while left:
            i = left.pop()
            mates = [i] + [j for j in left if np.abs(c.P[j] - c.P[i]).max() < 2.5e-4]
            left -= set(mates)
            if len(mates) > 1:
                c.P[mates] = c.P[mates].mean(0)
                if float((c.N[mates] @ c.N[i]).min()) > .97:
                    c.N[mates] = _unit(c.N[mates].mean(0))
        return c
    c.build = sealed


def _flip(name):
    if isinstance(name, dict):
        return {_flip(k): w for k, w in name.items()}
    return name[:-1] + "R" if name.endswith("L") else name[:-1] + "L" if name.endswith("R") else name


def mirror(*items):
    """The given left-side parts or crisp pieces plus their right-side twins (bone ...L -> ...R)."""
    return [m for it in items for m in (it, it.mirrored())]


class Skin:
    """What paint(v, coat, rgb) sees: arrays over all vertices, in (x, f, u)."""

    def __init__(self, pos, nrm, tags, dists, inside, other):
        self.pos, self.nrm, self._tags, self._dists, self._inside = pos, nrm, tags, dists, inside
        self.x, self.f, self.u = pos.T
        #: Distance to the other groups' shells, negative inside them. Jaw and muzzle overlap while the mouth is shut, so
        #: stencil("mouth", lambda v: -v.other) marks exactly the surface that only shows when it opens.
        self.other = other

    def inside(self, name):
        """True on the positive side of that stencil."""
        return self._inside[name]

    def tag(self, name):
        """True where the vertex belongs to the crisp piece, or mostly to the soft part, with that tag."""
        return self._tags == name

    def near(self, name):
        """Distance (m) to the nearest soft part with that tag (inf if it is in another group)."""
        return self._dists.get(name, np.full(len(self.x), np.inf))

    def noise(self, size=0.1, seed=1, stretch=(1, 1, 1)):
        """Smooth noise 0..1 with blobs about `size` metres wide; stretch lengthens them per axis."""
        q = self.pos / (size * np.asarray(stretch, float))
        return _noise(q + 7.3, seed) * .68 + _noise(q * 2.1 + 3.1, seed + 9) * .32


# ---------------------------------------------------------------- poses
class Pose:
    """One frame. Everything adds up (angles and moves add, scales multiply), so clips can be layered."""

    def __init__(self, rig):
        n = len(rig.names)
        self.rig = rig
        self.ang, self.mov, self.scl = np.zeros((n, 3)), np.zeros((n, 3)), np.ones((n, 3))
        self.feet = {name: [0.0, 0.0, 0.0] for name in rig.limbs}
        self.loose = set()
        self.on_ground = None

    def rot(self, bone, pitch=0.0, yaw=0.0, roll=0.0):
        self.ang[self.rig.idx[bone]] += (pitch, yaw, roll)

    def both(self, pair, pitch=0.0, yaw=0.0, roll=0.0):
        """Mirrored rotation of a pair, in terms of the left one: both("ear", roll=20) droops both ears,
        both("wing", roll=-60) lifts both wings, yaw + swings them back."""
        self.rot(pair + "L", pitch, yaw, roll)
        self.rot(pair + "R", pitch, -yaw, -roll)

    def move(self, bone, x=0.0, f=0.0, u=0.0):
        self.mov[self.rig.idx[bone]] += (x, -f, u)

    def scale(self, bone, s=1.0, x=1.0, f=1.0, u=1.0):
        """Uneven scale needs a bone that points straight along an axis (eyes up, belly forward). Keep it to leaves:
        children inherit it."""
        i = self.rig.idx[bone]
        if (x, f, u) != (1.0, 1.0, 1.0) and not self.rig.aligned[i]:
            raise ValueError(f"{bone} is not axis-aligned: give it a tail straight along x, f or u before scaling it unevenly")
        self.scl[i] *= (s * x, s * f, s * u)

    def eyes(self, open_):
        """1 = open, 0 = shut. Scales eyeL/eyeR towards their pivot."""
        for e in ("eyeL", "eyeR"):
            self.scale(e, u=max(open_, self.rig.shut))

    def blink(self, t, *times, speed=1.0):
        """Quick blinks at the given times; speed < 1 makes them slow and judgemental."""
        k = 0.0
        for a in times:
            k = max(k, keys(t, (a, 0.0), (a + .07 / speed, 1.0), (a + .11 / speed, 1.0), (a + .2 / speed, 0.0)))
        self.eyes(1 - k)

    def foot(self, limb, x=0.0, f=0.0, u=0.0):
        """Offset the limb's end from its rest place (legs: on the ground; u = height of the sole)."""
        o = self.feet[limb]
        o[0] += x; o[1] -= f; o[2] += u

    def free(self, *limbs):
        """Turn IK off: these limbs follow their parent and the angles given with rot()."""
        self.loose.update(limbs or self.rig.limbs)

    def ground(self, clearance=0.0):
        """Shift the whole character so that its lowest vertex touches the floor (toppling, rolling, lying)."""
        self.on_ground = clearance

    # -- solving
    def _local(self, i):
        h = self.rig.head[i]
        R = _rot(*self.ang[i]) * self.scl[i]
        return _mat(R, h + self.mov[i] - R @ h)

    def solve(self):
        """Deform matrices D (bones x 4 x 4) in Blender space: posed point = D @ rest point."""
        r = self.rig
        D, done = np.zeros((len(r.names), 4, 4)), set()
        owner = {l.upper: l for n, l in r.limbs.items() if n not in self.loose}
        for i in range(len(r.names)):
            if i in done:
                continue
            Dp = D[r.parent[i]] if r.parent[i] >= 0 else np.eye(4)
            if i in owner:
                done |= owner[i].solve(self, D, Dp)
            else:
                D[i] = Dp @ self._local(i)
        return D


class Limb:
    """Two-bone IK (or one sliding bone) solved in the parent's space, so a moving body never drags a planted foot."""

    def __init__(self, rig, name, upper, lower, foot, space, sole, bend):
        ix = rig.idx
        self.name, self.upper, self.lower = name, ix[upper], ix[lower] if lower else None
        self.foot, self.space = ix[foot] if foot else None, ix[space]
        last = self.lower if self.lower is not None else self.upper
        self.A, self.E = rig.head[self.upper], rig.tail[last]
        self.K = rig.head[self.lower] if lower else None
        self.sole = np.array([self.E + (sole * math.cos(a), sole * math.sin(a), 0) for a in np.linspace(0, 2 * math.pi, 9)[:-1]]) if sole else None
        axis = _unit(self.E - self.A)
        pole = V(bend)
        if self.K is not None:
            off = (self.K - self.A) - axis * float((self.K - self.A) @ axis)
            if np.linalg.norm(off) > .004:
                pole = off
        self.pole = _unit(pole - axis * float(pole @ axis))

    def solve(self, pose, D, Dp):
        rig, Ds, iDp = pose.rig, D[self.space], _inv(Dp)
        off = np.array(pose.feet[self.name])
        A = self.A + pose.mov[self.upper]
        lift = 0.0
        for _ in range(4 if self.sole is not None and self.foot is None else 1):
            T = (iDp @ Ds @ np.append(self.E + off + (0, 0, lift), 1))[:3]
            d = T - A
            if self.K is None:
                Du = Dp @ self._slide(T, d)
                Dl = Du
            else:
                Du, Dl, T = self._bend(Dp, A, d)
            if self.sole is not None:
                S = (_inv(Ds) @ Dl @ np.c_[self.sole, np.ones(len(self.sole))].T)[2]
                lift += self.E[2] + off[2] - float(S.min())
        D[self.upper] = Du
        done = {self.upper}
        if self.lower is not None:
            D[self.lower] = Dl
            done.add(self.lower)
        if self.foot is not None:
            e, i = (Dp @ np.append(T, 1))[:3], self.foot
            R = Ds[:3, :3] @ (_rot(*pose.ang[i]) * pose.scl[i])
            D[i] = _mat(R, e - R @ rig.head[i])
            done.add(i)
        return done

    def _slide(self, T, d):
        R = _between(self.E - self.A, d)
        return _mat(R, T - R @ self.E)

    def _bend(self, Dp, A, d):
        l1, l2 = np.linalg.norm(self.K - self.A), np.linalg.norm(self.E - self.K)
        dist = clamp(float(np.linalg.norm(d)), abs(l1 - l2) + 1e-4, (l1 + l2) * .9997)
        n = _unit(d)
        p = _unit(self.pole - n * float(self.pole @ n))
        c = clamp((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), -1, 1)
        K = A + n * l1 * c + p * l1 * math.sqrt(1 - c * c)
        E = A + n * dist
        n0 = _unit(self.E - self.A)
        side0, side = np.cross(n0, self.pole), np.cross(n, p)

        def frame(e, s):
            s = _unit(s - e * float(s @ e))
            return np.stack((e, s, np.cross(e, s)), 1)
        Ru = frame(_unit(K - A), side) @ frame(_unit(self.K - self.A), side0).T
        Rl = frame(_unit(E - K), side) @ frame(_unit(self.E - self.K), side0).T
        return Dp @ _mat(Ru, A - Ru @ self.A), Dp @ _mat(Rl, K - Rl @ self.K), E


class Gait:
    """Stance-accurate leg cycle: on the ground a foot moves back at exactly `speed`, in the air it swings forward."""

    def __init__(self, period, stride, duty):
        self.period, self.stride, self.duty = period, stride, duty
        self.speed = stride / (duty * period)

    def step(self, p, t, limb, phase, lift=.08, x=0.0, f=0.0, toe=None, peak=.45):
        """phase 0 = touch-down, in cycles. f shifts the whole stroke forward. toe = foot-bone pitch in mid swing.
        Returns (on_ground, progress 0..1 of that half)."""
        ph, half = (t / self.period - phase) % 1.0, self.stride / 2
        if ph > 1 - 1e-9:
            ph = 0.0
        if ph <= self.duty + 1e-9:
            s = ph / self.duty
            p.foot(limb, x=x, f=f + half - self.stride * s)
            return True, s
        s = (ph - self.duty) / (1 - self.duty)
        m = -min(self.stride / self.duty * (1 - self.duty), self.stride * 2.4)      # leave and meet the ground moving back
        h = (2 * s**3 - 3 * s**2 + 1) * -half + (s**3 - 2 * s**2 + s) * m + (3 * s**2 - 2 * s**3) * half + (s**3 - s**2) * m
        p.foot(limb, x=x, f=f + h, u=lift * bump(s, 0, peak, 1) ** .8)
        if toe and p.rig.limbs[limb].foot is not None:
            p.rot(p.rig.names[p.rig.limbs[limb].foot], pitch=toe * math.sin(math.pi * s))
        return False, s


# ---------------------------------------------------------------- the character
class Character:
    """tris: budget for everything. voxel: SDF resolution (about 1/100 of the animal). joint / edge: default widths of
    the weight and colour blends. wonk: hand-carved unevenness in metres. shut: eye height left when closed."""

    def __init__(self, name, tris=2600, voxel=0.011, coats=4, joint=0.06, edge=0.018, wonk=0.003, shut=0.12, seed=7):
        self.name, self.tris, self.voxel, self.coats = name, tris, voxel, coats
        self.joint, self.edge, self.wonk, self.shut, self.seed = joint, edge, wonk, shut, seed
        self.names, self.idx, self.parent, self.head, self.tail, self.aligned = [], {}, [], [], [], []
        self.parts, self.crisps, self.limbs, self.clips, self.gaits, self.springs = [], [], {}, {}, {}, []
        self._stance = self._paint = None
        self.stencils = []
        self.built = False
        self.baked = {}

    # -- description
    def bones(self, *table):
        """Rows (name, parent, head, tail). A name ending in L also makes the mirrored R bone."""
        rows = []
        for n, par, h, t in table:
            rows.append((n, par, V(h), V(t)))
            if n.endswith("L"):
                rows.append((_flip(n), _flip(par) if par else par, V(h) * (-1, 1, 1), V(t) * (-1, 1, 1)))
        for n, par, h, t in rows:
            self.idx[n] = len(self.names)
            self.names.append(n)
            self.parent.append(self.idx[par] if par else -1)
            self.head.append(h)
            self.tail.append(t)
            self.aligned.append(float(np.abs(_unit(t - h)).max()) > .9999)

    def soft(self, *parts):
        self.parts += parts

    def crisp(self, *pieces):
        self.crisps += pieces

    def limb(self, name, upper, lower, foot=None, space="root", sole=0.0, bend=(0, 1, 0)):
        """IK chain. Its end is the tail of `lower` (or of `upper` if lower is None). It bends the way the rest pose is
        bent; `bend` only matters for a perfectly straight one. sole = hoof radius: keeps the tilted rim on the ground."""
        self.limbs[name] = Limb(self, name, upper, lower, foot, space, sole, bend)

    def jiggle(self, bone, stiff=160.0, damp=9.0, limit=45.0, amount=1.0):
        """Secondary motion: the bone's tip hangs on a spring. Lower stiff = later and floppier."""
        for b in (bone, _flip(bone)) if bone.endswith("L") else (bone,):
            self.springs.append((self.idx[b], stiff, damp, math.radians(limit), amount))

    def gait(self, name, period, stride, duty):
        """period s, stride = metres a foot travels on the ground, duty = part of the cycle it is on the ground.
        name ("walk"/"run") is the key under which the speed lands in anim.json."""
        g = self.gaits[name] = Gait(period, stride, duty)
        return g

    def stance(self, fn):
        self._stance = fn
        return fn

    def paint(self, fn):
        """fn(v: Skin, coat: int, rgb: N x 3 linear) -> rgb. Runs before the painted shading."""
        self._paint = fn
        return fn

    def stencil(self, name, fn=None):
        """A crisp paint edge. fn(v: Skin) -> signed number per vertex, continuous, positive inside the marking; the mesh
        is cut along its zero line, and in paint() v.inside(name) tells the two sides apart. Use as decorator or call.
        Each metre of edge costs about 40 triangles. Stripes narrower than a triangle (3-5 cm on a goat) slip through the
        mesh: use one stencil per side of the stripe."""
        if fn is None:
            return lambda f: self.stencil(name, f)
        self.stencils.append((name, fn))
        return fn

    def clip(self, name, seconds, loop=False, jiggle=1.0, settle=0.25, still=False, rate=FPS):
        """settle: jiggle fades out over the last seconds of a one-shot, so it lands exactly in the neutral pose.
        still=True: the clip holds its last pose on purpose (no end check, no settle).
        rate: keys per second; 60 keeps fast feet on the ground between frames (Walk, Run)."""
        def deco(fn):
            self.clips[name] = dict(n=math.ceil(seconds * rate - 1e-6), rate=rate, sec=seconds, loop=loop, fn=fn, jiggle=jiggle, settle=0 if still else settle, still=still)
            return fn
        return deco

    # -- geometry
    def _field(self, parts, P, each=False):
        """Distance to the melted body; with each=True also to every part."""
        d = np.full(len(P), 1e3)
        rows = []
        for q in parts:
            e = q.dist(P)
            rows.append(e)
            if q.dig:
                h = np.maximum(q.k - np.abs(d + e), 0) / q.k
                d = np.maximum(d, -e) + h * h * q.k / 4
            else:
                h = np.maximum(q.k - np.abs(d - e), 0) / q.k
                d = np.minimum(d, e) - h * h * q.k / 4
        return (d, np.array(rows)) if each else d

    def _normal(self, parts, P, e=None):
        e = e or self.voxel * .7
        g = np.stack([self._field(parts, P + o) - self._field(parts, P - o) for o in np.eye(3) * e], 1)
        return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)

    def _shell(self, parts, budget):
        vx = self.voxel
        lo = np.min([q.bounds()[0] for q in parts if not q.dig], 0)
        hi = np.max([q.bounds()[1] for q in parts if not q.dig], 0)
        lo, hi = np.floor(lo / vx).astype(int) - 4, np.ceil(hi / vx).astype(int) + 4
        twin = abs(lo[0] + hi[0]) <= 2 and self._symmetric(parts, lo * vx, hi * vx)
        if twin:                                           # symmetric shells are built as one half and mirrored
            hi[0] = max(hi[0], -lo[0]); lo[0] = -hi[0]
        ax = [np.arange(lo[i], hi[i] + 1) * vx for i in range(3)]
        shape = tuple(len(a) for a in ax)
        G = np.stack(np.meshgrid(*ax, indexing="ij"), -1).reshape(-1, 3)
        d = np.concatenate([self._field(parts, c) for c in np.array_split(G, max(1, len(G) // 200000))])
        grid = vdb.FloatGrid(4 * vx)
        grid.copyFromArray(np.clip(d, -4 * vx, 4 * vx).reshape(shape).astype(np.float32))
        pts, quads = grid.convertToQuads(isovalue=0.0)
        pts = (np.asarray(pts, float) + lo) * vx
        P, F = self._decimate(pts, np.asarray(quads), parts, budget, twin)
        seam = np.abs(P[:, 0]) < 1e-6 if twin else np.zeros(len(P), bool)
        P = self._settle(parts, P, 3)                      # put the surviving vertices back on the true surface
        P[seam, 0] = 0
        if twin:
            other = np.where(seam, np.arange(len(P)), np.cumsum(~seam) - 1 + len(P))
            P = np.concatenate((P, P[~seam] * (-1, 1, 1)))
            F = np.concatenate((F, other[F][:, ::-1]))
        tri = P[F]
        ok = np.linalg.norm(np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]), axis=1) > 1e-9
        F = F[ok]
        N = self._normal(parts, P)
        fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
        if float((fn * N[F].sum(1)).sum()) < 0:
            F = F[:, ::-1]
        return P, N, F

    def _symmetric(self, parts, lo, hi):
        P = lo + np.random.default_rng(1).random((800, 3)) * (hi - lo)
        return np.abs(self._field(parts, P) - self._field(parts, P * (-1, 1, 1))).max() < .003

    def _settle(self, parts, P, times=1):
        for _ in range(times):
            P = P - self._normal(parts, P) * np.clip(self._field(parts, P), -self.voxel, self.voxel)[:, None]
        return P

    def _decimate(self, pts, quads, parts, budget, half):
        if half:
            pts, quads, budget = *_halve(pts, quads), budget // 2
        me = bpy.data.meshes.new("tmp")
        me.from_pydata(pts.tolist(), [], [list(map(int, q)) for q in quads])
        ob = bpy.data.objects.new("tmp", me)
        bpy.context.scene.collection.objects.link(ob)
        detail = np.array([q.detail for q in parts])
        if detail.max() != detail.min():
            _, D = self._field(parts, pts, each=True)
            w = np.clip(1 - (D - D.min(0)) / .03, 0, 1) ** 2
            want = (w * detail[:, None]).sum(0) / w.sum(0)
            want = np.round(.9 * (want - want.min()) / max(np.ptp(want), 1e-6), 2)   # weight 1 would lock the vertex
            g = ob.vertex_groups.new(name="keep")
            for val in np.unique(want):
                g.add(np.nonzero(want == val)[0].tolist(), float(val), "REPLACE")
        m = ob.modifiers.new("d", "DECIMATE")
        m.decimate_type = "COLLAPSE"
        m.use_collapse_triangulate = True
        if ob.vertex_groups:
            m.vertex_group, m.invert_vertex_group, m.vertex_group_factor = "keep", True, .02
        lo, hi = 0.0, 1.0
        for _ in range(7):                                 # the ratio is only approximate, so home in on the budget
            m.ratio = (lo + hi) / 2 if _ else min(1.0, budget / sum(len(q) - 2 for q in quads))
            ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get())
            out = ev.to_mesh()
            n = len(out.polygons)
            if n <= budget:
                lo = m.ratio
                P = np.array([v.co[:] for v in out.vertices])
                F = np.array([p.vertices[:] for p in out.polygons])
                if n > budget * .985:
                    ev.to_mesh_clear()
                    break
            else:
                hi = m.ratio
            ev.to_mesh_clear()
        bpy.data.objects.remove(ob)
        bpy.data.meshes.remove(me)
        return P, F

    def _bone_row(self, bone):
        r = np.zeros(len(self.names))
        for b, w in (bone.items() if isinstance(bone, dict) else ((bone, 1.0),)):
            r[self.idx[b]] += w
        return r / r.sum()

    def _cols(self, col):
        col = [col] * self.coats if isinstance(col, str) else list(col)
        return np.array([rgb(c) for c in (col + col[-1:] * self.coats)[:self.coats]])

    def build(self):
        """Mesh everything into plain arrays: P, N, F, J/W (4 joints), C (coats x verts x 3)."""
        if self.built:
            return self
        groups = {}
        for q in self.parts:
            groups.setdefault(q.group, []).append(q)
        crisp = [self._crisp_piece(cr) for cr in self.crisps]
        left = soft = self.tris - sum(len(m["F"]) for m in crisp)
        area = {g: sum(_area(q) * q.detail for q in ps if not q.dig) for g, ps in groups.items()}
        for _ in range(5):                                 # stencil cuts cost triangles: pay for them out of the same budget
            shells = [self._soft_piece(ps, int(soft * area[g] / sum(area.values()))) for g, ps in groups.items()]
            extra = sum(len(m["F"]) for m in shells) - left
            if extra <= 0:
                break
            soft -= extra + 8
        base, F = 0, []
        for m in crisp + shells:
            F.append(m["F"] + base)
            base += len(m["P"])

        def cat(k, axis=0):
            return np.concatenate([m[k] for m in crisp + shells], axis)
        self.P, self.N, self.F, W = cat("P"), cat("N"), np.concatenate(F), cat("W")
        top = np.argsort(-W, 1, kind="stable")[:, :4]
        w = np.take_along_axis(W, top, 1)
        w[w < .02 * w[:, :1]] = 0
        self.J, self.W = top, w / w.sum(1, keepdims=True)
        names = {k for m in shells for k in m["near"]}
        near = {k: np.concatenate([m["near"].get(k, np.full(len(m["P"]), np.inf)) for m in crisp + shells]) for k in names}
        inside = {k: np.concatenate([m["inside"][k] for m in crisp + shells]) for k, _ in self.stencils}
        v = Skin(self.P * (1, -1, 1), self.N * (1, -1, 1), cat("tags"), near, inside, cat("other"))
        self._shade(cat("C", 1), v, cat("raw"))
        self.built = True
        return self

    def _crisp_piece(self, cr):
        P, N, F = _split_normals(cr)
        n = len(P)
        v = Skin(P * (1, -1, 1), N * (1, -1, 1), np.full(n, cr.tag, object), {}, {}, np.full(n, np.inf))
        return dict(P=P, N=N, F=F, W=np.tile(self._bone_row(cr.bone), (n, 1)), C=np.repeat(self._cols(cr.col)[:, None], n, 1),
                    tags=np.full(n, cr.tag, object), raw=np.full(n, cr.raw), near={}, other=v.other, inside={k: fn(v) > 0 for k, fn in self.stencils})

    def _skin(self, parts, P, N):
        _, D = self._field(parts, P, each=True)
        add = np.array([not q.dig for q in parts])
        best = np.where(add[:, None], D, 1e3).argmin(0)
        tags = np.array([q.tag for q in parts], object)[best]
        near = {t: np.min([d for d, q in zip(D, parts) if q.tag == t], 0) for t in {q.tag for q in parts} if t}
        rest = {q.group for q in self.parts} - {parts[0].group}
        other = np.min([self._field([q for q in self.parts if q.group == g], P) for g in rest], 0) if rest else np.full(len(P), np.inf)
        return Skin(P * (1, -1, 1), N * (1, -1, 1), tags, near, {}, other), D, add

    def _soft_piece(self, ps, budget):
        P, N, F = self._shell(ps, budget)
        sides = np.zeros((len(F), len(self.stencils)), bool)
        for k, (_, fn) in enumerate(self.stencils):
            g = np.asarray(fn(self._skin(ps, P, N)[0]), float)
            if (g > 0).any() and (g <= 0).any():
                P, F, side, src = _cut(P, F, g)
                sides = sides[src]
                sides[:, k] = side
                P = self._settle(ps, P)
                N = self._normal(ps, P)
            else:
                sides[:, k] = (g > 0).all()
        # one copy of a vertex per side it is seen from
        key = np.c_[F.ravel(), np.repeat(sides, 3, 0)]
        uniq, inv = np.unique(key, axis=0, return_inverse=True)
        F, P, N, inside = inv.reshape(-1, 3), P[uniq[:, 0]], N[uniq[:, 0]], uniq[:, 1:].astype(bool)
        v, D, add = self._skin(ps, P, N)
        low = D[add].min(0)
        rel = D - low
        jt = np.array([q.joint or self.joint for q in ps])[:, None]
        wb = np.where(add[:, None], np.clip(1 - rel / jt, 0, 1) ** 2, 0)
        ed = np.array([q.edge or self.edge for q in ps])[:, None]
        rel = np.where(add[:, None], rel + np.abs(low), np.abs(D) + .004)   # carved surfaces take the carver's paint
        wc = np.clip(1 - (rel - rel.min(0)) / ed, 0, 1) ** 2
        wc /= wc.sum(0)
        if self.wonk:
            P = P + N * ((_noise(P / (self.voxel * 11) + 11.5, self.seed) - .5) * 2 * self.wonk)[:, None]
        return dict(P=P, N=N, F=F, W=wb.T @ np.stack([self._bone_row(q.bone) for q in ps]),
                    C=np.einsum("pv,pcx->cvx", wc, np.stack([self._cols(q.col) for q in ps])), tags=v._tags, raw=np.zeros(len(P), bool),
                    near=v._dists, other=v.other, inside={k: inside[:, i] for i, (k, _) in enumerate(self.stencils)})

    def _shade(self, C, v, raw):
        """Painted-in light: occlusion from the SDF, warm tops, cool dark undersides, dusty feet, brush noise."""
        occ = np.ones(len(self.P))
        for h in (.03, .07, .13):
            q = self.P + self.N * h
            d = np.min([self._field([p for p in self.parts if p.group == g], q) for g in {p.group for p in self.parts}], 0)
            occ -= (1 - np.clip(d / h, 0, 1)) * .17
        up = v.nrm[:, 2] * .5 + .5
        size = float(np.ptp(self.P, 0).max())
        tone = .70 + .36 * up ** .8
        tint = np.stack((1 + .03 * (up - .5), np.ones(len(up)), 1 - .07 * (up - .5)), 1)
        blotch = 1 + .16 * (v.noise(size * .13, self.seed) - .5)
        brush = 1 + .15 * (v.noise(size * .035, self.seed + 3, (1, 3.5, 1)) - .5)
        k = (tone * occ * blotch * brush)[:, None] * tint
        self.C = np.empty_like(C)
        for c in range(self.coats):
            col = self._paint(v, c, C[c].copy()) if self._paint else C[c]
            self.C[c] = np.clip(np.where(raw[:, None], col, col * k), 0, 1)

    # -- animation
    def bake(self, name):
        """All frames of a clip as deform matrices, frames x bones x 4 x 4."""
        if name in self.baked:
            return self.baked[name]
        self.build()
        c = self.clips[name]
        poses = []
        for i in range(c["n"] + 1):
            p = Pose(self)
            if self._stance:
                self._stance(p)
            c["fn"](min(i / c["rate"], c["sec"]), p)
            poses.append(p)
        D = np.stack([p.solve() for p in poses])
        if c["jiggle"]:
            self._swing(D, c)
        for i, p in enumerate(poses):
            if p.on_ground is not None:
                D[i, :, 2, 3] += p.on_ground - self.posed(D[i])[:, 2].min()
        self.baked[name] = D
        return D

    def times(self, name):
        """Key times in seconds, the last one exactly at the end even for an odd length like 0.65."""
        c = self.clips[name]
        return np.minimum(np.arange(c["n"] + 1) / c["rate"], c["sec"])

    def _swing(self, D, c):
        n, sub = c["n"], 6
        dt = 1 / c["rate"] / sub
        for b, stiff, damp, limit, amount in self.springs:
            piv = (D[:, b] @ np.append(self.head[b], 1))[:, :3]
            tgt = (D[:, b] @ np.append(self.tail[b], 1))[:, :3]
            L = float(np.linalg.norm(self.tail[b] - self.head[b]))
            x, vel, out = tgt[0].copy(), np.zeros(3), [np.eye(3)] * (n + 1)
            for rep in range(4 if c["loop"] else 1):
                for i in range(n):
                    for s in range(1, sub + 1):
                        k = s / sub
                        P, T = mix(piv[i], piv[i + 1], k), mix(tgt[i], tgt[i + 1], k)
                        vel += ((T - x) * stiff - vel * damp) * dt
                        new = P + _unit(x + vel * dt - P) * L
                        vel = (new - x) / dt
                        x = new
                    a, b_ = _unit(tgt[i + 1] - piv[i + 1]), _unit(x - piv[i + 1])
                    ang = math.acos(clamp(float(a @ b_), -1, 1))
                    k = min(1, limit / max(ang, 1e-6)) * amount * c["jiggle"]
                    if c["settle"] and not c["loop"]:
                        k *= 1 - ease(i + 1, n - c["settle"] * c["rate"], n)
                    out[i + 1] = _between(a, a + (b_ - a) * k) if ang > 1e-5 else np.eye(3)
                if c["loop"]:
                    out[0] = out[n]
            kids = [j for j in range(len(self.names)) if self._under(j, b)]
            for i in range(n + 1):
                Q = _mat(out[i], piv[i] - out[i] @ piv[i])
                for j in kids:
                    D[i, j] = Q @ D[i, j]

    def _under(self, j, b):
        while j >= 0:
            if j == b:
                return True
            j = self.parent[j]
        return False

    def posed(self, D, normals=False):
        """Skin the mesh on the CPU with one frame of deform matrices."""
        M = (D[self.J] * self.W[..., None, None]).sum(1)
        p = np.einsum("nij,nj->ni", M[:, :3, :3], self.P) + M[:, :3, 3]
        if not normals:
            return p
        n = np.einsum("nij,nj->ni", M[:, :3, :3], self.N)
        return p, n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)

    def locals(self, name):
        """Per frame and bone: rotation matrix, offset from rest, scale - relative to the parent, in Blender axes."""
        D = self.bake(name)
        F, B = D.shape[:2]
        R, T, S = np.empty((F, B, 3, 3)), np.empty((F, B, 3)), np.empty((F, B, 3))
        for b in range(B):
            L = np.linalg.inv(D[:, self.parent[b]]) @ D[:, b] if self.parent[b] >= 0 else D[:, b]
            A = L[:, :3, :3]
            S[:, b] = np.linalg.norm(A, axis=1)
            R[:, b] = A / S[:, b][:, None]
            T[:, b] = A @ self.head[b] + L[:, :3, 3] - self.head[b]
        return R, T, S

    # -- reports
    def check(self):
        """Print the facts: triangles, lowest vertex, loop seams, start/end pose, planted-foot speed."""
        self.build()
        print(f"[{self.name}] {len(self.F)} tris, {len(self.P)} verts, {len(self.names)} bones, {self.coats} coats; "
              f"x {np.ptp(self.P[:, 0]):.3f}  f {-self.P[:, 1].max():.3f}..{-self.P[:, 1].min():.3f}  u {self.P[:, 2].min():.3f}..{self.P[:, 2].max():.3f}")
        p = Pose(self)
        if self._stance:
            self._stance(p)
        home = self.posed(p.solve())
        for name, c in self.clips.items():
            D = self.bake(name)
            X = np.stack([self.posed(d) for d in D])
            low, seam = X[:, :, 2].min(1), np.abs(X[0] - X[-1]).max()
            jump = np.linalg.norm(np.diff(X, axis=0), axis=2).max()
            line = f"  {name:8} {c['sec']:.3f}s  lowest {low.min() * 1000:+6.1f}..{low.max() * 1000:+6.1f} mm  fastest vertex {jump * c['rate']:5.1f} m/s"
            if c["loop"]:
                line += f"  seam {seam * 1000:.2f} mm"
            else:
                line += f"  start-neutral {np.abs(X[0] - home).max() * 1000:.1f} mm"
                if not c["still"]:
                    line += f", end-neutral {np.abs(X[-1] - home).max() * 1000:.1f} mm"
            print(line)
        for key, g in self.gaits.items():
            name = key.capitalize()
            if name not in self.clips:
                continue
            D = self.bake(name)
            worst, n = 0.0, 0
            for l in self.limbs.values():
                last = l.lower if l.lower is not None else l.upper
                e = np.stack([(d[last] @ np.append(l.E, 1))[:3] for d in D])
                S = np.stack([(d[l.foot if l.foot is not None else last] @ np.c_[l.sole, np.ones(len(l.sole))].T)[2].min() if l.sole is not None else d_e[2] - l.E[2]
                              for d, d_e in zip(D, e)])
                on = S < .002
                v = np.diff(e[:, 1]) * self.clips[name]["rate"]
                both = on[1:] & on[:-1]
                n += int(both.sum())
                if both.any():
                    worst = max(worst, float(np.abs(v[both] - g.speed).max()))
            print(f"  gait {key}: {g.speed:.3f} m/s, period {g.period:.3f} s, {n} planted frame steps, worst deviation {worst:.3f} m/s")

    # -- output
    def blend_objects(self, actions=True):
        """Editable armature + mesh + actions in the open scene."""
        self.build()
        arm = bpy.data.armatures.new(self.name + "_rig")
        rig = bpy.data.objects.new(self.name + "_rig", arm)
        bpy.context.scene.collection.objects.link(rig)
        bpy.context.view_layer.objects.active = rig
        bpy.ops.object.mode_set(mode="EDIT")
        for i, n in enumerate(self.names):
            b = arm.edit_bones.new(n)
            b.head, b.tail, b.roll = self.head[i], self.tail[i], 0
            if self.parent[i] >= 0:
                b.parent = arm.edit_bones[self.names[self.parent[i]]]
        bpy.ops.object.mode_set(mode="OBJECT")
        ob = self.mesh_object(self.name, self.P, self.N)
        for i, n in enumerate(self.names):
            g = ob.vertex_groups.new(name=n)
            for s in range(4):
                for vi in np.nonzero((self.J[:, s] == i) & (self.W[:, s] > 0))[0]:
                    g.add([int(vi)], float(self.W[vi, s]), "REPLACE")
        ob.parent = rig
        ob.modifiers.new("rig", "ARMATURE").object = rig
        for pb in rig.pose.bones:
            pb.rotation_mode = "QUATERNION"
        if actions:
            for name in self.clips:
                self._action(rig, name)
            rig.animation_data.action = bpy.data.actions["Idle" if "Idle" in self.clips else next(iter(self.clips))]
        return rig, ob

    def _action(self, rig, name):
        R, T, S = self.locals(name)
        act = bpy.data.actions.new(name)
        act.use_fake_user = True
        rig.animation_data_create().action = act
        n = len(R)
        fr = self.times(name) * FPS
        for b, bn in enumerate(self.names):
            B = np.array(rig.data.bones[bn].matrix_local.to_3x3())
            quat = _quats(B.T @ R[:, b] @ B)
            loc = T[:, b] @ B
            scl = np.abs(S[:, b] @ np.abs(B)) if self.aligned[b] else S[:, b]
            for path, vals, rest in (("rotation_quaternion", quat, (1, 0, 0, 0)), ("location", loc, (0, 0, 0)), ("scale", scl, (1, 1, 1))):
                if np.abs(vals - rest).max() < 1e-5:
                    continue
                for a in range(vals.shape[1]):
                    fc = act.fcurve_ensure_for_datablock(rig, f'pose.bones["{bn}"].{path}', index=a, group_name=bn)
                    fc.keyframe_points.add(n)
                    fc.keyframe_points.foreach_set("co", np.stack((fr, vals[:, a]), 1).ravel())
                    fc.keyframe_points.foreach_set("interpolation", [1] * n)
                    fc.update()

    def mesh_object(self, name, P, N, coat=None, mat=None, keep=None):
        me = bpy.data.meshes.new(name)
        F = self.F if keep is None else self.F[keep]
        me.from_pydata(P.tolist(), [], F.tolist())
        me.polygons.foreach_set("use_smooth", [True] * len(F))
        for c in range(self.coats) if coat is None else (coat,):
            at = me.color_attributes.new(f"COLOR_{c}" if coat is None else "COLOR_0", "FLOAT_COLOR", "POINT")
            at.data.foreach_set("color", np.c_[self.C[c], np.ones(len(P))].astype(np.float32).ravel())
        me.normals_split_custom_set_from_vertices(N.tolist())
        me.materials.append(mat or _material())
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        return ob

    def save_blend(self, path):
        _clear()
        self.blend_objects()
        _stage(bpy.context.scene, (-.9, -1, .45), 2.2)
        bpy.context.scene.frame_end = self.clips["Idle"]["n"] if "Idle" in self.clips else 60
        bpy.context.preferences.filepaths.save_version = 0
        bpy.ops.wm.save_as_mainfile(filepath=path, compress=True)

    def save_glb(self, path):
        self.build()
        g = _Glb()
        prim = dict(
            attributes=dict(
                POSITION=g.add(_yup(self.P).astype("<f4"), "VEC3", 34962, bounds=True),
                NORMAL=g.add(_yup(self.N).astype("<f4"), "VEC3", 34962),
                JOINTS_0=g.add(np.where(self.W > 0, self.J, 0).astype("u1"), "VEC4", 34962),
                WEIGHTS_0=g.add(_bytes_sum(self.W), "VEC4", 34962, normalized=True),
                **{f"COLOR_{c}": g.add(self.C[c].astype("<f4"), "VEC3", 34962) for c in range(self.coats)}),
            indices=g.add(self.F.astype("<u2").ravel(), "SCALAR", 34963), material=0)
        H = _yup(np.array(self.head))
        ibm = np.tile(np.eye(4), (len(H), 1, 1))
        ibm[:, :3, 3] = -H
        first = 2
        nodes = [dict(name=self.name, children=[1] + [first + i for i, p in enumerate(self.parent) if p < 0]),
                 dict(name=self.name + "_mesh", mesh=0, skin=0)]
        for i, n in enumerate(self.names):
            node = dict(name=n)
            off = H[i] - (H[self.parent[i]] if self.parent[i] >= 0 else 0)
            if np.abs(off).max() > 1e-9:
                node["translation"] = [round(float(x), 6) for x in off]
            kids = [first + j for j, p in enumerate(self.parent) if p == i]
            if kids:
                node["children"] = kids
            nodes.append(node)
        anims = []
        for name, c in self.clips.items():
            R, T, S = self.locals(name)
            M = np.array([[1.0, 0, 0], [0, 0, 1], [0, -1, 0]])
            times = self.times(name)
            ch, sm = [], []
            for b in range(len(self.names)):
                q = _quats(M @ R[:, b] @ M.T)[:, (1, 2, 3, 0)]
                base = np.array(nodes[first + b].get("translation", (0, 0, 0)), float)
                for key, vals, rest, tol in (("rotation", q, np.array((0, 0, 0, 1.0)), 2e-4), ("translation", _yup(T[:, b]) + base, base, 1.5e-4),
                                             ("scale", S[:, b][:, (0, 2, 1)], np.ones(3), 1e-3)):
                    if np.abs(vals - rest).max() < tol:
                        continue
                    k = _thin(vals, tol)
                    vals = vals[k]
                    if key == "rotation":
                        vals = np.round(vals / np.linalg.norm(vals, axis=1, keepdims=True) * 32767).astype("<i2")
                    sm.append(dict(input=g.add(times[k].astype("<f4"), "SCALAR", None, bounds=True),
                                   output=g.add(vals if key == "rotation" else vals.astype("<f4"), "VEC4" if key == "rotation" else "VEC3", None, normalized=key == "rotation")))
                    ch.append(dict(sampler=len(sm) - 1, target=dict(node=first + b, path=key)))
            # A key at the very end keeps the clip length exact even if every track was thinned or constant.
            if not ch or max(g.acc[s["input"]]["max"][0] for s in sm) < times[-1] - 1e-4:
                sm.append(dict(input=g.add(times[[0, -1]].astype("<f4"), "SCALAR", None, bounds=True), output=g.add(np.zeros((2, 3), "<f4"), "VEC3", None)))
                ch.append(dict(sampler=len(sm) - 1, target=dict(node=first, path="translation")))
            anims.append(dict(name=name, channels=ch, samplers=sm))
        doc = dict(
            asset=dict(version="2.0", generator="lo-duoi blender/lib.py"), scene=0, scenes=[dict(nodes=[0])], nodes=nodes,
            meshes=[dict(name=self.name, primitives=[prim])],
            materials=[dict(name="paint", pbrMetallicRoughness=dict(baseColorFactor=[1, 1, 1, 1], metallicFactor=0, roughnessFactor=.9))],
            skins=[dict(inverseBindMatrices=g.add(ibm.transpose(0, 2, 1).reshape(-1, 16).astype("<f4"), "MAT4", None),
                        joints=[first + i for i in range(len(H))], skeleton=first)],
            animations=anims)
        g.write(path, doc)
        print(f"[{self.name}] wrote {path}: {os.path.getsize(path)} bytes, {len(anims)} clips")

    def save_speeds(self):
        path, lock = os.path.join(MODELS, "anim.json"), os.path.join(MODELS, "anim.lock")
        # Several animals may be built at the same time: one writer at a time.
        for _ in range(200):
            try:
                os.close(os.open(lock, os.O_CREAT | os.O_EXCL))
                break
            except FileExistsError:
                time.sleep(.05)
        try:
            data = {}
            if os.path.exists(path):
                with open(path, encoding="utf8") as f:
                    data = json.load(f)
            data[self.name] = {k: round(g.speed, 4) for k, g in self.gaits.items()}
            with open(path, "w", encoding="utf8", newline="\n") as f:
                json.dump(dict(sorted(data.items())), f, indent=2)
                f.write("\n")
        finally:
            if os.path.exists(lock):
                os.remove(lock)

    # -- pictures
    def look(self, path, clip="Idle", t=0.0, views=("three", "side", "front", "back"), coats=None, px=420, silhouette=False, pad=1.12, focus=None):
        """Beauty grid: one row per coat, one column per view. focus = (bone or (x, f, u), metres) zooms in: ("head", .5)."""
        D = self.bake(clip)[round(t * self.clips[clip]["rate"])] if clip in self.clips else self._rest()
        cells = [(r, k, D, co, v, f"{self.name} {clip} {t:g}s" if not r and not k else "")
                 for r, co in enumerate(range(self.coats) if coats is None else coats) for k, v in enumerate(views)]
        self._grid(path, cells, px, silhouette, pad, focus)

    def sheet(self, path, clips=None, cols=10, views=("side", "front", "three"), px=210, coat=0, pad=1.5, focus=None, span=None):
        """Contact sheet: every clip, `cols` evenly spaced frames, one row per view. focus as in look(), span = (from s, to s)."""
        cells, r = [], 0
        for name in clips or self.clips:
            D, times = self.bake(name), self.times(name)
            a, n = (round(x * self.clips[name]["rate"]) for x in span) if span else (0, len(D) - 1)
            for v in views:
                for k in range(cols):
                    i = min(a + round(k * (n - a) / (cols - (0 if self.clips[name]["loop"] and not span else 1))), len(D) - 1)
                    cells.append((r, k, D[i], coat, v, (f"{name} {v}  " if k == 0 else "") + f"{times[i]:.2f}"))
                r += 1
        self._grid(path, cells, px, False, pad, focus)

    def _rest(self):
        p = Pose(self)
        if self._stance:
            self._stance(p)
        return p.solve()

    def _grid(self, path, cells, px, silhouette, pad, focus=None):
        """Everything is posed on the CPU, turned towards one fixed camera and rendered in a single shot."""
        self.build()
        size = focus[1] if focus else float(np.ptp(self.P, 0).max()) * pad
        frame = size / 2 * .99
        track = self.idx[focus[0]] if focus and isinstance(focus[0], str) else None
        centre = V(focus[0]) if focus and track is None else np.array((0, 0, size * .40))
        rows, cols = max(c[0] for c in cells) + 1, max(c[1] for c in cells) + 1
        _clear()
        sc = bpy.context.scene
        cam = _stage(sc, (0, -1, 0), size * max(rows, cols))
        mat = _material(flat="ink" if silhouette else None)
        ink, ground = _material(flat="ink"), None if silhouette or focus else _material(flat="grass_light", lit=True)
        a = np.linspace(0, 2 * math.pi, 33)[:-1]
        disc = np.stack((np.cos(a) * size * .46, np.sin(a) * size * .46, a * 0 - .002), 1)
        for r, k, D, coat, view, label in cells:
            d = _unit(V(VIEWS[view] if isinstance(view, str) else view))
            x = _unit(np.cross((0, 0, 1.0), d))
            R = np.stack((x, -d, np.cross(d, x)))          # world -> the fixed camera's axes
            at = np.array(((k - (cols - 1) / 2) * size, 0, ((rows - 1) / 2 - r) * size))
            P, N = self.posed(D, normals=True)
            if track is not None:
                centre = (D[track] @ np.append((self.head[track] + self.tail[track]) / 2, 1))[:3]
            Q = (P - centre) @ R.T
            keep = (np.abs(Q[self.F][:, :, (0, 2)]) < frame).all((1, 2)) if focus else None
            self.mesh_object("c", Q + at, N @ R.T, coat, mat, keep)
            if ground:
                g = bpy.data.meshes.new("g")
                g.from_pydata(((disc - centre) @ R.T + at).tolist(), [], [list(range(32))])
                g.materials.append(ground)
                sc.collection.objects.link(bpy.data.objects.new("g", g))
            if label:
                tx = bpy.data.curves.new("t", "FONT")
                tx.body, tx.size = label, size * .07
                tx.materials.append(ink)
                to = bpy.data.objects.new("t", tx)
                to.matrix_world = Matrix.Translation(at + (-size * .48, -size * 1.5, size * .41)) @ Matrix.Rotation(math.pi / 2, 4, "X")
                sc.collection.objects.link(to)
        sc.render.resolution_x, sc.render.resolution_y = cols * px, rows * px
        cam.data.ortho_scale = size * max(rows, cols)
        sc.render.filepath = os.path.abspath(path)
        os.makedirs(os.path.dirname(sc.render.filepath), exist_ok=True)
        bpy.ops.render.render(write_still=True)
        print(f"[{self.name}] picture {path} ({cols * px}x{rows * px})")


# ---------------------------------------------------------------- helpers for output
# Camera directions in (x, f, u).
VIEWS = {"side": (-1, 0, .12), "front": (0, 1, .1), "three": (-.75, 1, .42), "back": (.6, -1, .5), "left": (1, 0, .12), "top": (-.001, .3, 1)}


def _area(q):
    g = q.geo
    if q.kind == "ball":
        a, b, c = g["r"]
        return 4 * math.pi * (((a * b) ** 1.6 + (a * c) ** 1.6 + (b * c) ** 1.6) / 3) ** (1 / 1.6)
    return math.pi * (g["ra"] + g["rb"]) * (float(np.linalg.norm(g["b"] - g["a"])) + g["ra"] + g["rb"])


def _split_normals(cr):
    """Smooth normals inside creases of cr.sharp degrees, hard edges beyond; returns split vertices and triangles."""
    v, fn = cr.v, []
    for f in cr.faces:
        n = sum(np.cross(v[f[i]] - v[f[0]], v[f[i + 1]] - v[f[0]]) for i in range(1, len(f) - 1))
        fn.append(n)
    at = {}
    for i, f in enumerate(cr.faces):
        for a in f:
            at.setdefault(a, []).append(i)
    cos = math.cos(math.radians(cr.sharp))
    P, N, T, seen = [], [], [], {}
    for i, f in enumerate(cr.faces):
        ids = []
        for a in f:
            n = _unit(sum(fn[j] for j in at[a] if float(_unit(fn[j]) @ _unit(fn[i])) >= cos))
            key = (a, *np.round(n, 3))
            if key not in seen:
                seen[key] = len(P)
                P.append(v[a]); N.append(n)
            ids.append(seen[key])
        T += [(ids[0], ids[j], ids[j + 1]) for j in range(1, len(ids) - 1)]
    return np.array(P), np.array(N), np.array(T)


def _halve(pts, faces):
    """Cut at x = 0 and keep the left half; vertices on the cut lie exactly on the plane."""
    bm = bmesh.new()
    vs = [bm.verts.new(p) for p in pts.tolist()]
    for f in faces.tolist():
        bm.faces.new([vs[i] for i in f])
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-4, plane_co=(0, 0, 0), plane_no=(-1, 0, 0), use_snap_center=True, clear_outer=True)
    bm.verts.index_update()
    P = np.array([v.co[:] for v in bm.verts])
    F = [[v.index for v in f.verts] for f in bm.faces]
    bm.free()
    P[np.abs(P[:, 0]) < 1e-4, 0] = 0
    return P, F


def _cut(P, F, g):
    """Cut triangles along g = 0. Returns points, triangles, side of each triangle, and which old triangle it came from."""
    P, g, before = P.copy(), g.copy(), g
    E = np.unique(np.sort(np.concatenate((F[:, :2], F[:, 1:], F[:, ::2])), 1), axis=0)
    E = E[(g[E[:, 0]] > 0) != (g[E[:, 1]] > 0)]
    t = g[E[:, 0]] / (g[E[:, 0]] - g[E[:, 1]])
    best = {}
    for (a, b), k in zip(E.tolist(), t):                   # nearly there already: slide the vertex onto the line
        for v, w, q in ((a, b, k), (b, a, 1 - k)):
            if q < .3 and q < best.get(v, (1,))[0]:
                best[v] = (q, w)
    spots = {v: P[v] + (P[w] - P[v]) * q for v, (q, w) in best.items()}
    for v, q in spots.items():
        P[v], g[v] = q, 0.0
    new, pts = {}, P.tolist()

    def on(a, b):
        key = (min(a, b), max(a, b))
        if key not in new:
            new[key] = len(pts)
            pts.append((P[a] + (P[b] - P[a]) * g[a] / (g[a] - g[b])).tolist())
        return new[key]
    tris, side, src = [], [], []
    for i, f in enumerate(F.tolist()):
        up = [v for v in f if g[v] > 0]
        down = [v for v in f if g[v] < 0]
        if not up or not down:
            out = [(f, bool(up) or (not down and before[f].mean() > 0))]
        else:
            lone = up[0] if len(up) == 1 else down[0]
            k = f.index(lone)
            a, b, c = f[k], f[(k + 1) % 3], f[(k + 2) % 3]
            s = g[a] > 0
            if g[b] == 0:
                m = on(a, c)
                out = [((a, b, m), s), ((m, b, c), not s)]
            elif g[c] == 0:
                m = on(a, b)
                out = [((a, m, c), s), ((m, b, c), not s)]
            else:
                m, n = on(a, b), on(a, c)
                out = [((a, m, n), s), ((m, b, c), not s), ((m, c, n), not s)]
        for q, s in out:
            tris.append(q); side.append(s); src.append(i)
    return np.array(pts), np.array(tris), np.array(side), np.array(src)


def _yup(p):
    """Blender -> glTF axes."""
    return np.stack((p[..., 0], p[..., 2], -p[..., 1]), -1)


def _quats(R):
    """Rotation matrices -> continuous (w, x, y, z)."""
    q = np.array([Matrix(m).to_quaternion()[:] for m in R])
    for i in range(1, len(q)):
        if float(q[i] @ q[i - 1]) < 0:
            q[i] = -q[i]
    return q


def _thin(v, tol):
    """Indices of the keys that matter: everything between them is a straight line within tol."""
    n, keep, i = len(v), [0], 0
    while i < n - 1:
        j = i + 1
        while j + 1 < n:
            k = np.linspace(0, 1, j + 2 - i)[1:-1, None]
            if np.abs(v[i + 1:j + 1] - (v[i] + (v[j + 1] - v[i]) * k)).max() > tol:
                break
            j += 1
        keep.append(j)
        i = j
    return np.array(keep)


def _bytes_sum(w):
    """Weights as bytes that add up to exactly 255."""
    b = np.floor(w * 255 + .5).astype(int)
    b[:, 0] += 255 - b.sum(1)
    return b.astype("u1")


class _Glb:
    def __init__(self):
        self.buf, self.views, self.acc = bytearray(), [], []

    def add(self, a, kind, target, normalized=False, bounds=False):
        code = {"f4": 5126, "u1": 5121, "u2": 5123, "i2": 5122}[a.dtype.str[1:]]
        while len(self.buf) % 4:
            self.buf.append(0)
        view = dict(buffer=0, byteOffset=len(self.buf), byteLength=a.nbytes)
        if target:
            view["target"] = target
        self.buf += a.tobytes()
        self.views.append(view)
        acc = dict(bufferView=len(self.views) - 1, componentType=code, count=len(a), type=kind)
        if normalized:
            acc["normalized"] = True
        if bounds:
            b = a.reshape(len(a), -1)
            acc["min"], acc["max"] = [float(x) for x in b.min(0)], [float(x) for x in b.max(0)]
        self.acc.append(acc)
        return len(self.acc) - 1

    def write(self, path, doc):
        while len(self.buf) % 4:
            self.buf.append(0)
        doc.update(accessors=self.acc, bufferViews=self.views, buffers=[dict(byteLength=len(self.buf))])
        js = json.dumps(doc, separators=(",", ":")).encode()
        js += b" " * (-len(js) % 4)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "wb") as f:
            f.write(struct.pack("<4sII", b"glTF", 2, 28 + len(js) + len(self.buf)))
            f.write(struct.pack("<I4s", len(js), b"JSON") + js)
            f.write(struct.pack("<I4s", len(self.buf), b"BIN\0") + bytes(self.buf))


def _clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = FPS


def _material(flat=None, lit=False):
    """Vertex-colour paint, or a flat colour for silhouettes, text and ground."""
    m = bpy.data.materials.new("paint" if not flat else flat)
    if not m.node_tree:
        m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    if flat and not lit:
        s = nt.nodes.new("ShaderNodeEmission")
        s.inputs[0].default_value = (*rgb(flat), 1)
    else:
        s = nt.nodes.new("ShaderNodeBsdfPrincipled")
        s.inputs["Roughness"].default_value = .9
        s.inputs["Specular IOR Level"].default_value = .2
        if flat:
            s.inputs["Base Color"].default_value = (*rgb(flat), 1)
        else:
            a = nt.nodes.new("ShaderNodeVertexColor")
            a.layer_name = "COLOR_0"
            nt.links.new(a.outputs["Color"], s.inputs["Base Color"])
    nt.links.new(s.outputs[0], out.inputs[0])
    return m


def _stage(sc, direction, size):
    """Honey sun, pale sky, orthographic camera looking along -direction."""
    w = bpy.data.worlds.new("sky")
    sc.world = w
    if not w.node_tree:
        w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs[0].default_value = (.78, .82, .88, 1)
    bg.inputs[1].default_value = .75
    d = _unit(np.asarray(direction, float))
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = size
    cam.data.clip_end = 200
    z = Matrix.Identity(3)
    r = _unit(np.cross((0, 0, 1.0), d))
    z.col[0], z.col[1], z.col[2] = r, np.cross(d, r), d
    cam.matrix_world = Matrix.Translation(d * 40) @ z.to_4x4()
    sc.collection.objects.link(cam)
    sc.camera = cam
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    sun.data.energy, sun.data.color, sun.data.angle = 2.7, (1, .9, .72), .05
    sc.render.engine = "BLENDER_EEVEE"
    sc.eevee.taa_render_samples = 16
    sc.view_settings.view_transform = "Standard"
    sc.render.image_settings.file_format = "PNG"
    s = _unit(d * .7 + r * -.75 + np.array((0, 0, .95)))
    sun.matrix_world = Matrix(_between(np.array((0, 0, 1.0)), s)).to_4x4()
    sc.collection.objects.link(sun)
    return cam


def main(c):
    """Command line of every character script, after the `--`:
    build                       write public/models/<name>.glb, blender/<name>.blend and the anim.json entry
    look out.png                beauty grid: all coats x 3/4, side, front, back
    sheet outdir [A,B] [cols]   contact sheet per clip (side, front, 3/4)
    check                       numbers only"""
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else ["build"]
    cmd, rest = (args[0] if args else "build"), args[1:]
    _clear()
    if cmd == "build":
        c.check()
        c.save_glb(os.path.join(MODELS, c.name + ".glb"))
        if c.gaits:
            c.save_speeds()
        c.save_blend(os.path.join(HERE, c.name + ".blend"))
    elif cmd == "look":
        c.look(rest[0])
        c.look(os.path.splitext(rest[0])[0] + "_silhouette.png", views=["side", "three", "front"], coats=[0], px=300, silhouette=True)
    elif cmd == "sheet":
        for n in rest[1].split(",") if len(rest) > 1 else c.clips:
            c.sheet(os.path.join(rest[0], f"{c.name}_{n}.png"), [n], cols=int(rest[2]) if len(rest) > 2 else 10)
    elif cmd == "check":
        c.check()
    else:
        raise SystemExit(main.__doc__)
