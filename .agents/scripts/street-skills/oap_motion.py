"""Rear-view pull-up family. All coordinates expressed in the shared motion space."""

from math import sqrt

from motion import Scene, dark, ink, mix, pants, red, salmon, silver, skin, teal

paired = {
    "wide",
    "narrow",
    "weighted",
    "band-pullup",
    "offset",
    "archer",
    "typewriter",
    "fingers",
}
susp = {"hang", "active-hang", "rotation", "scapular"}
bands = {"band-knee", "band-foot", "band-pullup", "assisted-hold", "assisted-negative"}
assist = {"wrist", "forearm", "towel", "band-hand"}


def armjoint(sh, h, z, side, fold=0.5):
    # Project a two-bone chain, elbow out and down in the plane of the scapula.
    x = (sh - h).real
    y = (sh - h).imag
    l2 = x * x + y * y + z * z
    proj = (side * fold * x + y - 0.25 * z) / max(1, l2)
    ux = side * fold - proj * x
    uy = 1 - proj * y
    uz = -0.25 - proj * z
    radius = sqrt(max(0, 43.0**2 - l2 * 0.25))
    return (sh + h) * 0.5 + complex(ux, uy) * (
        radius / max(0.001, sqrt(ux * ux + uy * uy + uz * uz))
    )


def knuckles(s, c, side=1, under=False, fingers=False):
    # In a rear view an overhand grip shows the back of the hand above the bar.
    if fingers:
        s.tube(c + 8j, c + 4j, 5.2, skin, ink)
        for x in (-1.8, 1.65):
            s.tube(c + x + 4j, c + x - 3.8j, 1.4, skin, ink, 0.85)
        s.line(c - 5 + 6j, c - 1 + 8j, dark, 0.8)
    elif under:
        s.tube(c + 5j, c + 1j, 5.9, skin, ink)
        s.tube(c - side * 3.8 + 5j, c - side * 6 - 3j, 2.1, skin, ink)
        s.tube(c - 6.2, c + 6.2, 2.4, "#526270", ink, 0.85)
        s.line(c - 5.6 - 1.4j, c + 5.6 - 1.4j, silver, 0.8)
        for i in (-4, -1.4, 1.4, 4):
            s.tube(c + i - 1.5j, c + i - 4j, 1.2, skin, ink, 0.45)
        s.line(c - 3 + 4j, c + 3 + 6j, dark, 0.8)
    else:
        s.tube(c + 4.4j, c - 1.1j, 5.9, skin, ink)
        s.tube(c + side * 3.5 + 5j, c + side * 5 + 0.5j, 1.9, skin, ink, 0.6)
        for i in (-2.7, 0, 2.7):
            s.line(c + i - 5.5j, c + i - 0.55j, "#667683", 0.87)
        s.line(c + 3.2j - 3, c + 3.2j + 3, silver, 0.7)


def bulge(s, sh, e, h, main=True, grab=True, hand=0, straight=False):
    s.arm(sh, e, h, False, "oap", grip=grab, palm=hand, main=main and not straight)
    if straight:
        v = h - e
        s.fus(
            e, h, [(0.01, 3.7), (0.24, 6.5), (0.48, 5.9), (0.75, 3.8), (0.96, 2.9)], red
        )
        s.line(e + v * 0.19 - 2, e + v * 0.63 - 1, salmon, 1.4)


def linebelt(s, p, q, w, shadecol=teal):
    s.tube(p, q, w, shadecol, "#075953", 0.65)
    s.line(p - 0.5, q - 0.5, "#57c8b3", 0.65)


def band(s, anchor, target):
    for i in (-1, 1):
        linebelt(s, anchor + i * 1.8, target + i * 7.3, 1.78)
    linebelt(s, target - 7.3, target + 7.3, 1.8)
    s.tube(anchor + 4j, anchor - 2.4j, 2.3, teal, "#075953")


def belted(s, H):
    s.shape([H - 16 - 10j, H + 16 - 10j, H + 17 - 1j, H - 17 - 1j], ink, ink)
    s.line(H - 16 - 8j, H + 16 - 8j, "#698295", 1.4)
    s.tube(H - 2 - 4j, H + 2 - 4j, 2, silver, ink)


def grip_side(s, pt, w=6):
    s.tube(pt - 1.5, pt + 1.7, 5.5, skin, ink)
    for y in (-2.5, 0, 2.5):
        s.line(pt - 4.5 + y * 1j, pt + 0.4 + y * 1j, "#768696", 0.8)
    s.tube(pt + 4.2 - 0.9j, pt + 0.8 - 4.4j, 1.5, skin, dark, 0.55)


def pose(key, t):
    k = key.removeprefix("oap-")
    s = Scene()
    p = t
    if k in ("negative", "assisted-negative"):
        p = 1 - t
    if k == "lower":
        p = 0.332 * t
    if k == "upper":
        p = 0.332 + 0.668 * t
    if k in ("hold", "assisted-hold"):
        p = 0.981 + 0.019 * t
    if k == "lockoff":
        p = 0.323 + 0.018 * t
    if k == "typewriter":
        p = 0.998
    two = k in paired
    spacing = {
        "wide": 56,
        "narrow": 16,
        "archer": 62,
        "offset": 46,
        "typewriter": 62,
        "fingers": 31,
    }.get(k, 30)
    R = complex(spacing if two else 0)
    L = -R
    torsoDepth = 1
    z = 21 * p
    # Shoulder line and pelvis move together; small axial rotation during one-arm pulls.
    if two:
        sx = {
            "offset": 27 * t,
            "archer": 43.5 * t,
            "typewriter": 43.5 * t,
            "fingers": 9 * p,
        }.get(k, 0)
        sy = mix(sqrt(86**2 - (spacing - 24) ** 2), 8.5, p)
        if k in ("archer", "typewriter"):
            sx = 45.4 * t**1.24
            z = 17 * p
            if k == "archer":
                # Gradual transfer to one side, bounded by the long arm's reach.
                sx = min(sx, sqrt(max(0, 86**2 - sy**2 - z**2)) - (spacing - 24))
        hx = sx * 0.84
    else:
        torsoDepth = mix(0.95, 0.83, p)
        sx = -9 - 15 * p
        sy = mix(84.7, 8.8, p)
        hx = sx + 10 + 3 * p
        if k in ("band-hand", "towel", "wrist", "forearm"):
            sx = -20
            hx = -19
            sy = mix(85.6, 8.5, p)
            L = -60 + 29j
        if k in susp:
            p = 0
            torsoDepth = 0.92
            a = {
                "hang": t * 0.14,
                "rotation": 0.83,
                "active-hang": 0.83 + 0.17 * t,
                "scapular": t,
            }[k]
            sx = -9
            hx = 1
            sy = 85.2 - 10 * a
            z = 0
            if k == "rotation":
                torsoDepth = mix(0.97, 0.49, t)
                sx = -10 * torsoDepth
                hx = 2
    S = complex(sx, sy)
    H = complex(hx, sy + 76)
    LS = S - 24 * torsoDepth
    RS = S + 24 * torsoDepth
    if k in susp:
        RS += (-0.96 + 9.9 * a) * 1j
        LS += 1.5j + 1.5j * a
    RE = (
        (R + RS) / 2
        if k in susp
        else armjoint(RS, R, z, 1, 0.69 if k != "chin" else 0.32)
    )
    if two:
        LE = armjoint(LS, L, z, -1, 0.56)
    elif k in ("wrist", "forearm"):
        L = mix(R, RE, 0.32 if k == "wrist" else 0.64)
        LE = armjoint(LS, L, 18, -1, 0.74)
    elif k in ("band-hand", "towel"):
        LE = armjoint(LS, L, 26, -1, 1.17)
    else:
        fade = torsoDepth if k == "rotation" else 1
        LE = LS - 14 * fade + 39j
        L = LE - (8 + 5 * p) * fade + 37j
    width = {
        "wide": 85,
        "archer": 89,
        "typewriter": 89,
        "offset": 78,
        "towel": 82,
        "band-hand": 82,
    }.get(k, 72)
    if k == "pulley":
        width = 101
    s.rod(-width, width)
    # Contact apparatus is fixed at its upper end.
    if k == "towel":
        for i in (-1, 1):
            a0 = L.real + i * 2.9 - 2j
            a1 = L + i * 3.1 + 37j + i * 4j
            s.tube(a0, a1, 3.4, "#eab35c", "#885516")
            s.line(a0, a1, "#ffcf83", 1.4)
            s.line(a1 - 2.8 - 1.5j, a1 + 2.8 - 1.5j, "#885516", 1.4)
    if k == "band-hand":
        L = -57 + (42 + 15 * p) * 1j
        LE = armjoint(LS, L, 27, -1, 1.13)
        band(s, -57, L + 4j)
    # Legs descend below the pelvis. In the kneeling version the band cradles one shin.
    legs = []
    for side in (-1, 1):
        A = H + side * 10.6 * torsoDepth
        K = H + side * 11.2 * torsoDepth + 59j
        B = H + side * 9.7 * torsoDepth + 115j
        if not two and k not in assist:
            K += 4
            B += 8
        if k == "rotation":
            K += side * 6j * t
            B += side * 7j * t
        toe = B + side * 6.6 + 13.4j
        if k in bands and side == -1 and k not in ("band-pullup", "band-foot"):
            K = H - 18 + 52j
            B = K - 25 - 20j
            toe = B - 10 - 8j
        legs.append((A, K, B, toe))
    for q in legs:
        s.leg(*q, False)
    frontstart = len(s.paths)
    s.torso(S, H, 1 + 0j, 0, "oap", depth=torsoDepth)
    if k in ("hang", "rotation", "scapular"):
        for index in range(frontstart, len(s.paths)):
            pth = s.paths[index]
            if pth[2] == red:
                s.paths[index] = (*pth[:2], salmon, *pth[3:])
    if k == "rotation" and t > 0:
        # The flank swings into view while the hidden side recedes.
        side = S + 20 * torsoDepth + 23j
        waist = H + 14 * torsoDepth - 15j
        s.fus(
            side,
            waist,
            [(0, 0.2), (0.36, 2.7 * t), (0.76, 3.4 * t), (1, 0.4)],
            red,
            None,
        )
    if k in bands:
        _, knee, ankle, toe = legs[0]
        if k in ("band-pullup", "band-foot"):
            target = mix(ankle, toe, 0.57) + 2j
        else:
            target = knee - 2 + 3j
        anchor = -13 if two else -32
        band(s, anchor, target)
    if k in ("weighted", "pulley"):
        belted(s, H)
    if k == "weighted":
        P = H + 35j
        for i in (-1, 1):
            s.tube(H + 15 * i - 4j, P, 1.45, ink)
            s.line(H + 15 * i - 4j, P, silver, 0.83)
        s.dot(P, 14.2, pants, ink, 1.2)
        s.dot(P, 11, ink, silver, 1.15)
        s.dot(P, 4, silver, ink)
        s.dot(P, 1.8, ink)
    if k == "pulley":
        Q = -77 + 7j
        W = -86 + (40 + 75 * p) * 1j
        s.tube(Q + 9, H - 15 - 6j, 1.3, teal, ink, 0.65)
        s.tube(Q - 9, W, 1.3, teal, ink, 0.65)
        s.line(Q, Q - 9j, ink, 5.2)
        s.dot(Q, 10, teal, ink)
        s.dot(Q, 7, silver, ink)
        s.dot(Q, 3, ink)
        for i in range(3):
            s.tube(W - 8 + i * 7j, W + 8 + i * 7j, 3.3, pants, ink, 0.92)
    if k in ("scapular", "active-hang"):
        # Mark the scapular muscles in the straight-arm drills.
        top = S + 1 - 8j
        s.shape([top, S + 20, S + 5 + 22j, S + 31j], red, ink, 0.7)
        s.line(S + 14 + 2j, S + 4 + 10j, salmon, 1.7)
    if k not in assist and not two:
        # The unloaded arm remains by the side of the torso.
        s.limb(LS, LE, 9.4, skin)
        s.dot(LS, 9.5, skin, ink)
        s.limb(LE, L, 7.6, skin)
        s.dot(LE, 4.4, skin)
        s.tube(L, L - 2 + 9j, 3.7, skin, ink)
    bulge(s, RS, RE, R + 2j, straight=k in susp)
    knuckles(s, R, under=k == "chin")
    if two:
        bulge(
            s,
            LS,
            LE,
            L + (6j if k == "fingers" else 2j),
            grab=k != "fingers",
            main=k not in ("archer", "offset", "fingers", "typewriter"),
        )
        knuckles(s, L, -1, fingers=k == "fingers")
    if k in ("wrist", "forearm"):
        # The assisting arm crosses in front of the chest. Draw a soft,
        # lightened overlay so that the grip path remains legible.
        layer = Scene()
        bulge(layer, LS, LE, L, main=False)
        for f in layer.paths:

            def wash(c):
                if c is None:
                    return None
                v = tuple(bytes.fromhex(c[1:])) if isinstance(c, str) else c
                return tuple(int(0.82 * q + 0.18 * 255) for q in v)

            s.paths.append((*f[:2], wash(f[2]), wash(f[3]), *f[4:]))
        s.ends.extend(layer.ends)
        grip_side(s, L)
    elif k in assist:
        bulge(s, LS, LE, L, main=False)
        grip_side(s, L)
    return s
