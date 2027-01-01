"""The farmer. Stout, tired, and sure that one of them is lying. See lib.py for how this file works.
blender -b --factory-startup --python blender/farmer.py -- build | look out.png | sheet outdir [Clip,Clip] | check | face out.png

What a two-legged character with hands needs on top of lib.py lives in the first half: arms that hold on to any bone
(Hold), cloth strips that follow the body under them (ribbon), and a heel-to-toe step (stride)."""
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib  # noqa: E402
from mathutils import Quaternion  # noqa: E402
from lib import *  # noqa: E402,F403
from lib import V, Crisp, Limb, _EASE, _inv, _loft, _mat, _outward, _rot, _unit  # noqa: E402


# ---------------------------------------------------------------- arms that hold things
class Hold:
    """Where a hand is: palm centre, finger direction and palm direction, written down in the REST pose of `bone` and
    carried along by it. pole = where the elbow points, curl = degrees the fingers close."""

    def __init__(self, bone, at, fingers, palm, pole=(.6, -.6, -.5), curl=20.0):
        self.bone, self.at, self.fingers, self.palm, self.pole, self.curl = bone, V(at), V(fingers), V(palm), V(pole), curl

    def _copy(self, **kw):
        h = Hold.__new__(Hold)
        h.__dict__ = {**self.__dict__, **kw}
        return h

    def off(self, x=0.0, f=0.0, u=0.0):
        return self._copy(at=self.at + V((x, f, u)))

    def turn(self, pitch=0.0, yaw=0.0, roll=0.0):
        R = _rot(pitch, yaw, roll)
        return self._copy(fingers=R @ self.fingers, palm=R @ self.palm)

    def other(self):
        """The same thing with the other hand."""
        m = np.array((-1, 1, 1))
        return self._copy(bone=lib._flip(self.bone), at=self.at * m, fingers=self.fingers * m, palm=self.palm * m, pole=self.pole * m)


def _basis(fingers, palm):
    a = _unit(fingers)
    b = _unit(palm - a * float(palm @ a))
    return np.stack((a, b, np.cross(a, b)), 1)


def _blend_rot(rs, ws):
    """Weighted mean of rotations, good enough for hands that never turn more than half a circle."""
    if len(rs) == 1:
        return np.array(rs[0])
    q = np.array([lib.Matrix(r).to_quaternion()[:] for r in rs])
    q *= np.where(q @ q[0] < 0, -1, 1)[:, None]
    q = (q * np.array(ws)[:, None]).sum(0)
    return np.array(Quaternion(q / np.linalg.norm(q)).to_matrix())


def _angles(R):
    """(pitch, yaw, roll) degrees that lib._rot turns back into R."""
    a = math.asin(clamp(R[2, 1], -1, 1))
    return np.degrees((-a, math.atan2(-R[0, 1], R[1, 1]), math.atan2(-R[2, 0], R[2, 2])))


class Arm(Limb):
    """Shoulder, elbow, wrist. The wrist goes where pose.holds[side] says; the elbow follows the hold's pole."""

    def __init__(self, rig, side, palm_at, fingers, palm):
        super().__init__(rig, "arm" + side, "arm" + side, "fore" + side, "hand" + side, "chest", 0, (0, -1, 0))
        self.side, self.palm_at, self.rest = side, V(palm_at), _basis(V(fingers), V(palm))
        self.short = 0.0

    def solve(self, pose, D, Dp):
        iDp, hs = _inv(Dp), [(h, w) for h, w in pose.holds[self.side] if w > 1e-4]
        tot = sum(w for _, w in hs)
        at, pole, rs = np.zeros(3), np.zeros(3), []
        for h, w in hs:
            M = iDp @ (D[self._ix(pose, h.bone)] if h.bone else np.eye(4))
            at += w / tot * (M[:3, :3] @ h.at + M[:3, 3])
            pole += w / tot * _unit(M[:3, :3] @ h.pole)
            rs.append(_basis(M[:3, :3] @ h.fingers, M[:3, :3] @ h.palm) @ self.rest.T)
        R = _blend_rot(rs, [w / tot for _, w in hs]) @ _rot(*pose.ang[self.foot])
        T = at - R @ (self.palm_at - self.E)
        A = self.A + pose.mov[self.upper]
        reach = np.linalg.norm(self.K - self.A) + np.linalg.norm(self.E - self.K)
        self.short = max(self.short, float(np.linalg.norm(T - A)) - reach)
        keep, self.bent = self.pole, _unit(pole)
        Du, Dl, T = self._bend(Dp, A, T - A)
        self.pole = keep
        D[self.upper], D[self.lower] = Du, Dl
        D[self.foot] = Dp @ _mat(R, T - R @ self.E)
        return {self.upper, self.lower, self.foot}

    @staticmethod
    def _ix(pose, bone):
        return pose.rig.idx[bone]

    def _bend(self, Dp, A, d):
        l1, l2 = np.linalg.norm(self.K - self.A), np.linalg.norm(self.E - self.K)
        dist = clamp(float(np.linalg.norm(d)), abs(l1 - l2) + 1e-4, (l1 + l2) * .9995)
        n = _unit(d)
        p = _unit(self.bent - n * float(self.bent @ n))
        c = clamp((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), -1, 1)
        K, E = A + n * l1 * c + p * l1 * math.sqrt(1 - c * c), A + n * dist
        side0, side = np.cross(_unit(self.E - self.A), self.pole), np.cross(n, p)

        def frame(e, s):
            s = _unit(s - e * float(s @ e))
            return np.stack((e, s, np.cross(e, s)), 1)
        Ru = frame(_unit(K - A), side) @ frame(_unit(self.K - self.A), side0).T
        Rl = frame(_unit(E - K), side) @ frame(_unit(self.E - self.K), side0).T
        return Dp @ _mat(Ru, A - Ru @ self.A), Dp @ _mat(Rl, K - Rl @ self.K), E


def hand(p, side, *what):
    """hand(p, "L", hold)  or  hand(p, "L", (hold, weight), (hold, weight))."""
    hs = [w if isinstance(w, tuple) else (w, 1.0) for w in what]
    p.holds[side] = hs
    tot = sum(w for _, w in hs)
    p.ang[p.rig.idx["grip" + side]] = 0
    p.rot("grip" + side, roll=sum(h.curl * w for h, w in hs) / tot * (1 if side == "L" else -1))


def go(t, *ks):
    """Like keys(), for holds: go(t, (time, hold), (time, hold, easing), ...) -> weights for hand()."""
    if t <= ks[0][0]:
        return ((ks[0][1], 1.0),)
    for a, b in zip(ks, ks[1:]):
        if t < b[0]:
            k = _EASE[b[2] if len(b) > 2 else "io"]((t - a[0]) / (b[0] - a[0]))
            return (a[1], 1 - k), (b[1], k)
    return ((ks[-1][1], 1.0),)


def pin(p, bone, W):
    """Put a bone at the world transform W (relative to its rest pose) whatever its parents do. Call it after they are posed."""
    r, i = p.rig, p.rig.idx[bone]
    L = _inv(p.solve()[r.parent[i]]) @ W
    R = L[:3, :3]
    p.ang[i] = _angles(R)
    p.mov[i] = L[:3, 3] + R @ r.head[i] - r.head[i]


def turned(pivot, pitch=0.0, yaw=0.0, roll=0.0, x=0.0, f=0.0, u=0.0):
    """Rotation about a point, then a shift, as a matrix for pin()."""
    R, h = _rot(pitch, yaw, roll), V(pivot)
    return _mat(R, h - R @ h + V((x, f, u)))


# ---------------------------------------------------------------- character
class Farmer(Character):
    def _crisp_piece(self, cr):
        m = super()._crisp_piece(cr)
        if getattr(cr, "weigh", None):
            m["W"] = cr.weigh(m["P"])
        return m

    def _soft_piece(self, ps, budget):
        # Cutting the plaid adds about 1100 triangles; asking for fewer up front lands the total just under c.tris.
        return super()._soft_piece(ps, int(budget * .62))

    def like(self, group):
        """Skin weights as the soft body of that group has them, for cloth lying on it."""
        def weigh(P):
            ps = [q for q in self.parts if q.group == group and not q.dig]
            D = np.array([q.dist(P) for q in ps])
            jt = np.array([q.joint or self.joint for q in ps])[:, None]
            return (np.clip(1 - (D - D.min(0)) / jt, 0, 1) ** 2).T @ np.stack([self._bone_row(q.bone) for q in ps])
        return weigh

    def along(self, pts, rows):
        """Weights that run along a path: rows = one {bone: share} per point."""
        P, W = V(pts), np.stack([self._bone_row(r) for r in rows])

        def weigh(X):
            best, out = np.full(len(X), 1e9), np.zeros((len(X), W.shape[1]))
            for i in range(len(P) - 1):
                ab = P[i + 1] - P[i]
                k = np.clip((X - P[i]) @ ab / (ab @ ab), 0, 1)
                d = np.linalg.norm(X - P[i] - k[:, None] * ab, axis=1)
                w = W[i] + (W[i + 1] - W[i]) * k[:, None]
                out = np.where((d < best)[:, None], w, out)
                best = np.minimum(best, d)
            return out
        return weigh

    def hug(self, pts, group="skin", lift=0.0, split=1):
        """Drop points onto the surface of a group. Returns (points, normals) in Blender axes."""
        ps = [q for q in self.parts if q.group == group]
        P = V(pts)
        if split > 1:
            at = np.linspace(0, len(P) - 1, (len(P) - 1) * split + 1)
            P = np.stack([np.interp(at, range(len(P)), P[:, i]) for i in range(3)], 1)
        P = self._settle(ps, P, 24)
        N = self._normal(ps, P)
        return P + N * lift, N


def ribbon(pts, nrm, width, thick, col, weigh, bevel=.6, **kw):
    """Flat strip lying on a surface: three faces per segment, no underside. pts and nrm come from hug()."""
    rows = []
    for i, (q, n) in enumerate(zip(pts, nrm)):
        d = _unit(pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)])
        s = _unit(np.cross(d, n))
        w = width if np.isscalar(width) else width[i]
        rows.append([q - s * w / 2, q - s * w / 2 * bevel + n * thick, q + s * w / 2 * bevel + n * thick, q + s * w / 2])
    v = [x for r in rows for x in r]
    f = [(4 * i + j, 4 * i + j + 1, 4 * i + j + 5, 4 * i + j + 4) for i in range(len(rows) - 1) for j in range(3)]
    f += [(0, 3, 2, 1), tuple(4 * len(rows) - 4 + j for j in range(4))]
    a, b = np.array(v), f[1]
    if np.dot(np.cross(a[b[1]] - a[b[0]], a[b[2]] - a[b[0]]), nrm[0]) < 0:
        f = [tuple(reversed(x)) for x in f]
    c = Crisp("chest", v, f, col, **kw)
    c.weigh = weigh
    return c


def plate(bone, outline, n, thick, col, at=(0, 0, 0), up=(0, 0, 1), **kw):
    """Flat cut-out: outline = [(a, b)] in the plane with normal n, b along `up`. Front and rim, and a back."""
    n = _unit(V(n))
    s = _unit(np.cross(V(up), n))
    t = np.cross(n, s)
    o = np.array([V(at) + s * a + t * b for a, b in outline])
    v, f = _loft([o - n * thick / 2, o + n * thick / 2])
    return Crisp(bone, v, _outward(v - v.mean(0), f), col, **kw)


def hollow(piece):
    """Drop the end caps nobody will ever see."""
    piece.faces = [f for f in piece.faces if len(f) < 5]
    return piece


c = Farmer("farmer", tris=4980, voxel=.0115, coats=1, joint=.07, edge=.016, wonk=.003, shut=.16, seed=5)

# ---------------------------------------------------------------- skeleton
SHOULDER, ELBOW, WRIST = np.array((.222, -.02, 1.115)), np.array((.335, -.05, .875)), np.array((.395, .035, .655))
FINGERS = (WRIST - ELBOW) / np.linalg.norm(WRIST - ELBOW)
PALM = np.array((-1, 0, 0)) - FINGERS * -FINGERS[0]
PALM /= np.linalg.norm(PALM)
THUMB = np.array((0, 1, 0)) - FINGERS * FINGERS[1]
THUMB -= PALM * float(THUMB @ PALM)
THUMB /= np.linalg.norm(THUMB)
BIG_HAND, BIG_HEAD = 1.15, 1.1                              # toys have large heads and hands
CAM = np.array((0, .285, 1.015))


def hp(a, b=0.0, n=0.0):
    """A point of the left hand: a along the fingers, b towards the thumb, n out of the palm."""
    return tuple(WRIST + (FINGERS * a + THUMB * b + PALM * n) * BIG_HAND)


PALM_AT = hp(.075, 0, .03)
CARD = hp(.225, .01, .03)
_m = lambda q: (-q[0], q[1], q[2])

c.bones(
    ("root", None, (0, 0, 0), (0, .2, 0)),
    ("hips", "root", (0, -.01, .62), (0, -.01, .74)),
    ("spine", "hips", (0, -.02, .74), (0, -.02, .98)),
    ("belly", "spine", (0, .02, .83), (0, .29, .83)),
    ("chest", "spine", (0, -.02, .98), (0, -.01, 1.17)),
    ("neck", "chest", (0, -.005, 1.17), (0, .02, 1.29)),
    ("head", "neck", (0, .02, 1.29), (0, .02, 1.56)),
    ("hat", "head", (0, .015, 1.55), (0, .015, 1.75)),
    ("eyeL", "head", (.06, .19, 1.474), (.06, .19, 1.52)),
    ("browL", "head", (.06, .19, 1.515), (.06, .25, 1.515)),
    ("tacheL", "head", (.03, .225, 1.362), (.145, .165, 1.235)),
    ("thighL", "hips", (.13, -.005, .63), (.138, .02, .365)),
    ("shinL", "thighL", (.138, .02, .365), (.138, -.01, .1)),
    ("footL", "shinL", (.138, -.01, .1), (.138, .17, .04)),
    ("cam", "chest", tuple(CAM), (0, .42, 1.015)),
    ("paper", "cam", (0, .33, .955), (0, .40, .93)),
    ("armL", "chest", tuple(SHOULDER), tuple(ELBOW)),
    ("foreL", "armL", tuple(ELBOW), tuple(WRIST)),
    ("handL", "foreL", tuple(WRIST), hp(.1)),
    ("gripL", "handL", hp(.095), hp(.17)),
    ("photo", "handR", _m(CARD), _m(hp(.3, .01, .03))),
)

DENIM, SHIRT, SKIN, GREY, BOOT = "denim", "plaid", "skin", "#BDB6A8", "#5A3D2B"

# ---------------------------------------------------------------- soft body
# Trunk and legs: one pear, mostly denim. The red shirt is painted on by the "denim" stencil.
c.soft(
    ball({"spine": .35, "belly": .65}, (0, .052, .805), (.262, .245, .222), DENIM, joint=.12, tag="trunk"),
    ball("hips", (0, -.02, .665), (.228, .178, .15), DENIM, k=.08, joint=.1, tag="trunk"),
    ball("chest", (0, -.02, 1.02), (.21, .163, .185), SHIRT, k=.09, joint=.11, tag="trunk"),
    cone("chest", (.13, -.025, 1.125), (-.13, -.025, 1.125), .1, .1, SHIRT, k=.07, joint=.08, tag="yoke"),
    cone({"chest": .6, "neck": .4}, (0, -.015, 1.16), (0, 0, 1.225), .112, .1, SHIRT, k=.05, joint=.05, tag="yoke"),
)
c.soft(*mirror(
    ball("hips", (.1, -.105, .665), (.115, .1, .115), DENIM, k=.06, joint=.08, tag="trunk"),
    cone("thighL", (.13, -.01, .57), (.138, .02, .375), .121, .1, DENIM, k=.05, joint=.09, tag="leg"),
    cone("shinL", (.138, .02, .365), (.138, .0, .27), .1, .1, DENIM, k=.05, joint=.06, tag="leg"),
))
# Sleeves are separate shells sewn on at the armhole: melted into the trunk, every raised arm would pull up a web of shirt.
c.soft(*mirror(
    ball("armL", tuple(SHOULDER), (.094, .09, .092), SHIRT, group="sleeve", tag="sleeve"),
    cone("armL", tuple(SHOULDER * .9 + ELBOW * .1), tuple(SHOULDER * .4 + ELBOW * .6), .086, .075, SHIRT, group="sleeve", k=.04, tag="sleeve"),
))

# Forearms and hands: their own shell, so the sleeve has a real edge.
c.soft(*mirror(
    cone("armL", tuple(SHOULDER * .5 + ELBOW * .5), tuple(ELBOW), .052, .055, SKIN, group="arm", joint=.05),
    cone("foreL", tuple(ELBOW), tuple(ELBOW * .55 + WRIST * .45), .056, .058, SKIN, group="arm", k=.03, joint=.05),
    cone("foreL", tuple(ELBOW * .55 + WRIST * .45), tuple(WRIST), .057, .042, SKIN, group="arm", k=.03, joint=.05),
    cone("handL", hp(.03), hp(.088), .060, .075, SKIN, flat=(tuple(PALM), .6), group="arm", k=.03, joint=.035, detail=1.3, tag="hand"),
    *(cone("gripL", hp(.09, b), hp(l, b * 1.12, .012), .033, .0275, SKIN, group="arm", k=.014, joint=.04, detail=1.7, tag="hand")
      for b, l in ((.038, .155), (.0, .168), (-.038, .15))),
    cone("handL", hp(.03, .035, .012), hp(.085, .088, .03), .032, .0265, SKIN, group="arm", k=.02, joint=.03, detail=1.5, tag="hand"),
))

# Head: more jowl than skull, and a nose that has been outdoors since 1974.
NOSE = "#CB7B5D"
c.soft(
    ball("head", (0, .03, 1.455), (.158, .165, .172), SKIN, group="head", tag="face"),
    ball("head", (0, .05, 1.345), (.163, .145, .1), SKIN, group="head", k=.06, tag="face"),
    ball("head", (0, .125, 1.275), (.07, .055, .045), SKIN, group="head", k=.045, tag="face"),
    cone("neck", (0, -.01, 1.16), (0, .02, 1.3), .09, .1, SKIN, group="head", k=.05, joint=.07, detail=.7, tag="face"),
    ball("head", (0, .165, 1.508), (.105, .04, .024), SKIN, group="head", k=.03, detail=1.5, tag="face"),
    cone("head", (0, .19, 1.475), (0, .235, 1.415), .022, .032, SKIN, group="head", k=.025, detail=2, tag="face"),
    ball("head", (0, .245, 1.408), (.044, .043, .041), NOSE, group="head", k=.014, detail=3, tag="nose", edge=.03),
    ball("head", (0, -.05, 1.415), (.162, .125, .095), GREY, group="head", k=.02, tag="hair"),
)
c.soft(*mirror(
    ball("head", (.088, .135, 1.395), (.056, .05, .042), SKIN, group="head", k=.03, detail=1.5, tag="face"),
    ball("head", (.06, .183, 1.447), (.033, .02, .014), "skin_dark", group="head", k=.012, detail=2.2, edge=.012, tag="bag"),
    ball("head", (.17, .01, 1.42), (.024, .042, .058), SKIN, rot=(0, 25, -8), group="head", k=.012, detail=1.4, tag="ear"),
    ball("head", (.146, .065, 1.39), (.022, .03, .06), GREY, group="head", k=.012, tag="hair"),
))
# The moustache hangs on two springs.
c.soft(*mirror(
    cone({"head": .7, "tacheL": .3}, (.008, .238, 1.368), (.07, .225, 1.348), .034, .034, GREY, group="tache", k=.02, joint=.05, detail=1.2),
    cone("tacheL", (.07, .225, 1.348), (.125, .185, 1.29), .034, .027, GREY, group="tache", k=.03, joint=.05, detail=1.2),
    cone("tacheL", (.125, .185, 1.29), (.143, .165, 1.215), .027, .008, "#D8D2C6", group="tache", k=.02, joint=.05, detail=1.2),
))
c.soft(*mirror(
    cone("shinL", (.138, -.008, .25), (.138, -.01, .13), .077, .074, BOOT, group="boot", joint=.07, detail=.7),
    ball("footL", (.138, -.025, .078), (.074, .088, .074), BOOT, group="boot", k=.03, joint=.06),
    ball("footL", (.141, .125, .074), (.084, .104, .07), BOOT, group="boot", k=.05, joint=.06),
))


# ---------------------------------------------------------------- crisp pieces
def sole(x, f0, f1, w, u0, u1, col):
    """A footprint, extruded."""
    pts = [(0, f0), (.62 * w, f0 + .012), (.86 * w, f0 + .055), (.74 * w, (f0 + f1) / 2 - .01), (w, f1 - .11), (.9 * w, f1 - .045), (.5 * w, f1 - .006)]
    o = pts + [(-a, b) for a, b in reversed(pts[1:])]
    spring = lambda b: 1.1 * max(b - .13, 0) ** 1.6
    v, f = _loft([V([(x + a * k, b, u + spring(b)) for a, b in o]) for k, u in ((.93, u0), (1, u0 + .008), (1, u1))])
    return Crisp("footL", v, _outward(v - v.mean(0), f), col, tag="sole")


c.crisp(*mirror(
    sole(.140, -.116, .236, .085, 0, .036, "#33251D"),
    hollow(lathe("shinL", (.138, -.005, .165), [(.084, .0), (.113, -.003), (.114, .046), (.09, .052)], "#7F9AAC", seg=10, tag="cuff")),
    hollow(lathe("armL", tuple(SHOULDER * .28 + ELBOW * .72), [(.048, -.022), (.088, -.024), (.09, .018), (.066, .026)], "#C7604F", rot=(0, 0, 25.2), seg=9, tag="roll")),
    sphere("eyeL", (.06, .194, 1.474), (.0165, .014, .0195), "#1B1513", seg=8, rings=4, raw=True, tag="eye"),
    hollow(dome("head", (.06, .19, 1.478), (.03, .026, .03), SKIN, rot=(0, -14, 14), seg=7, rings=2, tag="lid")),
    tube("browL", [(.02, .212, 1.507), (.055, .212, 1.52), (.088, .194, 1.52), (.115, .165, 1.508)], [.011, .0165, .0155, .008], "#8F887C", seg=5, flat=.85, up=(0, 1, 0), tag="brow"),
))


HAT_AT, HAT_R, HAT_BAND = V((0, .015, 1.55)), _rot(5, 0, -2), (1.564, 1.609)


def hat():
    """Straw: a brim that has been sat on, a dented crown, a band that was once the red of the barn."""
    n = 23
    ang = [2 * math.pi * i / n for i in range(n)]
    warp = lambda a: .010 * math.sin(3 * a + 1) + .008 * math.sin(5 * a + 2.2)

    def brim(k, du=0.0):
        r = []
        for i, a in enumerate(ang):
            s, co = math.sin(a), math.cos(a)                    # a = 0 is the front
            R = mix(.158, .335 + .012 * math.sin(4 * a + .7) - (.022 if i in (8, 15) else 0), k)
            droop = -.052 * s * s - .038 * max(-co, 0) ** 2 + .006 * max(co, 0)
            r.append((R * s, .015 + R * co * 1.03, 1.553 + k ** 1.6 * (droop + warp(a) * 1.3) + .012 * k * (1 - k) + du))
        return r

    def crown(k, u, pinch=0.0):
        return [(.158 * k * math.sin(a) * (1 - pinch * max(math.cos(a), 0) ** 2 * .5), .012 + .164 * k * math.cos(a), u + (u > 1.62) * (.01 * math.cos(a) - .012 * (k > .5) * math.sin(a) ** 2)) for a in ang]
    rows = [[(0, .012, 1.6)], brim(.0, -.014), brim(1, -.006), brim(1, .006), brim(.5, .006), brim(.08, .006),
            crown(1.0, 1.563), crown(1.05, HAT_BAND[0] + .001), crown(1.02, HAT_BAND[1] - .001), crown(.95, 1.612), crown(.9, 1.68, .12), crown(.74, 1.746, .3), crown(.34, 1.742, .5), [(0, .012, 1.718)]]
    v, f = _loft([V(r) for r in rows], (False, False))
    top = next(x for x in f if len(x) == 4 and min(x) >= 3 * n + 1)
    if np.cross(v[top[1]] - v[top[0]], v[top[2]] - v[top[0]])[2] < 0:
        f = [tuple(reversed(x)) for x in f]
    out = []
    for i, d, l in ((6, .5, .05), (8, -.4, .07), (15, .3, .06), (18, -.6, .045)):      # straws that got away
        q = np.array(rows[2][i])
        e = np.array((math.sin(ang[i] + d), math.cos(ang[i] + d), -.25))
        t = tube("hat", [tuple(q - e * .02), tuple(q + e * l)], [.006, .0025], "hay_light", seg=3, tag="straw")
        t.v = (t.v - HAT_AT) @ HAT_R.T + HAT_AT
        out.append(t)
    return [Crisp("hat", (v - HAT_AT) @ HAT_R.T + HAT_AT, f, "straw", sharp=38, tag="hat"), *out]


c.crisp(*hat())
# Three hairs he still combs. Only the animals who win get to see them.
for a in (-.05, 0, .05):
    c.crisp(tube("head", [(a, .03, 1.615), (a * 1.3 + .01, .01, 1.655), (a * 1.7 + .03, -.025, 1.665)], [.006, .005, .002], GREY, seg=3, tag="hair"))

# Dungaree straps, buttons and the pocket that holds everything except an answer.
for s in (1, -1):
    path = [(s * .105, .17, 1.085), (s * .118, .13, 1.15), (s * .13, .05, 1.215), (s * .125, -.04, 1.225), (s * .1, -.12, 1.17), (s * .065, -.17, 1.08), (s * .03, -.18, .98)]
    P, N = c.hug(path, lift=.003, split=2)
    c.crisp(ribbon(P, N, .048, .012, "denim_dark", c.like("skin"), tag="strap"))
    q, n = c.hug([(s * .105, .17, 1.088)], lift=.012)
    b = hollow(lathe("chest", (0, 0, 0), [(.021, 0), (.019, .009), (0, .011)], "cart_yellow", seg=8, tag="brass"))
    b.v = b.v @ lib._between(np.array((0, 0, 1.0)), n[0]).T + q[0]
    c.crisp(b)

# Shirt collar: two points, neither of them ironed.
for s in (1, -1):
    q = [(s * .012, .112, 1.2), (s * .075, .075, 1.26), (s * .11, .0, 1.262), (s * .125, .01, 1.2), (s * .082, .13, 1.158)]
    v, f = _loft([V(q), V(q) + V((0, .010, .008))])
    c.crisp(Crisp("chest", v, _outward(v - v.mean(0), f), "#C7604F", tag="collar"))

# Feed pouch on his right hip, back pocket, and a handkerchief with a past.
c.crisp(
    lathe("hips", (-.262, .05, .69), [(0, -.085), (.05, -.08), (.072, -.03), (.066, .02), (.05, .05), (.062, .07), (.05, .066), (0, .088)], "#B08A57", rot=(0, 0, -6), seg=7, squash=(.8, 1.05), tag="pouch"),
)
P, N = c.hug([(.11, -.22, .73), (.112, -.22, .68), (.112, -.22, .625)], lift=.001)
c.crisp(ribbon(P, N, [.115, .112, .085], .01, "denim_dark", c.like("skin"), bevel=.86, tag="pocket"))
for path, w, up in (([(.118, -.22, .752), (.108, -.23, .7), (.084, -.23, .622)], [.07, .062, .006], .016), ([(.112, -.22, .75), (.134, -.23, .705), (.152, -.23, .655)], [.06, .055, .006], .022)):
    P, N = c.hug(path, lift=up)
    c.crisp(ribbon(P, N, w, .007, "cream", c.like("skin"), bevel=.8, tag="rag"))


# His camera: camera.py's design with fewer corners and, because he has these hands, half as large again.
def cam(make, dx=0.0, df=0.0, du=0.0, *a, **kw):
    return make("cam", tuple(CAM + (dx, df, du)), *a, **kw)


TURQ = "turquoise"
c.crisp(
    cam(block, 0, -.005, -.032, (.232, .112, .098), TURQ, bevel=.012, tag="cam"),
    cam(block, 0, -.014, .048, (.212, .082, .07), TURQ, bevel=.012, taper=.9, tag="cam"),
    cam(block, .012, .052, -.004, (.15, .02, .12), "cream", bevel=.006, tag="plate"),
    cam(lathe, .012, .06, .004, [(.058, 0), (.058, .018), (.046, .022), (.046, .04), (.038, .042), (.033, .036)], "#C2913C", rot=(-90, 0, 0), seg=12, tag="lens"),
    cam(lathe, .012, .06, .004, [(.033, .034), (.022, .041), (0, .043)], "#22303A", rot=(-90, 0, 0), seg=8, raw=True, tag="glass"),
    cam(sphere, .0, .1, .018, .007, "white", seg=4, rings=2, raw=True, tag="glint"),
    hollow(cam(lathe, .066, -.012, .08, [(.026, 0), (.024, .012), (.013, .016)], "#C2913C", seg=6, tag="brass")),
    cam(sphere, .065, -.011, .112, (.024, .024, .027), "#F3E4B4", seg=7, rings=4, tag="bulb"),
    cam(block, -.06, -.02, .096, (.05, .08, .036), "#2C2521", tag="finder"),
    cam(block, -.06, -.058, .096, (.062, .014, .046), "#C2913C", tag="brass"),
    cam(block, 0, .054, -.066, (.15, .014, .016), "#2C2521", tag="slot"),
    tube("cam", [tuple(CAM + q) for q in ((-.116, -.01, -.02), (-.14, -.01, -.02))], .012, "#C2913C", seg=6, tag="brass"),
    tube("cam", [tuple(CAM + q) for q in ((-.135, -.012, -.022), (-.135, .035, .018))], .0085, "wood", seg=4, tag="crank"),
    tube("cam", [tuple(CAM + q) for q in ((-.135, .035, .018), (-.172, .035, .018))], [.013, .016], "wood_light", seg=6, tag="crank"),
)
# The strap: fixed to his neck at one end and to the camera at the other, so it goes slack when he aims.
for s in (1, -1):
    path = [(0, -.128, 1.2), (s * .07, -.115, 1.205), (s * .112, -.05, 1.235), (s * .118, .04, 1.222), (s * .122, .12, 1.17), (s * .124, .2, 1.11), (s * .118, .265, 1.055)]
    k = [0, 0, 0, .12, .45, .8, 1]
    t = tube("cam", path, [.014] * 6 + [.011], "#6E4B34", seg=4, flat=.35, up=(0, .6, 1), tag="sling")
    t.weigh = c.along(path, [{"chest": 1 - a, "cam": a} for a in k])
    c.crisp(t)


# Hidden props, shrunk to nothing unless a clip wants them: a jammed print, and the proud photograph.
def zigzag(pts, w, col, bone, **kw):
    """Accordion-folded paper: both sides, no thickness."""
    a = [V((x - w / 2 + dx, f, u)) for x, f, u, dx in pts] + [V((x + w / 2 + dx * .3, f, u)) for x, f, u, dx in pts]
    n = len(pts)
    f = [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)]
    return Crisp(bone, a + a, f + [tuple(2 * n + i for i in reversed(q)) for q in f], col, sharp=10, **kw)


PX, PF, PU = 0, .345, .949
c.crisp(zigzag([(PX, PF, PU, 0), (PX, PF + .045, PU + .012, .01), (PX + .01, PF + .055, PU - .03, -.01), (PX, PF + .095, PU - .01, .012), (PX + .015, PF + .09, PU - .06, .0), (PX + .01, PF + .125, PU - .05, -.01), (PX + .02, PF + .11, PU - .1, .01)],
                .125, "white", "paper", tag="paper"))


def card():
    """Evidence. White fowl, blurred, possibly laughing."""
    at, n, up = _m(CARD), np.array(_m(PALM)), np.array(_m(FINGERS))
    up = tuple(up - n * float(up @ n))
    n = tuple(n)

    def lay(out, lift, col):
        """A painted shape on the face of the card: no rim, no back."""
        q = plate("photo", [(x * 1.25, y * 1.25) for x, y in out], n, 0, col, tuple(np.array(at) + np.array(n) * lift), up, tag="pic", raw=True)
        q.faces = [f for f in q.faces if min(f) >= len(out)]
        return q
    w, h = .102, .125
    return [
        plate("photo", [(-w, -h), (w, -h), (w, h), (-w, h)], n, .006, "white", at, up, tag="card"),
        lay([(-.066, -.055), (.066, -.055), (.066, .012), (-.066, .02)], .0035, "grass_light"),
        lay([(-.066, .02), (.066, .012), (.066, .084), (-.066, .084)], .0035, "turquoise_light"),
        lay([(-.045, -.03), (-.005, -.048), (.03, -.03), (.03, .005), (.045, .045), (.02, .055), (.002, .02), (-.05, .022)], .005, "white"),
        lay([(.018, .05), (.045, .045), (.04, .07), (.024, .07)], .006, "comb"),
    ]


c.crisp(*card())


# ---------------------------------------------------------------- proportions
HEAD_PIVOT, HEAD_DOWN = V((0, .02, 1.26)), V((0, 0, -.036))


def enlarge():
    """The head is written down at life size; here it becomes a toy's head, sunk a little between the shoulders."""
    up = lambda q: HEAD_PIVOT + (q - HEAD_PIVOT) * BIG_HEAD + HEAD_DOWN
    mine = {i for i, n in enumerate(c.names) if c._under(i, c.idx["head"])}
    for q in c.parts:
        if q.group in ("head", "tache") and q.bone != "neck":
            g = q.geo
            g.update({k: up(g[k]) for k in ("a", "b", "c") if k in g}, **{k: g[k] * BIG_HEAD for k in ("r", "ra", "rb") if k in g})
    for cr in c.crisps:
        if c.idx[cr.bone] in mine:
            cr.v = up(cr.v)
    for i in mine:
        c.head[i], c.tail[i] = up(c.head[i]), up(c.tail[i])


enlarge()


# ---------------------------------------------------------------- paint
@c.stencil("denim")
def denim(v):
    """Dungarees: a waist that dips at the sides, a bib in front, a higher panel behind."""
    ax = np.abs(v.x)
    waist = .895 + .02 * np.cos(v.f * 9) - v.u
    bib = np.minimum(np.minimum(.142 - .12 * (v.u - .9) - ax, 1.108 - v.u), v.f - .02)
    back = np.minimum(np.minimum(.17 - .55 * (v.u - .88) - ax, 1.01 - v.u), -.02 - v.f)
    either = lambda a, b: (a + b + np.sqrt((a - b) ** 2 + .0016)) / 2 - .012       # rounded corners: they were cut with shears
    return np.where(v.tag("sleeve"), -1, either(waist, np.maximum(bib, back)))


# Grey meets skin in a clean painted line, not in a fog.
c.stencil("hair", lambda v: np.zeros(len(v.x)) - 1 if "hair" not in v._dists else np.minimum(v.near("face"), v.near("ear")) - v.near("hair"))


def sleeve_axis(v):
    """Distance down the sleeve."""
    d = (ELBOW - SHOULDER) / np.linalg.norm(ELBOW - SHOULDER)
    return (v.pos * (1, 1, 1) * np.where(v.x < 0, -1, 1)[:, None] ** np.array((1, 0, 0)) - SHOULDER) @ d


def plaid(name, fn, *bands):
    """Bands of a woven check, each cut as two half spaces so that no narrow stripe slips through the mesh."""
    for i, (a, b) in enumerate(bands):
        for side, e in (("a", a), ("b", b)):
            c.stencil(f"{name}{i}{side}", lambda v, e=e: np.where(denim(v) > .012, -1, fn(v) - e))
    return [(f"{name}{i}a", f"{name}{i}b") for i in range(len(bands))]


on_arm = lambda v: v.tag("sleeve")
WEFT = plaid("weft", lambda v: np.where(on_arm(v), -9, v.u), (.925, .962), (1.012, 1.049), (1.099, 1.136)) + \
    plaid("ring", lambda v: np.where(on_arm(v), sleeve_axis(v), -9), (-.045, -.01), (.04, .075), (.122, .15))
WARP = plaid("warp", lambda v: np.where(on_arm(v), -9, np.abs(v.x)), (.05, .085), (.145, .18)) + \
    plaid("arm", lambda v: np.where(on_arm(v), v.f, -9), (-.082, -.052), (-.008, .024))


@c.paint
def paint(v, coat, col):
    def put(mask, name):
        m = np.clip(mask * np.ones(len(v.x)), 0, 1)[:, None]
        col[:] = col * (1 - m) + np.array(rgb(name)) * m

    def shade(mask, k):
        col[:] *= 1 - np.clip(mask * np.ones(len(v.x)), 0, 1)[:, None] * (1 - k)

    def near(x, f, u, r, q=v.pos):
        """Soft spot, mirrored."""
        return 1 - np.linalg.norm(np.abs(q * (1, 0, 0)) + q * (0, 1, 1) - (x, f, u), axis=1) / r
    life = (HEAD_PIVOT + (V(v.pos) - HEAD_DOWN - HEAD_PIVOT) / BIG_HEAD) * (1, -1, 1)          # the head as it was written
    hu, hf = life[:, 2], life[:, 1]
    ax = np.abs(v.x)
    cloth = v.tag("trunk") | v.tag("yoke") | v.tag("sleeve") | v.tag("leg")
    jeans, shirt = cloth & v.inside("denim"), cloth & ~v.inside("denim")
    head = v.near("hair") < 1
    put(head & v.inside("hair"), GREY)
    put(head & ~v.inside("hair") & ~v.tag("nose") & ~v.tag("bag"), SKIN)
    put(jeans, DENIM)
    put(shirt, SHIRT)
    for lines in (WEFT, WARP):
        for a, b in lines:
            shade(shirt & v.inside(a) & ~v.inside(b), .52)
    # twenty years of kneeling down to look under things
    put(jeans * np.clip(near(.138, .12, .375, .12) * 1.6, 0, 1) * .5, "#8FA9B8")
    put(jeans * np.clip(near(0, .27, .84, .2), 0, 1) * .3, "#7C98AA")
    shade(jeans * np.clip(near(.05, .0, .5, .12) * 1.5, 0, 1), .75)
    put((v.tag("cuff") | v.tag("sole") | (v.tag("leg") & (v.u < .3))) * np.clip(.7 - v.u / .3, 0, 1) * np.where(v.tag("sole"), .28, .6), "dirt")
    # weather on the face, none above the hat line
    face = (head & ~v.inside("hair")) | v.tag("bag") | v.tag("nose") | v.tag("lid") | v.tag("ear")
    put(face * np.clip(near(.1, .17, 1.395, .075, life) * 1.8, 0, 1) * .5, NOSE)
    put(face * np.clip((hu - 1.535) / .02, 0, 1) * .75, "#F0CDAE")
    put(face * np.clip((1.345 - hu) / .05, 0, 1) * (hf > .03) * .35, "#A89C90")
    put(v.tag("ear") * np.clip(hf / .03, 0, 1) * (ax > .18) * .6, NOSE)
    shade(face * np.clip((hu - 1.49) / .04, 0, 1), .88)
    # straw is never one colour
    q = (V(life) - HAT_AT) @ HAT_R + HAT_AT
    r, a = np.hypot(q[:, 0], q[:, 1] + .015), np.arctan2(q[:, 0], -q[:, 1])
    weave = np.sin(a * 13) * np.cos(r * 150) + .9 * (v.noise(.03, 4) - .5) * 2
    put(v.tag("hat") * np.clip(weave, 0, 1) * .55, "hay_light")
    put(v.tag("hat") * np.clip(-weave, 0, 1) * .6, "hay_dark")
    put(v.tag("hat") * np.clip((r - .31) / .02, 0, 1) * .45, "#A97C3A")
    put(v.tag("hat") & (q[:, 2] > HAT_BAND[0]) & (q[:, 2] < HAT_BAND[1]) & (r < .19), "#8C3B33")
    return col


# ---------------------------------------------------------------- rig
c.limb("L", "thighL", "shinL", foot="footL", bend=(0, 1, 0))
c.limb("R", "thighR", "shinR", foot="footR", bend=(0, 1, 0))
c.limbs["armL"] = Arm(c, "L", PALM_AT, FINGERS, PALM)
c.limbs["armR"] = Arm(c, "R", _m(PALM_AT), _m(FINGERS), _m(PALM))
c.jiggle("tacheL", stiff=300, damp=11, limit=28)
c.jiggle("belly", stiff=420, damp=13, limit=9)

SOLE = {k: np.array([q for q in cr.v if q[2] < .034]) - c.tail[c.idx["shin" + k]] for k, cr in zip("LR", (q for q in c.crisps if q.tag == "sole"))}


def roll(p, s, pitch):
    """Tilt a boot on its heel or toe. Returns how far the ankle moves (x, f, u) when the lowest edge stays put."""
    i = c.idx["foot" + s]
    flat = SOLE[s] @ _rot(*p.ang[i]).T
    p.ang[i, 0] += pitch
    tilt = SOLE[s] @ _rot(*p.ang[i]).T
    j = tilt[:, 2].argmin()
    return V(flat[j] - tilt[j]) * (1, 1, 0) + (0, 0, flat[:, 2].min() - tilt[j, 2])


def stride(p, t, gait, s, phase, lift=.08, f=0.0, x=0.0, heel=20, toe=34, peak=.4):
    """Gait.step() for boots: lands on the heel, rolls over the toe, sole never slips."""
    ph, half, D = (t / gait.period - phase) % 1.0, gait.stride / 2, gait.duty
    ph = 0.0 if ph > 1 - 1e-9 else ph
    side = 1 if s == "L" else -1
    if ph <= D + 1e-9:
        k = ph / D
        d = roll(p, s, heel * (1 - ease(k, 0, .22)) - toe * ease(k, .55, 1.0) ** 1.5)
        p.foot(s, x=x * side + d[0], f=f + half - gait.stride * k + d[1], u=d[2])
        return k
    k = (ph - D) / (1 - D)
    keep = p.ang[c.idx["foot" + s]].copy()
    a = roll(p, s, -toe)
    p.ang[c.idx["foot" + s]] = keep
    b = roll(p, s, heel)
    p.ang[c.idx["foot" + s]] = keep
    m = -min(gait.stride / D * (1 - D), gait.stride * 1.6)
    h = (2 * k**3 - 3 * k**2 + 1) * (a[1] - half) + (k**3 - 2 * k**2 + k) * m + (3 * k**2 - 2 * k**3) * (half + b[1]) + (k**3 - k**2) * m
    p.rot("foot" + s, pitch=keys(k, (0, -toe), (.25, -toe * 1.15, "out"), (.8, heel), (1, heel)))
    p.foot(s, x=x * side + mix(a[0], b[0], ease(k)), f=f + h, u=mix(a[2], b[2], k) + lift * bump(k, 0, peak, 1) ** .8)
    return -1


# Everything his hands know how to do. Left hand; .other() is the right one.
GRIP_L = Hold("cam", CAM + (.128, .0, -.02), (-.25, .95, .1), (-1, -.2, .1), pole=(.75, -.55, -.5), curl=34)
GRIP_R = GRIP_L.other()
HANG = Hold("chest", PALM_AT, FINGERS, PALM, pole=(.35, -1, 0), curl=45)
AKIMBO = Hold("hips", (.285, .055, .775), (-.35, .75, -.55), (-1, -.1, .2), pole=(1, -.25, .15), curl=40)
BRIM_R = Hold("hat", (-.325, .07, 1.513), (.85, .1, .5), (.45, .0, -.9), pole=(-.9, .35, -.35), curl=25)
POUCH = Hold("hips", (-.285, .065, .80), (.05, .1, -1), (1, 0, 0), pole=(-.45, -.9, .1), curl=35)
BACK = Hold("chest", (-.43, -.33, .80), (-.2, -.62, -.78), (.1, .78, -.6), pole=(-.6, -.5, .5), curl=62)
LOW = Hold("chest", (-.37, .08, .60), (-.05, .35, -.93), (.05, .93, .35), pole=(-.5, -.9, 0), curl=55)
RELEASE = Hold("chest", (-.31, .47, .90), (.0, .95, .3), (0, -.3, .95), pole=(-.5, -.5, -.7), curl=4)
FOLLOW = Hold("chest", (-.42, .44, 1.34), (-.12, .66, .74), (.1, -.74, .66), pole=(-.7, -.2, -.6), curl=-4)
SLAP_OFF = Hold("chest", (-.46, .26, 1.27), (.0, .65, .75), (1, .1, 0), pole=(-.8, -.5, -.3), curl=0)
SLAP_HIT = Hold("cam", CAM + (-.155, .01, .035), (.1, .85, .5), (1, 0, -.15), pole=(-.8, -.45, -.4), curl=4)
SHOW = Hold("chest", (-.44, .20, 1.565), (-.1, .05, 1), (.12, 1, .0), pole=(-.8, .1, -.6), curl=22)
FACE = Hold("head", (.088, .262, 1.395), (-.22, .12, .95), (-.35, -.94, .05), pole=(.55, .25, -.8), curl=12)
FIST = Hold("chest", (.37, .17, .82), (-.25, .75, -.55), (-.95, -.2, .1), pole=(.55, -.8, -.2), curl=70)


@c.stance
def stance(p):
    """Belly out, head forward, both hands on the evidence."""
    p.holds = {}
    hand(p, "L", GRIP_L)
    hand(p, "R", GRIP_R)
    p.both("foot", yaw=11)
    p.scale("photo", .001)
    p.scale("paper", .001)
    p.rot("chest", pitch=2)
    p.rot("neck", pitch=-8)
    p.rot("head", pitch=5)
    p.rot("browL", roll=2)                                 # one brow is always a little further into the investigation
    p.rot("browR", roll=7)


def show(p, prop, k=1.0):
    p.scl[c.idx[prop]] = max(k, .001)


def squint(p, k):
    """Lids down, brows down, neck out."""
    p.eyes(1 - .6 * k)
    p.move("browL", u=-.008 * k)
    p.move("browR", u=-.008 * k)
    p.both("brow", roll=-7 * k)


def breathe(p, t, period, k=1.0):
    w = wave(t, period)
    p.scale("belly", x=1 + .018 * k * w, f=1 + .02 * k * w, u=1 + .014 * k * w)
    p.rot("chest", pitch=.7 * k * w)
    p.move("armL", u=.004 * k * w)
    p.move("armR", u=.004 * k * w)


@c.clip("Idle", 5, loop=True)
def idle(t, p):
    """Left. Right. Nothing. He did hear something, though."""
    breathe(p, t, 2.5)
    look = keys(t, (.5, 0), (.78, 1, "back"), (1.75, 1.06), (2.1, -1.08, "back"), (3.15, -1.0), (3.5, 0))
    lean = bump(t, .9, 1.25, 1.85) + bump(t, 2.3, 2.7, 3.3)
    sq = keys(t, (.5, .15), (.85, .9), (1.75, 1), (1.95, .1), (2.3, .9), (3.1, 1), (3.5, .15))
    p.rot("spine", yaw=5 * look)
    p.rot("chest", yaw=9 * look, pitch=-3 * lean)
    p.rot("neck", yaw=12 * look, pitch=-7 * lean)
    p.rot("head", yaw=24 * look, pitch=5 * lean - 1.5, roll=-3 * look * lean)
    p.move("head", f=.02 * lean)
    squint(p, sq)
    p.blink(t, 1.82, 3.3, 4.55)
    p.move("browR", u=.014 * bump(t, 2.45, 2.62, 3.1))
    # the weight follows the suspicion
    p.move("hips", x=.022 * look, u=-.006 * abs(look))
    p.rot("hips", roll=1.5 * look)
    # a sniff, and the moustache files its report
    sniff = sum(bump(t, a, a + .05, a + .12) for a in (3.72, 3.86, 4.0))
    p.both("tache", roll=-9 * sniff, yaw=4 * sniff)
    p.rot("head", pitch=3 * ease(t, 3.6, 3.75) * (1 - ease(t, 4.1, 4.3)) + 1.5 * sniff)
    # and a sigh that starts in the boots
    sigh = bump(t, 4.15, 4.42, 4.9)
    for a in ("armL", "armR"):
        p.move(a, u=.022 * sigh)
    p.rot("chest", pitch=3 * sigh)
    p.move("cam", u=.012 * sigh + .003 * wave(t, 2.5), f=.004 * sigh)
    p.rot("cam", pitch=2 * wave(t, 2.5) - 3 * look * lean, yaw=3 * look)


WALK = c.gait("walk", period=34 / 60, stride=2.7 * 34 / 60 * .4, duty=.4)


@c.clip("Walk", 34 / 60, loop=True, rate=60)
def walk(t, p):
    """A stout man with a purpose. The belly arrives first."""
    T = WALK.period
    stride(p, t, WALK, "L", 0, lift=.085, x=-.02)
    stride(p, t, WALK, "R", .5, lift=.085, x=-.02)
    w = lambda ph, n=1: math.cos(2 * math.pi * n * (t / T - ph))
    p.move("hips", u=-.034 + .021 * w(-.06, 2), x=.022 * w(.2))
    p.rot("hips", yaw=-9 * w(.02), roll=2.5 * w(.2), pitch=-2)
    p.rot("spine", yaw=5 * w(.02), pitch=-2, roll=-1.5 * w(.2))
    p.rot("chest", yaw=11 * w(.04), pitch=-3 + 1.6 * w(.05, 2), roll=-3 * w(.2))
    p.rot("neck", yaw=-4 * w(.04), pitch=2)
    p.rot("head", yaw=-3.5 * w(.04), pitch=2 - 2.2 * w(.1, 2), roll=2.2 * w(.2))
    p.move("cam", u=.012 * w(.12, 2), x=.008 * w(.1))
    p.rot("cam", roll=4 * w(.15), yaw=-4 * w(.05), pitch=3 * w(.15, 2))
    # the free arm does the walking
    s = -w(.03)
    swing = HANG.other().off(x=.02, f=.20 * s + .05, u=.085 * s * s + .02).turn(pitch=30 * s + 14)
    hand(p, "R", swing)
    p.rot("handR", pitch=6 * w(.15))
    p.scale("belly", u=1 + .03 * w(.14, 2), f=1 - .02 * w(.14, 2))
    squint(p, .35)


RUN = c.gait("run", period=28 / 60, stride=4.9 * 28 / 60 * .26, duty=.26)


@c.clip("Run", 28 / 60, loop=True, rate=60)
def run(t, p):
    """One hand for the hat, one for the camera, none for his balance."""
    T = RUN.period
    stride(p, t, RUN, "L", 0, lift=.23, x=-.045, f=-.03, heel=10, toe=46, peak=.42)
    stride(p, t, RUN, "R", .5, lift=.23, x=-.045, f=-.03, heel=10, toe=46, peak=.42)
    w = lambda ph, n=1: math.cos(2 * math.pi * n * (t / T - ph))
    p.move("hips", u=-.020 - .040 * w(.13, 2), x=.018 * w(.13), f=.03)
    p.rot("hips", yaw=-14 * w(0), roll=3.5 * w(.13), pitch=-9)
    p.rot("spine", yaw=8 * w(0), pitch=-9)
    p.rot("chest", yaw=13 * w(.02), pitch=-7 + 2.5 * w(.16, 2), roll=-4 * w(.13))
    p.rot("neck", pitch=6, yaw=-5 * w(.02))
    p.rot("head", pitch=16 - 3.5 * w(.2, 2), yaw=-6 * w(.02), roll=4 * w(.15))
    p.move("hat", u=.012 + .012 * w(.3, 2))
    p.rot("hat", pitch=4 * w(.3, 2))
    hand(p, "R", BRIM_R)
    p.move("armR", u=.03)
    p.move("cam", u=.01 - .028 * w(.24, 2), f=.012, x=.012 * w(.2))
    p.rot("cam", roll=9 * w(.22), pitch=8 * w(.27, 2), yaw=-6 * w(.1))
    p.scale("belly", u=1 - .05 * w(.2, 2), f=1 + .035 * w(.2, 2))
    p.both("tache", yaw=10, roll=-10)
    p.move("browL", u=.008)
    p.move("browR", u=.008)


def aiming(p, kick=0.0):
    """Knees soft, elbows out, face behind the machine. kick = recoil, 0..1."""
    p.rot("hips", pitch=-3 + 3 * kick)
    p.rot("spine", pitch=-5 + 5 * kick)
    p.rot("chest", pitch=-7 + 11 * kick)
    p.rot("neck", pitch=-9 + 6 * kick)
    p.rot("head", pitch=17 - 3 * kick, roll=-3)
    p.move("head", f=.02)
    p.move("armL", u=.018, f=.02)
    p.move("armR", u=.018, f=.02)
    hand(p, "L", GRIP_L.turn(pitch=8)._copy(pole=V((.95, -.1, -.65))))
    hand(p, "R", GRIP_R.turn(pitch=8)._copy(pole=V((-.95, -.1, -.65))))


def to_eye(p, pitch=0.0, yaw=0.0, x=0.0, f=0.0, u=0.0):
    """Viewfinder to the right eye, wherever the head went."""
    pin(p, "cam", p.solve()[c.idx["head"]] @ turned(CAM, pitch=pitch - 3, yaw=yaw, x=-.004 + x, f=.088 + f, u=.453 + u))


@c.clip("Aim", 2.4, loop=True)
def aim(t, p):
    """He has stopped breathing, more or less. The moustache has not."""
    aiming(p)
    breathe(p, t, 2.4, .5)
    p.move("hips", u=-.03 + .003 * wave(t, 1.2), f=.01)
    p.rot("chest", yaw=1.6 * wave(t, 2.4, .1))
    p.rot("head", yaw=1.4 * wave(t, 2.4, .2))
    tw = bump(t, 1.3, 1.36, 1.44) + bump(t, 1.46, 1.52, 1.62)
    p.both("tache", roll=-8 * tw)
    to_eye(p, pitch=.8 * wave(t, 1.2), yaw=1.2 * wave(t, 2.4, .3))


AIMWALK = c.gait("aimWalk", period=.7, stride=1.35 * .7 * .58, duty=.58)


@c.clip("AimWalk", .7, loop=True, rate=60)
def aim_walk(t, p):
    """A tiptoe in working boots."""
    T = AIMWALK.period
    aiming(p)
    stride(p, t, AIMWALK, "L", 0, lift=.10, x=-.02, f=.03, heel=14, toe=30)
    stride(p, t, AIMWALK, "R", .5, lift=.10, x=-.02, f=.03, heel=14, toe=30)
    w = lambda ph, n=1: math.cos(2 * math.pi * n * (t / T - ph))
    p.move("hips", u=-.062 + .010 * w(-.02, 2), x=.026 * w(.27), f=.015)
    p.rot("hips", yaw=-7 * w(.02), roll=2.5 * w(.27))
    p.rot("spine", yaw=4 * w(.02), roll=-1.5 * w(.27))
    p.rot("chest", yaw=3 * w(.02), roll=-1.5 * w(.27), pitch=1 * w(.1, 2))
    p.rot("head", roll=1.2 * w(.3), pitch=-.8 * w(.15, 2))
    to_eye(p, pitch=.8 * w(.2, 2))


@c.clip("Throw", .9)
def throw(t, p):
    """Breakfast, underarm. Leaves the hand at 0.4 s."""
    wind = keys(t, (.05, 0), (.22, 1), (.40, -.75, "in"), (.54, -1, "out"), (.66, -.9), (.9, 0))
    dip = bump(t, 0, .12, .24)
    p.rot("hips", yaw=-9 * wind)
    p.rot("spine", yaw=-8 * wind, pitch=-3 * dip)
    p.rot("chest", yaw=-15 * wind, pitch=-5 * dip + keys(t, (.1, 0), (.24, 3), (.4, -12, "in"), (.54, -5, "out"), (.9, 0)), roll=-5 * dip)
    p.rot("head", yaw=20 * wind - 12 * dip, pitch=-10 * dip + 5 * bump(t, .36, .54, .8), roll=-6 * dip)
    p.move("hips", u=-.022 * dip - .03 * bump(t, .22, .38, .56), f=keys(t, (.08, 0), (.22, -.03), (.42, .045), (.6, .04), (.9, 0)))
    step = keys(t, (.16, 0), (.34, 1), (.62, 1), (.84, 0))
    p.foot("L", f=.11 * step, u=.045 * (bump(t, .16, .25, .34) + bump(t, .62, .73, .84)))
    roll_r = roll(p, "R", -16 * bump(t, .3, .46, .74))
    p.foot("R", *roll_r)
    hand(p, "R", *go(t, (0, GRIP_R), (.11, POUCH), (.145, POUCH), (.25, BACK), (.335, LOW, "in"), (.40, RELEASE, "lin"), (.54, FOLLOW, "out"), (.64, FOLLOW), (.88, GRIP_R)))
    # the camera is held out of the way of the corn
    p.move("cam", x=.03 * abs(wind), u=.015 * abs(wind))
    p.rot("cam", yaw=10 * max(-wind, 0), roll=5 * wind)
    p.move("armR", u=.02 * bump(t, .36, .52, .8))
    squint(p, .5 * bump(t, .1, .25, .45))
    for b in ("browL", "browR"):
        p.move(b, u=.011 * bump(t, .38, .52, .82))


@c.clip("Jam", 1.6, loop=True)
def jam(t, p):
    """Rattle. Listen. Slap. Slap with conviction."""
    rattle = ease(t, .0, .08) * (1 - ease(t, .5, .6))
    hits = ((.92, .8), (1.2, 1.15))
    jolt = sum(a * (keys(t, (h - .034, 0), (h, 1, "in"), (h + .07, -.25, "out"), (h + .16, 0))) for h, a in hits)
    buzz = math.sin(2 * math.pi * 6 * t) * rattle
    p.rot("chest", pitch=-4, yaw=4 * buzz * .6 - 4 * jolt)
    p.rot("spine", yaw=-2 * buzz)
    p.rot("neck", pitch=-8)
    peer = bump(t, .55, .7, .84)
    p.rot("head", pitch=-8 - 7 * peer, yaw=-5 * buzz, roll=5 * peer - 3 * jolt)
    p.move("hips", u=-.018 - .008 * abs(buzz) - .01 * max(jolt, 0), x=-.008 * buzz)
    p.move("cam", u=.075 + .012 * abs(buzz) - .012 * jolt, f=.045, x=.046 * buzz + .05 * jolt)
    p.rot("cam", roll=21 * buzz + 17 * jolt, pitch=14 + 6 * peer, yaw=-9 * buzz + 8 * jolt)
    show(p, "paper", 1)
    p.rot("paper", pitch=12 * buzz - 10 * jolt, yaw=14 * buzz)
    off = SLAP_OFF.off(x=-.02, u=.03)
    hand(p, "R", *go(t, (.6, GRIP_R), (.8, SLAP_OFF), (.85, SLAP_OFF), (.92, SLAP_HIT, "in"), (.95, SLAP_HIT), (1.08, off, "out"), (1.13, off), (1.2, SLAP_HIT, "in"), (1.25, SLAP_HIT), (1.48, GRIP_R)))
    p.move("armR", u=.02 * ease(t, .6, .8) * (1 - ease(t, 1.25, 1.45)))
    p.move("hat", u=.018 * sum(a * bump(t, h, h + .05, h + .15) for h, a in hits))
    squint(p, .45 + .35 * peer)
    p.eyes(1 - .9 * sum(bump(t, h - .05, h, h + .13) for h, a in hits))
    p.both("tache", roll=-6 * rattle * math.sin(2 * math.pi * 7.5 * t + 1))


@c.clip("Shoot", .35, still=True, jiggle=.5)
def shoot(t, p):
    """The flash goes off and so does he, a little. Starts and ends in the Aim pose."""
    k = keys(t, (0, 0), (.06, 1, "out"), (.15, .72), (.35, 0))
    aiming(p, k)
    p.move("hips", u=-.03 + .034 * k, f=.01 - .035 * k)
    hop = bump(t, .0, .09, .22)
    p.move("hat", u=.05 * hop, f=-.01 * hop)
    p.rot("hat", pitch=9 * hop)
    p.both("tache", roll=-15 * k)
    to_eye(p, pitch=11 * keys(t, (0, 0), (.045, 1, "out"), (.13, .2), (.35, 0)), f=-.012 * k, u=.012 * k)


@c.clip("Win", 3, loop=True)
def win(t, p):
    """Exhibit A. He rocks on his heels like a man about to be thanked."""
    b = .5 - .5 * math.cos(2 * math.pi * t / .75)                     # four small bounces
    for s in "LR":
        p.foot(s, *roll(p, s, -13 * b))
    p.move("hips", u=-.012 + .024 * b, f=.012 * b + .012)
    sway = wave(t, 3)
    p.move("hips", x=.014 * sway)
    p.rot("hips", roll=1.5 * sway, pitch=3)
    p.rot("spine", pitch=3)
    p.rot("chest", pitch=8 + 1.5 * b, roll=-2 * sway, yaw=4 * sway)
    # up at the picture, then at you, so that you understand
    up = keys(t, (.1, 0), (.4, 1), (1.25, 1), (1.55, 0))
    p.rot("neck", yaw=-10 * up, pitch=4 * up - 2)
    p.rot("head", yaw=-24 * up + 4 * sway * (1 - up), pitch=11 * up - 1, roll=-4 * up + 3 * (1 - up) * wave(t, 1.5))
    nod = bump(t, 1.75, 1.88, 2.05) + bump(t, 2.1, 2.24, 2.45)
    p.rot("head", pitch=-8 * nod)
    p.eyes(1 - .97 * ease(t, 1.6, 1.72) * (1 - ease(t, 2.5, 2.65)))
    for s in ("browL", "browR"):
        p.move(s, u=.014 - .004 * nod)
    p.both("brow", roll=8)
    p.both("tache", roll=-17 - 4 * b, yaw=3)
    hand(p, "L", AKIMBO)
    hand(p, "R", SHOW.off(x=.012 * wave(t, .375), u=.018 * b))
    p.rot("handR", roll=9 * wave(t, .75, .25) * (1 - .4 * up), yaw=-10 * up)
    p.move("armR", u=.03)
    show(p, "photo", 1)
    p.move("cam", f=-.01, u=-.008 + .006 * b)
    p.rot("cam", pitch=-7 - 3 * b, roll=2 * sway)
    p.scale("belly", f=1.05, u=1 - .02 * b)


@c.clip("Lose", 3, loop=True)
def lose(t, p):
    """The hat has been dismissed. Face in hands; at 2.2 s the ground is blamed as well."""
    up = keys(t, (1.62, 0), (1.95, 1), (2.42, 1), (2.85, 0))          # comes up for air and an accusation
    sob = (1 - up) * abs(math.sin(2 * math.pi * t / 1.2)) ** 1.5
    shake = (1 - up) * wave(t, 1.0) * (1 - ease(t, 1.3, 1.6) + ease(t, 2.9, 3))
    p.rot("hips", pitch=-5)
    p.rot("spine", pitch=-9 * (1 - .6 * up))
    p.rot("chest", pitch=-16 * (1 - .7 * up) + 2 * sob, yaw=3 * shake)
    p.rot("neck", pitch=-15 + 8 * up)
    p.rot("head", pitch=-21 + 10 * up, yaw=12 * shake + 9 * up)
    p.move("hips", u=-.05 + .025 * up, f=-.02)
    for a in ("armL", "armR"):
        p.move(a, u=.02 + .018 * sob)
    hand(p, "L", (FACE, 1 - up), (FIST, up))
    hand(p, "R", (FACE.other(), 1 - up), (FIST.other(), up))
    # the stamp
    lift = keys(t, (1.9, 0), (2.1, 1), (2.2, 0, "fall"))
    hit = bump(t, 2.19, 2.24, 2.45)
    p.foot("R", u=.17 * lift, f=.07 * lift)
    p.rot("footR", pitch=-12 * lift)
    p.move("hips", u=-.03 * hit, x=.03 * lift)
    p.rot("chest", pitch=-5 * hit)
    p.rot("cam", pitch=-16 * (1 - up) + 8 * hit)
    p.move("cam", u=-.02, f=-.005)
    p.both("tache", roll=6)
    squint(p, .7 * up)
    p.eyes(1 - (1 - up))
    # the hat, where he threw it
    hop = keys(t, (2.2, 0), (2.3, 1, "out"), (2.42, 0, "in"), (2.47, .25, "out"), (2.53, 0, "in"))
    h = c.head[c.idx["hat"]]
    pin(p, "hat", turned(V(h), yaw=35, pitch=2 + 9 * hop, roll=-3 + 7 * hop, x=.33, f=.52, u=.112 - h[2] + .07 * hop))


def feet():
    """Proof that the boots stay where they are put: how fast the lowest sole point slips, in mm per frame."""
    for key, g in c.gaits.items():
        name = key[0].upper() + key[1:]
        D, rate = c.bake(name), c.clips[name]["rate"]
        for s in "LR":
            i = c.idx["foot" + s]
            S = SOLE[s] + c.tail[c.idx["shin" + s]]
            X = np.stack([S @ d[i, :3, :3].T + d[i, :3, 3] for d in D])
            slip, n = [], 0
            for a, b in zip(X, X[1:]):
                j = a[:, 2].argmin()
                if a[j, 2] < .004 and b[j, 2] < .006:
                    slip.append(abs((b[j, 1] - a[j, 1]) * rate - g.speed))
                    n += 1
            print(f"  {name} {s}: {g.speed:.2f} m/s, {n}/{len(D) - 1} frames down, slip mean {np.mean(slip):.3f} max {max(slip):.3f} m/s, lowest {X[..., 2].min() * 1000:+.1f} mm")
    for s in "LR":
        print(f"  arm{s}: wrist targets beyond reach by at most {max(c.limbs['arm' + s].short, 0) * 1000:.0f} mm")


if "close" in sys.argv:                                     # close out.png [clip] [time] [views] [x,f,u,size] [px]
    a = sys.argv[sys.argv.index("close") + 1:] + [""] * 6
    lib._clear()
    at = [float(x) for x in (a[4] or "0,.05,.9,2").split(",")]
    c.look(a[0], clip=a[1] or "Idle", t=float(a[2] or 0), views=(a[3] or "front,three,side").split(","), px=int(a[5] or 620), focus=(tuple(at[:3]), at[3]))
elif __name__ == "__main__":
    main(c)
    if "check" in sys.argv or "build" in sys.argv:
        feet()
