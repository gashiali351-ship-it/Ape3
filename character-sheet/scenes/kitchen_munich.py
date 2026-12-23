#!/usr/bin/env python3
"""Scene 01 -- Munich, winter night: mop vs. filthy kitchen, low camera, 9:16.

The character comes straight from ../build.py (same parts, same palette).
Depth is real perspective, not a flat backdrop: the kitchen is drawn through a
low pinhole camera, and the locked figure is placed in the same camera on three
tilted planes (upper body leaning back, one leg stepping toward the lens), so
the near boot looms and the head recedes while face and uniform stay the
model-sheet originals. Rim light, night grade and ink contour are applied to
the assembled figure in screen space.
"""
import math
import random
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
import build as B  # noqa: E402

P, PL, part, line, g = B.P, B.PL, B.part, B.line, B.g

CW, CH = 1440, 2560
# ---- camera -----------------------------------------------------------------
F = 1500.0
CX, CY = 720.0, 1190.0
HC = 0.38                      # camera height (m) -- near the floor
PITCH = math.radians(19)       # looking up
ROLL = math.radians(-3.0)      # slight dutch angle
SP_, CP_ = math.sin(PITCH), math.cos(PITCH)
SR, CR = math.sin(ROLL), math.cos(ROLL)
ROLL_DEG = math.degrees(ROLL)

# ---- figure placement ---------------------------------------------------------
FZ = 1.5                       # distance of the figure plane (m)
FX0 = 0.10                     # figure centre X (m)
FS = 1.86 / 784.0              # metres per figure unit
SPREAD = 10                    # stance
T_UP, T_FRONT, T_BACK = 0.10, 0.27, -0.08   # plane tilts: torso leans back, his left leg steps to the lens
DROP = (760 - B.HIP[1]) * (1 - math.cos(math.radians(SPREAD)))
Y_HIP = FS * (760 - (B.HIP[1] + DROP))

INK2 = "#04060F"
C_CEIL, C_WALL, C_WALL_LO, C_TILE = "#0A1028", "#1A2962", "#152255", "#2E4692"
C_CNT, C_CNT_SH, C_CNT_HL, C_EDGE = "#1F3278", "#111C4A", "#3A5CC0", "#6C97F5"
C_FLA, C_FLB = "#16224F", "#0D1634"
SLIME, SLIME_HL, SLIME_SH = "#1E6E78", "#5FD6E0", "#0F4652"
GRIME = "#1C1535"
PLATE, PLATE_SH = "#C9D8F6", "#7C92CC"
STEEL, STEEL_HL, STEEL_SH = "#36539E", "#9DBBFF", "#182858"
SKYBLUE, SKY_HL, SKY_DK = B.STAR, B.STAR_HL, B.STAR_DK


def cam(X, Y, Z):
    return X, CP_ * (Y - HC) - SP_ * Z, SP_ * (Y - HC) + CP_ * Z


def pr0(X, Y, Z):
    xc, yc, zc = cam(X, Y, Z)
    return CX + F * xc / zc, CY - F * yc / zc


def roll(pt):
    x, y = pt[0] - CX, pt[1] - CY
    return CX + x * CR - y * SR, CY + x * SR + y * CR


def pr(X, Y, Z):
    return roll(pr0(X, Y, Z))


def ppm(X, Y, Z):
    return F / cam(X, Y, Z)[2]


def poly3(pts, fill, sw=4.0, stroke=INK2, extra=""):
    st = f'stroke="{stroke}" stroke-width="{sw}" stroke-linejoin="round"' if sw else ""
    return f'<path d="{P([pr(*p) for p in pts])}" fill="{fill}" {st} {extra}/>'


def line3(pts, sw=3.0, stroke=INK2, extra=""):
    return (f'<path d="{PL([pr(*p) for p in pts])}" fill="none" stroke="{stroke}" stroke-width="{sw}" '
            f'stroke-linecap="round" stroke-linejoin="round" {extra}/>')


def at(X, Y, Z, content, k=1.0, rot=0.0):
    """Billboard: content drawn in centimetres (y down, origin = anchor)."""
    x, y = pr(X, Y, Z)
    s = ppm(X, Y, Z) / 100.0 * k
    return f'<g transform="translate({x:.1f},{y:.1f}) rotate({ROLL_DEG + rot:.2f}) scale({s:.4f})">{content}</g>'


def shp(d, fill, sw=0.8, stroke=INK2, extra=""):
    st = f'stroke="{stroke}" stroke-width="{sw}" stroke-linejoin="round" stroke-linecap="round"' if sw else ""
    return f'<path d="{d}" fill="{fill}" {st} {extra}/>'


def clipped(d, fill, inner, sw=0.8, stroke=INK2):
    cid = B.uid()
    o = f'<clipPath id="{cid}"><path d="{d}"/></clipPath><path d="{d}" fill="{fill}"/>'
    o += f'<g clip-path="url(#{cid})">{inner}</g>'
    if sw:
        o += f'<path d="{d}" fill="none" stroke="{stroke}" stroke-width="{sw}" stroke-linejoin="round"/>'
    return o


def drip2d(x, w, L, fill=SLIME, sw=0.7):
    d = (f"M {x - w / 2:.1f},0 L {x + w / 2:.1f},0 C {x + w / 2:.1f},{L * 0.55:.1f} {x + w * 0.75:.1f},{L * 0.8:.1f} "
         f"{x:.1f},{L:.1f} C {x - w * 0.75:.1f},{L * 0.8:.1f} {x - w / 2:.1f},{L * 0.55:.1f} {x - w / 2:.1f},0 Z")
    o = shp(d, fill, sw)
    o += f'<path d="M {x - w * 0.18:.1f},{L * 0.45:.1f} L {x - w * 0.22:.1f},{L * 0.78:.1f}" stroke="{SLIME_HL}" stroke-width="{max(0.5, w * 0.14):.2f}" stroke-linecap="round" fill="none"/>'
    return o


# ---------------------------------------------------------------------------
# PROPS (centimetre units, origin at base centre, y up = negative)
# ---------------------------------------------------------------------------
def plate_stack(n, seed, lean=0.0, topper="cup"):
    rnd = random.Random(seed)
    o = ""
    y = 0.0
    dx = 0.0
    for i in range(n):
        bowl = rnd.random() < 0.18
        w = rnd.uniform(25, 31) if not bowl else rnd.uniform(18, 22)
        h = 2.7 if not bowl else 7.0
        dx = lean * i + rnd.uniform(-1.8, 1.8)
        foot = 0.30 if not bowl else 0.22
        d = P([(dx - w * foot, y), (dx + w * foot, y), (dx + w / 2, y - h), (dx - w / 2, y - h)])
        inner = (f'<path d="{P([(dx + w * 0.12, y + 1), (dx + w, y + 1), (dx + w, y - h - 1), (dx + w * 0.2, y - h - 1)])}" fill="{PLATE_SH}"/>'
                 f'<path d="{P([(dx - w * 0.42, y - h + 0.5), (dx - w * 0.2, y - h + 0.5), (dx - w * 0.22, y - h + 1.5), (dx - w * 0.38, y - h + 1.5)])}" fill="#FFFFFF"/>')
        o += clipped(d, PLATE, inner, sw=0.75)
        if rnd.random() < 0.34:
            gx = dx + rnd.uniform(-w * 0.42, w * 0.42)
            o += g(drip2d(0, rnd.uniform(2.2, 4.2), rnd.uniform(5, 15)), f"translate({gx:.1f},{y - h + 0.6:.1f})")
        y -= h + 0.35
    if topper == "cup":
        o += clipped(P([(dx - 6, y), (dx + 5, y), (dx + 6.5, y - 9), (dx - 7.5, y - 9)]), PLATE,
                     f'<path d="{P([(dx + 1, y + 1), (dx + 9, y + 1), (dx + 9, y - 10), (dx + 2, y - 10)])}" fill="{PLATE_SH}"/>', sw=0.75)
        o += shp(f"M {dx + 6},{y - 7} q 5,0.5 4.5,3.5 q -0.5,2.5 -4.5,2", "none", 1.0)
        o += shp(PL([(dx - 3, y - 9), (dx - 9, y - 22)]), "none", 1.3, stroke=STEEL_HL)   # fork
        o += shp(PL([(dx - 9, y - 22), (dx - 11.5, y - 27)]), "none", 2.2, stroke=STEEL_HL)
    elif topper == "pan":
        o += shp(P([(dx - 15, y), (dx + 13, y), (dx + 16, y - 5), (dx - 18, y - 5)]), STEEL, 0.8)
        o += shp(P([(dx + 14, y - 4.5), (dx + 40, y - 12), (dx + 41, y - 9.5), (dx + 15, y - 1.5)]), STEEL_SH, 0.8)
        o += g(drip2d(0, 3.5, 9), f"translate({dx - 9:.1f},{y - 1:.1f})")
    return o


def pot(w=34, h=24, seed=1, boil=True):
    rnd = random.Random(seed)
    o = ""
    body = P([(-w / 2 + 1.5, 0), (w / 2 - 1.5, 0), (w / 2, -h), (-w / 2, -h)])
    inner = (f'<path d="{P([(w * 0.14, 2), (w, 2), (w, -h - 2), (w * 0.22, -h - 2)])}" fill="{STEEL_SH}"/>'
             f'<path d="{P([(-w * 0.40, -2), (-w * 0.30, -2), (-w * 0.30, -h + 2), (-w * 0.40, -h + 2)])}" fill="{STEEL_HL}"/>')
    o += shp(P([(-w / 2 - 6, -h + 3), (-w / 2, -h + 3), (-w / 2, -h + 7), (-w / 2 - 6, -h + 7)]), STEEL_SH, 0.8)
    o += shp(P([(w / 2 + 6, -h + 3), (w / 2, -h + 3), (w / 2, -h + 7), (w / 2 + 6, -h + 7)]), STEEL_SH, 0.8)
    o += clipped(body, STEEL, inner, sw=0.85)
    o += shp(P([(-w / 2 - 1.5, -h - 2.6), (w / 2 + 1.5, -h - 2.6), (w / 2 + 1.5, -h), (-w / 2 - 1.5, -h)]), STEEL_HL, 0.8)
    if boil:
        # goo boiling over the rim
        top = f"M {-w / 2 - 2},{-h - 2} Q {-w * 0.3},{-h - 11} {-w * 0.08},{-h - 6} Q {w * 0.12},{-h - 14} {w * 0.3},{-h - 6} Q {w * 0.45},{-h - 9} {w / 2 + 2},{-h - 2} Z"
        o += shp(top, SLIME, 0.8)
        for _ in range(4):
            x = rnd.uniform(-w / 2 + 2, w / 2 - 2)
            o += g(drip2d(0, rnd.uniform(3, 5.5), rnd.uniform(8, h + 6)), f"translate({x:.1f},{-h - 2:.1f})")
        for bx, by, br in ((-w * 0.22, -h - 12, 2.4), (w * 0.2, -h - 15, 1.8), (w * 0.02, -h - 19, 1.3)):
            o += f'<circle cx="{bx:.1f}" cy="{by:.1f}" r="{br}" fill="{SLIME_HL}" stroke="{INK2}" stroke-width="0.6"/>'
    else:
        o += shp(P([(-w / 2 - 3, -h - 4), (w / 2 - 2, -h - 9.5), (w / 2 - 1.2, -h - 7), (-w / 2 - 2.2, -h - 1.5)]), STEEL, 0.8)
        o += f'<circle cx="{-2}" cy="{-h - 9}" r="2.2" fill="{STEEL_SH}" stroke="{INK2}" stroke-width="0.7"/>'
    return o


def bottle(h=30, w=8.5, col="#1B3B6E"):
    d = (f"M {-w / 2},0 L {w / 2},0 L {w / 2},{-h * 0.6} Q {w / 2},{-h * 0.74} {w * 0.2},{-h * 0.8} L {w * 0.2},{-h} "
         f"L {-w * 0.2},{-h} L {-w * 0.2},{-h * 0.8} Q {-w / 2},{-h * 0.74} {-w / 2},{-h * 0.6} Z")
    inner = (f'<rect x="{w * 0.05}" y="{-h - 1}" width="{w}" height="{h + 2}" fill="{INK2}" opacity="0.45"/>'
             f'<rect x="{-w * 0.36}" y="{-h * 0.58}" width="{w * 0.16}" height="{h * 0.48}" fill="{STEEL_HL}"/>')
    return clipped(d, col, inner, sw=0.75)


def trash_bag(seed=3):
    rnd = random.Random(seed)
    d = ("M -44,0 C -60,-8 -58,-44 -40,-58 C -34,-72 -18,-80 -6,-70 C 2,-86 26,-84 30,-66 "
         "C 50,-58 58,-28 48,-8 C 46,-2 40,0 34,0 Z")
    inner = (f'<path d="M 8,-90 C 40,-70 70,-40 60,10 L 20,10 C 34,-20 26,-56 8,-90 Z" fill="#050916"/>'
             f'<path d="M -36,-48 C -30,-58 -20,-64 -12,-64 C -22,-56 -28,-44 -30,-30 Z" fill="{C_CNT_HL}"/>'
             f'<path d="M -6,-40 C 0,-46 8,-48 14,-46 C 6,-42 2,-34 0,-24 Z" fill="{C_CNT_HL}" opacity="0.8"/>')
    o = clipped(d, "#0B1230", inner, sw=1.0)
    o += shp("M -8,-70 C -14,-84 -4,-92 4,-84 C 10,-94 22,-88 14,-74 Z", "#0B1230", 1.0)
    for a_, b_ in (((-26, -30), (-10, -8)), ((20, -52), (30, -22)), ((-40, -20), (-34, -6))):
        o += shp(PL([a_, b_]), "none", 0.7, stroke="#3A58B8")
    # fish bone sticking out
    o += g(shp(PL([(0, 0), (26, 0)]), "none", 1.3, stroke="#DCE8FF")
           + "".join(shp(PL([(x, -4.5 + x * 0.08), (x + 2, 0), (x, 4.5 - x * 0.08)]), "none", 1.0, stroke="#DCE8FF") for x in (5, 10, 15, 20))
           + shp(P([(26, 0), (33, -5.5), (33, 5.5)]), "#DCE8FF", 0.6)
           + shp(P([(0, 0), (-7, -5), (-10, 0), (-7, 5)]), "#DCE8FF", 0.6), "translate(26,-70) rotate(-38)")
    # crushed can + spilled goo
    o += shp(P([(46, 0), (62, 0), (64, -7), (60, -15), (47, -14), (44, -7)]), STEEL, 0.8)
    o += shp(PL([(46, -7), (63, -8)]), "none", 0.7, stroke=STEEL_HL)
    o += shp("M -70,0 C -66,-6 -52,-5 -46,-1 L -40,0 Z", SLIME, 0.7)
    return o


def bucket():
    d = P([(-15, 0), (15, 0), (19.5, -31), (-19.5, -31)])
    inner = (f'<path d="{P([(4, 2), (26, 2), (26, -34), (7, -34)])}" fill="#152A66"/>'
             f'<path d="{P([(-16, -24), (-11, -24), (-9, -4), (-13.5, -4)])}" fill="#7FB0FF"/>'
             f'<path d="{P([(-26, -17), (26, -17), (26, -11), (-26, -11)])}" fill="{SKYBLUE}"/>'
             f'<path d="{P([(6, -17), (26, -17), (26, -11), (5, -11)])}" fill="{SKY_DK}"/>')
    o = ""
    o += shp("M -19,-30 C -30,-58 30,-58 19,-30", "none", 1.5, stroke="#9FB4E8")      # handle
    # foam above the rim
    for bx, by, br in ((-11, -35, 6.5), (-1, -38, 8), (10, -35, 6.5), (3, -45, 4.2), (-7, -45, 3.4), (15, -42, 2.6)):
        o += f'<circle cx="{bx}" cy="{by}" r="{br}" fill="#EAF8FF" stroke="{INK2}" stroke-width="0.8"/>'
        o += f'<circle cx="{bx - br * 0.3}" cy="{by - br * 0.3}" r="{br * 0.28}" fill="#FFFFFF"/>'
    o += clipped(d, "#27489E", inner, sw=1.0)
    o += shp(P([(-21, -34), (21, -34), (20.5, -29.5), (-20.5, -29.5)]), "#3F68CC", 0.9)
    o += shp(PL([(-17, -32.4), (4, -32.4)]), "none", 0.9, stroke="#CFE2FF")
    return o


def utensil(kind):
    if kind == "ladle":
        return (shp(PL([(0, 0), (0, 30)]), "none", 1.8, stroke=STEEL_HL)
                + shp("M -6.5,30 C -7,41 7,41 6.5,30 Z", STEEL, 0.8))
    if kind == "spatula":
        return (shp(PL([(0, 0), (0, 22)]), "none", 1.8, stroke=STEEL_HL)
                + shp(P([(-5, 22), (5, 22), (6, 38), (-6, 38)]), STEEL, 0.8)
                + "".join(shp(PL([(x, 26), (x, 35)]), "none", 0.9, stroke=INK2) for x in (-2, 2)))
    if kind == "cleaver":
        return (shp(P([(-2, 0), (2, 0), (2, 13), (-2, 13)]), "#0B1230", 0.8)
                + clipped(P([(-2, 13), (13, 13), (13, 36), (-2, 34)]), STEEL_HL,
                          f'<path d="{P([(5, 12), (14, 12), (14, 37), (2, 37)])}" fill="{STEEL}"/>', sw=0.8)
                + g(drip2d(0, 2.6, 8), "translate(8,35)"))
    # whisk
    return (shp(PL([(0, 0), (0, 16)]), "none", 2.0, stroke=STEEL_HL)
            + "".join(shp(f"M 0,16 C {x},22 {x},34 0,38", "none", 0.9, stroke=STEEL_HL) for x in (-6, -3, 3, 6)))


# ---------------------------------------------------------------------------
# WINDOW: Munich at night, winter
# ---------------------------------------------------------------------------
WIN = dict(x0=-1.2, x1=1.2, y0=1.25, y1=4.3, z=3.4)
CEIL = 4.7


def window_scene(moon_xy):
    BL, BR = pr0(WIN["x0"], WIN["y0"], WIN["z"]), pr0(WIN["x1"], WIN["y0"], WIN["z"])
    TL, TR = pr0(WIN["x0"], WIN["y1"], WIN["z"]), pr0(WIN["x1"], WIN["y1"], WIN["z"])

    def Wm(u, v):
        ax, ay = BL[0] + (BR[0] - BL[0]) * u, BL[1] + (BR[1] - BL[1]) * u
        bx, by = TL[0] + (TR[0] - TL[0]) * u, TL[1] + (TR[1] - TL[1]) * u
        return ax + (bx - ax) * v, ay + (by - ay) * v

    def quad(u0, u1, v0, v1):
        return P([Wm(u0, v0), Wm(u1, v0), Wm(u1, v1), Wm(u0, v1)])

    def poly(uv):
        return P([Wm(u, v) for u, v in uv])

    SIL, SIL2, SIL_HL = "#061036", "#0D2262", "#2A56C2"
    SNOWC = "#CDEBFF"
    o = ""
    o += f'<rect x="{BL[0] - 60:.0f}" y="{TL[1] - 60:.0f}" width="{BR[0] - BL[0] + 120:.0f}" height="{BL[1] - TL[1] + 120:.0f}" fill="url(#gSky)"/>'
    # moon + halo
    mx_, my_ = moon_xy
    R = 235
    for rr, op in ((R + 150, 0.10), (R + 90, 0.16), (R + 40, 0.28)):
        o += f'<circle cx="{mx_:.0f}" cy="{my_:.0f}" r="{rr}" fill="{SKYBLUE}" opacity="{op}"/>'
    cid = B.uid()
    o += f'<clipPath id="{cid}"><circle cx="{mx_:.0f}" cy="{my_:.0f}" r="{R}"/></clipPath>'
    o += f'<circle cx="{mx_:.0f}" cy="{my_:.0f}" r="{R}" fill="#EAF8FF"/>'
    o += f'<g clip-path="url(#{cid})">'
    o += f'<circle cx="{mx_ + 70:.0f}" cy="{my_ + 60:.0f}" r="{R + 10}" fill="none" stroke="#BFE3FF" stroke-width="90" opacity="0.0"/>'
    o += f'<path d="M {mx_ - R},{my_ + R} A {R * 1.25:.0f},{R * 1.25:.0f} 0 0 0 {mx_ + R},{my_ - R * 0.2:.0f} L {mx_ + R},{my_ + R} Z" fill="#BFE3FF"/>'
    for cx_, cy_, rx_, ry_ in ((-95, -80, 42, 34), (60, -120, 26, 20), (-30, 60, 60, 44), (110, 30, 34, 28),
                                (-150, 30, 22, 18), (20, -30, 18, 14)):
        o += f'<ellipse cx="{mx_ + cx_:.0f}" cy="{my_ + cy_:.0f}" rx="{rx_}" ry="{ry_}" fill="#A9D6FF" opacity="0.85"/>'
        o += f'<ellipse cx="{mx_ + cx_ - 4:.0f}" cy="{my_ + cy_ - 4:.0f}" rx="{rx_ * 0.8:.0f}" ry="{ry_ * 0.75:.0f}" fill="#CBE9FF" opacity="0.9"/>'
    o += "</g>"
    o += f'<circle cx="{mx_:.0f}" cy="{my_:.0f}" r="{R}" fill="none" stroke="#FFFFFF" stroke-width="5"/>'
    # cel cloud banks (behind the skyline)
    for (u, v, w, h) in ((-0.05, 0.50, 0.50, 0.07), (0.52, 0.42, 0.60, 0.08), (0.30, 0.20, 0.50, 0.07)):
        a, b_ = Wm(u, v), Wm(u + w, v)
        L, hh = b_[0] - a[0], h * (BL[1] - TL[1])
        d = (f"M {a[0]:.0f},{a[1]:.0f} q {L * 0.10:.0f},{-hh:.0f} {L * 0.24:.0f},{-hh * 0.55:.0f} q {L * 0.12:.0f},{-hh * 1.1:.0f} {L * 0.30:.0f},{-hh * 0.35:.0f} "
             f"q {L * 0.16:.0f},{-hh * 0.8:.0f} {L * 0.46:.0f},{hh * 0.9:.0f} L {a[0] + L:.0f},{a[1] + hh * 3:.0f} L {a[0]:.0f},{a[1] + hh * 3:.0f} Z")
        o += f'<path d="{d}" fill="#12327F" opacity="0.75"/>'

    def lit(u0, u1, v0, v1, col=SKYBLUE):
        return f'<path d="{quad(u0, u1, v0, v1)}" fill="{col}"/>'

    # --- Frauenkirche: twin towers with the onion domes -----------------------
    def frauen_tower(uc, top=0.62):
        w = 0.044
        t = f'<path d="{poly([(uc - w, -0.02), (uc + w, -0.02), (uc + w * 0.94, top), (uc - w * 0.94, top)])}" fill="{SIL2}" stroke="{INK2}" stroke-width="5"/>'
        t += f'<path d="{poly([(uc + w * 0.2, -0.02), (uc + w, -0.02), (uc + w * 0.94, top), (uc + w * 0.2, top)])}" fill="{SIL}"/>'
        t += f'<path d="{poly([(uc - w, 0.0), (uc - w * 0.72, 0.0), (uc - w * 0.68, top), (uc - w * 0.94, top)])}" fill="{SIL_HL}"/>'
        for v0 in (0.40, 0.535):                                   # ledges
            t += f'<path d="{quad(uc - w * 1.08, uc + w * 1.08, v0, v0 + 0.012)}" fill="{SIL_HL}" stroke="{INK2}" stroke-width="2.5"/>'
        # octagon + dome
        t += f'<path d="{poly([(uc - w * 0.86, top), (uc + w * 0.86, top), (uc + w * 0.8, top + 0.085), (uc - w * 0.8, top + 0.085)])}" fill="{SIL2}" stroke="{INK2}" stroke-width="5"/>'
        t += f'<path d="{poly([(uc + w * 0.15, top), (uc + w * 0.86, top), (uc + w * 0.8, top + 0.085), (uc + w * 0.15, top + 0.085)])}" fill="{SIL}"/>'
        d0 = top + 0.085
        q = [Wm(uc - w * 0.8, d0), Wm(uc - w * 1.34, d0 + 0.03), Wm(uc - w * 1.02, d0 + 0.072), Wm(uc - w * 0.74, d0 + 0.122),
             Wm(uc, d0 + 0.134), Wm(uc + w * 0.74, d0 + 0.122), Wm(uc + w * 1.02, d0 + 0.072), Wm(uc + w * 1.34, d0 + 0.03),
             Wm(uc + w * 0.8, d0)]
        dd = (f"M {q[0][0]:.0f},{q[0][1]:.0f} Q {q[1][0]:.0f},{q[1][1]:.0f} {q[2][0]:.0f},{q[2][1]:.0f} Q {q[3][0]:.0f},{q[3][1]:.0f} {q[4][0]:.0f},{q[4][1]:.0f} "
              f"Q {q[5][0]:.0f},{q[5][1]:.0f} {q[6][0]:.0f},{q[6][1]:.0f} Q {q[7][0]:.0f},{q[7][1]:.0f} {q[8][0]:.0f},{q[8][1]:.0f} Z")
        t += f'<path d="{dd}" fill="{SIL_HL}" stroke="{INK2}" stroke-width="5" stroke-linejoin="round"/>'
        s1, s2 = Wm(uc + w * 0.25, d0 + 0.128), Wm(uc - w * 0.86, d0 + 0.06)
        sn = (f"M {q[2][0]:.0f},{q[2][1]:.0f} Q {q[3][0]:.0f},{q[3][1]:.0f} {q[4][0]:.0f},{q[4][1]:.0f} L {s1[0]:.0f},{s1[1]:.0f} "
              f"Q {q[3][0] + 16:.0f},{q[3][1] + 18:.0f} {s2[0]:.0f},{s2[1]:.0f} Z")
        t += f'<path d="{sn}" fill="{SNOWC}"/>'
        t += f'<path d="{poly([(uc - w * 0.16, d0 + 0.132), (uc + w * 0.16, d0 + 0.132), (uc + w * 0.13, d0 + 0.162), (uc - w * 0.13, d0 + 0.162)])}" fill="{SIL2}" stroke="{INK2}" stroke-width="4"/>'
        a, b_ = Wm(uc, d0 + 0.176), Wm(uc, d0 + 0.215)
        t += f'<path d="M {a[0]:.0f},{a[1]:.0f} L {b_[0]:.0f},{b_[1]:.0f}" stroke="{INK2}" stroke-width="5" stroke-linecap="round"/>'
        t += f'<circle cx="{a[0]:.0f}" cy="{a[1]:.0f}" r="8" fill="{SNOWC}" stroke="{INK2}" stroke-width="4"/>'
        # glowing windows + clock
        for v0, v1 in ((0.08, 0.16), (0.23, 0.33), (0.43, 0.51)):
            t += lit(uc - w * 0.42, uc - w * 0.16, v0, v1) + lit(uc + w * 0.16, uc + w * 0.42, v0, v1, "#2B7FD0")
        t += lit(uc - w * 0.28, uc + w * 0.28, top + 0.02, top + 0.06)
        c = Wm(uc, 0.578)
        t += f'<circle cx="{c[0]:.0f}" cy="{c[1]:.0f}" r="17" fill="#EAF8FF" stroke="{INK2}" stroke-width="4"/>'
        t += f'<path d="M {c[0]:.0f},{c[1]:.0f} l 0,-11 M {c[0]:.0f},{c[1]:.0f} l 8,4" stroke="{INK2}" stroke-width="3" stroke-linecap="round"/>'
        return t

    # nave roof behind the towers
    o += f'<path d="{poly([(0.30, -0.02), (0.70, -0.02), (0.68, 0.26), (0.58, 0.36), (0.33, 0.36)])}" fill="{SIL}" stroke="{INK2}" stroke-width="5"/>'
    o += f'<path d="{poly([(0.33, 0.36), (0.58, 0.36), (0.60, 0.335), (0.45, 0.32), (0.325, 0.33)])}" fill="{SNOWC}"/>'
    o += frauen_tower(0.352) + frauen_tower(0.218)

    # --- Neues Rathaus tower (right) -------------------------------------------
    uc, w = 0.865, 0.062
    o += f'<path d="{poly([(uc - w, -0.02), (uc + w, -0.02), (uc + w * 0.92, 0.52), (uc - w * 0.92, 0.52)])}" fill="{SIL2}" stroke="{INK2}" stroke-width="5"/>'
    o += f'<path d="{poly([(uc + w * 0.2, -0.02), (uc + w, -0.02), (uc + w * 0.92, 0.52), (uc + w * 0.2, 0.52)])}" fill="{SIL}"/>'
    o += f'<path d="{poly([(uc - w, 0.0), (uc - w * 0.72, 0.0), (uc - w * 0.66, 0.52), (uc - w * 0.92, 0.52)])}" fill="{SIL_HL}"/>'
    o += f'<path d="{quad(uc - w * 1.2, uc + w * 1.2, 0.52, 0.545)}" fill="{SIL_HL}" stroke="{INK2}" stroke-width="4"/>'
    o += f'<path d="{quad(uc - w * 1.14, uc + w * 1.14, 0.545, 0.556)}" fill="{SNOWC}"/>'
    for s_ in (-1, 1):                                             # corner pinnacles
        o += f'<path d="{poly([(uc + s_ * w * 1.12, 0.545), (uc + s_ * w * 0.72, 0.545), (uc + s_ * w * 0.92, 0.70)])}" fill="{SIL2}" stroke="{INK2}" stroke-width="4" stroke-linejoin="round"/>'
    o += f'<path d="{poly([(uc - w * 0.62, 0.545), (uc + w * 0.62, 0.545), (uc + w * 0.5, 0.66), (uc - w * 0.5, 0.66)])}" fill="{SIL2}" stroke="{INK2}" stroke-width="5"/>'
    o += f'<path d="{poly([(uc - w * 0.56, 0.66), (uc + w * 0.56, 0.66), (uc, 0.93)])}" fill="{SIL_HL}" stroke="{INK2}" stroke-width="5" stroke-linejoin="round"/>'
    o += f'<path d="{poly([(uc + w * 0.02, 0.66), (uc + w * 0.56, 0.66), (uc, 0.93)])}" fill="{SIL}"/>'
    o += f'<path d="{poly([(uc - w * 0.5, 0.67), (uc - w * 0.3, 0.67), (uc - w * 0.02, 0.90), (uc - w * 0.06, 0.90)])}" fill="{SNOWC}"/>'
    a, b_ = Wm(uc, 0.93), Wm(uc, 0.975)
    o += f'<path d="M {a[0]:.0f},{a[1]:.0f} L {b_[0]:.0f},{b_[1]:.0f}" stroke="{INK2}" stroke-width="6" stroke-linecap="round"/>'
    c = Wm(uc, 0.43)
    o += f'<circle cx="{c[0]:.0f}" cy="{c[1]:.0f}" r="26" fill="{SKYBLUE}" opacity="0.35"/>'
    o += f'<circle cx="{c[0]:.0f}" cy="{c[1]:.0f}" r="19" fill="#EAF8FF" stroke="{INK2}" stroke-width="4"/>'
    o += f'<path d="M {c[0]:.0f},{c[1]:.0f} l 0,-12 M {c[0]:.0f},{c[1]:.0f} l -9,3" stroke="{INK2}" stroke-width="3" stroke-linecap="round"/>'
    for v0, v1 in ((0.10, 0.18), (0.24, 0.33)):
        o += lit(uc - w * 0.5, uc - w * 0.2, v0, v1) + lit(uc + w * 0.2, uc + w * 0.5, v0, v1, "#2B7FD0")
    o += lit(uc - w * 0.2, uc + w * 0.2, 0.575, 0.635)

    # --- snowy gables in front --------------------------------------------------
    rnd = random.Random(42)
    for (u0, u1, vt) in ((-0.03, 0.12, 0.15), (0.07, 0.19, 0.10), (0.62, 0.78, 0.2), (0.94, 1.04, 0.17)):
        um = (u0 + u1) / 2
        o += f'<path d="{poly([(u0, -0.03), (u1, -0.03), (u1, vt * 0.55), (um, vt), (u0, vt * 0.55)])}" fill="{SIL}" stroke="{INK2}" stroke-width="5" stroke-linejoin="round"/>'
        o += f'<path d="{poly([(u0, vt * 0.55), (um, vt), (u1, vt * 0.55), (u1, vt * 0.55 - 0.02), (um, vt - 0.035), (u0, vt * 0.55 - 0.02)])}" fill="{SNOWC}" stroke="{INK2}" stroke-width="3" stroke-linejoin="round"/>'
        for _ in range(3):
            uu = rnd.uniform(u0 + 0.015, u1 - 0.035)
            vv = rnd.uniform(0.01, vt * 0.4)
            o += lit(uu, uu + 0.018, vv, vv + 0.028, SKYBLUE if rnd.random() < 0.7 else "#EAF8FF")
    # --- snowfall ----------------------------------------------------------------
    rnd = random.Random(7)
    for _ in range(190):
        x, y = Wm(rnd.uniform(-0.02, 1.02), rnd.uniform(0, 1.0))
        r = rnd.choice((2.2, 2.8, 3.4, 4.2, 5.4, 7))
        o += f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{r}" fill="{"#FFFFFF" if rnd.random() < 0.7 else SKY_HL}" opacity="{rnd.uniform(0.6, 1):.2f}"/>'
    for _ in range(14):
        x, y = Wm(rnd.uniform(0.02, 0.98), rnd.uniform(0.05, 0.98))
        r = rnd.uniform(11, 19)
        arms = "".join(f"M {x + r * math.cos(a):.1f},{y + r * math.sin(a):.1f} L {x - r * math.cos(a):.1f},{y - r * math.sin(a):.1f} "
                       for a in (0, math.pi / 3, 2 * math.pi / 3))
        o += f'<path d="{arms}" stroke="#FFFFFF" stroke-width="3.2" stroke-linecap="round" fill="none" opacity="0.95"/>'
    # grime smears on the glass
    for (u, v, w_, h_) in ((0.03, 0.02, 0.2, 0.2), (0.74, 0.0, 0.28, 0.16), (0.0, 0.78, 0.12, 0.2)):
        o += f'<path d="{poly([(u, v), (u + w_, v), (u + w_ * 0.8, v + h_), (u + w_ * 0.1, v + h_ * 0.8)])}" fill="#0A1232" opacity="0.38"/>'
    # frost creeping in from the corners
    for (cu, cv, su, sv) in ((0, 1, 1, -1), (1, 1, -1, -1), (0, 0, 1, 1), (1, 0, -1, 1)):
        pts = [(cu, cv), (cu + su * 0.22, cv), (cu + su * 0.15, cv + sv * 0.03), (cu + su * 0.12, cv + sv * 0.07), (cu + su * 0.07, cv + sv * 0.06),
               (cu + su * 0.06, cv + sv * 0.12), (cu + su * 0.025, cv + sv * 0.11), (cu, cv + sv * 0.2)]
        o += f'<path d="{poly(pts)}" fill="#D9F2FF" opacity="0.55"/>'
    return o


# ---------------------------------------------------------------------------
# KITCHEN
# ---------------------------------------------------------------------------
def slime_band(x0, x1, Y, Z, seed, base=0.035, maxlen=0.42, n=7, along="x"):
    """Slime hanging from an edge. along="x": edge runs in X at depth Z; along="z": edge runs in Z at X=Z-arg."""
    rnd = random.Random(seed)
    bumps = [(rnd.uniform(x0 + 0.04, x1 - 0.04), rnd.uniform(0.10, maxlen), rnd.uniform(0.016, 0.03)) for _ in range(n)]
    steps = int((x1 - x0) / 0.008)
    top, bot = [], []

    def pt(a, y):
        return (a, y, Z) if along == "x" else (Z, y, a)

    for i in range(steps + 1):
        x = x0 + (x1 - x0) * i / steps
        L = base + 0.012 * math.sin(x * 23)
        for bx, bl, bw in bumps:
            L = max(L, bl * math.exp(-((x - bx) / bw) ** 2 * 0.9) * (1.0 if abs(x - bx) < bw * 2.2 else 0))
        edge = min(1.0, (x - x0) / 0.04, (x1 - x) / 0.04)
        top.append(pt(x, Y + 0.012))
        bot.append(pt(x, Y - L * max(0.15, edge)))
    o = poly3(top + bot[::-1], SLIME, sw=3.5)
    for bx, bl, bw in bumps:                       # highlights on the drips
        o += line3([pt(bx - bw * 0.35, Y - bl * 0.35), pt(bx - bw * 0.4, Y - bl * 0.82)], sw=3.2, stroke=SLIME_HL)
    return o


def floor_blob(cx, cz, rx, rz, seed, fill, sw=3.5, extra=""):
    rnd = random.Random(seed)
    pts = []
    k = 26
    ph = [rnd.uniform(0, 6.28) for _ in range(3)]
    for i in range(k):
        a = 2 * math.pi * i / k
        r = 1 + 0.16 * math.sin(3 * a + ph[0]) + 0.10 * math.sin(5 * a + ph[1]) + 0.06 * math.sin(8 * a + ph[2])
        pts.append((cx + rx * r * math.cos(a), 0.0, cz + rz * r * math.sin(a)))
    return poly3(pts, fill, sw=sw, extra=extra)


def background(moon_xy, focus):
    o = f'<rect width="{CW}" height="{CH}" fill="{C_WALL}"/>'
    # ceiling
    o += poly3([(-5, CEIL, 3.4), (5, CEIL, 3.4), (5, CEIL, 0.9), (-5, CEIL, 0.9)], C_CEIL, sw=0)
    for z in (1.5, 2.1, 2.75):
        o += poly3([(-5, CEIL, z), (5, CEIL, z), (5, CEIL - 0.2, z), (-5, CEIL - 0.2, z)], "#111B46", sw=4)
        o += poly3([(-5, CEIL - 0.2, z), (5, CEIL - 0.2, z), (5, CEIL - 0.2, z + 0.16), (-5, CEIL - 0.2, z + 0.16)], "#050818", sw=3)
    # back wall
    o += poly3([(-5, 0, 3.4), (5, 0, 3.4), (5, CEIL, 3.4), (-5, CEIL, 3.4)], C_WALL, sw=0)
    o += poly3([(-5, 4.42, 3.4), (5, 4.42, 3.4), (5, CEIL, 3.4), (-5, CEIL, 3.4)], "#0E1740", sw=0)
    o += poly3([(-5, 0, 3.4), (5, 0, 3.4), (5, 2.16, 3.4), (-5, 2.16, 3.4)], C_WALL_LO, sw=0)
    for i in range(-14, 15):
        o += line3([(i * 0.27, 0.9, 3.4), (i * 0.27, 2.16, 3.4)], sw=2.2, stroke=C_TILE)
    for j in range(6):
        o += line3([(-5, 0.9 + j * 0.252, 3.4), (5, 0.9 + j * 0.252, 3.4)], sw=2.2, stroke=C_TILE)
    o += line3([(-5, 2.16, 3.4), (5, 2.16, 3.4)], sw=5)
    o += line3([(-5, CEIL, 3.4), (5, CEIL, 3.4)], sw=6)
    # grime on the wall
    rnd = random.Random(5)
    for (x, y, w, h) in ((-1.5, 1.72, 0.13, 0.22), (1.42, 1.86, 0.12, 0.2), (-1.42, 3.2, 0.14, 0.26), (1.5, 3.5, 0.13, 0.3), (1.6, 1.45, 0.07, 0.2)):
        pts = []
        for i in range(14):
            a = 2 * math.pi * i / 14
            r = 1 + rnd.uniform(-0.25, 0.25)
            pts.append((x + w * r * math.cos(a), y + h * r * math.sin(a) * (0.55 if math.sin(a) > 0 else 1.2), 3.4))
        o += poly3(pts, "#0B1232", sw=0, extra='opacity="0.6"')
    # night haze: the far wall sits behind a veil of moonlit air (atmospheric perspective)
    o += f'<rect width="{CW}" height="{CH}" fill="#3E86F0" opacity="0.17"/>'
    # ---- window ---------------------------------------------------------------
    wq = [(WIN["x0"], WIN["y0"], WIN["z"]), (WIN["x1"], WIN["y0"], WIN["z"]), (WIN["x1"], WIN["y1"], WIN["z"]), (WIN["x0"], WIN["y1"], WIN["z"])]
    o += f'<clipPath id="winclip"><path d="{P([pr(*p) for p in wq])}"/></clipPath>'
    o += f'<g clip-path="url(#winclip)"><g transform="rotate({ROLL_DEG:.2f} {CX} {CY})">{window_scene(moon_xy)}</g></g>'
    FR, FR_HL = "#080E2A", "#4468D0"
    o += poly3(wq, "none", sw=26, stroke=FR)
    for x in (-0.4, 0.4):
        o += line3([(x, WIN["y0"], 3.4), (x, WIN["y1"], 3.4)], sw=13, stroke=FR)
        o += line3([(x - 0.012, WIN["y0"], 3.4), (x - 0.012, WIN["y1"], 3.4)], sw=2.5, stroke=FR_HL)
    for y in (2.1, 2.95, 3.65):
        o += line3([(WIN["x0"], y, 3.4), (WIN["x1"], y, 3.4)], sw=13, stroke=FR)
        o += line3([(WIN["x0"], y + 0.014, 3.4), (WIN["x1"], y + 0.014, 3.4)], sw=2.5, stroke=FR_HL)
    o += poly3([(WIN["x0"] + 0.03, WIN["y0"] + 0.03, 3.4), (WIN["x1"] - 0.03, WIN["y0"] + 0.03, 3.4),
                (WIN["x1"] - 0.03, WIN["y1"] - 0.03, 3.4), (WIN["x0"] + 0.03, WIN["y1"] - 0.03, 3.4)], "none", sw=3, stroke=FR_HL)
    # sill: underside + front face (seen from below)
    o += poly3([(-1.34, 1.15, 3.18), (1.34, 1.15, 3.18), (1.34, 1.15, 3.4), (-1.34, 1.15, 3.4)], "#060A20", sw=4)
    o += poly3([(-1.34, 1.15, 3.18), (1.34, 1.15, 3.18), (1.34, 1.25, 3.18), (-1.34, 1.25, 3.18)], "#1B2C68", sw=4)
    o += line3([(-1.32, 1.245, 3.18), (1.32, 1.245, 3.18)], sw=3, stroke=C_EDGE)
    # ---- back counter -----------------------------------------------------------
    ZF = 2.85
    o += poly3([(-5, 0, ZF), (5, 0, ZF), (5, 0.9, ZF), (-5, 0.9, ZF)], C_CNT, sw=0)
    o += poly3([(-5, 0, ZF), (5, 0, ZF), (5, 0.12, ZF), (-5, 0.12, ZF)], "#050818", sw=0)      # toe kick
    # cabinet doors
    for (x0, x1) in ((-2.5, -1.83), (-1.83, -1.16), (-1.16, -0.49), (-0.49, 0.18), (1.28, 1.95), (1.95, 2.6)):
        o += poly3([(x0 + 0.035, 0.16, ZF), (x1 - 0.035, 0.16, ZF), (x1 - 0.035, 0.80, ZF), (x0 + 0.035, 0.80, ZF)], C_CNT, sw=4)
        o += poly3([(x0 + 0.10, 0.23, ZF), (x1 - 0.10, 0.23, ZF), (x1 - 0.10, 0.73, ZF), (x0 + 0.10, 0.73, ZF)], C_CNT_SH, sw=2.5)
        o += poly3([(x0 + 0.10, 0.60, ZF), (x0 + 0.22, 0.73, ZF), (x0 + 0.10, 0.73, ZF)], C_CNT_HL, sw=0)
        o += line3([(x1 - 0.085, 0.42, ZF), (x1 - 0.085, 0.58, ZF)], sw=7, stroke=INK2)
        o += line3([(x1 - 0.085, 0.43, ZF), (x1 - 0.085, 0.57, ZF)], sw=3, stroke=STEEL_HL)
    # oven
    ox0, ox1 = 0.22, 1.24
    o += poly3([(ox0, 0.12, ZF), (ox1, 0.12, ZF), (ox1, 0.86, ZF), (ox0, 0.86, ZF)], STEEL, sw=5)
    o += poly3([(ox0 + 0.52, 0.12, ZF), (ox1, 0.12, ZF), (ox1, 0.86, ZF), (ox0 + 0.62, 0.86, ZF)], STEEL_SH, sw=0)
    o += poly3([(ox0 + 0.09, 0.2, ZF), (ox1 - 0.09, 0.2, ZF), (ox1 - 0.09, 0.6, ZF), (ox0 + 0.09, 0.6, ZF)], "#050818", sw=4)
    o += poly3([(ox0 + 0.12, 0.44, ZF), (ox0 + 0.3, 0.57, ZF), (ox0 + 0.12, 0.57, ZF)], "#1C2F70", sw=0)
    o += line3([(ox0 + 0.08, 0.67, ZF), (ox1 - 0.08, 0.67, ZF)], sw=9, stroke=INK2)
    o += line3([(ox0 + 0.09, 0.674, ZF), (ox1 - 0.09, 0.674, ZF)], sw=3.5, stroke=STEEL_HL)
    for kx in (0.36, 0.56, 0.76, 0.96, 1.12):
        x, y = pr(kx, 0.785, ZF)
        o += f'<circle cx="{x:.1f}" cy="{y:.1f}" r="15" fill="#0B1230" stroke="{INK2}" stroke-width="4"/>'
        o += f'<path d="M {x:.1f},{y:.1f} l 4,-11" stroke="{SKYBLUE}" stroke-width="3.5" stroke-linecap="round"/>'
    o += poly3([(ox0, 0.12, ZF), (ox1, 0.12, ZF), (ox1, 0.86, ZF), (ox0, 0.86, ZF)], "none", sw=5)
    # counter top slab (front edge) -- seen from below
    o += poly3([(-5, 0.86, ZF - 0.04), (5, 0.86, ZF - 0.04), (5, 0.86, ZF), (-5, 0.86, ZF)], "#050818", sw=3)
    o += poly3([(-5, 0.86, ZF - 0.04), (5, 0.86, ZF - 0.04), (5, 0.93, ZF - 0.04), (-5, 0.93, ZF - 0.04)], C_CNT_HL, sw=4.5)
    o += line3([(-5, 0.922, ZF - 0.04), (5, 0.922, ZF - 0.04)], sw=3, stroke=C_EDGE)
    # things piled on the counter
    ZI = 2.93
    o += at(-0.64, 0.93, ZI, plate_stack(9, seed=17, lean=-0.5, topper="pan"))
    o += at(-0.30, 0.93, ZI, bottle(31, 8.5))
    o += at(0.74, 0.93, ZI, pot(40, 27, seed=9, boil=True))
    # slime running over the counter edge
    o += slime_band(-0.90, -0.10, 0.90, ZF - 0.042, seed=3, n=6)
    o += slime_band(0.34, 0.92, 0.90, ZF - 0.042, seed=8, n=5, maxlen=0.5)

    # lighter veil over the back counter so the legs read against it
    o += poly3([(-5, 0, ZF - 0.05), (5, 0, ZF - 0.05), (5, 1.75, ZF - 0.05), (-5, 1.75, ZF - 0.05)], "#3E86F0", sw=0, extra='opacity="0.13"')
    # ---- floor --------------------------------------------------------------------
    ZN = 0.24
    o += poly3([(-6, 0, ZF), (6, 0, ZF), (6, 0, ZN), (-6, 0, ZN)], C_FLA, sw=0)
    T = 0.42
    for i in range(-9, 9):
        for j in range(0, 7):
            if (i + j) % 2 == 0:
                z0, z1 = ZF - j * T, max(ZN, ZF - (j + 1) * T)
                if z0 <= ZN:
                    continue
                o += poly3([(i * T, 0, z0), ((i + 1) * T, 0, z0), ((i + 1) * T, 0, z1), (i * T, 0, z1)], C_FLB, sw=0)
    for i in range(-9, 10):
        o += line3([(i * T, 0, ZF), (i * T, 0, ZN)], sw=3.5, stroke="#3655B0")
    for j in range(0, 7):
        z = ZF - j * T
        if z > ZN:
            o += line3([(-6, 0, z), (6, 0, z)], sw=3.5, stroke="#3655B0")
    # moonlight pool from the window
    o += poly3([(-1.15, 0, ZF), (1.15, 0, ZF), (2.3, 0, ZN), (-2.3, 0, ZN)], "url(#gPool)", sw=0)
    for x in (-0.4, 0.4):                           # mullion shadows
        o += poly3([(x - 0.03, 0, ZF), (x + 0.03, 0, ZF), (x * 2 + 0.07, 0, ZN), (x * 2 - 0.07, 0, ZN)], "#060A22", sw=0, extra='opacity="0.55"')
    o += line3([(-6, 0, ZF), (6, 0, ZF)], sw=6)
    # filth on the floor
    o += floor_blob(-0.50, 2.45, 0.36, 0.17, 2, SLIME)
    o += floor_blob(-0.54, 2.47, 0.13, 0.05, 4, SLIME_HL, sw=0, extra='opacity="0.8"')
    o += floor_blob(0.55, 2.55, 0.30, 0.14, 6, SLIME)
    o += floor_blob(0.60, 2.57, 0.10, 0.04, 7, SLIME_HL, sw=0, extra='opacity="0.8"')
    o += floor_blob(-0.16, 1.08, 0.26, 0.085, 12, SLIME_SH, sw=3)
    o += floor_blob(-0.19, 1.09, 0.10, 0.03, 13, SLIME, sw=0)
    # trash bags in front of the back counter
    o += at(-0.60, 0, 2.62, g(trash_bag(3), "scale(0.9)"))
    o += at(-0.24, 0, 2.70, g(trash_bag(5), "scale(-0.72,0.72)"))

    # ---- LEFT: counter + wall cabinets running toward the camera ---------------------------------
    LX, Z0, Z1 = -0.92, 1.95, ZF
    o += at(LX - 0.10, 0.93, 2.56, plate_stack(15, seed=11, lean=0.5, topper="cup"))
    o += at(LX - 0.12, 0.93, 2.16, pot(36, 25, seed=2, boil=True))
    o += poly3([(LX, 0, Z0), (LX, 0, Z1), (LX, 0.9, Z1), (LX, 0.9, Z0)], C_CNT, sw=5)                 # side face
    o += poly3([(LX, 0, Z0), (LX, 0, Z1), (LX, 0.12, Z1), (LX, 0.12, Z0)], "#050818", sw=0)
    for za, zb in ((1.99, 2.40), (2.44, 2.82)):
        o += poly3([(LX, 0.17, za), (LX, 0.17, zb), (LX, 0.80, zb), (LX, 0.80, za)], C_CNT_SH, sw=3.5)
        o += poly3([(LX, 0.60, za + 0.03), (LX, 0.77, za + 0.03), (LX, 0.77, za + 0.16)], C_CNT_HL, sw=0)
        o += line3([(LX, 0.44, zb - 0.06), (LX, 0.58, zb - 0.06)], sw=6, stroke=STEEL_HL)
    o += poly3([(-3, 0, Z0), (LX, 0, Z0), (LX, 0.9, Z0), (-3, 0.9, Z0)], C_CNT_SH, sw=5)              # front face
    o += poly3([(LX + 0.03, 0.86, Z0 - 0.03), (LX + 0.03, 0.86, Z1), (LX + 0.03, 0.93, Z1), (LX + 0.03, 0.93, Z0 - 0.03)], C_CNT_HL, sw=4.5)
    o += poly3([(-3, 0.86, Z0 - 0.03), (LX + 0.03, 0.86, Z0 - 0.03), (LX + 0.03, 0.93, Z0 - 0.03), (-3, 0.93, Z0 - 0.03)], C_CNT, sw=4.5)
    o += line3([(LX + 0.03, 0.925, Z0 - 0.03), (LX + 0.03, 0.925, Z1)], sw=3, stroke=C_EDGE)
    o += slime_band(2.02, 2.80, 0.90, LX + 0.032, seed=5, n=6, maxlen=0.46, along="z")
    # wall cabinets above (we look up at their underside)
    CX0, CY0, CY1 = -0.98, 1.58, 2.55
    o += poly3([(-3, CY0, Z0), (CX0, CY0, Z0), (CX0, CY0, Z1), (-3, CY0, Z1)], "#060A20", sw=5)       # underside
    o += poly3([(CX0, CY0, Z0), (CX0, CY0, Z1), (CX0, CY1, Z1), (CX0, CY1, Z0)], C_CNT, sw=5)         # side face
    o += poly3([(CX0, CY0, Z0), (CX0, CY0, Z1), (CX0, CY0 + 0.34, Z1), (CX0, CY0 + 0.22, Z0)], C_CNT_SH, sw=0)
    o += line3([(CX0, CY0, 2.40), (CX0, CY1, 2.40)], sw=4.5)
    o += poly3([(CX0, CY1 - 0.34, 2.02), (CX0, CY1 - 0.06, 2.02), (CX0, CY1 - 0.06, 2.20)], C_CNT_HL, sw=0)
    for zz in (2.33, 2.47):
        o += line3([(CX0, CY0 + 0.12, zz), (CX0, CY0 + 0.30, zz)], sw=6, stroke=STEEL_HL)
    o += poly3([(-3, CY0, Z0), (CX0, CY0, Z0), (CX0, CY1, Z0), (-3, CY1, Z0)], C_CNT_SH, sw=5)        # front face
    o += line3([(CX0, CY0, Z0), (CX0, CY1, Z0)], sw=3.5, stroke=C_EDGE)
    o += line3([(CX0, CY0, Z0), (CX0, CY0, Z1)], sw=3, stroke=C_EDGE)
    for zz, kind in ((2.18, "ladle"), (2.36, "cleaver"), (2.54, "spatula"), (2.70, "whisk")):
        o += at(CX0 + 0.02, CY0, zz, utensil(kind))
    o += slime_band(2.05, 2.5, CY0 + 0.01, CX0 + 0.002, seed=31, base=0.02, maxlen=0.24, n=3, along="z")

    # ---- RIGHT: fridge tower looming over the lens ---------------------------------------------
    RX, RH = 0.92, 2.28
    o += at(RX + 0.16, RH, 2.2, pot(38, 30, seed=14, boil=False))
    o += at(RX + 0.14, RH, 2.62, plate_stack(16, seed=23, lean=-0.6, topper="cup"))
    o += poly3([(RX, 0, Z0), (RX, 0, Z1), (RX, RH, Z1), (RX, RH, Z0)], STEEL, sw=5)                   # side face (lit by the window)
    o += poly3([(RX, 0, Z0), (RX, 0, Z1), (RX, 0.95, Z1), (RX, 0.62, Z0)], STEEL_SH, sw=0)
    o += poly3([(RX, RH - 0.5, Z1 - 0.05), (RX, RH - 0.06, Z1 - 0.05), (RX, RH - 0.06, Z1 - 0.3)], STEEL_HL, sw=0)
    o += line3([(RX, 1.52, Z0), (RX, 1.52, Z1)], sw=5)                                                # freezer split
    o += line3([(RX, 1.50, Z0), (RX, 1.50, Z1)], sw=2.5, stroke=STEEL_HL)
    for ya, yb in ((1.60, 1.98), (0.80, 1.40)):                                                       # handles
        o += line3([(RX - 0.035, ya, 2.08), (RX - 0.035, yb, 2.08)], sw=13, stroke=INK2)
        o += line3([(RX - 0.035, ya + 0.02, 2.08), (RX - 0.035, yb - 0.02, 2.08)], sw=5, stroke=STEEL_HL)
    for (ya, za, w_, h_, col) in ((1.86, 2.40, 0.16, 0.2, "#DCE8FF"), (1.20, 2.52, 0.13, 0.16, SKY_HL), (1.02, 2.28, 0.1, 0.12, "#9FB4E8")):
        o += poly3([(RX, ya, za), (RX, ya, za + w_), (RX, ya + h_, za + w_), (RX, ya + h_, za)], col, sw=3)   # stuck-on notes
    o += poly3([(RX, 0, Z0), (3, 0, Z0), (3, RH, Z0), (RX, RH, Z0)], STEEL_SH, sw=5)                  # front face (in shadow)
    o += line3([(RX, 0, Z0), (RX, RH, Z0)], sw=4, stroke=C_EDGE)                                      # lit corner edge
    o += slime_band(2.1, 2.8, RH, RX - 0.002, seed=77, base=0.03, maxlen=0.5, n=5, along="z")
    # mop bucket, half behind his leg
    o += at(0.60, 0, 2.02, bucket())
    # ---- shadow of the figure (back-lit by the window -> falls toward the camera) ----
    fx = FX0
    o += poly3([(fx - 0.40, 0, FZ + 0.12), (fx + 0.10, 0, FZ + 0.12), (fx + 0.48, 0, FZ - 0.2), (fx + 1.0, 0, ZN), (fx - 0.95, 0, ZN)],
               "#03050F", sw=0, extra='opacity="0.42"')
    o += poly3([(fx - 0.62, 0, FZ - 0.05), (fx - 0.34, 0, FZ - 0.05), (fx - 0.7, 0, ZN), (fx - 1.3, 0, ZN)], "#03050F", sw=0, extra='opacity="0.34"')
    # ---- light shafts + speed lines ---------------------------------------------------
    o += poly3([(-1.2, 4.3, 3.4), (-0.42, 4.3, 3.4), (-0.9, 0, 1.15), (-2.3, 0, 1.15)], SKYBLUE, sw=0, extra='opacity="0.07"')
    o += poly3([(0.42, 4.3, 3.4), (1.2, 4.3, 3.4), (2.3, 0, 1.15), (0.9, 0, 1.15)], SKYBLUE, sw=0, extra='opacity="0.07"')
    o += line3([(0.66, CEIL, 1.95), (0.66, 3.22, 1.95)], sw=6)
    o += at(0.66, 3.22, 1.95, shp(P([(-7, 0), (7, 0), (27, 20), (-27, 20)]), "#101A44", 1.1)
            + shp(P([(-7, 0), (7, 0), (27, 20), (10, 20)]), "#070B22", 0)
            + f'<ellipse cx="0" cy="21" rx="27" ry="9.5" fill="#050818" stroke="{INK2}" stroke-width="1.1"/>'
            + f'<ellipse cx="0" cy="22" rx="19" ry="6" fill="#0D1638"/>'
            + f'<circle cx="0" cy="25" r="6" fill="#3A5CC0" stroke="{INK2}" stroke-width="1"/>'
            + f'<circle cx="-2" cy="23" r="2" fill="{SKY_HL}"/>'
            + shp(PL([(-22, 16), (-10, 3)]), "none", 1.0, stroke=C_EDGE))
    return o


def speed_lines(focus, n, r0, r1, seed, colors, wmax=11, op=(0.25, 0.7)):
    rnd = random.Random(seed)
    o = ""
    fx, fy = focus
    for i in range(n):
        a = 2 * math.pi * i / n + rnd.uniform(-0.03, 0.03)
        ra = r0 * rnd.uniform(0.92, 1.5)
        w = rnd.uniform(1.5, wmax) / r1
        p1 = (fx + ra * math.cos(a), fy + ra * math.sin(a))
        p2 = (fx + r1 * math.cos(a - w), fy + r1 * math.sin(a - w))
        p3 = (fx + r1 * math.cos(a + w), fy + r1 * math.sin(a + w))
        o += f'<path d="{P([p1, p2, p3])}" fill="{rnd.choice(colors)}" opacity="{rnd.uniform(*op):.2f}"/>'
    return o


# ---------------------------------------------------------------------------
# THE MOP (figure units, drawn with the sheet's own ink style)
# ---------------------------------------------------------------------------
def mop(gy):
    xt, yt = -254.0, -92.0
    xb, yb = -226.0, gy - 60.0

    def sx(y):
        return xt + (xb - xt) * (y - yt) / (yb - yt)

    o = ""
    rnd = random.Random(21)
    n = 12
    order = sorted(range(n), key=lambda i: -abs(i - (n - 1) / 2))
    for i in order:                                           # strands, outer ones first
        t = i / (n - 1)
        x0 = xb - 22 + t * 44
        x1 = xb - 74 + t * 150 + rnd.uniform(-5, 5)
        y1 = gy + rnd.uniform(-3, 3)
        ym = (yb + 22 + y1) / 2
        bend = (x1 - x0) * 0.25
        d = (f"M {x0 - 5:.1f},{yb + 20:.1f} Q {x0 - 7 + bend:.1f},{ym:.1f} {x1 - 9:.1f},{y1 - 3:.1f} "
             f"L {x1 + 8:.1f},{y1 + 2:.1f} Q {x0 + 9 + bend * 1.5:.1f},{ym:.1f} {x0 + 5:.1f},{yb + 20:.1f} Z")
        sh = [(P([(x1 - 40, ym + 6), (x1 + 60, ym - 4), (x1 + 60, gy + 12), (x1 - 40, gy + 12)]), "#A9BAD9")] if i % 2 else \
             [(P([(x0 + bend, yb + 10), (x0 + 60, yb + 10), (x1 + 60, gy + 12), (x1 + 1, gy + 12)]), "#A9BAD9")]
        o += part(d, "#EEF4FB", sh, sw=3.4)
    # shaft
    w = 5.6
    shaft = [(xt - w, yt), (xt + w, yt), (xb + w, yb + 2), (xb - w, yb + 2)]
    o += part(P(shaft), B.METAL, [(P([(xt + 1.2, yt), (xt + w + 2, yt), (xb + w + 2, yb + 2), (xb + 1.2, yb + 2)]), B.METAL_SH)], sw=4.0)
    # sky-blue grip + end cap
    y0, y1 = yt - 4, yt + 104
    grip = [(sx(y0) - 8, y0), (sx(y0) + 8, y0), (sx(y1) + 7.4, y1), (sx(y1) - 7.4, y1)]
    o += part(P(grip), SKYBLUE, [(P([(sx(y0) + 1.5, y0 - 2), (sx(y0) + 12, y0 - 2), (sx(y1) + 12, y1 + 2), (sx(y1) + 1.5, y1 + 2)]), SKY_DK),
                                 (P([(sx(y0) - 6, y0 + 6), (sx(y0) - 3, y0 + 6), (sx(y1) - 3, y1 - 6), (sx(y1) - 6, y1 - 6)]), SKY_HL)], sw=4.0)
    for yy in (yt + 30, yt + 56, yt + 82):
        o += line(PL([(sx(yy) - 7.6, yy), (sx(yy) + 7.6, yy + 1)]), sw=1.6)
    o += part(P([(xt - 9.5, yt - 15), (xt + 9.5, yt - 15), (xt + 9, yt - 3), (xt - 9, yt - 3)]), B.NAVY,
              [(P([(xt + 1, yt - 17), (xt + 12, yt - 17), (xt + 12, yt), (xt + 1, yt)]), B.NAVY_SH)], sw=4.0)
    # clamp
    cl = [(xb - 17, yb - 6), (xb + 17, yb - 6), (xb + 30, yb + 26), (xb - 30, yb + 26)]
    o += part(P(cl), SKYBLUE, [(P([(xb + 3, yb - 8), (xb + 34, yb - 8), (xb + 34, yb + 28), (xb + 6, yb + 28)]), SKY_DK),
                               (P([(xb - 14, yb - 1), (xb - 6, yb - 1), (xb - 12, yb + 20), (xb - 22, yb + 20)]), SKY_HL)], sw=4.2)
    o += line(PL([(xb - 26, yb + 16), (xb + 26, yb + 16)]), sw=1.8)
    return o, (sx(260), 260)


FIG_FX = f"""<filter id="figFx" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">
  <feColorMatrix in="SourceGraphic" type="matrix" values="1.03 0 0 0 -0.03  0 1.05 0 0 -0.028  0 0 1.13 0 -0.012  0 0 0 1 0" result="graded"/>
  <feOffset in="SourceAlpha" dx="12" dy="6" result="offA"/>
  <feComposite in="SourceAlpha" in2="offA" operator="out" result="bandA"/>
  <feFlood flood-color="#A9E5FF" result="cA"/><feComposite in="cA" in2="bandA" operator="in" result="rimA"/>
  <feOffset in="SourceAlpha" dx="4" dy="2" result="offC"/>
  <feComposite in="SourceAlpha" in2="offC" operator="out" result="bandC"/>
  <feFlood flood-color="#FFFFFF" result="cC"/><feComposite in="cC" in2="bandC" operator="in" result="rimC"/>
  <feMerge result="lit"><feMergeNode in="graded"/><feMergeNode in="rimA"/><feMergeNode in="rimC"/></feMerge>
  <feMorphology in="SourceAlpha" operator="dilate" radius="4.4" result="d"/>
  <feFlood flood-color="{INK2}" result="ci"/><feComposite in="ci" in2="d" operator="in" result="sil"/>
  <feMerge result="m"><feMergeNode in="sil"/><feMergeNode in="lit"/></feMerge>
  <feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="2" seed="4" result="n"/>
  <feDisplacementMap in="m" in2="n" scale="5" xChannelSelector="R" yChannelSelector="G" result="w"/>
  <feGaussianBlur in="d" stdDeviation="22" result="b"/>
  <feFlood flood-color="{SKYBLUE}" flood-opacity="0.75" result="cg"/><feComposite in="cg" in2="b" operator="in" result="glow"/>
  <feMerge><feMergeNode in="glow"/><feMergeNode in="w"/></feMerge>
</filter>"""


def mul(a, b):
    return [[sum(a[i][k] * b[k][j] for k in range(3)) for j in range(3)] for i in range(3)]


def plane_matrix(t, rolled=True):
    """Homography: figure units (u right, v down) on a plane hinged at the hips and tilted by t -> screen."""
    s, a = FS, 760 * FS
    zc = FZ + t * (a - Y_HIP)
    yc0 = CP_ * (a - HC) - SP_ * zc
    zc0 = SP_ * (a - HC) + CP_ * zc
    A = [[F * s, 0.0, F * FX0], [0.0, F * s * (CP_ - SP_ * t), -F * yc0], [0.0, -s * (SP_ + CP_ * t), zc0]]
    Rm = [[CR, -SR, 0.0], [SR, CR, 0.0], [0.0, 0.0, 1.0]] if rolled else [[1.0, 0, 0], [0, 1.0, 0], [0, 0, 1.0]]
    return mul([[1.0, 0.0, CX], [0.0, 1.0, CY], [0.0, 0.0, 1.0]], mul(Rm, A))


def to_screen(u, v, t=T_UP, rolled=True):
    m = plane_matrix(t, rolled)
    w = m[2][0] * u + m[2][1] * v + m[2][2]
    return (m[0][0] * u + m[0][1] * v + m[0][2]) / w, (m[1][0] * u + m[1][1] * v + m[1][2]) / w


def figure_layer():
    mop_svg, _ = mop(760 - DROP)
    parts = B.figure_parts(expr="focused", spread=SPREAD, arm_l=(15, 80, False), arm_r=(24, -36, True), mid=mop_svg)
    VX, VY, VW, VH = -400, -170, 720, 990
    K = 3.5
    Em = [[1.0 / K, 0.0, VX], [0.0, 1.0 / K, VY], [0.0, 0.0, 1.0]]
    out = ""
    # back leg (his right), then the leg stepping toward the lens (his left), then everything above the hips
    for key, t in (("leg_l", T_BACK), ("leg_r", T_FRONT), ("upper", T_UP)):
        M = mul(plane_matrix(t), Em)
        M = [[v / M[2][2] for v in row] for row in M]
        css = (f"matrix3d({M[0][0]:.8f},{M[1][0]:.8f},0,{M[2][0]:.10f},{M[0][1]:.8f},{M[1][1]:.8f},0,{M[2][1]:.10f},"
               f"0,0,1,0,{M[0][2]:.6f},{M[1][2]:.6f},0,{M[2][2]:.8f})")
        out += (f'<svg class="figpart" xmlns="http://www.w3.org/2000/svg" width="{VW * K:.0f}" height="{VH * K:.0f}" '
                f'viewBox="{VX} {VY} {VW} {VH}" style="transform:{css}">{parts[key]}</svg>')
    return f'<div id="figwrap">{out}</div>'


def build_html():
    fig_svg = figure_layer()
    head_unrolled = to_screen(0, 30 + DROP, rolled=False)
    moon = (head_unrolled[0] - 26, head_unrolled[1] + 6)
    chest = to_screen(0, 230)
    star_xy = to_screen(52, 198 + DROP)
    defs = f"""<defs>
<linearGradient id="gSky" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="#040B33"/><stop offset="0.42" stop-color="#0D2A82"/>
  <stop offset="0.8" stop-color="#2460D0"/><stop offset="1" stop-color="#4C9CF2"/></linearGradient>
<linearGradient id="gPool" gradientUnits="userSpaceOnUse" x1="0" y1="2000" x2="0" y2="2560">
  <stop offset="0" stop-color="#3F7BE8" stop-opacity="0.60"/><stop offset="1" stop-color="#2A56B8" stop-opacity="0.22"/></linearGradient>
<radialGradient id="gVig" cx="0.5" cy="0.46" r="0.75">
  <stop offset="0.58" stop-color="#02040C" stop-opacity="0"/><stop offset="1" stop-color="#02040C" stop-opacity="0.62"/></radialGradient>
<linearGradient id="gTop" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="#02040C" stop-opacity="0.75"/><stop offset="1" stop-color="#02040C" stop-opacity="0"/></linearGradient>
<filter id="wobbg" x="-5%" y="-5%" width="110%" height="110%">
  <feTurbulence type="fractalNoise" baseFrequency="0.014" numOctaves="2" seed="12" result="n"/>
  <feDisplacementMap in="SourceGraphic" in2="n" scale="6" xChannelSelector="R" yChannelSelector="G"/></filter>
<filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="14"/></filter>
<radialGradient id="gBack" gradientUnits="userSpaceOnUse" cx="{chest[0]:.0f}" cy="{chest[1] + 260:.0f}" r="900"><stop offset="0" stop-color="#7CC4FF" stop-opacity="0.50"/><stop offset="0.55" stop-color="#4A90F0" stop-opacity="0.22"/><stop offset="1" stop-color="#4A90F0" stop-opacity="0"/></radialGradient>
<radialGradient id="gBloom"><stop offset="0" stop-color="#BFEAFF" stop-opacity="0"/><stop offset="0.28" stop-color="{SKYBLUE}" stop-opacity="0.55"/><stop offset="1" stop-color="{SKYBLUE}" stop-opacity="0"/></radialGradient>
{FIG_FX}
</defs>"""
    # ---- front fx -----------------------------------------------------------------------
    fx = ""
    air = ""
    rnd = random.Random(99)
    # stink lines over the dishes and the trash
    for (X, Y, Z) in ((-1.02, 1.68, 2.56), (-1.04, 1.40, 2.16), (0.74, 1.46, 2.93), (-0.60, 0.80, 2.62)):
        x, y = pr(X, Y, Z)
        for k in range(3):
            xx = x - 26 + k * 26
            d = f"M {xx:.0f},{y:.0f} q -15,-24 0,-48 q 15,-24 0,-48 q -15,-24 0,-48"
            air += f'<path d="{d}" fill="none" stroke="{SLIME_HL}" stroke-width="5" stroke-linecap="round" opacity="{0.75 - k * 0.12:.2f}"/>'
    # flies
    for (X, Y, Z, n_) in ((-0.60, 0.95, 2.62, 5), (-1.02, 1.85, 2.56, 3), (1.06, 2.75, 2.62, 2), (0.74, 1.6, 2.93, 2)):
        x0, y0 = pr(X, Y, Z)
        for _ in range(n_):
            x, y = x0 + rnd.uniform(-95, 95), y0 + rnd.uniform(-110, 40)
            air += f'<path d="M {x - 30:.0f},{y + 14:.0f} q 12,-26 30,-14" fill="none" stroke="#9FB4E8" stroke-width="2" stroke-dasharray="3 6" opacity="0.8"/>'
            air += f'<ellipse cx="{x:.0f}" cy="{y:.0f}" rx="5.5" ry="4" fill="{INK2}"/>'
            air += f'<path d="M {x - 2:.0f},{y - 3:.0f} l -7,-8 M {x + 2:.0f},{y - 3:.0f} l 7,-8" stroke="#DCE8FF" stroke-width="2.6" stroke-linecap="round"/>'
    # cobwebs in the top corners
    for (ox, oy, sx_) in ((0, 0, 1), (CW, 0, -1)):
        for a in range(8, 90, 16):
            r = 330
            fx += f'<path d="M {ox},{oy} L {ox + sx_ * r * math.cos(math.radians(a)):.0f},{oy + r * math.sin(math.radians(a)):.0f}" stroke="#8FA6E0" stroke-width="2" opacity="0.5"/>'
        for r in (90, 170, 250, 320):
            pts = [(ox + sx_ * r * math.cos(math.radians(a)) * (0.92 if i % 2 else 1), oy + r * math.sin(math.radians(a)) * (0.92 if i % 2 else 1))
                   for i, a in enumerate(range(8, 90, 8))]
            fx += f'<path d="{PL(pts)}" fill="none" stroke="#8FA6E0" stroke-width="2" opacity="0.5"/>'
    # floating dust / sparkle in the moonlight
    for _ in range(46):
        x, y = rnd.uniform(60, CW - 60), rnd.uniform(500, 2300)
        fx += f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{rnd.choice((2, 2.6, 3.4, 4.4))}" fill="{rnd.choice(("#FFFFFF", SKY_HL, SKYBLUE))}" opacity="{rnd.uniform(0.35, 0.85):.2f}"/>'
    sxs, sys_ = star_xy
    fx += f'<circle cx="{sxs:.0f}" cy="{sys_:.0f}" r="70" fill="url(#gBloom)"/>'
    mh = to_screen(-226, 760 - 30)
    for (x, y, r) in ((sxs + 30, sys_ - 32, 16), (mh[0] - 110, mh[1] - 60, 24), (mh[0] + 120, mh[1] - 120, 16), (mh[0] - 40, mh[1] - 230, 13),
                      (1262, 1010, 20), (300, 800, 16)):
        fx += f'<path d="{P(B.star_pts(x, y, r, r * 0.2, rot=-90, n=4))}" fill="#FFFFFF" stroke="{SKYBLUE}" stroke-width="3" stroke-linejoin="round"/>'
    # edge speed lines in front + vignette
    fx += speed_lines(chest, 60, 1050, 2400, 8, ["#FFFFFF", SKY_HL], wmax=18, op=(0.35, 0.8))
    fx += f'<rect width="{CW}" height="{CH}" fill="url(#gVig)"/>'
    fx += f'<rect width="{CW}" height="300" fill="url(#gTop)"/>'
    bg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{CW}" height="{CH}" viewBox="0 0 {CW} {CH}">{defs}'
          f'<g filter="url(#wobbg)">{background(moon, chest)}</g>'
          f'<rect width="{CW}" height="{CH}" fill="url(#gBack)"/>'
          f'{speed_lines(chest, 110, 640, 2300, 4, ["#FFFFFF", SKYBLUE, SKY_HL], wmax=13, op=(0.16, 0.5))}'
          f'{air}</svg>')
    fxs = f'<svg xmlns="http://www.w3.org/2000/svg" width="{CW}" height="{CH}" viewBox="0 0 {CW} {CH}">{fx}</svg>'

    return f"""<!DOCTYPE html><html><head><meta charset="utf-8"><title>Scene 01 - Munich winter night kitchen</title><style>
html,body{{margin:0;background:#000}}
#stage{{position:relative;width:{CW}px;height:{CH}px;overflow:hidden;background:{C_CEIL}}}
#stage>svg{{position:absolute;left:0;top:0}}
#figwrap{{position:absolute;left:0;top:0;width:{CW}px;height:{CH}px;filter:url(#figFx)}}
.figpart{{position:absolute;left:0;top:0;transform-origin:0 0}}
</style></head><body><div id="stage">{bg}{fig_svg}{fxs}</div></body></html>"""


if __name__ == "__main__":
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else HERE / "kitchen-munich-night.html"
    out.write_text(build_html(), encoding="utf-8")
    print("wrote", out, out.stat().st_size, "bytes")
