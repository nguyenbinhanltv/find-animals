"""The dairy cow. A retired minister: no longer holds the chain, still holds the stomach. See lib.py for how this file works.
It is called buffalo in here and everywhere in the code, because it was one until it moved to this farm.
blender -b --factory-startup --python blender/buffalo.py -- build | look out.png | sheet outdir [Clip,Clip] | check"""
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *  # noqa: E402,F403

c = Character("buffalo", tris=2400, voxel=0.018, coats=4, joint=0.13, edge=0.035, wonk=0.005, shut=.14)

c.bones(
    ("root", None, (0, 0, 0), (0, .3, 0)),
    ("body", "root", (0, -.15, .84), (0, .3, .84)),
    ("belly", "body", (0, -.2, .84), (0, .1, .84)),
    ("neck", "body", (0, .44, 1.06), (0, .72, 1.16)),
    ("neckLap", "neck", (0, .66, .86), (0, .68, .56)),
    ("head", "neck", (0, .72, 1.16), (0, 1.2, 1.02)),
    ("jaw", "head", (0, .82, .97), (0, 1.15, .87)),
    ("tail", "body", (0, -1.02, 1.27), (0, -1.125, .8)),
    ("tailTip", "tail", (0, -1.125, .8), (0, -1.1, .36)),
    ("eyeL", "head", (.186, .925, 1.214), (.186, .925, 1.264)),
    ("headLidL", "head", (.182, .921, 1.226), (.182, .921, 1.276)),
    ("earL", "head", (.16, .755, 1.27), (.53, .7, 1.2)),
    ("legFL", "body", (.27, .36, .78), (.285, .425, .36)),
    ("shinFL", "legFL", (.285, .425, .36), (.285, .385, 0)),
    ("legBL", "body", (.27, -.58, .8), (.3, -.69, .37)),
    ("shinBL", "legBL", (.3, -.69, .37), (.3, -.63, 0)),
)

WHITE, BLACK = "#F1E7D4", "#2F2A2B"
#        Holstein   Jersey     white face  rare belted one
COAT = [WHITE, "#B98957", "#8C3F27", BLACK]
BELLY = [WHITE, "#C99F6F", "#7E3822", BLACK]
LEG = [WHITE, "#7A5136", "#6E3120", "#2A2526"]
FACE = [WHITE, "#A87444", "#8C3F27", BLACK]
LID = ["#D9C6B2", "#8A6547", "#D8BFA6", "#6A605E"]
BAG = ["#C9AE9C", "#6B4A35", "#C7A48E", "#574D4C"]
MUZZLE = ["#CB968A", "#6E5A57", "#CE9A8C", "#87706E"]
UDDER = ["#E3A698", "#D9A48C", "#DFA092", "#C98F86"]
TEAT = ["#C97F73", "#B97D6B", "#C67A6E", "#A96E67"]
HOOF = ["#3A322F", "#2E2624", "#33291F", "#211C1C"]
EARIN = ["#D9A293", "#D2A688", "#D09A86", "#8D7270"]
SWITCH = ["#EFE6D6", "#3B2A22", "#EADCC6", "#242021"]
TUFT = ["#DCCBAF", "#5A3D2A", "#F0E4CF", "#3B3434"]
HORN = ["#D8CBAE", "#CDBB98", "#D9C9A6", "#B9AC94"]
HORN_TIP = "#4C4440"

# The trunk: a chest of drawers. A straight back, two hips to hang a coat on, and under it all a career of banquets.
c.soft(
    ball("body", (0, .12, .9), .525, COAT, detail=1.3),
    ball("body", (0, -.55, .9), (.515, .515, .51), COAT, k=.14, detail=1.3),
    ball("belly", (0, -.06, .755), (.59, .6, .385), BELLY, k=.14, edge=.14),
    cone("body", (0, .36, 1.345), (0, -.86, 1.345), .075, .07, COAT, k=.08),
    ball("body", (0, -.84, .92), (.36, .17, .43), COAT, k=.1),
    # the brisket, and a neck that is flat where a pig has more pig
    ball("body", (0, .5, .7), (.24, .24, .25), COAT, k=.12),
    cone({"body": .45, "neck": .55}, (0, .36, 1.0), (0, .6, 1.05), .38, .3, COAT, flat=((1, 0, 0), .86), k=.12, joint=.16),
    cone("neck", (0, .58, 1.05), (0, .8, 1.11), .29, .22, COAT, flat=((1, 0, 0), .9), k=.07, joint=.12),
    cone("neckLap", (0, .62, .62), (0, .88, .84), .11, .1, COAT, flat=((1, 0, 0), .7), k=.1, joint=.14, tag="lap"),
    # head: long, and longer when you ask it something
    ball("head", (0, .8, 1.225), (.2, .165, .19), FACE, k=.05, detail=2),
    cone("head", (0, .87, 1.185), (0, 1.06, 1.025), .17, .14, FACE, k=.05, detail=2.1),
    ball("head", (0, 1.1, .965), (.212, .11, .125), FACE, k=.045, detail=2.8, tag="muzzle"),
    ball("head", (0, .775, 1.385), (.085, .075, .055), TUFT, k=.04, detail=1.6, tag="poll"),
    # tail: a bell rope
    cone({"body": .6, "tail": .4}, (0, -.96, 1.29), (0, -1.03, 1.25), .055, .042, COAT, k=.05, joint=.04, detail=1.4),
    cone("tail", (0, -1.04, 1.245), (0, -1.115, 1.05), .038, .028, COAT, k=.015, joint=.03, detail=1.8),
    cone("tail", (0, -1.115, 1.05), (0, -1.125, .8), .028, .024, COAT, k=.01, joint=.03, detail=1.6),
    cone("tailTip", (0, -1.125, .8), (0, -1.12, .6), .024, .024, COAT, k=.01, joint=.05, detail=1.6),
    cone("tailTip", (0, -1.12, .6), (0, -1.11, .5), .026, .056, SWITCH, k=.02, edge=.02, detail=1.6),
    cone("tailTip", (0, -1.11, .5), (0, -1.1, .32), .056, .012, SWITCH, k=.02, detail=1.6),
    # what it is here for
    ball("belly", (0, -.49, .46), (.25, .31, .19), UDDER, k=.03, joint=.05, edge=.012, tag="udder"),
)
c.soft(*mirror(
    # the edges of the chest of drawers
    cone("body", (.235, .3, 1.23), (.25, -.55, 1.235), .17, .165, COAT, k=.1, detail=1.3),
    ball("body", (.34, -.6, 1.245), (.12, .15, .115), COAT, k=.07),
    ball("body", (.17, -.93, 1.17), (.12, .1, .13), COAT, k=.08),
    ball("body", (.27, .33, .86), (.25, .22, .36), COAT, k=.12),
    ball("head", (.15, .9, 1.275), (.075, .075, .035), FACE, rot=(-32, -30, 14), k=.04, detail=2.6, tag="brow"),
    ball("head", (.15, .845, 1.05), (.13, .17, .165), FACE, k=.05, detail=1.6),
    cone("earL", (.16, .76, 1.285), (.34, .735, 1.27), .035, .082, COAT, flat=((.1, .8, .6), .34), k=.03, joint=.06, detail=1.8, tag="ear"),
    cone("earL", (.34, .735, 1.27), (.53, .7, 1.215), .082, .022, COAT, flat=((.16, .8, .6), .34), k=.03, detail=1.8, tag="ear"),
    # forelegs: thinner than the responsibility
    ball("legFL", (.265, .34, .64), (.17, .2, .29), COAT, k=.1),
    cone("legFL", (.275, .38, .5), (.285, .42, .37), .115, .085, COAT, k=.06),
    ball("legFL", (.285, .425, .35), (.082, .08, .075), COAT, k=.03, joint=.08),
    cone("shinFL", (.285, .42, .32), (.285, .39, .1), .068, .062, LEG, k=.04, joint=.09, edge=.09),
    # hind legs: hams that go in, hocks that stick out
    ball("legBL", (.28, -.63, .7), (.19, .28, .33), COAT, k=.1),
    cone("legBL", (.285, -.64, .5), (.3, -.685, .38), .13, .088, COAT, k=.07),
    cone("shinBL", (.3, -.695, .37), (.3, -.64, .1), .08, .062, LEG, k=.04, joint=.09, edge=.09),
))
# The jaw is its own shell. It has been chewing since the last government.
c.soft(
    cone("jaw", (0, .8, .945), (0, 1.02, .876), .12, .1, FACE, group="jaw", detail=2, tag="jaw"),
    ball("jaw", (0, 1.05, .862), (.142, .088, .074), FACE, group="jaw", k=.04, detail=2, tag="jaw"),
)

# The horns are a formality.
STUB = [(.1, .785, 1.37), (.15, .78, 1.425), (.19, .785, 1.465), (.205, .8, 1.495)]
TOE = [(.046, 0), (.055, .045), (.044, .105)]


def onto(*pts, lift=.004):
    """Lays points down on the scalp."""
    P = c._settle(c.parts[:-2], np.array(pts, float) * (1, -1, 1), 6)
    return [tuple(q) for q in (P + c._normal(c.parts[:-2], P) * lift) * (1, -1, 1)]


# Sparse. Combed across from the left, in the hope that nobody looks from above.
COMB = [((.085, .8), (.02, .84), (-.055, .865), (-.12, .86)), ((.075, .83), (.02, .88), (-.04, .905), (-.095, .905)),
        ((.06, .85), (.02, .91), (-.02, .945), (-.06, .955)), ((.07, .77), (0, .775), (-.07, .78), (-.135, .8))]
c.crisp(*[tube("head", onto(*[(x, f, 1.44 - .75 * max(f - .8, 0)) for x, f in s]), [.014, .018, .014, .002], TUFT, seg=3, flat=.6, tip=True, sharp=130, tag="hair")
          for s in COMB])
# Nobody will ever see the sole of a hoof: soft edges save 300 corners, which is 25 KB.
c.crisp(*mirror(
    sphere("eyeL", (.186, .925, 1.218), (.024, .034, .031), "#16110F", rot=(0, 36, 0), seg=8, rings=4, sharp=130, raw=True, tag="eye"),
    dome("headLidL", (.182, .921, 1.226), (.038, .052, .038), LID, rot=(-6, 36, 14), seg=8, rings=3, sharp=130, tag="lid"),
    sphere("head", (.18, .924, 1.184), (.027, .05, .016), BAG, rot=(-6, 36, 24), seg=7, rings=3, sharp=130, tag="bag"),
    sphere("head", (.112, 1.178, .995), (.034, .016, .021), "#3A2422", rot=(30, 32, 38), seg=7, rings=3, sharp=130, raw=True, tag="nostril"),
    tube("head", STUB, [.042, .038, .03, .016], HORN, seg=7, sharp=130, tag="horn"),
    lathe("belly", (.085, -.4, .238), [(0, 0), (.02, .012), (.026, .06)], TEAT, seg=5, sharp=130, tag="teat"),
    lathe("belly", (.085, -.58, .238), [(0, 0), (.02, .012), (.026, .06)], TEAT, seg=5, sharp=130, tag="teat"),
    lathe("shinFL", (.243, .395, 0), TOE, HOOF, seg=6, squash=(.9, 1.5), sharp=130, tag="hoof"),
    lathe("shinFL", (.327, .395, 0), TOE, HOOF, seg=6, squash=(.9, 1.5), sharp=130, tag="hoof"),
    lathe("shinBL", (.258, -.625, 0), TOE, HOOF, seg=6, squash=(.9, 1.5), sharp=130, tag="hoof"),
    lathe("shinBL", (.342, -.625, 0), TOE, HOOF, seg=6, squash=(.9, 1.5), sharp=130, tag="hoof"),
))

# The map on the black-and-white coat: centre (x, f, u), radius. No country on it exists any more.
SPOTS = [((.4, .38, 1.02), .3), ((.3, .26, 1.3), .19), ((.53, -.4, .86), .25), ((.42, -.62, 1.14), .26), ((.12, -1.0, .96), .17), ((-.3, .18, 1.3), .24),
         ((-.5, .14, 1.02), .25), ((-.54, -.06, .8), .17), ((-.4, -.7, 1.14), .25), ((-.42, -.86, .92), .2), ((-.5, -.62, .86), .18), ((-.28, .64, 1.0), .17), ((.17, .89, 1.25), .125)]


# The belt first, and one cut for each of its edges: the triangles on a back this straight are longer than it is wide.
c.stencil("beltFore", lambda v: .16 + (v.noise(.3, 5) - .5) * .09 - v.f)
c.stencil("beltAft", lambda v: v.f + .34 + (v.noise(.3, 6) - .5) * .09)


@c.stencil("patch")
def patch(v):
    """Neighbouring spots run into each other like wet paint."""
    near = np.sum([np.exp(-3 * (np.linalg.norm(v.pos - p, axis=1) / r) ** 2) for p, r in SPOTS], 0)
    return .3 * (1 + .4 * (v.noise(.3, 3) - .5) - np.sqrt(-np.log(np.maximum(near, 1e-30)) / 3))


def nose(v, top):
    """The end of the face: everything in front of the cheeks and below an arch that starts at `top`."""
    return np.minimum.reduce([(v.f - 1.12) * .74 - (v.u - 1.06) * .67 + .25 * np.abs(v.x) + (top - 1.09) * .7, v.f - .9, (top - .12 * np.abs(v.x) - v.u) * .8])


c.stencil("mask", lambda v: v.f - .7 - .22 * (1.2 - v.u) + (v.noise(.12, 4) - .5) * .05)
c.stencil("pink", lambda v: nose(v, 1.09))
c.stencil("ring", lambda v: nose(v, 1.17))
c.stencil("mouth", lambda v: np.minimum.reduce([.007 - v.other, (v.f - .97) * .5, (v.u - .8) * .8]))


@c.paint
def paint(v, coat, col):
    """Markings that follow the animal instead of a part."""
    def put(mask, name):
        m = np.clip(mask * np.ones(len(v.x)), 0, 1)[:, None]
        col[:] = col * (1 - m) + np.array(rgb(name)) * m
    hide = ~(v.tag("horn") | v.tag("hoof") | v.tag("eye") | v.tag("nostril") | v.tag("udder") | v.tag("teat") | v.tag("bag") | v.tag("lid"))
    ear, face = v.tag("ear"), v.inside("mask") & ~v.tag("ear")
    if coat == 0:
        put(hide * (v.inside("patch") | ear), BLACK)
        put((v.tag("lid") | v.tag("bag")) * (v.x > 0), "#7A6C68")
    if coat == 1:
        put(hide * face * np.clip((v.f - .72) / .12, 0, 1) * .88, "#46302A")
        put(hide * np.clip((v.u - 1.22) / .2, 0, 1) * (v.f < .6) * .35, "#8F6038")
        put(hide * v.inside("ring") * ~v.tag("lap"), "#DCC29C")
    if coat == 2:
        put(hide * face, WHITE)
        put(hide * np.clip((.2 - v.u) / .03, 0, 1), WHITE)
    if coat == 3:
        put(hide * v.inside("beltFore") * v.inside("beltAft"), WHITE)
    put(ear * (v.nrm[:, 1] > .1) * np.clip((np.abs(v.x) - .22) / .03, 0, 1) * np.clip((.46 - np.abs(v.x)) / .1, 0, 1) * .8, EARIN[coat])
    put(hide * v.inside("pink") * ~v.tag("lap"), MUZZLE[coat])
    mouth = v.inside("mouth") & hide
    put(mouth, "#4A2320")
    put(mouth * v.tag("jaw") * np.clip((.085 - np.abs(v.x)) / .03, 0, 1) * (v.nrm[:, 2] > .35), "#BE6C60")
    put(v.tag("horn") * np.clip((v.u - 1.44) / .04, 0, 1), HORN_TIP)
    return col


def _sealed(decimate):
    """Keeps the spine on the mirror plane while the mesh is thinned out, see pig.py. Otherwise she comes apart at the nose."""
    def run(pts, quads, parts, budget, half):
        P, F = decimate(pts, quads, parts, budget, half)
        if half:
            E, n = np.unique(np.sort(np.concatenate((F[:, :2], F[:, 1:], F[:, ::2])), 1), axis=0, return_counts=True)
            P[np.unique(E[n == 1]), 0] = 0
        return P, F
    return run


c._decimate = _sealed(c._decimate)

LEGS = ("FL", "FR", "BL", "BR")
for leg in LEGS:
    c.limb(leg, "leg" + leg, "shin" + leg, sole=.1)
c.jiggle("earL", stiff=110, damp=8, limit=32)
c.jiggle("neckLap", stiff=120, damp=6, limit=26)
c.jiggle("tail", stiff=90, damp=7, limit=40)
c.jiggle("tailTip", stiff=60, damp=5, limit=55)


# ---------------------------------------------------------------- acting
def breathe(p, t, period, depth=.014):
    k = wave(t, period)
    p.scale("belly", x=1 + depth * k, u=1 + depth * k)


def lids(p, k):
    """-1 = a cabinet meeting, 0 = as usual, 1 = somebody has read the file."""
    p.eyes(1 + (.3 if k > 0 else .62) * k)
    for s in "LR":
        p.move("headLid" + s, u=.019 * k, f=-.01 * max(k, 0))


def chew(p, k, size=1.0):
    """One grind, k = phase in cycles: down, across, and shut on the other side. Nothing else on the animal hurries either."""
    a = 2 * math.pi * k
    p.move("jaw", x=.036 * size * math.sin(a), u=-.006 * size * (1 - math.cos(a)))
    p.rot("jaw", pitch=-4.5 * size * (1 - math.cos(a)) / 2, yaw=6.5 * size * math.sin(a), roll=-3 * size * math.sin(a))


def flick(t, at, size=1.0):
    return size * (bump(t, at, at + .09, at + .2) + .6 * bump(t, at + .2, at + .29, at + .42))


def each(p, legs=LEGS, out=0.0, **kw):
    for leg in legs:
        p.foot(leg, x=out if leg[1] == "L" else -out, **kw)


def lower(p, front, hind):
    """Lets the two ends of the building down separately, in metres."""
    s = (hind - front) / .94
    p.rot("body", pitch=math.degrees(math.asin(clamp(s, -.9, .9))))
    p.move("body", u=-front - .51 * s)


def sit(p, k):
    """What hangs has to go somewhere when the rest arrives: up and out."""
    p.scale("belly", x=1 + .05 * k, u=1 - .1 * k)
    p.move("belly", u=.02 * k)


def swat(p, t, at, side=1):
    """The tail goes round after a fly. There is no fly. There is a principle."""
    k = keys(t, (at, 0), (at + .16, -.35), (at + .4, 1, "out"), (at + .62, -.3), (at + .85, 0))
    p.rot("tail", yaw=-8 * side * k, roll=-34 * side * k)
    p.rot("tailTip", roll=-38 * side * k)


# Nothing here is in a hurry, so most clips get by with 15 or 20 keys a second and save her 30 KB.
@c.clip("Idle", 7, loop=True, rate=15)
def idle(t, p):
    breathe(p, t, 3.5)
    # last week's lunch, reconsidered
    cud = ease(t, .25, .5) * (1 - ease(t, 2.45, 2.7))
    chew(p, (t - .3) * 1.5, cud)
    p.rot("head", yaw=2.5 * cud * wave(t - .3, 1 / 1.5, -.1), roll=1.5 * cud * wave(t - .3, 1 / 1.5), pitch=2 * cud)
    lids(p, -.35 * cud)
    # a slow look over the estate
    look = keys(t, (2.75, 0), (3.5, 1), (4.7, 1), (5.45, 0))
    p.rot("neck", yaw=14 * look, pitch=2 * look)
    p.rot("head", yaw=17 * look, roll=-3 * look, pitch=3 * look)
    p.blink(t, 2.6, 4.1, speed=.55)
    # and a sigh about the state of it
    sigh = keys(t, (5.3, 0), (5.65, .5), (6.2, -1), (6.9, 0))
    p.rot("neck", pitch=4 * sigh)
    p.rot("head", pitch=-2 * sigh)
    p.scale("belly", x=1 + .022 * sigh, u=1 + .022 * sigh)
    p.move("body", u=.008 * sigh)
    p.rot("jaw", pitch=-5 * bump(t, 5.75, 6.0, 6.35))
    p.blink(t, 5.95, speed=.4)
    p.rot("earL", roll=-26 * flick(t, 1.5), yaw=12 * flick(t, 1.5))
    p.rot("earR", roll=26 * flick(t, 3.85), yaw=-12 * flick(t, 3.85))
    swat(p, t, .9)
    swat(p, t, 4.75, -1)
    lean = keys(t, (.5, 0), (1.5, 1), (3.3, 1), (4.5, -.8), (5.6, -.8), (6.8, 0))
    p.move("body", x=.02 * lean, u=-.005 * abs(lean))
    p.rot("body", roll=1.1 * lean)
    p.move("belly", x=.012 * keys(t, (.8, 0), (1.8, 1), (3.6, 1), (4.8, -.8), (5.8, -.8), (7, 0)))


WALK = c.gait("walk", period=28 / 30, stride=1.15 * 18 / 30, duty=18 / 28)


def thud(k):
    """Weight arriving: quickly down, slowly forgiven. k in cycles."""
    return keys(k % 1, (0, 0), (.3, 1, "io"), (1, 0))


@c.clip("Walk", 28 / 30, loop=True)
def walk(t, p):
    """Every step is put down, signed, and filed."""
    T = WALK.period
    for leg, ph in (("BL", 0), ("FL", .25), ("BR", .5), ("FR", .75)):
        down, s = WALK.step(p, t, leg, ph, lift=.085, f=.0 if leg[0] == "F" else .03, x=-.035 if leg[1] == "L" else .035, peak=.5)
        # the shoulder goes along, rises under load and hangs when there is none
        p.move("leg" + leg, f=-.28 * p.feet[leg][1], u=.016 * math.sin(math.pi * s) * (1 if down else -1))
    fore, aft = thud(2 * (t / T - .25)), thud(2 * t / T)
    lower(p, .034 + .02 * fore, .034 + .02 * aft)
    p.move("body", x=.03 * wave(t, T, .04))
    p.rot("body", roll=2.6 * wave(t, T, .04), yaw=-2.4 * wave(t, T, .3))
    # the stomach attends the same walk a little later
    p.move("belly", x=.026 * wave(t, T, -.14), u=-.016 * thud(2 * t / T - .28))
    p.rot("belly", roll=3.5 * wave(t, T, -.14))
    p.rot("neck", pitch=-2 - 3.6 * wave(t, T / 2, -.3), yaw=2.6 * wave(t, T, .3), roll=-1.4 * wave(t, T, .04))
    p.rot("head", pitch=-1 + 1.6 * wave(t, T / 2, -.42), roll=-1.6 * wave(t, T, .0))
    p.both("ear", roll=5 * wave(t, T / 2, -.1))
    p.rot("tail", roll=9 * wave(t, T, .1))
    p.rot("tailTip", roll=12 * wave(t, T, -.05))
    lids(p, -.3)


RUN = c.gait("run", period=16 / 30, stride=3.6 * 4 / 30, duty=4 / 16)


@c.clip("Run", 16 / 30, loop=True, rate=60)
def run(t, p):
    """An avalanche, with the same expression as the mountain."""
    T = RUN.period
    for leg, ph in (("BL", 0), ("BR", 2 / 16), ("FL", 8 / 16), ("FR", 10 / 16)):
        front = leg[0] == "F"
        RUN.step(p, t, leg, ph, lift=.19 if front else .16, f=.03 if front else .02, x=-.03 if leg[1] == "L" else .03, peak=.55)
        p.move("leg" + leg, f=-.3 * p.feet[leg][1], u=.12 * p.feet[leg][2])
    a = 2 * math.pi * (t - .1) / T
    p.move("body", u=-.022 - .052 * math.cos(2 * a), f=.03 * wave(t, T, .1))
    p.rot("body", pitch=8.5 * math.cos(a), roll=3 * math.sin(a), yaw=1.5 * math.cos(a))
    # everything that is not bone arrives late, and then all at once
    lag = 2 * a - 1.6
    p.move("belly", u=-.05 * math.cos(lag), f=-.03 * math.cos(a - 1.1), x=.02 * math.sin(a - .8))
    p.scale("belly", x=1 + .055 * math.cos(lag), u=1 - .05 * math.cos(lag), f=1 - .025 * math.cos(lag))
    p.rot("belly", pitch=5 * math.cos(a - 1.2), roll=3 * math.sin(a - .8))
    p.rot("neck", pitch=-15 - 9 * math.cos(a - .55))
    p.rot("head", pitch=6 - 4 * math.cos(a - .95), roll=2 * math.sin(a - .5))
    p.rot("neckLap", pitch=16 * math.cos(a - 1.5))
    p.rot("jaw", pitch=-4 - 3 * math.cos(a - 1.4))
    p.both("ear", yaw=24, roll=-6 + 16 * math.cos(2 * a - 1.3))
    p.rot("tail", pitch=-34 + 12 * math.cos(a - 1), roll=6 * math.sin(a))
    p.rot("tailTip", pitch=-38 + 26 * math.cos(a - 2.2))
    lids(p, .15)


@c.clip("Act1", 2.4, rate=20)
def graze(t, p):
    """One mouthful, torn off on principle. Then the jaw goes sideways until further notice. Swallows at 1.5 s and carries on."""
    down = keys(t, (.03, 0), (.17, -.1), (.52, 1), (.68, 1.02), (1.0, -.05, "out"), (1.18, 0))
    dip = max(down, 0)
    lower(p, .135 * dip - .01 * min(down, 0), .02 * dip)
    p.move("body", f=.03 * dip)
    each(p, ("FL", "FR"), out=.11 * dip, f=.13 * dip)
    p.rot("neck", pitch=-67 * down)
    p.rot("head", pitch=17 * down)
    p.move("neck", u=-.08 * dip, f=.03 * dip)
    # clamp, lean, rip
    tug = bump(t, .53, .59, .66) + 1.5 * bump(t, .64, .71, .86)
    p.rot("neck", pitch=5 * tug)
    p.rot("head", yaw=9 * (bump(t, .53, .59, .66) - 1.2 * bump(t, .64, .71, .86)), roll=8 * tug)
    p.move("body", f=-.025 * tug)
    p.rot("jaw", pitch=-21 * keys(t, (.24, 0), (.45, 1), (.55, 0, "in")))
    # the proceedings
    k = ease(t, .9, 1.02) * (1 - ease(t, 2.1, 2.28)) * (1 - .9 * bump(t, 1.38, 1.49, 1.62))
    chew(p, (t - .94) * 2.35, 1.3 * k)
    p.rot("head", pitch=4 * ease(t, .92, 1.1) * (1 - ease(t, 2.05, 2.35)), yaw=-4 * k * wave(t - .94, 1 / 2.35, -.06), roll=2.6 * k * wave(t - .94, 1 / 2.35))
    lids(p, -.85 * ease(t, .8, 1.0) * (1 - ease(t, 2.1, 2.34)))
    # the swallow: chin out, dewlap up, done
    s = bump(t, 1.34, 1.5, 1.74)
    p.rot("neck", pitch=5 * s)
    p.rot("head", pitch=8 * s)
    p.move("neckLap", u=.045 * bump(t, 1.34, 1.46, 1.58) - .03 * bump(t, 1.48, 1.6, 1.78), f=.03 * s)
    p.rot("neckLap", pitch=12 * s)
    p.rot("earL", roll=-24 * flick(t, 1.66), yaw=10 * flick(t, 1.66))
    swat(p, t, 1.2)
    p.scale("belly", x=1 + .016 * bump(t, 1.5, 1.75, 2.2))


@c.clip("Act2", 2.6, jiggle=.8, rate=20)
def wallow(t, p):
    """Kneels, sits, rolls one flank into the mud, and gets up hind end first like a man leaving a low sofa. Peak at 1.3 s."""
    fore = keys(t, (.08, 0), (.42, 1, "in"), (.5, .93, "out"), (.58, 1), (1.98, 1), (2.14, 1.04), (2.4, -.04, "out"), (2.54, 0))
    aft = keys(t, (.38, 0), (.72, 1, "in"), (.79, .95, "out"), (.86, 1), (1.7, 1), (1.78, 1.02), (2.06, -.06, "out"), (2.2, 0))
    lower(p, .315 * fore, .315 * aft)
    over = keys(t, (.74, 0), (.84, -5), (1.12, 60), (1.21, 54), (1.31, 63), (1.42, 56), (1.5, 60), (1.8, -4), (1.9, 0))
    th = math.radians(over)
    k = ease(over, 5, 52)
    rub = ease(t, 1.04, 1.14) * (1 - ease(t, 1.46, 1.56)) * wave(t - 1.04, .22)
    p.rot("root", roll=-over, yaw=3 * rub)
    p.move("root", x=.44 * math.sin(th), f=.03 * rub)
    f, a = clamp(fore), clamp(aft)
    # forelegs fold under, hind legs fold beside; the upper pair floats up when she goes over
    for s, x in (("L", 1), ("R", -1)):
        top, low = (k, 0) if s == "L" else (0, k)
        p.foot("F" + s, f=-.24 * f + .2 * top, u=.05 * f + .08 * top + .14 * low, x=x * (.03 * f + .05 * top - .14 * low))
        p.foot("B" + s, f=.2 * a + .12 * top, u=.035 * a + .09 * top + .14 * low, x=x * (.1 * a + .05 * top - .2 * low))
        for end in "FB":
            p.move("leg" + end + s, x=-x * .09 * low, u=.07 * low)
    sit(p, a * (1 - k))
    p.move("belly", x=.035 * bump(t, 1.1, 1.2, 1.34) - .03 * bump(t, 1.72, 1.84, 2.0), u=.02 * bump(t, .7, .78, .95))
    p.scale("belly", x=1 + .05 * bump(t, .68, .77, .95), u=1 - .03 * bump(t, .68, .77, .95))
    # the head does not take part
    p.rot("neck", roll=.48 * over, pitch=-9 * bump(t, .02, .2, .5) + 5 * f * (1 - k) + 7 * k - 15 * bump(t, 1.84, 2.02, 2.24))
    p.rot("head", roll=.36 * over, pitch=4 * k + 9 * bump(t, 1.86, 2.04, 2.3) - 7 * bump(t, .06, .25, .5), yaw=2 * rub)
    p.both("ear", roll=-14 * bump(t, .68, .8, 1.0) + 8 * k)
    lids(p, -.9 * ease(t, .9, 1.1) * (1 - ease(t, 1.5, 1.75)))
    swat(p, t, 1.0)
    # upright. Chin up. Nobody saw anything.
    p.rot("head", pitch=5 * bump(t, 2.28, 2.42, 2.58))
    p.blink(t, 2.3, speed=.8)
    p.ground()


@c.clip("Call", 1.5)
def moo(t, p):
    """A statement to the house. Chin up, and it takes as long as it takes."""
    pull = bump(t, 0, .2, .4)
    out = keys(t, (.16, 0), (.46, 1, "back"), (1.05, .94), (1.44, 0))
    hum = out * ease(t, .42, .52) * (1 - ease(t, .98, 1.12)) * wave(t, 2 / 15)
    p.rot("neck", pitch=-7 * pull + 8 * out)
    p.rot("head", pitch=-9 * pull + 26 * out + .9 * hum)
    p.move("head", f=.045 * out - .015 * pull, u=.012 * out)
    p.rot("jaw", pitch=-27 * keys(t, (.22, 0), (.42, .75), (.7, 1), (1.02, .62), (1.24, 0, "in")) + 1.2 * hum)
    p.move("jaw", f=.014 * out)
    p.rot("neckLap", pitch=7 * out + 4 * hum)
    p.both("ear", yaw=20 * out, roll=8 * pull - 9 * out)
    lids(p, -.9 * keys(t, (.2, 0), (.45, 1), (1.05, 1), (1.35, 0)))
    p.move("body", u=-.012 * pull + .004 * out, f=-.02 * pull + .022 * out)
    p.rot("body", pitch=1.6 * out)
    p.scale("belly", x=1 + .04 * pull - .04 * out, u=1 + .035 * pull - .03 * out)
    p.rot("tail", pitch=-16 * out)


@c.clip("Startle", 8 / 30, still=True)
def startle(t, p):
    k = keys(t, (0, 0), (.1, 1.15, "out"), (.267, 1))
    p.move("body", u=-.022 * k, f=-.055 * k)
    p.rot("body", pitch=1.5 * k)
    p.scale("belly", x=1 + .035 * k, u=1 - .03 * k)
    p.rot("neck", pitch=9 * k)
    p.rot("head", pitch=-4 * k, yaw=4 * k)
    p.rot("jaw", pitch=-11 * k)
    p.both("ear", roll=-30 * k, yaw=-14 * k)
    p.rot("tail", pitch=-28 * k)
    lids(p, k)
    hop = bump(t, .0, .06, .13)
    each(p, ("FL", "FR"), out=.055 * min(k, 1), f=.08 * min(k, 1), u=.03 * hop)
    each(p, ("BL", "BR"), out=.05 * min(k, 1), f=-.11 * min(k, 1), u=.03 * hop)


@c.clip("Rest", 6, loop=True, rate=15)
def rest(t, p):
    """Adjourned. Chin on the ground, forelegs filed underneath."""
    k = wave(t, 3)
    p.scale("belly", x=1 + .028 * k, u=1 + .03 * k)
    p.move("belly", u=.012 * k)
    lower(p, .33, .315)
    sit(p, 1)
    for s, x in (("L", 1), ("R", -1)):
        p.foot("F" + s, f=-.24, u=.085, x=.03 * x)
        p.foot("B" + s, f=.2, u=.035, x=.1 * x)
    p.move("neck", u=-.06, f=.03)
    p.rot("neck", pitch=-46 + 1.2 * wave(t, 3, -.1))
    p.rot("head", pitch=27 - .5 * k, roll=4)
    # the exhale leaves through the lips
    puff = max(0.0, wave(t, 3, .45)) ** 2
    p.rot("jaw", pitch=-2.5 * puff)
    p.both("ear", roll=13)
    p.rot("earL", roll=-30 * flick(t, 3.9), yaw=14 * flick(t, 3.9))
    p.rot("tail", pitch=6, roll=20 * bump(t, 1.6, 2.0, 2.9))
    p.rot("tailTip", pitch=-24, roll=24 * bump(t, 1.7, 2.1, 3.0))
    lids(p, -1)
    p.eyes(0)


@c.clip("Stare", 2.6, loop=True, jiggle=.5)
def stare(t, p):
    """Body at an angle, face dead on the lens (straight ahead). Chews once. Stops. Blinks, on the record."""
    breathe(p, t, 2.6, .01)
    p.rot("body", yaw=15)
    p.rot("neck", yaw=-4, pitch=-2)
    p.rot("head", yaw=-11, pitch=1, roll=1.5 * wave(t, 2.6))
    p.both("ear", roll=6)
    chew(p, (t - .35) * 1.5, 1.1 * ease(t, .35, .5) * (1 - ease(t, .9, 1.02)))
    lids(p, .75)
    p.blink(t, 1.55, speed=.24)


@c.clip("Caught", 1.6, still=True)
def caught(t, p):
    """Gasp, lock, consider it, resign."""
    g = keys(t, (0, 0), (.09, 1.12, "out"), (.17, 1))
    each(p, ("FL", "FR"), out=.045 * g, f=.06 * g)
    each(p, ("BL", "BR"), out=.045 * g, f=-.06 * g)
    p.rot("neck", pitch=7 * g)
    p.rot("head", pitch=3 * g)
    p.rot("jaw", pitch=-22 * g)
    p.both("ear", roll=-30 * g)
    p.rot("tail", pitch=-34 * g)
    lids(p, 1.1 * g)
    shiver = (1 if round(t * 30) % 2 else -1) * ease(t, .17, .22) * (1 - ease(t, .5, .6))
    p.move("root", x=.005 * shiver)
    fall = keys(t, (.46, 0), (.68, 6), (.76, 8, "lin"), (1.12, 91, "fall"), (1.22, 83, "out"), (1.33, 92, "in"), (1.42, 88), (1.5, 90))
    th = math.radians(fall)
    p.rot("root", roll=-fall)
    p.move("root", x=-.36 * (1 - math.cos(th)) + .78 * math.sin(th) ** 2)
    p.move("belly", x=-.045 * spring(t, 1.12, 3, 6))
    # the head arrives last, and lies down as if it had been its own idea
    down = ease(fall, 45, 88)
    p.rot("neck", roll=-4 * down, yaw=-17 * down)
    p.rot("head", roll=-5 * down, yaw=-9 * down)
    p.rot("earR", roll=-42 * down)
    each(p, out=.03 * ease(fall, 50, 90))
    p.ground()


seal(c)
main(c)
