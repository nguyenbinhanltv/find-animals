"""The buffalo. A retired minister: still has the chain of office, still has the stomach. See lib.py for how this file works.
blender -b --factory-startup --python blender/buffalo.py -- build | look out.png | sheet outdir [Clip,Clip] | check"""
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *  # noqa: E402,F403

c = Character("buffalo", tris=2270, voxel=0.018, coats=4, joint=0.13, edge=0.035, wonk=0.006, shut=.14)

c.bones(
    ("root", None, (0, 0, 0), (0, .3, 0)),
    ("body", "root", (0, -.15, .84), (0, .3, .84)),
    ("belly", "body", (0, -.2, .84), (0, .1, .84)),
    ("neck", "body", (0, .44, 1.06), (0, .72, 1.16)),
    ("neckLap", "neck", (0, .66, .86), (0, .68, .56)),
    ("head", "neck", (0, .72, 1.16), (0, 1.2, 1.02)),
    ("jaw", "head", (0, .82, 1.0), (0, 1.15, .91)),
    ("tail", "body", (0, -1.02, 1.12), (0, -1.09, .74)),
    ("tailTip", "tail", (0, -1.09, .74), (0, -1.08, .36)),
    ("eyeL", "head", (.188, .93, 1.214), (.188, .93, 1.264)),
    ("headLidL", "head", (.184, .926, 1.226), (.184, .926, 1.276)),
    ("earL", "head", (.2, .74, 1.19), (.52, .69, 1.07)),
    ("legFL", "body", (.27, .36, .78), (.285, .425, .36)),
    ("shinFL", "legFL", (.285, .425, .36), (.285, .385, 0)),
    ("legBL", "body", (.27, -.58, .8), (.3, -.69, .37)),
    ("shinBL", "legBL", (.3, -.69, .37), (.3, -.63, 0)),
)

#        slate      near-black  mud brown  rare pale pink
COAT = ["#636E78", "#37322F", "#84603F", "#E2B8A8"]
BELLY = ["#57616B", "#302B29", "#70502F", "#D6A595"]
LEG = ["#A3A8A6", "#62584F", "#54392A", "#D39F8F"]
FACE = ["#5C666F", "#35302D", "#7B583A", "#E4BDAE"]
LID = ["#8C969B", "#7D7168", "#AA845E", "#EFD0C2"]
LIP = ["#A9ABA6", "#8A8078", "#BE9C74", "#EBCBBB"]
BAG = ["#727D84", "#554B45", "#8F6B49", "#D9AC9C"]
HOOF = ["#3C3633", "#2A2523", "#3D2E24", "#8D6B58"]
NOSE = ["#343539", "#211D1C", "#3E2C22", "#B97A70"]
CHAIN = ["#D3D2C6", "#BDB09C", "#BF9C6B", "#F0D9CB"]
EARIN = ["#8F8284", "#6B5A55", "#A67F60", "#D48F83"]
TUFT = ["#2F3236", "#1E1A19", "#3A281C", "#C68F72"]
HORN = ["#8E8676", "#A4967D", "#BCA680", "#DCC9A4"]
HORN_DARK = ["#4C4A48", "#5B5148", "#6E5638", "#A98F66"]

# The trunk: withers, a sag, two hips like coat hooks, and under it all a career of banquets.
c.soft(
    ball("body", (0, .12, .9), .525, COAT, detail=.8),
    ball("body", (0, -.55, .86), .525, COAT, k=.14, detail=.8),
    ball("belly", (0, -.2, .76), (.6, .66, .46), BELLY, k=.16, edge=.14, detail=.8),
    cone("body", (0, .26, 1.31), (0, -.14, 1.27), .12, .07, COAT, k=.1),
    cone("body", (0, -.5, 1.29), (0, -.9, 1.13), .09, .11, COAT, k=.14),
    cone({"body": .45, "neck": .55}, (0, .34, .94), (0, .58, 1.0), .41, .3, COAT, k=.12, joint=.16),
    cone("neck", (0, .56, 1.0), (0, .78, 1.06), .29, .225, COAT, k=.07, joint=.12),
    # the hanging neck: brisket, then everything above it
    cone("neckLap", (0, .5, .58), (0, .87, .83), .11, .1, COAT, flat=((1, 0, 0), .8), k=.12, joint=.14),
    ball("neckLap", (0, .7, .66), (.085, .165, .165), COAT, k=.08, joint=.14),
    # head: a long box with a domed lid
    ball("head", (0, .795, 1.185), (.258, .205, .232), FACE, k=.05, detail=2.2),
    cone("head", (0, .86, 1.12), (0, 1.07, 1.03), .2, .158, FACE, k=.05, detail=2.4),
    ball("head", (0, 1.1, 1.0), (.212, .1, .135), FACE, k=.05, detail=3.4, tag="muzzle"),
    # tail: a bell rope
    cone("tail", (0, -.99, 1.16), (0, -1.065, 1.0), .06, .034, COAT, k=.05, joint=.07, detail=1.4),
    cone("tail", (0, -1.065, 1.0), (0, -1.09, .74), .034, .027, COAT, k=.02, joint=.07, detail=1.6),
    cone("tailTip", (0, -1.09, .74), (0, -1.09, .55), .027, .05, TUFT, k=.02, joint=.07, edge=.02, detail=1.6),
    cone("tailTip", (0, -1.09, .55), (0, -1.08, .36), .05, .012, TUFT, k=.02, detail=1.6),
)
c.soft(*mirror(
    ball("body", (.25, -.6, 1.2), (.13, .17, .12), COAT, k=.1),
    ball("head", (.155, .915, 1.3), (.085, .08, .035), FACE, rot=(-28, -30, 16), k=.04, detail=2.6, tag="brow"),
    ball("head", (.17, .84, 1.025), (.13, .16, .145), FACE, k=.05, detail=1.8),
    cone("earL", (.2, .745, 1.19), (.35, .72, 1.145), .042, .088, COAT, flat=((.3, .45, 1), .36), k=.035, joint=.06, detail=1.8, tag="ear"),
    cone("earL", (.35, .72, 1.145), (.53, .685, 1.065), .088, .022, COAT, flat=((.4, .45, 1), .36), k=.03, detail=1.8, tag="ear"),
    # forelegs: gateposts
    ball("legFL", (.27, .34, .66), (.215, .25, .32), COAT, k=.12),
    cone("legFL", (.28, .38, .52), (.287, .42, .36), .165, .118, COAT, k=.08),
    cone("shinFL", (.287, .42, .35), (.287, .39, .11), .112, .088, LEG, k=.05, joint=.1, edge=.09),
    # hind legs: the gate
    ball("legBL", (.27, -.62, .68), (.215, .31, .33), COAT, k=.12),
    cone("legBL", (.28, -.64, .52), (.3, -.685, .37), .17, .118, COAT, k=.08),
    cone("shinBL", (.3, -.69, .36), (.3, -.64, .11), .112, .088, LEG, k=.05, joint=.1, edge=.09),
))
# The jaw is its own shell. It has been chewing since the last government.
c.soft(
    cone("jaw", (0, .8, .965), (0, 1.03, .902), .14, .115, FACE, group="jaw", detail=2, tag="jaw"),
    ball("jaw", (0, 1.062, .892), (.15, .09, .082), LIP, group="jaw", k=.04, detail=2, tag="jaw", edge=.05),
)

# The horns go out, back and up again: a crescent a metre and a quarter wide.
CRESCENT = [(.13, .775, 1.335), (.215, .755, 1.365), (.32, .71, 1.378), (.425, .64, 1.382), (.52, .545, 1.392), (.585, .435, 1.415),
            (.61, .32, 1.452), (.595, .215, 1.5), (.55, .13, 1.553), (.5, .075, 1.6)]
TOE = [(.055, 0), (.064, .05), (.05, .125)]


def onto(*pts, lift=.004):
    """Lays points down on the scalp."""
    P = c._settle(c.parts[:-2], np.array(pts, float) * (1, -1, 1), 6)
    return [tuple(q) for q in (P + c._normal(c.parts[:-2], P) * lift) * (1, -1, 1)]


# Sparse. Combed across from the left, in the hope that nobody looks from above.
COMB = [((.1, .83), (.02, .865), (-.07, .87), (-.15, .85)), ((.1, .865), (.03, .905), (-.06, .915), (-.135, .895)),
        ((.085, .9), (.02, .94), (-.055, .955), (-.11, .965)), ((.08, .79), (0, .82), (-.08, .82), (-.16, .79))]
c.crisp(*[tube("head", onto(*[(x, f, 1.4 - .6 * max(f - .85, 0)) for x, f in s]), [.014, .017, .013, .002], TUFT, seg=3, flat=.6, tip=True, sharp=130, tag="hair")
          for s in COMB])
c.crisp(*mirror(
    sphere("eyeL", (.188, .93, 1.218), (.024, .034, .031), "#16110F", rot=(0, 36, 0), seg=8, rings=5, raw=True, tag="eye"),
    dome("headLidL", (.184, .926, 1.226), (.038, .052, .038), LID, rot=(-6, 36, 14), seg=8, rings=3, tag="lid"),
    sphere("head", (.183, .929, 1.186), (.027, .05, .016), BAG, rot=(-6, 36, 24), seg=7, rings=3, sharp=80, tag="bag"),
    sphere("head", (.084, 1.196, 1.065), (.034, .016, .024), "#120D0C", rot=(35, 24, 28), seg=7, rings=3, sharp=80, raw=True, tag="nostril"),
    tube("head", CRESCENT, [.088, .088, .082, .077, .07, .061, .051, .039, .025, .005], HORN, seg=8, flat=.72, up=(0, .5, 1), sharp=80, tag="horn"),
    lathe("shinFL", (.235, .395, 0), TOE, HOOF, seg=6, squash=(.9, 1.5), sharp=80, tag="hoof"),
    lathe("shinFL", (.337, .395, 0), TOE, HOOF, seg=6, squash=(.9, 1.5), sharp=80, tag="hoof"),
    lathe("shinBL", (.249, -.625, 0), TOE, HOOF, seg=6, squash=(.9, 1.5), sharp=80, tag="hoof"),
    lathe("shinBL", (.351, -.625, 0), TOE, HOOF, seg=6, squash=(.9, 1.5), sharp=80, tag="hoof"),
))


def chain(v, lift):
    """The pale chevron every water buffalo wears across the chest. This one wears it as a chain of office."""
    w = v.u - .585 - 1.0 * (.86 - v.f) - .45 * np.abs(v.x) - lift
    return np.minimum(w * .7, (v.f - .5) * .9)


c.stencil("chainLow", lambda v: chain(v, 0))
c.stencil("chainTop", lambda v: chain(v, .125))
c.stencil("lip", lambda v: (v.f - 1.045 - .6 * np.maximum(v.u - .97, 0)) * .9)
c.stencil("nose", lambda v: np.minimum(.094 - np.sqrt((v.x * .66) ** 2 + (v.u - 1.045) ** 2), (v.f - 1.05) * .9))
c.stencil("mouth", lambda v: np.minimum.reduce([.0015 - v.other, (v.f - .97) * .5, (v.u - .85) * .8]))


@c.paint
def paint(v, coat, col):
    """Markings that follow the animal instead of a part."""
    def put(mask, name):
        m = np.clip(mask * np.ones(len(v.x)), 0, 1)[:, None]
        col[:] = col * (1 - m) + np.array(rgb(name)) * m
    hide = ~(v.tag("horn") | v.tag("hoof") | v.tag("eye") | v.tag("nostril"))
    put(hide * v.inside("chainLow") * ~v.inside("chainTop"), CHAIN[coat])
    put(v.tag("ear") * (v.nrm[:, 1] > .1) * (np.abs(v.x) > .285) * .85, EARIN[coat])
    put(hide * v.inside("lip") * .8, LIP[coat])
    put(hide * v.inside("nose") * ~v.tag("jaw"), NOSE[coat])
    mouth = v.inside("mouth") & hide
    put(mouth, "#3E1F1C")
    put(mouth * v.tag("jaw") * np.clip((.085 - np.abs(v.x)) / .03, 0, 1) * (v.nrm[:, 2] > .35), "#B0645A")
    at = np.linalg.norm((v.pos * np.where(v.x < 0, -1, 1)[:, None] ** np.array((1, 0, 0)))[:, None] - np.array(CRESCENT), axis=2).argmin(1)
    put(v.tag("horn") * (.15 + .5 * (at % 2)) * (at < 6), HORN_DARK[coat])
    put(v.tag("horn") * np.clip((at - 6) / 3, 0, 1), HORN_DARK[coat])
    return col


def _sealed(decimate):
    """Keeps the spine on the mirror plane while the mesh is thinned out, see pig.py. Otherwise he comes apart at the nose."""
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


def swat(p, t, at, side=1):
    """The tail goes round after a fly. There is no fly. There is a principle."""
    k = keys(t, (at, 0), (at + .16, -.35), (at + .4, 1, "out"), (at + .62, -.3), (at + .85, 0))
    p.rot("tail", yaw=-8 * side * k, roll=-34 * side * k)
    p.rot("tailTip", roll=-38 * side * k)


# Nothing here is in a hurry, so most clips get by with 15 or 20 keys a second and save him 30 KB.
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
    # forelegs fold under, hind legs fold beside; the upper pair floats up when he goes over
    for s, x in (("L", 1), ("R", -1)):
        top, low = (k, 0) if s == "L" else (0, k)
        p.foot("F" + s, f=-.24 * f + .2 * top, u=.05 * f + .08 * top + .14 * low, x=x * (.03 * f + .05 * top - .14 * low))
        p.foot("B" + s, f=.2 * a + .12 * top, u=.035 * a + .09 * top + .14 * low, x=x * (.1 * a + .05 * top - .2 * low))
        for end in "FB":
            p.move("leg" + end + s, x=-x * .09 * low, u=.07 * low)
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
    # the lower horn arrives first and holds the head up, which suits him
    p.rot("neck", roll=8 * ease(fall, 45, 88), yaw=4 * ease(fall, 45, 88))
    p.rot("head", roll=12 * ease(fall, 45, 88))
    p.rot("earR", roll=-50 * ease(fall, 40, 88))
    each(p, out=.03 * ease(fall, 50, 90))
    p.ground()


seal(c)
main(c)
