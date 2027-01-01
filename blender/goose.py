"""The goose. Owns the yard, in its own opinion, and is here about the rent. See lib.py for how this works.
blender -b --factory-startup --python blender/goose.py -- build | look out.png | sheet outdir [Clip,Clip] | check"""
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *  # noqa: E402,F403
from lib import Crisp, _between, _loft, _outward, _rot, V  # noqa: E402

c = Character("goose", tris=2200, voxel=0.0088, coats=4, joint=0.055, edge=0.014, wonk=0.0024, shut=.12)

c.bones(
    ("root", None, (0, 0, 0), (0, .2, 0)),
    ("body", "root", (0, -.05, .27), (0, .12, .27)),
    ("belly", "body", (0, -.09, .3), (0, .1, .3)),
    ("neck", "body", (0, .126, .395), (0, .116, .59)),
    ("neckTop", "neck", (0, .116, .59), (0, .182, .785)),
    ("head", "neckTop", (0, .182, .785), (0, .31, .785)),
    ("jaw", "head", (0, .25, .785), (0, .355, .77)),
    ("eyeL", "head", (.038, .232, .812), (.038, .232, .846)),
    ("lidL", "head", (.038, .232, .819), (.038, .232, .853)),
    ("tail", "body", (0, -.25, .385), (0, -.37, .425)),
    ("fanL", "tail", (.022, -.265, .39), (.07, -.36, .41)),
    ("wingL", "body", (.168, .1, .4), (.2, -.07, .385)),
    ("wingTipL", "wingL", (.2, -.07, .385), (.1, -.32, .425)),
    ("legL", "body", (.088, -.02, .305), (.095, -.094, .157)),
    ("shinL", "legL", (.095, -.094, .157), (.095, -.015, .02)),
    ("footL", "shinL", (.095, -.015, .02), (.095, .085, .02)),
)

#        white      greylag    saddled    buff
COAT = ["#F0E8D5", "#8D8172", "#F0E6CF", "#CF9F5C"]
CHEST = ["#F4EDDB", "#A09380", "#F3EAD6", "#D9AD6B"]
NECK = ["#F3EBD8", "#8A7D6D", "#F1E7D1", "#CB9852"]
HEAD = ["#F5EEDD", "#7C7062", "#7A5232", "#C48F4A"]
TAIL = ["#E9DFC7", "#F0E8D8", "#EFE5CF", "#EBD9B4"]
WING = ["#E8DEC6", "#6B6157", "#7E5635", "#B5823F"]
LID = ["#D3C5A5", "#574E45", "#563720", "#94682F"]
BILL = ["#E27F27", "#E0812F", "#E27F27", "#DE7C2C"]
LEG = ["#DC7426", "#D8733A", "#DC7426", "#D8722A"]
IRIS = ["#8DB0C4", "#A8683A", "#8DB0C4", "#9A5E32"]
MOUTH = "#8E3A38"

c.soft(
    # a pear, standing on the fat end
    ball("belly", (0, -.097, .303), (.221, .232, .193), COAT),
    ball("belly", (0, -.1, .225), (.172, .175, .115), COAT, k=.06),
    ball("body", (0, .1, .335), (.174, .182, .164), CHEST, k=.09),
    # and a very long neck to look down from
    cone({"body": .65, "neck": .35}, (0, .125, .39), (0, .134, .49), .098, .047, CHEST, k=.065, joint=.08),
    cone("neck", (0, .134, .48), (0, .122, .575), .047, .039, NECK, k=.04, joint=.085, detail=1.5),
    cone({"neck": .5, "neckTop": .5}, (0, .122, .575), (0, .129, .655), .039, .0365, NECK, k=.02, joint=.085, detail=1.5),
    cone("neckTop", (0, .129, .655), (0, .168, .766), .0365, .039, NECK, k=.03, joint=.085, detail=1.5),
    ball("head", (0, .2, .807), (.0465, .067, .051), HEAD, k=.03, detail=1.8, tag="head"),
    ball("head", (0, .236, .795), (.0385, .051, .041), HEAD, k=.03, detail=1.8, tag="head"),
    cone("tail", (0, -.22, .36), (0, -.31, .4), .105, .05, COAT, flat=((0, .4, 1), .6), k=.05, tag="tail"),
)
c.soft(*mirror(
    # feathered breeches
    cone({"body": .3, "legL": .7}, (.09, -.03, .2), (.095, -.073, .13), .082, .044, COAT, k=.05),
    # wings are their own shells, so they can open
    ball("wingL", (.192, .04, .364), (.034, .115, .088), WING, rot=(6, 4, 4), group="wing", tag="wing"),
    cone({"wingL": .4, "wingTipL": .6}, (.188, -.01, .414), (.07, -.318, .446), .06, .03, WING, flat=((1, -.38, .25), .36), group="wing", k=.02, detail=1.2, tag="wing"),
    cone({"wingL": .4, "wingTipL": .6}, (.204, -.01, .374), (.108, -.328, .4), .06, .028, WING, flat=((1, -.3, .1), .36), group="wing", k=.01, detail=1.2, tag="wing"),
    cone({"wingL": .5, "wingTipL": .5}, (.208, .0, .337), (.15, -.288, .352), .056, .026, WING, flat=((1, -.2, -.05), .38), group="wing", k=.01, detail=1.2, tag="wing"),
))


def bill(bone, rows, col, tag):
    """A wedge, high at the forehead, no knob: rows = (f, u, half width, half height)."""
    rings = []
    for f, u, w, h in rows:
        rings.append([(w * math.copysign(abs(math.cos(a)) ** .75, math.cos(a)), -f, u + h * math.copysign(abs(math.sin(a)) ** .85, math.sin(a)))
                      for a in (2 * math.pi * (j + .5) / 8 for j in range(8))])
    v, faces = _loft(rings)
    return Crisp(bone, v, _outward(v - v.mean(0), faces), col, sharp=42, tag=tag)


def quill(bone, pts, radii):
    """One flat tail feather, cut with a knife."""
    return tube(bone, pts, radii, TAIL, seg=4, flat=.26, up=(0, .35, 1), tip=True, sharp=180, tag="quill")


def web():
    """One broad wet foot: three toes, skin between them, heel spur."""
    edge = [(0, -.04), (-.021, -.008), (-.064, .08), (-.05, .092), (-.027, .08), (-.006, .112), (.009, .112), (.029, .077), (.053, .087), (.065, .073), (.022, -.008)]
    n = len(edge)
    v = [(.095 + x, .015 - f, 0) for x, f in edge] + [(.095 + x * .97, .015 - f * .97, .011) for x, f in edge] + [(.095, .015, .033)]
    faces = [tuple(range(n))[::-1]] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [(n + i, n + (i + 1) % n, 2 * n) for i in range(n)]
    v = np.array(v)
    return Crisp("footL", v, _outward(v - v.mean(0), faces), LEG, sharp=75, tag="leg")


c.crisp(
    bill("head", [(.269, .7945, .0345, .037), (.296, .7875, .0305, .0265), (.328, .779, .0265, .0175), (.358, .7715, .024, .0115), (.377, .7675, .018, .008), (.385, .7665, .009, .005)], BILL, "bill"),
    bill("jaw", [(.268, .766, .026, .0115), (.315, .7625, .023, .0075), (.352, .7595, .0195, .006), (.37, .7595, .012, .004)], BILL, "under"),
    tube("jaw", [(0, .272, .7745), (0, .32, .772), (0, .355, .7675)], [.0135, .0125, .006], "#C9686A", seg=5, flat=.4, sharp=100, tag="tongue"),
    quill("tail", [(0, -.28, .41), (0, -.345, .43), (0, -.385, .441), (0, -.408, .446)], [.03, .036, .03, 0]),
)
c.crisp(*mirror(
    quill({"tail": .5, "fanL": .5}, [(.024, -.275, .403), (.044, -.335, .42), (.057, -.372, .43), (.066, -.394, .435)], [.028, .034, .028, 0]),
    quill("fanL", [(.044, -.263, .395), (.076, -.316, .409), (.098, -.347, .417), (.111, -.366, .421)], [.028, .033, .027, 0]),
    sphere("eyeL", (.0385, .235, .819), (.0075, .0145, .014), IRIS, rot=(0, -24, 0), seg=8, rings=4, raw=True, tag="eye"),
    sphere("eyeL", (.0432, .2385, .816), (.005, .0075, .008), "#17110F", rot=(0, -24, 0), seg=6, rings=4, sharp=75, raw=True, tag="eye"),
    dome("lidL", (.037, .232, .8195), (.015, .0235, .018), LID, rot=(-13, -24, -4), seg=8, rings=3, tag="lid"),
    tube("shinL", [(.095, -.096, .175), (.095, -.09, .145), (.095, -.046, .07), (.095, -.014, .015)], [.018, .0195, .0155, .018], LEG, seg=6, sharp=70, tag="leg"),
    web(),
))

# Brush dabs: on the grey one they are the pale edges of every feather, on the white one they are hardly there.
DAB = ["#E4D9BF", "#B9AD99", "#E4D7B9", "#E3BE81"]
WDAB = ["#D8CBAD", "#A2968A", "#A98256", "#D9AE6C"]
# The shirt front stays clean.
c.crisp(*dabs(c, 44, (.03, .046), DAB, where=lambda v: (v.u > .16) & (v.u < .5) & (v.f < .11 - .3 * np.abs(v.u - .3)) & ~v.tag("tail"), flow=(0, -1, .1), spacing=.056, lift=.003, seed=4),
        *dabs(c, 22, (.07, .022), WDAB, group="wing", where=lambda v: (v.nrm[:, 0] * np.sign(v.x) > .6) & (v.f < .1), flow=(0, -1, .12),
              spacing=.044, lift=.003, seed=6, tag="wingdab"))


# ---------------------------------------------------------------- markings with a hard edge
@c.stencil("vent")
def vent(v):
    """White under the tail, as if it had sat in something."""
    return -.2 - v.f - .55 * np.maximum(v.u - .3, 0) - .2 * np.maximum(.2 - v.u, 0) + (v.noise(.09, 3) - .5) * .03


c.stencil("hood", lambda v: v.u - .565 + .35 * (v.f - .12) + (v.noise(.05, 5) - .5) * .02)


@c.stencil("saddle")
def saddle(v):
    """Brown across the back, cut like a waistcoat."""
    return np.minimum.reduce([v.u - .345 - .35 * np.maximum(v.f, 0) + (v.noise(.09, 6) - .5) * .04, .1 - v.f - .5 * (v.u - .4), v.f + .25])


@c.paint
def paint(v, coat, col):
    def put(mask, name):
        m = np.clip(mask * np.ones(len(v.x)), 0, 1)[:, None]
        col[:] = col * (1 - m) + np.array(rgb(name)) * m
    dab, wing = v.tag("dab"), v.tag("wing")
    hard = v.tag("eye") | v.tag("bill") | v.tag("under") | v.tag("tongue") | v.tag("leg") | v.tag("lid") | v.tag("quill") | v.tag("wingdab")
    down = ~hard & ~dab & ~wing
    # inside of the bill, seen by tenants only
    put((v.tag("bill") & (v.nrm[:, 2] < -.85)) | (v.tag("under") & (v.nrm[:, 2] > .85)), MOUTH)
    put(v.tag("bill") * np.clip((v.f - .364) / .01, 0, 1) * .8, ["#EBC08B", "#F0DDBB", "#EBC08B", "#F0D6A8"][coat])
    put(v.tag("leg") * (v.u < .014) * .35, "#96471A")
    # furrows down the neck
    groove = np.clip((v.noise(.022, 8, (1, 1, 7)) - .5) / .12, 0, 1)
    put(down * groove * np.clip((v.u - .5) / .05, 0, 1) * np.clip((.765 - v.u) / .04, 0, 1) * .55, ["#DCCFB2", "#6A5F53", "#DCCFB2", "#A87B3C"][coat])
    put(wing * np.clip((-.13 - v.f) / .1, 0, 1) * .75, ["#CDBFA0", "#463F3A", "#553721", "#8A602C"][coat])
    if coat == 1:
        put(down & v.inside("vent"), "#EFE7D6")
        put(dab & v.inside("vent"), "#DDD2BC")
        put(v.tag("quill") * np.clip((v.f + .37) / .05, 0, 1), "#514A44")
        put(down * np.clip((v.u - .755) / .05, 0, 1) * .5, "#6E6257")
    if coat == 2:
        put(down & v.inside("hood"), "#7A5232")
        put(down & v.inside("hood") & (groove > .5) & (v.u < .755), "#694527")
        put(down & v.inside("saddle"), "#85592F")
        put(dab & v.inside("saddle"), "#A9835A")
    if coat == 3:
        put(down & v.inside("vent"), "#EFDDB6")
        put(dab & v.inside("vent"), "#E6CD9C")
    return col


for side in "LR":
    c.limb(side, "leg" + side, "shin" + side, foot="foot" + side)
c.limb("neck", "neck", "neckTop", foot="head")       # the head is planted in space like a foot; the body moves under it
c.jiggle("tail", stiff=560, damp=15, limit=22)
c.jiggle("wingTipL", stiff=900, damp=26, limit=28, amount=.7)


@c.stance
def stand(p):
    """Chest first. The rest of the goose follows when it is convenient."""
    p.rot("body", pitch=5)


# ---------------------------------------------------------------- acting
def head(p, f=0.0, u=0.0, x=0.0, pitch=0.0, yaw=0.0, roll=0.0):
    """Where the head is and where it points, both in space."""
    p.foot("neck", x=x, f=f, u=u)
    p.rot("head", pitch=pitch, yaw=yaw, roll=roll)


def wings(p, open_, lift=0.0, tip=0.0):
    """open_ 0 = folded, 1 = straight out to the sides; lift and tip raise the wing and its outer half (degrees)."""
    p.both("wing", roll=-76 * open_, yaw=-74 * open_, pitch=-lift)
    p.both("wingTip", pitch=-tip)


def fan(p, k):
    """Tail feathers spread like a hand of overdue bills."""
    p.both("fan", yaw=-32 * k)


def lids(p, left, right=None):
    """.5 is the usual contempt, 0 is asleep, 1 is an unpleasant surprise."""
    for side, k in (("L", left), ("R", left if right is None else right)):
        shut, wide = clamp(1 - 2 * k), max(2 * k - 1, 0)
        p.move("lid" + side, u=-.0125 * shut + .009 * wide)
        p.scale("eye" + side, u=1 - .88 * shut + .12 * wide)


def blink(t, *times, speed=1.0):
    """How far the lids come down (0..1) at the given times. Nothing about it is hurried."""
    return max(keys(t, (a, 0), (a + .1 / speed, 1), (a + .2 / speed, 1), (a + .34 / speed, 0)) for a in times)


def coil(p, low, high, pitch, yaw, roll, twist=0.0):
    """Neck by directions instead of by target, for folding the head over the back. low / high = (azimuth, elevation) of the
    two neck bones, azimuth + = towards the left; twist is shared out along the neck so that the skin does not wring."""
    p.free("neck")
    B, K, H = (c.head[c.idx[n]] for n in ("neck", "neckTop", "head"))

    def way(az, el):
        a, e = math.radians(az), math.radians(el)
        return V((math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e)))

    def spin(axis, deg):
        a = math.radians(deg)
        k = np.array([[0, -axis[2], axis[1]], [axis[2], 0, -axis[0]], [-axis[1], axis[0], 0]])
        return np.eye(3) + math.sin(a) * k + (1 - math.cos(a)) * k @ k

    def turn(bone, R):
        p.rot(bone, pitch=-math.degrees(math.asin(clamp(float(R[2, 1]), -1, 1))), yaw=math.degrees(math.atan2(-R[0, 1], R[1, 1])),
              roll=math.degrees(math.atan2(-R[2, 0], R[2, 2])))
    a, b = way(*low), way(*high)
    Ra = spin(a, twist / 3) @ _between(K - B, a)
    Rb = spin(b, twist * 2 / 3) @ _between(H - K, b)
    turn("neck", Ra)
    turn("neckTop", Ra.T @ Rb)
    turn("head", Rb.T @ _rot(pitch, yaw, roll))


def toes(p, side, pitch):
    """Foot pitch, as far as the height above the ground allows: + = toes up, - = toes down."""
    u = p.feet[side][2]
    p.rot("foot" + side, pitch=min(pitch, math.degrees(math.asin(clamp(u / .058)))) if pitch > 0 else max(pitch, -math.degrees(math.asin(clamp(u / .116)))))


@c.clip("Idle", 6, loop=True, rate=20)                  # nothing about it is quick, so fewer keys will do
def idle(t, p):
    """Inspects the property, left and right. Draws breath to say something about the rent. Decides to put it in writing."""
    br = wave(t, 3)
    left = keys(t, (.5, 0), (1.15, 1), (2.0, 1), (2.6, 0))
    right = keys(t, (2.15, 0), (2.75, 1), (3.3, 1), (3.85, 0))
    gasp = keys(t, (3.9, 0), (4.4, 1), (4.95, 1), (5.15, -.35), (5.7, 0))
    puff = max(gasp, 0)
    wag = ease(t, 5.05, 5.2) * (1 - ease(t, 5.6, 5.8))
    buzz = wave(t, .2)
    p.scale("belly", x=1 + .01 * br + .03 * puff, u=1 + .01 * br + .03 * puff)
    p.move("body", u=.006 * gasp, x=.012 * left - .012 * right, f=-.006 * puff)
    p.rot("body", pitch=6 * gasp - 2 * wag, roll=1.6 * left - 1.6 * right + 2 * wag * buzz, yaw=4 * wag * buzz)
    head(p, f=-.012 * puff - .01 * left + .012 * right, u=.016 * gasp + .004 * br, x=.012 * left - .012 * right, yaw=52 * left - 40 * right,
         pitch=6 * left + 1 * right + 11 * puff, roll=-5 * left + 9 * right)
    p.rot("jaw", pitch=-15 * keys(t, (4.3, 0), (4.5, 1), (4.62, .75), (4.78, .95), (4.98, 0, "in")))
    p.rot("tail", yaw=26 * wag * buzz, pitch=-7 * wag - 5 * gasp)
    fan(p, .25 * puff + .3 * wag)
    wings(p, .03 * puff, 3 * puff + 2 * wag * buzz)
    lids(p, .5 + .1 * left - .12 * right + .12 * puff - .5 * blink(t, .55, 2.25, 5.0, 5.6))


WALK = c.gait("walk", period=32 / 60, stride=1.35 * 17 / 60, duty=17 / 32)


@c.clip("Walk", 32 / 60, loop=True, rate=60)
def walk(t, p):
    """A parade with one participant. The knee goes up, the leg goes out, the foot comes down like a stamp on a form."""
    T = WALK.period
    for side, ph, x in (("L", 0, 1), ("R", .5, -1)):
        on, s = WALK.step(p, t, side, ph, lift=.05, peak=.4, x=-.016 * x)
        if not on:
            kick = bump(s, .2, .68, 1)
            p.foot(side, f=.05 * kick, u=.05 * kick)
            toes(p, side, -52 * bump(s, 0, .26, .6) + 32 * bump(s, .42, .74, 1.05))
    sway = wave(t, T, .06)
    p.move("body", x=.018 * sway, u=-.04 + .008 * wave(t, T / 2, .17), f=.006 * wave(t, T / 2, -.1))
    p.rot("body", pitch=2 + 1.5 * wave(t, T / 2, .3), roll=5.5 * sway, yaw=8 * wave(t, T, -.06))
    head(p, f=-.006 + .014 * wave(t, T / 2, .32), u=-.014 + .007 * wave(t, T / 2, .1), x=.004 * sway, pitch=7 + 2 * wave(t, T / 2, .15), roll=-1.5 * sway)
    p.rot("tail", yaw=15 * wave(t, T, .12), roll=-4 * sway, pitch=-4)
    wings(p, .03, 2 * wave(t, T / 2, .2))
    lids(p, .42)


RUN = c.gait("run", period=18 / 60, stride=3.6 * 5 / 60, duty=5 / 18)


@c.clip("Run", 18 / 60, loop=True, rate=60)
def run(t, p):
    """Somebody is leaving without paying."""
    T = RUN.period
    for side, ph, x in (("L", 0, 1), ("R", .5, -1)):
        RUN.step(p, t, side, ph, lift=.11, peak=.45, x=-.022 * x)
        toes(p, side, -56 * p.feet[side][2] / .11)
    sway, hop = wave(t, T, .07), wave(t, T / 2, -.28)
    p.move("body", x=.018 * sway, u=-.03 + .016 * hop)
    p.rot("body", roll=10 * sway, yaw=9 * wave(t, T, -.06), pitch=-13 + 2 * wave(t, T / 2, .1))
    head(p, f=.215 + .016 * wave(t, T / 2, .15), u=-.175 + .012 * hop, x=-.008 * sway, roll=-5 * sway, pitch=2 + 3 * hop)
    wings(p, .72, 18 + 26 * wave(t, T / 2, .1), 12 * wave(t, T / 2, -.1))
    p.rot("jaw", pitch=-17 - 6 * hop)
    p.rot("tail", yaw=16 * wave(t, T, .1), pitch=-6)
    fan(p, .4)
    lids(p, .7)


@c.clip("Swim", 1.0, loop=True)
def swim(t, p):
    """The pond is also part of the property."""
    for side, ph in (("L", 0), ("R", .5)):
        k = (t / .5 + ph) % 1.0
        push = ease(k, .0, .5) - ease(k, .5, 1.0)           # slow sweep back with the web spread, quick return with it folded
        p.foot(side, f=.085 - .18 * push, u=.035 + .04 * math.sin(math.pi * clamp((k - .5) * 2)), x=(-.01 if side == "L" else .01))
        p.rot("foot" + side, pitch=-20 - 50 * ease(k, .1, .45) * (1 - ease(k, .5, .9)) - 35 * math.sin(math.pi * clamp((k - .5) * 2)))
    p.move("body", u=.008 * wave(t, 1), x=.004 * wave(t, .5))
    p.rot("body", pitch=1.8 * wave(t, 1, .2), roll=2 * wave(t, .5, .1), yaw=2 * wave(t, .5, -.1))
    head(p, u=.008 * wave(t, 1, -.08), f=-.006 + .012 * wave(t, .5, .1), pitch=6 + 1.5 * wave(t, 1))
    p.rot("tail", yaw=9 * wave(t, .5, .2), pitch=-7)
    fan(p, .15)
    lids(p, .44)


@c.clip("Act1", 1.6)
def hiss(t, p):
    """Neck along the ground, beak open, wings out. This is the second reminder; there is no third."""
    k = keys(t, (0, 0), (.24, -.16), (.58, 1.06, "out"), (.72, 1), (1.12, 1), (1.42, -.05), (1.6, 0))
    d = clamp(k)
    hold = ease(t, .5, .66) * (1 - ease(t, 1.08, 1.24))
    snake = wave(t, .44, -.05) * hold
    jab = bump(t, .68, .8, .98)
    rattle = (1 if round(t * 30) % 2 else -1) * hold
    p.rot("body", pitch=-21 * k, yaw=-3 * snake, roll=2 * snake)
    p.move("body", u=-.035 * d, f=-.02 * bump(t, .05, .24, .45) + .035 * d + .02 * jab)
    p.move("neck", f=.025 * d)
    head(p, f=.42 * k + .03 * jab, u=-.5 * k + .01 * rattle * .3, x=.045 * snake, pitch=-6 * d + 9 * jab, yaw=-9 * snake, roll=5 * snake)
    p.rot("jaw", pitch=-34 * ease(t, .36, .56) * (1 - ease(t, 1.1, 1.26)) - 7 * jab)
    wings(p, .66 * max(k, 0) + .05 * jab, 16 * d + 1.5 * rattle + 7 * jab, -24 * d)
    p.rot("tail", pitch=-20 * d + 6 * bump(t, .05, .24, .4))
    fan(p, 1.1 * d)
    for side, x in (("L", 1), ("R", -1)):
        step = ease(t, .26, .42) * (1 - ease(t, 1.2, 1.4))
        p.foot(side, x=.022 * x * step, f=.05 * step * (1 if x > 0 else -.4), u=.025 * (bump(t, .24, .34, .46) + bump(t, 1.18, 1.3, 1.43)))
    lids(p, .5 - .16 * d - .4 * blink(t, 1.28))


@c.clip("Act2", 1.8)
def graze(t, p):
    """Every blade of grass is checked against the inventory. Swallowed at 1.0 s."""
    k = keys(t, (0, 0), (.2, -.06), (.66, 1), (1.06, 1), (1.4, -.05), (1.6, -.02), (1.8, 0))
    d = max(k, 0)
    sift = ease(t, .62, .7) * (1 - ease(t, .98, 1.08))
    s = wave(t, .1) * sift
    tug = bump(t, .92, 1.0, 1.1)
    gulp = bump(t, 1.24, 1.4, 1.62)
    p.rot("body", pitch=-32 * k + 3 * tug, roll=2 * s)
    p.move("body", u=-.03 * d, f=-.02 * d - .01 * tug)
    head(p, f=.245 * k + .012 * s, u=-.632 * k + .014 * gulp + .01 * tug, x=.022 * wave(t, .2) * sift, pitch=-42 * d ** .8 + 4 * s + 20 * gulp, yaw=12 * wave(t, .2) * sift)
    p.rot("jaw", pitch=-14 * bump(t, .48, .64, .74) - 8 * sift * (1 + wave(t, .1, .3)) - 11 * bump(t, 1.24, 1.3, 1.36) - 9 * bump(t, 1.37, 1.42, 1.48))
    p.rot("tail", yaw=18 * sift * wave(t, .1333) + 14 * (bump(t, 1.44, 1.5, 1.57) - bump(t, 1.52, 1.59, 1.67)), pitch=-11 * d)
    fan(p, .3 * d)
    wings(p, .05 * d, 4 * d)
    lids(p, .5 - .3 * ease(t, .6, .7) * (1 - ease(t, 1.1, 1.2)) - .45 * blink(t, 1.4))


@c.clip("Call", 1.0)
def call(t, p):
    """HONK. The neck goes up first, so that everyone knows who it was. Then the same again, for the minutes."""
    wind = bump(t, 0, .11, .2)
    a = keys(t, (.12, 0), (.22, 1, "back"), (.46, .92), (.58, .25))
    b = keys(t, (.58, 0), (.66, 1, "back"), (.8, .9), (.98, 0))
    k = a * (1 - ease(t, .58, .66)) + .8 * b
    up = keys(t, (.1, 0), (.22, 1, "out"), (.5, 1), (.6, .7), (.68, .95), (.82, .8), (1.0, 0))
    trem = (1 if round(t * 30) % 2 else -1) * clamp(k) * .6
    p.move("neck", u=.034 * up - .012 * wind)
    head(p, f=-.02 * wind + .004 * up, u=-.045 * wind + .05 * up, pitch=-10 * wind + 21 * k + 5 * up + trem, roll=3 * b)
    p.rot("jaw", pitch=-36 * clamp(k))
    p.rot("body", pitch=5 * up - 2 * wind)
    p.scale("belly", x=1 + .03 * wind - .03 * k, u=1 + .02 * wind - .02 * k)
    wings(p, .1 * up, 8 * up)
    p.rot("tail", pitch=-12 * k)
    lids(p, .5 - .35 * clamp(k))


@c.clip("Startle", 8 / 30, still=True)
def startle(t, p):
    """A tenant with a question."""
    k = keys(t, (0, 0), (.1, 1.16, "out"), (8 / 30, 1))
    m = min(k, 1)
    hop = bump(t, 0, .07, .15)
    p.move("body", u=-.012 * k + .05 * hop, f=-.03 * k)
    p.rot("body", pitch=12 * k)
    p.move("neck", u=.016 * k)
    head(p, f=-.082 * k, u=.044 * k + .03 * hop, pitch=-4 * k)
    for side, x in (("L", 1), ("R", -1)):
        p.foot(side, x=.03 * x * m, f=(-.025 if x > 0 else .035) * m, u=.045 * hop)
        p.rot("foot" + side, yaw=12 * x * m)
    wings(p, .55 * k, 22 * k, 12 * k)
    p.rot("jaw", pitch=-22 * k)
    p.rot("tail", pitch=-16 * k)
    fan(p, .8 * k)
    lids(p, mix(.5, 1, m))


@c.clip("Rest", 4.8, loop=True, rate=15)
def rest(t, p):
    """Closed for lunch. One eye opens now and then to see whether anybody is enjoying themselves."""
    k = wave(t, 2.4)
    peek = keys(t, (2.9, 0), (3.1, 1), (3.5, 1), (3.8, 0))
    p.move("body", u=-.108 + .002 * k)
    p.rot("body", pitch=-10)
    p.move("neck", u=-.106, f=-.02)
    p.scale("belly", x=1.05 + .02 * k, u=1.02 + .018 * k, f=1.02)
    coil(p, (24, 74 + 1.2 * k), (163, 3 + 1.5 * k + 3 * peek), pitch=-10 + k + 4 * peek, yaw=158, roll=6, twist=70)
    wings(p, .03, 1.5 * k)
    p.rot("wingL", roll=-9)
    p.rot("tail", pitch=6 + 2 * k, yaw=11 * bump(t, 3.5, 3.6, 3.7) - 11 * bump(t, 3.62, 3.72, 3.84))
    lids(p, 0, .36 * peek)


@c.clip("Stare", 2.6, loop=True, jiggle=.5, rate=20)
def stare(t, p):
    """Down the whole length of the bill, straight into the lens. You are two months behind."""
    sink = .5 - .5 * math.cos(2 * math.pi * t / 2.6)
    p.scale("belly", x=1 + .01 * wave(t, 2.6), u=1 + .01 * wave(t, 2.6))
    p.rot("body", yaw=14, pitch=1)
    head(p, f=.01 + .055 * sink, u=-.006 - .04 * sink, pitch=2 - 3 * sink, roll=7 * ease(t, .4, 1.0) * (1 - ease(t, 1.9, 2.5)))
    p.rot("jaw", pitch=-3 * sink)
    lids(p, .6 - .6 * blink(t, .75, speed=.6), .6 - .6 * blink(t, .86, speed=.6))


@c.clip("Caught", 1.6, still=True)
def caught(t, p):
    """Outrage, then nothing at all. Falls like a garden ornament."""
    g = keys(t, (0, 0), (.08, 1.12, "out"), (.15, 1))
    a = keys(t, (.34, 0), (.5, -6), (.58, -3, "in"), (.92, 110, "fall"), (1.04, 90, "out"), (1.17, 110, "in"), (1.27, 99, "out"), (1.38, 110, "in"), (1.45, 106, "out"), (1.52, 110, "in"))
    shiver = (1 if round(t * 30) % 2 else -1) * ease(t, .13, .18) * (1 - ease(t, .32, .42))
    th = math.radians(a)
    p.rot("root", roll=a)
    # pivots on the left foot at first; the hull ends up close to where it stood
    p.move("root", x=-.3 * math.sin(th) + .1 * math.sin(math.radians(min(max(2.35 * a, -40), 90))) + .004 * shiver)
    p.move("neck", u=.016 * g)
    head(p, f=-.05 * g, u=.034 * g, pitch=8 * g)
    p.rot("body", pitch=4 * g)
    p.rot("jaw", pitch=-26 * g)
    wings(p, .06 * g, 5 * g)
    p.rot("wingR", roll=40 * bump(t, .92, 1.07, 1.5) + 14 * ease(t, 1.1, 1.5), yaw=24 * bump(t, .92, 1.07, 1.5) + 8 * ease(t, 1.1, 1.5))
    p.rot("tail", pitch=-14 * g)
    fan(p, .6 * g)
    for side, x in (("L", 1), ("R", -1)):
        p.foot(side, x=.01 * x * g, f=.012 * g)
        p.rot("foot" + side, pitch=8 * g, yaw=10 * x * g)
    lids(p, mix(.5, 1, min(g, 1)))
    p.ground()


seal(c)
main(c)
