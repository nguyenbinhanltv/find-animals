"""The pig. A loaf with appointments. See lib.py for how this file works, goat.py for its sibling.
blender -b --factory-startup --python blender/pig.py -- build | look out.png | sheet outdir [Clip,Clip] | check"""
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *  # noqa: E402,F403

c = Character("pig", tris=2600, voxel=0.0105, coats=4, joint=0.08, edge=0.022, wonk=0.004, shut=.14)

c.bones(
    ("root", None, (0, 0, 0), (0, .2, 0)),
    ("body", "root", (0, -.06, .46), (0, .2, .46)),
    ("belly", "body", (0, -.1, .46), (0, .1, .46)),
    ("neck", "body", (0, .25, .5), (0, .36, .52)),
    ("head", "neck", (0, .36, .52), (0, .62, .48)),
    ("headSnout", "head", (0, .55, .498), (0, .68, .498)),
    ("jaw", "head", (0, .41, .45), (0, .6, .42)),
    ("tail", "body", (0, -.545, .6), (0, -.68, .6)),
    ("eyeL", "head", (.109, .543, .588), (.109, .543, .62)),
    ("headLidL", "head", (.106, .538, .602), (.106, .538, .64)),
    ("earL", "head", (.105, .365, .685), (.186, .445, .7)),
    ("earTipL", "earL", (.186, .445, .7), (.238, .555, .595)),
    ("legFL", "body", (.155, .185, .42), (.165, .222, .2)),
    ("shinFL", "legFL", (.165, .222, .2), (.168, .2, 0)),
    ("legBL", "body", (.155, -.275, .42), (.166, -.34, .2)),
    ("shinBL", "legBL", (.166, -.34, .2), (.166, -.305, 0)),
)

#        dusty pink  saddleback  ginger     pale, spotted
COAT = ["#D99F92", "#E2AFA1", "#B87A42", "#E9D2C2"]
LEG = ["#CB8F82", "#D69C8E", "#9C6232", "#DDBFAE"]
FACE = ["#DDA497", "#E5B3A5", "#BF8249", "#ECD5C6"]
SNOUT = ["#C47C72", "#CB877C", "#B87C66", "#D7A498"]
EAR = ["#D2948A", "#DAA295", "#A86A32", "#E2C2B2"]
EARIN = ["#C0776D", "#C8837A", "#CB9473", "#D5A297"]
BLACK, GREY = "#3A302D", "#85868A"

# One long loaf. There is no waist, there has never been a waist.
c.soft(
    ball("belly", (0, -.06, .457), (.33, .375, .318), COAT, detail=1.15),
    ball("body", (0, -.335, .5), (.285, .23, .27), COAT, k=.14),
    ball("body", (0, .165, .49), (.285, .24, .285), COAT, k=.14),
    cone("body", (0, -.3, .655), (0, .14, .66), .125, .125, COAT, k=.12),
    cone({"body": .45, "neck": .55}, (0, .24, .505), (0, .36, .525), .215, .19, COAT, k=.1, joint=.1),
    # head: a second, smaller loaf
    ball("head", (0, .42, .54), (.186, .16, .172), FACE, k=.05, detail=1.4),
    cone("head", (0, .48, .51), (0, .545, .504), .112, .094, FACE, k=.045, detail=1.6),
    ball("headSnout", (0, .6, .502), (.097, .03, .08), FACE, k=.03, joint=.05, detail=1.3, tag="snout"),
)
c.soft(*mirror(
    ball("head", (.095, .415, .46), (.098, .115, .09), FACE, k=.06, detail=1.2),
    ball("head", (.094, .515, .645), (.052, .05, .026), FACE, rot=(-34, -26, 16), k=.03, detail=1.8, tag="brow"),
    cone("earL", (.118, .375, .688), (.182, .44, .702), .054, .074, EAR, flat=((.05, .3, 1), .38), k=.03, joint=.045, detail=1.6, tag="ear"),
    cone("earTipL", (.182, .44, .702), (.24, .562, .592), .074, .017, EAR, flat=((.35, .6, .72), .38), k=.025, joint=.06, detail=1.6, tag="ear"),
    ball("legFL", (.158, .165, .37), (.105, .135, .16), COAT, k=.08),
    cone("legFL", (.16, .185, .3), (.166, .21, .19), .09, .07, COAT, k=.05),
    cone("shinFL", (.166, .212, .19), (.168, .204, .092), .066, .052, LEG, k=.03, joint=.06),
    ball("legBL", (.15, -.29, .42), (.12, .18, .19), COAT, k=.08),
    cone("legBL", (.155, -.3, .32), (.166, -.33, .2), .1, .072, COAT, k=.05),
    cone("shinBL", (.166, -.33, .19), (.167, -.31, .092), .066, .052, LEG, k=.03, joint=.06),
))
# The jaw is its own shell, tucked up under the snout.
c.soft(
    cone("jaw", (0, .4, .434), (0, .565, .424), .08, .06, FACE, group="jaw", detail=1.35, tag="jaw"),
    ball("jaw", (0, .58, .423), (.064, .034, .038), FACE, group="jaw", k=.02, detail=1.35, tag="jaw"),
)

DISC = [(.085, -.016), (.102, .0), (.108, .018), (.101, .034), (.086, .037), (0, .03)]
TOE = [(.026, 0), (.03, .03), (.019, .068)]


def curl(k):
    """The tail: a corkscrew that starts on its own axis, so it can spin."""
    r, a = .06 * ease(k, 0, .3) * (1 - .3 * k), 10 * k
    return r * math.sin(a), -.515 - .05 * ease(k, 0, .15) - .125 * k, .6 - r * math.cos(a)


c.crisp(
    lathe("headSnout", (0, .628, .498), DISC, SNOUT, rot=(-83, 0, 0), seg=13, squash=(1.1, .93), sharp=42, tag="disc"),
    tube("tail", [curl(k) for k in np.linspace(0, 1, 17)], [.03, .028, .026, .0245] + [.023] * 7 + [.022, .021, .0195, .0175, .014, .008], COAT, seg=5, sharp=80, tag="tail"),
)
c.crisp(*mirror(
    sphere("eyeL", (.109, .543, .595), (.0175, .021, .02), "#1B1513", rot=(-90, 0, 0), seg=10, rings=4, raw=True, tag="eye"),
    dome("headLidL", (.106, .538, .602), (.03, .032, .027), FACE, rot=(-8, -38, 16), seg=8, rings=3, tag="lid"),
    sphere("headSnout", (.039, .663, .501), (.0155, .005, .025), "#5A2F2B", rot=(7, 0, -8), seg=7, rings=4, raw=True, tag="nostril"),
    lathe("shinFL", (.143, .206, 0), TOE, "hoof", seg=6, squash=(.92, 1.5), tag="hoof"),
    lathe("shinFL", (.193, .206, 0), TOE, "hoof", seg=6, squash=(.92, 1.5), tag="hoof"),
    lathe("shinBL", (.142, -.302, 0), TOE, "hoof", seg=6, squash=(.92, 1.5), tag="hoof"),
    lathe("shinBL", (.192, -.302, 0), TOE, "hoof", seg=6, squash=(.92, 1.5), tag="hoof"),
))

# Spots of the pale coat, each one or two overlapping brush dabs: centre (x, f, u), radius. Keep a hand's width between them.
SPOTS = [((.34, -.13, .5), .115), ((.33, -.07, .56), .09), ((.29, .2, .39), .075), ((.285, .245, .43), .055), ((.17, -.47, .62), .08),
         ((-.06, .09, .81), .105), ((.03, .05, .82), .085), ((.07, -.33, .78), .07), ((-.34, -.2, .44), .11), ((-.34, -.14, .38), .085),
         ((-.2, -.46, .63), .08), ((-.28, .2, .4), .075), ((-.12, .53, .6), .085)]


@c.stencil("spot")
def spot(v):
    n = v.noise(.12, 3) - .5
    return np.max([q * (1 + n * .5) - np.linalg.norm((v.pos - p) * (1, .9, 1), axis=1) for p, q in SPOTS], 0)


@c.stencil("saddle")
def saddle(v):
    """Slapped on over the shoulders with one wide brush."""
    return .135 + .16 * (v.u - .35) + (v.noise(.14, 5) - .5) * .09 - np.abs(v.f - .03)


c.stencil("mouth", lambda v: np.minimum.reduce([.0015 - v.other, (v.f - .47) * .5, (v.u - .405) * .8]))


@c.paint
def paint(v, coat, col):
    """Markings that follow the animal instead of a part."""
    def put(mask, name):
        m = np.clip(mask * np.ones(len(v.x)), 0, 1)[:, None]
        col[:] = col * (1 - m) + np.array(rgb(name)) * m
    hide = ~(v.tag("hoof") | v.tag("eye") | v.tag("nostril") | v.tag("disc"))
    ear = v.tag("ear")
    if coat == 1:
        put(v.inside("saddle") * hide * ~v.tag("tail") * (v.f < .3), BLACK)
    if coat == 3:
        put(v.inside("spot") * hide, GREY)
        put(ear * (v.x < 0), GREY)
    put(ear * (v.nrm[:, 2] < -.1) * .85, EARIN[coat])
    # a day's worth of yard on the stockings
    put(hide * np.clip((.16 - v.u + (v.noise(.05, 4) - .5) * .09) / .1, 0, 1) * .45, "#9C7350")
    mouth = v.inside("mouth") & hide
    put(mouth, "#54231F")
    put(mouth * v.tag("jaw") * np.clip((.036 - np.abs(v.x)) / .012, 0, 1) * (v.nrm[:, 2] > .35), "#BE6C60")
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


c._decimate = _sealed(c._decimate)

for leg in ("FL", "FR", "BL", "BR"):
    c.limb(leg, "leg" + leg, "shin" + leg, sole=.048)
c.jiggle("earL", stiff=190, damp=11, limit=20)
c.jiggle("earTipL", stiff=130, damp=8, limit=34)
c.jiggle("tail", stiff=380, damp=11, limit=30)


# ---------------------------------------------------------------- acting
@c.stance
def stance(p):
    p.rot("tail", pitch=-24)


LEGS = ("FL", "FR", "BL", "BR")


def breathe(p, t, period, depth=.016):
    k = wave(t, period)
    p.scale("belly", x=1 + depth * k, u=1 + depth * k)


def sniff(p, t, *times):
    """The disc does the thinking."""
    for a in times:
        k = bump(t, a, a + .05, a + .1) + .8 * bump(t, a + .12, a + .17, a + .24)
        p.move("headSnout", u=.011 * k, f=.006 * k)
        p.rot("headSnout", pitch=9 * k)


def flick(t, at, size=1.0):
    return size * (bump(t, at, at + .07, at + .16) + .6 * bump(t, at + .17, at + .24, at + .34))


def wide(p, k):
    """Lids up. The only way a pig of this standing ever shows surprise."""
    p.eyes(1 + .3 * k)
    for s in "LR":
        p.move("headLid" + s, u=.017 * k, f=-.011 * k)


def each(p, legs=LEGS, out=0.0, **kw):
    for leg in legs:
        p.foot(leg, x=out if leg[1] == "L" else -out, **kw)


@c.clip("Idle", 6, loop=True)
def idle(t, p):
    breathe(p, t, 3)
    p.blink(t, .35, 2.5, 4.05, 4.35)
    # something is on the wind. It is not good enough.
    up = keys(t, (.5, 0), (.85, 1), (1.75, 1), (2.15, 0))
    p.rot("neck", pitch=7 * up)
    p.rot("head", pitch=9 * up)
    sniff(p, t, .95, 1.35)
    # a long look at the neighbours
    look = keys(t, (2.45, 0), (2.9, 1, "back"), (4.0, 1), (4.5, 0))
    p.rot("neck", yaw=-15 * look, pitch=-2 * look)
    p.rot("head", yaw=-21 * look, roll=5 * look)
    # the tail is the only part that enjoys itself
    p.rot("tail", roll=360 * ease(t, 4.7, 5.15), yaw=14 * (flick(t, 1.0) - flick(t, 1.2)))
    p.rot("earL", roll=-34 * flick(t, 3.35), yaw=12 * flick(t, 3.35))
    p.rot("earR", roll=34 * flick(t, 5.2), yaw=-12 * flick(t, 5.2))
    sniff(p, t, 5.25)
    lean = keys(t, (.9, 0), (1.7, 1), (3.5, 1), (4.4, -.8), (5.2, -.8), (5.95, 0))
    p.move("body", x=.013 * lean, u=-.005 * abs(lean))
    p.rot("body", roll=1.4 * lean)
    p.move("belly", x=.008 * keys(t, (1.1, 0), (1.9, 1), (3.7, 1), (4.6, -.8), (5.4, -.8), (6, 0)))


WALK = c.gait("walk", period=12 / 30, stride=1.35 * 7 / 30, duty=7 / 12)


@c.clip("Walk", 12 / 30, loop=True, rate=60)
def walk(t, p):
    """Four small feet, working hard, under something that does not care to know about them."""
    T = WALK.period
    for leg, ph in (("BL", 0), ("FL", .25), ("BR", .5), ("FR", .75)):
        WALK.step(p, t, leg, ph, lift=.06, f=-.012 if leg[0] == "F" else .022, x=-.03 if leg[1] == "L" else .03)
    p.move("body", u=-.03 + .009 * wave(t, T / 2, .1), x=.02 * wave(t, T, .05))
    p.rot("body", pitch=1.2 * wave(t, T / 2, .35), roll=4.2 * wave(t, T, .05), yaw=-2.6 * wave(t, T, .3))
    # the cargo shifts a beat after the cart
    p.move("belly", x=.022 * wave(t, T, -.13), u=.011 * wave(t, T / 2, -.15))
    p.rot("belly", roll=4 * wave(t, T, -.13))
    p.rot("neck", pitch=-3 + 2.4 * wave(t, T / 2, .05), yaw=2.4 * wave(t, T, .3), roll=-2 * wave(t, T, .05))
    p.rot("head", pitch=-1.5 - 2.6 * wave(t, T / 2, -.02), roll=-2 * wave(t, T, .05))
    p.rot("tail", yaw=16 * wave(t, T, .2), pitch=6 * wave(t, T / 2))
    p.eyes(.85)


RUN = c.gait("run", period=13 / 30, stride=4.5 * 2 / 30, duty=2 / 13)


@c.clip("Run", 13 / 30, loop=True, rate=60)
def run(t, p):
    """A wardrobe falling down the stairs, forwards, for as long as necessary."""
    T = RUN.period
    for leg, ph in (("BL", 0), ("BR", 1 / 13), ("FL", 6.5 / 13), ("FR", 7.5 / 13)):
        front = leg[0] == "F"
        RUN.step(p, t, leg, ph, lift=.13 if front else .115, f=.012 if front else .0, x=-.03 if leg[1] == "L" else .03, peak=.55)
    a = 2 * math.pi * (t - .05) / T
    p.move("body", u=.004 - .05 * math.cos(2 * a), f=.018 * wave(t, T, .1))
    p.rot("body", pitch=10 * math.cos(a), roll=2 * math.sin(a))
    # belly: still going up when the pig is on its way down
    lag = 2 * a - 1.5
    p.move("belly", u=-.034 * math.cos(lag), f=-.02 * math.cos(a - 1.1))
    p.scale("belly", x=1 + .05 * math.cos(lag), u=1 - .055 * math.cos(lag), f=1 - .02 * math.cos(lag))
    p.rot("belly", pitch=5 * math.cos(a - 1.2))
    p.rot("neck", pitch=-3 - 8 * math.cos(a - .5))
    p.rot("head", pitch=7 - 3 * math.cos(a - .9))
    p.rot("jaw", pitch=-5 - 4 * math.cos(a - 1.3))
    p.both("ear", yaw=20, roll=-10 + 13 * math.cos(2 * a - 1.2), pitch=8)
    p.both("earTip", roll=-8 + 15 * math.cos(2 * a - 2.2))
    p.rot("tail", pitch=-6 + 14 * math.cos(a - 1), roll=20 * math.sin(a))
    wide(p, .3)


@c.clip("Skid", .5, loop=True)
def skid(t, p):
    """All brakes are in front. The rest of the pig has not been told."""
    buzz, slow = wave(t, .1), wave(t, .25)
    each(p, ("FL", "FR"), out=.045, f=.19 + .004 * buzz)
    for leg, k in (("BL", 1), ("BR", -1)):
        p.foot(leg, f=.05 + .045 * k * slow, u=.1 + .03 * k * wave(t, .25, .25), x=.02 * k)
    p.move("body", f=-.075, u=-.005 + .005 * buzz)
    p.rot("body", pitch=-15 + .8 * buzz, roll=1.6 * slow)
    p.move("belly", f=.045 + .01 * slow, u=-.012 + .01 * wave(t, .125))
    p.rot("neck", pitch=17)
    p.rot("head", pitch=11 + 1.2 * buzz)
    p.rot("jaw", pitch=-13)
    p.both("ear", yaw=-26, pitch=-14, roll=-16)
    p.both("earTip", pitch=-10 + 5 * buzz, roll=-14)
    p.rot("tail", pitch=-26, yaw=10 * slow)
    wide(p, 1)


@c.clip("Act1", 2.0)
def root_up(t, p):
    """Ploughs the yard by hand, without the hand. Finds it at 1.3 s."""
    down = keys(t, (.02, 0), (.14, -.16), (.42, 1), (1.34, 1.04), (1.52, -.18, "out"), (1.74, .03), (1.88, 0))
    dig = max(down, 0)
    p.rot("body", pitch=-9 * down)
    p.move("body", u=-.055 * dig, f=.03 * dig)
    p.rot("neck", pitch=-31 * down)
    p.rot("head", pitch=-19 * down)
    # strokes get longer and lower until something gives
    k = ease(t, .42, .5) * (1 - ease(t, 1.3, 1.4))
    sway = keys(t, (.42, 0), (.58, -.75), (.8, .9), (1.03, -1.05), (1.24, 1.15), (1.38, 0))
    p.rot("neck", yaw=13 * sway, roll=-5 * sway)
    p.rot("head", yaw=15 * sway, roll=-9 * sway)
    p.move("body", x=-.022 * sway, f=.016 * k * wave(t - .42, .22))
    p.rot("body", yaw=-4 * sway, roll=2.5 * sway)
    p.move("belly", x=.014 * keys(t, (.48, 0), (.66, -.75), (.88, .9), (1.11, -1.05), (1.32, 1.15), (1.5, 0)))
    p.rot("headSnout", pitch=10 * k * wave(t - .42, .11, .2))
    p.move("headSnout", u=.008 * k * wave(t - .42, .11))
    # found it: the snout comes up with the prize and the tail goes round like a propeller
    toss = bump(t, 1.36, 1.5, 1.72)
    p.rot("head", pitch=13 * toss)
    p.rot("jaw", pitch=-17 * bump(t, 1.14, 1.27, 1.38) - 9 * (bump(t, 1.48, 1.56, 1.64) + bump(t, 1.64, 1.72, 1.8)))
    p.rot("tail", roll=-1080 * keys(t, (.9, 0), (1.2, .28, "in"), (1.45, .78, "lin"), (1.75, 1, "out")), pitch=-14 * bump(t, .8, 1.2, 1.7))
    each(p, ("FL", "FR"), out=.03 * dig, f=.045 * dig)
    each(p, ("BL", "BR"), out=.012 * dig, f=-.03 * dig)
    p.both("ear", roll=-10 * toss)
    p.eyes(1 - .45 * ease(t, .3, .5) * (1 - ease(t, 1.22, 1.3)))
    wide(p, .8 * bump(t, 1.24, 1.34, 1.58))
    p.blink(t, 1.6)
    breathe(p, t, 1)


@c.clip("Act2", 2.4, jiggle=.5)
def roll_over(t, p):
    """Kneels, tips, and lies there with its feet in the air like a table nobody wants. Peak at 1.2 s."""
    kneel = keys(t, (.03, 0), (.12, -.12), (.34, 1), (1.92, 1), (2.14, -.07, "out"), (2.26, .02), (2.36, 0))
    # down with a thud, over, and two goes at getting back: the first one is a rehearsal
    over = keys(t, (.3, 0), (.56, 84, "in"), (.64, 79, "out"), (.7, 84), (.97, 146), (1.4, 146), (1.6, 76, "in"), (1.72, 57, "out"), (1.83, 78, "in"), (2.06, 0, "in"))
    th = math.radians(over)
    air = ease(over, 20, 80)
    wig = ease(t, .88, .98) * (1 - ease(t, 1.38, 1.5))
    sway = wave(t - .94, .26) * wig
    heave = bump(t, 1.56, 1.7, 1.84) + bump(t, 1.84, 1.95, 2.1)
    p.rot("root", roll=-over - 13 * sway)
    p.move("root", x=.40 * math.sin(th) - .1 * math.sin(th / 2))
    p.move("body", u=-.135 * max(kneel, kneel * .3))
    p.rot("body", yaw=11 * sway, pitch=-5 * bump(t, .1, .24, .4) + 7 * bump(t, 1.9, 2.0, 2.16))
    # feet: folded for the fall, then up, out, and pedalling
    for i, leg in enumerate(LEGS):
        front = leg[0] == "F"
        pedal = wave(t, .26, (.0, .5, .5, .0)[i]) * wig
        reach = bump(t, 1.56, 1.69, 1.83)
        p.foot(leg, u=-.05 * air + .05 * bump(t, .3, .46, .62) + .1 * reach, f=(.05 if front else -.05) * air + .085 * pedal, x=(.02 if leg[1] == "L" else -.02) * air)
    p.move("belly", x=.03 * wave(t - .99, .26) * wig + .025 * (bump(t, .54, .62, .74) - bump(t, 1.58, 1.64, 1.74) - bump(t, 1.81, 1.87, 1.96)))
    p.rot("neck", yaw=-7 * sway, pitch=3 * wig, roll=12 * bump(t, .5, .62, .85) + 10 * heave)
    p.rot("head", yaw=-10 * sway, pitch=3 * wig, roll=16 * bump(t, .5, .62, .9) + 13 * heave)
    p.both("ear", roll=14 * ease(over, 60, 130))
    p.rot("tail", roll=720 * ease(t, .95, 1.5))
    p.eyes(1 - .6 * ease(t, .85, 1.0) * (1 - ease(t, 1.45, 1.55)))
    p.blink(t, .5, 1.66)
    # on its feet again. None of that happened.
    shake = ease(t, 2.06, 2.12) * (1 - ease(t, 2.22, 2.36))
    p.rot("head", roll=12 * shake * wave(t - 2.06, .1))
    p.rot("body", roll=2.5 * shake * wave(t - 2.04, .1))
    p.ground()


@c.clip("Call", .9)
def oink(t, p):
    """Two words, both of them final."""
    one, two = keys(t, (.0, 0), (.05, -.3), (.13, 1, "out"), (.3, .1), (.36, 0)), keys(t, (.3, 0), (.37, -.35), (.47, 1.25, "out"), (.68, .15), (.85, 0))
    jerk = one + two
    p.rot("neck", pitch=10 * jerk)
    p.rot("head", pitch=13 * jerk)
    p.move("head", f=.022 * jerk, u=.01 * jerk)
    p.rot("jaw", pitch=-27 * (bump(t, .05, .14, .29) + 1.15 * bump(t, .37, .48, .68)))
    p.rot("headSnout", pitch=14 * max(jerk, 0))
    p.move("headSnout", u=.008 * max(jerk, 0))
    p.both("ear", roll=-16 * jerk, yaw=10 * jerk)
    p.eyes(1 - .55 * (bump(t, .04, .13, .3) + bump(t, .36, .47, .7)))
    p.move("body", u=.008 * jerk, f=.012 * jerk)
    p.rot("body", pitch=1.6 * jerk)
    p.scale("belly", x=1 - .035 * jerk, u=1 - .03 * jerk)
    p.rot("tail", pitch=-14 * jerk)


@c.clip("Startle", .25, still=True)
def startle(t, p):
    k = keys(t, (0, 0), (.1, 1.15, "out"), (.25, 1))
    p.move("body", u=-.045 * k, f=-.06 * k)
    p.rot("body", pitch=4 * k)
    p.scale("belly", x=1 + .035 * k, u=1 - .03 * k)
    p.rot("neck", pitch=11 * k)
    p.rot("head", pitch=-3 * k, yaw=-4 * k)
    p.rot("jaw", pitch=-12 * k)
    p.both("ear", roll=-38 * k, yaw=-8 * k)
    p.both("earTip", roll=-30 * k)
    p.rot("tail", pitch=-24 * k)
    wide(p, k)
    hop = bump(t, .0, .06, .13)
    each(p, ("FL", "FR"), out=.045 * min(k, 1), f=.06 * min(k, 1), u=.03 * hop)
    each(p, ("BL", "BR"), out=.035 * min(k, 1), f=-.03 * min(k, 1), u=.03 * hop)


@c.clip("Rest", 5.2, loop=True)
def rest(t, p):
    """A loaf, cooling. Chin on the ground, trotters in front, one breath every now and then."""
    k = wave(t, 2.6)
    p.scale("belly", x=1 + .035 * k, u=1 + .045 * k, f=1 + .01 * k)
    p.move("belly", u=.014 * k)
    p.move("body", u=-.136)
    p.rot("body", pitch=-2 + .8 * k)
    each(p, ("FL", "FR"), out=.012, f=.325, u=.004)
    each(p, ("BL", "BR"), out=.1, f=.19, u=.008)
    p.rot("neck", pitch=-31 + 1.6 * wave(t, 2.6, -.1))
    p.rot("head", pitch=20 - .6 * k, roll=3)
    # the exhale leaves through the lips
    puff = max(0.0, wave(t, 2.6, .45)) ** 2
    p.rot("jaw", pitch=-3 * puff)
    p.move("headSnout", f=.006 * puff, u=.004 * puff * wave(t, .1))
    p.both("ear", roll=14)
    p.rot("earL", roll=-40 * flick(t, 3.4), yaw=14 * flick(t, 3.4))
    p.rot("tail", pitch=12, roll=-28 * flick(t, 4.3))
    p.eyes(0)


@c.clip("Stare", 2.6, loop=True, jiggle=.5)
def stare(t, p):
    """Body at an angle, face dead on the lens (straight ahead). It has all day. One slow blink, one sniff."""
    breathe(p, t, 2.6, .01)
    p.rot("body", yaw=14)
    p.rot("neck", yaw=5, pitch=5)
    p.rot("head", yaw=-19, pitch=6, roll=3 + 1.5 * wave(t, 2.6))
    p.both("ear", roll=-7, yaw=5)
    sniff(p, t, .6)
    p.eyes(1.1)
    p.blink(t, 1.55, speed=.24)


@c.clip("Caught", 1.6, still=True)
def caught(t, p):
    """Gasp, lock, consider it, timber. The barrel rocks a little afterwards."""
    g = keys(t, (0, 0), (.09, 1.12, "out"), (.17, 1))
    each(p, ("FL", "FR"), out=.03 * g, f=.045 * g)
    each(p, ("BL", "BR"), out=.03 * g, f=-.045 * g)
    p.rot("neck", pitch=10 * g)
    p.rot("head", pitch=2 * g)
    p.rot("jaw", pitch=-24 * g)
    p.both("ear", roll=-34 * g)
    p.both("earTip", roll=-26 * g)
    p.rot("tail", pitch=-26 * g)
    wide(p, 1.1 * g)
    shiver = (1 if round(t * 30) % 2 else -1) * ease(t, .17, .22) * (1 - ease(t, .5, .6))
    p.move("root", x=.004 * shiver)
    fall = keys(t, (.46, 0), (.66, 7), (.74, 9, "lin"), (1.08, 92, "fall"), (1.18, 82, "out"), (1.29, 93, "in"), (1.38, 87), (1.48, 90))
    th = math.radians(fall)
    p.rot("root", roll=-fall)
    p.move("root", x=-.2 * (1 - math.cos(th)) + .34 * math.sin(th) ** 2)
    p.move("belly", x=-.03 * spring(t, 1.08, 3.2, 6))
    p.rot("earR", roll=-60 * ease(fall, 40, 88))
    each(p, out=.02 * ease(fall, 50, 90), u=-.006 * ease(fall, 50, 90))
    p.ground()


main(c)
