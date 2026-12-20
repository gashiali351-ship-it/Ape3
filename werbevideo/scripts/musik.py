#!/usr/bin/env python3
"""
Erzeugt die Hintergrundmusik für das Werbevideo – komplett synthetisch,
also frei von Rechten Dritter (keine Samples, keine fremde Melodie).

    python3 scripts/musik.py            # 4 Produkte
    python3 scripts/musik.py --produkte 5

120 BPM: Intro 3 s, jeder Produktblock 4 s (= 2 Takte), Pop-up nach 1 s – alles liegt auf Zählzeiten.
Braucht numpy, scipy und ffmpeg.
"""
import argparse
import pathlib
import subprocess
import wave

import numpy as np
from scipy.signal import butter, sosfilt

SR = 44100
BEAT = 0.5  # 120 BPM
rng = np.random.default_rng(7)

p = argparse.ArgumentParser()
p.add_argument("--produkte", type=int, default=4)
p.add_argument("--intro", type=float, default=3.0)
p.add_argument("--problem", type=float, default=1.0)  # Blockbeginn bis Pop-up
p.add_argument("--loesung", type=float, default=3.0)
p.add_argument("--outro", type=float, default=4.0)
a = p.parse_args()

BLOCK = a.problem + a.loesung
T_OUTRO = a.intro + a.produkte * BLOCK
T_ENDE = T_OUTRO + a.outro
N = int(T_ENDE * SR)
L = np.zeros(N + SR)
R = np.zeros(N + SR)


def filt(x, art, hz, ordnung=2):
    return sosfilt(butter(ordnung, hz, btype=art, fs=SR, output="sos"), x)


def dazu(sig, t, gain=1.0, pan=0.0):
    """Mischt ein Mono-Signal bei Sekunde t ein. pan: -1 links … +1 rechts"""
    i = int(t * SR)
    if i >= len(L) or i + len(sig) <= 0:
        return
    sig = sig[: len(L) - i]
    L[i : i + len(sig)] += sig * gain * np.sqrt((1 - pan) / 2) * 1.414
    R[i : i + len(sig)] += sig * gain * np.sqrt((1 + pan) / 2) * 1.414


def zeit(dauer):
    return np.arange(int(dauer * SR)) / SR


# ── Instrumente ────────────────────────────────────────────────────────────
def kick():
    t = zeit(0.32)
    f = 46 + 120 * np.exp(-t / 0.028)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.13) * np.minimum(1, t / 0.002)


def hat(laenge=0.05, abfall=0.016):
    t = zeit(laenge)
    return filt(rng.standard_normal(len(t)), "highpass", 7500, 4) * np.exp(-t / abfall)


def clap():
    t = zeit(0.22)
    n = filt(rng.standard_normal(len(t)), "bandpass", [900, 3200])
    env = sum(np.where(t >= d, np.exp(-(t - d) / 0.012), 0) for d in (0, 0.011, 0.022))
    return n * (env * 0.5 + np.exp(-t / 0.07) * 0.5)


def bass(hz, dauer=0.21):
    t = zeit(dauer)
    w = sum(np.sin(2 * np.pi * hz * k * t) / k for k in range(1, 7))
    return filt(w, "lowpass", 320) * np.minimum(1, t / 0.006) * np.exp(-t / 0.13)


def pluck(hz):
    t = zeit(0.5)
    w = np.sin(2 * np.pi * hz * t) + 0.35 * np.sin(2 * np.pi * 2 * hz * t) + 0.12 * np.sin(2 * np.pi * 3 * hz * t)
    return w * np.minimum(1, t / 0.003) * np.exp(-t / 0.085)


def flaeche(noten, dauer, verstimmung):
    t = zeit(dauer + 0.5)
    w = np.zeros(len(t))
    for hz in noten:
        for cent in (-verstimmung, verstimmung):
            f = hz * 2 ** (cent / 1200)
            w += 2 * ((f * t + rng.random()) % 1) - 1
    w = filt(w / len(noten), "lowpass", 950, 4)
    huelle = np.minimum(1, t / 0.3) * np.minimum(1, (t[-1] - t) / 0.5)
    return w * huelle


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


def plopp():
    t = zeit(0.16)
    f = 420 + 620 * np.minimum(1, t / 0.05)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.045) * np.minimum(1, t / 0.002)


def wumms():
    t = zeit(1.4)
    f = 38 + 50 * np.exp(-t / 0.06)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.45) * np.minimum(1, t / 0.004)


# ── Harmonie: Am – F – C – G, je ein Takt (2 s). Takt 1 beginnt bei 1,0 s ───
TAKT0 = a.intro - 2.0
# Der Beat läuft noch ins Outro hinein und endet auf dem nächsten Taktanfang
T_SCHLUSS = TAKT0 + 2.0 * np.ceil((T_OUTRO - TAKT0) / 2.0 + 0.5)
AKKORDE = [
    dict(bass=55.00, flaeche=[220.00, 261.63, 329.63], arp=[440.00, 523.25, 659.25]),  # Am
    dict(bass=43.65, flaeche=[174.61, 220.00, 261.63], arp=[349.23, 440.00, 523.25]),  # F
    dict(bass=65.41, flaeche=[196.00, 261.63, 329.63], arp=[392.00, 523.25, 659.25]),  # C
    dict(bass=49.00, flaeche=[196.00, 246.94, 293.66], arp=[392.00, 493.88, 587.33]),  # G
]


def akkord(t):
    if t >= T_SCHLUSS - 1e-6:
        return AKKORDE[0]  # Schlussakkord: zurück auf Am
    return AKKORDE[int(max(0, t - TAKT0) // 2.0) % 4]


# Fläche (trägt das ganze Stück)
spur_l, spur_r = np.zeros(len(L)), np.zeros(len(L))
t = TAKT0 - 2.0
while t < T_ENDE:
    start = max(0.0, t)
    dauer = (t + 2.0) - start
    if dauer > 0:
        ak = akkord(start + 0.01)
        for spur, cent in ((spur_l, 5), (spur_r, 8)):
            f = flaeche(ak["flaeche"], dauer, cent)
            i = int(start * SR)
            f = f[: len(spur) - i]
            spur[i : i + len(f)] += f
    t += 2.0

# Schlagzeug + Bass ab dem ersten Schnitt, Kick duckt die Fläche
duck = np.ones(len(L))
ks, hs, hs_offen, cs = kick(), hat(), hat(0.14, 0.05), clap()
t = a.intro
while t < T_SCHLUSS - 1e-6:
    dazu(ks, t, 0.62)
    i = int(t * SR)
    huelle = 1 - 0.6 * np.exp(-zeit(0.4) / 0.11)
    duck[i : i + len(huelle)] = np.minimum(duck[i : i + len(huelle)], huelle[: len(duck) - i])
    dazu(hs_offen, t + BEAT / 2, 0.085, pan=0.25)
    for sechzehntel in (0.125, 0.375):
        dazu(hs, t + sechzehntel, 0.035, pan=-0.3)
    takt_pos = round(((t - TAKT0) % 2.0) / BEAT)
    if takt_pos in (1, 3):
        dazu(cs, t, 0.16)
    dazu(bass(akkord(t)["bass"]), t + BEAT / 2, 0.42)
    t += BEAT

L += spur_l * duck * 0.21
R += spur_r * duck * 0.21

# Arpeggio mit Echo – blendet im Intro ein, endet auf dem Schlussakkord
arp_l, arp_r = np.zeros(len(L)), np.zeros(len(L))
muster = [0, 1, 2, 1, 0, 2, 1, 2]
t, schritt = TAKT0, 0
while t < T_SCHLUSS - 1e-6:
    if t >= 0:
        laut = min(1.0, (t + 0.5) / a.intro) if t < a.intro else 1.0
        s = pluck(akkord(t)["arp"][muster[schritt % 8]]) * laut
        i = int(t * SR)
        seite = arp_l if schritt % 2 == 0 else arp_r
        seite[i : i + len(s)] += s[: len(seite) - i]
    t += BEAT / 2
    schritt += 1
for k, hz in enumerate(AKKORDE[0]["arp"]):
    s_ = pluck(hz)
    i = int(T_SCHLUSS * SR)
    for seite in (arp_l, arp_r):
        seite[i : i + len(s_)] += s_[: len(seite) - i] * 0.8
verz = int(0.375 * SR)
for spur, andere in ((arp_l, arp_r), (arp_r, arp_l)):
    echo = np.zeros(len(spur))
    echo[verz:] = andere[:-verz] * 0.42
    echo[2 * verz :] += spur[: -2 * verz] * 0.2
    spur += echo
L += filt(arp_l, "lowpass", 4200) * 0.105
R += filt(arp_r, "lowpass", 4200) * 0.105

# Intro: leise Hi-Hats + Anlauf in den ersten Schnitt
t = TAKT0
while t < a.intro - 1e-6:
    if t >= 0:
        dazu(hs, t + BEAT / 2, 0.05, pan=0.2)
    t += BEAT
dazu(rauschfahrt(1.6, 400, 6000), a.intro - 1.6, 0.075)

# Effekte passend zum Bild
wusch = np.concatenate([rauschfahrt(0.3, 500, 5200), rauschfahrt(0.34, 5200, 900, auf=False)])
for k in range(a.produkte):
    start = a.intro + k * BLOCK
    dazu(wusch, start - 0.22, 0.085, pan=0.25 if k % 2 else -0.25)  # Kamerafahrt zum Regal
    dazu(plopp(), start + a.problem + 0.06, 0.20)  # Karte ploppt aus dem Regal

# Outro: Schnitt-Akzent, dann Anlauf auf den Schlussakkord und ausklingen lassen
dazu(rauschfahrt(0.28, 900, 7000), T_OUTRO - 0.24, 0.08)
dazu(rauschfahrt(1.0, 500, 8000), T_SCHLUSS - 1.0, 0.07)
dazu(wumms(), T_SCHLUSS, 0.55)
dazu(filt(rng.standard_normal(int(1.6 * SR)), "highpass", 5000, 4) * np.exp(-zeit(1.6) / 0.5), T_SCHLUSS, 0.045)

# ── Master ─────────────────────────────────────────────────────────────────
mix = np.stack([L[:N], R[:N]], axis=1)
mix = sosfilt(butter(2, 28, btype="highpass", fs=SR, output="sos"), mix, axis=0)
mix = np.tanh(mix * 1.5) / np.tanh(1.5)
t = np.arange(N) / SR
mix *= (np.minimum(1, t / 0.05) * np.minimum(1, (T_ENDE - t) / 0.9))[:, None]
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
    ["ffmpeg", "-y", "-loglevel", "error", "-i", str(wav), "-codec:a", "libmp3lame", "-b:a", "192k", str(ziel / "musik.mp3")],
    check=True,
)
wav.unlink()
print(f"OK: {ziel / 'musik.mp3'}  ({T_ENDE:.1f} s, {a.produkte} Produkte)")
