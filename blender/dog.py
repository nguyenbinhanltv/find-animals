"""The dog. Lean, tan, employed, delighted. See lib.py for how this file works, goat.py for a colleague who is none of these.
blender -b --factory-startup --python blender/dog.py -- build | look out.png | sheet outdir [Clip,Clip] | check
fox.py borrows the small parts (paw, ear) and a few habits from here, so nothing runs on import."""
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mathutils.bvhtree import BVHTree  # noqa: E402
from lib import *  # noqa: E402,F403
from lib import Crisp, V, _Glb, _cut, _loft, _outward, _rot  # noqa: E402

c = Character("dog", tris=2370, voxel=0.0095, coats=4, joint=0.06, edge=0.02, wonk=0.003, shut=.15)

c.bones(
    ("root", None, (0, 0, 0), (0, .2, 0)),
    ("body", "root", (0, -.06, .45), (0, .2, .45)),
    ("belly", "body", (0, -.08, .45), (0, .1, .45)),
    ("hips", "body", (0, -.12, .46), (0, -.34, .46)),
    ("neck", "body", (0, .19, .53), (0, .29, .615)),
    ("head", "neck", (0, .29, .615), (0, .5, .6)),
    ("headLidL", "head", (.05, .43, .648), (.05, .43, .69)),
    ("jaw", "head", (0, .375, .585), (0, .51, .572)),
    ("jawTongue", "jaw", (0, .43, .583), (0, .51, .583)),
    ("tail", "hips", (0, -.345, .585), (0, -.405, .665)),
    ("tailMid", "tail", (0, -.405, .665), (0, -.37, .76)),
    ("tailTip", "tailMid", (0, -.37, .76), (0, -.265, .735)),
    ("eyeL", "head", (.05, .43, .638), (.05, .43, .67)),
    ("earL", "head", (.07, .318, .7), (.104, .31, .825)),
    ("legFL", "body", (.104, .19, .4), (.108, .152, .21)),
    ("shinFL", "legFL", (.108, .152, .21), (.108, .182, .045)),
    ("footFL", "shinFL", (.108, .182, .045), (.108, .25, .045)),
    ("legBL", "hips", (.1, -.25, .41), (.108, -.325, .2)),
    ("shinBL", "legBL", (.108, -.325, .2), (.108, -.29, .045)),
    ("footBL", "shinBL", (.108, -.29, .045), (.108, -.22, .045)),
)

#        village tan  black & tan  white      brindle
COAT = ["#C98D48", "#37302D", "#EDE3CE", "#8A5B35"]
LEG = ["#CF9A58", "#37302D", "#E9DDC6", "#82552F"]
FACE = ["#CC914C", "#37302D", "#EFE6D3", "#865832"]
TAIL = ["#C98D48", "#37302D", "#EDE3CE", "#7C5030"]
PALE = ["#E9CFA0", "#C4823F", "#F3EBDA", "#EBDCC0"]
LID = ["#C0843F", "#C98643", "#E9DDC6", "#6E4728"]
EARIN = ["#8F5F43", "#7C5648", "#C99283", "#6B4433"]
DARK = ["#4B382E", "#37302D", "#6A4430", "#30261F"]
NOSE = "#2A2120"

# Trunk: deep chest, waist, no fat. Somebody here has to do the running.
c.soft(
    ball("belly", (0, -.06, .47), (.165, .25, .155), COAT, detail=.9),
    ball("body", (0, .13, .435), (.178, .178, .193), COAT, k=.1),
    ball("hips", (0, -.25, .475), (.162, .145, .15), COAT, k=.1),
    ball("body", (0, .255, .46), (.1, .07, .115), COAT, k=.07),
    cone({"body": .45, "neck": .55}, (0, .185, .525), (0, .265, .615), .114, .088, COAT, k=.055, joint=.08),
    # head: a wedge somebody took trouble over
    ball("head", (0, .33, .637), (.113, .102, .096), FACE, k=.035, detail=1.8),
    cone("head", (0, .405, .607), (0, .505, .592), .057, .037, FACE, k=.035, detail=2.4, tag="muzzle"),
    # tail: a question mark that has already been answered
    cone("tail", (0, -.34, .58), (0, -.4, .645), .034, .038, TAIL, k=.03, joint=.05, detail=2.3, tag="tail"),
    cone("tailMid", (0, -.4, .645), (0, -.413, .712), .038, .044, TAIL, k=.02, joint=.05, detail=2.5, tag="tail"),
    cone("tailMid", (0, -.413, .712), (0, -.372, .765), .044, .046, TAIL, k=.02, joint=.05, detail=2.5, tag="tail"),
    cone("tailTip", (0, -.372, .765), (0, -.305, .768), .046, .038, TAIL, k=.02, joint=.05, detail=2.5, tag="tail"),
    cone("tailTip", (0, -.305, .768), (0, -.256, .722), .038, .016, PALE, k=.02, joint=.05, detail=2.6, tag="tail"),
)
c.soft(*mirror(
    ball("head", (.064, .36, .598), (.055, .066, .05), FACE, k=.035, detail=1.6, tag="cheek"),
    ball("head", (.045, .405, .668), (.036, .034, .02), FACE, rot=(-28, -10, 14), k=.03, detail=2, tag="brow"),
    # forelegs: elbows back, so that they can be put down flat when there is something to bow to
    ball("legFL", (.104, .165, .42), (.084, .1, .135), COAT, k=.07),
    cone("legFL", (.105, .168, .35), (.108, .154, .215), .064, .047, COAT, k=.05),
    cone("shinFL", (.108, .153, .205), (.108, .18, .05), .045, .034, LEG, k=.03, joint=.05),
    # hind legs: springs
    ball("legBL", (.1, -.25, .43), (.086, .125, .145), COAT, k=.07),
    cone("legBL", (.102, -.262, .345), (.108, -.318, .21), .074, .045, COAT, k=.05),
    cone("shinBL", (.108, -.322, .2), (.108, -.29, .05), .042, .033, LEG, k=.03, joint=.05),
))
# The jaw is its own shell. It closes cleanly, also around things that belong to other people.
c.soft(
    cone("jaw", (0, .385, .57), (0, .486, .561), .05, .0325, FACE, flat=((0, 0, 1), .55), group="jaw", detail=3.4, tag="jaw"),
)


def front(c, x, u):
    """How far forward the face reaches at (x, u). Eyes go there."""
    f = np.linspace(.7, .2, 1001)
    return float(f[np.argmax(c._field([q for q in c.parts if q.group == "skin"], V(np.stack((f * 0 + x, f, f * 0 + u), 1))) < 0)])


def paw(bone, x, f, col, size=1.0, tag="paw"):
    """Three toes, no claws worth mentioning. Flat underneath."""
    half = [(0, .066), (.0165, .052), (.034, .056), (.047, .022), (.042, -.02), (.02, -.042)]
    ring = half + [(-a, b) for a, b in reversed(half[1:])]
    toe = [1.12, .74, 1.05, .9, .9, .9]
    toe += toe[:0:-1]
    rows = [[(a * .92, -b * .93, 0) for a, b in ring], [(a, -b, .021 * k) for (a, b), k in zip(ring, toe)],
            [(a * .64, -b * .6 + .002, .05) for a, b in ring]]
    v, faces = _loft(rows, (True, False))
    v = v * size + V((x, f, 0))
    return Crisp(bone, v, _outward(v - v.mean(0), faces), col, sharp=60, tag=tag)


def ear(bone, at, w, h, cup, col, rot, lean=0.0, tag="ear"):
    """A pricked leaf with a hollow front: w half width, h height, cup depth of the hollow."""
    rows = []
    for k, s in ((-.12, .92), (.3, 1), (.7, .62)):
        z, y = h * k, lean * h * k * k
        rows.append([(w * s, -y, z), (w * .05 * s, cup * s - y, z), (-w * s, -y, z), (-w * .6 * s, w * .62 * s - y, z), (w * .6 * s, w * .62 * s - y, z)])
    rows.append([(w * -.12, -lean * h, h)])
    v, faces = _loft(rows, (False, False))
    v = v @ _rot(*rot).T + V(at)
    return Crisp(bone, v, _outward(v - v.mean(0), faces), col, sharp=48, tag=tag)


EYE = (.05, front(c, .05, .643), .643)
c.crisp(
    sphere("head", (0, .537, .607), (.025, .02, .019), NOSE, rot=(-12, 0, 0), seg=8, rings=5, raw=True, tag="nose"),
    tube("jawTongue", [(0, .41, .587), (0, .455, .584), (0, .482, .581), (0, .497, .579)], [.019, .022, .02, .011], "#C9736A", seg=6, flat=.26, sharp=80, tag="tongue"),
)
c.crisp(*mirror(
    sphere("eyeL", (EYE[0], EYE[1] - .0025, EYE[2]), (.014, .0115, .0165), "#1B1513", rot=(0, 26, 0), seg=8, rings=5, raw=True, tag="eye"),
    dome("headLidL", (EYE[0], EYE[1] - .01, EYE[2] + .0065), (.024, .0235, .0165), LID, rot=(-4, 26, -7), seg=8, rings=3, tag="lid"),
    ear("earL", (.07, .318, .695), .057, .132, .024, FACE, (-4, 36, 15)),
    paw("footFL", .108, .187, LEG),
    paw("footBL", .108, -.283, LEG),
))



def strokes(c, rows, tint, cut, lift=.003):
    """Tapered brush strokes that hang over the flanks like saddle straps, 8 triangles each. rows: (f, angle from the spine, to
    angle, half width, slant, side). They are laid onto the finished skin and take colour, normal and weights from the spot
    below, so nobody sees them unless tint(coat, colour below) says so. `cut`: the stencil edge they must not smear over."""
    build, paint, seen = c.build, c._paint, {}

    def spy(v, coat, col):
        seen["v"] = v
        return paint(v, coat, col)

    def laid():
        if c.built:
            return c
        c._paint = spy
        c.tris -= 8 * len(rows) + 40
        build()
        M, N, F = c.P, c.N, c.F
        W = np.zeros((len(M), len(c.names)))
        np.add.at(W, (np.arange(len(M))[:, None], c.J), c.W)
        tree = BVHTree.FromPolygons(M.tolist(), F.tolist())
        side = seen["v"].inside(cut)[F].all(1)
        spot = np.unique(np.round(M, 5), axis=0, return_inverse=True)[1].ravel()[F]
        rim = {}
        for i, f in enumerate(spot.tolist()):
            for k in range(3):
                rim.setdefault(tuple(sorted((f[k], f[(k + 1) % 3]))), []).append((i, k))
        rim = [e[0] for e in rim.values() if len({bool(side[i]) for i, _ in e}) > 1]
        A, B = np.array([M[F[i, k]] for i, k in rim]), np.array([M[F[i, (k + 1) % 3]] for i, k in rim])

        def drop(P, D):
            """Rays from P + 3 cm along D back to the skin: points, faces, weights of the three corners."""
            out = []
            for q, d in zip(P, D):
                hit, _, i, _ = tree.ray_cast((q + d * .03).tolist(), (-d).tolist(), .08)
                hit, i = (hit, i) if hit else tree.find_nearest(q.tolist())[::2]
                a, b, e = M[F[i]]
                x = np.linalg.lstsq(np.stack((b - a, e - a), 1), np.array(hit) - a, rcond=None)[0].clip(0, 1)
                out.append((np.array(hit), i, np.array((1 - x.sum(), *x))))
            return tuple(np.array(x) for x in zip(*out))
        ps = [q for q in c.parts if q.group == "skin"]
        bary = np.array([(a, b, 4 - a - b) for a in range(5) for b in range(5 - a)]) / 4
        for f, a, b, w, slant, flank in rows:
            k = np.array([0, .16, .16, .37, .37, .58, .58, .79, .79, 1])
            s = np.array([0, -.75, .75, -1, 1, -.95, .95, -.6, .6, 0]) * w
            th = np.radians(a + (b - a) * k)
            d = np.stack((np.sin(th) * flank, th * 0, np.cos(th)), 1)
            o = V(np.stack((th * 0, f + slant * k + s, th * 0 + .47), 1))
            lo, hi = np.zeros(len(k)), np.full(len(k), .3)
            for _ in range(22):
                m = (lo + hi) / 2
                inn = c._field(ps, o + d * m[:, None]) < 0
                lo, hi = np.where(inn, m, lo), np.where(inn, hi, m)
            P, i, _ = drop(o + d * lo[:, None], d)
            T = np.array([(0, 1, 2), (1, 3, 4), (1, 4, 2), (3, 5, 6), (3, 6, 4), (5, 7, 8), (5, 8, 6), (7, 9, 8)])
            if float(np.cross(P[1] - P[0], P[2] - P[0]) @ d[0]) < 0:
                T = T[:, ::-1]
            inn = np.zeros(len(T), bool)
            if side[i].any() and not side[i].all():
                t = (((P[:, None] - A) * (B - A)).sum(2) / ((B - A) ** 2).sum(1)).clip(0, 1)
                g = np.linalg.norm(P[:, None] - A - (B - A) * t[..., None], axis=2).min(1) * np.where(side[i], 1, -1)
                P, T, inn, _ = _cut(P, T, g)
            D = c._normal(ps, P)
            base, i, x = drop(P, D)
            n_ = np.einsum("nk,nkx->nx", x, N[F[i]])
            n_ /= np.linalg.norm(n_, axis=1, keepdims=True)
            Q = base + n_ * lift
            for _ in range(6):                              # and over the ridges between the corners
                up = np.zeros(len(Q))
                for y in bary:
                    r, m = np.einsum("k,tkx->tx", y, Q[T]), np.einsum("k,tkx->tx", y, n_[T])
                    need = np.maximum(lift * .8 - ((r - drop(r, m)[0]) * m).sum(1), 0)
                    for j in range(3):
                        np.maximum.at(up, T[:, j], need * (y[j] > .1))
                Q = Q + n_ * (up * .7)[:, None]
            for part in (False, True):
                if not (inn == part).any():
                    continue
                ids, t = np.unique(T[inn == part], return_inverse=True)
                q, n, t = Q[ids], n_[ids], t.reshape(-1, 3)
                mid = np.array([P[ids][t[(t == j).any(1)][0]].mean(0) for j in range(len(ids))])
                _, i, x = drop(P[ids], D[ids])
                for k in (.05, .1, .2, .4, .7, 1):             # on the edge: ask further inside, not across the border
                    bad = side[i] != part
                    if bad.any():
                        _, i[bad], x[bad] = drop((P[ids] + (mid - P[ids]) * k)[bad], D[ids][bad])
                wt, col = (np.einsum("nk,nk...->n...", x, K[F[i]]) for K in (W, c.C.transpose(1, 0, 2)))
                top = np.argsort(-wt, 1, kind="stable")[:, :4]
                wt = np.take_along_axis(wt, top, 1)
                c.F = np.concatenate((c.F, t + len(c.P)))
                c.P, c.N, c.J, c.W = (np.concatenate(z) for z in ((c.P, q), (c.N, n), (c.J, top), (c.W, wt / wt.sum(1, keepdims=True))))
                c.C = np.concatenate((c.C, np.stack([np.clip(tint(j, col[:, j]), 0, 1) for j in range(c.coats)])), 1)
        return c
    c.build = laid


# Patches of the white coat: centre (x, f, u), radius. One over the eye, like the one in every story.
SPOTS = [((.1, .39, .68), .1), ((-.16, .03, .58), .15), ((.13, -.24, .56), .135), ((-.06, -.39, .6), .07), ((.16, .1, .36), .07)]


@c.stencil("patch")
def patch(v):
    n = v.noise(.13, 3) - .5
    return np.max([r * (1 + n * .6) - np.linalg.norm(v.pos - p, axis=1) for p, r in SPOTS], 0)


@c.stencil("mouth")
def mouth(v):
    """Where jaw and muzzle overlap, and a lip line 2 mm wide. The roof looks down, the floor looks up, nothing else is mouth."""
    jaw = v.tag("jaw")
    return np.minimum.reduce([.002 - v.other, np.where(jaw, 1, (v.f - .405) * .5), (v.nrm[:, 2] * np.where(jaw, 1, -1) - .12) * .03])


@c.stencil("under")
def under(v):
    """Bib between the forelegs, then along the belly, then out of sight."""
    return (.35 + 1.2 * np.maximum(v.f - .12, 0) - 1.3 * np.maximum(np.abs(v.x) - .09, 0) * (v.f > .1) - 1.1 * np.maximum(-.1 - v.f, 0)
            + (v.noise(.12, 3) - .5) * .05 - v.u)


c.stencil("sock", lambda v: .125 + .06 * (v.f > 0) + (v.noise(.06, 5) - .5) * .04 - v.u)
c.stencil("mask", lambda v: np.minimum(v.f - .435 - 1.2 * np.maximum(v.u - .6, 0) + .5 * np.maximum(.59 - v.u, 0) - .25 * np.abs(v.x), (v.u - .5) * .5))


@c.paint
def paint(v, coat, col):
    """Markings that follow the animal instead of a part."""
    def put(mask, name):
        m = np.clip(mask * np.ones(len(v.x)), 0, 1)[:, None]
        col[:] = col * (1 - m) + np.array(rgb(name)) * m
    fur = ~(v.tag("eye") | v.tag("nose") | v.tag("tongue"))
    skin = fur & ~v.tag("lid") & ~v.tag("ear")
    ear_, paw_, tail = v.tag("ear"), v.tag("paw"), v.tag("tail")
    under = v.inside("under") & skin & (v.f < .36) & ~tail & ~paw_
    hollow = ear_ & (v.nrm[:, 1] > .45)
    if coat == 0:
        put(under * np.clip((v.u - .17) / .08, 0, 1), PALE[0])
        put(v.inside("mask") & skin, DARK[0])
        put(tail * np.clip(-v.nrm[:, 2] * 1.4, 0, 1) * .8, PALE[0])
    if coat == 1:
        put((v.inside("sock") | paw_) & skin, PALE[1])
        put(under * np.clip((v.f - .2) / .05, 0, 1) * np.clip((v.u - .37) / .05, 0, 1), PALE[1])
        put(v.inside("mask") & skin & (v.u < .615), PALE[1])
    if coat == 2:
        put(v.inside("patch") & skin, DARK[2])
        put((ear_ | v.tag("lid")) & (v.x > 0), DARK[2])
    if coat == 3:
        put(under & (v.f > .17), PALE[3])
        put((v.inside("sock") | paw_) & skin, PALE[3])
        put(v.inside("mask") & skin, DARK[3])
    put(hollow * .9, EARIN[coat])
    mouth = v.inside("mouth") & fur
    put(mouth, "#4A2420")
    return col


BARS = [(-.35, 30, 96, .017, -.045), (-.3, 15, 62, .013, -.03), (-.262, 34, 122, .02, -.03), (-.205, 14, 84, .013, -.01), (-.16, 40, 100, .015, .005),
        (-.115, 17, 112, .02, .01), (-.055, 15, 66, .013, .015), (-.01, 26, 90, .016, .03), (.035, 15, 110, .019, .03), (.085, 18, 62, .013, .03),
        (.135, 30, 104, .017, .045)]
strokes(c, [(f + .012 * (side < 0), a, b, w, sl, side) for side in (1, -1) for f, a, b, w, sl in BARS],
        lambda coat, col: col * np.array(rgb(DARK[3])) / np.array(rgb(COAT[3])) if coat == 3 else col, cut="patch")


def _sealed(decimate):
    """The collapse may drag spine vertices a hair off the mirror plane, which opens a slit when lib.py joins the halves."""
    def run(pts, quads, parts, budget, half):
        P, F = decimate(pts, quads, parts, budget, half)
        if half:
            E, n = np.unique(np.sort(np.concatenate((F[:, :2], F[:, 1:], F[:, ::2])), 1), axis=0, return_counts=True)
            P[np.unique(E[n == 1]), 0] = 0
        return P, F
    return run


c._decimate = _sealed(c._decimate)

for leg in ("FL", "FR", "BL", "BR"):
    c.limb(leg, "leg" + leg, "shin" + leg, foot="foot" + leg)
c.jiggle("earL", stiff=420, damp=16, limit=22)
c.jiggle("tailMid", stiff=420, damp=15, limit=40)
c.jiggle("tailTip", stiff=300, damp=11, limit=40)


# ---------------------------------------------------------------- acting
LEGS = ("FL", "FR", "BL", "BR")


@c.stance
def stance(p):
    """Reporting for duty."""
    p.rot("neck", pitch=4)
    p.rot("head", pitch=-2)


def breathe(p, t, period, depth=.014):
    k = wave(t, period)
    p.scale("belly", x=1 + depth * k, u=1 + depth * k)


def wag(p, s, amp=20.0, hips=0.0):
    """One swing of the department of morale, s = -1..1. The curl follows on its springs; hips > 0 and the back half joins in."""
    p.rot("tail", roll=amp * s, yaw=-.3 * amp * s)
    if hips:
        p.rot("hips", yaw=hips * s, roll=.5 * hips * s)
        p.rot("body", yaw=-.35 * hips * s)
        p.rot("neck", yaw=.35 * hips * s)


def pant(p, t, k, out=.03):
    """Mouth open, tongue out, five breaths a second. k = how much."""
    b = wave(t, .2)
    p.rot("jaw", pitch=-(17 + 4 * b) * k)
    p.move("jawTongue", f=(out + .004 * b) * k, u=.007 * k)
    p.rot("jawTongue", pitch=-(13 + 5 * b) * k)
    p.scale("belly", x=1 + .014 * b * k, u=1 + .014 * b * k)
    p.rot("head", pitch=.8 * b * k)


def brows(p, k):
    """Up: attentive. There is no down."""
    for s in "LR":
        p.move("headLid" + s, u=.007 * k, f=-.003 * k)


def flick(t, at, size=1.0):
    return size * (bump(t, at, at + .07, at + .16) + .6 * bump(t, at + .17, at + .24, at + .34))


def each(p, legs=LEGS, out=0.0, **kw):
    for leg in legs:
        p.foot(leg, x=out if leg[1] == "L" else -out, **kw)


@c.clip("Idle", 6, loop=True, rate=20)
def idle(t, p):
    breathe(p, t, 3)
    p.blink(t, .45, 2.35, 5.3, 5.6, speed=.8)
    # something moved. Head to one side: is it work?
    look = keys(t, (.7, 0), (.98, 1, "back"), (2.0, 1), (2.35, 0))
    tilt = keys(t, (1.3, 0), (1.5, 1, "back"), (2.0, 1), (2.3, 0))
    p.rot("neck", yaw=17 * look, pitch=3 * look)
    p.rot("head", yaw=21 * look, roll=17 * tilt, pitch=2 * look)
    brows(p, look)
    # somebody looked back. This is the best day so far, like all the others
    joy = ease(t, 2.75, 3.0) * (1 - ease(t, 4.95, 5.06))
    up = ease(t, 2.6, 2.95) * (1 - ease(t, 5.0, 5.4))
    p.rot("neck", pitch=5 * up)
    p.rot("head", pitch=6 * up, yaw=-7 * up)
    pant(p, t, joy)
    brows(p, .8 * up)
    # and the face is back in order. The tail has not been told
    p.rot("head", pitch=-4 * bump(t, 4.97, 5.1, 5.3))
    wag(p, math.sin(2 * math.pi * (1.5 * t + 4 * keys(t, (2.7, 0), (4.9, 1, "lin")))), 15 + 14 * up, 1.5 + 4.5 * up)
    lean = keys(t, (.5, 0), (1.1, 1), (2.3, 1), (2.9, -.6), (5.0, -.6), (5.8, 0))
    p.move("body", x=.009 * lean, u=-.003 * abs(lean))
    p.rot("body", roll=1.1 * lean)
    p.rot("earR", yaw=34 * flick(t, 1.15), roll=12 * flick(t, 1.15))
    p.rot("earL", yaw=-30 * flick(t, 5.45), roll=-10 * flick(t, 5.45))


WALK = c.gait("walk", period=11 / 30, stride=1.7 * 6 / 30, duty=6 / 11)


@c.clip("Walk", 11 / 30, loop=True, rate=60)
def walk(t, p):
    """A trot, because there are things to do. Diagonal pairs, head level, tail conducting."""
    T = WALK.period
    for leg, ph in (("FL", 0), ("BR", .035), ("FR", .5), ("BL", .535)):
        front = leg[0] == "F"
        WALK.step(p, t, leg, ph, lift=.075 if front else .062, f=.006 if front else .012, x=-.02 if leg[1] == "L" else .02, toe=-42 if front else -34)
    p.move("body", u=-.03 + .012 * wave(t, T / 2, .2), x=.006 * wave(t, T, .0))
    p.rot("body", pitch=1.2 * wave(t, T / 2, .45), roll=1.8 * wave(t, T, .0), yaw=-2.4 * wave(t, T, .25))
    p.rot("hips", yaw=4.5 * wave(t, T, .25), roll=-2.5 * wave(t, T, .0))
    p.rot("neck", pitch=3 - 2.2 * wave(t, T / 2, .1), yaw=1.2 * wave(t, T, .25), roll=-1.4 * wave(t, T, .0))
    p.rot("head", pitch=-1 + 1.6 * wave(t, T / 2, .05), yaw=.8 * wave(t, T, .25))
    wag(p, wave(t, T, .1), 22)
    p.eyes(.95)


RUN = c.gait("run", period=12 / 30, stride=5.0 * 2 / 30, duty=2 / 12)


@c.clip("Run", 12 / 30, loop=True, rate=60)
def run(t, p):
    """Folds, unfolds, and would like everybody to see it. Hinds, a long float, fores, a short one."""
    T = RUN.period
    for leg, ph in (("BL", 0), ("BR", 1 / 12), ("FL", 6 / 12), ("FR", 7 / 12)):
        front = leg[0] == "F"
        RUN.step(p, t, leg, ph, lift=.135 if front else .125, f=.02 if front else -.0, x=-.03 if leg[1] == "L" else .03, toe=-60 if front else -50, peak=.5)
    a = 2 * math.pi * (t - .05) / T
    stretch = math.sin(a - .25)                              # +1 in the long float, -1 when folded up
    p.move("body", u=-.018 - .042 * math.cos(2 * a), f=.02 * wave(t, T, .1))
    p.rot("body", pitch=9 * math.cos(a))
    p.rot("hips", pitch=4 - 15 * stretch)
    p.scale("belly", f=1 + .05 * stretch, u=1 - .03 * stretch)
    p.rot("neck", pitch=-15 - 8 * math.cos(a - .5) + 3 * stretch)
    p.rot("head", pitch=13 - 1.5 * math.cos(a - .9))
    p.rot("jaw", pitch=-17 - 4 * math.cos(2 * a - 1))
    p.move("jawTongue", f=.036, x=.008, u=.004)
    p.rot("jawTongue", yaw=16 + 8 * math.sin(a), pitch=-8 + 15 * math.cos(2 * a - 2))
    p.both("ear", yaw=30, roll=8, pitch=14)
    p.rot("tail", pitch=26 + 9 * math.cos(a - 1.2), roll=10 * math.sin(a))
    p.rot("tailMid", pitch=20 + 9 * math.cos(a - 2))
    p.rot("tailTip", pitch=18 + 12 * math.cos(a - 2.8))
    brows(p, .5)


@c.clip("Act1", 1.7)
def eat(t, p):
    """Was that food? It was food. Gone at 1.0 s; the rest is a report to the nose."""
    down = keys(t, (.02, 0), (.1, -.1), (.33, 1), (.8, 1), (.97, -.12, "out"), (1.15, 0))
    d = max(down, 0)
    p.rot("body", pitch=-19 * down)
    p.move("body", u=-.085 * d, f=.0 * d)
    p.rot("neck", pitch=-70 * down)
    p.move("neck", f=.015 * d, u=-.02 * d)
    p.rot("head", pitch=33 * down)
    each(p, ("FL", "FR"), out=.03 * d, f=.05 * d)
    # gobbling: three bites, no chewing, no regrets
    for i, a in enumerate((.3, .47, .64)):
        k = bump(t, a, a + .06, a + .15)
        p.rot("jaw", pitch=-24 * k)
        p.rot("head", pitch=9 * k, yaw=(-9, 8, -5)[i] * bump(t, a + .03, a + .1, a + .17))
        p.move("neck", f=.012 * k)
    # up, over the back of the tongue, down
    s = bump(t, .84, .98, 1.16)
    p.rot("neck", pitch=10 * s)
    p.rot("head", pitch=16 * s)
    p.rot("jaw", pitch=-15 * bump(t, .84, .91, .99))
    p.blink(t, .93, speed=.8)
    # the lips are also food, if you think about it
    lick = bump(t, 1.08, 1.2, 1.36)
    p.rot("jaw", pitch=-13 * lick)
    p.move("jawTongue", f=.052 * lick, u=.014 * lick, x=.012 * lick * wave(t - 1.08, .28))
    p.rot("jawTongue", pitch=26 * lick)
    p.rot("head", pitch=3 * lick, roll=5 * lick)
    brows(p, ease(t, .95, 1.05) * (1 - ease(t, 1.4, 1.65)))
    busy = ease(t, .05, .2) * (1 - ease(t, 1.35, 1.65))
    wag(p, wave(t, .25), 28 * busy, 6 * busy)
    p.both("ear", yaw=16 * d, roll=6 * d)


@c.clip("Act2", 1.6)
def bow(t, p):
    """Front half: at your service. Back half: everything else. Peak at 0.8 s."""
    k = keys(t, (.02, 0), (.1, -.2), (.33, 1.07), (.42, 1), (.86, 1), (1.05, -.14, "out"), (1.18, 0))
    d = max(k, 0)
    p.rot("body", pitch=-25 * k)
    p.move("body", u=-.078 * d, f=-.055 * d)
    each(p, ("FL", "FR"), out=.022 * d, f=.15 * d)
    each(p, ("BL", "BR"), out=.014 * d, f=-.02 * d)
    p.rot("neck", pitch=27 * k)
    p.rot("head", pitch=3 * k)
    # two small bounces on the elbows: well?
    b = bump(t, .5, .57, .66) + bump(t, .66, .74, .84)
    p.move("body", u=.02 * b)
    p.rot("body", pitch=3 * b)
    p.rot("head", roll=11 * keys(t, (.42, 0), (.56, 1, "back"), (.66, 1), (.78, -1, "back"), (.9, -1), (1.05, 0)))
    joy = ease(t, .3, .42) * (1 - ease(t, 1.26, 1.36))
    pant(p, t, joy)
    brows(p, joy)
    w = ease(t, .3, .5) * (1 - ease(t, 1.25, 1.58))
    s = wave(t - .3, .22)
    wag(p, s, 42 * w, 19 * w)
    p.move("hips", x=.022 * s * w)
    p.both("ear", yaw=-8 * d, roll=-5 * d)
    p.eyes(1 - .25 * joy)


@c.clip("Call", .8)
def bark(t, p):
    """Two barks. The first one is a question, the second one is the answer."""
    one = keys(t, (.0, 0), (.06, -.45), (.13, 1, "out"), (.24, .1), (.32, 0))
    two = keys(t, (.3, 0), (.4, -.55), (.48, 1.25, "out"), (.6, .1), (.72, 0))
    j = one + two
    op = bump(t, .05, .12, .25) + 1.15 * bump(t, .39, .47, .62)
    p.rot("neck", pitch=9 * j)
    p.rot("head", pitch=12 * j)
    p.move("head", f=.02 * j, u=.008 * j)
    p.rot("jaw", pitch=-30 * op)
    p.move("jawTongue", f=.006 * op)
    p.both("ear", yaw=14 * j, roll=-5 * j)
    brows(p, .8 * max(j, 0))
    p.eyes(1 - .3 * op)
    p.move("body", u=.012 * j, f=.014 * j)
    p.rot("body", pitch=3.5 * j)
    each(p, ("FL", "FR"), u=.022 * (bump(t, .07, .13, .21) + 1.2 * bump(t, .41, .48, .57)))
    p.scale("belly", x=1 - .04 * j, u=1 - .035 * j)
    w = ease(t, .0, .1) * (1 - ease(t, .55, .78))
    wag(p, wave(t, .2), 22 * w, 3 * w)


@c.clip("Startle", 8 / 30, still=True)
def startle(t, p):
    """The tail goes under. It has never been seen from this side."""
    k = keys(t, (0, 0), (.1, 1.15, "out"), (.267, 1))
    h = min(k, 1)
    p.move("body", u=-.05 * k, f=-.06 * k)
    p.rot("body", pitch=5 * k)
    p.rot("hips", pitch=9 * k)
    p.rot("neck", pitch=13 * k)
    p.rot("head", pitch=-15 * k, yaw=-5 * k)
    p.rot("jaw", pitch=-8 * k)
    p.both("ear", yaw=44 * k, roll=24 * k, pitch=20 * k)
    p.rot("tail", pitch=112 * k)
    p.rot("tailMid", pitch=26 * k)
    p.rot("tailTip", pitch=14 * k)
    p.eyes(1 + .3 * h)
    brows(p, 1.3 * h)
    hop = bump(t, .0, .06, .13)
    each(p, ("FL", "FR"), out=.03 * h, f=.05 * h, u=.035 * hop)
    each(p, ("BL", "BR"), out=.03 * h, f=.0, u=.03 * hop)


@c.clip("Rest", 5.2, loop=True, rate=20)
def rest(t, p):
    """Off duty, poured out flat. In the dream there is also work, and it is also wonderful."""
    breathe(p, t, 2.6, .045)
    k = wave(t, 2.6)
    p.move("body", u=-.272 + .003 * k)
    p.rot("body", pitch=5 + .4 * k)
    p.free()
    dream = ease(t, 2.5, 2.7) * (1 - ease(t, 3.7, 3.95))
    for s, x in (("L", 1), ("R", -1)):
        kick = 7 * dream * wave(t, .4, .0 if x > 0 else .5)
        p.rot("legF" + s, pitch=67, yaw=14 * x)
        p.rot("shinF" + s, pitch=6 - .5 * kick)
        p.rot("footF" + s, pitch=-74 + kick)
        p.rot("legB" + s, pitch=-62, yaw=-16 * x)
        p.rot("shinB" + s, pitch=-29)
        p.rot("footB" + s, pitch=-68 + 1.6 * kick)
    p.move("neck", f=.05, u=-.115)
    p.rot("neck", pitch=-76 + .8 * k)
    p.rot("head", pitch=66 - 1.2 * k, roll=5)
    p.rot("earR", yaw=30 * flick(t, 2.3), roll=12 * flick(t, 2.3))
    p.rot("earL", yaw=-26 * flick(t, 3.3), roll=-10 * flick(t, 3.3))
    p.both("ear", yaw=20, roll=14)
    p.rot("jaw", pitch=-5 * (bump(t, 2.75, 2.85, 2.98) + bump(t, 3.15, 3.25, 3.4)))
    # the tail is on the ground and still not off the clock
    thump = bump(t, 2.9, 3.0, 3.1) + bump(t, 3.1, 3.2, 3.3) + bump(t, 3.3, 3.42, 3.56) + .6 * bump(t, .6, .72, .86) + .6 * bump(t, .86, .98, 1.14)
    p.rot("tail", pitch=128 - 22 * thump, yaw=-14)
    p.rot("tailMid", pitch=18)
    p.rot("tailTip", pitch=20)
    p.eyes(0)


@c.clip("Stare", 2.6, loop=True, jiggle=.8, rate=20)
def stare(t, p):
    """Body at an angle, face dead on the lens (straight ahead). Nobody in there. The tail says hello."""
    breathe(p, t, 2.6, .008)
    p.rot("body", yaw=-15)
    p.rot("neck", yaw=6, pitch=2)
    p.rot("head", yaw=9, pitch=-5, roll=7 + 1.5 * wave(t, 2.6))
    p.eyes(1.15)
    brows(p, .7)
    p.blink(t, 1.55, speed=.24)
    wag(p, wave(t, 2.6 / 3), 20)


@c.clip("Caught", 1.6, still=True)
def caught(t, p):
    """Gasp, lock, consider it, timber. One last wag for the record."""
    g = keys(t, (0, 0), (.09, 1.12, "out"), (.17, 1))
    each(p, ("FL", "FR"), out=.012 * g, f=.05 * g)
    each(p, ("BL", "BR"), out=.012 * g, f=-.045 * g)
    p.rot("neck", pitch=12 * g)
    p.rot("head", pitch=-1 * g)
    p.rot("jaw", pitch=-25 * g)
    p.both("ear", roll=14 * g, yaw=-10 * g)
    p.rot("tail", pitch=-16 * g)
    p.rot("tailMid", pitch=32 * g)
    p.rot("tailTip", pitch=52 * g)
    p.eyes(1 + .35 * g)
    brows(p, 1.4 * g)
    shiver = (1 if round(t * 30) % 2 else -1) * ease(t, .17, .22) * (1 - ease(t, .5, .6))
    p.move("root", x=.004 * shiver)
    fall = keys(t, (.46, 0), (.66, 7), (.72, 9, "lin"), (1.04, 90, "fall"), (1.12, 83, "out"), (1.2, 90, "in"), (1.25, 88.5, "out"), (1.3, 90, "in"))
    th = math.radians(fall)
    p.rot("root", roll=-fall)
    p.move("root", x=-.16 * (1 - math.cos(th)) + .2 * math.sin(th) ** 2)
    p.rot("earR", roll=34 * ease(fall, 40, 88))
    p.rot("tail", roll=24 * bump(t, 1.34, 1.42, 1.54))
    p.ground()


def thrift():
    """Ten clips of a tail that never stops cost kilobytes. Tracks that say the same thing share one copy in the file."""
    add = _Glb.add

    def once(self, a, kind, target, normalized=False, bounds=False):
        memo, key = self.__dict__.setdefault("memo", {}), (a.tobytes(), a.dtype.str, kind, target, normalized, bounds)
        if key not in memo:
            memo[key] = add(self, a, kind, target, normalized, bounds)
        return memo[key]
    _Glb.add = once


thrift()
seal(c)
if __name__ == "__main__":
    main(c)
