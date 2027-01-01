"""The self-driving feed cart -> public/models/cart.glb.

Run: blender -b --factory-startup --python blender/cart.py
Forward is +Z in the game. Every moving part is a child of `cart` with its origin where it
turns: wheels at the axle (spin about X), `bell` at its pivot, `driver` at the seat.
"""
import math, os, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from hard import C, Piece, TAU, dim, export, lit, mix, ngon, rect, reset, unit, v3  # noqa: E402
from kit import board, bucket_head, grainy, mound, sleeve, strip  # noqa: E402

AXLE = dict(wheelFL=(0.54, 0.25, 0.6), wheelFR=(-0.54, 0.25, 0.6), wheelBL=(0.54, 0.25, -0.56), wheelBR=(-0.54, 0.25, -0.56))
BELL = (0.47, 1.335, 0.80)
SEAT = (-0.04, 0.70, 0.36)
YEL = C("cart_yellow")


def cart(p):
    w = C("wood")
    # Chassis
    for x in (-0.3, 0.3):
        board(p, (x, 0.33, -0.95), (x, 0.33, 0.96), 0.1, 0.12, dim(w, 0.15), caps=("flat", "flat"), cap_col=lit("wood_light", 0.2))
    for z in (AXLE["wheelFL"][2], AXLE["wheelBL"][2]):
        p.log((-0.5, 0.25, z), (0.5, 0.25, z), 0.035, 0.035, C("metal_dark"), n=5, caps=(None, None))
    for i in range(3):
        x = (i - 1) * 0.275
        board(p, (x, 0.415, 0.1), (x, 0.415, 0.985), 0.262, 0.05, p.tone(w, 0.08), caps=(None, "flat"))

    # Hopper: four flared walls of three boards, thick rim, feed to the brim
    lo, hi = (0.31, -0.58, 0.06, 0.40), (0.545, -0.84, 0.17, 1.13)       # half width, z back, z front, y
    def corner(t, sx, front):
        hx, zb, zf, y = (lo[i] + (hi[i] - lo[i]) * t for i in range(4))
        return v3(sx * hx, y, zf if front else zb)
    for a, b, col in (((1, 1), (1, 0), YEL), ((-1, 0), (-1, 1), YEL), ((1, 0), (-1, 0), YEL), ((-1, 1), (1, 1), YEL)):
        for i in range(3):
            t0, t1 = i / 3, (i + 1) / 3
            q = [corner(t0, *a), corner(t0, *b), corner(t1, *b), corner(t1, *a)]
            m = np.mean(q, 0) - v3(0, 0, -0.3)
            out = v3(m[0], 0, 0) if a[0] == b[0] else v3(0, 0, 1 if a[1] else -1)
            n = unit(np.cross(q[1] - q[0], q[3] - q[0]))
            n = n if np.dot(n, out) > 0 else -n
            c = p.tone(col, 0.05, 0.015)
            if i == 1:
                c = p.tone("turquoise", 0.05)
            e = 0.014
            up = unit(q[3] - q[0])
            g = p.group()
            f = [q[0] + up * e + n * 0.022, q[1] + up * e + n * 0.022, q[2] - up * e + n * 0.022, q[3] - up * e + n * 0.022]
            p.face(f, [dim(c, 0.12), dim(c, 0.12), lit(c, 0.05), lit(c, 0.05)], g, out=out)
            p.face([f[3], f[2], q[2], q[3]], lit(c, 0.35), g, 0.04, out=out + v3(0, 0.5, 0))
            p.face([f[0], f[1], q[1], q[0]], dim(c, 0.35), g, 0.04, out=out - v3(0, 0.5, 0))
    for sx in (-1, 1):                                      # corner irons hide the board ends
        for fr in (0, 1):
            d = unit(v3(sx, 0, 1 if fr else -1))
            p.sweep([corner(-0.02, sx, fr) - d * 0.005, corner(1.0, sx, fr) - d * 0.005], [(-0.04, -0.03), (0.04, -0.03), (0.04, 0.03), (-0.04, 0.03)], dim("cart_shade", 0.1), up=d, caps=(None, None))
    y = hi[3] + 0.015
    for sx in (-1, 1):
        p.box((sx * 0.555, y, (hi[1] + hi[2]) / 2), (0.085, 0.075, hi[2] - hi[1] + 0.1), 0.018, p.tone(YEL, 0.03))
    for z in (hi[1] - 0.005, hi[2] + 0.005):
        p.box((0, y, z), (1.03, 0.07, 0.08), 0.018, p.tone(YEL, 0.03), omit="xX")
    with p.effects(tint=0.6, grain=0.3):
        mound(p, -0.52, 0.52, hi[1] + 0.03, hi[2] - 0.03, 5, 5, lambda u, v: 1.10 + 0.20 * (1 - (2 * u - 1) ** 2) * (1 - (2 * v - 1) ** 2) + p.j(0.016), grainy(p), speckle=True)

    # Chute: a tongue at the back with feed already sliding off it
    c = p.tone(YEL, 0.04)
    board(p, (0, 0.47, -0.56), (0, 0.30, -0.985), 0.36, 0.035, [dim(c, 0.3), c], caps=(None, "flat"), cap_col=lit(c, 0.3))
    for s in (-1, 1):
        board(p, (s * 0.19, 0.54, -0.55), (s * 0.19, 0.355, -0.985), 0.035, 0.15, p.tone(YEL, 0.05), caps=(None, "flat"))
    with p.effects(tint=0.6, grain=0.3):
        k = grainy(p)
        g = p.group(facet=0.6)
        R = [(0.57, -0.56, 0.16), (0.46, -0.74, 0.15), (0.385, -0.88, 0.12), (0.325, -0.96, 0.05)]
        rows = [[v3(x, yy + (0.035 if x == 0 else 0) + p.j(0.008), z) for x in (-hw, 0, hw)] for yy, z, hw in R]
        cols = [[k(0, 0) for _ in range(3)] for _ in R]
        for i in range(len(R) - 1):
            for j in range(2):
                p.face([rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]], cols[i][j], g, out=(0, 1, 0))

    # Driver's corner: bench, dash, a wheel nobody is holding
    p.box((-0.04, 0.565, 0.37), (0.66, 0.25, 0.30), 0.02, p.tone(YEL, 0.05), omit="yz")
    board(p, (-0.39, 0.685, 0.37), (0.31, 0.685, 0.37), 0.33, 0.035, C("wood_light"), up=(0, 1, 0))
    for i, (y0, y1, z0, z1) in enumerate(((0.44, 0.62, 0.93, 0.94), (0.62, 0.80, 0.94, 0.9))):
        p.sweep([(-0.5, (y0 + y1) / 2, (z0 + z1) / 2), (0.5, (y0 + y1) / 2, (z0 + z1) / 2)], rect(0.07, 0.175, 0.02), p.tone(YEL if i else "turquoise", 0.04), caps=("flat", "flat"))
    p.log((-0.04, 0.72, 0.9), (-0.04, 0.90, 0.74), 0.02, 0.02, C("metal_dark"), n=4, caps=(None, None))
    with p.at(-0.04, 0.91, 0.73, rx=-0.85):
        for i in range(8):
            t0, t1 = TAU * i / 8, TAU * (i + 1) / 8
            a, b = v3(math.cos(t0), math.sin(t0), 0), v3(math.cos(t1), math.sin(t1), 0)
            for r0, r1, zz in ((0.135, 0.1, 1), (0.135, 0.1, -1)):
                p.face([a * r0, b * r0, b * r1, a * r1], lit("barn_dark", 0.1 if zz > 0 else 0), None, out=(0, 0, zz))
        for a in (0.0, math.pi / 2):
            d, q = v3(math.cos(a), math.sin(a), 0), v3(-math.sin(a), math.cos(a), 0) * 0.014
            for zz in (1, -1):
                p.face([-d * 0.11 - q, d * 0.11 - q, d * 0.11 + q, -d * 0.11 + q], C("metal_dark"), None, out=(0, 0, zz))
    for s in (-1, 1):                                      # lamps, slightly worried
        with p.at(s * 0.36, 0.70, 0.955, rz=s * 0.0):
            n = 8
            for i in range(n):
                t0, t1 = TAU * i / n, TAU * (i + 1) / n
                a, b = v3(math.cos(t0), math.sin(t0), 0), v3(math.cos(t1), math.sin(t1), 0)
                p.face([a * 0.075, b * 0.075, b * 0.08 + v3(0, 0, 0.03), a * 0.08 + v3(0, 0, 0.03)], C("metal"), None, out=a + b)
                p.face([a * 0.08 + v3(0, 0, 0.03), b * 0.08 + v3(0, 0, 0.03), b * 0.058 + v3(0, 0, 0.034), a * 0.058 + v3(0, 0, 0.034)], lit("metal", 0.4), None, out=(0, 0, 1))
                p.face([a * 0.058 + v3(0, 0, 0.034), b * 0.058 + v3(0, 0, 0.034), (0, 0, 0.045)], [C("trim"), C("trim"), lit("white", 0.5)], None, out=(0, 0, 1))
    # Bell bracket
    bx, by, bz = BELL
    iron = C("metal_dark")
    p.sweep([(bx + 0.02, 0.44, bz - 0.15), (bx + 0.02, by + 0.0, bz - 0.15), (bx, by + 0.05, bz - 0.05), (bx, by + 0.05, bz + 0.04)], [(-0.02, -0.02), (0.02, -0.02), (0.02, 0.02), (-0.02, 0.02)], iron, up=(0, 0, 1), caps=(None, "flat"))


def wheel(p, side):
    """Axis along X; `side` is the outer face."""
    red, rim = C("barn_red"), C("wood_dark")
    n, R, W = 12, 0.25, 0.052
    q = lambda a, r, x: v3(x, math.cos(a) * r, math.sin(a) * r)
    for i in range(n):
        a0, a1 = TAU * i / n, TAU * (i + 1) / n
        o = q((a0 + a1) / 2, 1, 0)
        k = 0.1 if i % 2 else 0
        g = p.group(crease=40)
        p.face([q(a0, R, -W), q(a1, R, -W), q(a1, R, W), q(a0, R, W)], dim(rim, 0.1 + k), None, out=o)
        for s in (-1, 1):
            p.face([q(a0, R, s * W), q(a1, R, s * W), q(a1, 0.185, s * W), q(a0, 0.185, s * W)], [lit(rim, 0.25)] * 2 + [lit(red, 0.05)] * 2, None, out=(s, 0, 0))
        p.face([q(a0, 0.185, -W), q(a1, 0.185, -W), q(a1, 0.185, W), q(a0, 0.185, W)], dim(red, 0.35), None, out=-o)
    for i in range(3):
        a = TAU * i / 6 + 0.2
        d = q(a, 0.2, 0)
        p.sweep([-d, d], [(-0.024, -0.02), (0.024, -0.02), (0.024, 0.02), (-0.024, 0.02)], lit(red, 0.12), up=(1, 0, 0), caps=(None, None))
    for i in range(6):
        a0, a1 = TAU * i / 6, TAU * (i + 1) / 6
        x0, x1 = side * -0.045, side * 0.066
        p.face([q(a0, 0.06, x0), q(a1, 0.06, x0), q(a1, 0.045, x1), q(a0, 0.045, x1)], C("cart_yellow"), None, out=q((a0 + a1) / 2, 1, 0))
        p.face([q(a0, 0.045, x1), q(a1, 0.045, x1), (x1 + side * 0.012, 0, 0)], [C("cart_yellow"), C("cart_yellow"), lit("cart_yellow", 0.4)], None, out=(side, 0, 0))


def bell(p):
    b = mix("cart_yellow", "orange_dark", 0.3)
    p.lathe([(0.118, -0.215), (0.122, -0.195), (0.088, -0.13), (0.072, -0.06), (0.04, -0.03), (0, -0.025)], 10,
            [lit(b, 0.5), lit(b, 0.25), dim(b, 0.15), b, lit(b, 0.35), lit(b, 0.5)], crease=60)
    for i in range(10):                                    # inside of the mouth
        a0, a1 = TAU * i / 10, TAU * (i + 1) / 10
        p.face([(math.sin(a0) * 0.116, -0.213, math.cos(a0) * 0.116), (math.sin(a1) * 0.116, -0.213, math.cos(a1) * 0.116), (0, -0.07, 0)], [dim(b, 0.4), dim(b, 0.4), dim(b, 0.9)], None, out=(0, -1, 0))
    p.lathe([(0, -0.26), (0.03, -0.235), (0, -0.2)], 5, [C("metal_dark"), C("metal_dark"), C("metal_dark")], crease=90)
    p.log((0, -0.03, 0), (0, 0.045, 0), 0.02, 0.02, C("metal_dark"), n=4, caps=(None, None))


def driver(p):
    """Strapped-on scarecrow. Arms on a broomstick, nowhere near the wheel. Origin: seat."""
    with p.at(rx=-0.1):
        red = C("denim")
        with p.at(s=(1, 1, 0.72)):
            n = 8
            p.lathe([(0.17, 0.0), (0.175, 0.1), (0.15, 0.24), (0.155, 0.33), (0.06, 0.41)], n, [dim(red, 0.35), red, lit(red, 0.06), lit(red, 0.1), dim(red, 0.2)], crease=60,
                    radial=lambda k, i: 1 + (0.05 if k % 2 else -0.04) * (i < 3))
        p.face([(0.03, 0.14, 0.117), (0.1, 0.13, 0.108), (0.105, 0.2, 0.1), (0.04, 0.215, 0.11)], C("plaid"), None, out=(0, 0, 1))
        p.log((-0.52, 0.335, -0.03), (0.50, 0.30, -0.03), 0.017, 0.017, C("wood_light"), n=4)
        for s in (-1, 1):
            y = 0.317 - s * 0.017
            sleeve(p, (s * 0.1, y, -0.02), (s * 0.41, y, -0.02), 0.07, 0.055, "denim", n=5)
            for i in range(4):
                a = i * 1.57 + 0.4
                p.tent((s * 0.4, y, -0.02), (s * 0.52, y - 0.03 + 0.07 * math.sin(a), -0.02 + 0.07 * math.cos(a)), 0.045, C("straw"))
            # Stuffed legs, dangling; straw where the feet should be
            p.log((s * 0.085, 0.05, 0.03), (s * 0.1, 0.055, 0.25), 0.07, 0.06, dim("wood_dark", 0.05), n=5, caps=(None, None))
            p.log((s * 0.1, 0.08, 0.235), (s * 0.115, -0.14, 0.27), 0.062, 0.052, C("wood_dark"), n=5, caps=("flat", "flat"))
            for i in range(3):
                p.tent((s * 0.115, -0.13, 0.27), (s * 0.115 + (i - 1) * 0.05, -0.22, 0.30), 0.045, C("straw"))
        for i in range(5):
            a = TAU * i / 5
            p.tent((0.03 * math.sin(a), 0.43, 0.03 * math.cos(a)), (0.12 * math.sin(a), 0.36, 0.1 * math.cos(a)), 0.06, C("straw"))
        with p.at(0.0, 0.425, 0.0, rz=0.17, rx=0.02):
            bucket_head(p, 0.145, 0.31)


def make(name="cart"):
    """Builds the whole assembly; returns (body piece with every face, root object)."""
    parts = {}
    def add(nm, fn, at=(0, 0, 0), seed=1, **kw):
        p = Piece(nm, seed)
        with p.at(*at):
            fn(p)
        ob = p.build(origin=at, **kw)
        parts[nm] = (p, ob)
    add("cart", cart, seed=4, dust=0.2, reach=0.5)
    for nm, at in AXLE.items():
        add(nm, lambda p: wheel(p, 1 if at[0] > 0 else -1), at, seed=5, dust=0.12, reach=0.15, ground=False, ao=0.4)
    add("bell", bell, BELL, seed=6, dust=0, reach=0.2, ground=False, ao=0.3)
    add("driver", driver, SEAT, seed=7, dust=0, reach=0.35, ground=False)
    root = parts["cart"][1]
    for nm, (p, ob) in parts.items():
        if nm != "cart":
            ob.parent = root
        print(f"  {nm:8s} {p.tris()} tris")
    whole = Piece("cart")
    whole.faces = [f for p, _ in parts.values() for f in p.faces]
    return whole, root


def main():
    reset()
    p, _ = make()
    out = os.path.join(os.path.dirname(HERE), "public", "models", "cart.glb")
    export(out, os.path.join(HERE, "cart.blend"))
    print("cart.glb", p.tris(), "tris", os.path.getsize(out), "bytes")


if __name__ == "__main__":
    main()
