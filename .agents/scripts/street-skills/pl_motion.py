from math import cos, pi, radians, sin, sqrt

from motion import Scene, U, bend, dark, ink, mix, teal


def sat(x):
    return max(0, min(1, x))


def ease(x):
    x = sat(x)
    return x * x * (3 - 2 * x)


def joint(a, b, l1, l2, side=1):
    d = b - a
    w = max(0.001, abs(d))
    q = (l1 * l1 - l2 * l2 + w * w) / (2 * w)
    return a + d / w * (q + side * 1j * sqrt(max(0, l1 * l1 - q * q)))


def pose(key, t):
    p = key.removeprefix("pl-")
    f = Scene()
    # Orthographic oblique view. Positive depth points toward the camera.
    z = -0.34 + 0.21j
    if p in ("straddle", "straddle-pushup", "open-half", "pike-straddle"):
        z = -0.21 + 0.24j
    bars = p in ["pike-straddle", "l-sit", "l-tuck"]
    lean = p in [
        "lean",
        "straddle-lean",
        "knee-lean",
        "pike-lean",
        "elevated-lean",
        "rocks",
        "pseudo-pushup",
    ]
    static = p not in [
        "rocks",
        "pseudo-pushup",
        "negative",
        "tuck-pushup",
        "straddle-pushup",
        "pushup",
        "extensions",
        "switches",
        "l-tuck",
        "lean-tuck",
        "tuck-lift",
    ]
    v = t if static else 0
    # Shoulder, elbow and hip in sagittal plane.
    sx = 53 + 1.7 * v
    a = -1.4 * v
    hlen = 84
    sy = None
    fold = 0
    spread = 0
    if p in ("lean", "elevated-lean", "straddle-lean", "pike-lean", "knee-lean"):
        sx = {
            "knee-lean": 22,
            "lean": 36,
            "elevated-lean": 40,
            "straddle-lean": 37,
            "pike-lean": 31,
        }[p] + 3.5 * v
    elif p == "rocks":
        sx = mix(8, 30, t)
    elif p == "pseudo-pushup":
        sx = mix(31, 44, t)
        sy = mix(sqrt(86**2 - 31**2), 32, t)
    elif p in ("crane", "single-crane"):
        sx = 21 + 1.7 * v
        a = 5 - 3 * v
        hlen = 67
    elif p in (
        "supported-tuck",
        "tuck",
        "uneven",
        "single",
        "advanced",
        "frog",
        "extensions",
        "switches",
        "tuck-lift",
        "tuck-pushup",
    ):
        sx = {
            "tuck": 27,
            "supported-tuck": 23,
            "uneven": 31,
            "single": 40,
            "advanced": 35,
            "frog": 36,
        }.get(p, 27) + 1.7 * v
        a = -8 - v * 2
        hlen = 75
        if p == "supported-tuck":
            a = 4 - 2 * v
        if p in ["advanced", "frog"]:
            fold = 1
        if p == "extensions":
            fold = t
            sx = 27 + 8 * t
        if p == "tuck-lift":
            a = -8 - 34 * t
            sx -= 7 * t
        if p == "tuck-pushup":
            sx = 27 + 4 * t
            sy = mix(sqrt(86**2 - 27**2), 49, t)
            a = -8 - 4 * t
        if p in ["single", "switches"]:
            q = 1 if p == "single" else abs(2 * t - 1)
            a = mix(-8, 0, q) - v * 1.2
            hlen += 8 * q
            sx = 27 + 13 * q + v * 1.7
        if p == "frog":
            spread = 37
        a = mix(a, -1 - v, fold)
        hlen += 8 * fold
    elif p in ("straddle", "pike-straddle", "open-half", "half"):
        sx = {"pike-straddle": 39, "open-half": 39, "half": 45, "straddle": 47}[
            p
        ] + 2 * v
        spread = {"pike-straddle": 52, "open-half": 47, "half": 0, "straddle": 45}[p]
    elif p == "bent":
        sx = 54
        sy = 35 + 2.4 * v
    elif p == "band":
        sx = 39 + v * 2
    elif p in ("straddle-pushup", "pushup"):
        spread = 45 if p == "straddle-pushup" else 0
        sx = 47 if spread else 53
        sy = mix(sqrt(86**2 - sx**2), 35, t)
        sx += 3 * t
    elif p in ("l-sit", "l-tuck"):
        q = ease((t - 0.22) / 0.78) if p == "l-tuck" else 0
        sx = mix(3, 27, q)
        a = mix(90, -8, q)
        hlen = 75
    elif p == "lean-tuck":
        sx = 35 - 8 * t
        a = mix(17.8, -8, t) - 14 * sin(pi * t)
        hlen -= 9 * t
    elif p == "negative":
        a = mix(-90, 0, t)
        sx = 53 * cos(radians(a))
    S = -sx - 1j * (sy if sy else sqrt(86**2 - sx**2))
    H = S + hlen * U(a)
    E = bend(S, 0j, -1, 43)
    if not sy:
        E = S / 2
    anchor = None
    # Contacts for feet-supported shapes. Solve the toe pivot, rather than translating the feet.
    if lean:
        target = {
            "lean": 157,
            "pseudo-pushup": 167,
            "rocks": 179,
            "elevated-lean": 163 - 54j,
            "straddle-lean": 135,
            "pike-lean": 103,
            "knee-lean": 100,
        }[p]
        if p == "straddle-lean":
            spread = 35
        reach = 120 * cos(radians(spread))
        if p == "knee-lean":
            K = target - 1j
            H = S + 84 * (K - S) / abs(K - S)
            A = K + 57 * U(-10)
            T = A + 18 + 12j
        elif p == "pike-lean":
            T = target + 2j
            A = T + 3 - 20j
            H = joint(S, A, 84, 120, -1)
            K = mix(H, A, 0.5)
        else:
            T = target + 2j
            A = joint(S, T, 84 + reach, 22, -1)
            H = S + (A - S) * 84 / (84 + reach)
            K = mix(H, A, 0.5)
        if p == "elevated-lean":
            anchor = target
    d = (H - S) / abs(H - S)

    def legs(side):
        # The knee trajectory follows the thigh, and the shin opens independently.
        shift = z * side * 10

        def leg(thigh, shin, foot=None, width=0):
            co = cos(radians(width))
            si = sin(radians(width)) * side
            u = U(thigh) * co + si * z
            w = U(shin) * co + si * z
            k = H + u * 60
            ank = k + w * 60
            ft = ank + (w if foot is None else U(foot)) * 18
            return k, ank, ft

        if lean:
            points = [K, A, T]
            if spread:
                return [H + shift] + [
                    q + shift + z * side * x * sin(radians(spread))
                    for q, x in zip(points, [60, 120, 120])
                ]
        elif p in ("crane", "single-crane"):
            off = p == "single-crane" and side == 1
            k = mix(S, 0j, 0.29) + 2
            if off:
                k += 28 + 9j
            ank = k + 59 * U(3 + v * 3)
            points = [k, ank, ank + 16 * U(-15)]
        elif p == "supported-tuck":
            k = H + 60 * U(125)
            ft = 71 + 2j
            ank = joint(k, ft, 60, 19, -1)
            points = [k, ank, ft]
        elif p in [
            "tuck",
            "advanced",
            "frog",
            "uneven",
            "extensions",
            "tuck-lift",
            "tuck-pushup",
            "single",
            "switches",
            "lean-tuck",
        ]:
            q = 1 if p == "uneven" and side == 1 else fold
            thigh = mix(125, 90, q) - v * 1.6
            shin = mix(1, -17, q)
            if p == "tuck-pushup":
                thigh -= 13 * t
                shin -= 14 * t
            if p == "tuck-lift":
                thigh -= 32 * t
                shin -= 34 * t
            if p in ("single", "switches"):
                ext = (
                    (1 if side == -1 else 0)
                    if p == "single"
                    else sat((2 * t - 1) * side)
                )
                thigh = mix(thigh, a, ext)
                shin = mix(shin, a, ext) - 30 * sin(pi * ext)
            if p == "lean-tuck":
                thigh = mix(17.8, 125, t)
                shin = mix(17.8, 1, t) - 38 * sin(pi * t)
            points = leg(thigh, shin, shin - 12 * ease((thigh - 90) / 35), spread)
            if p == "lean-tuck":
                points = list(points)
                points[2] = points[1] + 18 * U(90 - 101 * t)
        elif p in ["l-sit", "l-tuck"]:
            q = ease((t - 0.22) / 0.78) if p == "l-tuck" else 0
            u = ease(t / 0.52) if p == "l-tuck" else 0
            thigh = 180 + 3 * v - 55 * q
            shin = 180 + 3 * v - 94 * u - 85 * q
            points = leg(thigh, shin, shin + 8 - 20 * q)
        elif p in ["open-half", "half"]:
            u = U(a) * cos(radians(spread)) + side * z * sin(radians(spread))
            k = H + 60 * u
            ank = k + 60 * U(-94 - v * 3)
            points = [k, ank, ank + 18 * U(-113)]
        elif p == "pike-straddle":
            points = leg(46 - v * 2, 46 - v * 2, None, spread)
        else:
            points = leg(a, a, None, spread)
        return [H + shift] + [q + shift for q in points]

    lf, ln = legs(-1), legs(1)

    def rail(side):
        w = z * side * 20
        for x in (-42, 42):
            f.rod(w + x + 3j, w + x + 119j, 2.65)
            f.tube(w + x + 119j - 11, w + x + 119j + 11, 2.5, ink)
        f.rod(w - 49, w + 49, 3.7)

    def arm(side):
        w = z * side * 20
        if bars:
            rail(side)
        f.arm(S + w, E + w, w, side < 0, "pl", grip=bars, palm=-17)

    if anchor is not None:
        f.shape(
            [anchor - 26 + 5j, anchor + 28 + 5j, anchor + 28 + 63j, anchor - 26 + 63j],
            "#dce3e9",
            ink,
        )
        f.tube(anchor - 27 + 4j, anchor + 30 + 4j, 2.4, dark, ink)
    ground = 129j if bars else 9j
    end = 185 if lean else 121
    if p in (
        "pushup",
        "full",
        "band",
        "bent",
        "single",
        "switches",
        "negative",
        "lean-tuck",
    ):
        end = 181
    elif p in ("tuck-lift", "crane", "single-crane", "l-sit"):
        end = 89
    elif p in (
        "straddle",
        "straddle-pushup",
        "pike-straddle",
        "extensions",
        "uneven",
        "advanced",
        "frog",
    ):
        end = 149
    if p == "straddle-lean":
        f.shape(
            [x + 7j + z * n for x, n in [(-72, -95), (182, -95), (182, 95), (-72, 95)]],
            "#f1f5f7",
        )
        for pt in [lf[-1] + 5j, ln[-1] + 5j, 20 * z + 4j, -20 * z + 4j]:
            f.tube(pt - 17, pt + 9, 1.2, "#a8b7c2")
    else:
        f.line(-78 + ground, end + ground, "#a8b7c2", 1.6)
    if p == "band":
        f.rod(-12 - 174j, 74 - 174j, 3.5)
        f.tube(30 - 171j, H - 11, 2.75, teal)
    f.legpos = (lf, ln)
    arm(-1)
    f.leg(*lf, True)
    f.torso(S, H, 1j * d, 1j * d, "pl" if p != "l-sit" else "core")
    f.leg(*ln, False)
    if p == "band":
        f.tube(34 - 171j, H - 12 + 13j, 2.55, teal)
        f.tube(H - 12 + 13j, H - 18 + 12j, 2.55, teal)
        f.tube(29 - 174j, 35 - 174j, 4, teal)
    arm(1)
    return f
