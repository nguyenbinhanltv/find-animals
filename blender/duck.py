"""The duck. A low boat with a long neck and the eyes of somebody who took a ticket an hour ago. See lib.py for how this works.
blender -b --factory-startup --python blender/duck.py -- build | look out.png | sheet outdir [Clip,Clip] | check"""
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *  # noqa: E402,F403
from lib import Crisp, _between, _loft, _outward, _rot, V  # noqa: E402

c = Character("duck", tris=2200, voxel=0.0076, coats=4, joint=0.05, edge=0.013, wonk=0.0022, shut=.12)

c.bones(
    ("root", None, (0, 0, 0), (0, .2, 0)),
    ("body", "root", (0, -.03, .18), (0, .12, .18)),
    ("belly", "body", (0, -.06, .23), (0, .1, .23)),
    ("neck", "body", (0, .09, .225), (0, .08, .435)),
    ("neckTop", "neck", (0, .08, .435), (0, .175, .626)),
    ("head", "neckTop", (0, .175, .626), (0, .3, .626)),
    ("jaw", "head", (0, .245, .632), (0, .335, .622)),
    ("eyeL", "head", (.05, .221, .666), (.05, .221, .7)),
    ("lidL", "head", (.05, .221, .666), (.05, .221, .7)),
    ("tail", "body", (0, -.2, .31), (0, -.3, .4)),
    ("curl", "tail", (0, -.235, .36), (0, -.255, .44)),
    ("wingL", "body", (.112, .09, .293), (.128, -.05, .288)),
    ("wingTipL", "wingL", (.128, -.05, .288), (.09, -.2, .313)),
    ("legL", "body", (.06, -.01, .212), (.068, -.062, .1)),
    ("shinL", "legL", (.068, -.062, .1), (.068, -.014, .018)),
    ("footL", "shinL", (.068, -.014, .018), (.068, .07, .018)),
)

#        white      drake      hen        cream-grey
COAT = ["#EFE6D0", "#A8A397", "#94703F", "#EAD7AC"]
CHEST = ["#F3EBD8", "#A8A397", "#A37C48", "#EFDFB8"]
NECK = ["#F2E9D5", "#2C6147", "#A98656", "#EFDFB8"]
HEAD = ["#F4ECD9", "#2A6B4A", "#A98656", "#F0E1BC"]
TAIL = ["#E9DEC4", "#E4DCC8", "#B08F60", "#DCCBA2"]
WING = ["#E8DDC4", "#8C8272", "#7C5B34", "#8E9191"]
LID = ["#D5C6A4", "#1C4532", "#7A5932", "#CDB98C"]
BILL = ["#E0832F", "#C9AC3C", "#C57A35", "#E0903A"]
LEG = ["#DD7B2C", "#DB7A2C", "#CF7530", "#DA8034"]

c.soft(
    # a hull
    ball("belly", (0, -.06, .236), (.158, .21, .135), COAT),
    ball("body", (0, .095, .25), (.134, .13, .13), CHEST, k=.07),
    cone("body", (0, -.15, .276), (0, -.215, .318), .106, .064, COAT, k=.07),
    # an S with no interest in hurrying
    cone({"body": .6, "neck": .4}, (0, .122, .315), (0, .155, .4), .1, .062, CHEST, k=.06, joint=.07),
    cone("neck", (0, .155, .4), (0, .138, .5), .057, .0455, NECK, k=.04, joint=.06),
    cone("neckTop", (0, .138, .5), (0, .165, .61), .0455, .046, NECK, k=.03, joint=.06),
    ball("head", (0, .194, .657), (.056, .075, .057), HEAD, k=.03, detail=1.8, tag="head"),
    ball("head", (0, .227, .64), (.05, .05, .04), HEAD, k=.03, detail=1.8, tag="head"),
    # tail: a short paddle, turned up at the end
    cone("tail", (0, -.2, .32), (0, -.28, .392), .068, .036, TAIL, flat=((0, .75, 1), .45), k=.04, detail=1.3, tag="tail"),
)
c.soft(*mirror(
    cone("tail", (.03, -.2, .323), (.05, -.265, .38), .045, .022, TAIL, flat=((0, .75, 1), .5), k=.015, detail=1.3, tag="tail"),
    cone({"body": .3, "legL": .7}, (.066, -.02, .18), (.068, -.052, .118), .06, .034, COAT, k=.05),
    # wings are their own shells, so they can open
    ball("wingL", (.13, .04, .276), (.03, .085, .066), WING, rot=(4, 6, 4), group="wing", tag="wing"),
    cone({"wingL": .4, "wingTipL": .6}, (.137, -.01, .298), (.1, -.235, .352), .046, .017, WING, flat=((1, -.17, 0), .42), group="wing", k=.014, detail=1.2, tag="wing"),
    cone({"wingL": .4, "wingTipL": .6}, (.142, -.01, .273), (.122, -.225, .3), .048, .018, WING, flat=((1, -.1, 0), .42), group="wing", k=.008, detail=1.2, tag="wing"),
    cone({"wingL": .6, "wingTipL": .4}, (.142, .01, .25), (.134, -.175, .246), .046, .019, WING, flat=((1, -.05, 0), .42), group="wing", k=.008, detail=1.2, tag="wing"),
))


def bill(bone, rows, col):
    """A spatula: rows = (f, u, half width, half height, how flat the sides are)."""
    rings = []
    for f, u, w, h in rows:
        rings.append([(w * math.copysign(abs(math.cos(a)) ** .7, math.cos(a)), -f, u + h * math.copysign(abs(math.sin(a)) ** .8, math.sin(a)))
                      for a in (2 * math.pi * (j + .5) / 8 for j in range(8))])
    v, faces = _loft(rings)
    return Crisp(bone, v, _outward(v - v.mean(0), faces), col, sharp=42, tag="bill")


c.crisp(
    bill("head", [(.243, .651, .036, .026), (.272, .642, .032, .0165), (.303, .6315, .037, .0105), (.329, .6285, .04, .0085), (.347, .6275, .03, .007)], BILL),
    bill("jaw", [(.245, .624, .028, .01), (.295, .6195, .03, .006), (.326, .6185, .034, .005), (.34, .6185, .026, .004)], BILL),
    # one curl, the single frivolous thing about it
    tube("curl", [(0, -.222, .346), (0, -.254, .378), (0, -.273, .416), (0, -.27, .455), (0, -.244, .478), (0, -.214, .473), (0, -.201, .452)],
         [.029, .0275, .025, .022, .0185, .0135, .005], TAIL, seg=6, up=(1, 0, 0), sharp=95, tag="curl"),
)


def web():
    """One broad wet foot: three toes, skin between them, heel spur."""
    edge = [(0, -.032), (-.017, -.006), (-.052, .066), (-.041, .076), (-.022, .066), (-.005, .092), (.007, .092), (.024, .064), (.043, .072), (.053, .06), (.018, -.006)]
    n = len(edge)
    v = [(.068 + x, .014 - f, 0) for x, f in edge] + [(.068 + x * .97, .014 - f * .97, .009) for x, f in edge] + [(.068, .014, .027)]
    faces = [tuple(range(n))[::-1]] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [(n + i, n + (i + 1) % n, 2 * n) for i in range(n)]
    v = np.array(v)
    return Crisp("footL", v, _outward(v - v.mean(0), faces), LEG, sharp=35, tag="leg")


c.crisp(*mirror(
    sphere("eyeL", (.0485, .223, .666), (.0085, .0165, .016), "#E9DFC8", rot=(0, -34, 0), seg=8, rings=4, raw=True, tag="eye"),
    sphere("eyeL", (.0535, .2275, .6615), (.006, .009, .0095), "#1A1412", rot=(0, -34, 0), seg=6, rings=4, raw=True, tag="eye"),
    dome("lidL", (.047, .221, .6655), (.0165, .0245, .0205), LID, rot=(-2, -34, 4), seg=9, rings=3, tag="lid"),
    tube("shinL", [(.068, -.064, .118), (.068, -.06, .096), (.068, -.034, .053), (.068, -.014, .014)], [.0155, .0165, .013, .015], LEG, seg=6, tag="leg"),
    web(),
))

# Brush dabs: soft feather tips on three coats, the whole dowdy pattern on the hen.
DAB = ["#E2D5B8", "#96907F", "#573C22", "#E0CB9A"]


def outer(v):
    return v.nrm[:, 0] * np.sign(v.x) > .6


def flash(v):
    """Where the blue wing mirror goes: one spot per wing."""
    return outer(v) & (np.abs(v.f + .098) < .01) & (np.abs(v.u - .277) < .006)


c.crisp(*dabs(c, 74, (.04, .02), DAB, where=lambda v: (v.u > .14) & (v.u < .395) & ~v.tag("tail"), flow=(0, -1, .15), spacing=.046, lift=.003, seed=4),
        *dabs(c, 18, (.055, .019), DAB, group="wing", where=lambda v: outer(v) & (v.f < .07) & (np.hypot(v.f + .098, (v.u - .277) * 1.6) > .05), flow=(0, -1, .1),
              spacing=.033, lift=.003, seed=6, tag="wingdab"),
        *dabs(c, 2, (.108, .056), [WING[0], "#EFE7D5", "#E4D3AE", WING[3]], group="wing", where=flash, flow=(0, -1, .1), spacing=.1, lift=.0025, seed=7, tag="flash"),
        *dabs(c, 2, (.082, .04), [WING[0], "#35589B", "#35589B", WING[3]], group="wing", where=flash, flow=(0, -1, .1), spacing=.1, lift=.0045, seed=7, tag="flash"))


# ---------------------------------------------------------------- markings with a hard edge
c.stencil("hood", lambda v: v.u - .466 + .3 * (v.f - .15))
c.stencil("ring", lambda v: np.minimum(v.u - .43 + .3 * (v.f - .15), v.f - .02))


@c.stencil("vest")
def vest(v):
    """The drake's chestnut waistcoat."""
    return .172 - np.linalg.norm(np.stack((v.x * .8, v.f - .185, (v.u - .31) * .9), 1), axis=1) + (v.noise(.07, 3) - .5) * .02


@c.stencil("saddle")
def saddle(v):
    """Grey back of the cream one."""
    return np.minimum.reduce([v.u - .283 - .25 * np.maximum(v.f, 0) + (v.noise(.08, 6) - .5) * .03, .11 - v.f - .4 * (v.u - .34), v.f + .245])


c.stencil("cap", lambda v: v.u - .668 + .35 * np.maximum(v.f - .2, 0))


@c.paint
def paint(v, coat, col):
    def put(mask, name):
        m = np.clip(mask * np.ones(len(v.x)), 0, 1)[:, None]
        col[:] = col * (1 - m) + np.array(rgb(name)) * m
    hard = v.tag("eye") | v.tag("bill") | v.tag("leg") | v.tag("lid") | v.tag("curl") | v.tag("flash") | v.tag("wingdab")
    dab, wing = v.tag("dab"), v.tag("wing")
    down = ~hard & ~dab & ~wing
    # the nail at the end of the bill, and two small holes to sigh through
    put(v.tag("bill") * np.clip((v.f - .333) / .01, 0, 1) * .75, ["#A85A22", "#8C7428", "#7E4A24", "#A8621F"][coat])
    put(v.tag("leg") * (v.u < .012) * .35, "#9A4E1C")
    put(wing * np.clip((-.1 - v.f) / .07, 0, 1) * .7, ["#CABB9C", "#5B5348", "#543B22", "#6C7072"][coat])
    if coat == 1:
        put(down & v.inside("vest"), "#74402C")
        put(dab & (v.f > .08), "#5A3022")
        put(down & v.inside("ring"), "#EFE7D5")
        put(down & v.inside("hood"), HEAD[1])
        put(down * np.clip((-.16 - v.f) / .03, 0, 1) * ~v.tag("tail"), "#3A3634")
        put(dab & (v.f < -.17), "#3A3634")
        put(v.tag("curl"), "#2E2B2B")
    if coat == 2:
        # a pale face with a dark cap and a line through the eye
        put(down * np.clip((v.u - .4) / .08, 0, 1) * .5, "#C6A878")
        put(down & v.inside("cap"), "#5E4226")
        put(v.tag("curl"), "#6F5030")
    if coat == 3:
        put(down & v.inside("saddle"), "#8E9191")
        put(dab & v.inside("saddle") | v.tag("wingdab"), "#7D8182")
        put(v.tag("curl"), "#8E9191")
    return col


for side in "LR":
    c.limb(side, "leg" + side, "shin" + side, foot="foot" + side)
c.limb("neck", "neck", "neckTop", foot="head")       # the head is planted in space like a foot; the body moves under it
c.jiggle("curl", stiff=420, damp=10, limit=35)
c.jiggle("tail", stiff=520, damp=14, limit=26)
c.jiggle("wingTipL", stiff=900, damp=26, limit=30, amount=.7)


# ---------------------------------------------------------------- acting
def head(p, f=0.0, u=0.0, x=0.0, pitch=0.0, yaw=0.0, roll=0.0):
    """Where the head is and where it points, both in space."""
    p.foot("neck", x=x, f=f, u=u)
    p.rot("head", pitch=pitch, yaw=yaw, roll=roll)


def wings(p, open_, lift=0.0, tip=0.0):
    """open_ 0 = folded, 1 = straight out to the sides; lift and tip raise the wing and its outer half (degrees)."""
    p.both("wing", roll=-76 * open_, yaw=-74 * open_, pitch=-lift)
    p.both("wingTip", pitch=-tip)


def lids(p, left, right=None):
    """Duck eyes: .5 is normal service, 0 is asleep, 1 is news."""
    for side, k in (("L", left), ("R", left if right is None else right)):
        shut, wide = clamp(1 - 2 * k), max(2 * k - 1, 0)
        p.move("lid" + side, u=-.0135 * shut + .0125 * wide)
        p.scale("lid" + side, u=1 - .3 * wide)
        p.scale("eye" + side, u=1 - .88 * shut + .1 * wide)


def blink(t, *times, speed=1.0):
    """How far the lids come down (0..1) for slow, tired blinks at the given times."""
    return max(keys(t, (a, 0), (a + .1 / speed, 1), (a + .2 / speed, 1), (a + .36 / speed, 0)) for a in times)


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


LOW, HIGH = (0.0, 92.73), (0.0, 63.56)                      # rest directions of the two neck bones


def stride(gait, p, t, side, phase, lift, droop, **kw):
    """One leg of a gait; the toes hang in proportion to the lift, so they never dip into the ground."""
    gait.step(p, t, side, phase, lift=lift, **kw)
    p.rot("foot" + side, pitch=-droop * p.feet[side][2] / lift)


@c.clip("Idle", 6, loop=True)
def idle(t, p):
    """Waits. Looks left: the queue has not moved. Shakes the tail. Waits."""
    sigh = keys(t, (.3, 0), (1.0, 1), (1.25, 1), (1.7, -.45), (2.5, 0))
    look = keys(t, (1.9, 0), (2.5, 1), (3.5, 1), (4.1, 0))
    wag = ease(t, 4.3, 4.42) * (1 - ease(t, 4.95, 5.12))
    buzz = wave(t, 4 / 30)
    lean = keys(t, (1.5, 0), (2.2, 1), (3.9, 1), (4.5, -.6), (5.3, -.6), (5.95, 0))
    p.scale("belly", x=1 + .012 * wave(t, 3) + .03 * sigh, u=1 + .012 * wave(t, 3) + .03 * sigh)
    p.move("body", u=.006 * sigh, x=.014 * lean)
    p.rot("body", roll=2.2 * lean + 2.5 * wag * buzz, yaw=5 * wag * buzz, pitch=-3 * wag)
    head(p, u=.01 * sigh - .006 * look - .012 * wag, f=-.006 * sigh + .01 * look, x=.016 * look, yaw=46 * look, pitch=4 * max(sigh, 0) - 5 * look - 3 * wag,
         roll=-4 * look)
    p.rot("tail", yaw=34 * wag * buzz, pitch=-9 * wag + 3 * sigh)
    wings(p, .02 * wag, 3 * wag * buzz)
    lids(p, .5 + .09 * keys(t, (2.4, 0), (2.6, 1), (2.9, 1), (3.1, 0)) - .5 * max(blink(t, .2, 1.5, 3.55, 5.2, speed=.9), 0))


WALK = c.gait("walk", period=20 / 60, stride=1.3 * 11 / 60, duty=11 / 20)


@c.clip("Walk", 20 / 60, loop=True, rate=60)
def walk(t, p):
    """The stern goes everywhere except forward. The head is not involved."""
    T = WALK.period
    for side, ph, x in (("L", 0, 1), ("R", .5, -1)):
        stride(WALK, p, t, side, ph, .058, 32, peak=.5, x=-.018 * x)
        p.rot("foot" + side, yaw=-9 * x)
    sway = wave(t, T, .07)
    p.move("body", x=.02 * sway, u=-.03 + .008 * wave(t, T / 2, .12))
    p.rot("body", roll=11.5 * sway, yaw=9 * wave(t, T, -.06), pitch=-1.5 + 1.5 * wave(t, T / 2, .3))
    head(p, x=-.006 * sway, f=.006 + .012 * wave(t, T / 2, .35), u=-.027 + .005 * wave(t, T / 2, .05), roll=-4 * sway, pitch=1.5 * wave(t, T / 2, .1))
    p.rot("tail", yaw=20 * wave(t, T, .1), roll=-6 * sway)
    wings(p, .03, 4 * wave(t, T / 2, .2))


RUN = c.gait("run", period=16 / 60, stride=3.3 * 4 / 60, duty=4 / 16)


@c.clip("Run", 16 / 60, loop=True, rate=60)
def run(t, p):
    """Somebody opened a second counter."""
    T = RUN.period
    for side, ph, x in (("L", 0, 1), ("R", .5, -1)):
        stride(RUN, p, t, side, ph, .092, 56, peak=.45, x=-.02 * x)
    sway, hop = wave(t, T, .07), wave(t, T / 2, -.28)
    p.move("body", x=.021 * sway, u=-.016 + .014 * hop)
    p.rot("body", roll=15 * sway, yaw=11 * wave(t, T, -.06), pitch=-7 + 2 * wave(t, T / 2, .1))
    head(p, f=.135 + .016 * wave(t, T / 2, .15), u=-.155 + .012 * hop, x=-.01 * sway, roll=-7 * sway, pitch=6 + 4 * hop)
    wings(p, .4, 16 + 20 * wave(t, T / 2, .1), 9 * wave(t, T / 2, -.1))
    p.rot("jaw", pitch=-12 - 7 * hop)
    p.rot("tail", yaw=26 * wave(t, T, .1), pitch=-9)
    lids(p, .86)


@c.clip("Swim", 1.0, loop=True)
def swim(t, p):
    """Above the waterline: a cruise. Below it: pedalling."""
    for side, ph in (("L", 0), ("R", .5)):
        k = (t / .5 + ph) % 1.0
        push = ease(k, .0, .5) - ease(k, .5, 1.0)           # slow sweep back with the web spread, quick return with it folded
        p.foot(side, f=.075 - .16 * push, u=.03 + .035 * math.sin(math.pi * clamp((k - .5) * 2)), x=(-.008 if side == "L" else .008))
        p.rot("foot" + side, pitch=-20 - 50 * ease(k, .1, .45) * (1 - ease(k, .5, .9)) - 35 * math.sin(math.pi * clamp((k - .5) * 2)))
    p.move("body", u=.008 * wave(t, 1), x=.004 * wave(t, .5))
    p.rot("body", pitch=2.5 + 2 * wave(t, 1, .2), roll=2.4 * wave(t, .5, .1), yaw=2.5 * wave(t, .5, -.1))
    head(p, u=.008 * wave(t, 1, -.08), f=.006 + .01 * wave(t, .5, .1), pitch=1.5 * wave(t, 1))
    p.rot("tail", yaw=9 * wave(t, .5, .2), pitch=5)


@c.clip("Act1", 1.9)
def preen(t, p):
    """One must look one's best for the counter. The bill goes in under the wing at about 0.9 s and means business at 1.1 s."""
    k = keys(t, (.06, 0), (.2, -.04), (.66, 1), (1.34, 1), (1.72, 0))
    k_, in_ = clamp(k), ease(t, .58, .86) * (1 - ease(t, 1.28, 1.44))
    nib = in_ * wave(t, .1) * ease(t, .8, .9)
    dig = bump(t, .84, 1.1, 1.3)
    coil(p, (mix(0, 32, k_), mix(LOW[1], 68 - 6 * in_, k)), (mix(0, 152, k_), mix(HIGH[1], 2 - 10 * in_ - 5 * dig, k)),
         pitch=-34 * k_ - 7 * nib - 8 * dig, yaw=mix(0, 152, k_) + 6 * nib, roll=14 * k_ + 9 * nib, twist=52 * k_)
    p.rot("body", yaw=-9 * k_, roll=-4 * k_ - 2.5 * dig, pitch=2 * k_)
    p.move("body", x=-.012 * k_, u=-.008 * k_)
    p.rot("wingL", roll=-30 * k_ - 5 * nib - 9 * dig, yaw=-16 * k_ - 6 * dig, pitch=-8 * k_ - 4 * nib)
    p.rot("jaw", pitch=-9 * in_ * (1 + wave(t, .1, .25)))
    p.rot("tail", yaw=18 * (bump(t, 1.4, 1.48, 1.56) - bump(t, 1.52, 1.6, 1.68) + .7 * bump(t, 1.62, 1.7, 1.8)), pitch=-5 * k_)
    lids(p, .5 - .34 * k_ - .5 * (1 - k_) * blink(t, 1.55))


@c.clip("Act2", 1.8)
def dip(t, p):
    """Stern up, bow down. Whatever is down there is swallowed at 1.0 s; the face does not say whether it was good."""
    k = keys(t, (0, 0), (.22, -.05), (.72, 1), (1.06, 1), (1.34, -.04), (1.58, -.02), (1.8, 0))
    d = max(k, 0)
    sift = ease(t, .68, .76) * (1 - ease(t, 1.0, 1.1))
    s = wave(t, .1) * sift
    gulp = bump(t, 1.2, 1.36, 1.6)
    p.rot("body", pitch=-32 * k, roll=2.5 * s)
    p.move("body", u=-.018 * d, f=-.022 * d)
    head(p, f=.15 * k + .012 * s, u=-.478 * k + .012 * gulp, x=.012 * wave(t, .2) * sift, pitch=-54 * d ** .8 + 5 * s + 22 * gulp, yaw=9 * wave(t, .2) * sift)
    p.rot("jaw", pitch=-11 * bump(t, .5, .68, .8) - 9 * sift * (1 + wave(t, .1, .3)) - 12 * bump(t, 1.22, 1.28, 1.34) - 9 * bump(t, 1.34, 1.39, 1.45))
    p.rot("tail", yaw=27 * sift * wave(t, .1333) + 16 * (bump(t, 1.42, 1.48, 1.55) - bump(t, 1.5, 1.57, 1.65)), pitch=-13 * d)
    wings(p, .05 * d, 5 * d)
    lids(p, .5 - .36 * ease(t, .6, .7) * (1 - ease(t, 1.1, 1.2)) - .45 * blink(t, 1.36))


@c.clip("Call", .9)
def call(t, p):
    """WAAK. Waak. waak. An objection, a repetition, and a note for the record."""
    def q(at, size):
        return size * keys(t, (at, 0), (at + .07, 1, "back"), (at + .15, .85), (at + .24, 0))
    k = q(0, 1) + q(.3, .85) + q(.54, .62)
    head(p, f=.062 * k, u=-.008 * k, pitch=13 * k, roll=3 * (q(0, 1) - q(.3, .8)))
    p.rot("jaw", pitch=-34 * k)
    p.rot("body", pitch=-4 * k)
    p.scale("belly", x=1 - .04 * k, u=1 - .03 * k)
    p.rot("tail", pitch=-16 * k, yaw=10 * (q(0, 1) - q(.3, 1) + q(.54, 1)))
    lids(p, .5 - .42 * min(k, 1))


@c.clip("Startle", 8 / 30, still=True)
def startle(t, p):
    """The one time the eyelids go up."""
    k = keys(t, (0, 0), (.1, 1.16, "out"), (8 / 30, 1))
    m = min(k, 1)
    hop = bump(t, 0, .07, .15)
    p.move("body", u=-.01 * k + .045 * hop, f=-.025 * k)
    p.rot("body", pitch=11 * k)
    head(p, f=-.03 * k, u=.026 * k + .03 * hop, pitch=-5 * k)
    for side, x in (("L", 1), ("R", -1)):
        p.foot(side, x=.026 * x * m, f=(-.02 if x > 0 else .03) * m, u=.04 * hop)
        p.rot("foot" + side, yaw=12 * x * m)
    wings(p, .5 * k, 20 * k, 12 * k)
    p.rot("jaw", pitch=-20 * k)
    p.rot("tail", pitch=-20 * k)
    lids(p, mix(.5, 1, m))


@c.clip("Rest", 4.8, loop=True)
def rest(t, p):
    """Moored. Bill filed under the wing until somebody calls its number."""
    k = wave(t, 2.4)
    peek = keys(t, (2.9, 0), (3.1, 1), (3.5, 1), (3.8, 0))
    p.move("body", u=-.097 + .002 * k)
    p.move("neck", u=-.085, f=-.012)
    p.scale("belly", x=1.05 + .022 * k, u=1.02 + .02 * k, f=1.02)
    coil(p, (20, 77 + 1.2 * k), (164, 9 + 1.5 * k + 3 * peek), pitch=-14 + k + 4 * peek, yaw=158, roll=6, twist=70)
    wings(p, .03, 1.5 * k)
    p.rot("wingL", roll=-9)
    p.rot("tail", pitch=6 + 2 * k, yaw=13 * bump(t, 3.5, 3.6, 3.7) - 13 * bump(t, 3.62, 3.72, 3.84))
    lids(p, 0, .34 * peek)


@c.clip("Stare", 2.6, loop=True, jiggle=.5)
def stare(t, p):
    """Straight into the lens. Blinks, one eye at a time, because why hurry both."""
    sink = .5 - .5 * math.cos(2 * math.pi * t / 2.6)
    p.scale("belly", x=1 + .01 * wave(t, 2.6), u=1 + .01 * wave(t, 2.6))
    p.rot("body", yaw=16)
    head(p, f=.05 * sink, u=-.05 * sink, pitch=-7 - 3 * sink, roll=6 * ease(t, .3, .9) * (1 - ease(t, 2.0, 2.5)))
    p.rot("jaw", pitch=-3.5 * sink)
    lids(p, .55 - .55 * blink(t, .75, speed=.75), .55 - .55 * blink(t, 1.3, speed=.75))


@c.clip("Caught", 1.6, still=True)
def caught(t, p):
    """Eyelids up, everything else stops. Then it goes over like a bath toy and rocks on its own hull."""
    g = keys(t, (0, 0), (.08, 1.12, "out"), (.15, 1))
    a = keys(t, (.34, 0), (.5, -6), (.58, -3, "in"), (.9, 103, "fall"), (1.02, 84, "out"), (1.16, 103, "in"), (1.26, 92, "out"), (1.37, 103, "in"), (1.44, 99, "out"), (1.52, 103, "in"))
    shiver = (1 if round(t * 30) % 2 else -1) * ease(t, .13, .18) * (1 - ease(t, .32, .42))
    th = math.radians(a)
    p.rot("root", roll=a)
    # pivots on the left foot at first; the hull ends up close to where it stood
    p.move("root", x=-.235 * math.sin(th) + .1 * math.sin(math.radians(min(max(2.35 * a, -40), 90))) + .004 * shiver)
    head(p, f=-.01 * g, u=.03 * g, pitch=6 * g)
    p.rot("body", pitch=4 * g)
    p.rot("jaw", pitch=-22 * g)
    wings(p, .06 * g, 5 * g)
    p.rot("wingR", roll=40 * bump(t, .9, 1.05, 1.5) + 14 * ease(t, 1.1, 1.5), yaw=24 * bump(t, .9, 1.05, 1.5) + 8 * ease(t, 1.1, 1.5))
    p.rot("tail", pitch=-14 * g)
    for side, x in (("L", 1), ("R", -1)):
        p.foot(side, x=.008 * x * g, f=.01 * g)
        p.rot("foot" + side, pitch=8 * g, yaw=10 * x * g)
    lids(p, mix(.5, 1, min(g, 1)))
    p.ground()


seal(c)
main(c)
