"""The chicken. Round, upright, and already furious about whatever you were going to say. See lib.py for how this works.
blender -b --factory-startup --python blender/chicken.py -- build | look out.png | sheet outdir [Clip,Clip] | check"""
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *  # noqa: E402,F403
from lib import Crisp  # noqa: E402

c = Character("chicken", tris=2200, voxel=0.0072, coats=4, joint=0.045, edge=0.013, wonk=0.0022, shut=.15)

c.bones(
    ("root", None, (0, 0, 0), (0, .2, 0)),
    ("body", "root", (0, -.01, .24), (0, .15, .24)),
    ("belly", "body", (0, -.04, .30), (0, .1, .30)),
    ("neck", "body", (0, .06, .315), (0, .058, .467)),
    ("neckTop", "neck", (0, .058, .467), (0, .178, .565)),
    ("head", "neckTop", (0, .178, .565), (0, .3, .565)),
    ("jaw", "head", (0, .228, .566), (0, .29, .556)),
    ("comb", "head", (0, .18, .632), (0, .18, .71)),
    ("wattle", "head", (0, .232, .55), (0, .232, .48)),
    ("eyeL", "head", (.047, .212, .594), (.047, .212, .63)),
    ("tail", "body", (0, -.165, .385), (0, -.255, .57)),
    ("wingL", "body", (.118, .085, .372), (.15, -.045, .335)),
    ("wingTipL", "wingL", (.15, -.045, .335), (.146, -.17, .305)),
    ("legL", "body", (.064, .002, .255), (.073, -.056, .126)),
    ("shinL", "legL", (.073, -.056, .126), (.073, -.004, .02)),
    ("footL", "shinL", (.073, -.004, .02), (.073, .08, .02)),
)

#        white      russet     black-gold  speckled
COAT = ["#EEE3CB", "#A34E28", "#332D30", "#8D8D8A"]
BREAST = ["#F3EAD6", "#B8602F", "#37302F", "#979792"]
NECK = ["#F1E6CC", "#C9752E", "#D69C3C", "#A3A29B"]
TAIL = ["#E6D9BE", "#4A2A22", "#2B282E", "#6E6F70"]
WING = ["#E9DDC3", "#8C3F22", "#2C282C", "#7C7C7B"]
RED = "comb"
LEG = ["#E0A23C", "#D9973A", "#C4923F", "#DFA744"]
BEAK = ["#E2A53E", "#CF9440", "#9C7B4A", "#DDAA52"]

c.soft(
    # an egg with opinions
    ball("belly", (0, -.045, .297), (.166, .19, .152), COAT),
    ball("body", (0, .07, .318), (.142, .14, .146), BREAST, k=.07),
    ball("body", (0, -.145, .345), (.112, .11, .105), COAT, k=.07),
    cone({"body": .5, "neck": .5}, (0, .075, .385), (0, .112, .47), .108, .08, NECK, k=.06, joint=.07),
    cone({"neck": .4, "neckTop": .6}, (0, .112, .47), (0, .16, .545), .079, .058, NECK, k=.04, joint=.06),
    ball("head", (0, .186, .588), (.053, .063, .054), NECK, k=.03, detail=2, tag="head"),
)
# tail: a hand of cards held straight up
c.soft(*mirror(
    cone("tail", (.022, -.15, .385), (.016, -.215, .6), .05, .03, TAIL, flat=((1, 0, 0), .5), k=.03, detail=1.5, tag="tail"),
    cone("tail", (.03, -.16, .375), (.034, -.252, .55), .045, .03, TAIL, flat=((1, .1, 0), .5), k=.02, detail=1.5, tag="tail"),
    cone("tail", (.034, -.16, .36), (.042, -.268, .48), .045, .03, TAIL, flat=((1, .2, 0), .5), k=.02, detail=1.5, tag="tail"),
    # feathered breeches
    cone({"body": .3, "legL": .7}, (.068, -.008, .22), (.073, -.046, .142), .068, .035, COAT, k=.05),
    # wings are their own shells, so they can open
    ball("wingL", (.142, .035, .345), (.03, .075, .062), WING, rot=(-12, -6, 6), group="wing", tag="wing"),
    cone({"wingL": .4, "wingTipL": .6}, (.155, -.01, .355), (.149, -.172, .352), .05, .019, WING, flat=((1, 0, .1), .42), group="wing", k=.012, detail=1.2, tag="wing"),
    cone({"wingL": .4, "wingTipL": .6}, (.157, -.01, .33), (.152, -.188, .303), .05, .019, WING, flat=((1, 0, .1), .42), group="wing", k=.008, detail=1.2, tag="wing"),
    cone({"wingL": .6, "wingTipL": .4}, (.155, .005, .31), (.150, -.15, .257), .05, .019, WING, flat=((1, 0, .1), .42), group="wing", k=.008, detail=1.2, tag="wing"),
))


def crest(points, base, thick):
    """A carved plate standing on the midline: points = its jagged top edge (f, u), base = the (f, u) under each point."""
    v, faces, n = [], [], len(points)
    for side in (1, -1):
        v += [(side * thick, -f, u) for f, u in base] + [(side * thick * .5, -f, u) for f, u in points]
    a, b, e, g = range(n), range(n, 2 * n), range(2 * n, 3 * n), range(3 * n, 4 * n)
    for i in range(n - 1):
        faces += [(a[i], a[i + 1], b[i + 1], b[i]), (e[i + 1], e[i], g[i], g[i + 1]), (b[i], b[i + 1], g[i + 1], g[i])]
    faces += [(a[0], b[0], g[0], e[0]), (b[-1], a[-1], e[-1], g[-1])]
    return np.array(v), faces


# comb: a crown, self-awarded
TEETH = [(.242, .628), (.25, .652), (.24, .664), (.222, .648), (.218, .682), (.204, .697), (.191, .664), (.179, .703), (.161, .709),
         (.157, .664), (.136, .69), (.119, .684), (.13, .645), (.118, .612)]
v_, f_ = crest(TEETH, [(.24 - .009 * i, .615 + .012 * math.sin(math.pi * i / 13)) for i in range(14)], .0125)
c.crisp(Crisp("comb", v_, f_, RED, sharp=40, tag="red"))


def toe(yaw, n, r=.0115):
    """One chunky toe with a dark nail end, flat on the ground."""
    a = math.radians(yaw)
    d = (math.sin(a), math.cos(a))
    at = [(.073 + d[0] * k, -.004 + d[1] * k, u) for k, u in ((-.004, .02), (n * .45, .0125), (n, .006))]
    return tube("footL", at, [r * 1.05, r, r * .55], LEG, seg=5, flat=.85, tag="leg")


c.crisp(*mirror(
    sphere("eyeL", (.0455, .218, .598), (.0105, .0155, .0155), "#E59A2E", rot=(0, -26, 0), seg=8, rings=4, raw=True, tag="eye"),
    sphere("eyeL", (.0515, .2225, .5965), (.0065, .0085, .009), "#17100E", rot=(0, -26, 0), seg=6, rings=4, raw=True, tag="eye"),
    dome("head", (.043, .212, .6045), (.018, .027, .0155), NECK, rot=(-24, -24, 10), seg=8, rings=3, tag="lid"),
    lathe("wattle", (.0165, .236, .518), [(0, -.034), (.015, -.028), (.0215, -.013), (.0165, .006), (.009, .03)], RED, rot=(6, 0, -7), seg=7, squash=(.55, 1), tag="red"),
    tube("shinL", [(.073, -.057, .145), (.073, -.054, .122), (.073, -.024, .06), (.073, -.004, .016)], [.014, .0155, .0115, .0135], LEG, seg=6, tag="leg"),
    toe(-26, .062), toe(4, .078), toe(36, .062), toe(184, .034, .01),
))
c.crisp(
    tube("head", [(0, .222, .588), (0, .25, .587), (0, .275, .578), (0, .292, .56)], [.029, .0235, .0145, .004], BEAK, seg=6, flat=.95, tag="beak"),
    tube("jaw", [(0, .222, .566), (0, .25, .564), (0, .274, .56)], [.021, .017, .006], BEAK, seg=6, flat=.7, tag="beak"),
)


# One set of brush dabs, four jobs: cream feather tips, russet lacing, dark streaks in the gold, every speckle of the grey.
DAB = ["#E3D6B9", "#8A3E1F", "#40393D", "#ECE9DE"]
c.crisp(*dabs(c, 72, (.034, .021), DAB, where=lambda v: (v.u > .19) & (v.u < .5) & ~v.tag("head") & ~v.tag("tail"), spacing=.047, seed=4),
        *dabs(c, 18, (.05, .02), DAB, group="wing", where=lambda v: (v.nrm[:, 0] * np.sign(v.x) > .6) & (v.f < .05), flow=(0, -1, -.12),
              spacing=.03, lift=.003, seed=5))


@c.stencil("face")
def face(v):
    """Bare skin from the beak to just behind the eye."""
    q = np.stack((np.abs(v.x) - .046, (v.f - .218) * .8, (v.u - .583) * .9), 1)
    return np.minimum(.031 - np.linalg.norm(q, axis=1), np.abs(v.x) - .012)


@c.paint
def paint(v, coat, col):
    def put(mask, name):
        m = np.clip(mask * np.ones(len(v.x)), 0, 1)[:, None]
        col[:] = col * (1 - m) + np.array(rgb(name)) * m
    hard = v.tag("eye") | v.tag("beak") | v.tag("leg") | v.tag("red") | v.tag("dab")
    down = ~hard
    # feather ends
    tip = np.clip((-.1 - v.f) / .06, 0, 1)
    put(v.tag("wing") * tip * .7, ["#C9BA9C", "#4A2A22", "#4A4246", "#55575A"][coat])
    fan = np.clip((v.u - .5) / .09, 0, 1) * (v.f < -.15)
    put(v.tag("tail") * fan * .6, ["#CDBFA2", "#2C2428", "#3E4A4C", "#4F5256"][coat])
    if coat == 1:
        put(down * np.clip((v.u - .47) / .1, 0, 1) * (v.f > 0) * .45, "#DD9440")
    if coat == 2:
        frill = np.clip((v.noise(.05, 4, (1, 1, 3)) - .47) / .1, 0, 1)
        put(down * (v.f > 0) * np.clip((.49 - v.u) / .08, 0, 1) * frill, "#332D30")
        put(down * (v.f > 0) * np.clip((.41 - v.u) / .05, 0, 1), "#332D30")
    # bare red skin around the eye: that is not a mood, that is anatomy
    put(v.inside("face") & down & ~v.tag("lid"), RED)
    put(v.tag("lid"), ["#CDB98F", "#8E4A1E", "#A8732A", "#6E6E6C"][coat])
    return col


for side in "LR":
    c.limb(side, "leg" + side, "shin" + side, foot="foot" + side)
c.limb("neck", "neck", "neckTop", foot="head")       # the head is planted in space like a foot; the body moves under it
c.jiggle("comb", stiff=520, damp=13, limit=28)
c.jiggle("wattle", stiff=340, damp=11, limit=24)
c.jiggle("wingTipL", stiff=900, damp=26, limit=40, amount=.8)
c.jiggle("tail", stiff=700, damp=18, limit=22)


# ---------------------------------------------------------------- acting
def head(p, f=0.0, u=0.0, x=0.0, pitch=0.0, yaw=0.0, roll=0.0):
    """Where the head is and where it points, both in space: a chicken steers from here."""
    p.foot("neck", x=x, f=f, u=u)
    p.rot("head", pitch=pitch, yaw=yaw, roll=roll)


def wings(p, open_, lift=0.0, tip=0.0):
    """open_ 0 = folded, 1 = straight out to the sides; lift and tip raise the wing and its outer half (degrees)."""
    p.both("wing", roll=-76 * open_, yaw=-74 * open_, pitch=-lift)
    p.both("wingTip", pitch=-tip)


def stride(gait, p, t, side, phase, lift, droop, **kw):
    """One leg of a gait; the toes hang in proportion to the lift, so they never dip into the ground."""
    gait.step(p, t, side, phase, lift=lift, **kw)
    p.rot("foot" + side, pitch=-droop * p.feet[side][2] / lift)


def snap(t, *ks):
    """Head moves come in jerks: hold, flick, hold."""
    v = ks[0][1]
    for at, to in ks[1:]:
        v = tuple(mix(a, b, clamp(1 - (1 - clamp((t - at) / .1)) ** 3)) for a, b in zip(v, to))
    return v


@c.clip("Idle", 6, loop=True)
def idle(t, p):
    """Suspicion, in six directions. Then one foot goes up, and is forgotten about."""
    k = wave(t, 2)
    p.scale("belly", x=1 + .014 * k, u=1 + .014 * k)
    yaw, roll, pitch, u = snap(t, (0, (0, 0, 0, 0)), (.55, (34, -9, 0, 0)), (1.15, (30, 7, -7, -.006)), (1.6, (-26, 5, 4, .012)), (2.2, (-44, -8, 0, .006)),
                               (2.75, (0, 0, 0, 0)), (4.75, (16, 15, -3, 0)), (5.35, (0, 0, 0, 0)))
    up = keys(t, (2.75, 0), (3.1, 1.15, "out"), (3.72, 1.15), (3.95, 0, "in"))
    ruffle = ease(t, 4.05, 4.2) * (1 - ease(t, 4.5, 4.7))
    shake = ruffle * wave(t, 4 / 30)
    head(p, yaw=yaw, roll=roll + 9 * shake, pitch=pitch, u=u + .008 * up - .03 * ruffle, f=-.014 * ruffle, x=-.012 * up)
    p.foot("L", u=.062 * up, f=-.012 * up, x=-.012 * up)
    p.rot("footL", pitch=-38 * up)
    p.move("body", x=-.02 * up, u=-.004 * up - .01 * ruffle)
    p.rot("body", roll=-3.5 * up + 5 * shake, pitch=1.2 * wave(t, 3, .1))
    p.scale("belly", x=1 + .07 * ruffle, u=1 + .05 * ruffle, f=1 + .03 * ruffle)
    wings(p, .16 * ruffle, 12 * ruffle + 7 * shake)
    p.rot("tail", yaw=-16 * shake, pitch=-4 * wave(t, 3, .15))
    p.blink(t, .5, 1.58, 3.3, 5.3)


WALK = c.gait("walk", period=.3, stride=1.45 * 10 / 60, duty=10 / 18)
HOLD = 5 / 9                                             # share of each step during which the head stays put


@c.clip("Walk", .3, loop=True, rate=60)
def walk(t, p):
    """The body walks. The head waits where it was, then catches up in one dart."""
    T = WALK.period
    for side, ph in (("L", 0), ("R", .5)):
        stride(WALK, p, t, side, ph, .066, 52, peak=.5)
    s = (t / (T / 2)) % 1.0
    if s > 1 - 1e-9:
        s = 0.0
    half = WALK.speed * HOLD * T / 4
    dart = ease(s, HOLD, 1)
    head(p, f=half - 2 * half * s / HOLD if s <= HOLD else mix(-half, half, dart), u=-.022 - .009 * math.sin(math.pi * dart), pitch=-5 * math.sin(math.pi * dart))
    p.move("body", u=-.026 + .007 * wave(t, T / 2, .1), x=.009 * wave(t, T, .05), f=.007 * wave(t, T / 2, -.2))
    p.rot("body", pitch=-3 + 1.8 * wave(t, T / 2, .3), roll=4.5 * wave(t, T, .05), yaw=-4 * wave(t, T, .3))
    p.rot("tail", yaw=7 * wave(t, T, .25), pitch=-5 + 4 * wave(t, T / 2, .05))


RUN = c.gait("run", period=16 / 60, stride=4.1 * 4 / 60, duty=4 / 16)


@c.clip("Run", 16 / 60, loop=True, rate=60)
def run(t, p):
    """Everything it owns, all at once: neck out, wings out, dignity out."""
    T = RUN.period
    for side, ph in (("L", 0), ("R", .5)):
        stride(RUN, p, t, side, ph, .1, 66, peak=.42, x=-.018 if side == "L" else .018)
    hop = wave(t, T / 2, -.3)
    beat = wave(t, T, .06)
    p.move("body", u=-.033 + .017 * hop, x=.008 * wave(t, T, .05))
    p.rot("body", pitch=-16 + 2.5 * wave(t, T / 2, .1), roll=6 * wave(t, T, .05), yaw=-5 * wave(t, T, .3))
    head(p, f=.135 + .012 * wave(t, T / 2, .2), u=-.135 + .014 * hop, pitch=3 + 4 * hop, x=.006 * wave(t, T, .05))
    wings(p, .95, 14 + 48 * beat, 16 * wave(t, T, -.12))
    p.rot("jaw", pitch=-13)
    p.rot("tail", yaw=12 * wave(t, T, .2), pitch=12)
    p.eyes(1.18)


DOWN = (.122, -.449)                                     # head offset that puts the beak on the ground


@c.clip("Act1", 1.7)
def peck(t, p):
    """Tap, tap. Considers it with one eye. TAP."""
    k = keys(t, (0, 0), (.17, -.1), (.405, 1, "in"), (.445, 1), (.545, .66, "out"), (.62, .64), (.735, 1, "in"), (.77, 1), (.87, .6, "out"),
             (.965, .55), (1.09, 1.0, "in"), (1.14, 1), (1.36, -.07, "out"), (1.52, -.03), (1.7, 0))
    d = max(k, 0)
    eye = bump(t, .84, .92, 1.03)
    gulp = bump(t, 1.24, 1.38, 1.6)
    head(p, f=DOWN[0] * k, u=DOWN[1] * k + .01 * gulp, pitch=-80 * d ** .8 + 24 * gulp + 10 * bump(t, .02, .17, .3), yaw=24 * eye, roll=-26 * eye)
    p.rot("body", pitch=-41 * k)
    p.move("body", u=-.028 * d, f=-.012 * d)
    jab = bump(t, .36, .405, .47) + bump(t, .69, .735, .8) + bump(t, 1.04, 1.09, 1.18)
    p.rot("jaw", pitch=-20 * (bump(t, .24, .36, .42) + bump(t, .62, .7, .745) + bump(t, .98, 1.05, 1.1)) - 15 * bump(t, 1.2, 1.25, 1.3) - 11 * bump(t, 1.3, 1.34, 1.4))
    p.rot("wattle", pitch=52 * d)
    p.rot("tail", pitch=-9 * d + 7 * jab)
    p.scale("belly", x=1 + .03 * jab, u=1 - .03 * jab)
    wings(p, .05 * d, 4 * jab)
    p.blink(t, .36, .69, 1.05, speed=1.3)


@c.clip("Act2", 1.6)
def scratch(t, p):
    """Left, left, and then a right that somebody behind will remember. Dust flies at 0.9 s."""
    left = keys(t, (.1, (0, 0)), (.22, (.1, .078), "out"), (.29, (.105, 0), "in"), (.39, (-.125, 0), "lin"), (.5, (.05, .08)), (.56, (.105, 0), "in"),
                (.66, (-.125, 0), "lin"), (.77, (0, 0)))
    right = keys(t, (.68, (0, 0)), (.8, (.105, .095), "out"), (.855, (.125, 0), "in"), (.95, (-.15, .004), "lin"), (1.01, (-.225, .115), "out"), (1.1, (-.2, .105)), (1.25, (0, 0)))
    p.foot("L", f=left[0], u=left[1], x=.012 * bump(t, .1, .4, .78))
    p.foot("R", f=right[0], u=right[1], x=-.012 * bump(t, .66, .9, 1.24))
    p.rot("footL", pitch=-55 * clamp(left[1] / .08))
    p.rot("footR", pitch=-78 * clamp(right[1] / .1))
    lean = keys(t, (0, 0), (.15, -1), (.64, -1), (.78, 1), (1.14, 1), (1.36, 0))
    dig = keys(t, (0, 0), (.2, 1), (1.05, 1), (1.3, 1.25), (1.42, 1.2), (1.6, 0))
    low = min(dig, 1)
    rake = bump(t, .28, .38, .5) + bump(t, .55, .65, .77)
    kick = bump(t, .85, .98, 1.22)
    inspect = bump(t, 1.08, 1.24, 1.52)
    p.move("body", x=.028 * lean, u=-.018 * low + .014 * rake + .02 * kick, f=.012 * rake + .03 * kick)
    p.rot("body", pitch=-15 * low - 6 * rake - 17 * kick, roll=6 * lean, yaw=-8 * lean)
    head(p, f=.05 * dig + .035 * kick, u=-.12 * dig - .045 * kick - .045 * inspect, x=.012 * lean, pitch=-36 * low - 6 * inspect, yaw=-9 * lean + 30 * inspect,
         roll=-22 * inspect)
    p.rot("wattle", pitch=26 * low)
    p.rot("tail", yaw=12 * lean, pitch=-6 * rake - 10 * kick)
    wings(p, .06 * rake + .26 * kick, 8 * rake + 22 * kick)
    p.blink(t, .9, 1.32)


@c.clip("Call", .9)
def call(t, p):
    """Bok. Bok. And then the whole neck gets involved."""
    bok = bump(t, 0, .05, .13) + bump(t, .15, .21, .29)
    draw = bump(t, .24, .33, .4)
    out = keys(t, (.32, 0), (.42, 1, "back"), (.66, 1), (.84, 0))
    trem = (1 if round(t * 30) % 2 else -1) * out * (1 - ease(t, .58, .7))
    head(p, f=.026 * bok - .03 * draw + .012 * out, u=-.008 * bok - .035 * draw + .036 * out, pitch=-6 * bok - 12 * draw + 27 * out + 1.8 * trem, roll=5 * out)
    p.rot("jaw", pitch=-21 * bok - 42 * keys(t, (.34, 0), (.42, 1, "back"), (.62, .85), (.73, 0, "in")))
    p.eyes(1 + .2 * bok - .8 * keys(t, (.34, 0), (.43, 1), (.64, 1), (.76, 0)))
    p.move("body", u=-.012 * draw + .006 * out)
    p.rot("body", pitch=5 * out - 2 * draw)
    p.scale("belly", x=1 + .04 * draw - .03 * out, u=1 + .03 * draw - .02 * out)
    wings(p, .1 * out, 10 * out)
    p.rot("tail", pitch=-10 * out - 4 * bok)


@c.clip("Startle", 8 / 30, still=True)
def startle(t, p):
    k = keys(t, (0, 0), (.1, 1.16, "out"), (8 / 30, 1))
    m = min(k, 1)
    hop = bump(t, 0, .07, .15)
    p.move("body", u=-.02 * k + .05 * hop, f=-.03 * k)
    p.rot("body", pitch=9 * k)
    head(p, f=-.028 * k, u=.024 * k + .03 * hop, pitch=-3 * k, yaw=7 * k)
    p.rot("wattle", pitch=12 * k)
    for side, x in (("L", 1), ("R", -1)):
        p.foot(side, x=.028 * x * m, f=(.03 if x > 0 else -.02) * m, u=.045 * hop)
    wings(p, .58 * k, 26 * k, 14 * k)
    p.rot("jaw", pitch=-24 * k)
    p.rot("tail", pitch=-14 * k)
    p.scale("belly", x=1 + .04 * m, u=1 + .03 * m)
    p.eyes(1 + .35 * m)


@c.clip("Rest", 4.8, loop=True)
def rest(t, p):
    """A loaf. The head sinks in by degrees; one look around; back to being bread."""
    k = wave(t, 2.4)
    nod = keys(t, (.2, 0), (2.7, 1), (2.86, -.35, "out"), (3.5, -.3), (4.3, 0))
    p.move("body", u=-.137)
    p.rot("body", pitch=2)
    p.scale("belly", x=1.07 + .022 * k, u=1.02 + .02 * k, f=1.03)
    p.move("neck", u=-.085, f=.012)
    head(p, f=-.055 - .004 * nod, u=-.218 - .024 * nod + .003 * k, pitch=-7 - 15 * nod, roll=6 * max(nod, 0), yaw=14 * bump(t, 2.9, 3.0, 3.4))
    wings(p, .05, 2 + 2 * k)
    p.rot("tail", pitch=17 + 2 * k)
    p.eyes(.45 * bump(t, 2.72, 2.84, 3.5))


@c.clip("Stare", 2.6, loop=True, jiggle=.6)
def stare(t, p):
    """Chickens cannot stare with both eyes, so you get one. It is recalibrated twice."""
    pitch, roll, f, x = snap(t, (0, (4, -10, 0, 0)), (.62, (-13, -18, .01, .012)), (1.2, (17, -14, .022, -.006)), (2.3, (4, -10, 0, 0)))
    p.scale("belly", x=1 + .01 * wave(t, 2.6), u=1 + .01 * wave(t, 2.6))
    p.rot("body", yaw=14)
    head(p, f=-.01 + f, x=.02 + x, u=.006, yaw=-60, pitch=pitch, roll=roll)
    p.eyes(1.15)
    p.blink(t, 1.72, speed=.4)


@c.clip("Caught", 1.6, still=True)
def caught(t, p):
    """Gasp. Goes rigid. Falls over backwards like something carved from one piece of wood."""
    g = keys(t, (0, 0), (.08, 1.12, "out"), (.15, 1))
    a = keys(t, (.34, 0), (.48, -4), (.56, 2, "in"), (.88, 115, "fall"), (.98, 180, "lin"), (1.08, 166, "out"), (1.18, 180, "in"), (1.25, 175, "out"), (1.32, 179, "in"))
    shiver = (1 if round(t * 30) % 2 else -1) * ease(t, .13, .18) * (1 - ease(t, .32, .42))
    flop = ease(a, 95, 170)
    late = keys(t, (.98, 0), (1.12, 1, "in"), (1.2, .84, "out"), (1.28, 1, "in"))
    twitch = bump(t, 1.36, 1.41, 1.5)
    p.rot("root", pitch=a)
    p.move("root", f=.3 * math.sin(math.radians(a)) - .22 * math.sin(math.radians(min(max(a, -40) * 1.3, 90))), x=.004 * shiver)
    head(p, f=-.015 * g + .165 * flop, u=.026 * g - .2 * flop, pitch=8 * g - 10 * flop, roll=78 * late)
    p.rot("wattle", roll=-40 * late)
    p.rot("body", pitch=3 * g)
    p.rot("jaw", pitch=-26 * g)
    wings(p, .1 * g + .66 * late, 8 * g - 4 * late)
    p.rot("tail", pitch=-10 * g + 98 * flop)
    for side, x in (("L", 1), ("R", -1)):
        p.foot(side, x=.006 * x * g, f=.012 * g + (.03 * twitch if x > 0 else 0))
        p.rot("foot" + side, pitch=14 * g)
    p.eyes(1 + .38 * g)
    p.ground()


seal(c)
main(c)
