#!/usr/bin/env python3
"""Character reference sheet generator (pure vector, 1990s shonen cel style).

The character is defined ONCE here (palette + geometry). Every view on the
sheet is drawn from these same definitions, so the design cannot drift.
"""
import base64
import math
import random
import sys
from pathlib import Path

# --------------------------------------------------------------------------
# CANONICAL PALETTE  (do not change -- this is the character's identity)
# --------------------------------------------------------------------------
INK = "#0B0B12"
SKIN, SKIN_SH, SKIN_HL = "#F7C9A0", "#DB9668", "#FFE6CC"
HAIR, HAIR_HL = "#15151E", "#3D4F8C"
NAVY, NAVY_SH, NAVY_HL = "#1B2D66", "#0F1A40", "#3352A8"
STAR, STAR_HL, STAR_DK = "#5CC8FF", "#C9EEFF", "#1E9BE6"
BOOT, BOOT_SH, BOOT_HL = "#262733", "#12121A", "#4C4F63"
BELT = "#16171E"
METAL, METAL_SH = "#D3D9E2", "#8891A3"
SHIRT, SHIRT_SH = "#F4F4F6", "#C4C9D6"
EYE = "#4A2C18"
MOUTH, TONGUE = "#5A1420", "#E26A5E"

_uid = 0
SWK = 1.0   # stroke-width multiplier
HEAD_S = 1.15   # head scale about the chin (0,110)


def uid():
    global _uid
    _uid += 1
    return f"u{_uid}"


def P(pts):
    return "M " + " L ".join(f"{x:.1f},{y:.1f}" for x, y in pts) + " Z"


def PL(pts):
    return "M " + " L ".join(f"{x:.1f},{y:.1f}" for x, y in pts)


def mx(pts):
    """mirror points across x=0"""
    return [(-x, y) for x, y in pts]


def part(d, fill, shades=(), sw=4.5, stroke=INK, inner=""):
    """Filled shape + clipped cel-shading shapes + ink outline on top."""
    cid = uid()
    s = f'<clipPath id="{cid}"><path d="{d}"/></clipPath>'
    s += f'<path d="{d}" fill="{fill}"/>'
    if shades or inner:
        s += f'<g clip-path="url(#{cid})">'
        for sd, sc in shades:
            s += f'<path d="{sd}" fill="{sc}"/>'
        s += inner + "</g>"
    if sw:
        sw = sw * SWK
        s += (f'<path d="{d}" fill="none" stroke="{stroke}" stroke-width="{sw:.2f}" '
              f'stroke-linejoin="round" stroke-linecap="round"/>')
    return s


def line(d, sw=2.2, stroke=INK, extra=""):
    sw = sw * SWK
    return (f'<path d="{d}" fill="none" stroke="{stroke}" stroke-width="{sw:.2f}" '
            f'stroke-linejoin="round" stroke-linecap="round" {extra}/>')


def g(content, tf="", extra=""):
    t = f' transform="{tf}"' if tf else ""
    return f"<g{t} {extra}>{content}</g>"


def star_pts(cx, cy, R, r, rot=-90, n=5, sx=1.0):
    pts = []
    for i in range(n * 2):
        a = math.radians(rot + i * 180 / n)
        rad = R if i % 2 == 0 else r
        pts.append((cx + sx * rad * math.cos(a), cy + rad * math.sin(a)))
    return pts


def star(cx, cy, R=13, sx=1.0, sw=2.4):
    d = P(star_pts(cx, cy, R, R * 0.42, sx=sx))
    hl = P([(cx - sx * R * 0.9, cy - R), (cx + sx * R * 0.15, cy - R),
            (cx - sx * R * 0.5, cy + R * 0.2), (cx - sx * R, cy + R * 0.1)])
    return part(d, STAR, [(hl, STAR_HL)], sw=sw)


# --------------------------------------------------------------------------
# HEAD -- FRONT
# --------------------------------------------------------------------------
EY = 67.0  # eye line

EXPR = {
    #            open  iris  slant  brow(outer, mid, inner  rel. to EY)   mouth
    "neutral": dict(o=0.86, ir=0.96, sl=0.6, brow=(-13.0, -14.5, -7.5), mouth="neutral"),
    "focused": dict(o=0.66, ir=0.96, sl=0.0, brow=(-11.5, -11.5, -4.5), mouth="focused", crease=True),
    "grin":    dict(o=0.80, ir=0.96, sl=0.8, brow=(-12.5, -13.5, -6.5), brow_r=(-17.5, -20.5, -14.0),
                    mouth="grin"),
    "shocked": dict(o=1.45, ir=0.48, sl=5.0, brow=(-20.5, -24.5, -21.5), mouth="shock", jaw=5,
                    shock=True),
    "battle":  dict(o=0.84, ir=0.90, sl=-1.0, brow=(-14.5, -12.5, -2.0), mouth="grit", crease=True,
                    hatch=True),
    "shout":   dict(o=0.90, ir=0.90, sl=-1.0, brow=(-14.5, -12.5, -2.0), mouth="shout", jaw=6,
                    crease=True),
}


def eye(side, o, ir, sl, brow, powered=False):
    """side=+1 viewer-right eye, -1 viewer-left eye."""
    s = side
    y = EY
    shape = [(s * 32.5, y - 3.8 * o), (s * 24, y - 7.4 * o), (s * 8, y - sl * o),
             (s * 9.5, y + 2.6 * o), (s * 14, y + 5.6 * o), (s * 27.5, y + 6 * o)]
    d = P(shape)
    cid = uid()
    out = f'<clipPath id="{cid}"><path d="{d}"/></clipPath>'
    out += f'<path d="{d}" fill="{"#E8F8FF" if powered else "#FFFFFF"}"/>'
    icx, icy = s * 19.5, y - 0.6 * o
    rx, ry = 4.9 * ir, 6.2 * ir
    out += f'<g clip-path="url(#{cid})">'
    if powered:
        out += f'<ellipse cx="{icx}" cy="{icy}" rx="{rx}" ry="{ry}" fill="{STAR}" stroke="{STAR_DK}" stroke-width="1.4"/>'
        out += f'<ellipse cx="{icx}" cy="{icy}" rx="{rx*0.45}" ry="{ry*0.45}" fill="#FFFFFF"/>'
    else:
        out += f'<ellipse cx="{icx}" cy="{icy}" rx="{rx}" ry="{ry}" fill="{EYE}" stroke="{INK}" stroke-width="1.5"/>'
        out += f'<ellipse cx="{icx}" cy="{icy + 0.4}" rx="{rx*0.45}" ry="{ry*0.5}" fill="{INK}"/>'
        out += f'<rect x="{icx-8}" y="{y-9*o}" width="16" height="{3.0*o + 1.5}" fill="{INK}" opacity="0.55"/>'
    out += "</g>"
    if ir > 0.7:
        out += f'<circle cx="{icx - 1.9}" cy="{icy - 2.0}" r="{1.7*ir}" fill="#FFFFFF"/>'
        out += f'<circle cx="{icx + 2.2}" cy="{icy + 2.4}" r="{0.8*ir}" fill="#FFFFFF" opacity="0.9"/>'
    out += line(PL([(s * 36, y - 5.6 * o - 1.5), (s * 33, y - 4 * o), (s * 24, y - 7.7 * o),
                    (s * 7.4, y - sl * o - 0.2)]), sw=3.4)
    out += line(PL([(s * 33, y - 4 * o), (s * 33.4, y - 0.4 * o)]), sw=2.0)
    out += line(PL([(s * 14, y + 6 * o), (s * 27.5, y + 6.4 * o), (s * 31, y + 3.8 * o)]), sw=1.5)
    out += line(PL([(s * 30, y - 8.6 * o - 1), (s * 23.5, y - 10.6 * o - 1), (s * 13.5, y - 6.4 * o - 2.5)]), sw=1.1)
    bo, bm, bi = brow
    bp = [(s * 35.5, y + bo), (s * 22, y + bm), (s * 6.5, y + bi),
          (s * 6.0, y + bi + 4.8), (s * 21, y + bm + 5.6), (s * 35, y + bo + 2.6)]
    out += f'<path d="{P(bp)}" fill="{INK}" stroke="{INK}" stroke-width="{1.2*SWK:.2f}" stroke-linejoin="round"/>'
    return out


def mouth(kind, j=0):
    o = ""
    if kind == "neutral":
        o += line(PL([(-8.5, 97.2), (-2, 96.4), (8.5, 97.8)]), sw=2.3)
        o += line(PL([(-3, 102.6), (3, 102.8)]), sw=1.3)
    elif kind == "focused":
        o += line(PL([(-9, 98.6), (-6.5, 97.2), (6.5, 96.6), (9, 98.2)]), sw=2.4)
        o += line(PL([(-3, 102.4), (3, 102.4)]), sw=1.3)
    elif kind == "grin":
        m = [(-12.5, 94.4), (14.5, 89.6), (13.2, 96.6), (4.5, 102.2), (-7, 100.4)]
        o += part(P(m), "#FFFFFF", [(P([(-12, 99.2), (16, 95.4), (16, 104), (-12, 104)]), "#D9E2F0")], sw=2.3)
        o += line(PL([(14.5, 89.6), (18.5, 86.6)]), sw=2.3)
        o += line(PL([(-12.5, 94.4), (-14.8, 95.4)]), sw=2.0)
        o += line(PL([(19.5, 90.5), (21.5, 94.5)]), sw=1.3)
        o += line(PL([(-2, 104.8), (5, 104.6)]), sw=1.2)
    elif kind == "shock":
        m = [(-8.5, 94), (8.5, 94), (10.5, 99.5), (6.5, 108 + j * 0.6), (-6.5, 108 + j * 0.6), (-10.5, 99.5)]
        inner = (f'<path d="{P([(-7.5, 94), (7.5, 94), (7, 97.4), (-7, 97.4)])}" fill="#FFFFFF"/>'
                 f'<path d="{P([(-6, 104.5 + j*0.5), (0, 102.5 + j*0.5), (6, 104.5 + j*0.5), (7, 112), (-7, 112)])}" fill="{TONGUE}"/>')
        o += part(P(m), MOUTH, sw=2.3, inner=inner)
    elif kind == "grit":
        m = [(-14.5, 94.6), (13.5, 92.2), (15.5, 99.4), (-13, 102.8)]
        o += part(P(m), "#FFFFFF", sw=2.3)
        o += line(PL([(-13.8, 98.7), (14.5, 95.8)]), sw=1.3)
        for tx in (-8.5, -3, 2.5, 8):
            o += line(PL([(tx, 94.1 - (tx + 14.5) * 0.085), (tx + 0.5, 102.5 - (tx + 13) * 0.12)]), sw=1.0)
        o += line(PL([(13.5, 92.2), (17.5, 90)]), sw=2.1)
        o += line(PL([(-14.5, 94.6), (-17.5, 93.4)]), sw=2.1)
    elif kind == "shout":
        m = [(-14, 92.5), (14, 92.5), (16.5, 98), (10.5, 109 + j * 0.7), (-10.5, 109 + j * 0.7), (-16.5, 98)]
        inner = (f'<path d="{P([(-13, 92.5), (13, 92.5), (12.4, 97.2), (-12.4, 97.2)])}" fill="#FFFFFF"/>'
                 f'<path d="{P([(-8, 104.5 + j*0.6), (0, 102.6 + j*0.6), (8, 104.5 + j*0.6), (9, 109.5 + j*0.7), (-9, 109.5 + j*0.7)])}" fill="{TONGUE}"/>'
                 f'<path d="{P([(-9.5, 107.6 + j*0.7), (9.5, 107.6 + j*0.7), (10, 114), (-10, 114)])}" fill="#FFFFFF"/>')
        o += part(P(m), MOUTH, sw=2.4, inner=inner)
        o += line(PL([(-17.5, 88.5), (-20, 95.5)]), sw=1.3)
        o += line(PL([(17.5, 88.5), (20, 95.5)]), sw=1.3)
    return o


def side_tuft(powered=False):
    """Hair spikes sticking out under the cap (viewer-left side; mirror for right)."""
    if powered:
        return [(-45, 33), (-37, 33), (-37, 47), (-42, 57), (-45, 48), (-55, 58), (-53, 45),
                (-68, 47), (-57, 36), (-72, 27), (-52, 27), (-49, 30)]
    return [(-45, 33), (-37, 33), (-37, 49), (-40.5, 61), (-43.5, 52), (-49, 64), (-49.5, 50),
            (-57, 55), (-52.5, 42), (-58.5, 39.5), (-49, 34)]


def cap_front(back=False):
    o = ""
    low = 46 if back else 31
    crown = (f"M -44.5,40 C -48,14 -37,-1 -15,-6 Q 0,-8.5 15,-6 C 37,-1 48,14 44.5,40 "
             f"Q 0,{low} -44.5,40 Z")
    shades = [("M 17,-10 C 40,-3 52,14 50,46 L 25,46 C 31,26 28,6 17,-10 Z", NAVY_SH),
              ("M -38,15 C -34,4 -24,-1 -13,-2 C -22,4 -30,13 -33,25 Z", NAVY_HL)]
    o += part(crown, NAVY, shades, sw=4.5)
    o += line("M 0,-7 L 0,33" if not back else "M 0,-7 L 0,22", sw=1.6)
    o += line("M -24,-3 C -29,10 -28,25 -27,35.5", sw=1.4)
    o += line("M 24,-3 C 29,10 28,25 27,35.5", sw=1.4)
    o += f'<ellipse cx="0" cy="-7" rx="5.2" ry="2.6" fill="{NAVY_HL}" stroke="{INK}" stroke-width="{1.8*SWK:.2f}"/>'
    if back:
        o += part("M -15,42.6 Q 0,17 15,42.6 Q 0,45.4 -15,42.6 Z", HAIR, sw=2.4)
        o += part(P([(-16.5, 35), (16.5, 35), (17, 42), (-17, 42)]), NAVY,
                  [(P([(2, 34), (18, 34), (18, 43), (4, 43)]), NAVY_SH)], sw=2.2)
        o += f'<rect x="-3.2" y="36.4" width="6.4" height="4.2" fill="{METAL}" stroke="{INK}" stroke-width="{1.2*SWK:.2f}"/>'
    else:
        for ex in (-13, 13):
            o += f'<circle cx="{ex}" cy="9" r="1.5" fill="{INK}"/>'
        # bill: arched, tilted slightly down toward the viewer
        brim = "M -44,39.5 Q 0,30.5 44,39.5 L 52.5,51 Q 0,35 -52.5,51 Z"
        o += part(brim, NAVY, [("M 8,28 L 58,36 L 58,56 Q 30,42 4,42 Z", NAVY_SH),
                               ("M -40,41 Q -8,33.5 26,36.6 L 26,38.6 Q -8,35.8 -41.5,43.6 Z", NAVY_HL)], sw=4.2)
    return o


def head_front(expr="neutral", powered=False):
    E = EXPR[expr]
    j = E.get("jaw", 0)
    o = ""
    # ears
    ear = [(-36, 56), (-44, 53), (-47.5, 64), (-43.5, 78), (-36, 76)]
    for pts, sh in ((ear, None), (mx(ear), SKIN_SH)):
        o += part(P(pts), SKIN, [(P(pts), sh)] if sh else [], sw=3.6)
    o += line(PL([(-43.5, 59), (-41.5, 70)]), sw=1.3)
    o += line(PL([(43.5, 59), (41.5, 70)]), sw=1.3)
    # face
    face = [(-38, 30), (-38, 60), (-35, 78), (-25.5, 97 + j * .5), (-9.5, 111.5 + j), (9.5, 111.5 + j),
            (25.5, 97 + j * .5), (35, 78), (38, 60), (38, 30)]
    shades = [
        (P([(-40, 30), (40, 30), (40, 49), (22, 54.5), (0, 51.5), (-22, 54.5), (-40, 49)]), SKIN_SH),   # brim shadow
        (P([(30.5, 48), (40, 48), (40, 82), (28, 100 + j * .5), (10, 113 + j), (-1, 113 + j), (-3, 107 + j),
            (9, 104.5 + j * .8), (21, 92.5 + j * .4), (28.5, 78), (26.5, 64)]), SKIN_SH),                # side shadow
        (P([(0.5, 76), (6.5, 87.8), (0, 89.6)]), SKIN_SH),                                                # nose
        (P([(-33, 62), (-26, 59), (-26, 66), (-32, 72)]), SKIN_HL),                                       # cheek light
    ]
    o += part(P(face), SKIN, shades, sw=4.5)
    # nose
    o += line(PL([(-1.5, 74.5), (4.2, 86.6), (-2.6, 88.6)]), sw=1.9)
    # hair: bangs + side tufts (under the cap)
    bangs = [(-40, 30), (-40, 50), (-36.5, 60), (-33.5, 49), (-27.5, 57), (-23.5, 46.5), (-16, 54),
             (-11.5, 45.5), (-4, 51.5), (2, 45), (9, 51.5), (14, 45.5), (20.5, 54), (25.5, 46.5),
             (30.5, 57), (34, 49), (37, 60), (40, 50), (40, 30)]
    if powered:
        bangs = [(-40, 30), (-40, 48), (-37.5, 55), (-33.5, 47), (-28, 52), (-23.5, 45.5), (-16, 50),
                 (-11.5, 45), (-4, 48.5), (2, 44.5), (9, 48.5), (14, 45), (20.5, 50), (25.5, 45.5),
                 (30.5, 52), (34, 47), (37.5, 55), (40, 48), (40, 30)]
    hl = [(P([(-30, 40), (-26, 40), (-27.5, 53), (-30, 49)]), HAIR_HL),
          (P([(-14, 40), (-10, 40), (-11.5, 44.5), (-15, 50)]), HAIR_HL)]
    o += part(P(bangs), HAIR, hl, sw=2.6)
    tl = side_tuft(powered)
    o += part(P(tl), HAIR, [(P([(-51, 38), (-47, 38), (-47, 56), (-50, 50)]), HAIR_HL)], sw=3.2)
    o += part(P(mx(tl)), HAIR, sw=3.2)
    # eyes + brows
    o += eye(-1, E["o"], E["ir"], E["sl"], E["brow"], powered)
    o += eye(+1, E["o"], E["ir"], E["sl"], E.get("brow_r", E["brow"]), powered)
    if E.get("crease"):
        o += line(PL([(-2.8, EY - 7.5), (-1.6, EY - 2)]), sw=1.3)
        o += line(PL([(2.8, EY - 7.5), (1.6, EY - 2)]), sw=1.3)
    if E.get("hatch"):
        for i in range(3):
            o += line(PL([(-31 + i * 3.6, 81.5), (-33.5 + i * 3.6, 87.5)]), sw=1.2)
        for i in range(3):
            o += line(PL([(24 + i * 3.4, 80.5), (22 + i * 3.4, 86.5)]), sw=1.2)
    if E.get("shock"):
        for i, x in enumerate((-30, -24.5, -19, 19, 24.5, 30)):
            o += line(PL([(x, 51), (x, 57 - (i % 2) * 2)]), sw=1.3, stroke="#3D4F8C")
    o += mouth(E["mouth"], j)
    o += line(PL([(-4, 105.6 + j), (4, 105.6 + j)]), sw=1.0, stroke=SKIN_SH) if j == 0 else ""
    o += cap_front()
    return o


def head_back():
    o = ""
    ear = [(-36, 56), (-44, 53), (-47.5, 64), (-43.5, 78), (-36, 76)]
    o += part(P(ear), SKIN, sw=3.6)
    o += part(P(mx(ear)), SKIN, [(P(mx(ear)), SKIN_SH)], sw=3.6)
    hair = [(-40, 30), (-41, 58), (-38, 71), (-41.5, 78), (-33, 77), (-34.5, 88), (-25, 83), (-24, 94),
            (-15, 86), (-9.5, 97), (-3, 87), (4, 97), (10, 86), (17, 94), (20, 83), (29.5, 88),
            (28, 77), (38.5, 78), (36.5, 71), (41, 58), (40, 30)]
    hl = [(P([(-30, 48), (-24, 48), (-26, 70), (-30, 77), (-28, 62)]), HAIR_HL),
          (P([(-16, 50), (-12, 50), (-13, 74), (-16, 82)]), HAIR_HL),
          (P([(12, 44), (44, 44), (44, 110), (8, 110), (18, 84), (20, 60)]), "#0C0C13")]
    o += part(P(hair), HAIR, hl, sw=4.2)
    tl = side_tuft()
    o += part(P(tl), HAIR, [(P([(-51, 38), (-47, 38), (-47, 56), (-50, 50)]), HAIR_HL)], sw=3.2)
    o += part(P(mx(tl)), HAIR, sw=3.2)
    o += cap_front(back=True)
    return o


# --------------------------------------------------------------------------
# HEAD -- SIDE (facing right)
# --------------------------------------------------------------------------
def head_side():
    o = ""
    # back hair
    hair = [(-6, 34), (-45, 34), (-47, 56), (-43, 69), (-47.5, 76), (-38, 77), (-40.5, 88), (-29.5, 84),
            (-28.5, 95), (-18, 87), (-11.5, 95), (-6, 82)]
    o += part(P(hair), HAIR, [(P([(-40, 44), (-35, 44), (-36, 66), (-40, 72)]), HAIR_HL),
                             (P([(-26, 48), (-22, 48), (-23, 74), (-27, 80)]), HAIR_HL)], sw=4.2)
    # face profile
    face = [(33, 28), (37.5, 50), (35.5, 59), (40, 68), (49.5, 80.5), (41, 85.5), (43, 91), (39.8, 94),
            (42.5, 99), (39.5, 103), (41.5, 109.5), (33, 114.5), (10, 106.5), (-3, 97), (-8, 82), (-8, 28)]
    shades = [
        (P([(-10, 28), (40, 28), (40, 49), (20, 53), (-10, 50)]), SKIN_SH),            # brim shadow
        (P([(-10, 86), (4, 96), (16, 101), (34, 108), (44, 108), (36, 118), (8, 110), (-6, 100)]), SKIN_SH),  # jaw
        (P([(41, 85), (49.5, 80.5), (43, 84.5), (41, 88)]), SKIN_SH),
    ]
    o += part(P(face), SKIN, shades, sw=4.5)
    o += line(PL([(-3, 97), (4, 99.5), (14, 104)]), sw=1.6)       # jaw line
    o += line(PL([(40.5, 94), (33.5, 95.2)]), sw=2.2)            # mouth
    o += line(PL([(44, 83.6), (41.6, 85.4)]), sw=1.5)            # nostril
    # ear
    ear = [(-9, 58), (1.5, 55.5), (6, 65), (3, 78), (-5, 82.5), (-10, 72)]
    o += part(P(ear), SKIN, [(P([(-4, 62), (3, 62), (1, 76), (-5, 78)]), SKIN_SH)], sw=3.2)
    o += line(PL([(-4.5, 62.5), (1, 61.5), (2.5, 67), (-1, 74)]), sw=1.2)
    # sideburn
    sb = [(-8, 32), (14, 32), (12.5, 47), (15.5, 57), (9.5, 52), (9, 66), (4, 55), (2, 60), (-1, 52), (-8, 56)]
    o += part(P(sb), HAIR, [(P([(2, 36), (6, 36), (5.5, 52), (2.5, 46)]), HAIR_HL)], sw=3.0)
    # bang spike in front
    bg = [(14, 32), (36, 32), (36.5, 44), (33, 53), (30.5, 45), (26, 54), (23.5, 44.5), (19, 51), (17.5, 43)]
    o += part(P(bg), HAIR, sw=2.6)
    # eye (profile)
    y = EY
    eshape = [(20, y - 4.2), (27, y - 7.6), (35.2, y - 3.2), (34.6, y + 4.4), (23.5, y + 6.4)]
    cid = uid()
    o += f'<clipPath id="{cid}"><path d="{P(eshape)}"/></clipPath><path d="{P(eshape)}" fill="#FFFFFF"/>'
    o += (f'<g clip-path="url(#{cid})"><ellipse cx="31" cy="{y}" rx="3.6" ry="6.4" fill="{EYE}" stroke="{INK}" stroke-width="1.4"/>'
          f'<ellipse cx="31.6" cy="{y+.4}" rx="1.6" ry="3.2" fill="{INK}"/></g>')
    o += f'<circle cx="29.6" cy="{y-2.4}" r="1.5" fill="#FFFFFF"/>'
    o += line(PL([(16.5, y - 6.2), (20, y - 4.4), (27, y - 8), (36, y - 3.2)]), sw=3.2)
    o += line(PL([(23.5, y + 6.8), (33, y + 5)]), sw=1.4)
    brow = [(15.5, y - 13.6), (27, y - 15.6), (38.2, y - 9), (37.6, y - 4.6), (26.5, y - 10.4), (15.5, y - 11)]
    o += f'<path d="{P(brow)}" fill="{INK}" stroke="{INK}" stroke-width="1.2" stroke-linejoin="round"/>'
    # cap (profile)
    crown = "M -48,38 C -53,10 -32,-7 -4,-8 Q 10,-8.5 20,-4 C 36,3 42,16 40.5,37 Q 0,32 -48,38 Z"
    o += part(crown, NAVY, [("M -52,40 C -56,4 -30,-8 -6,-8 C -30,0 -38,18 -34,40 Z", NAVY_SH),
                           ("M 4,-1 C 20,0 30,8 34,22 C 26,10 16,4 4,3 Z", NAVY_HL)], sw=4.5)
    o += line("M 4,-8 C 13,5 15,22 14,34", sw=1.4)
    o += line("M -22,-3 C -20,10 -20,24 -21,34.5", sw=1.4)
    o += f'<ellipse cx="2" cy="-8" rx="5" ry="2.4" fill="{NAVY_HL}" stroke="{INK}" stroke-width="{1.8*SWK:.2f}"/>'
    brim = [(31, 31.5), (41, 34), (80, 42.5), (83, 48), (78, 50.5), (40, 45), (28, 42.5)]
    o += part(P(brim), NAVY, [(P([(26, 42), (84, 46.5), (84, 54), (26, 48)]), NAVY_SH),
                             (P([(34, 34.2), (70, 41.6), (70, 43), (34, 36)]), NAVY_HL)], sw=4.2)
    return o


# --------------------------------------------------------------------------
# BODY PARTS
# --------------------------------------------------------------------------
def arm(sh=1, upper=8, fore=-4, thumb=True, side_view=False):
    """Arm in shoulder-local coords (pivot 0,0; hangs toward +y).
    sh=+1: shadow on local +x side; -1: on local -x side (for mirrored arm).
    upper: shoulder rotation (deg), fore: elbow rotation relative to upper arm."""
    # forearm (origin at elbow): muscle belly near the elbow, tapering to the wrist
    fa = [(-19, -4), (18.5, -4), (21, 20), (17, 58), (12, 98), (-12, 98), (-15.5, 62), (-23, 24)]
    fa_sh = [(sh * 3, -6), (sh * 26, -6), (sh * 26, 100), (sh * 1, 100), (sh * 4, 80), (sh * 10, 54),
             (sh * 5, 30), (sh * 9, 12)]
    fa_hl = [(-sh * 18.5, 8), (-sh * 13, 5), (-sh * 10, 44), (-sh * 14, 62)]
    fo = part(P(fa), SKIN, [(P(fa_sh), SKIN_SH), (P(fa_hl), SKIN_HL)], sw=4.5)
    fo += line(PL([(-sh * 9, 2), (-sh * 3, 24), (sh * 2, 48)]), sw=1.5)      # muscle separation
    fo += line(PL([(-sh * 16.5, 34), (-sh * 12, 60)]), sw=1.2)
    fo += line(PL([(sh * 1.5, 76), (sh * 1, 92)]), sw=1.1)                   # wrist tendon
    # fist
    fist = [(-13.5, 94), (13.5, 94), (16.5, 108), (15.5, 124), (8.5, 132.5), (-8.5, 132.5), (-15.5, 124),
            (-16.5, 108)]
    fist_sh = [(sh * 2, 92), (sh * 20, 92), (sh * 20, 136), (sh * 0, 136), (sh * 5, 122), (sh * 1, 110)]
    fist_hl = [(-sh * 13, 100), (-sh * 8, 99), (-sh * 9, 113), (-sh * 13.5, 112)]
    fi = part(P(fist), SKIN, [(P(fist_sh), SKIN_SH), (P(fist_hl), SKIN_HL)], sw=4.5)
    for kx in (-8, -1.5, 5):
        fi += line(PL([(kx, 119), (kx + .3, 131.5)]), sw=1.5)
    fi += line(PL([(-13, 116.5), (12, 117)]), sw=1.4)
    if thumb:
        th = [(3.5, 99), (15.5, 102), (18, 116.5), (10.5, 119), (5, 110)]
        fi += part(P(th), SKIN, [(P(fist_sh), SKIN_SH)] if sh > 0 else [], sw=2.6)
    fo += g(fi, "translate(0,96) scale(1.2) translate(0,-96)")
    fo += line(PL([(-12.5, 96.5), (12.5, 96.5)]), sw=1.3)
    # upper arm (jacket sleeve)
    ua = [(-27, 6), (-21, -8), (-6, -14), (11, -12), (22, -1), (24, 40), (20.5, 90), (20, 124), (-20, 124),
          (-22.5, 90), (-30, 40)]
    if side_view:
        ua = [(-26, 4), (-18, -11), (-4, -15), (10, -14), (22, -4), (26, 38), (21.5, 90), (20, 124),
              (-20, 124), (-21.5, 90), (-27, 38)]
    # form shadow with a broken edge (deltoid / biceps), shadow under the deltoid, elbow fold
    ua_sh = [(sh * 2, -24), (sh * 32, -24), (sh * 32, 134), (-sh * 3, 134), (sh * 5, 102), (sh * 12, 76),
             (sh * 4, 56), (sh * 13, 36), (sh * 8, 8)]
    ua_dl = [(-sh * 31, 38), (-sh * 10, 47), (sh * 6, 41), (-sh * 9, 56), (-sh * 28, 50)]
    ua_fd = [(-sh * 22, 86), (sh * 0, 96), (-sh * 14, 103)]
    ua_hl = [(-sh * 25, 12), (-sh * 18, -4), (-sh * 6, -10), (-sh * 12, 6), (-sh * 17, 30), (-sh * 27, 34)]
    ua_h2 = [(-sh * 20, 60), (-sh * 15, 58), (-sh * 14, 80), (-sh * 19, 82)]
    up = part(P(ua), NAVY, [(P(ua_sh), NAVY_SH), (P(ua_dl), NAVY_SH), (P(ua_fd), NAVY_SH),
                            (P(ua_hl), NAVY_HL), (P(ua_h2), NAVY_HL)], sw=4.5)
    up += line(PL([(-sh * 4, 84), (sh * 12, 96)]), sw=1.5)
    up += line(PL([(-sh * 29, 38), (-sh * 10, 47), (sh * 4, 42)]), sw=1.4)
    # rolled cuff
    cuff = [(-23.5, 106), (23.5, 106), (24.5, 132), (-24.5, 132)]
    up += part(P(cuff), NAVY, [(P([(sh * 4, 104), (sh * 28, 104), (sh * 28, 134), (sh * 1, 134), (sh * 6, 120)]), NAVY_SH),
                               (P([(-sh * 21, 109), (-sh * 7, 109), (-sh * 7, 114), (-sh * 21, 114)]), NAVY_HL)],
               sw=4.2)
    up += line(PL([(-23.5, 119.5), (24, 119.5)]), sw=1.6)
    return g(g(fo, f"translate(0,124) rotate({fore})") + up, f"rotate({upper})")


def leg(sh_outer=False, pocket=False, back=False):
    """Viewer-left leg in body coords (mirror for the other one)."""
    L = [(-76, 338), (-80, 420), (-76, 520), (-74, 600), (-69, 664), (-62, 692), (-16, 692), (-11, 664),
         (-10, 600), (-12, 520), (-5, 430), (-1.5, 392), (-1.5, 338)]
    # cylinder shading: form shadow with a zig-zag edge (cloth breaking at knee and ankle)
    if sh_outer:
        shade = [(-84, 338), (-84, 700), (-38, 700), (-45, 656), (-55, 618), (-46, 572), (-58, 532),
                 (-47, 502), (-60, 444), (-53, 338)]
        lights = [[(-13, 404), (-7, 440), (-15, 500), (-23, 498), (-18, 440)],
                  [(-34, 506), (-18, 502), (-17, 536), (-30, 540), (-38, 516)],
                  [(-15, 560), (-13, 636), (-21, 646), (-23, 560)]]
    else:
        shade = [(-24, 380), (2, 380), (2, 700), (-40, 700), (-32, 656), (-22, 618), (-32, 572), (-20, 532),
                 (-34, 502), (-22, 444)]
        lights = [[(-68, 368), (-58, 364), (-53, 468), (-59, 500), (-68, 474)],
                  [(-62, 508), (-40, 502), (-36, 512), (-44, 540), (-60, 536)],
                  [(-64, 560), (-56, 556), (-52, 636), (-60, 646)]]
    folds = [[(-74, 510), (-46, 523), (-63, 535)], [(-12, 512), (-37, 525), (-20, 536)],
             [(-71, 640), (-44, 661), (-65, 670)], [(-11, 636), (-37, 655), (-16, 666)]]
    o = part(P(L), NAVY, [(P(shade), NAVY_SH)] + [(P(f), NAVY_SH) for f in folds]
             + [(P(h), NAVY_HL) for h in lights], sw=4.5)
    o += line(PL([(-73, 511), (-47, 523)]), sw=1.6)
    o += line(PL([(-13, 513), (-36, 525)]), sw=1.6)
    o += line(PL([(-70, 641), (-45, 661)]), sw=1.6)
    o += line(PL([(-12, 637), (-36, 655)]), sw=1.6)
    o += line(PL([(-64, 674), (-50, 682)]), sw=1.4)
    if pocket:
        pk = [(-77.5, 444), (-50, 444), (-49, 496), (-75, 496)]
        o += part(P(pk), NAVY, [(P([(-58, 440), (-44, 440), (-44, 500), (-56, 500)]), NAVY_SH)], sw=2.6)
        fl = [(-79, 438), (-48, 438), (-48, 455), (-63, 459), (-78, 455)]
        o += part(P(fl), NAVY, [(P([(-70, 440), (-56, 440), (-58, 446), (-70, 446)]), NAVY_HL)], sw=2.6)
        o += f'<circle cx="-63" cy="451" r="2" fill="{METAL}" stroke="{INK}" stroke-width="1"/>'
    return o


def boot(sh_outer=False, back=False):
    b = [(-65, 683), (-15, 683), (-12, 728), (-9, 746), (-9, 760), (-75, 760), (-75, 744), (-67, 722)]
    if sh_outer:
        shade = [(-80, 680), (-52, 680), (-54, 730), (-58, 765), (-80, 765)]
    else:
        shade = [(-30, 680), (-5, 680), (-5, 765), (-34, 765), (-30, 730)]
    hl = [(-58, 726), (-36, 722), (-32, 732), (-58, 738)]
    o = part(P(b), BOOT, [(P(shade), BOOT_SH), (P(hl), BOOT_HL),
                          (P([(-80, 750), (0, 750), (0, 765), (-80, 765)]), "#07070B")], sw=4.5)
    o += line(PL([(-66, 697), (-14.5, 697)]), sw=1.8)           # cuff
    if back:
        o += line(PL([(-42, 698), (-42, 749)]), sw=1.5)
        o += line(PL([(-58, 740), (-26, 740)]), sw=1.4)
    else:
        o += line("M -73,743 Q -42,728 -10,743", sw=1.7)        # toe cap
        for yy in (704, 712, 720):
            o += line(PL([(-48, yy), (-32, yy)]), sw=1.4, stroke=BOOT_HL)
    o += line(PL([(-75, 750), (-9, 750)]), sw=1.6, stroke="#3A3C4C")
    return o


def torso_front():
    o = ""
    T = [(-22, 122), (-60, 131), (-99, 146), (-97, 190), (-85, 250), (-71, 300), (-69, 314), (69, 314),
         (71, 300), (85, 250), (97, 190), (99, 146), (60, 131), (22, 122)]
    shades = [
        # form shadow away from the light; its edge follows pec, ribs and waist
        (P([(58, 128), (102, 144), (100, 192), (86, 252), (72, 302), (70, 318), (28, 318), (40, 298), (52, 272),
            (46, 250), (62, 238), (72, 214), (63, 192), (70, 162)]), NAVY_SH),
        ("M -78,212 Q -52,241 -8,229 L -8,243 Q -48,256 -80,227 Z", NAVY_SH),      # under the pecs
        ("M 8,229 Q 40,241 62,222 L 60,239 Q 38,254 8,243 Z", NAVY_SH),
        (P([(7, 166), (15, 172), (13, 313), (7, 313)]), NAVY_SH),                    # zipper trough
        (P([(-33, 168), (-1, 161), (-4, 174), (-30, 182)]), NAVY_SH),                # collar cast shadow
        (P([(1, 161), (33, 168), (30, 182), (4, 174)]), NAVY_SH),
        (P([(-67, 302), (-34, 285), (-42, 309)]), NAVY_SH),                          # cloth bunching at the belt
        (P([(-27, 313), (-6, 293), (-9, 313)]), NAVY_SH),
        (P([(-100, 188), (-88, 190), (-80, 246), (-88, 254)]), NAVY_SH),             # arm cast shadow
        (P([(-92, 150), (-62, 137), (-42, 142), (-70, 160), (-80, 196), (-92, 184)]), NAVY_HL),
        (P([(-58, 258), (-50, 258), (-43, 300), (-52, 300)]), NAVY_HL),
        (P([(16, 180), (34, 175), (38, 184), (18, 190)]), NAVY_HL),
    ]
    o += part(P(T), NAVY, shades, sw=4.5)
    # zipper placket
    o += line(PL([(0, 160), (0, 313)]), sw=2.2)
    o += line(PL([(7, 164), (7, 313)]), sw=1.3)
    # folds
    o += line(PL([(-70, 292), (-44, 300)]), sw=1.5)
    o += line(PL([(70, 288), (46, 298)]), sw=1.5)
    o += line(PL([(-84, 206), (-72, 222)]), sw=1.5)
    o += line(PL([(84, 206), (72, 222)]), sw=1.5)
    o += line(PL([(-30, 276), (-12, 284)]), sw=1.3)
    # undershirt + collar
    o += part(P([(-14, 124), (14, 124), (0, 160)]), SHIRT, [(P([(0, 120), (18, 120), (2, 162)]), SHIRT_SH)], sw=2.4)
    lap = [(-23, 119), (-1, 161), (-31, 168), (-44, 134)]
    o += part(P(lap), NAVY, [(P([(-40, 134), (-24, 124), (-10, 150), (-30, 160)]), NAVY_HL)], sw=4.0)
    o += part(P(mx(lap)), NAVY, [(P(mx(lap)), NAVY_SH)], sw=4.0)
    # chest pocket on HIS right (viewer-left)
    pk = [(-72, 194), (-34, 194), (-35, 236), (-70, 236)]
    o += part(P(pk), NAVY, sw=2.4)
    fl = [(-74, 190), (-32, 190), (-32, 204), (-53, 211), (-74, 204)]
    o += part(P(fl), NAVY, [(P([(-70, 192), (-50, 192), (-52, 197), (-70, 197)]), NAVY_HL)], sw=2.6)
    o += f'<circle cx="-53" cy="203" r="2.2" fill="{METAL}" stroke="{INK}" stroke-width="1"/>'
    # THE star -- on HIS left chest (viewer-right)
    o += star(52, 198, 13.5)
    return o


def torso_back():
    o = ""
    T = [(-22, 122), (-60, 131), (-99, 146), (-97, 190), (-85, 250), (-71, 300), (-69, 314), (69, 314),
         (71, 300), (85, 250), (97, 190), (99, 146), (60, 131), (22, 122)]
    shades = [
        (P([(58, 128), (102, 144), (100, 192), (86, 252), (72, 302), (70, 318), (28, 318), (40, 298), (52, 272),
            (46, 250), (58, 232), (64, 206), (58, 188), (70, 162)]), NAVY_SH),
        (P([(-92, 150), (-62, 137), (-42, 142), (-70, 160), (-80, 196), (-92, 184)]), NAVY_HL),
        ("M -74,196 Q -44,204 -30,252 Q -50,238 -76,236 Z", NAVY_SH),               # shoulder blade
        ("M 30,252 Q 40,212 60,200 L 58,236 Q 44,238 30,252 Z", NAVY_SH),
        (P([(-52, 176), (-8, 184), (-8, 193), (-48, 187)]), NAVY_SH),
        (P([(8, 184), (52, 176), (50, 187), (8, 193)]), NAVY_SH),
        (P([(-7, 196), (0, 196), (0, 312), (-11, 312)]), NAVY_SH),                   # spine
        (P([(-67, 302), (-34, 285), (-42, 309)]), NAVY_SH),
        (P([(-100, 188), (-88, 190), (-80, 246), (-88, 254)]), NAVY_SH),
        (P([(-58, 250), (-50, 250), (-44, 292), (-53, 292)]), NAVY_HL),
    ]
    o += part(P(T), NAVY, shades, sw=4.5)
    o += line("M -96,170 Q 0,190 96,170", sw=2.0)            # yoke seam
    o += line(PL([(0, 181), (0, 313)]), sw=1.6)               # centre seam
    o += line(PL([(-70, 292), (-44, 300)]), sw=1.5)
    o += line(PL([(70, 288), (46, 298)]), sw=1.5)
    o += line(PL([(-40, 236), (-22, 246)]), sw=1.3)
    o += line(PL([(40, 236), (22, 246)]), sw=1.3)
    col = [(-27, 114), (27, 114), (31, 134), (0, 140), (-31, 134)]
    o += part(P(col), NAVY, [(P([(4, 110), (34, 110), (34, 142), (2, 142)]), NAVY_SH)], sw=4.0)
    return o


def belt(back=False):
    o = part(P([(-70, 312), (70, 312), (71, 331), (-71, 331)]), BELT,
             [(P([(-66, 314), (20, 314), (20, 318), (-66, 318)]), "#34364A")], sw=4.0)
    for bx in (-46, 46) if not back else (-46, 0, 46):
        o += part(P([(bx - 4, 309), (bx + 4, 309), (bx + 4, 334), (bx - 4, 334)]), NAVY, sw=2.2)
    if not back:
        o += part(P([(-14, 309), (14, 309), (14, 334), (-14, 334)]), METAL,
                  [(P([(0, 300), (20, 300), (20, 340), (-6, 340)]), METAL_SH)], sw=2.8)
        o += f'<rect x="-7" y="316" width="14" height="11" fill="{BELT}" stroke="{INK}" stroke-width="1.4"/>'
    return o


def pelvis(back=False):
    d = P([(-72, 328), (72, 328), (76, 372), (40, 394), (0, 398), (-40, 394), (-76, 372)])
    o = f'<path d="{d}" fill="{NAVY}"/>'
    cid = uid()
    o += f'<clipPath id="{cid}"><path d="{d}"/></clipPath><g clip-path="url(#{cid})">'
    o += f'<path d="{P([(44, 326), (80, 326), (80, 400), (52, 400)])}" fill="{NAVY_SH}"/>'
    o += "</g>"
    o += line(PL([(-72, 328), (-76, 372)]), sw=4.5)
    o += line(PL([(72, 328), (76, 372)]), sw=4.5)
    if back:
        o += line(PL([(0, 332), (0, 392)]), sw=1.8)
        for s in (-1, 1):
            pk = [(s * 20, 342), (s * 54, 340), (s * 56, 374), (s * 38, 382), (s * 20, 376)]
            o += line(P(pk), sw=1.8)
    else:
        o += line(PL([(4, 332), (5, 372), (1, 392)]), sw=1.8)
        o += line(PL([(-3, 394), (-30, 380)]), sw=1.5)
        o += line(PL([(4, 394), (30, 380)]), sw=1.5)
        o += line(PL([(-66, 338), (-48, 350)]), sw=1.4)
        o += line(PL([(66, 338), (50, 348)]), sw=1.4)
    return o


def neck(back=False):
    n = [(-18, 96), (18, 96), (21, 134), (-21, 134)]
    sh = [(P([(-22, 94), (24, 94), (24, 138), (4, 138), (7, 124), (-9, 117), (-22, 113)]), SKIN_SH)]
    if back:
        sh = [(P([(4, 94), (24, 94), (24, 138), (2, 138)]), SKIN_SH)]
    o = part(P(n), SKIN, sh, sw=4.2)
    if back:
        o += line(PL([(0, 104), (0, 131)]), sw=1.2)
    else:                                   # neck muscles running to the pit of the throat
        o += line(PL([(-15, 101), (-5, 131)]), sw=1.4)
        o += line(PL([(15, 101), (5, 131)]), sw=1.4)
    return o


# --------------------------------------------------------------------------
# FULL FIGURES
# --------------------------------------------------------------------------
HIP = (-38, 346)
ANK = (-39, 690)
SHO = (-92, 157)


def figure_parts(expr="neutral", back=False, powered=False, spread=0, arm_up=8, arm_fore=-4,
                 arm_l=None, arm_r=None, mid=""):
    """The front / back figure as three layers: leg_l, leg_r (viewer-left / -right) and upper.
    Feet stand on y=760. arm_l / arm_r: optional (upper, fore, thumb) per arm.
    mid: extra artwork (e.g. a prop) drawn behind the arms, in front of the body."""
    drop = (760 - HIP[1]) * (1 - math.cos(math.radians(spread)))

    def wrap(c):
        return g(c, f"translate(0,{drop:.1f})")

    def one_leg(mirrored):
        # which leg carries the cargo pocket: HIS right thigh.
        has_pocket = (not mirrored) if not back else mirrored
        sh_outer = mirrored            # light from top-left -> shadow on viewer-right side of each leg
        lg = leg(sh_outer=sh_outer, pocket=has_pocket, back=back)
        bt = g(boot(sh_outer=sh_outer, back=back), f"rotate({-spread} {ANK[0]} {ANK[1]})")
        inner = g(lg + bt, f"rotate({spread} {HIP[0]} {HIP[1]})")
        return g(inner, "scale(-1,1)") if mirrored else inner

    o = pelvis(back)
    o += neck(back)
    o += torso_back() if back else torso_front()
    o += belt(back)
    lu, lf, lt = arm_l or (arm_up, arm_fore, not back)
    ru, rf, rt = arm_r or (arm_up, arm_fore, not back)
    o += mid
    o += g(arm(sh=1, upper=lu, fore=lf, thumb=lt), f"translate({SHO[0]},{SHO[1]})")
    o += g(arm(sh=-1, upper=ru, fore=rf, thumb=rt),
           f"translate({-SHO[0]},{SHO[1]}) scale(-1,1)")
    hd = head_back() if back else head_front(expr, powered)
    o += g(hd, f"translate(0,110) scale({HEAD_S}) translate(0,-110)")
    return {"leg_l": wrap(one_leg(False)), "leg_r": wrap(one_leg(True)), "upper": wrap(o), "drop": drop}


def figure_front(**kw):
    """Front / back figure in one piece (see figure_parts for the arguments)."""
    p = figure_parts(**kw)
    return p["leg_l"] + p["leg_r"] + p["upper"]


def figure_side():
    o = ""
    # far leg (darker, slightly forward)
    leg_s = [(-35, 330), (-44, 380), (-36, 450), (-30, 530), (-35, 604), (-26, 692), (22, 692), (24, 604),
             (33, 530), (43, 440), (41, 330)]
    boot_s = [(-27, 683), (21, 683), (25, 716), (58, 736), (64, 748), (64, 760), (-29, 760), (-29, 740)]
    far_leg = [(-10, 345), (-10, 530), (-20, 604), (-20, 692), (22, 692), (24, 604), (33, 530), (41, 440),
               (30, 345)]
    far = part(P(far_leg), NAVY_SH, sw=4.5) + part(P(boot_s), BOOT_SH, sw=4.5)
    o += g(far, "translate(13,0)")
    # near leg
    shades = [(P([(8, 330), (44, 330), (44, 440), (34, 530), (26, 604), (24, 700), (6, 700), (10, 604),
                  (16, 530), (22, 440)]), NAVY_SH),
              (P([(-34, 360), (-26, 360), (-20, 450), (-18, 520), (-24, 520), (-28, 450)]), NAVY_HL)]
    o += part(P(leg_s), NAVY, shades, sw=4.5)
    o += line(PL([(29, 524), (12, 532)]), sw=1.6)
    o += line(PL([(-27, 536), (-12, 528)]), sw=1.6)
    o += line(PL([(22, 650), (2, 664)]), sw=1.6)
    o += line(PL([(-30, 646), (-12, 660)]), sw=1.5)
    # cargo pocket is on HIS right thigh -> not visible from his left side
    o += part(P(boot_s), BOOT, [(P([(6, 680), (70, 680), (70, 765), (0, 765), (8, 720)]), BOOT_SH),
                                (P([(-22, 704), (-10, 704), (-10, 738), (-22, 738)]), BOOT_HL),
                                (P([(-34, 750), (70, 750), (70, 765), (-34, 765)]), "#07070B")], sw=4.5)
    o += line(PL([(-27.5, 697), (22, 697)]), sw=1.8)
    o += line(PL([(-29, 750), (64, 750)]), sw=1.6, stroke="#3A3C4C")
    o += line("M 28,722 Q 34,740 30,749", sw=1.6)
    for yy in (704, 712, 720):
        o += line(PL([(12, yy), (22, yy + 2)]), sw=1.4, stroke=BOOT_HL)
    # neck
    nk = [(-23, 90), (9, 102), (13, 136), (-27, 136)]
    o += part(P(nk), SKIN, [(P([(-6, 88), (16, 96), (16, 140), (-2, 140), (0, 116)]), SKIN_SH)], sw=4.2)
    # torso
    T = [(-15, 120), (-36, 140), (-44, 196), (-39, 258), (-34, 314), (39, 314), (43, 268), (57, 204),
         (51, 152), (24, 124)]
    shades = [(P([(26, 120), (60, 150), (62, 206), (48, 270), (44, 318), (16, 318), (22, 270), (32, 228),
                  (58, 224), (38, 208), (32, 160)]), NAVY_SH),
              (P([(-36, 144), (-22, 132), (-18, 150), (-30, 200), (-40, 196)]), NAVY_HL)]
    o += part(P(T), NAVY, shades, sw=4.5)
    o += line(PL([(-38, 262), (-22, 272)]), sw=1.5)
    o += line(PL([(38, 280), (22, 290)]), sw=1.5)
    o += line(PL([(50, 222), (34, 230)]), sw=1.5)
    # star on HIS left chest -- seen edge-on, strongly foreshortened
    o += star(47.5, 196, 13.5, sx=0.36, sw=1.8)
    # collar
    col = [(-19, 112), (16, 118), (33, 150), (14, 156), (-6, 132), (-24, 130)]
    o += part(P(col), NAVY, [(P([(8, 116), (36, 150), (14, 160), (2, 132)]), NAVY_SH)], sw=4.0)
    o += part(P([(14, 122), (24, 126), (27, 146), (20, 150)]), SHIRT, sw=2.0)
    # belt
    o += part(P([(-35, 312), (40, 312), (41, 331), (-36, 331)]), BELT,
              [(P([(-30, 314), (10, 314), (10, 318), (-30, 318)]), "#34364A")], sw=4.0)
    o += part(P([(-6, 309), (2, 309), (2, 334), (-6, 334)]), NAVY, sw=2.2)
    o += part(P([(33, 309), (43, 309), (43, 334), (33, 334)]), METAL, [(P([(38, 300), (46, 300), (46, 340), (38, 340)]), METAL_SH)], sw=2.6)
    # near arm (his left)
    o += g(arm(sh=1, upper=3, fore=-12, thumb=True, side_view=True), "translate(3,157)")
    o += g(head_side(), f"translate(-2,110) scale({HEAD_S}) translate(0,-110)")
    return o


# --------------------------------------------------------------------------
# POWER-UP FX
# --------------------------------------------------------------------------
def flame(seed, W=255, top=-250, bottom=800, n=8, k=1.0):
    rnd = random.Random(seed)
    H = bottom - top

    def env(t):
        t = max(0.0, min(1.0, t))
        return W * k * (1 - t ** 2.3) * (0.74 + 0.26 * math.sin(math.pi * t * 0.9 + 0.3))

    def yy(t):
        return bottom - t * H

    def side(sgn):
        segs = []
        for i in range(n):
            t0 = i / n
            t1 = (i + 1) / n
            jx = rnd.uniform(1.10, 1.32)
            jt = rnd.uniform(1.25, 1.75)
            v0 = (sgn * env(t0) * 0.80, yy(t0))
            tip = (sgn * (env(t0 + 0.4 / n) * jx + 14), yy(t0 + jt / n))
            v1 = (sgn * env(t1) * 0.80, yy(t1))
            c1 = (sgn * (env(t0 + 0.1 / n) * (jx + 0.10) + 18), yy(t0 + 0.35 / n))
            c2 = (sgn * env(t1) * 0.86, yy(t1 + 0.25 / n) + 18)
            segs.append((v0, c1, tip, c2, v1))
        return segs

    left = side(-1)
    right = side(+1)
    d = f"M 0,{bottom} L {left[0][0][0]:.1f},{bottom}"
    for v0, c1, tip, c2, v1 in left:
        d += f" Q {c1[0]:.1f},{c1[1]:.1f} {tip[0]:.1f},{tip[1]:.1f} Q {c2[0]:.1f},{c2[1]:.1f} {v1[0]:.1f},{v1[1]:.1f}"
    d += f" Q -22,{top + 40} 6,{top - 46*k} Q 14,{top + 30} {right[-1][4][0]:.1f},{right[-1][4][1]:.1f}"
    for v0, c1, tip, c2, v1 in reversed(right):
        d += f" Q {c2[0]:.1f},{c2[1]:.1f} {tip[0]:.1f},{tip[1]:.1f} Q {c1[0]:.1f},{c1[1]:.1f} {v0[0]:.1f},{v0[1]:.1f}"
    d += " Z"
    return d


def bolt(x, y, L, ang, seed, w=5):
    rnd = random.Random(seed)
    pts = [(0.0, 0.0)]
    n = 5
    for i in range(1, n + 1):
        pts.append((rnd.uniform(-L * 0.11, L * 0.11) if i < n else 0, -L * i / n))
    d = PL(pts)
    return g(line(d, sw=w + 4.5, stroke=STAR_DK) + line(d, sw=w, stroke="#FFFFFF"),
             f"translate({x},{y}) rotate({ang})")


def aura_back():
    o = '<ellipse cx="0" cy="770" rx="300" ry="34" fill="url(#gGround)"/>'
    o += f'<path d="{flame(7, k=1.0)}" fill="url(#gAura1)" stroke="{STAR}" stroke-width="3" stroke-linejoin="round" opacity="0.95"/>'
    o += f'<path d="{flame(21, k=0.80, top=-200, n=7)}" fill="url(#gAura2)" stroke="#9FE1FF" stroke-width="2.2" stroke-linejoin="round"/>'
    o += f'<path d="{flame(33, k=0.58, top=-140, n=6)}" fill="url(#gAura3)"/>'
    # rising energy streaks
    rnd = random.Random(5)
    for i in range(26):
        x = rnd.uniform(-225, 225)
        y = rnd.uniform(-80, 720)
        ln = rnd.uniform(40, 130)
        o += line(PL([(x, y), (x + rnd.uniform(-4, 4), y - ln)]), sw=rnd.uniform(2.2, 5), stroke="#FFFFFF",
                  extra=f'opacity="{rnd.uniform(0.55, 0.95):.2f}"')
    # ground cracks
    for a, ln in ((-165, 150), (-150, 210), (-25, 200), (-12, 150), (-178, 250), (2, 260)):
        r = math.radians(a)
        x1, y1 = 40 * math.cos(r), 772 + 6 * math.sin(r)
        x2, y2 = (40 + ln) * math.cos(r), 772 + (40 + ln) * 0.13 * math.sin(r) + 8
        xm, ym = (x1 + x2) / 2, (y1 + y2) / 2 - 7
        o += line(PL([(x1, y1), (xm, ym), (x2, y2)]), sw=3.2)
    return o


def aura_front():
    o = ""
    # floating rubble
    rnd = random.Random(11)
    spots = [(-205, 610, 15), (-172, 470, 9), (-232, 330, 11), (196, 640, 13), (226, 500, 9), (178, 372, 12),
             (-150, 705, 10), (150, 716, 8), (-196, 200, 7), (214, 232, 8)]
    for x, y, r in spots:
        pts = []
        k = rnd.randint(5, 6)
        for i in range(k):
            a = 2 * math.pi * i / k + rnd.uniform(-0.3, 0.3)
            rr = r * rnd.uniform(0.7, 1.2)
            pts.append((x + rr * math.cos(a), y + rr * math.sin(a)))
        o += part(P(pts), "#8D93A6", [(P([(x, y - 2 * r), (x + 2 * r, y - 2 * r), (x + 2 * r, y + 2 * r), (x + r * .2, y + 2 * r)]), "#555B70")], sw=2.6)
        o += line(PL([(x - r * .3, y + r * 1.5), (x - r * .3, y + r * 3.2)]), sw=1.6, stroke=STAR_DK)
        o += line(PL([(x + r * .5, y + r * 1.7), (x + r * .5, y + r * 2.6)]), sw=1.4, stroke=STAR_DK)
    # lightning
    o += bolt(-150, 300, 120, -28, 3)
    o += bolt(158, 560, 110, 24, 4)
    o += bolt(-128, 640, 90, -62, 6, w=4)
    o += bolt(132, 190, 96, 38, 8, w=4)
    o += bolt(60, -20, 70, 12, 9, w=3.5)
    # sparkles
    for x, y, r in ((-120, 90, 13), (118, 420, 11), (-186, 520, 9), (92, 60, 9), (184, 300, 8)):
        d = P(star_pts(x, y, r, r * 0.22, rot=-90, n=4))
        o += f'<path d="{d}" fill="#FFFFFF" stroke="{STAR_DK}" stroke-width="1.6" stroke-linejoin="round"/>'
    return o


# --------------------------------------------------------------------------
# SHEET
# --------------------------------------------------------------------------
W, H = 3400, 2400


def inked(content, tf, glow=False):
    """Apply thick silhouette contour + hand-drawn wobble (+ optional aura rim glow)."""
    f = "url(#inkGlow)" if glow else "url(#ink)"
    return g(g(content, tf), "", f'filter="{f}"')


def label(x, y, text, size=62, fill=INK, anchor="middle", extra=""):
    return (f'<text x="{x}" y="{y}" font-family="Bangers, Impact, \'Arial Black\', sans-serif" '
            f'font-size="{size}" fill="{fill}" text-anchor="{anchor}" letter-spacing="3" {extra}>{text}</text>')


def small(x, y, text, size=30, fill="#3A3D4D", anchor="start", weight="700"):
    return (f'<text x="{x}" y="{y}" font-family="\'DejaVu Sans\', \'Helvetica Neue\', Arial, sans-serif" '
            f'font-size="{size}" font-weight="{weight}" fill="{fill}" text-anchor="{anchor}">{text}</text>')


def tag(cx, y, text, w=None, size=54):
    w = w or (len(text) * size * 0.5 + 70)
    o = f'<path d="{P([(cx - w/2 + 14, y - 50), (cx + w/2 + 14, y - 50), (cx + w/2 - 14, y + 18), (cx - w/2 - 14, y + 18)])}" fill="{INK}"/>'
    o += label(cx, y, text, size=size, fill="#FFFFFF")
    return o


def bust(expr, powered=False):
    """Head + shoulders for expression panels: the SAME parts as the full figure, cropped by the panel."""
    o = neck() + torso_front()
    o += g(arm(sh=1, upper=8, fore=-4), f"translate({SHO[0]},{SHO[1]})")
    o += g(arm(sh=-1, upper=8, fore=-4), f"translate({-SHO[0]},{SHO[1]}) scale(-1,1)")
    o += g(head_front(expr, powered), f"translate(0,110) scale({HEAD_S}) translate(0,-110)")
    return o


def panel(x, y, w, h, expr, title, fx=""):
    cid = uid()
    o = f'<clipPath id="{cid}"><rect x="{x}" y="{y}" width="{w}" height="{h}"/></clipPath>'
    o += f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="#FFFFFF"/>'
    s = 2.6
    cx = x + w / 2
    global SWK
    inner = fx
    SWK = 0.62
    inner += inked(bust(expr), f"translate({cx},{y + 104}) scale({s})")
    SWK = 1.0
    o += f'<g clip-path="url(#{cid})">{inner}</g>'
    o += f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="none" stroke="{INK}" stroke-width="9" stroke-linejoin="miter"/>'
    o += tag(cx, y + h + 62, title, size=50)
    return o


def focus_lines(cx, cy, r0, r1, n, seed, color="#C7CCD8", wmax=9):
    rnd = random.Random(seed)
    o = ""
    for i in range(n):
        a = 2 * math.pi * i / n + rnd.uniform(-0.05, 0.05)
        ra = r0 * rnd.uniform(0.9, 1.25)
        w = rnd.uniform(2, wmax) / ra
        p1 = (cx + ra * math.cos(a), cy + ra * math.sin(a))
        p2 = (cx + r1 * math.cos(a - w), cy + r1 * math.sin(a - w))
        p3 = (cx + r1 * math.cos(a + w), cy + r1 * math.sin(a + w))
        o += f'<path d="{P([p1, p2, p3])}" fill="{color}"/>'
    return o


def svg_defs(font_css=""):
    return f"""<defs><style>{font_css}</style>
<filter id="ink" x="-15%" y="-10%" width="130%" height="120%" color-interpolation-filters="sRGB">
  <feMorphology in="SourceAlpha" operator="dilate" radius="2.6" result="d"/>
  <feFlood flood-color="{INK}"/><feComposite in2="d" operator="in" result="sil"/>
  <feMerge result="m"><feMergeNode in="sil"/><feMergeNode in="SourceGraphic"/></feMerge>
  <feTurbulence type="fractalNoise" baseFrequency="0.018" numOctaves="2" seed="4" result="n"/>
  <feDisplacementMap in="m" in2="n" scale="5" xChannelSelector="R" yChannelSelector="G"/>
</filter>
<filter id="inkGlow" x="-40%" y="-20%" width="180%" height="140%" color-interpolation-filters="sRGB">
  <feMorphology in="SourceAlpha" operator="dilate" radius="2.6" result="d"/>
  <feFlood flood-color="{INK}"/><feComposite in2="d" operator="in" result="sil"/>
  <feMerge result="m"><feMergeNode in="sil"/><feMergeNode in="SourceGraphic"/></feMerge>
  <feTurbulence type="fractalNoise" baseFrequency="0.018" numOctaves="2" seed="4" result="n"/>
  <feDisplacementMap in="m" in2="n" scale="5" xChannelSelector="R" yChannelSelector="G" result="w"/>
  <feMorphology in="w" operator="dilate" radius="7" result="d2"/>
  <feFlood flood-color="#FFFFFF"/><feComposite in2="d2" operator="in" result="rim"/>
  <feGaussianBlur in="d2" stdDeviation="16" result="b"/>
  <feFlood flood-color="{STAR}"/><feComposite in2="b" operator="in" result="glow"/>
  <feMerge><feMergeNode in="glow"/><feMergeNode in="glow"/><feMergeNode in="rim"/><feMergeNode in="w"/></feMerge>
</filter>
<filter id="wob" x="-10%" y="-10%" width="120%" height="120%">
  <feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="2" seed="9" result="n"/>
  <feDisplacementMap in="SourceGraphic" in2="n" scale="10" xChannelSelector="R" yChannelSelector="G"/>
</filter>
<linearGradient id="gAura1" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="{STAR}" stop-opacity="0.95"/><stop offset="0.6" stop-color="{STAR}" stop-opacity="0.70"/>
  <stop offset="1" stop-color="{STAR}" stop-opacity="0.30"/></linearGradient>
<linearGradient id="gAura2" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="#A9E5FF" stop-opacity="0.98"/><stop offset="1" stop-color="#A9E5FF" stop-opacity="0.55"/></linearGradient>
<linearGradient id="gAura3" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.95"/><stop offset="1" stop-color="#E4F7FF" stop-opacity="0.75"/></linearGradient>
<radialGradient id="gGround"><stop offset="0" stop-color="{STAR}" stop-opacity="0.75"/>
  <stop offset="1" stop-color="{STAR}" stop-opacity="0"/></radialGradient>
</defs>"""


def build(font_b64=None):
    o = []
    o.append(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">')
    font_css = ""
    if font_b64:
        font_css = ("@font-face{font-family:'Bangers';src:url(data:font/woff2;base64," + font_b64 +
                    ") format('woff2');}")
    o.append(svg_defs(font_css))
    o.append(f'<rect width="{W}" height="{H}" fill="#FFFFFF"/>')

    # ---- header -----------------------------------------------------------
    o.append(f'<path d="{P([(0, 0), (W, 0), (W, 150), (0, 176)])}" fill="{INK}"/>')
    o.append(f'<path d="{P([(0, 176), (W, 150), (W, 164), (0, 192)])}" fill="{STAR}"/>')
    o.append(label(90, 118, "CHARACTER REFERENCE SHEET", size=112, fill="#FFFFFF", anchor="start"))
    o.append(g(star_path_plain(1335, 80, 40), ""))
    o.append(label(W - 90, 84, "ORIGINAL CHARACTER  /  MODEL SHEET 01", size=50, fill=STAR, anchor="end"))
    o.append(label(W - 90, 132, "1990s SHONEN CEL STYLE  -  HAND-INKED LOOK", size=36, fill="#FFFFFF", anchor="end"))

    # ---- turnaround -------------------------------------------------------
    S = 1.2
    top = 345
    ground = top + 760 * S
    xs = {"front": 400, "side": 1010, "back": 1620}
    # proportion guide lines
    guides = [(-24, "CAP"), (110.5, "CHIN"), (146, "SHOULDER"), (322, "WAIST"), (525, "KNEE"), (760, "GROUND")]
    for yv, name in guides:
        gy = top + yv * S
        o.append(f'<line x1="90" y1="{gy}" x2="1990" y2="{gy}" stroke="#C3C8D4" stroke-width="2.5" stroke-dasharray="14 10"/>')
        o.append(small(96, gy - 9, name, size=20, fill="#8A90A2"))
    o.append(f'<line x1="90" y1="{ground}" x2="1990" y2="{ground}" stroke="{INK}" stroke-width="5"/>')
    o.append(inked(figure_front(expr="neutral", spread=2.5), f"translate({xs['front']},{top}) scale({S})"))
    o.append(inked(figure_side(), f"translate({xs['side']},{top}) scale({S})"))
    o.append(inked(figure_front(back=True, spread=2.5), f"translate({xs['back']},{top}) scale({S})"))
    for key, name in (("front", "FRONT"), ("side", "SIDE"), ("back", "BACK")):
        o.append(tag(xs[key], ground + 92, name))

    # ---- powered up -------------------------------------------------------
    px = 2700
    o.append(f'<rect x="2060" y="226" width="1262" height="1092" fill="#F4FBFF" stroke="{INK}" stroke-width="9"/>')
    cid = uid()
    o.append(f'<clipPath id="{cid}"><rect x="2064" y="230" width="1254" height="1084"/></clipPath>')
    pw = g(aura_back(), f"translate({px},{top + 30}) scale({S})", 'filter="url(#wob)"')
    pw += inked(figure_front(expr="shout", powered=True, spread=13, arm_up=30, arm_fore=-42),
                f"translate({px},{top + 30}) scale({S})", glow=True)
    pw += g(aura_front(), f"translate({px},{top + 30}) scale({S})")
    o.append(f'<g clip-path="url(#{cid})">{focus_lines(px, 760, 520, 1100, 70, 2, color="#D5F0FF", wmax=14)}{pw}</g>')
    o.append(f'<rect x="2060" y="226" width="1262" height="1092" fill="none" stroke="{INK}" stroke-width="9"/>')
    o.append(tag(px, ground + 92, "POWERED UP  -  SKY-BLUE AURA", size=54))

    # ---- expressions ------------------------------------------------------
    ey = 1530
    pw_, ph = 500, 680
    xs2 = [90, 640, 1190, 1740]
    o.append(label(90, ey - 34, "EXPRESSIONS", size=72, anchor="start"))
    o.append(f'<path d="{P([(460, ey - 62), (2240, ey - 62), (2240, ey - 52), (460, ey - 52)])}" fill="{INK}"/>')
    fx_shock = focus_lines(xs2[2] + pw_ / 2, ey + 280, 250, 760, 46, 3, color="#DADFEA")
    fx_battle = focus_lines(xs2[3] + pw_ / 2, ey + 285, 235, 760, 60, 5, color="#BFE8FF", wmax=12)
    o.append(panel(xs2[0], ey, pw_, ph, "focused", "FOCUSED"))
    o.append(panel(xs2[1], ey, pw_, ph, "grin", "CONFIDENT GRIN"))
    o.append(panel(xs2[2], ey, pw_, ph, "shocked", "SHOCKED", fx=fx_shock))
    o.append(panel(xs2[3], ey, pw_, ph, "battle", "BATTLE-READY", fx=fx_battle))
    # shocked extras: sweat drops
    sx, sy = xs2[2], ey
    for dx, dy, sc in ((398, 208, 1.0), (88, 262, 0.75)):
        d = f"M 0,-26 C 10,-8 15,2 15,10 A 15,15 0 1 1 -15,10 C -15,2 -10,-8 0,-26 Z"
        o.append(g(f'<path d="{d}" fill="#BFE8FF" stroke="{INK}" stroke-width="4" stroke-linejoin="round"/>'
                   f'<path d="M -7,8 A 8,8 0 0 0 -2,17" fill="none" stroke="#FFFFFF" stroke-width="3.5" stroke-linecap="round"/>',
                   f"translate({sx + dx},{sy + dy}) scale({sc})"))

    # ---- lock-in block: palette + key features ---------------------------
    bx, by = 2310, 1440
    o.append(label(bx, by + 56, "DESIGN LOCK", size=72, anchor="start"))
    o.append(f'<path d="{P([(bx, by + 76), (W - 80, by + 76), (W - 80, by + 86), (bx, by + 86)])}" fill="{INK}"/>')
    sw_ = [("SKIN", SKIN), ("SKIN SHADE", SKIN_SH), ("HAIR", HAIR), ("EYES", EYE), ("UNIFORM NAVY", NAVY),
           ("NAVY SHADE", NAVY_SH), ("NAVY LIGHT", NAVY_HL), ("STAR / AURA", STAR), ("BOOTS", BOOT),
           ("BUCKLE", METAL)]
    for i, (name, col) in enumerate(sw_):
        cx_ = bx + (i % 2) * 505
        cy_ = by + 116 + (i // 2) * 86
        o.append(f'<rect x="{cx_}" y="{cy_}" width="104" height="70" fill="{col}" stroke="{INK}" stroke-width="6"/>')
        o.append(small(cx_ + 124, cy_ + 32, name, size=29, fill=INK))
        o.append(small(cx_ + 124, cy_ + 64, col.upper(), size=25, fill="#5A5F72", weight="400"))
    ny = by + 116 + 5 * 86 + 30
    notes = [
        "Male, mid-20s, athletic V-shape build, ~6 heads tall",
        "Short spiky black hair, blue sheen, bangs under the cap",
        "Sharp narrow eyes, dark brown, thick angular brows",
        "Dark navy work uniform: collared zip jacket, sleeves",
        "   rolled to the elbow, white tee, black belt, steel buckle",
        "Small sky-blue 5-point star on HIS LEFT chest only",
        "Flap pocket on his right chest + right thigh",
        "Plain navy cap, curved brim - no logo. Black work boots",
        "Power-up: sky-blue flame aura, glowing sky-blue eyes",
    ]
    for i, t in enumerate(notes):
        yy_ = ny + i * 41
        if not t.startswith("   "):
            o.append(f'<path d="{P(star_pts(bx + 14, yy_ - 10, 13, 5.5))}" fill="{STAR}" stroke="{INK}" stroke-width="2.4" stroke-linejoin="round"/>')
        o.append(small(bx + 44, yy_, t.strip(), size=27, fill=INK, weight="700" if not t.startswith("   ") else "700"))

    o.append(small(W - 80, H - 26, "Light source: top-left  ·  Thick ink contour  ·  2-tone cel shading  ·  White background",
                   size=22, fill="#8A90A2", anchor="end", weight="400"))
    o.append("</svg>")
    return "\n".join(o)


def star_path_plain(cx, cy, R):
    return (f'<path d="{P(star_pts(cx, cy, R, R * 0.42))}" fill="{STAR}" stroke="#FFFFFF" stroke-width="5" '
            f'stroke-linejoin="round"/>')


if __name__ == "__main__":
    here = Path(__file__).resolve().parent
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else here / "character-reference-sheet.svg"
    font = Path(sys.argv[2]) if len(sys.argv) > 2 else here / "fonts" / "Bangers-Regular.woff2"
    b64 = base64.b64encode(font.read_bytes()).decode() if font.exists() else None
    out.write_text(build(b64), encoding="utf-8")
    print("wrote", out, out.stat().st_size, "bytes")
