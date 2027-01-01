"""The goat. Chin up, barrel body, short legs, and an opinion about you. See lib.py for how this file works.
blender -b --factory-startup --python blender/goat.py -- build | look out.png | sheet outdir [Clip,Clip] | check"""
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *  # noqa: E402,F403

c = Character("goat", tris=2600, voxel=0.0105, coats=4, joint=0.07, edge=0.022, wonk=0.0035, shut=.17)

c.bones(
    ("root", None, (0, 0, 0), (0, .2, 0)),
    ("body", "root", (0, -.04, .52), (0, .2, .52)),
    ("belly", "body", (0, -.08, .55), (0, .1, .55)),
    ("neck", "body", (0, .235, .66), (0, .325, .88)),
    ("neckGulp", "neck", (0, .33, .79), (0, .39, .79)),
    ("head", "neck", (0, .325, .88), (0, .6, .9)),
    ("jaw", "head", (0, .395, .9), (0, .57, .865)),
    ("tail", "body", (0, -.475, .72), (0, -.545, .9)),
    ("eyeL", "head", (.091, .453, .982), (.091, .453, 1.02)),
    ("earL", "head", (.085, .335, .99), (.275, .305, .935)),
    ("legFL", "body", (.118, .19, .44), (.122, .212, .235)),
    ("shinFL", "legFL", (.122, .212, .235), (.122, .2, 0)),
    ("legBL", "body", (.118, -.27, .44), (.128, -.345, .225)),
    ("shinBL", "legBL", (.128, -.345, .225), (.126, -.315, 0)),
)

#        cream-white  chestnut   slate      patched
COAT = ["#EADBBB", "#93512D", "#737C84", "#E6D5B1"]
PALE = ["#F4EAD3", "#DDBB88", "#A9AEAC", "#E6D5B1"]
LEG = ["#D9BF92", "#55301F", "#565E66", "#E0CCA4"]
FACE = ["#E6D2AC", "#7F4427", "#656E76", "#E6D5B1"]
NOSE = ["#B98873", "#8E5B49", "#7C6A68", "#A27767"]
EARIN = ["#DB9D8C", "#C98C74", "#C09A95", "#C98E80"]
BEARD = ["#F6ECD6", "#C79A66", "#EDE6D6", "#3A302B"]
BLACK = "#352C29"

# Trunk: a barrel that has never doubted itself.
c.soft(
    ball("belly", (0, -.07, .54), (.25, .31, .228), COAT),
    ball("body", (0, -.315, .575), (.205, .18, .205), COAT, k=.1),
    ball("body", (0, .175, .59), (.2, .18, .225), COAT, k=.1),
    cone("body", (0, -.31, .69), (0, .16, .7), .075, .075, COAT, k=.1),
    cone({"body": .45, "neck": .55}, (0, .215, .67), (0, .275, .79), .152, .122, COAT, k=.08, joint=.09),
    cone("neck", (0, .275, .79), (0, .325, .9), .118, .104, COAT, k=.05),
    ball("neckGulp", (0, .345, .79), (.06, .06, .05), COAT, k=.03, joint=.04),
    # head: a wedge with a long upper lip and brows that disapprove
    ball("head", (0, .375, .97), (.11, .128, .106), FACE, k=.05, detail=2),
    cone("head", (0, .43, .957), (0, .583, .925), .09, .068, FACE, k=.05, detail=2.2),
    ball("head", (0, .605, .925), (.058, .045, .052), FACE, k=.03, detail=2.2, tag="nose"),
    ball("head", (0, .335, 1.05), (.066, .07, .036), FACE, k=.04, detail=1.4),
    # tail: a small flag, permanently up
    cone("tail", (0, -.465, .7), (0, -.52, .8), .04, .05, COAT, k=.05, joint=.05, detail=1.4),
    cone("tail", (0, -.52, .8), (0, -.525, .9), .05, .016, PALE, k=.03, detail=1.4),
)
c.soft(*mirror(
    ball("head", (.072, .447, 1.012), (.036, .06, .02), FACE, rot=(-10, -22, 16), k=.02, detail=2.4),
    cone("earL", (.085, .335, .995), (.175, .325, .98), .028, .052, COAT, flat=((.12, .3, 1), .42), k=.025, joint=.035, detail=1.3, tag="ear"),
    cone("earL", (.175, .325, .98), (.275, .305, .93), .052, .02, COAT, flat=((.34, .3, 1), .42), k=.02, detail=1.3, tag="ear"),
    # forelegs: two posts
    ball("legFL", (.122, .185, .455), (.088, .108, .14), COAT, k=.07),
    cone("legFL", (.122, .19, .4), (.124, .21, .24), .076, .053, COAT, k=.05),
    ball("legFL", (.124, .218, .236), (.053, .052, .05), LEG, k=.03, joint=.05),
    cone("shinFL", (.124, .208, .22), (.124, .2, .065), .048, .04, LEG, k=.03, joint=.05),
    # hind legs: proper hams, hocks pointing back
    ball("legBL", (.122, -.275, .47), (.092, .145, .155), COAT, k=.07),
    cone("legBL", (.122, -.285, .38), (.13, -.338, .235), .083, .053, COAT, k=.05),
    cone("shinBL", (.13, -.34, .225), (.128, -.315, .065), .05, .04, LEG, k=.03, joint=.05),
))
# The jaw is its own shell, so it can open without tearing the face.
c.soft(
    cone("jaw", (0, .36, .9), (0, .55, .872), .058, .048, FACE, group="jaw", detail=1.5, tag="jaw"),
    ball("jaw", (0, .568, .874), (.048, .036, .032), FACE, group="jaw", k=.02, detail=1.5, tag="jaw"),
    cone("jaw", (0, .535, .845), (0, .51, .775), .036, .032, BEARD, group="jaw", k=.02, detail=1.3, tag="beard"),
    cone("jaw", (0, .51, .775), (0, .47, .69), .031, .006, BEARD, group="jaw", k=.015, detail=1.3, tag="beard"),
)

HORN = [(.044, .35, 1.04), (.048, .34, 1.07), (.053, .322, 1.1), (.058, .298, 1.125), (.064, .268, 1.143), (.071, .236, 1.153),
        (.079, .202, 1.155), (.088, .168, 1.15), (.096, .137, 1.138), (.103, .108, 1.12), (.107, .085, 1.098)]
HOOF = [(.036, 0), (.049, .012), (.054, .052), (.05, .07), (.034, .074)]
c.crisp(*mirror(
    sphere("eyeL", (.091, .453, .99), (.021, .03, .029), "#1B1513", seg=8, rings=6, raw=True, tag="eye"),
    dome("head", (.087, .45, .998), (.035, .043, .034), FACE, rot=(-5, -18, 20), seg=8, rings=3, tag="lid"),
    sphere("head", (.026, .652, .932), (.011, .007, .008), "#4A2D28", rot=(20, 25, 30), seg=6, rings=3, raw=True, tag="nostril"),
    tube("head", HORN, [.041, .037, .0385, .034, .035, .030, .030, .0245, .023, .016, .005], "horn", seg=7, sharp=80, tag="horn"),
    lathe("shinFL", (.124, .203, 0), HOOF, "hoof", seg=9, tag="hoof"),
    lathe("shinBL", (.128, -.312, 0), HOOF, "hoof", seg=9, tag="hoof"),
))

# Patches of the black-and-cream coat: centre (x, f, u), radius.
SPOTS = [((.02, .06, .78), .25), ((.2, -.36, .66), .2), ((-.24, -.3, .5), .15), ((-.1, .31, .99), .105), ((.02, .27, .84), .11)]


@c.stencil("patch")
def patch(v):
    n = v.noise(.15, 3) - .5
    return np.max([r * (1 + n * .7) - np.linalg.norm(v.pos - p, axis=1) for p, r in SPOTS], 0)


@c.stencil("blaze")
def blaze(v):
    """White from crown to nose, wider at both ends, top of the head only."""
    w = .03 + 2.2 * (v.f - .49) ** 2
    return np.minimum.reduce([w - np.abs(v.x), v.f - .345, (v.u - .915) * .8])


c.stencil("mouth", lambda v: np.minimum(.001 - v.other, (v.f - .455) * .5))
c.stencil("belly", lambda v: .46 - 1.7 * (v.f + .05) ** 2 + (v.noise(.13, 3) - .5) * .13 - v.u)


@c.stencil("sock")
def sock(v):
    return .15 + (v.noise(.06, 5) - .5) * .04 - v.u


@c.paint
def paint(v, coat, col):
    """Markings that follow the animal instead of a part."""
    def put(mask, name):
        m = np.clip(mask * np.ones(len(v.x)), 0, 1)[:, None]
        col[:] = col * (1 - m) + np.array(rgb(name)) * m
    n = v.noise(.16, 3) - .5
    fur = ~(v.tag("horn") | v.tag("hoof") | v.tag("eye") | v.tag("nostril"))
    put(fur * np.clip((v.f - .615) / .02, 0, 1) * (v.u > .9), NOSE[coat])
    put(v.tag("ear") * (v.nrm[:, 2] < -.15) * (np.abs(v.x) > .12) * .8, EARIN[coat])
    mouth = v.inside("mouth") & fur
    put(mouth, "#4A2420")
    put(mouth * v.tag("jaw") * np.clip((.036 - np.abs(v.x)) / .012, 0, 1) * (v.nrm[:, 2] > .35), "#BE6C60")
    # a pale smudge around the eye, so that the glare carries across the yard
    ring = 1 - np.linalg.norm(np.stack((np.abs(v.x) - .1, (v.f - .465) * .75, v.u - .985), 1), axis=1) / .062
    put(fur * np.clip(ring * 2.2, 0, 1) * .75, PALE[coat])
    ring = np.linalg.norm(v.pos[:, None] * np.where(v.x < 0, -1, 1)[:, None, None] ** np.array((1, 0, 0)) - np.array(HORN), axis=2).argmin(1)
    put(v.tag("horn") * (.15 + .45 * (ring % 2)), "#8A7753")
    if coat == 1:
        put(v.inside("belly") * np.clip((v.u - .25) / .07, 0, 1) * fur, PALE[1])
        put(fur * np.clip((.04 - np.abs(v.x)) / .02, 0, 1) * (v.nrm[:, 2] > .3) * (v.f < .3) * (v.u > .7) * .6, "#4A281B")
    if coat == 2:
        put(v.inside("blaze") * fur * (v.f < .62), "#F2E9D8")
        put(v.inside("sock") * fur, "#E6DECF")
    if coat == 3:
        put(v.inside("patch") * fur, BLACK)
        put(v.tag("ear") * (v.nrm[:, 2] >= -.15), BLACK)
    return col


for leg in ("FL", "FR", "BL", "BR"):
    c.limb(leg, "leg" + leg, "shin" + leg, sole=.044)
c.jiggle("earL", stiff=150, damp=8, limit=50)
c.jiggle("tail", stiff=420, damp=12, limit=35)


# ---------------------------------------------------------------- acting
@c.stance
def stance(p):
    """Chin up. Everything else is beneath it."""
    p.rot("neck", pitch=3)
    p.rot("head", pitch=8)


def breathe(p, t, period, depth=.014):
    k = wave(t, period)
    p.scale("belly", x=1 + depth * k, u=1 + depth * k)


def chew(p, k, size=1.0):
    """One sideways grind of the jaw, k = phase in cycles. Goats chew in circles, with contempt."""
    a = 2 * math.pi * k
    p.move("jaw", x=.014 * size * math.sin(a))
    p.rot("jaw", pitch=-5 * size * (1 - math.cos(a)) / 2, yaw=7 * size * math.sin(a))


def gulp(p, t, at):
    """A lump travels down the throat."""
    k = bump(t, at - .1, at, at + .16)
    p.scale("neckGulp", 1 + .6 * k)
    p.move("neckGulp", f=.042 * k, u=mix(.035, -.06, ease(t, at - .1, at + .14)) * k)


def flick(t, at, size=1.0):
    return size * (bump(t, at, at + .07, at + .16) + .6 * bump(t, at + .17, at + .24, at + .34))


@c.clip("Idle", 6, loop=True)
def idle(t, p):
    breathe(p, t, 3)
    p.blink(t, .5, 2.95, 3.25, 5.3)
    # surveys the yard, finds it wanting
    look = keys(t, (1.0, 0), (1.35, 1, "back"), (2.35, 1), (2.75, 0))
    p.rot("neck", yaw=16 * look)
    p.rot("head", yaw=20 * look, roll=-5 * look, pitch=3 * look)
    # brings something back up and considers it
    cud = ease(t, 3.55, 3.75) * (1 - ease(t, 5.0, 5.2))
    chew(p, (t - 3.6) * 2.4, cud)
    p.rot("head", pitch=3 * cud + 1.2 * cud * wave(t, 1 / 2.4), yaw=-6 * cud)
    gulp(p, t, 5.1)
    # the weight goes from one side to the other and back
    lean = keys(t, (.6, 0), (1.3, 1), (3.3, 1), (4.1, -.7), (5.2, -.7), (5.9, 0))
    p.move("body", x=.011 * lean, u=-.004 * abs(lean))
    p.rot("body", roll=1.3 * lean)
    p.rot("neck", pitch=1.2 * wave(t, 3, .2))
    p.rot("earL", roll=-32 * flick(t, 1.9))
    p.rot("earR", roll=28 * flick(t, 4.35))
    p.rot("tail", yaw=24 * (flick(t, .9) - flick(t, 1.15)) + 20 * (flick(t, 4.6) - flick(t, 4.85)))


WALK = c.gait("walk", period=12 / 30, stride=1.65 * 7 / 30, duty=7 / 12)


@c.clip("Walk", 12 / 30, loop=True, rate=60)
def walk(t, p):
    """Quick clipped patter below, a slow procession above."""
    T = WALK.period
    for leg, ph in (("BL", 0), ("FL", .25), ("BR", .5), ("FR", .75)):
        WALK.step(p, t, leg, ph, lift=.075, f=.002 if leg[0] == "F" else .018, x=-.018 if leg[1] == "L" else .018)
    p.move("body", u=-.036 + .009 * wave(t, T / 2, .1), x=.011 * wave(t, T, .05))
    p.rot("body", pitch=1.3 * wave(t, T / 2, .35), roll=2.6 * wave(t, T, .05), yaw=-2.2 * wave(t, T, .3))
    p.rot("neck", pitch=-3 + 3.2 * wave(t, T / 2, .05), yaw=1.6 * wave(t, T, .3))
    p.rot("head", pitch=4 - 3.0 * wave(t, T / 2, .05), roll=-1.8 * wave(t, T, .05))
    p.rot("tail", yaw=13 * wave(t, T, .2))
    p.eyes(.82)


RUN = c.gait("run", period=12 / 30, stride=4.7 * 2 / 30, duty=2 / 12)


@c.clip("Run", 12 / 30, loop=True, rate=60)
def run(t, p):
    """Rocking-horse gallop: both hinds, a long float, both fores, a short float."""
    T = RUN.period
    for leg, ph in (("BL", 0), ("BR", 1 / 12), ("FL", 6 / 12), ("FR", 7 / 12)):
        front = leg[0] == "F"
        RUN.step(p, t, leg, ph, lift=.15 if front else .13, f=.01 if front else -.005, x=-.02 if leg[1] == "L" else .02, peak=.55)
    rock = math.cos(2 * math.pi * (t - .05) / T)
    p.move("body", u=.002 - .058 * math.cos(4 * math.pi * (t - .05) / T), f=.02 * wave(t, T, .1))
    p.rot("body", pitch=10.5 * rock)
    p.rot("neck", pitch=-12 - 9 * math.cos(2 * math.pi * (t - .085) / T))
    p.rot("head", pitch=9 - 3 * math.cos(2 * math.pi * (t - .11) / T))
    p.scale("belly", f=1 + .035 * wave(t, T / 2, .1), u=1 - .03 * wave(t, T / 2, .1))
    p.both("ear", yaw=22, roll=-6)
    p.rot("tail", pitch=-10 + 12 * wave(t, T, .1))
    p.eyes(1.08)


@c.clip("Act1", 2.0)
def eat(t, p):
    """Dips, clamps, rips, rises, and chews as if doing the leaf a favour. Swallow lands at 1.3 s."""
    down = keys(t, (.02, 0), (.14, -.12), (.42, 1), (.56, 1), (.82, -.06, "out"), (1.0, 0))
    p.rot("body", pitch=-7 * down)
    p.move("body", u=-.035 * max(down, 0), f=.03 * max(down, 0))
    p.rot("neck", pitch=-66 * down)
    p.rot("head", pitch=24 * down)
    # clamp, then two short tugs that end in a rip
    tug = bump(t, .46, .5, .55) + 1.3 * bump(t, .54, .59, .7)
    p.rot("neck", pitch=9 * tug)
    p.rot("head", yaw=13 * (bump(t, .46, .5, .55) - 1.2 * bump(t, .54, .6, .72)), roll=9 * tug)
    p.move("body", f=-.02 * tug)
    p.rot("jaw", pitch=-24 * keys(t, (.24, 0), (.37, 1), (.44, 0, "in")))
    # the chewing
    k = ease(t, .78, .86) * (1 - ease(t, 1.16, 1.24))
    chew(p, (t - .8) * 5, 1.25 * k)
    p.rot("head", pitch=6 * ease(t, .8, .95) * (1 - ease(t, 1.5, 1.9)), yaw=-5 * k * wave(t - .8, .4), roll=3 * k * wave(t - .8, .2))
    # the swallow
    s = bump(t, 1.14, 1.3, 1.56)
    gulp(p, t, 1.3)
    p.rot("neck", pitch=7 * s)
    p.rot("head", pitch=11 * s)
    p.move("head", u=.016 * s)
    p.eyes(1 - .55 * ease(t, .8, .95) * (1 - ease(t, 1.5, 1.7)))
    p.blink(t, 1.24, speed=.7)
    # one small nod: acceptable
    p.rot("head", pitch=-7 * bump(t, 1.55, 1.68, 1.88))
    p.rot("tail", yaw=22 * (bump(t, 1.3, 1.38, 1.48) - bump(t, 1.44, 1.54, 1.66)))
    breathe(p, t, 2)


@c.clip("Act2", 1.1)
def bounce(t, p):
    """Straight up, straight down, no explanation. Apex at 0.5 s."""
    up, land = .29, .71
    k = (t - up) / (land - up)
    air = 0 < k < 1
    h = .40 * 4 * k * (1 - k) if air else 0
    crouch = keys(t, (.0, 0), (.2, 1), (.28, -.05, "in"), (.71, 0), (.78, .9, "out"), (.9, -.1), (1.0, 0))
    p.move("root", u=h)
    p.move("body", u=-.1 * crouch)
    p.rot("neck", pitch=-15 * max(crouch, 0))
    p.rot("head", pitch=9 * max(crouch, 0))
    stiff = ease(t, .28, .36) * (1 - ease(t, .62, .71))
    for leg in ("FL", "FR", "BL", "BR"):
        p.foot(leg, f=(.05 if leg[0] == "F" else -.05) * stiff, x=(.03 if leg[1] == "L" else -.03) * stiff, u=-.004 * stiff)
    p.move("body", u=.006 * stiff)
    p.rot("body", pitch=3 * stiff * wave(t - up, .84))
    p.both("ear", roll=-34 * stiff + 10 * max(crouch, 0))
    p.rot("tail", pitch=-16 * stiff)
    p.scale("belly", x=1 + .05 * crouch, u=1 - .05 * crouch)
    p.eyes(1 + .12 * stiff - .35 * bump(t, .68, .76, .95))


@c.clip("Call", 1.1)
def bleat(t, p):
    """Everything from the shoulders forward becomes a trumpet."""
    pull = bump(t, 0, .13, .26)
    out = keys(t, (.1, 0), (.27, 1, "back"), (.8, 1), (1.04, 0))
    shake = out * ease(t, .26, .34) * (1 - ease(t, .74, .84))
    trem = 1 if round(t * 30) % 2 else -1
    p.rot("neck", pitch=7 * pull - 21 * out)
    p.rot("head", pitch=-9 * pull + 27 * out + 1.6 * trem * shake)
    p.move("head", f=.03 * out - .012 * pull, u=.03 * out - .01 * pull)
    p.rot("jaw", pitch=-37 * keys(t, (.13, 0), (.26, 1, "back"), (.7, .82), (.86, 0, "in")) + 3.5 * trem * shake)
    p.move("neckGulp", f=.012 * out + .004 * trem * shake)
    p.both("ear", yaw=20 * out, roll=10 * pull - 10 * out)
    p.eyes(1 - .8 * keys(t, (.14, 0), (.26, 1), (.78, 1), (.95, 0)))
    p.move("body", u=-.014 * pull + .004 * out, f=.014 * out)
    p.rot("body", pitch=2.5 * out)
    p.scale("belly", x=1 + .05 * pull - .045 * out, u=1 + .04 * pull - .03 * out)
    p.rot("tail", pitch=-12 * out)


@c.clip("Startle", 8 / 30, still=True)
def startle(t, p):
    k = keys(t, (0, 0), (.1, 1.15, "out"), (.267, 1))
    p.move("body", u=-.055 * k, f=-.055 * k)
    p.rot("body", pitch=4 * k)
    p.rot("neck", pitch=15 * k)
    p.rot("head", pitch=-13 * k, yaw=5 * k)
    p.rot("jaw", pitch=-9 * k)
    p.both("ear", roll=-48 * k, yaw=-14 * k)
    p.rot("tail", pitch=-14 * k)
    p.eyes(1 + .32 * min(k, 1))
    for leg in ("FL", "FR", "BL", "BR"):
        hop = bump(t, .0, .06, .13)
        p.foot(leg, f=(.05 if leg[0] == "F" else -.035) * min(k, 1), x=(.035 if leg[1] == "L" else -.035) * min(k, 1), u=.035 * hop)


@c.clip("Hop", .65, still=True, jiggle=.8)
def hop(t, p):
    """0.2 s of calculation, then a goat-shaped arc. The game moves the root."""
    crouch = keys(t, (0, 0), (.16, 1), (.22, 0, "in"), (.58, 0), (.65, .45))
    fly = ease(t, .19, .27) * (1 - ease(t, .55, .64))
    k = clamp((t - .2) / .45)
    p.move("body", u=-.11 * crouch, f=-.03 * crouch)
    p.rot("body", pitch=-4 * crouch + fly * mix(20, -15, ease(k, .1, .9)))
    p.rot("neck", pitch=-16 * crouch + fly * mix(-6, 8, k))
    p.rot("head", pitch=14 * crouch + fly * mix(-10, 8, k))
    tuck, reach = bump(k, .0, .35, .8), ease(k, .4, .8) * (1 - ease(k, .86, 1))
    trail, gather = bump(k, .0, .18, .6), bump(k, .35, .72, 1)
    for s, x in (("L", 1), ("R", -1)):
        p.foot("F" + s, f=-.05 * tuck + .13 * reach, u=.24 * tuck + .07 * reach, x=-.01 * x * fly)
        p.foot("B" + s, f=-.19 * trail + .11 * gather, u=.05 * trail + .16 * gather, x=-.01 * x * fly)
    p.both("ear", roll=-22 * bump(k, .1, .3, .6) + 14 * ease(k, .6, .9) * fly, yaw=14 * fly)
    p.rot("tail", pitch=-18 * fly)
    p.eyes(1 - .3 * bump(t, .02, .14, .24))


@c.clip("Rest", 4.8, loop=True)
def rest(t, p):
    """Folded up like a garden chair. Dozing off by degrees, without admitting it."""
    breathe(p, t, 2.4, .03)
    nod = keys(t, (.3, 0), (2.9, 1), (3.15, -.15, "out"), (3.6, 0))
    p.move("body", u=-.302)
    p.rot("body", pitch=1.5)
    for s, x in (("L", 1), ("R", -1)):
        p.foot("F" + s, f=-.02, u=.012, x=.035 * x)
        p.foot("B" + s, f=.10, u=.012, x=.05 * x)
    p.rot("neck", pitch=-10 - 9 * nod + 1.5 * wave(t, 2.4))
    p.rot("head", pitch=-9 - 13 * nod, roll=4 * nod)
    p.both("ear", roll=16 + 6 * nod)
    p.rot("earL", roll=-44 * flick(t, 1.5))
    p.rot("earR", roll=30 * bump(t, 3.0, 3.1, 3.4))
    p.rot("tail", pitch=-26, yaw=14 * flick(t, 3.9))
    p.eyes(.0 + .3 * bump(t, 3.02, 3.14, 3.5))


@c.clip("Stare", 2.6, loop=True, jiggle=.5)
def stare(t, p):
    """Body at an angle, face dead on the lens (straight ahead). No blinking. Then one, slowly, on purpose."""
    breathe(p, t, 2.6, .008)
    p.rot("body", yaw=-13)
    p.rot("neck", yaw=-5, pitch=-3)
    p.rot("head", yaw=18, pitch=-10, roll=2.5 * wave(t, 2.6))
    p.both("ear", roll=-10)
    p.eyes(1.12)
    p.blink(t, 1.55, speed=.24)


@c.clip("Caught", 1.6, still=True)
def caught(t, p):
    """Gasp, lock, consider it, timber."""
    g = keys(t, (0, 0), (.09, 1.12, "out"), (.17, 1))
    for leg in ("FL", "FR", "BL", "BR"):
        p.foot(leg, f=(.045 if leg[0] == "F" else -.045) * g, x=(.012 if leg[1] == "L" else -.012) * g)
    p.move("body", u=.0 * g)
    p.rot("neck", pitch=13 * g)
    p.rot("head", pitch=-4 * g)
    p.rot("jaw", pitch=-27 * g)
    p.both("ear", roll=-38 * g)
    p.rot("tail", pitch=-20 * g)
    p.eyes(1 + .35 * g)
    shiver = (1 if round(t * 30) % 2 else -1) * ease(t, .17, .22) * (1 - ease(t, .5, .6))
    p.move("root", x=.004 * shiver)
    fall = keys(t, (.46, 0), (.66, 7), (.72, 9, "lin"), (1.06, 90, "fall"), (1.15, 84, "out"), (1.24, 90, "in"), (1.29, 88.5, "out"), (1.34, 90, "in"))
    th = math.radians(fall)
    p.rot("root", roll=-fall)
    p.move("root", x=-.17 * (1 - math.cos(th)) + .26 * math.sin(th) ** 2)
    p.rot("earR", roll=-72 * ease(fall, 40, 88))
    p.ground()


main(c)
