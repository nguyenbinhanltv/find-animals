"""The cat. Owns the farm; everybody else is staff. See lib.py for how this file works, goat.py for somebody who disagrees.
blender -b --factory-startup --python blender/cat.py -- build | look out.png | sheet outdir [Clip,Clip] | check"""
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *  # noqa: E402,F403
from lib import Crisp, V, _Glb, _loft, _outward, _rot  # noqa: E402

c = Character("cat", tris=2740, voxel=0.0065, coats=4, joint=0.045, edge=0.016, wonk=0.0018, shut=.06)

EX, EU = .05, .334                                         # where the eyes are; how far forward is up to the face

c.bones(
    ("root", None, (0, 0, 0), (0, .2, 0)),
    ("body", "root", (0, -.05, .24), (0, .1, .24)),
    ("belly", "body", (0, -.06, .22), (0, .06, .22)),
    ("hips", "body", (0, -.06, .24), (0, -.24, .24)),
    ("chest", "body", (0, -.02, .24), (0, .12, .24)),
    ("neck", "chest", (0, .09, .27), (0, .17, .32)),
    ("head", "neck", (0, .17, .32), (0, .33, .32)),
    ("jaw", "head", (0, .245, .283), (0, .335, .27)),
    ("jawTongue", "jaw", (0, .28, .276), (0, .33, .276)),
    ("eyeL", "head", (EX, .31, EU - .008), (EX, .31, EU + .02)),
    ("headLidL", "head", (EX, .305, EU), (EX, .305, EU + .03)),
    ("earL", "head", (.072, .2, .4), (.098, .195, .49)),
    ("tail", "hips", (0, -.245, .325), (0, -.28, .395)),
    ("tailMid", "tail", (0, -.28, .395), (0, -.28, .485)),
    ("tailTop", "tailMid", (0, -.28, .485), (0, -.28, .57)),
    ("tailTip", "tailTop", (0, -.28, .57), (0, -.28, .66)),
    ("legFL", "chest", (.078, .095, .21), (.083, .045, .125)),
    ("shinFL", "legFL", (.083, .045, .125), (.083, .086, .032)),
    ("footFL", "shinFL", (.083, .086, .032), (.083, .136, .032)),
    ("legBL", "hips", (.078, -.16, .205), (.085, -.232, .115)),
    ("shinBL", "legBL", (.085, -.232, .115), (.085, -.19, .032)),
    ("footBL", "shinBL", (.085, -.19, .032), (.085, -.14, .032)),
)

#        ginger     black      calico     grey
COAT = ["#D2752E", "#332D2D", "#F0E6D4", "#8A9098"]
PALE = ["#F1D5A8", "#332D2D", "#F5EEE0", "#ECE7DD"]
LEG = ["#D57C36", "#332D2D", "#F0E6D4", "#8A9098"]
PAW = ["#EFCF9E", "#3A3332", "#F5EEE0", "#ECE7DD"]
LID = ["#C4682A", "#3F3836", "#E9DDC8", "#7B8189"]
TAIL = ["#D2752E", "#332D2D", "#2F2A29", "#8A9098"]
DARK = ["#8F4218", "#332D2D", "#35302E", "#6A7079"]
RUST = "#CB7430"
EARIN = ["#D99A80", "#7A5A54", "#DDA295", "#B8958F"]
NOSE = ["#C47061", "#1D1817", "#CC8276", "#6B4E4D"]
IRIS = ["#C8A935", "#E3B52F", "#A9AE4B", "#DDA436"]
INK, DEEP = "#171211", "#3E1A18"

# Trunk: well fed, by several households. The pouch underneath is an investment.
c.soft(
    ball("belly", (0, -.05, .228), (.148, .18, .128), COAT, detail=.75),
    ball("hips", (0, -.16, .236), (.14, .125, .13), COAT, k=.07, detail=.9),
    ball("chest", (0, .07, .234), (.136, .122, .128), COAT, k=.07, detail=1.1),
    cone("belly", (0, -.15, .308), (0, .05, .312), .05, .05, COAT, k=.06),
    ball("belly", (0, -.075, .128), (.085, .105, .042), PALE, k=.05, tag="pouch"),
    ball("chest", (0, .15, .215), (.075, .05, .085), PALE, k=.05, tag="bib"),
    cone({"chest": .4, "neck": .6}, (0, .1, .27), (0, .17, .32), .105, .1, COAT, k=.05, joint=.06),
    # head: a full moon with opinions
    ball("head", (0, .212, .328), (.129, .117, .108), COAT, k=.03, detail=1.6, tag="face"),
    ball("head", (0, .262, .372), (.07, .05, .045), COAT, k=.05, detail=1.6, tag="face"),
    cone("head", (0, .285, .3), (0, .325, .299), .036, .026, PALE, k=.03, detail=3, tag="muzzle"),
    # tail: modelled at attention, everything else is acting
    cone("tail", (0, -.24, .318), (0, -.278, .39), .03, .026, TAIL, k=.03, joint=.035, detail=1.2, tag="tail"),
    cone("tailMid", (0, -.28, .395), (0, -.28, .485), .025, .0255, TAIL, k=.015, joint=.045, detail=1.2, tag="tail"),
    cone("tailTop", (0, -.28, .485), (0, -.28, .57), .0255, .025, TAIL, k=.015, joint=.045, detail=1.2, tag="tail"),
    cone("tailTip", (0, -.28, .57), (0, -.28, .632), .025, .0165, TAIL, k=.015, joint=.045, detail=1.2, tag="tail"),
)
c.soft(*mirror(
    ball("head", (.07, .238, .284), (.063, .062, .054), COAT, k=.035, detail=1.5, tag="cheek"),
    ball("head", (.02, .33, .29), (.0265, .024, .0205), PALE, k=.012, detail=3, tag="muzzle"),
    ball("legFL", (.08, .085, .2), (.058, .07, .085), COAT, k=.05),
    cone("legFL", (.082, .08, .16), (.083, .07, .11), .046, .035, LEG, k=.03),
    cone("shinFL", (.083, .07, .105), (.083, .084, .034), .0335, .027, LEG, k=.02, joint=.035),
    ball("legBL", (.08, -.165, .2), (.066, .095, .1), COAT, k=.05),
    cone("legBL", (.083, -.185, .15), (.085, -.226, .11), .048, .034, LEG, k=.03),
    cone("shinBL", (.085, -.228, .105), (.085, -.192, .034), .032, .0265, LEG, k=.02, joint=.035),
))
def front(x, u):
    """How far forward the face reaches at (x, u). Eyes go there."""
    f = np.linspace(.5, .1, 1001)
    return float(f[np.argmax(c._field([q for q in c.parts if q.group == "skin"], V(np.stack((f * 0 + x, f, f * 0 + u), 1))) < 0)])


def paw(bone, x, f, col, tag="paw"):
    """A bread roll with three cuts in it. Flat underneath, silent on all surfaces."""
    half = [(0, .05), (.0135, .0425), (.025, .043), (.0365, .018), (.034, -.018), (.017, -.034)]
    ring = half + [(-a, b) for a, b in reversed(half[1:])]
    high = [1.1, .8, 1.05, .95, .95, .95]
    high += high[:0:-1]
    rows = [[(a * .9, -b * .92, 0) for a, b in ring], [(a, -b, .0165 * k) for (a, b), k in zip(ring, high)],
            [(a * .6, -b * .56 + .003, .038) for a, b in ring]]
    v, faces = _loft(rows, (True, False))
    v = v + V((x, f, 0))
    return Crisp(bone, v, _outward(v - v.mean(0), faces), col, sharp=100, tag=tag)


def lens(bone, x, u, r, out, col, seg=8, rings=2, back=0.0, **kw):
    """Front half of an eye, set into the face: r = (half width, half height), out = how far it bulges."""
    a = [math.pi / 2 * i / rings for i in range(rings + 1)]
    rows = [[(0, 0, out)]] + [[(r[0] * math.sin(k) * math.cos(q), -r[1] * math.sin(k) * math.sin(q), out * math.cos(k))
                               for q in (2 * math.pi * j / seg for j in range(seg))] for k in a[1:]]
    v, faces = _loft(rows, (False, False))
    faces = [tuple(reversed(q)) for q in faces] if np.cross(v[faces[0][1]] - v[faces[0][0]], v[faces[0][2]] - v[faces[0][0]])[2] < 0 else faces
    return Crisp(bone, v @ _rot(-90, TURN, 0).T + V((x, EF - back, u)), faces, col, raw=True, **kw)


def ear(bone, at, w, h, cup, col, rot, tag="ear"):
    """A pricked triangle with a hollow front: w half width, h height, cup depth of the hollow."""
    rows = []
    for k, s in ((-.2, 1.08), (.3, .86), (.72, .46)):
        z = h * k
        rows.append([(w * s, 0, z), (w * .1 * s, cup * s, z), (-w * s, 0, z), (-w * .62 * s, w * .6 * s, z), (w * .62 * s, w * .6 * s, z)])
    rows.append([(w * .06, w * .08, h)])
    v, faces = _loft(rows, (False, False))
    v = v @ _rot(*rot).T + V(at)
    return Crisp(bone, v, _outward(v - v.mean(0), faces), col, sharp=48, tag=tag)


EF, NF = front(EX, EU), front(0, .307)
TURN = 25                                                  # the eyes look a little past you


JAW = (0, .289, .2735)
c.crisp(
    # the tip of the tail is turned: the budget would leave it with five corners
    lathe("tailTip", (0, -.28, 0), [(.0198, .621), (.0192, .641), (.0122, .6575), (0, .6635)], [DARK[0], *TAIL[1:]], seg=7, sharp=180, tag="tip"),
    # the jaw: a small shovel with a dark lip, and the dark it shuts against. It opens for remarks, and for other people's keys
    lathe("jaw", JAW, [(0, -.0225), (.0135, -.0205), (.0215, -.0135), (.0252, -.002)], PALE, seg=9, squash=(1, 1.75), sharp=180, tag="jaw"),
    lathe("jaw", JAW, [(.026, -.0026), (.026, .0004), (0, .0008)], DEEP, seg=9, squash=(1, 1.75), sharp=180, raw=True, tag="lip"),
    *(lathe(b, JAW, [(0, -.02), (.0165, -.0145), (.0228, top)], DEEP, seg=8, squash=(1, q), sharp=180, raw=True, tag="roof")
      for b, q, top in (("head", 1.72, .001), ({"head": .5, "jaw": .5}, 1.66, .012))),
    sphere("head", (0, NF - .001, .307), (.0135, .0085, .0085), NOSE, rot=(-20, 0, 0), seg=6, rings=3, raw=True, tag="nose"),
    tube("jawTongue", [(0, .265, .275), (0, .3, .2765), (0, .316, .276), (0, .325, .2745)], [.0135, .0155, .0135, .007], "#CB776E", seg=6, flat=.26, sharp=80, tag="tongue"),
)
c.crisp(*mirror(
    lens("eyeL", EX, EU, (.0175, .0165), .0105, INK, back=.005, tag="eye"),
    lens("eyeL", EX + .0015, EU - .0005, (.0135, .0125), .0078, IRIS, back=.0005, tag="iris"),
    lens("eyeL", EX + .0032, EU - .0005, (.0036, .0108), .003, INK, seg=4, rings=1, back=-.0062, tag="pupil"),
    dome("headLidL", (EX - .001, EF - .008, EU + .005), (.0235, .0205, .016), LID, rot=(-4, TURN, 0), seg=8, rings=3, sharp=180, tag="lid"),
    lathe("headLidL", (EX - .001, EF - .008, EU + .0025), [(0, 0), (.0235, 0), (.0242, .0032)], INK, rot=(-4, TURN, 0), seg=8, squash=(1, .9), sharp=180, raw=True, tag="lash"),
    ear("earL", (.072, .203, .402), .053, .097, .024, COAT, (-6, 32, 16)),
    tube("head", [(.036, .322, .295), (.085, .33, .303), (.13, .315, .303)], [.0017, .0014, .001], "#F4EEE2", seg=3, tip=True, tag="whisker"),
    tube("head", [(.036, .322, .288), (.085, .327, .285), (.13, .31, .274)], [.0017, .0014, .001], "#F4EEE2", seg=3, tip=True, tag="whisker"),
    paw("footFL", .083, .094, PAW),
    paw("footBL", .085, -.182, PAW),
))

# Calico: two colours thrown from some distance. Centre (x, f, u), radius.
ORANGE = [((.1, -.17, .32), .1), ((-.13, .05, .27), .085), ((.085, .22, .41), .075)]
SOOT = [((.12, .06, .28), .078), ((-.1, -.17, .32), .088), ((-.085, .2, .4), .075), ((0, -.27, .37), .045)]


def blobs(spots):
    def g(v):
        n = v.noise(.09, 3) - .5
        return np.max([r * (1 + n * .6) - np.linalg.norm(v.pos - p, axis=1) for p, r in spots], 0)
    return g


c.stencil("orange", blobs(ORANGE))
c.stencil("soot", blobs(SOOT))


STEP, RING = .08, .1


def where(v):
    """Which brush: tail, forehead, or flank; and the phase of its strokes, a whole number in the middle of each one."""
    tail, head = (v.u > .385) & (v.f < -.235), v.f > .13
    return tail, head, (v.f + .044 - .16 * (v.u - .3)) / STEP, (v.u - .445) / RING, np.abs(v.x) - .2 * (v.u - .39) * (np.abs(v.x) > .018)


def guide(flank_, tail_, brow_):
    """Cuts along the gaps and along the middle of the strokes, coarse ones first, so that the stripes have something to
    hold on to. The mesh alone is too coarse to notice them."""
    def g(v):
        tail, head, ph, q, a = where(v)
        brow = np.maximum(brow_(a), np.maximum(.372 - v.u, .18 - v.f) * 40)
        return np.where(tail, tail_(math.pi * q), np.where(head, brow, np.maximum(flank_(ph), (.19 - v.u) * 20)))
    return g


c.stencil("front", guide(lambda k: np.abs(k - .5) - 1, lambda k: -np.sin(k), lambda a: (a - .038) * 20))
c.stencil("rear", guide(lambda k: np.abs(k + .5) - 1, lambda k: -np.cos(k), lambda a: (a - .019) * 20))
c.stencil("middle", guide(lambda k: -np.sin(math.pi * np.clip(k, -2.5, 1.5)), np.ones_like, np.ones_like))


@c.stencil("stripe")
def stripe(v):
    """Broad brush, few strokes: bands off the spine, rings round the tail, three worry lines on the forehead."""
    tail, head, ph, q, a = where(v)
    flank = .015 + .006 * np.clip((v.u - .22) / .1, 0, 1) - np.abs(ph - np.round(ph)) * STEP
    flank = np.minimum(flank, np.minimum(np.minimum(.124 - v.f, v.f + .262) * .6, (v.u - .208) * .8))
    brow = np.minimum(.0085 - np.minimum(a, np.abs(a - .038)), np.minimum(v.u - .38, v.f - .18) * .5)
    return np.where(tail, .021 - np.abs(q - np.round(q)) * RING, np.where(head, brow, flank))




@c.paint
def paint(v, coat, col):
    """Markings that follow the animal instead of a part."""
    def put(mask, name):
        m = np.clip(mask * np.ones(len(v.x)), 0, 1)[:, None]
        col[:] = col * (1 - m) + np.array(rgb(name)) * m
    bare = v.tag("eye") | v.tag("iris") | v.tag("pupil") | v.tag("lash") | v.tag("nose") | v.tag("tongue") | v.tag("lip") | v.tag("roof") | v.tag("whisker")
    fur = ~bare
    skin = fur & ~v.tag("tip") & ~v.tag("lid") & ~v.tag("ear") & ~v.tag("paw") & ~v.tag("jaw")
    ear_ = v.tag("ear")
    if coat == 0:
        put(v.inside("stripe") & skin, DARK[0])
        put(ear_ * np.clip((v.u - .47) / .02, 0, 1), DARK[0])
    if coat == 2:
        put(v.inside("orange") & skin, RUST)
        put(v.inside("soot") & skin & ~v.inside("orange"), DARK[2])
        put(ear_ & (v.x > 0), RUST)
        put(ear_ & (v.x < 0), DARK[2])
        put(v.tag("lid") & (v.x < 0), DARK[2])
    hollow = ear_ & (v.nrm[:, 1] > .45)
    put(hollow * .9, EARIN[coat])
    return col


def _sealed(decimate):
    """The collapse may drag spine vertices a hair off the mirror plane, which opens a slit when lib.py joins the halves."""
    def run(pts, quads, parts, budget, half):
        P, F = decimate(pts, quads, parts, budget, half)
        if half:
            E, n = np.unique(np.sort(np.concatenate((F[:, :2], F[:, 1:], F[:, ::2])), 1), axis=0, return_counts=True)
            P[np.unique(E[n == 1]), 0] = 0
        return P, F
    return run


def _welded(build):
    """The guide cuts leave twins behind that differ in nothing. One of each will do."""
    def run():
        if not c.built:
            build()
            rows = np.concatenate((c.P, c.N, c.W, c.J, *c.C), 1)
            _, keep, to = np.unique(np.round(rows, 5), axis=0, return_index=True, return_inverse=True)
            c.P, c.N, c.W, c.J, c.C, c.F = c.P[keep], c.N[keep], c.W[keep], c.J[keep], c.C[:, keep], to.reshape(-1)[c.F]
        return c
    return run


c._decimate, c.build = _sealed(c._decimate), _welded(c.build)

for leg in ("FL", "FR", "BL", "BR"):
    c.limb(leg, "leg" + leg, "shin" + leg, foot="foot" + leg)


c.jiggle("tailTop", stiff=420, damp=18, limit=25)
c.jiggle("tailTip", stiff=300, damp=13, limit=30)


# ---------------------------------------------------------------- acting
LEGS = ("FL", "FR", "BL", "BR")


IDLE = (-4, 10, -12, -38)
QUESTION = (-8, 30, -52, -92)


def tail(p, *pitch, sway=0.0):
    """Bends the four links, root first, + leans back. sway leans all of them sideways, more towards the tip."""
    for i, (b, a) in enumerate(zip(("tail", "tailMid", "tailTop", "tailTip"), pitch or (0, 0, 0, 0))):
        p.rot(b, pitch=a, roll=sway * (.5, .8, 1, 1.2)[i])


def carry(p, pose, k=1.0, sway=0.0):
    """Tail from its usual place to that pose, k = how far."""
    tail(p, *(k * (a - b) for a, b in zip(pose, IDLE)), sway=sway)


@c.stance
def stance(p):
    """Chin level. The tail says who is speaking."""
    p.rot("neck", pitch=5)
    p.rot("head", pitch=-3)
    tail(p, *IDLE)


def breathe(p, t, period, depth=.014):
    k = wave(t, period)
    p.scale("belly", x=1 + depth * k, u=1 + depth * k)


def lids(p, k):
    """1 = on duty (half shut), 0 = asleep, above 1 = something has gone badly wrong."""
    p.eyes(k)
    for s in "LR":
        p.move("headLid" + s, u=(.0118 if k < 1 else .024) * (k - 1), f=.002 * (1 - min(k, 1)))


def shut(t, a, b, rise=.22, fall=.3):
    """A blink with a middle: lids down from a, up again until b. Long ones are a compliment, they say."""
    return ease(t, a, a + rise) * (1 - ease(t, b - fall, b))


def flick(t, at, size=1.0):
    return size * (bump(t, at, at + .07, at + .16) + .6 * bump(t, at + .17, at + .24, at + .34))


def each(p, legs=LEGS, out=0.0, **kw):
    for leg in legs:
        p.foot(leg, x=out if leg[1] == "L" else -out, **kw)


def toes(p, legs, pitch):
    for leg in legs:
        p.rot("foot" + leg, pitch=pitch)


@c.clip("Idle", 6, loop=True, rate=20)
def idle(t, p):
    breathe(p, t, 3)
    # the slow blink: you may stay
    lids(p, 1 - max(shut(t, .6, 1.95, .4, .5), shut(t, 3.2, 3.42, .07, .1), shut(t, 5.45, 5.67, .07, .1)))
    p.rot("head", pitch=-3 * bump(t, .6, 1.2, 2.0))
    # somebody is working over there. Good
    look = keys(t, (2.15, 0), (2.5, 1, "back"), (3.25, 1), (3.65, 0))
    p.rot("neck", yaw=18 * look)
    p.rot("head", yaw=24 * look, roll=-4 * look, pitch=2 * look)
    p.rot("earL", yaw=26 * keys(t, (1.9, 0), (2.02, 1), (3.1, 1), (3.3, 0)), roll=5 * look)
    # the ground is damp. This will be remembered
    up = keys(t, (3.85, 0), (4.1, 1), (4.85, 1), (5.15, 0))
    sh = ease(t, 4.2, 4.28) * (1 - ease(t, 4.62, 4.72)) * wave(t - 4.2, .14)
    p.foot("FR", u=.062 * up, f=.045 * up, x=.014 * sh)
    p.rot("footFR", pitch=-38 * up + 30 * sh, roll=12 * sh)
    p.rot("neck", yaw=-8 * up, pitch=-7 * up)
    p.rot("head", yaw=-10 * up, pitch=-13 * up, roll=4 * sh)
    p.rot("earR", roll=-18 * flick(t, 4.3), yaw=-14 * up)
    lean = keys(t, (.3, 0), (1.2, -.5), (2.9, -.5), (3.8, 1), (5.0, 1), (5.7, 0))
    p.move("body", x=.011 * lean, u=-.003 * abs(lean))
    p.rot("body", roll=1.6 * lean)
    # the tip of the tail keeps the minutes
    tail(p, sway=4 * wave(t, 3, .1))
    p.rot("tailTop", roll=7 * wave(t, 3, -.05))
    p.rot("tailTip", roll=12 * wave(t, 3, -.15) + 34 * (flick(t, 1.3) - flick(t, 2.75) + flick(t, 4.45)))


WALK = c.gait("walk", period=10 / 30, stride=1.5 * 5.5 / 30, duty=11 / 20)


def reach(p, leg, share=.2, rise=0.0):
    """Shoulder blades: they travel with the foot and come up over the one that carries."""
    f = -p.feet[leg][1]
    p.move("leg" + leg, f=share * f, u=rise)


@c.clip("Walk", 10 / 30, loop=True, rate=60)
def walk(t, p):
    """Feet on one line, tail in the shape of a question nobody may ask."""
    T = WALK.period
    for leg, ph in (("BL", 0), ("FL", .25), ("BR", .5), ("FR", .75)):
        front_ = leg[0] == "F"
        WALK.step(p, t, leg, ph, lift=.056 if front_ else .048, f=.012 if front_ else .006, x=-.024 if leg[1] == "L" else .024, toe=-40 if front_ else -30)
        reach(p, leg, .26, .006 * wave(t / T - ph, 1, .02))
    p.move("body", u=-.022 + .005 * wave(t, T / 2, .15), x=.008 * wave(t, T, .05))
    p.rot("body", pitch=.9 * wave(t, T / 2, .4), roll=2.2 * wave(t, T, .05))
    p.rot("hips", yaw=5 * wave(t, T, .28), roll=3.5 * wave(t, T, .05))
    p.rot("chest", yaw=-4 * wave(t, T, .05), roll=-2.5 * wave(t, T, .1))
    # the investment follows at its own pace
    p.move("belly", x=.013 * wave(t, T, -.12), u=.004 * wave(t, T / 2, -.15))
    # head on rails
    p.rot("neck", yaw=2.5 * wave(t, T, .05), pitch=-2 - 1.2 * wave(t, T / 2, .1))
    p.rot("head", yaw=1.5 * wave(t, T, .05), pitch=2 + .8 * wave(t, T / 2, .05), roll=.8 * wave(t, T, .1))
    carry(p, QUESTION, sway=5 * wave(t, T, -.1))
    p.rot("tailTip", roll=6 * wave(t, T, -.35), pitch=5 * wave(t, T / 2, -.1))
    lids(p, .84)


RUN = c.gait("run", period=11 / 30, stride=5.2 * 1.5 / 30, duty=3 / 22)


@c.clip("Run", 11 / 30, loop=True, rate=60)
def run(t, p):
    """Not fleeing. Leaving, at speed. Hinds, a long float, fores, and the whole cat folds up in between."""
    T = RUN.period
    for leg, ph in (("BL", 0), ("BR", 1 / 22), ("FL", 10 / 22), ("FR", 12 / 22)):
        front_ = leg[0] == "F"
        RUN.step(p, t, leg, ph, lift=.085 if front_ else .08, f=.018 if front_ else .004, x=-.02 if leg[1] == "L" else .02, toe=-58 if front_ else -46, peak=.5)
        reach(p, leg, .3)
    a = 2 * math.pi * (t - .025) / T
    stretch = math.sin(a - .15)                              # +1 in the long float, -1 when folded up
    p.move("body", u=-.02 - .03 * math.cos(2 * a), f=.014 * wave(t, T, .1))
    p.rot("body", pitch=8 * math.cos(a))
    p.rot("hips", pitch=4 - 17 * stretch)
    p.rot("chest", pitch=-2 + 11 * stretch)
    p.scale("belly", f=1 + .07 * stretch, u=1 - .045 * stretch)
    p.move("belly", u=.006 - .02 * math.cos(2 * a - 1.5), x=.011 * math.sin(a - .8))
    p.rot("neck", pitch=-10 - 7 * math.cos(a - .4) - 7 * stretch)
    p.rot("head", pitch=10 - 1 * math.cos(a - .9) - 3 * stretch)
    p.both("ear", yaw=36, roll=14, pitch=16)
    carry(p, (58 + 10 * math.cos(a - 1), 12 + 8 * math.cos(a - 1.8), -16 + 12 * math.cos(a - 2.6), -20 + 15 * math.cos(a - 3.4)), sway=3 * math.sin(a))
    lids(p, 1.12)


@c.clip("Act1", 1.8)
def lap(t, p):
    """The water is a day old. It will be mentioned. Four licks; the last one goes down at 1.1 s."""
    down = keys(t, (.02, 0), (.1, -.1), (.36, .82), (.44, .68, "out"), (.56, .7), (.68, 1), (1.12, 1), (1.34, -.06, "out"), (1.5, 0))
    d = max(down, 0)
    p.rot("body", pitch=-8 * down)
    p.move("body", u=-.03 * d, f=.01 * d)
    p.rot("chest", pitch=-15 * down)
    p.rot("neck", pitch=-36 * down)
    p.move("neck", u=.004 * d, f=.014 * d)
    p.rot("head", pitch=27 * down)
    each(p, ("FL", "FR"), out=.022 * d, f=.02 * d)
    # smells it first. As expected
    p.rot("head", yaw=7 * bump(t, .38, .48, .62), pitch=6 * bump(t, .38, .46, .58))
    lick = 0.0
    for a in (.66, .78, .9, 1.02):
        lick = max(lick, bump(t, a, a + .055, a + .12))
    busy = ease(t, .6, .68) * (1 - ease(t, 1.08, 1.18))
    p.rot("jaw", pitch=-9 * busy - 9 * lick)
    p.move("jawTongue", f=.03 * lick, u=-.002 * lick)
    p.rot("jawTongue", pitch=-20 * lick)
    p.rot("head", pitch=2.5 * lick)
    lids(p, 1 - .62 * ease(t, .42, .6) * (1 - ease(t, 1.2, 1.45)) - .38 * bump(t, 1.12, 1.22, 1.4))
    # swallow, and a small shake: the whiskers are wet now as well
    p.rot("head", pitch=7 * bump(t, 1.1, 1.24, 1.42), roll=13 * wave(t - 1.34, .13) * bump(t, 1.34, 1.43, 1.62))
    p.both("ear", yaw=20 * d, roll=9 * d)
    p.rot("earL", roll=-16 * flick(t, 1.4))
    breathe(p, t, 1.8)
    p.rot("tail", pitch=16 * d)
    p.rot("tailTip", roll=26 * wave(t, .6) * ease(t, .1, .3) * (1 - ease(t, 1.3, 1.6)))


@c.clip("Act2", 1.9, jiggle=.5)
def wash(t, p):
    """Sits down like a person, puts a leg in the air and washes it. Looking at you. Peak at 1.0 s."""
    sit = keys(t, (.02, 0), (.1, -.1), (.36, 1.05), (.46, 1), (1.42, 1), (1.72, -.05, "io"), (1.84, 0))
    s = max(sit, 0)
    leg = keys(t, (.24, 0), (.32, -.1), (.52, 1.06, "out"), (.6, 1), (1.34, 1), (1.56, 0))
    p.rot("body", pitch=68 * sit)
    p.move("body", f=-.07 * s)
    p.rot("hips", pitch=10 * s)
    p.rot("chest", pitch=-8 * s, roll=3 * leg)
    p.scale("belly", x=1 + .07 * s, u=1 + .04 * s)
    # the leg
    p.move("legBL", f=.06 * leg, u=-.06 * leg)
    p.foot("BL", x=-.012 * leg, f=.32 * leg, u=.275 * leg)
    p.rot("footBL", pitch=78 * leg, yaw=-10 * leg)
    # the other one, for balance and for decoration
    p.move("legBR", f=.035 * s)
    p.foot("BR", f=.2 * s, x=-.03 * s, u=.012 * s)
    p.rot("footBR", pitch=66 * s, yaw=14 * s)
    # arms: one holds the work, one rests on the estate
    p.foot("FL", f=.045 * s, x=.02 * s, u=.2 * s)
    p.foot("FR", f=.03 * s, x=.018 * s, u=.17 * s)
    toes(p, ("FL", "FR"), -36 * s)
    p.rot("neck", pitch=-47 * s - 5 * leg, yaw=7 * leg)
    p.rot("head", pitch=-20 * s + 5 * leg, yaw=8 * leg, roll=13 * leg)
    p.move("head", f=.012 * leg)
    # three strokes, from the heel up
    k = 0.0
    for a in (.6, .85, 1.1):
        up = bump(t, a, a + .15, a + .25)
        k = max(k, ease(t, a, a + .05) * (1 - ease(t, a + .16, a + .24)))
        p.rot("head", pitch=17 * up, yaw=-3 * up)
        p.rot("neck", pitch=-7 * bump(t, a - .06, a + .02, a + .12) + 4 * up)
    p.rot("jaw", pitch=-15 * k)
    p.move("jawTongue", f=.036 * k, u=.002 * k)
    p.rot("jawTongue", pitch=8 * k, yaw=12 * k)
    lids(p, 1 - .15 * leg)
    tail(p, 5 * s, 4 * s, 5 * s, 24 * s, sway=10 * s)
    p.rot("tailTip", roll=22 * wave(t, .5) * leg)
    p.ground()


@c.clip("Call", .9)
def meow(t, p):
    """One word. It means: now."""
    pull = bump(t, 0, .1, .22)
    out = keys(t, (.08, 0), (.24, 1, "back"), (.6, .9), (.84, 0))
    p.rot("neck", pitch=-4 * pull + 15 * out)
    p.rot("head", pitch=-7 * pull + 13 * out)
    p.move("head", f=.014 * out - .008 * pull, u=.012 * out - .006 * pull)
    p.rot("jaw", pitch=-34 * keys(t, (.1, 0), (.24, 1, "back"), (.42, .8), (.56, .92), (.74, 0, "in")))
    p.move("jawTongue", u=.002 * out)
    p.rot("jawTongue", pitch=4 * out)
    lids(p, 1 - .8 * keys(t, (.1, 0), (.24, 1), (.6, 1), (.8, 0)))
    p.both("ear", yaw=20 * out, roll=12 * out)
    p.move("body", u=-.006 * pull + .006 * out, f=.006 * out)
    p.rot("chest", pitch=-2 * pull + 4 * out)
    p.scale("belly", x=1 + .035 * pull - .04 * out, u=1 + .03 * pull - .03 * out)
    p.rot("tailTop", pitch=8 * out)
    p.rot("tailTip", pitch=18 * out, roll=10 * wave(t, .45) * out)


@c.clip("Startle", 8 / 30, still=True, jiggle=0)
def startle(t, p):
    """Everything up: back, tail, prices."""
    k = keys(t, (0, 0), (.1, 1.16, "out"), (.267, 1))
    h = min(k, 1)
    hop = bump(t, .0, .07, .15)
    p.move("body", u=.064 * k + .03 * hop, f=-.02 * k)
    p.rot("body", yaw=-10 * k)
    p.rot("chest", pitch=-27 * k)
    p.rot("hips", pitch=27 * k)
    p.move("belly", u=.042 * k)
    p.scale("belly", u=1 + .1 * k, f=1 - .04 * k)
    each(p, ("FL", "FR"), f=-.02 * h, u=.027 * h + .045 * hop)
    each(p, ("BL", "BR"), f=.045 * h, u=.027 * h + .045 * hop)
    toes(p, LEGS, -34 * h)
    p.rot("neck", pitch=10 * k, yaw=5 * k)
    p.rot("head", pitch=14 * k, yaw=5 * k, roll=4 * k)
    p.rot("jaw", pitch=-30 * k)
    p.rot("jawTongue", pitch=14 * k)
    p.both("ear", yaw=52 * h, roll=38 * h, pitch=10 * h)
    lids(p, 1 + .5 * h)
    tail(p, -16 * k, -12 * k, 10 * k, 34 * k)
    # the bottle brush
    p.scale("tail", 1 + .22 * h)
    p.scale("tailMid", x=1 + .5 * h, f=1 + .5 * h)
    p.scale("tailTop", x=1 + .18 * h, f=1 + .18 * h)
    p.scale("tailTip", x=1 - .1 * h, f=1 - .1 * h)


@c.clip("Hop", .65, still=True, jiggle=.8)
def hop(t, p):
    """One wiggle to aim, then it is simply somewhere else. The game moves the root."""
    crouch = keys(t, (0, 0), (.13, 1), (.17, 1), (.22, 0, "in"), (.57, 0), (.65, .5))
    fly = ease(t, .19, .27) * (1 - ease(t, .55, .64))
    k = clamp((t - .2) / .45)
    aim = wave(t - .03, .1) * bump(t, .02, .1, .19)
    p.move("body", u=-.06 * crouch, f=-.02 * crouch)
    p.rot("hips", yaw=12 * aim, roll=6 * aim)
    p.rot("body", pitch=-3 * crouch + fly * mix(24, -20, ease(k, .1, .9)))
    p.rot("chest", pitch=4 * crouch + fly * mix(6, -6, k))
    p.rot("hips", pitch=6 * crouch + fly * mix(-16, 8, ease(k, .2, .9)))
    p.rot("neck", pitch=-12 * crouch + fly * mix(-12, 8, k))
    p.rot("head", pitch=12 * crouch + fly * mix(-8, 10, k))
    tuck, out = bump(k, .0, .3, .8), ease(k, .25, .75) * (1 - ease(k, .86, 1))
    trail, gather = bump(k, .0, .18, .6), bump(k, .35, .74, 1)
    each(p, ("FL", "FR"), f=.03 * tuck + .11 * out, u=.16 * tuck + .05 * out, out=-.012 * fly)
    each(p, ("BL", "BR"), f=-.13 * trail + .09 * gather, u=.04 * trail + .12 * gather, out=-.008 * fly)
    toes(p, ("FL", "FR"), -40 * tuck + 24 * out)
    toes(p, ("BL", "BR"), -70 * trail + 10 * gather)
    p.scale("belly", f=1 + .06 * bump(k, 0, .3, .8), u=1 - .04 * bump(k, 0, .3, .8))
    p.both("ear", yaw=26 * fly - 6 * crouch, roll=10 * fly)
    carry(p, (mix(66, 6, k), mix(10, 8, k), mix(-14, 4, k), mix(-16, -14, k)), fly)
    p.rot("tail", pitch=36 * crouch)
    p.rot("tailTip", roll=24 * aim)
    lids(p, 1 + .2 * ease(t, .02, .1) * (1 - ease(t, .5, .6)))


@c.clip("Rest", 5.2, loop=True, rate=20, jiggle=0)
def rest(t, p):
    """A bread roll, with the tail for a crust. Everything is paid for."""
    breathe(p, t, 2.6, .035)
    k = wave(t, 2.6)
    p.free()
    p.move("body", u=-.072 + .001 * k)
    p.rot("chest", yaw=12, pitch=-7)
    p.rot("hips", yaw=-20, pitch=3)
    for s in "LR":
        p.rot("legF" + s, pitch=-4)
        p.rot("shinF" + s, pitch=80)
        p.rot("footF" + s, pitch=-69)
        p.rot("legB" + s, pitch=8)
        p.rot("shinB" + s, pitch=66)
        p.rot("footB" + s, pitch=-76)
    p.scale("belly", x=1.07, u=.97)
    p.rot("neck", pitch=-41 + .6 * k, yaw=10)
    p.move("neck", u=-.02, f=.012)
    p.rot("head", pitch=33 - 1.0 * k, yaw=8, roll=9)
    p.both("ear", yaw=10, roll=6)
    p.rot("earR", yaw=-26 * flick(t, 3.2), roll=-12 * flick(t, 3.2))
    # off the back, down to the ground and round the hip
    carry(p, (94, 42, 25, 31))
    for b, a in zip(("tail", "tailMid", "tailTop", "tailTip"), (22, 52, 43, 16 + 16 * bump(t, 3.9, 4.15, 4.6))):
        p.rot(b, roll=a)
    p.move("tail", u=-.105, f=.0)
    p.scale("tail", 1.2)
    lids(p, 0)


@c.clip("Stare", 2.6, loop=True, jiggle=.5)
def stare(t, p):
    """Body at an angle, face dead on the lens (straight ahead). It is not curious. It is taking stock."""
    breathe(p, t, 2.6, .008)
    p.rot("body", yaw=-16)
    p.rot("chest", yaw=4)
    p.rot("neck", yaw=6, pitch=-3)
    p.rot("head", yaw=7, pitch=-3, roll=3 + 1.2 * wave(t, 2.6))
    lids(p, 1.06 - 1.06 * shut(t, 1.35, 2.25, .34, .42))
    p.both("ear", yaw=10 * bump(t, .3, .6, 1.2), roll=5 * bump(t, .3, .6, 1.2))
    p.rot("tailTip", roll=30 * (flick(t, .35) - flick(t, .72)) + 8 * wave(t, 2.6))


@c.clip("Caught", 1.6, still=True, jiggle=.6)
def caught(t, p):
    """Gasp, lock, consider it, timber. Eight to go."""
    g = keys(t, (0, 0), (.09, 1.12, "out"), (.17, 1))
    h = min(g, 1)
    each(p, ("FL", "FR"), out=.014 * g, f=.035 * g)
    each(p, ("BL", "BR"), out=.014 * g, f=-.03 * g)
    p.move("body", u=.012 * g)
    p.rot("neck", pitch=9 * g)
    p.rot("head", pitch=3 * g)
    p.rot("jaw", pitch=-27 * g)
    p.both("ear", yaw=26 * g, roll=22 * g)
    lids(p, 1 + .5 * h)
    carry(p, (14, -2, 2, 4), g)
    p.scale("tail", 1 + .14 * h)
    p.scale("tailMid", x=1 + .4 * h, f=1 + .4 * h)
    shiver = (1 if round(t * 30) % 2 else -1) * ease(t, .17, .22) * (1 - ease(t, .5, .6))
    p.move("root", x=.003 * shiver)
    fall = keys(t, (.46, 0), (.66, 7), (.72, 9, "lin"), (1.02, 90, "fall"), (1.11, 82, "out"), (1.19, 90, "in"), (1.25, 88, "out"), (1.3, 90, "in"))
    th = math.radians(fall)
    p.rot("root", roll=-fall)
    p.move("root", x=-.12 * (1 - math.cos(th)) + .17 * math.sin(th) ** 2)
    p.rot("earR", roll=-20 * ease(fall, 40, 88))
    # the tail arrives last
    p.rot("tail", roll=-20 * keys(t, (.9, 0), (1.12, 1, "in"), (1.2, .6, "out"), (1.3, 1, "in")))
    p.ground()


def thrift():
    """Same trick as the dog, whose idea this obviously was not: tracks that say the same thing share one copy in the file."""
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
