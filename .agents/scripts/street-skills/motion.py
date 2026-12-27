"""Shared orthographic drawing primitives. Coordinates are in model space."""

from math import cos, radians, sin, sqrt

from PIL import Image, ImageDraw

D = 1j


def U(a):
    return complex(cos(radians(a)), sin(radians(a)))


def mix(a, b, t):
    return a + (b - a) * t


def bend(a, b, side=1, length=43):
    d = b - a
    return (a + b) / 2 + side * D * d / max(0.0001, abs(d)) * sqrt(
        max(0, length**2 - abs(d) ** 2 / 4)
    )


ink = "#263440"
silver = "#94a4b1"
pants = "#293a50"
red = "#cb4242"
salmon = "#ed9986"
skin = "#dce1e5"
dark = "#84929d"
teal = "#008d87"
white = "#ffffff"


def shade(color, f):
    return tuple(min(255, int(c * f)) for c in bytes.fromhex(color[1:]))


class Scene:
    def __init__(s):
        s.paths = []
        s.ends = []

    def mark(s, p, r=0):
        s.ends.extend([p - (1 + 1j) * r, p + (1 + 1j) * r])

    def shape(s, poly, c, stroke=None, w=1):
        s.paths.append(("poly", poly, c, stroke, w))
        for p in poly:
            s.mark(p, w)

    def dot(s, p, r, c, stroke=None, w=1):
        s.paths.append(("dot", p, c, stroke, w, r))
        s.mark(p, r + w)

    def line(s, a, b, c, w):
        s.paths.append(("line", [a, b], c, None, w))
        s.mark(a, w / 2)
        s.mark(b, w / 2)

    def tube(s, a, b, r, c, stroke=None, w=1):
        if stroke:
            s.tube(a, b, r + w, stroke)
        s.line(a, b, c, 2 * r)
        for p in [a, b]:
            s.dot(p, r, c)

    def rod(s, a, b, r=3):
        s.tube(a, b, r, ink)
        s.tube(a - 0.7j, b - 0.7j, r * 0.56, "#647482")
        s.line(a - 1.5j, b - 1.5j, "#aebbc4", 0.65)
        for p in [a, b]:
            s.dot(p, r + 1, ink)
            s.dot(p, r - 0.4, silver)

    def fus(s, a, b, profile, c, outline=ink, w=0.94):
        v = b - a
        n = 1j * v / max(0.01, abs(v))
        left = [a + t * v + n * r for t, r in profile]
        right = [a + t * v - n * r for t, r in profile]
        s.shape(left + right[::-1], c, outline, w)
        return v, n

    def limb(s, a, b, r, c, far=False, part=0):
        col = shade(c, 0.78 if far else 1)
        prof = [
            (-0.07, 0.35),
            (0, 0.82),
            (0.21, 1.02),
            (0.45, 0.98),
            (0.72, 0.78),
            (0.93, 0.55),
            (1, 0.55),
            (1.05, 0.31),
        ]
        v, n = s.fus(a, b, [(x, r * y) for x, y in prof], col)
        s.shape(
            [
                a + x * v + n * r * y
                for x, y in [
                    (0.08, 0.78),
                    (0.44, 0.88),
                    (0.76, 0.65),
                    (0.95, 0.47),
                    (0.91, 0.19),
                    (0.64, 0.3),
                    (0.24, 0.53),
                ]
            ],
            shade(c, 0.65 if far else 0.83),
        )
        s.shape(
            [
                a + x * v + n * r * y
                for x, y in [
                    (0.11, -0.58),
                    (0.28, -0.78),
                    (0.56, -0.63),
                    (0.36, -0.47),
                    (0.2, -0.39),
                ]
            ],
            shade(c, 0.91 if far else 1.10),
        )
        if part == 1:
            mid = mix(a, b, 0.46)
            s.fus(
                a - v * 0.07,
                mid,
                [(0, r * 0.92), (0.2, r * 1.16), (0.67, r * 1.14), (1, r * 1.08)],
                pants,
            )
            s.line(
                mid + n * r * 0.87 - v * 0.045,
                mid - n * r * 0.87 - v * 0.045,
                "#8495a6",
                0.85,
            )

    def leg(s, h, k, a, toe, far):
        s.limb(k, a, 9, skin, far)
        s.limb(h, k, 13, skin, far, 1)
        s.dot(k, 6.3, shade(skin, 0.76 if far else 0.93))
        s.line(k + 1j, k + (a - k) * 0.13, shade(skin, 0.59), 0.95)
        s.tube(a, toe, 4, shade(skin, 0.7 if far else 1), ink)
        s.line(a + 2j, toe + 2j, "#667682", 1.3)

    def arm(s, sh, e, h, far, kind, grip=True, palm=0, main=True):
        pc = red if main else salmon
        s.limb(sh, e, 9.4, pc if kind == "oap" else salmon, far)
        s.limb(e, h, 7.6, skin, far)
        s.dot(e, 4.6, shade(skin, 0.7 if far else 0.89))
        s.dot(sh, 10.1, shade(pc if kind == "pl" else salmon, 0.8 if far else 1), ink)
        s.dot(
            sh - 2.4 - 3j,
            4.8,
            shade(pc if kind == "pl" else salmon, 0.91 if far else 1.09),
        )
        if grip:
            s.dot(h, 5.9, skin, ink)
            for x in [-2, 0, 2]:
                s.line(h + x - 3.5j, h + x + 1.4j, "#72808e", 0.66)
        else:
            s.tube(h, h + palm, 3.35, skin, ink)

    def torso(s, S, H, n, front, kind, depth=1):
        v = H - S
        d = v / abs(v)
        rear = kind == "oap"
        r = 1 if not rear else depth

        def xy(x, y):
            return S + n * x * r + v * y

        # Silhouette, rib cage, obliques and pelvis
        prof = [
            (0, -0.15),
            (14, -0.06),
            (19, 0.07),
            (20, 0.26),
            (17, 0.44),
            (13, 0.63),
            (14, 0.84),
            (15, 1),
            (9, 1.13),
            (0, 1.16),
        ]
        if rear:
            prof = [
                (0, -0.17),
                (20, -0.07),
                (26, 0.05),
                (24, 0.27),
                (19, 0.48),
                (15, 0.67),
                (16, 0.88),
                (17, 1),
                (10, 1.12),
                (0, 1.14),
            ]
        s.shape(
            [xy(x, y) for x, y in prof] + [xy(-x, y) for x, y in prof[-2:0:-1]],
            skin,
            ink,
            1.35,
        )
        if rear:
            for i in [-1, 1]:
                s.shape(
                    [
                        xy(x * i, y)
                        for x, y in [
                            (21, 0.08),
                            (22, 0.33),
                            (17, 0.55),
                            (14, 0.77),
                            (5, 0.61),
                            (3, 0.43),
                            (9, 0.27),
                        ]
                    ],
                    red,
                    ink,
                    0.67,
                )
                s.shape(
                    [
                        xy(x * i, y)
                        for x, y in [(6, 0.45), (19, 0.17), (15, 0.39), (9, 0.52)]
                    ],
                    salmon,
                )
                s.shape(
                    [
                        xy(x * i, y)
                        for x, y in [(0, -0.12), (18, 0.015), (5, 0.29), (0, 0.47)]
                    ],
                    "#b3c0cc",
                    dark,
                    0.6,
                )
                s.line(xy(i * 14, 0.16), xy(i * 6, 0.29), white, 1.1)
            s.line(xy(0, 0.05), xy(0, 0.79), dark, 1)
        else:
            s.shape(
                [
                    xy(x, y)
                    for x, y in [
                        (-14, 0.02),
                        (-18, 0.23),
                        (-11, 0.59),
                        (-5, 0.46),
                        (4, 0.15),
                    ]
                ],
                red if kind == "fl" else "#97a5b1",
                ink,
                0.8,
            )
            s.shape(
                [
                    xy(x, y)
                    for x, y in [(5, 0.1), (16, 0.07), (19, 0.25), (14, 0.34), (5, 0.3)]
                ],
                salmon if kind == "pl" else skin,
                dark,
                0.65,
            )
            for i in range(3):
                t = 0.36 + i * 0.13
                s.shape(
                    [
                        xy(4, t),
                        xy(16 - i * 1.5, t),
                        xy(13 - i * 0.65, t + 0.11),
                        xy(5, t + 0.1),
                    ],
                    red if kind in ("core", "dragon") else salmon,
                    "#aa6663",
                    0.55,
                )
        s.shape(
            [
                xy(x, y)
                for x, y in [
                    (-15, 0.82),
                    (15, 0.82),
                    (17, 1.04),
                    (11, 1.17),
                    (-11, 1.17),
                    (-17, 1.04),
                ]
            ],
            pants,
            ink,
        )
        s.line(xy(-14, 0.86), xy(14, 0.86), "#768598", 1.25)
        if kind == "dragon":
            d = 1
            front = -1j
        neck = S - 13 * d + 2 * front
        s.tube(S - 6 * d, neck, 7, "#b1bec9")
        head = S - 26 * d + front * 4
        if rear:
            s.dot(head, 13, skin, ink)
            for side in [-1, 1]:
                s.dot(head + side * 12 * n, 2.65, skin, dark)
            s.dot(head - d * 3, 12.9, ink)
            s.dot(head - d * 6 - 3 * n, 7, pants)
        else:

            def q(x, y):
                return head + x * front + y * d

            s.shape(
                [
                    q(x, y)
                    for x, y in [
                        (-10, -9),
                        (-3, -14),
                        (7, -12),
                        (11, -6),
                        (11, -1),
                        (15, 3),
                        (11, 4),
                        (10, 11),
                        (5, 14),
                        (-4, 11),
                        (-10, 5),
                    ]
                ],
                skin,
                ink,
                1.1,
            )
            s.shape(
                [
                    q(x, y)
                    for x, y in [
                        (-9, 10),
                        (-14, 2),
                        (-13, -8),
                        (-8, -14),
                        (2, -16),
                        (10, -14),
                        (13, -9),
                        (9, -7),
                        (4, -8),
                        (-3, -2),
                        (-4, 6),
                    ]
                ],
                ink,
            )
            s.line(q(6, -2), q(10, -1), ink, 1.25)
            s.dot(q(-2, 2), 2.8, skin, dark, 0.8)
            s.line(q(7, 7), q(10, 7), dark, 0.85)

    def draw(s, transform):
        r, origin = transform
        im = Image.new("RGB", (1080, 1080), white)
        g = ImageDraw.Draw(im)

        def px(a):
            b = 540 + 540j + (a - origin) * r
            return (round(b.real), round(b.imag))

        for op, points, c, st, w, *args in s.paths:
            wi = max(1, round(w * r))
            if op == "dot":
                x, y = px(points)
                rad = round(args[0] * r)
                g.ellipse(
                    (x - rad, y - rad, x + rad, y + rad), fill=c, outline=st, width=wi
                )
            else:
                poly = [px(a) for a in points]
                if op == "poly":
                    g.polygon(poly, fill=c)
                    if st:
                        g.line(poly + poly[:1], fill=st, width=wi, joint="curve")
                else:
                    g.line(poly, fill=c, width=wi)
        return im.resize((360, 360), Image.Resampling.LANCZOS)


def fit(frames):
    p = [a for f in frames for a in f.ends]
    x = [a.real for a in p]
    y = [a.imag for a in p]
    return (
        965 / max(max(x) - min(x), max(y) - min(y)),
        complex((max(x) + min(x)) / 2, (max(y) + min(y)) / 2),
    )
