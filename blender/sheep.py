"""The sheep. A cloud on four sticks that votes with the majority. See lib.py for how this file works, goat.py for its opposite.
blender -b --factory-startup --python blender/sheep.py -- build | look out.png | sheet outdir [Clip,Clip] | check"""
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *  # noqa: E402,F403

c = Character("sheep", tris=2400, voxel=0.0105, coats=4, joint=0.07, edge=0.02, wonk=0.003, shut=.05)

c.bones(
    ("root", None, (0, 0, 0), (0, .2, 0)),
    ("body", "root", (0, -.06, .46), (0, .2, .46)),
    ("belly", "body", (0, -.1, .48), (0, .1, .48)),
    ("woolTop", "body", (0, -.1, .4), (0, -.1, .8)),            # the fleece hangs on three springs: top, left, right
    ("woolL", "body", (.06, -.1, .56), (.36, -.1, .56)),
    ("neck", "body", (0, .2, .54), (0, .36, .72)),
    ("head", "neck", (0, .36, .72), (0, .59, .7)),
    ("headWool", "head", (0, .39, .76), (0, .39, .86)),
    ("jaw", "head", (0, .405, .675), (0, .56, .645)),
    ("jawTongue", "jaw", (0, .47, .665), (0, .56, .665)),
    ("tail", "body", (0, -.47, .6), (0, -.545, .44)),
    ("eyeL", "head", (.078, .46, .738), (.078, .46, .78)),
    ("earL", "head", (.07, .385, .762), (.25, .356, .728)),
    ("legFL", "body", (.15, .16, .42), (.15, .18, .215)),
    ("shinFL", "legFL", (.15, .18, .215), (.15, .165, 0)),
    ("legBL", "body", (.15, -.3, .42), (.155, -.345, .215)),
    ("shinBL", "legBL", (.155, -.345, .215), (.155, -.32, 0)),
)

#        cream      black face  chocolate   grey badger
WOOL = ["#E3CD9B", "#DFD8C9", "#5F4030", "#A3A3A0"]
WTOP = ["#EAD8AC", "#E7E0D2", "#7B583F", "#B1B0AB"]
WLOW = ["#DCC392", "#D6CDBB", "#50342A", "#A3A3A0"]
FACE = ["#CFAE84", "#2F2927", "#3A261C", "#DAD4C6"]
NOSE = ["#A97C6B", "#4B413E", "#5E4138", "#BBA79B"]
LEG = ["#745740", "#2C2624", "#38251A", "#332D2B"]
HOOF = ["#4A3A30", "#1F1A18", "#221813", "#211C1A"]
EARIN = ["#C98F7C", "#6D5650", "#8A6250", "#B98F86"]
DUSK = ["#A98A58", "#A79B8C", "#3A2217", "#5E5C5C"]
DARK = "#332D2B"

# ---------------------------------------------------------------- the cloud
MID, RAD = np.array((0, -.095, .504)), np.array((.252, .345, .212))


def puffs(n=38, seed=5):
    """Lumps on an egg, evenly strewn and then nudged, so that no two committee members are identical."""
    rng = np.random.default_rng(seed)
    out = []
    for i in range(n):
        h = 1 - 2 * (i + .5) / n
        a = i * 2.39996 + .6
        d = np.array((math.sqrt(1 - h * h) * math.cos(a), math.sqrt(1 - h * h) * math.sin(a), h)) + rng.normal(0, .055, 3)
        d /= np.linalg.norm(d)
        x, f, u = MID + d * RAD
        r = .112 + .02 * rng.random()
        if f > .16 and u > .5:                                  # the neck comes through here
            continue
        side = {"woolL" if x > 0 else "woolR": .8, "belly": .2}
        top = {"woolTop": .85, "body": .15}
        bone = top if d[2] > .62 else "belly" if d[2] < -.5 else side if abs(d[0]) > .5 else {"body": .6, "woolTop": .4}
        low = d[2] < -.38
        col = WTOP if d[2] > .5 else WLOW if low else WOOL
        out.append(ball(bone, (x, f, u), (r, r * 1.04, r * .96), col, k=.018, joint=.12, edge=.006, group="fleece", tag="low" if low else "puff", detail=.4))
    return out


c.soft(
    ball("belly", (0, -.11, .485), (.285, .385, .24), WOOL, group="fleece", joint=.12, tag="core", detail=.4),
    ball("body", (0, .12, .5), (.25, .2, .24), WOOL, group="fleece", k=.08, joint=.12, tag="core", detail=.4),
    cone({"body": .4, "neck": .6}, (0, .17, .56), (0, .31, .665), .17, .12, WOOL, group="fleece", k=.06, joint=.12, tag="core", detail=.4),
    *puffs(),
    # the collar: lumps that have to go wherever the head goes
    *[ball({"body": 1 - w, "neck": w}, p, r, col, k=.018, joint=.1, edge=.006, group="fleece", tag="puff", detail=.5) for p, r, w, col in (
        ((.105, .23, .665), .1, .6, WTOP), ((-.11, .22, .66), .104, .6, WTOP), ((.012, .27, .735), .09, .75, WTOP),
        ((.124, .33, .608), .1, .75, WOOL), ((-.121, .335, .6), .102, .75, WOOL), ((.002, .365, .555), .098, .7, WOOL),
        ((-.075, .295, .445), .11, .3, WOOL), ((.09, .28, .44), .112, .3, WOOL))],
    cone("tail", (0, -.49, .57), (0, -.505, .45), .06, .05, WOOL, k=.018, joint=.07, group="fleece", tag="puff", detail=.5),
)
# A hat nobody asked about.
c.soft(
    ball("headWool", (.008, .393, .797), (.068, .07, .064), WTOP, group="cap", k=.015, tag="puff", detail=1.6),
    ball("headWool", (.058, .366, .782), .053, WTOP, group="cap", k=.015, tag="puff", detail=1.6),
    ball("headWool", (-.057, .37, .78), .056, WTOP, group="cap", k=.015, tag="puff", detail=1.6),
    ball("headWool", (-.008, .452, .793), (.05, .046, .042), WTOP, group="cap", k=.015, tag="puff", detail=1.6),
)

# ---------------------------------------------------------------- what is not wool
c.soft(
    cone("neck", (0, .22, .57), (0, .37, .7), .095, .088, FACE, detail=.3),
    ball("head", (0, .41, .725), (.088, .11, .092), FACE, k=.04, detail=1.7),
    cone("head", (0, .45, .72), (0, .556, .682), .08, .057, FACE, flat=((1, 0, 0), .86), k=.04, detail=2),
    ball("head", (0, .48, .755), (.046, .095, .032), FACE, rot=(-19, 0, 0), k=.03, detail=1.7),
    ball("head", (0, .571, .69), (.044, .037, .034), FACE, k=.025, detail=2.2, tag="nose"),
)
c.soft(*mirror(
    ball("head", (.021, .562, .673), (.032, .037, .034), FACE, k=.016, detail=2.2, tag="nose"),      # split lip, for the grass
    cone("earL", (.068, .385, .762), (.16, .375, .763), .023, .045, FACE, flat=((.05, .35, 1), .4), k=.02, joint=.03, detail=2.2, tag="ear"),
    cone("earL", (.16, .375, .763), (.25, .356, .728), .045, .02, FACE, flat=((.3, .35, 1), .4), k=.02, detail=2.2, tag="ear"),
    # four sticks
    cone("legFL", (.15, .16, .4), (.15, .18, .22), .05, .034, LEG, k=.03, detail=1.4),
    ball("legFL", (.15, .184, .215), (.034, .035, .036), LEG, k=.02, joint=.05, detail=1.4),
    cone("shinFL", (.15, .178, .2), (.15, .166, .05), .03, .027, LEG, k=.02, joint=.05, detail=1.4),
    cone("legBL", (.15, -.3, .4), (.155, -.34, .22), .056, .035, LEG, k=.03, detail=1.4),
    ball("legBL", (.155, -.346, .215), (.033, .036, .037), LEG, k=.02, joint=.05, detail=1.4),
    cone("shinBL", (.155, -.342, .2), (.155, -.321, .05), .031, .027, LEG, k=.02, joint=.05, detail=1.4),
))
# The jaw is its own shell, so it can open without tearing the face.
c.soft(
    cone("jaw", (0, .385, .655), (0, .52, .641), .05, .04, FACE, flat=((0, 0, 1), .8), group="jaw", detail=3.6, tag="jaw"),
    ball("jaw", (0, .54, .641), (.039, .033, .024), FACE, group="jaw", k=.02, detail=3.6, tag="jaw"),
)

TOE = [(.03, 0), (.039, .012), (.04, .042), (.026, .06)]
c.crisp(tube("jawTongue", [(0, .46, .664), (0, .52, .668), (0, .56, .662)], [.022, .025, .013], "#C4756A", seg=6, flat=.3, tag="tongue"))
c.crisp(*mirror(
    sphere("eyeL", (.077, .46, .746), (.018, .027, .024), "#1B1513", seg=8, rings=4, raw=True, tag="eye"),
    sphere("eyeL", (.0885, .47, .7375), (.006, .0155, .0055), "#1B1513", seg=6, rings=3, raw=True, tag="pupil"),
    dome("head", (.071, .458, .752), (.029, .04, .029), FACE, rot=(-5, -14, 14), seg=8, rings=3, tag="lid"),
    sphere("head", (.023, .603, .69), (.0125, .006, .0065), "#1E1716", rot=(20, 25, 38), seg=6, rings=3, raw=True, tag="nostril"),
    lathe("shinFL", (.15, .17, 0), TOE, HOOF, seg=7, squash=(.95, 1.1), sharp=75, tag="hoof"),
    lathe("shinBL", (.155, -.317, 0), TOE, HOOF, seg=7, squash=(.95, 1.1), sharp=75, tag="hoof"),
))

c.stencil("mouth", lambda v: np.minimum.reduce([-.001 - v.other, (v.f - .45) * .5, (.7 - v.u) * .8]))


def line(v):
    """The badger's stripe seen from the side: height of its middle, from hat to nose, straight through the eye."""
    return np.interp(v.f, (.38, .46, .6), (.795, .748, .694))


# One stencil per side of the stripe, or it slips through the mesh.
c.stencil("stripeTop", lambda v: line(v) + .024 - v.u)
c.stencil("stripeLow", lambda v: v.u - line(v) + .02)


@c.stencil("skirt")
def skirt(v):
    """The badger wears his dark half puff by puff: the edge runs in the grooves."""
    low = v.near("low")
    g = np.full(len(v.x), -1.0)
    ok = np.isfinite(low)
    g[ok] = np.minimum(v.near("puff"), v.near("core") + .03)[ok] - low[ok]
    return g

@c.paint
def paint(v, coat, col):
    """Markings that follow the animal instead of a part."""
    def put(mask, name):
        m = np.clip(mask * np.ones(len(v.x)), 0, 1)[:, None]
        col[:] = col * (1 - m) + np.array(rgb(name)) * m
    wool = v.tag("puff") | v.tag("low") | v.tag("core")
    hide = ~(wool | v.tag("hoof") | v.tag("eye") | v.tag("pupil") | v.tag("nostril") | v.tag("tongue"))
    # between the lumps it is always evening
    deep = np.clip(1 - v.near("core") / .055, 0, 1)
    put(wool * .5 * deep, DUSK[coat])
    face = hide & (v.f > .33) & (v.u > .6)
    if coat == 3:
        put(v.inside("skirt") * (1 - .4 * deep), DARK)
        put(v.inside("stripeTop") * v.inside("stripeLow") * face * ~v.tag("ear") * np.clip((np.abs(v.x) - .012) / .02, 0, 1) * np.clip((.592 - v.f) / .015, 0, 1), DARK)
        put(v.tag("ear") * (v.nrm[:, 2] > -.1) | v.tag("lid"), DARK)
    put(face * np.clip((v.f - .565) / .015, 0, 1) * np.clip((v.u - .665) / .03, 0, 1), NOSE[coat])
    put(v.tag("lid") * (v.u < .757), "#1B1513")              # a lash, so that shut eyes still read as eyes
    put(v.tag("ear") * (v.nrm[:, 2] < -.15) * (np.abs(v.x) > .09) * .8, EARIN[coat])
    mouth = v.inside("mouth") & hide
    put(mouth, "#35191A" if coat in (1, 2) else "#4A2420")
    if coat:
        put(v.tag("eye"), "#D9AE55")
    return col


def _sealed(decimate):
    """Same slit as in the pig: the collapse drags spine vertices off the mirror plane, so put them back."""
    def run(pts, quads, parts, budget, half):
        P, F = decimate(pts, quads, parts, budget, half)
        if half:
            E, n = np.unique(np.sort(np.concatenate((F[:, :2], F[:, 1:], F[:, ::2])), 1), axis=0, return_counts=True)
            P[np.unique(E[n == 1]), 0] = 0
        return P, F
    return run


c._decimate = _sealed(c._decimate)

for leg in ("FL", "FR", "BL", "BR"):
    c.limb(leg, "leg" + leg, "shin" + leg, sole=.034)
c.jiggle("woolTop", stiff=300, damp=9, limit=12)
c.jiggle("woolL", stiff=330, damp=9, limit=13)
c.jiggle("earL", stiff=170, damp=9, limit=40)
c.jiggle("tail", stiff=300, damp=9, limit=35)
seal(c)

LEGS = ("FL", "FR", "BL", "BR")


# ---------------------------------------------------------------- acting
@c.stance
def stance(p):
    """Level. Neither for nor against."""
    p.rot("head", pitch=1)


def breathe(p, t, period, depth=.014):
    k = wave(t, period)
    p.scale("belly", x=1 + depth * k, u=1 + depth * k)


def puff(p, k):
    """All the wool at once, k = share of its own size."""
    for b in ("belly", "woolTop", "woolL", "woolR", "headWool"):
        p.scale(b, 1 + k)


def blinks(p, t, *times, lag=.1, speed=1.0):
    """First one eye, then the other. The message takes a while to get across."""
    for side, late in (("L", 0), ("R", lag)):
        k = 0.0
        for a in times:
            k = max(k, keys(t - late, (a, 0.0), (a + .07 / speed, 1.0), (a + .11 / speed, 1.0), (a + .2 / speed, 0.0)))
        p.scale("eye" + side, u=max(1 - k, c.shut))


def chew(p, k, size=1.0):
    """One sideways grind, k = phase in cycles."""
    a = 2 * math.pi * k
    p.move("jaw", x=.011 * size * math.sin(a))
    p.rot("jaw", pitch=-5 * size * (1 - math.cos(a)) / 2, yaw=6 * size * math.sin(a))


def flick(t, at, size=1.0):
    return size * (bump(t, at, at + .07, at + .16) + .6 * bump(t, at + .17, at + .24, at + .34))


def each(p, legs=LEGS, out=0.0, **kw):
    for leg in legs:
        p.foot(leg, x=out if leg[1] == "L" else -out, **kw)


@c.clip("Idle", 6, loop=True)
def idle(t, p):
    """Looks at whoever spoke last. Agrees. Looks at the one before. Agrees with him too."""
    breathe(p, t, 3)
    k = .005 * wave(t, 3, -.05)
    p.move("woolTop", u=k)
    p.move("woolL", x=k)
    p.move("woolR", x=-k)
    blinks(p, t, .55, 2.75, 5.35)
    look = keys(t, (.8, 0), (1.2, 1), (2.35, 1), (2.8, -.85), (3.9, -.85), (4.35, 0))
    p.rot("neck", yaw=11 * look)
    p.rot("head", yaw=21 * look)
    yes = bump(t, 1.45, 1.58, 1.74) + .7 * bump(t, 1.74, 1.87, 2.04) + bump(t, 3.05, 3.18, 3.34) + .7 * bump(t, 3.34, 3.47, 3.64)
    p.rot("neck", pitch=-4 * yes)
    p.rot("head", pitch=-9 * yes)
    # then back to the matter in hand, which is grass from this morning
    k = ease(t, 4.3, 4.5) * (1 - ease(t, 5.55, 5.8))
    chew(p, (t - 4.3) * 1.8, k)
    p.rot("head", pitch=1.2 * k * wave(t, 1 / 1.8))
    lean = keys(t, (.9, 0), (1.7, 1), (2.5, 1), (3.4, -1), (4.4, -1), (5.3, 0))
    p.move("body", x=.012 * lean, u=-.004 * abs(lean))
    p.rot("body", roll=1.3 * lean)
    p.rot("earL", roll=-30 * flick(t, 2.2))
    p.rot("earR", roll=30 * flick(t, 4.75))
    p.rot("tail", yaw=26 * (flick(t, .3) - flick(t, .5) + flick(t, 4.0) - flick(t, 4.2)))


WALK = c.gait("walk", period=12 / 30, stride=1.4 * 7 / 30, duty=7 / 12)


@c.clip("Walk", 12 / 30, loop=True, rate=60)
def walk(t, p):
    """Follows. The legs hurry, the cloud sways, the face is carried along like a parcel."""
    T = WALK.period
    for leg, ph in (("BL", 0), ("FL", .25), ("BR", .5), ("FR", .75)):
        WALK.step(p, t, leg, ph, lift=.055, f=.0 if leg[0] == "F" else .014, x=-.02 if leg[1] == "L" else .02)
    sway = wave(t, T, .05)
    p.move("body", u=-.03 + .009 * wave(t, T / 2, .1), x=.014 * sway)
    p.rot("body", pitch=1.2 * wave(t, T / 2, .35), roll=3.4 * sway, yaw=-2 * wave(t, T, .3))
    p.rot("neck", pitch=-4 + 1.5 * wave(t, T / 2, .05), yaw=1.4 * wave(t, T, .3), roll=-1.6 * sway)
    p.rot("head", pitch=3 - 2 * wave(t, T / 2, .0), roll=-1.6 * sway)
    p.rot("woolTop", roll=3.5 * wave(t, T, -.1))
    p.move("belly", u=.006 * wave(t, T / 2, -.15))
    p.rot("tail", yaw=18 * wave(t, T, .2))


RUN = c.gait("run", period=12 / 30, stride=4.2 * 2 / 30, duty=2 / 12)


@c.clip("Run", 12 / 30, loop=True, rate=60)
def run(t, p):
    """Both hinds, both fores, both hinds. The fleece is always one bounce behind, the face attends by correspondence."""
    T = RUN.period
    for leg, ph in (("BL", 0), ("BR", .5 / 12), ("FL", 6 / 12), ("FR", 6.5 / 12)):
        front = leg[0] == "F"
        RUN.step(p, t, leg, ph, lift=.12 if front else .105, f=.015 if front else -.005, x=-.02 if leg[1] == "L" else .02, peak=.55)
    a = 2 * math.pi * (t - .045) / T
    p.move("body", u=.0 - .052 * math.cos(2 * a), f=.016 * math.sin(a))
    p.rot("body", pitch=9 * math.cos(a))
    # the head stays where it was told
    p.rot("neck", pitch=-7 - 6 * math.cos(a))
    p.rot("head", pitch=8 - 3.4 * math.cos(a - .1))
    p.move("head", u=.02 * math.cos(2 * a))
    lag = 2 * a - 1.5
    p.move("belly", u=-.016 * math.cos(lag))
    p.scale("belly", x=1 + .035 * math.cos(lag), u=1 - .045 * math.cos(lag))
    p.move("woolTop", u=-.022 * math.cos(lag))
    p.move("woolL", u=-.02 * math.cos(lag - .3), x=.008 * math.cos(lag))
    p.move("woolR", u=-.02 * math.cos(lag - .3), x=-.008 * math.cos(lag))
    p.both("ear", yaw=16, roll=4 + 16 * math.cos(2 * a - 1.3))
    p.rot("tail", pitch=-20 + 22 * math.cos(2 * a - 1.6))


@c.clip("Act1", 2.0)
def graze(t, p):
    """Down, clamp, rip, up. Chews it with the same face. Swallows at 1.3 s, as agreed."""
    down = keys(t, (.02, 0), (.13, -.08), (.42, 1), (.6, 1), (.9, -.03, "out"), (1.02, 0))
    d = max(down, 0)
    p.rot("body", pitch=-8 * down)
    p.move("body", u=-.05 * d, f=.02 * d)
    p.rot("neck", pitch=-82 * down)
    p.move("neck", f=.035 * d)
    p.rot("head", pitch=16 * down)
    each(p, ("FL", "FR"), out=.03 * d, f=.05 * d)
    tug = bump(t, .48, .53, .58) + 1.4 * bump(t, .57, .63, .74)
    p.rot("neck", pitch=7 * tug)
    p.rot("head", yaw=10 * (bump(t, .48, .53, .58) - 1.3 * bump(t, .57, .63, .74)), roll=5 * tug)
    p.move("body", f=-.016 * tug)
    p.rot("jaw", pitch=-25 * keys(t, (.24, 0), (.38, 1), (.46, 0, "in")))
    k = ease(t, .8, .9) * (1 - ease(t, 1.12, 1.22))
    chew(p, (t - .82) * 5, 1.3 * k)
    p.rot("head", roll=2.5 * k * wave(t - .82, .2))
    # the swallow goes down like a motion nobody read
    s = bump(t, 1.14, 1.3, 1.52)
    p.rot("neck", pitch=6 * s)
    p.rot("head", pitch=9 * s)
    p.move("head", u=.014 * s, f=.01 * s)
    gulp = bump(t, 1.22, 1.36, 1.56)
    p.scale("belly", x=1 + .03 * gulp, u=1 + .03 * gulp)
    blinks(p, t, 1.24, lag=.14, speed=.8)
    p.rot("tail", yaw=24 * (flick(t, 1.34) - flick(t, 1.48)))
    breathe(p, t, 2)


@c.clip("Act2", 1.4)
def shake(t, p):
    """Everything that is wool goes left and right until further notice. The face abstains. Worst at 0.7 s."""
    brace = keys(t, (.02, 0), (.2, 1), (.92, .8), (1.12, 0))
    amp = keys(t, (.2, 0), (.42, .7), (.7, 1), (.88, .7), (1.02, 0))
    late = keys(t, (.24, 0), (.48, .7), (.76, 1), (.94, .8), (1.3, 0))
    swing, after = amp * wave(t - .7, .2, .25), late * wave(t - .755, .2, .25)
    each(p, out=.035 * brace)
    p.move("body", u=-.055 * brace + .006 * amp * wave(t, .1), x=-.014 * swing)
    p.rot("body", roll=19 * swing, yaw=-6 * swing)
    p.rot("neck", roll=-10 * swing, yaw=3 * swing, pitch=-4 * brace)
    p.rot("head", roll=-9 * swing, yaw=3 * swing, pitch=3 * brace)
    # the fleece arrives a moment later, and stays a moment longer
    p.rot("woolTop", roll=20 * after)
    for b, x in (("woolL", 1), ("woolR", -1)):
        p.rot(b, roll=15 * after)
        p.move(b, x=.022 * x * late, u=.03 * after * x)
    p.rot("belly", roll=9 * after)
    p.rot("headWool", roll=-16 * after)
    p.rot("tail", yaw=34 * after)
    p.both("ear", roll=10 * late)
    p.rot("earL", roll=22 * after)
    p.rot("earR", roll=22 * after)
    p.eyes(1 - .5 * brace)
    blinks(p, t, 1.03)


@c.clip("Call", 1.1)
def baa(t, p):
    """A minority opinion, read out on behalf of somebody else. Nothing above the mouth takes part."""
    pull = bump(t, 0, .12, .25)
    out = keys(t, (.1, 0), (.25, 1, "back"), (.82, 1), (1.04, 0))
    shiver = out * ease(t, .24, .32) * (1 - ease(t, .78, .88))
    trem = 1 if round(t * 30) % 2 else -1
    p.rot("neck", pitch=-4 * pull + 5 * out)
    p.rot("head", pitch=-5 * pull + 11 * out + 1.3 * trem * shiver)
    p.move("head", f=.028 * out - .01 * pull, u=.012 * out)
    p.rot("jaw", pitch=-33 * keys(t, (.12, 0), (.24, 1, "back"), (.76, .85), (.92, 0, "in")) + 3.5 * trem * shiver)
    tongue = keys(t, (.16, 0), (.3, 1, "back"), (.78, .9), (.9, 0))
    p.move("jawTongue", f=.05 * tongue, u=.013 * tongue)
    p.rot("jawTongue", pitch=-9 * tongue + 4 * trem * shiver)
    p.both("ear", roll=6 * pull + 9 * out + 3 * trem * shiver)
    p.move("body", u=-.01 * pull, f=.008 * out)
    p.rot("body", pitch=1.5 * out)
    p.scale("belly", x=1 + .05 * pull - .04 * out + .006 * trem * shiver, u=1 + .04 * pull - .03 * out)
    p.move("woolL", x=.01 * pull - .008 * out)
    p.move("woolR", x=-.01 * pull + .008 * out)
    p.rot("tail", pitch=-16 * out)
    blinks(p, t, .78, lag=.08)


@c.clip("Startle", 8 / 30, still=True)
def startle(t, p):
    """The wool is informed first."""
    k = keys(t, (0, 0), (.1, 1.2, "out"), (.267, 1))
    puff(p, .055 * k)
    p.move("body", u=.012 * k, f=-.045 * k)
    p.rot("body", pitch=3 * k)
    p.rot("neck", pitch=12 * k)
    p.rot("head", pitch=-13 * k)
    p.move("head", u=.02 * k)
    p.rot("jaw", pitch=-8 * k)
    p.both("ear", roll=-36 * k, yaw=-8 * k)
    p.rot("tail", pitch=-40 * k)
    p.eyes(1 + .35 * min(k, 1))
    hop = bump(t, .0, .06, .13)
    each(p, ("FL", "FR"), out=.035 * min(k, 1), f=.045 * min(k, 1), u=.03 * hop)
    each(p, ("BL", "BR"), out=.035 * min(k, 1), f=-.03 * min(k, 1), u=.03 * hop)


@c.clip("Rest", 5.2, loop=True)
def rest(t, p):
    """A cloud that has come down. The head has been drawn in and will be returned when needed."""
    k = wave(t, 2.6)
    p.scale("belly", x=1.12 + .03 * k, u=.93 + .03 * k)
    p.move("belly", u=.113)
    p.move("woolTop", u=.032 + .014 * k)
    p.move("woolL", x=.035 + .009 * k, u=.012)
    p.move("woolR", x=-.035 - .009 * k, u=.012)
    p.move("body", u=-.318)
    # legs: folded away inside, like the legs of a card table
    p.free()
    for s, x in (("L", -.05), ("R", .05)):
        p.move("legF" + s, x=x, u=.07)
        p.move("legB" + s, x=x, u=.1)
        p.rot("legF" + s, pitch=-82)
        p.rot("shinF" + s, pitch=168)
        p.rot("legB" + s, pitch=100)
        p.rot("shinB" + s, pitch=-172)
    nod = keys(t, (.4, 0), (3.1, 1), (3.35, -.1, "out"), (3.9, 0))
    p.rot("neck", pitch=-20 - 5 * nod + 1.3 * wave(t, 2.6, -.1))
    p.move("head", f=-.045, u=-.03)
    p.rot("head", pitch=10 - 10 * nod, roll=3 * nod)
    p.both("ear", roll=9 + 3 * nod, yaw=-10)
    p.rot("earR", roll=30 * flick(t, 4.4))
    # eats in its sleep
    chew(p, (t - 1.2) * 1.5, .8 * ease(t, 1.1, 1.4) * (1 - ease(t, 2.3, 2.6)))
    p.eyes(0)
    p.move("eyeL", x=-.017)                                     # back into the head, so that only the lash is left
    p.move("eyeR", x=.017)


@c.clip("Stare", 2.6, loop=True, jiggle=.5)
def stare(t, p):
    """Body at an angle, face dead on the lens (straight ahead). There is nobody in there, and he has seen everything."""
    breathe(p, t, 2.6, .008)
    p.rot("body", yaw=14)
    p.rot("neck", yaw=-3, pitch=-2)
    p.rot("head", yaw=-11, pitch=-6)
    p.both("ear", roll=5)
    p.eyes(1.1)
    blinks(p, t, 1.2, lag=.34, speed=.35)


@c.clip("Caught", 1.6, still=True)
def caught(t, p):
    """Gasp, lock, consider it, timber. Lands on wool, so it lands twice."""
    g = keys(t, (0, 0), (.09, 1.12, "out"), (.17, 1))
    each(p, ("FL", "FR"), out=.012 * g, f=.05 * g)
    each(p, ("BL", "BR"), out=.012 * g, f=-.05 * g)
    p.move("body", u=.012 * g)
    p.rot("neck", pitch=11 * g)
    p.rot("head", pitch=-5 * g)
    p.rot("jaw", pitch=-25 * g)
    p.move("jawTongue", f=.03 * g * ease(t, 1.0, 1.12), u=.004 * g)
    p.both("ear", roll=-32 * g)
    p.rot("tail", pitch=-45 * g)
    p.eyes(1 + .35 * g)
    shiver = (1 if round(t * 30) % 2 else -1) * ease(t, .17, .22) * (1 - ease(t, .5, .6))
    p.move("root", x=.004 * shiver)
    fall = keys(t, (.46, 0), (.66, 7), (.72, 9, "lin"), (1.04, 92, "fall"), (1.15, 79, "out"), (1.26, 92, "in"), (1.34, 87, "out"), (1.42, 90, "in"))
    th = math.radians(fall)
    p.rot("root", roll=-fall)
    p.move("root", x=-.15 * (1 - math.cos(th)) + .28 * math.sin(th) ** 2)
    flat = ease(fall, 70, 90)
    p.move("woolR", x=.05 * flat)
    p.scale("belly", x=1 - .05 * flat)
    p.rot("earR", roll=-58 * ease(fall, 40, 88))
    p.ground()


main(c)
