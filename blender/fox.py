"""The fox. Not from here, not staying, never saw any hens. The dog's trade with the opposite intentions: lower, longer, narrower.
blender -b --factory-startup --python blender/fox.py -- build | look out.png | sheet outdir [Clip,Clip] | check"""
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *  # noqa: E402,F403
from dog import _sealed, breathe, brows, each, ear, flick, front, paw  # noqa: E402

c = Character("fox", tris=2300, voxel=0.0085, coats=1, joint=0.05, edge=0.016, wonk=0.0025, shut=.15, seed=11)

c.bones(
    ("root", None, (0, 0, 0), (0, .2, 0)),
    ("body", "root", (0, -.06, .34), (0, .2, .34)),
    ("belly", "body", (0, -.08, .34), (0, .1, .34)),
    ("hips", "body", (0, -.12, .345), (0, -.34, .345)),
    ("neck", "body", (0, .19, .39), (0, .285, .45)),
    ("head", "neck", (0, .285, .45), (0, .5, .44)),
    ("headLidL", "head", (.038, .42, .48), (.038, .42, .52)),
    ("jaw", "head", (0, .375, .43), (0, .515, .418)),
    ("tail", "hips", (0, -.355, .37), (0, -.5, .335)),
    ("tailMid", "tail", (0, -.5, .335), (0, -.69, .305)),
    ("tailTip", "tailMid", (0, -.69, .305), (0, -.93, .36)),
    ("eyeL", "head", (.038, .42, .473), (.038, .42, .5)),
    ("earL", "head", (.056, .33, .515), (.084, .325, .645)),
    ("legFL", "body", (.068, .17, .3), (.073, .135, .165)),
    ("shinFL", "legFL", (.073, .135, .165), (.073, .165, .034)),
    ("footFL", "shinFL", (.073, .165, .034), (.073, .22, .034)),
    ("legBL", "hips", (.066, -.24, .31), (.073, -.315, .16)),
    ("shinBL", "legBL", (.073, -.315, .16), (.073, -.285, .034)),
    ("footBL", "shinBL", (.073, -.285, .034), (.073, -.23, .034)),
)

RUST, WHITE, SOCK, NOSE = "#CB6229", "#F4EAD8", "#3B2B26", "#221A19"

# Trunk: made to fit under things.
c.soft(
    ball("belly", (0, -.06, .35), (.112, .25, .1), RUST),
    ball("body", (0, .12, .335), (.12, .165, .125), RUST, k=.08),
    ball("hips", (0, -.25, .352), (.112, .13, .106), RUST, k=.08),
    ball("body", (0, .225, .36), (.084, .07, .092), RUST, k=.05),
    cone({"body": .45, "neck": .55}, (0, .18, .385), (0, .275, .45), .084, .068, RUST, k=.05, joint=.06),
    # head: mostly cheeks and intentions
    ball("head", (0, .335, .472), (.088, .08, .072), RUST, k=.03, detail=1.8),
    cone("head", (0, .4, .452), (0, .522, .436), .042, .02, RUST, k=.03, detail=2.6, tag="muzzle"),
    # tail: the actual animal. The rest is there to carry it about
    cone("tail", (0, -.34, .37), (0, -.43, .352), .032, .045, RUST, k=.03, joint=.05, detail=1.2, tag="tail"),
    cone("tail", (0, -.43, .352), (0, -.54, .332), .045, .08, RUST, k=.03, joint=.08, detail=1.2, tag="tail"),
    cone("tailMid", (0, -.54, .332), (0, -.7, .315), .08, .104, RUST, k=.03, joint=.09, detail=1.2, tag="tail"),
    cone("tailTip", (0, -.7, .315), (0, -.83, .335), .104, .07, RUST, k=.03, joint=.09, detail=1.2, tag="tail"),
    cone("tailTip", (0, -.83, .335), (0, -.95, .378), .07, .008, RUST, k=.03, joint=.06, detail=1.5, tag="tail"),
)
c.soft(*mirror(
    cone("head", (.045, .355, .452), (.106, .318, .436), .042, .008, RUST, k=.03, detail=1.8, tag="cheek"),
    ball("head", (.034, .395, .496), (.028, .028, .015), RUST, rot=(-26, -10, 8), k=.02, detail=2, tag="brow"),
    ball("legFL", (.068, .15, .315), (.056, .08, .098), RUST, k=.05),
    cone("legFL", (.07, .152, .26), (.073, .137, .17), .044, .031, RUST, k=.035),
    cone("shinFL", (.073, .136, .16), (.073, .163, .038), .03, .024, SOCK, k=.02, joint=.04),
    ball("legBL", (.066, -.24, .32), (.058, .105, .1), RUST, k=.05),
    cone("legBL", (.068, -.25, .265), (.073, -.308, .17), .05, .031, RUST, k=.035),
    cone("shinBL", (.073, -.312, .16), (.073, -.285, .038), .029, .024, SOCK, k=.02, joint=.04),
))
c.soft(
    cone("jaw", (0, .375, .427), (0, .498, .4195), .035, .0175, WHITE, flat=((0, 0, 1), .55), group="jaw", detail=3, tag="jaw"),
)

EYE = (.037, front(c, .037, .477), .477)
c.crisp(sphere("head", (0, .541, .445), (.0165, .014, .0135), NOSE, rot=(-10, 0, 0), seg=8, rings=4, raw=True, tag="nose"))
c.crisp(*mirror(
    sphere("eyeL", (EYE[0], EYE[1] - .002, EYE[2]), (.0115, .0095, .0125), "#1B1513", rot=(0, 30, 0), seg=8, rings=5, raw=True, tag="eye"),
    dome("headLidL", (EYE[0], EYE[1] - .008, EYE[2] + .0045), (.0205, .0195, .0145), RUST, rot=(-4, 28, -16), seg=8, rings=3, tag="lid"),
    ear("earL", (.056, .33, .508), .05, .14, .021, SOCK, (-4, 34, 13)),
    paw("footFL", .073, .17, SOCK, size=.74),
    paw("footBL", .073, -.279, SOCK, size=.74),
))


@c.stencil("bib")
def bib(v):
    """Very clean. Suspiciously clean. Chest, throat, lower half of the face."""
    line = np.minimum(.285 + 1.7 * np.maximum(v.f - .1, 0) - 1.5 * np.maximum(np.abs(v.x) - .05, 0) * (v.f < .3), .447 - .1 * np.maximum(v.f - .42, 0) + .12 * np.maximum(np.abs(v.x) - .05, 0))
    return line + (v.noise(.07, 3) - .5) * .02 - v.u - 2 * np.maximum(-.18 - v.f, 0)


@c.stencil("dip")
def dip(v):
    """The end of the brush has been in the cream."""
    a = np.arctan2(v.x, v.u - .33)
    return -.775 - v.f + .028 * np.abs(np.mod(a * 5 / np.pi, 2) - 1) - .014


c.stencil("sock", lambda v: .135 + .035 * (v.f > 0) + (v.noise(.05, 5) - .5) * .03 - v.u - 4 * np.maximum(-.37 - v.f, 0))


@c.stencil("mouth")
def mouth(v):
    jaw = v.tag("jaw")
    return np.minimum.reduce([.002 - v.other, np.where(jaw, 1, (v.f - .405) * .5), (v.nrm[:, 2] * np.where(jaw, 1, -1) - .12) * .03])


@c.paint
def paint(v, coat, col):
    def put(mask, name):
        m = np.clip(mask * np.ones(len(v.x)), 0, 1)[:, None]
        col[:] = col * (1 - m) + np.array(rgb(name)) * m
    tail, ear_ = v.tag("tail"), v.tag("ear")
    skin = ~(v.tag("eye") | v.tag("nose") | v.tag("lid") | v.tag("paw") | ear_)
    put(skin & ~tail, RUST)
    put(skin & ~tail & v.inside("bib") & (v.u > .17), WHITE)
    put(skin & ~tail & v.inside("sock"), SOCK)
    put(tail & v.inside("dip"), WHITE)
    put((tail & ~v.inside("dip")) * np.clip((-.66 - v.f) / .1, 0, 1) * .45, SOCK)      # the brush darkens before it ends
    put(ear_ & (v.nrm[:, 1] > .45), "#D9B79A")
    put(v.inside("mouth") & skin, "#4A2420")
    return col


c._decimate = _sealed(c._decimate)
for leg in ("FL", "FR", "BL", "BR"):
    c.limb(leg, "leg" + leg, "shin" + leg, foot="foot" + leg)
c.jiggle("earL", stiff=420, damp=16, limit=20)
c.jiggle("tailMid", stiff=170, damp=11, limit=34)
c.jiggle("tailTip", stiff=110, damp=8, limit=42)


# ---------------------------------------------------------------- acting
@c.stance
def stance(p):
    """Passing through."""
    p.move("body", u=-.012)
    p.rot("neck", pitch=5)
    p.rot("head", pitch=-5)


@c.clip("Idle", 5, loop=True, rate=20)
def idle(t, p):
    """One paw up, in case leaving turns out to be the plan. Listens with each ear separately."""
    breathe(p, t, 2.5, .016)
    p.blink(t, .5, 2.25, 4.3, speed=.8)
    up = ease(t, .7, .95) * (1 - ease(t, 3.75, 3.95))
    p.foot("FR", u=.085 * up, f=.03 * up, x=.008 * up)
    p.rot("footFR", pitch=-58 * up)
    p.move("body", x=.012 * up, f=-.008 * up)
    p.rot("body", roll=1.6 * up)
    look = keys(t, (.8, 0), (1.0, 1, "back"), (1.95, 1), (2.15, -1, "back"), (3.3, -1), (3.55, 0))
    p.rot("neck", yaw=20 * look, pitch=4 * up)
    p.rot("head", yaw=24 * look, pitch=-2 * up)
    brows(p, .6 * up)
    p.rot("earR", yaw=46 * bump(t, 1.35, 1.45, 1.85))
    p.rot("earL", yaw=-46 * bump(t, 2.6, 2.7, 3.15))
    p.both("ear", yaw=10 * flick(t, 4.5))
    p.rot("tail", yaw=9 * wave(t, 2.5) + 10 * keys(t, (1.9, 0), (2.3, 1), (3.3, 1), (3.9, 0)), pitch=4 * wave(t, 2.5, .2))
    p.rot("tailTip", yaw=16 * (flick(t, 1.5) - flick(t, 3.0)), pitch=-6)


WALK = c.gait("walk", period=10 / 30, stride=1.4 * 6 / 30, duty=6 / 10)


@c.clip("Walk", 10 / 30, loop=True, rate=60)
def walk(t, p):
    """Under the level of the grass, under the level of suspicion. Only the shoulder blades move."""
    T = WALK.period
    for leg, ph in (("BL", 0), ("FL", .25), ("BR", .5), ("FR", .75)):
        fr = leg[0] == "F"
        on, s = WALK.step(p, t, leg, ph, lift=.05 if fr else .042, f=.03 if fr else .0, x=-.03 if leg[1] == "L" else .03, toe=-40)
        if fr:
            p.move("leg" + leg, u=.018 * wave(t, T, -ph - .05))
    p.move("body", u=-.068 + .005 * wave(t, T / 2, .1), x=.006 * wave(t, T, .05))
    p.rot("body", pitch=-2 + .8 * wave(t, T / 2, .35), roll=1.6 * wave(t, T, .05), yaw=-3 * wave(t, T, .3))
    p.rot("hips", yaw=6 * wave(t, T, .3), roll=-2 * wave(t, T, .05))
    p.rot("neck", pitch=-26 + 1.2 * wave(t, T / 2, .05), yaw=1.5 * wave(t, T, .3))
    p.move("neck", f=.018, u=-.012)
    p.rot("head", pitch=25 - 1.0 * wave(t, T / 2, .05), yaw=-.5 * wave(t, T, .3))
    p.both("ear", yaw=16, roll=6)
    p.rot("tail", pitch=-9, yaw=7 * wave(t, T, .2))
    p.rot("tailTip", pitch=-4)
    p.eyes(.8)


RUN = c.gait("run", period=11 / 30, stride=5.4 * 1.5 / 30, duty=1.5 / 11)


@c.clip("Run", 11 / 30, loop=True, rate=60)
def run(t, p):
    """A long orange line with something in the back of its mind."""
    T = RUN.period
    for leg, ph in (("BL", 0), ("BR", 1 / 11), ("FL", 5.5 / 11), ("FR", 6.5 / 11)):
        fr = leg[0] == "F"
        RUN.step(p, t, leg, ph, lift=.095 if fr else .09, f=.03 if fr else .0, x=-.03 if leg[1] == "L" else .03, toe=-60, peak=.5)
    a = 2 * math.pi * (t - .042) / T
    stretch = math.sin(a - .25)
    p.move("body", u=-.02 - .034 * math.cos(2 * a), f=.02 * wave(t, T, .1))
    p.rot("body", pitch=8 * math.cos(a))
    p.rot("hips", pitch=4 - 17 * stretch)
    p.scale("belly", f=1 + .06 * stretch, u=1 - .04 * stretch)
    p.rot("neck", pitch=-22 - 7 * math.cos(a - .5))
    p.rot("head", pitch=21 - 1.5 * math.cos(a - .9))
    p.both("ear", yaw=34, roll=8, pitch=22)
    p.rot("tail", pitch=-12 - 12 * math.cos(a - 1.4) + 8 * stretch)
    p.rot("tailMid", pitch=-4 - 10 * math.cos(a - 2.2))
    p.rot("tailTip", pitch=2 - 12 * math.cos(a - 3.0))
    p.eyes(.85)


@c.clip("Sniff", 1.2)
def sniff(t, p):
    """Somebody was here. Somebody with feathers."""
    down = keys(t, (.02, 0), (.1, -.1), (.3, 1), (.86, 1), (1.04, -.08, "out"), (1.16, 0))
    d = max(down, 0)
    p.rot("body", pitch=-11 * down)
    p.move("body", u=-.05 * d, f=.012 * d)
    p.rot("neck", pitch=-58 * down)
    p.move("neck", f=.015 * d, u=-.008 * d)
    p.rot("head", pitch=34 * down)
    each(p, ("FL", "FR"), out=.012 * d, f=.035 * d)
    sway = keys(t, (.3, 0), (.44, 1), (.66, -1), (.84, .2), (.95, 0))
    p.rot("neck", yaw=13 * sway)
    p.rot("head", yaw=12 * sway, roll=-5 * sway)
    k = ease(t, .28, .36) * (1 - ease(t, .78, .86))
    p.rot("head", pitch=4.5 * k * wave(t, .12))
    p.move("head", f=.006 * k * wave(t, .12, .2))
    p.scale("belly", x=1 + .02 * k * wave(t, .12), u=1 + .02 * k * wave(t, .12))
    p.both("ear", yaw=-6 * d)
    p.rot("earL", yaw=-34 * bump(t, .5, .6, .8))
    # the brush keeps the balance and the minutes
    p.rot("tail", pitch=-16 * down, yaw=-12 * sway)
    p.rot("tailTip", yaw=14 * keys(t, (.35, 0), (.55, -1), (.77, 1), (1.0, 0)))
    p.eyes(1 - .35 * k)
    brows(p, bump(t, .84, .98, 1.18))


seal(c)
if __name__ == "__main__":
    main(c)
