"""The rabbit. A witness: saw everything, will say nothing. See lib.py for how this file works, cat.py for who did it.
blender -b --factory-startup --python blender/rabbit.py -- build | look out.png | sheet outdir [Clip,Clip] | check"""
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *  # noqa: E402,F403
from lib import Crisp, Gait, V, _Glb, _loft, _outward, _rot  # noqa: E402

c = Character("rabbit", tris=2400, voxel=0.0052, coats=4, joint=0.04, edge=0.014, wonk=0.0014, shut=.06)

EYE, TURN = (.0835, .166, .292), 50                         # where the eyes are and how far they look past you
EAR, LONG = (.036, .098, .338), .186                        # foot of the ear, and the famous length of it

c.bones(
    ("root", None, (0, 0, 0), (0, .2, 0)),
    ("body", "root", (0, -.04, .16), (0, .1, .16)),
    ("belly", "body", (0, -.06, .15), (0, .04, .15)),
    ("hips", "body", (0, -.03, .16), (0, -.16, .16)),
    ("chest", "body", (0, -.01, .16), (0, .1, .16)),
    ("neck", "chest", (0, .05, .2), (0, .09, .25)),
    ("head", "neck", (0, .09, .25), (0, .22, .25)),
    ("headNose", "head", (0, .205, .255), (0, .255, .255)),
    ("jaw", "head", (0, .155, .222), (0, .23, .216)),
    ("eyeL", "head", (EYE[0], EYE[1], EYE[2] - .006), (EYE[0], EYE[1], EYE[2] + .02)),
    ("headLidL", "head", EYE, (EYE[0], EYE[1], EYE[2] + .03)),
    ("earL", "head", EAR, (EAR[0] + .012, EAR[1] - .012, EAR[2] + .085)),
    ("earTipL", "earL", (EAR[0] + .012, EAR[1] - .012, EAR[2] + .085), (EAR[0] + .027, EAR[1] - .024, EAR[2] + LONG)),
    ("tail", "hips", (0, -.18, .17), (0, -.235, .195)),
    ("legFL", "chest", (.05, .06, .165), (.056, .022, .1)),
    ("shinFL", "legFL", (.056, .022, .1), (.053, .084, .022)),
    ("footFL", "shinFL", (.053, .084, .022), (.053, .12, .022)),
    ("legBL", "hips", (.08, -.105, .15), (.108, -.015, .085)),
    ("shinBL", "legBL", (.108, -.015, .085), (.1, -.135, .022)),
    ("footBL", "shinBL", (.1, -.135, .022), (.1, -.01, .022)),
)

#        brown      grey       white      Dutch
COAT = ["#9C6A3E", "#868C93", "#F1EADB", "#2E2A2A"]
PALE = ["#E6CFA6", "#D5D6D2", "#F6F0E4", "#F3ECDD"]
FACE = ["#A57245", "#8E949A", "#F3ECDE", "#2E2A2A"]
LEG = ["#A8774A", "#949A9F", "#F3ECDE", "#F3ECDD"]
SHANK = ["#94643A", "#80868D", "#EFE8D9", "#2E2A2A"]
LID = ["#C79B69", "#B3B7B9", "#E6DAC8", "#6B615C"]
EARIN = ["#D3A083", "#BFA09B", "#E5AFA2", "#8E6E69"]
NOSE = ["#6E3F34", "#4E4547", "#D98F86", "#3B2D2D"]
BEAD = ["#1D1410", "#171518", "#7A2326", "#7A4A28"]
SHADE = ["#6E4526", "#5E646C", "#CFC3AE", "#2E2A2A"]
DARK, WHITE = COAT[3], PALE[3]

# A loaf. The crust is fur, the filling is information.
c.soft(
    ball("belly", (0, -.035, .164), (.127, .135, .134), COAT, detail=.7),
    ball("hips", (0, -.09, .172), (.124, .124, .146), COAT, k=.06, detail=.8),
    ball("chest", (0, .05, .168), (.113, .105, .112), COAT, k=.07, detail=.9),
    ball("belly", (0, -.02, .07), (.085, .12, .04), PALE, k=.04, detail=.7),
    # the dewlap: a cravat, worn to all hearings
    ball("chest", (0, .112, .165), (.074, .044, .052), PALE, k=.03, detail=1.1, tag="bib"),
    cone({"chest": .4, "neck": .6}, (0, .045, .21), (0, .1, .262), .09, .078, COAT, k=.05, joint=.05),
    # head: an egg, lying down, listening
    ball("head", (0, .122, .275), (.092, .095, .086), FACE, k=.025, detail=1.5, tag="face"),
    cone("head", (0, .16, .27), (0, .207, .2515), .058, .037, FACE, k=.03, detail=1.8, tag="face"),
    ball("tail", (0, -.212, .205), (.044, .035, .046), PALE, k=.006, joint=.025, edge=.006, detail=1.2, tag="tail"),
)
c.soft(*mirror(
    ball("head", (.051, .138, .25), (.049, .056, .046), FACE, k=.03, detail=1.5, tag="cheek"),
    ball("headNose", (.0165, .224, .2395), (.0225, .0225, .021), PALE, k=.01, joint=.03, detail=2.2, tag="muzzle"),
    ball("legFL", (.055, .058, .13), (.045, .056, .07), COAT, k=.04),
    cone("legFL", (.056, .05, .1), (.055, .06, .07), .036, .029, LEG, k=.025),
    cone("shinFL", (.055, .06, .068), (.053, .08, .026), .027, .0225, LEG, k=.018, joint=.03),
    # haunches: most of a rabbit is preparation for leaving
    ball("legBL", (.1, -.095, .13), (.056, .094, .096), COAT, rot=(-14, 0, 0), k=.01, tag="haunch"),
    cone("legBL", (.1, -.06, .09), (.106, -.03, .075), .05, .038, COAT, k=.03, tag="haunch"),
    cone("shinBL", (.106, -.035, .066), (.1, -.13, .032), .034, .0245, SHANK, k=.02, joint=.03),
))
# The jaw is its own shell. It opens for food and for other people's keys, never for questions.
c.soft(
    cone("jaw", (0, .148, .2285), (0, .19, .2185), .038, .0265, FACE, group="jaw", detail=1.3, tag="jaw"),
    ball("jaw", (0, .2035, .2165), (.0255, .0225, .0185), PALE, group="jaw", k=.012, detail=2, tag="jaw"),
)


def paw(bone, at, size, col, heel=0.0, tag="paw"):
    """A bread roll: size = (half width, length behind, length ahead, height). Flat underneath, cut between the toes.
    heel moves the top of the instep back."""
    w, back, front, high = size
    half = [(0, front)] + [(w * .5, front * .84), (w * .78, front * .9), (w, front * .5), (w * .96, -back * .35), (w * .74, -back * .8), (w * .3, -back)]
    ring = half + [(-a, b) for a, b in reversed(half[1:])]
    h = [1, .74, .95, .9, 1, 1.1, 1.1]
    h += h[:0:-1]
    rows = [[(a * .88, -b * .94, 0) for a, b in ring], [(a, -b, high * .45 * k) for (a, b), k in zip(ring, h)],
            [(a * .62, -b * .62 + heel if b > 0 else -b * .8, high) for a, b in ring]]
    v, faces = _loft(rows, (True, True))
    v = v + V((at[0], at[1], 0))
    return Crisp(bone, v, _outward(v - v.mean(0), faces), col, sharp=72, tag=tag)


POSE = _rot(7, 24, 8)


def ear():
    """A spoon with a hollow front. Two bones inside, so that it can also be used as punctuation."""
    rows = []
    for k, w in ((-.06, .018), (.14, .0235), (.36, .032), (.56, .035), (.76, .0315), (.92, .0195)):
        z, d = LONG * k, .012 + .22 * w
        rows.append([(w, -.002, z), (w * .12, .0095, z), (-w, -.002, z), (-w * .66, d, z), (w * .66, d, z)])
    rows.append([(0, .006, LONG)])
    v, faces = _loft(rows, (False, False))
    v = v @ POSE.T + V(EAR)
    return Crisp("earL", v, _outward(v - v.mean(0), faces), FACE, sharp=52, tag="ear")


def _bent(piece):
    """Crisp pieces are rigid; ears are the exception: the weight slides from earL to earTipL along the way up."""
    def run(cr):
        m = piece(cr)
        if cr.tag == "ear":
            k = np.clip(((m["P"][:, 2] - EAR[2]) / LONG - .24) / .42, 0, 1)
            k = k * k * (3 - 2 * k)
            m["W"] = np.zeros_like(m["W"])
            m["W"][:, c.idx[cr.bone]], m["W"][:, c.idx["earTip" + cr.bone[-1]]] = 1 - k, k
        return m
    return run


c._crisp_piece = _bent(c._crisp_piece)

c.crisp(
    sphere("headNose", (0, .2415, .2525), (.0145, .009, .0085), NOSE, rot=(-16, 0, 0), seg=7, rings=3, raw=True, tag="nose"),
)
c.crisp(*mirror(
    sphere("eyeL", EYE, (.015, .0135, .009), BEAD, rot=(-90, TURN, 0), seg=10, rings=3, raw=True, tag="eye"),
    dome("headLidL", (EYE[0] - .002, EYE[1] - .002, EYE[2] + .005), (.021, .0155, .0145), LID, rot=(-4, TURN, 0), seg=8, rings=3, tag="lid"),
    block("headNose", (.0036, .2215, .2165), (.0066, .0045, .017), "#F2E7CC", rot=(0, 0, 3), tag="teeth"),
    ear(),
    tube("headNose", [(.03, .226, .244), (.078, .232, .25), (.118, .222, .252)], [.0016, .0013, .001], "#EFE6D4", seg=3, tip=True, tag="whisker"),
    tube("headNose", [(.03, .226, .237), (.078, .229, .232), (.116, .216, .222)], [.0016, .0013, .001], "#EFE6D4", seg=3, tip=True, tag="whisker"),
    paw("footFL", (.053, .092), (.024, .028, .036, .031), LEG, heel=.006),
    paw("footBL", (.1, -.075), (.0285, .086, .092, .041), LEG, heel=.034),
))


@c.stencil("tail")
def bobtail(v):
    """Where the rabbit ends and the full stop begins."""
    rest = [q for q in c.parts if q.group == "skin" and q.tag != "tail"]
    return np.where(v.f < -.1, c._field(rest, V(v.pos)) - v.near("tail"), -1)


@c.stencil("dutch")
def dutch(v):
    """Black from the waist down, a white shirt, and a black mask with a parting. Dressed for both outcomes."""
    n = (v.noise(.07, 4) - .5) * .026
    rear = -.018 - .3 * (v.u - .17) - v.f + n * 1.5
    mask = .088 + n - np.linalg.norm((v.pos - np.stack((np.sign(v.x) * .07, 0 * v.x + .108, 0 * v.x + .297), 1)) * (1, .95, 1.1), axis=1)
    return np.maximum(rear, np.minimum(mask, np.abs(v.x) - .012 - .3 * np.clip(.31 - v.u, 0, 1)))


@c.stencil("mouth")
def mouth(v):
    """The palate, and the upper side of the jaw. Its outside stays clean when it opens."""
    return np.minimum(np.where(v.tag("jaw"), -.0012, -.0035) - v.other, np.where(v.tag("jaw"), v.u - .219, (v.f - .172) * .5))


@c.paint
def paint(v, coat, col):
    """Markings that follow the animal instead of a part."""
    def put(mask, name, amount=1.0):
        m = np.clip(mask * amount * np.ones(len(v.x)), 0, 1)[:, None]
        col[:] = col * (1 - m) + np.array(rgb(name)) * m
    bare = v.tag("eye") | v.tag("nose") | v.tag("teeth") | v.tag("whisker")
    crisp = v.tag("lid") | v.tag("ear") | v.tag("paw")
    fur = ~bare & ~crisp
    if coat == 3:
        put(fur, WHITE)
        put(fur & v.inside("dutch") & ~v.tag("jaw"), DARK)
    else:
        put(fur & ~v.inside("tail") & (v.f < -.15), COAT[coat])
    put(fur & v.inside("tail"), PALE[coat])
    # inside of the ears: pink in the middle, fur at the rim
    q = np.abs(((V(v.pos) - V(EAR) * np.stack((np.sign(v.x), 0 * v.x + 1, 0 * v.x + 1), 1)) * np.stack((np.sign(v.x), 0 * v.x + 1, 0 * v.x + 1), 1)) @ POSE)[:, 0]
    put(v.tag("ear") * (v.nrm[:, 1] > .35) * np.clip(1.05 - q / .045, 0, 1), EARIN[coat])
    # the fold in front of the haunch
    put(fur & ~v.tag("haunch") & (v.f > -.12) & (v.f < .05), SHADE[coat], .55 * np.clip(1 - v.near("haunch") / .018, 0, 1))
    put(v.inside("mouth") & fur, "#4A1F1D")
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
    c.limb(leg, "leg" + leg, "shin" + leg, foot="foot" + leg)


c.jiggle("earTipL", stiff=230, damp=11, limit=32)


# ---------------------------------------------------------------- acting
LEGS = ("FL", "FR", "BL", "BR")
FORE, HIND = LEGS[:2], LEGS[2:]


@c.stance
def stance(p):
    """Everything folded, nothing relaxed."""
    p.both("ear", pitch=3)


def breathe(p, t, period, depth=.014):
    k = wave(t, period)
    p.scale("belly", x=1 + depth * k, u=1 + depth * k)


def nose(p, t, k=1.0, period=.2):
    """It works. It always works. It is the only part that would talk."""
    w = k * wave(t, period)
    p.move("headNose", u=.0042 * w, f=.001 * w)
    p.rot("headNose", pitch=10 * w)


def lids(p, k):
    """1 = on duty (half shut), 0 = asleep, above 1 = has seen it."""
    p.eyes(k if k < 1 else 1 + (k - 1) * .5)
    for s in "LR":
        p.move("headLid" + s, u=(.0125 if k < 1 else .018) * (k - 1))


def shut(t, a, b, rise=.07, fall=.1):
    return ease(t, a, a + rise) * (1 - ease(t, b - fall, b))


def flick(t, at, size=1.0):
    return size * (bump(t, at, at + .07, at + .16) + .6 * bump(t, at + .17, at + .24, at + .34))


def each(p, legs=LEGS, out=0.0, **kw):
    for leg in legs:
        p.foot(leg, x=out if leg[1] == "L" else -out, **kw)


def tiptoe(p, a, *legs):
    """Heel up by a degrees while the toes keep their place (or toes up, if a is negative)."""
    k = math.radians(a)
    for leg in legs:
        n = (.143 if a > 0 else -.03) if leg[0] == "B" else (.041 if a > 0 else -.02)
        p.foot(leg, f=n * (1 - math.cos(k)) + .022 * math.sin(k), u=n * math.sin(k) + .022 * (math.cos(k) - 1))
        p.rot("foot" + leg, pitch=-a)


def spine(p, k):
    """+1 = one long rabbit, -1 = a ball."""
    p.rot("hips", pitch=-20 * k)
    p.rot("chest", pitch=9 * k)
    p.scale("belly", f=1 + .06 * k, u=1 - .04 * k)


@c.clip("Idle", 6, loop=True)
def idle(t, p):
    # somewhere a twig. All operations are suspended
    alarm = keys(t, (1.9, 0), (2.0, 1), (3.1, 1), (3.5, 0))
    breathe(p, t, 1, .016 * (1 - alarm))
    nose(p, t, (1 - alarm) * (.45 + .55 * ease(wave(t, 1.5), -.4, .4)))
    p.rot("neck", pitch=7 * alarm)
    p.rot("head", pitch=-2 * alarm)
    p.move("body", u=.006 * alarm)
    p.both("ear", pitch=-9 * alarm, roll=-5 * alarm)
    # one ear follows the matter up, independently
    p.rot("earL", yaw=62 * keys(t, (.45, 0), (.6, 1, "back"), (1.7, 1), (1.88, 0)), pitch=-7 * shut(t, .45, 1.88, .15, .18))
    p.rot("earR", yaw=-74 * keys(t, (2.45, 0), (2.62, 1, "back"), (3.9, 1), (4.15, 0)))
    # a long look to the side from which nothing came
    look = keys(t, (3.2, 0), (3.5, 1, "back"), (4.35, 1), (4.75, 0))
    p.rot("neck", yaw=-13 * look)
    p.rot("head", yaw=-20 * look, roll=3 * look)
    lids(p, 1 + .22 * alarm - max(shut(t, 1.05, 1.27), 1.2 * shut(t, 3.06, 3.3), shut(t, 4.5, 4.9, .14, .18)))
    # resettles the evidence
    lean = keys(t, (4.6, 0), (5.0, 1), (5.4, 1), (5.85, 0))
    p.move("body", x=.007 * lean, u=-.004 * lean)
    p.rot("body", roll=1.8 * lean)
    p.foot("FL", u=.016 * bump(t, 4.95, 5.05, 5.17))
    tiptoe(p, 22 * bump(t, 4.95, 5.05, 5.17), "FL")
    p.both("ear", roll=-16 * flick(t, 5.2))
    p.rot("tail", pitch=-22 * flick(t, 5.45))


def stroke(p, t, gait, leg, phase, roll, kick=0.0, trail=0.0, reach=0.0, **kw):
    """A step that rolls off over the toes. In the air it stays behind for a moment (kick: how far the sole turns up, trail: how
    far back), passes the belly on the outside and reaches ahead."""
    on, s = gait.step(p, t, leg, phase, **kw)
    if on:
        tiptoe(p, roll * ease(s, .35, 1) ** 1.4, leg)
    else:
        tiptoe(p, keys(s, (0, roll), (.22, kick or roll * 1.12), (.46, 13), (.8, -8), (1, 0)), leg)
        late, past = bump(s, 0, .22, .48), bump(s, .25, .5, .95)
        p.foot(leg, f=-trail * late + reach * bump(s, .3, .7, 1), u=.25 * trail * late, x=(.02 if leg[1] == "L" else -.02) * past * (leg[0] == "B"))
    p.move("leg" + leg, f=.18 * -p.feet[leg][1])


HOP = 14 / 30
WALK = c.gait("walk", period=HOP, stride=1.5 * 6 / 30, duty=6 / 14)
HANDS = Gait(HOP, 1.5 * 9 / 60, 9 / 28)


@c.clip("Walk", HOP, loop=True, rate=60)
def walk(t, p):
    """A lollop: hinds together, hands one after the other, and no hurry that anybody could quote later."""
    k = t / HOP
    for leg, ph in (("BL", 0), ("BR", 1 / 28)):
        stroke(p, t, WALK, leg, ph, 44, trail=.02, lift=.03, f=.03, x=.012 if leg[1] == "L" else -.012)
    for leg, ph in (("FL", 15 / 28), ("FR", 18 / 28)):
        stroke(p, t, HANDS, leg, ph, 40, lift=.045, f=.016, x=-.01 if leg[1] == "L" else .01)
    tilt = math.cos(2 * math.pi * (k - .36))                # nose up when the hinds push, rump up when the hands carry
    p.move("body", u=.01 + .018 * math.cos(2 * math.pi * (k - .5)) + .006 * math.cos(4 * math.pi * (k - .55)), f=.012 * math.sin(2 * math.pi * (k - .3)))
    p.rot("body", pitch=-2 + 9 * tilt)
    spine(p, .62 * math.cos(2 * math.pi * (k - .45)))
    p.move("belly", u=.006 * math.cos(2 * math.pi * (k - .66)))
    p.rot("neck", pitch=2 - 6 * math.cos(2 * math.pi * (k - .42)))
    p.rot("head", pitch=-1 - 4 * math.cos(2 * math.pi * (k - .47)))
    p.both("ear", pitch=10 - 10 * math.cos(2 * math.pi * (k - .62)), roll=3)
    p.rot("tail", pitch=-10 * math.cos(2 * math.pi * (k - .7)))
    nose(p, t, .6, HOP / 2)


BOUND = 10 / 30
RUN = c.gait("run", period=BOUND, stride=5.6 * 3 / 60, duty=3 / 20)
GRAB = Gait(BOUND, 5.6 * 2 / 60, 2 / 20)


@c.clip("Run", BOUND, loop=True, rate=60, jiggle=.5)
def run(t, p):
    """Leaves the scene. A spring, unfolding and folding, ears flat, statement declined."""
    k = t / BOUND
    for leg, ph in (("BL", 0), ("BR", 1 / 20)):
        stroke(p, t, RUN, leg, ph, 56, kick=112, trail=.2, lift=.03, f=.03, x=.014 if leg[1] == "L" else -.014, peak=.55)
    for leg, ph in (("FL", 9 / 20), ("FR", 11 / 20)):
        stroke(p, t, GRAB, leg, ph, 55, reach=.035, lift=.06, f=.02, x=-.014 if leg[1] == "L" else .014, peak=.5)
    far = math.cos(2 * math.pi * (k - .32))                  # +1 in the long flight, -1 folded up
    p.move("body", u=.026 - .026 * math.cos(4 * math.pi * (k - .075)), f=.012 * math.sin(2 * math.pi * (k - .1)))
    p.rot("body", pitch=-4 + 10 * math.cos(2 * math.pi * (k - .2)))
    spine(p, far)
    p.move("hips", f=-.022 * far)
    p.move("chest", f=.022 * far)
    p.move("belly", u=.01 * math.cos(4 * math.pi * (k - .45)))
    p.rot("neck", pitch=-9 - 9 * math.cos(2 * math.pi * (k - .24)) - 6 * far)
    p.rot("head", pitch=9 - 2 * math.cos(2 * math.pi * (k - .3)) - 3 * far)
    p.both("ear", pitch=64 + 6 * math.cos(4 * math.pi * (k - .2)), roll=-5)
    p.both("earTip", pitch=9 + 9 * math.cos(4 * math.pi * (k - .3)))
    p.rot("tail", pitch=-12 + 14 * math.cos(4 * math.pi * (k - .3)))
    lids(p, 1.15)


@c.clip("Act1", 1.6)
def nibble(t, p):
    """Seven and a half bites a second. Everything behind the teeth holds perfectly still. Swallows at 1.0 s."""
    down = keys(t, (.02, 0), (.09, -.1), (.3, 1.04, "out"), (.38, 1), (.74, 1), (.93, .02), (1.4, 0))
    d = max(down, 0)
    p.rot("body", pitch=-9 * down)
    p.move("body", u=-.016 * d, f=.012 * d)
    p.rot("chest", pitch=-10 * down)
    p.rot("neck", pitch=-46 * down)
    p.move("neck", u=-.006 * d, f=.016 * d)
    p.rot("head", pitch=18 * down)
    each(p, FORE, out=.012 * d, f=.008 * d)
    # first at the salad, then with the salad, looking straight ahead
    busy = ease(t, .28, .36) * (1 - ease(t, .92, 1.0))
    w = wave(t, 4 / 30)
    p.rot("jaw", pitch=(-9 - 7 * w) * busy, yaw=5 * busy * wave(t, 8 / 30))
    p.move("headNose", u=.0035 * w * busy)
    p.rot("headNose", pitch=8 * w * busy)
    p.rot("head", pitch=1.6 * w * busy * d)
    # gone. There was never any salad
    gulp = bump(t, .97, 1.06, 1.2)
    p.rot("neck", pitch=6 * gulp)
    p.move("neck", u=.005 * gulp)
    p.rot("head", pitch=-7 * gulp)
    nose(p, t, ease(t, 1.16, 1.24) * (1 - ease(t, 1.45, 1.58)))
    lids(p, 1 - .35 * d - shut(t, 1.02, 1.22))
    p.both("ear", pitch=14 * d, roll=4 * d)
    p.rot("earR", roll=-18 * flick(t, .5), yaw=-14 * flick(t, .5))
    breathe(p, t, .8, .008)


@c.clip("Act2", 1.5)
def periscope(t, p):
    """Up. Ears up. Then nothing whatsoever, for as long as it takes. Peak at 0.7 s."""
    up = keys(t, (0, 0), (.09, -.13), (.32, 1.06, "out"), (.42, 1), (1.05, 1), (1.3, -.06), (1.42, 0))
    k = max(up, 0)
    p.rot("body", pitch=66 * up)
    p.move("body", u=.088 * k + .03 * min(up, 0) * 4, f=.004 * k)
    p.rot("hips", pitch=-16 * k)
    p.rot("chest", pitch=7 * k)
    p.scale("belly", x=1 - .03 * k, f=1 + .05 * k)
    p.rot("neck", pitch=-36 * up)
    p.rot("head", pitch=-31 * up)
    p.both("ear", pitch=-6 * k, roll=-4 * k)
    each(p, FORE, out=-.006 * k, f=.006 * k, u=.235 * k)
    for leg in FORE:
        p.rot("foot" + leg, pitch=-58 * k)
    each(p, HIND, out=.01 * k)
    lids(p, 1 + .25 * k - shut(t, .07, .24))
    # no nose, no breath. Only before and after
    still = ease(t, .2, .4) * (1 - ease(t, 1.1, 1.3))
    nose(p, t, (1 - still) * ease(t, 0, .1) * (1 - ease(t, 1.38, 1.48)))
    p.both("ear", pitch=9 * bump(t, 1.2, 1.34, 1.48))


@c.clip("Call", .7)
def thump(t, p):
    """One foot, once. That is the whole statement. It lands at 0.27 s."""
    lift = keys(t, (.02, 0), (.15, 1, "out"), (.19, 1.05), (.27, 0, "fall"))
    hit = keys(t, (.25, 0), (.29, 1, "out"), (.44, .25), (.6, 0))
    ring = spring(t, .27, 7, 11)
    p.foot("BL", u=.06 * lift, x=.046 * keys(t, (.02, 0), (.15, 1), (.45, 1), (.62, 0)), f=.02 * lift)
    p.rot("footBL", pitch=26 * lift)
    p.move("body", u=.008 * lift + .009 * ring - .004 * hit, x=-.009 * lift)
    p.rot("body", roll=-8 * lift + 2.5 * ring, pitch=-3 * lift + 2.5 * hit)
    p.move("belly", u=.006 * spring(t, .29, 6, 9))
    p.rot("neck", pitch=5 * lift + 9 * hit)
    p.rot("head", pitch=-2 * lift - 5 * hit + 3 * ring)
    p.move("head", u=.004 * ring)
    p.both("ear", pitch=-9 * lift + 16 * hit, roll=-4 * lift + 7 * hit)
    lids(p, 1 + .2 * lift - .75 * shut(t, .24, .42))
    nose(p, t, ease(t, 0, .06) * (1 - ease(t, .6, .69)) * 1.25, 4 / 30)
    p.rot("tail", pitch=-18 * lift + 14 * ring)


@c.clip("Startle", 8 / 30, still=True)
def startle(t, p):
    """Straight up, all four, and comes down as a photograph of itself."""
    k = keys(t, (0, 0), (.1, 1.14, "out"), (8 / 30, 1))
    h, hop = min(k, 1), bump(t, 0, .08, .18)
    p.move("body", u=.006 * k + .055 * hop, f=-.01 * k)
    p.rot("body", pitch=7 * k)
    p.scale("belly", x=1 - .03 * k, u=1 + .05 * k)
    each(p, FORE, out=.01 * h, f=.006 * h, u=.065 * hop)
    each(p, HIND, out=.014 * h, f=-.008 * h, u=.05 * hop)
    tiptoe(p, 24 * hop, *LEGS)
    p.rot("neck", pitch=14 * k)
    p.move("neck", u=.01 * k)
    p.rot("head", pitch=-13 * k)
    p.both("ear", pitch=-16 * k, roll=6 * k)
    p.both("earTip", pitch=-5 * k)
    p.rot("tail", pitch=-26 * k)
    lids(p, 1 + .75 * h)


@c.clip("Caught", 1.6, still=True)
def caught(t, p):
    """Gasp, lock, consider it, timber. It takes the secret with it."""
    g = keys(t, (0, 0), (.09, 1.12, "out"), (.17, 1))
    h = min(g, 1)
    p.move("body", u=.022 * g)
    p.rot("body", pitch=2 * g)
    each(p, FORE, out=.01 * g, f=.014 * g)
    each(p, HIND, out=.008 * g, f=-.015 * g)
    p.rot("neck", pitch=8 * g)
    p.rot("head", pitch=-6 * g)
    p.rot("jaw", pitch=-24 * g)
    p.both("ear", pitch=-10 * g, roll=9 * g)
    p.rot("tail", pitch=-24 * g)
    lids(p, 1 + .75 * h)
    shiver = (1 if round(t * 30) % 2 else -1) * ease(t, .17, .22) * (1 - ease(t, .5, .6))
    p.move("root", x=.003 * shiver)
    fall = keys(t, (.46, 0), (.66, 7), (.72, 9, "lin"), (1.0, 90, "fall"), (1.08, 82, "out"), (1.16, 91, "in"), (1.22, 88, "out"), (1.28, 90, "in"))
    th = math.radians(fall)
    p.rot("root", roll=-fall)
    p.move("root", x=-.1 * (1 - math.cos(th)) + .16 * math.sin(th) ** 2)
    each(p, out=.01 * ease(fall, 50, 90), u=-.03 * ease(fall, 50, 90))
    p.ground()


@c.clip("Rest", 5.2, loop=True, rate=20)
def rest(t, p):
    """A loaf on a cooling rack. Chin on the hands, ears put away, case closed."""
    k = wave(t, 2.6)
    p.scale("belly", x=1 + .035 * k, u=1 + .035 * k)
    p.move("body", u=-.008 + .001 * k)
    p.rot("body", pitch=-7)
    p.rot("chest", pitch=-13 + .8 * k)
    each(p, FORE, out=-.006, f=.085)
    each(p, HIND, out=.016, f=.02)
    for leg in HIND:
        p.rot("foot" + leg, yaw=-9 if leg[1] == "L" else 9)
    p.rot("neck", pitch=-52 + 1.2 * k)
    p.move("neck", u=-.026, f=.012)
    p.rot("head", pitch=68 - 1.8 * k, roll=3)
    p.both("ear", pitch=33, roll=8)
    p.both("earTip", pitch=20, roll=2)
    p.rot("earR", roll=24 * flick(t, 3.3), pitch=-12 * flick(t, 3.3))
    nose(p, t, .6 * bump(t, 1.5, 1.9, 2.3), .2)
    p.rot("tail", pitch=-14 * flick(t, 3.6))
    lids(p, 0)


@c.clip("Stare", 2.6, loop=True, jiggle=.5)
def stare(t, p):
    """Body at an angle, face dead on the lens (straight ahead). You were not here. It was not here. The nose stops."""
    off = ease(t, .8, .9) * (1 - ease(t, 2.25, 2.4))
    breathe(p, t, 1.3, .01)
    nose(p, t, 1 - off)
    p.rot("body", yaw=-18)
    p.rot("chest", yaw=5)
    p.rot("neck", yaw=6, pitch=2)
    p.rot("head", yaw=7, pitch=-5, roll=2.5)
    p.rot("earR", yaw=-30 * bump(t, .2, .5, .9))
    lids(p, 1.12 - 1.12 * shut(t, 1.3, 2.05, .3, .34))


@c.clip("Burrow", .6, still=True, jiggle=.5)
def burrow(t, p):
    """Head, rest, feet, gone. The hole is right in front of the hands (f = 0.16)."""
    duck = keys(t, (0, 0), (.06, -.2), (.16, 1, "in"), (.32, .12))
    d = max(duck, 0)
    p.rot("neck", pitch=-48 * duck)
    p.rot("head", pitch=-12 * d)
    p.both("ear", pitch=62 * ease(t, .06, .2), roll=-5 * ease(t, .06, .2))
    # over the edge
    over = keys(t, (.08, 0), (.17, -22, "in"), (.31, -84, "lin"), (.4, -90, "out"))
    p.rot("root", pitch=over)
    p.move("root", u=keys(t, (.08, 0), (.17, .05, "out"), (.34, -.2, "in"), (.45, -.25, "out"), (.59, -.48, "in")), f=.0)
    fly = ease(t, .1, .26)
    spine(p, .5 * fly)
    p.move("body", u=-.018 * bump(t, 0, .06, .14))
    each(p, FORE, out=-.004 * fly, f=.06 * bump(t, .05, .16, .26) - .07 * fly, u=.02 * bump(t, .05, .14, .24) + .01 * fly)
    for leg in FORE:
        p.rot("foot" + leg, pitch=-40 * fly)
    # the last thing anyone sees: two feet, still arguing
    for leg, s in (("BL", 1), ("BR", -1)):
        kick = wave(t - .28, .15) * ease(t, .26, .32) * (1 - ease(t, .5, .58)) * s
        p.foot(leg, f=-.12 * fly + .05 * kick, u=.06 * fly + .02 * kick, x=-.025 * s * fly)
        p.rot("foot" + leg, pitch=-128 * fly + 34 * kick)
    p.rot("tail", pitch=-20 * fly)
    lids(p, 1 - .3 * ease(t, .05, .15))



def thrift():
    """Same trick as the dog: tracks that say the same thing share one copy in the file. A witness should not repeat itself."""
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
