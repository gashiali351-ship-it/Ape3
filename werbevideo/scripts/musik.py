#!/usr/bin/env python3
"""
Erzeugt die Musik für das Werbevideo – komplett synthetisch,
also frei von Rechten Dritter (keine Samples, keine fremde Melodie).

    python3 scripts/musik.py            # 4 Produkte
    python3 scripts/musik.py --produkte 5

Stil: düster und treibend, passend zur Sprecherstimme – Halftime-Beat mit tiefem Bass,
leicht verstimmter Spieluhr in a-Moll und Einschlägen auf den Schnitten.
120 BPM: Intro 3 s, jeder Produktblock 4 s (= 2 Takte), die Karte ploppt auf der Snare.
Braucht numpy, scipy und ffmpeg.
"""
import argparse
import pathlib
import subprocess
import wave

import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt

SR = 44100
BEAT = 0.5  # 120 BPM
TAKT = 4 * BEAT
S16 = BEAT / 4  # Sechzehntel
rng = np.random.default_rng(11)

p = argparse.ArgumentParser()
p.add_argument("--produkte", type=int, default=4)
p.add_argument("--intro", type=float, default=3.0)
p.add_argument("--problem", type=float, default=1.0)  # Blockbeginn bis Pop-up
p.add_argument("--loesung", type=float, default=3.0)
p.add_argument("--outro", type=float, default=6.0)
p.add_argument("--pegel", action="store_true", help="Pegel der einzelnen Spuren ausgeben")
a = p.parse_args()

BLOCK = a.problem + a.loesung
T_OUTRO = a.intro + a.produkte * BLOCK
T_ENDE = T_OUTRO + a.outro
TAKT0 = a.intro - TAKT  # Auftakt im Intro, ab dem ersten Schnitt läuft der Beat
# Der Beat läuft ins Outro hinein und endet mit einem Schlag, der bis zum Ende ausklingt
T_SCHLUSS = T_OUTRO + TAKT * max(1, int((a.outro - 1.5) // TAKT))
N = int(T_ENDE * SR)
LAENGE = N + 2 * SR
SPUREN: dict[str, np.ndarray] = {}


def filt(x, art, hz, ordnung=2):
    return sosfilt(butter(ordnung, hz, btype=art, fs=SR, output="sos"), x)


def zeit(dauer):
    return np.arange(int(dauer * SR)) / SR


def spur(name):
    if name not in SPUREN:
        SPUREN[name] = np.zeros((2, LAENGE))
    return SPUREN[name]


def dazu(name, sig, t, gain=1.0, pan=0.0):
    """Mischt ein Mono-Signal bei Sekunde t in eine Spur. pan: -1 links … +1 rechts"""
    i = int(round(t * SR))
    if i < 0 or i >= LAENGE:
        return
    sig = sig[: LAENGE - i]
    ziel = spur(name)
    ziel[0, i : i + len(sig)] += sig * gain * np.sqrt((1 - pan) / 2) * 1.414
    ziel[1, i : i + len(sig)] += sig * gain * np.sqrt((1 + pan) / 2) * 1.414


def schwingung(hz_verlauf):
    return np.sin(2 * np.pi * np.cumsum(hz_verlauf) / SR)


# ── Instrumente ────────────────────────────────────────────────────────────
def kick():
    t = zeit(0.42)
    koerper = schwingung(44 + 150 * np.exp(-t / 0.022)) * np.exp(-t / 0.16)
    klick = filt(rng.standard_normal(len(t)), "highpass", 2500) * np.exp(-t / 0.004) * 0.25
    return np.tanh((koerper + klick) * 1.6) * np.minimum(1, t / 0.0015)


def bass(hz, dauer):
    """Tiefer Bass, angezerrt – die Obertöne machen ihn auch auf Handy-Lautsprechern hörbar"""
    t = zeit(dauer)
    w = np.tanh(schwingung(hz * (1 + 0.9 * np.exp(-t / 0.018))) * 3.5)
    w = filt(w, "lowpass", 1400)
    return w * np.minimum(1, t / 0.004) * np.exp(-t / (dauer * 0.55)) * np.minimum(1, (dauer - t) / 0.03)


def snare():
    t = zeit(0.42)
    rausch = filt(rng.standard_normal(len(t)), "bandpass", [1100, 7000])
    knall = rausch * (np.exp(-t / 0.055) + 0.22 * np.exp(-t / 0.16))
    ton = schwingung(185 + 60 * np.exp(-t / 0.02)) * np.exp(-t / 0.05) * 0.7
    return (knall + ton) * np.minimum(1, t / 0.001)


def hat(laenge=0.05, abfall=0.014):
    t = zeit(laenge)
    return filt(rng.standard_normal(len(t)), "highpass", 8000, 4) * np.exp(-t / abfall)


def glocke(hz, laenge=1.4):
    """Spieluhr: unharmonische Teiltöne und leichtes Eiern in der Tonhöhe"""
    t = zeit(laenge)
    eiern = 1 + 0.0022 * np.sin(2 * np.pi * 4.3 * t + rng.random() * 6.28)
    phase = 2 * np.pi * np.cumsum(hz * eiern) / SR
    w = (
        np.sin(phase) * np.exp(-t / 0.42)
        + 0.42 * np.sin(2.0 * phase) * np.exp(-t / 0.20)
        + 0.20 * np.sin(2.76 * phase) * np.exp(-t / 0.13)
        + 0.09 * np.sin(5.40 * phase) * np.exp(-t / 0.06)
    )
    return w * np.minimum(1, t / 0.002)


def flaeche(noten, dauer, verstimmung):
    t = zeit(dauer + 0.6)
    w = np.zeros(len(t))
    for hz in noten:
        for cent in (-verstimmung, verstimmung):
            f = hz * 2 ** (cent / 1200)
            w += 2 * ((f * t + rng.random()) % 1) - 1
    w = filt(w / len(noten), "lowpass", 1400, 4)
    return w * np.minimum(1, t / 0.35) * np.minimum(1, (t[-1] - t) / 0.6)


def drone(dauer):
    """Tiefer Dauerton fürs Intro, der sich zum ersten Schnitt hin öffnet"""
    t = zeit(dauer)
    w = sum(2 * ((55.0 * 2 ** (cent / 1200) * t + rng.random()) % 1) - 1 for cent in (-9, 0, 7))
    w = w + 0.6 * (2 * ((110.4 * t) % 1) - 1)
    tief = filt(w, "lowpass", 200, 4)
    rau = filt(w, "bandpass", [260, 1100]) * (0.3 + 0.7 * t / dauer)
    return (tief + 0.9 * rau) * np.minimum(1, t / 0.25) * np.minimum(1, (dauer - t) / 0.35)


def rauschfahrt(dauer, von, bis, auf=True):
    """Rauschen mit wanderndem Filter – als Anlauf vor einem Schnitt"""
    t = zeit(dauer)
    n = rng.standard_normal(len(t))
    out = np.zeros(len(t))
    stufen = 24
    for s in range(stufen):
        lo, hi = int(len(t) * s / stufen), int(len(t) * (s + 1) / stufen)
        f = von * (bis / von) ** (s / (stufen - 1))
        seg = filt(n, "bandpass", [f * 0.7, min(f * 1.4, SR / 2 - 500)])
        out[lo:hi] = seg[lo:hi]
    huelle = (t / dauer) ** 2 if auf else (1 - t / dauer) ** 2
    return out * huelle


def einschlag(laenge=1.8):
    t = zeit(laenge)
    sub = np.tanh(schwingung(36 + 70 * np.exp(-t / 0.05)) * 2.0) * np.exp(-t / 0.5)
    krach = filt(rng.standard_normal(len(t)), "lowpass", 2400) * np.exp(-t / 0.22) * 0.5
    luft = filt(rng.standard_normal(len(t)), "highpass", 4500, 4) * np.exp(-t / 0.6) * 0.12
    return (sub + krach + luft) * np.minimum(1, t / 0.003)


def hallfahne(laenge=1.8, abfall=0.4):
    t = zeit(laenge)
    ir = filt(rng.standard_normal(len(t)), "bandpass", [350, 5500]) * np.exp(-t / abfall) * np.minimum(1, t / 0.015)
    return ir / np.sqrt(np.sum(ir**2))


# ── Harmonie: Am – Am – F – E, je ein Takt (2 s) ───────────────────────────
GIS5, A5, B5, C6, D6, DIS6, E6, F6 = 830.61, 880.00, 987.77, 1046.50, 1174.66, 1244.51, 1318.51, 1396.91
# motiv: (Achtel im Takt, Ton) – das Dis ist der Tritonus zu A, der macht es unheimlich
FOLGE = [
    dict(bass=55.00, flaeche=[110.00, 164.81, 220.00, 261.63], motiv=[(0, A5), (3, C6), (6, E6), (7, DIS6)]),  # Am
    dict(bass=55.00, flaeche=[110.00, 164.81, 220.00, 261.63], motiv=[(0, E6), (3, C6), (6, B5), (7, C6)]),  # Am
    dict(bass=43.65, flaeche=[87.31, 130.81, 220.00, 261.63], motiv=[(0, A5), (3, C6), (6, F6), (7, E6)]),  # F
    dict(bass=41.20, flaeche=[82.41, 123.47, 207.65, 246.94], motiv=[(0, GIS5), (3, B5), (6, E6), (7, D6)]),  # E
]
AM, E_DUR = FOLGE[0], FOLGE[3]


def akkord(t):
    if t >= T_SCHLUSS - 1e-6 or t < a.intro:
        return AM
    if t >= T_OUTRO - 1e-6:
        # Outro: Am, im letzten Takt vor dem Schlussschlag E – das löst sich im Schluss auf
        return E_DUR if t >= T_SCHLUSS - TAKT - 1e-6 else AM
    return FOLGE[int((t - a.intro) // TAKT) % 4]


# Fläche (trägt das ganze Stück)
t = TAKT0 - TAKT
while t < T_ENDE:
    start = max(0.0, t)
    dauer = (t + TAKT) - start
    if dauer > 0:
        ak = akkord(start + 0.01)
        for kanal, cent in ((0, 5), (1, 8)):
            f = flaeche(ak["flaeche"], dauer, cent)
            i = int(start * SR)
            f = f[: LAENGE - i]
            spur("flaeche")[kanal, i : i + len(f)] += f * 0.31
    t += TAKT

# Schlagzeug + Bass ab dem ersten Schnitt. Halftime: Snare auf der 3 – genau dort ploppt die Karte.
duck = np.ones(LAENGE)
hall_send = np.zeros(LAENGE)
ks, sn, hs, hs_offen = kick(), snare(), hat(), hat(0.16, 0.055)
takt, t = 0, a.intro
while t < T_SCHLUSS - 1e-6:
    ak = akkord(t + 0.01)
    zweiter = takt % 2 == 1
    voll = t < T_OUTRO - 1e-6  # im Outro ohne Hi-Hats: Platz für die Adresse
    # (Sechzehntel, Länge des Basstons)
    schlaege = [(0, 0.70), (6, 0.36), (9, 0.12), (10, 0.70)] if zweiter else [(0, 0.70), (6, 0.48), (10, 0.70)]
    for s, laenge in schlaege:
        ts = t + s * S16
        dazu("kick", ks, ts, 0.5)
        dazu("bass", bass(ak["bass"], laenge), ts, 0.34)
        i = int(ts * SR)
        huelle = 1 - 0.6 * np.exp(-zeit(0.4) / 0.11)
        duck[i : i + len(huelle)] = np.minimum(duck[i : i + len(huelle)], huelle[: LAENGE - i])
    dazu("snare", sn, t + 8 * S16, 0.44)
    i = int((t + 8 * S16) * SR)
    hall_send[i : i + len(sn)] += sn[: LAENGE - i] * 0.11
    if voll:
        for s in range(0, 16, 2):
            dazu("hat", hs, t + s * S16, 0.115 if s % 4 == 0 else 0.07, pan=0.3 if s % 4 else -0.2)
        if zweiter:
            for k, s in enumerate((13, 14, 14.5, 15, 15.5)):  # Wirbel in den nächsten Block
                dazu("hat", hs, t + s * S16, 0.05 + 0.014 * k, pan=0.3)
        else:
            dazu("hat", hs_offen, t + 12 * S16, 0.09, pan=0.25)
    t += TAKT
    takt += 1
spur("flaeche")[:] *= duck

# Spieluhr mit Echo
gl = np.zeros((2, LAENGE))


def glockenton(hz, ts, laut, seite):
    i = int(round(ts * SR))
    if i < 0 or i >= LAENGE:
        return
    s = (glocke(hz) + 0.3 * glocke(hz / 2))[: LAENGE - i]
    gl[seite, i : i + len(s)] += s * laut


glockenton(A5, 0.0, 0.75, 0)  # Das Video beginnt mit einem Ton, nicht mit Stille
glockenton(E6, 0.5, 0.6, 1)
takt, t = 0, TAKT0
while t < T_SCHLUSS - 1e-6:
    laut = 0.75 if t < a.intro else 1.0
    for k, (achtel, hz) in enumerate(akkord(t + 0.01)["motiv"]):
        glockenton(hz, t + achtel * BEAT / 2, laut, (takt + k) % 2)
    t += TAKT
    takt += 1
for k, hz in enumerate((A5 / 2, A5, C6, E6, A5 * 2)):  # Schlussakkord, leicht gebrochen
    glockenton(hz, T_SCHLUSS + 0.014 * k, 0.6, k % 2)
verz = int(0.375 * SR)
for kanal in (0, 1):
    echo = np.zeros(LAENGE)
    echo[verz:] = gl[1 - kanal, :-verz] * 0.4
    echo[2 * verz :] += gl[kanal, : -2 * verz] * 0.18
    spur("glocke")[kanal] += (gl[kanal] + echo) * 0.25
hall_send += (spur("glocke")[0] + spur("glocke")[1]) * 0.5
for kanal in (0, 1):
    spur("hall")[kanal] += fftconvolve(hall_send, hallfahne())[:LAENGE] * 0.5

# Intro: Dauerton, Herzschlag und Anlauf in den ersten Schnitt
dazu("drone", drone(a.intro + 0.3), 0.0, 0.12)
t = TAKT0
while 0 <= t < a.intro - 1e-6:
    dazu("kick", ks, t, 0.28)
    dazu("kick", ks, t + BEAT / 2, 0.17)
    t += 2 * BEAT
dazu("fx", rauschfahrt(1.8, 300, 7000), a.intro - 1.8, 0.11)
dazu("fx", einschlag(), a.intro, 0.55)

# Effekte passend zum Bild
wusch = np.concatenate([rauschfahrt(0.3, 500, 5200), rauschfahrt(0.34, 5200, 900, auf=False)])
ding = glocke(A5 * 2, 0.9) + 0.5 * glocke(E6 * 2, 0.9)
for k in range(a.produkte):
    start = a.intro + k * BLOCK
    dazu("fx", wusch, start - 0.22, 0.095, pan=0.25 if k % 2 else -0.25)  # Kamerafahrt zum Regal
    dazu("fx", rauschfahrt(0.3, 2000, 9000), start + a.problem - 0.3, 0.04)  # Sog vor dem Pop-up
    dazu("fx", ding, start + a.problem + 0.06, 0.12)  # Karte ploppt aus dem Regal

# Outro: Einschlag auf den Schnitt, dann Anlauf auf den Schlussschlag und ausklingen lassen
dazu("fx", rauschfahrt(0.28, 900, 7000), T_OUTRO - 0.24, 0.07)
dazu("fx", einschlag(), T_OUTRO, 0.42)
dazu("fx", rauschfahrt(1.0, 500, 8000), T_SCHLUSS - 1.0, 0.09)
dazu("fx", einschlag(2.0), T_SCHLUSS, 0.75)

if a.pegel:
    for name, s in SPUREN.items():
        laut = np.abs(s).max(axis=0) > 1e-4
        rms = np.sqrt(np.mean(s[:, laut] ** 2)) if laut.any() else 0
        print(f"  {name:8s} Spitze {20 * np.log10(np.abs(s).max() + 1e-9):6.1f} dB   RMS {20 * np.log10(rms + 1e-9):6.1f} dB")

# ── Master ─────────────────────────────────────────────────────────────────
mix = sum(SPUREN.values())[:, :N].T
mix = sosfilt(butter(2, 28, btype="highpass", fs=SR, output="sos"), mix, axis=0)
mix = np.tanh(mix * 1.4) / np.tanh(1.4)
t = np.arange(N) / SR
mix *= (np.minimum(1, t / 0.03) * np.minimum(1, (T_ENDE - t) / 1.2))[:, None]
mix *= 0.71 / np.max(np.abs(mix))  # Spitze bei -3 dBFS

ziel = pathlib.Path(__file__).resolve().parent.parent / "public" / "audio"
ziel.mkdir(parents=True, exist_ok=True)
wav = ziel / "musik.wav"
with wave.open(str(wav), "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((mix * 32767).astype("<i2").tobytes())
subprocess.run(
    ["ffmpeg", "-y", "-loglevel", "error", "-i", str(wav), "-codec:a", "libmp3lame", "-b:a", "256k", str(ziel / "musik.mp3")],
    check=True,
)
wav.unlink()
print(f"OK: {ziel / 'musik.mp3'}  ({T_ENDE:.1f} s, {a.produkte} Produkte)")
