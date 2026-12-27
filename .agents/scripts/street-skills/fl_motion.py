"""Side and oblique projections for straight-arm pulls and lever progressions."""

from math import cos, pi, radians, sin, sqrt

from motion import Scene, U, bend, ink, mix, pants, silver, teal


def pose(key, t):
    k = key[3:]
    s = Scene()
    neg = k.endswith("negative")
    up = k.endswith("raise")
    row = k == "row" or k.endswith("-row")
    var = k.split("-")[0] if neg or up or row else k
    dragon = k.startswith("dragon")
    lean = k == "lean-pullup"
    L = k == "l-pullup"
    ice = k == "ice-cream"
    stat = not (neg or up or row or lean or L or ice or dragon or k == "switches")
    angle = 0
    if neg:
        angle = -90 * (1 - t)
    if up:
        angle = 90 * (1 - t)
    if k == "inverted-hang":
        angle = -90 + t * 1.5
    if k == "active-hang":
        angle = 90 - 1.2 * t
    if dragon:
        angle = -77 + 70 * t
    if L:
        angle = 90
    if ice:
        angle = 90 * (1 - t)
    if lean:
        angle = 58
    if stat and not k.endswith("hang"):
        angle = 1.2 * t

    def legs(i):
        # Return hip flexion, shin angle relative to trunk and hip abduction.
        if L:
            return (90, -90, 0)
        if var == "tuck":
            return (131, -2, 0)
        if var == "advanced":
            return (90, 0, 0)
        if var == "uneven":
            return (82, 9, 0) if i == 1 else (133, -2, 0)
        if var == "single":
            return (131, -2, 0) if i == 1 else (0, 0, 0)
        if var == "advanced-single":
            return (62, 62, 0) if i == 1 else (0, 0, 0)
        if k == "switches":
            c = max(0, 2 * t - 1) if i == 1 else max(0, 1 - 2 * t)
            return ((1 - c) * 131, -16 * sin(pi * c), 0)
        if k == "pike-straddle":
            return (24, -24, 39)
        if k == "half":
            return (0, 90, 0)
        if k == "open-half":
            return (0, 90, 39)
        if var == "straddle":
            return (0, 0, 44)
        if k == "narrow":
            return (0, 0, 15)
        return (0, 0, 0)

    u = U(angle)
    n = -1j * u
    span = legs(1)[2]
    # Projection of transverse axis, also used for the fixed bar.
    z = (0.31 + 0.43j) if span else (0.36 + 0.17j)
    if k.endswith("hang"):
        z = 0.52 + 0.13j
    reach = {
        "tuck": 24,
        "advanced": 33,
        "uneven": 29,
        "single": 41,
        "advanced-single": 46,
        "pike-straddle": 47,
        "half": 47,
        "open-half": 44,
        "straddle": 50,
    }.get(var, 55)
    dx = reach * cos(radians(angle))
    if k == "switches":
        dx = 24 + 17 * abs(t * 2 - 1)
    if angle < 0:
        dx -= 19 * abs(sin(radians(angle)))
    if up:
        dx += 14 * sin(radians(angle))
    if stat:
        dx -= 1.25 * t
    depth = sqrt(86**2 - dx**2)
    if row:
        dx = mix(dx, 14 if var == "tuck" else 25, t)
        depth = mix(depth, 34 if var == "tuck" else 29, t)
    if L or lean:
        dx = mix(17 if L else 35, 21 if L else 33, t)
        depth = mix(84 if L else 78, 8 if L else 5, t)
    if ice:
        dx = mix(21, 55, t)
        depth = mix(8, sqrt(86**2 - 55**2), t)
    if k == "active-hang":
        dx = 12
        depth = 85 - t * 1.1
    S = -dx + depth * 1j if not dragon else -17j
    H = S + u * 70

    def leg(i):
        flex, shin, ab = legs(i)
        d = cos(radians(ab))
        x = sin(radians(ab))
        h = H + z * 9 * i
        knee = h + 57 * (d * U(angle - flex) + x * z * i)
        a = (
            knee + 55 * (d * U(angle + shin) + x * z * i)
            if k != "open-half"
            else knee + 55 * U(angle + shin)
        )
        toe = a + 16 * (d * U(angle + shin - 14) + x * z * i)
        s.leg(h, knee, a, toe, i < 0)

    def arm(i):
        sh = S + 20 * z * i
        hand = 20 * z * i
        elbow = mix(sh, hand, 0.5)
        if dragon:
            hand = -66 + 18 * z * i
            elbow = bend(sh, hand, 1, 44) + 5 - 14j
        if L or lean or row or ice:
            elbow = bend(sh, hand, 1, 43)
            if L or lean or ice:
                q = (1 - t) if ice else t
                # The elbow bends down and slightly out of the plane of the torso.
                elbow = elbow - 19 * q + z * i * 13 * q
        s.arm(sh, elbow, hand, i < 0, "fl")

    if dragon:
        for x in [-28, 103]:
            s.rod(x + 5j, x + 36j, 4)
            s.tube(x - 12 + 36j, x + 12 + 36j, 3, ink)
        s.tube(-63 + 5j, 128 + 5j, 6, pants, ink)
        s.line(-62 + 2j, 127 + 2j, silver, 1.3)
    else:
        s.rod(-74 * z, 74 * z, 3.5)
    if k == "band":
        s.tube(-1, H + 14j - 9, 2.2, teal)
    arm(-1)
    leg(-1)
    s.torso(S, H, n, n, "dragon" if dragon else "fl")
    leg(1)
    if k == "band":
        s.tube(H + 14j - 9, H + 15j + 10, 2.2, teal)
        s.tube(H + 15j + 10, 2, 2.2, teal)
        s.tube(-3 * z - 3j, 4 * z + 3j, 2.8, teal)
    arm(1)
    return s
