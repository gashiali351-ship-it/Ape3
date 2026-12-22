#!/usr/bin/env python3
"""
Legt die Sprecher-Aufnahme auf die Szenen und mischt sie mit der Musik.

    python3 scripts/sprecher.py        (vorher: python3 scripts/musik.py)

Eingang:  audio-quelle/sprecher-original.mp3   Aufnahme aus ElevenLabs, am Stück
          public/audio/musik.mp3               aus scripts/musik.py
Ausgang:  public/audio/ton.mp3                 fertige Tonspur fürs Video

Die Aufnahme wird an den Sprechpausen in Zeilen geteilt, jede Zeile startet an
ihrer Szene. Solange gesprochen wird, tritt die Musik zurück.

Neue Aufnahme? Pausen ausgeben lassen und die Tabelle SCHNITT anpassen:
    ffmpeg -i audio-quelle/sprecher-original.mp3 -af silencedetect=noise=-38dB:d=0.18 -f null -
Braucht numpy, scipy und ffmpeg.
"""
import pathlib
import re
import subprocess

import numpy as np
from scipy.ndimage import maximum_filter1d, uniform_filter1d
from scipy.signal import butter, sosfilt, sosfiltfilt

SR = 44100
WURZEL = pathlib.Path(__file__).resolve().parent.parent
AUFNAHME = WURZEL / "audio-quelle" / "sprecher-original.mp3"
MUSIK = WURZEL / "public" / "audio" / "musik.mp3"
ZIEL = WURZEL / "public" / "audio" / "ton.mp3"

# (Aufnahme von, Aufnahme bis, Start im Video) in Sekunden – geschnitten wird mitten in den Pausen
SCHNITT = [
    (0.00, 2.50, 0.10),  # Winter-Check? Wir haben alles.                 Intro ab 0 s
    (2.68, 6.78, 2.92),  # Schlieren bei Regen? Neue Scheibenwischer. …   Block ab 3 s
    (7.02, 9.85, 7.12),  # Motor durstig? (lacht) Dann gib ihm Öl.        Block ab 7 s
    (9.97, 14.25, 10.52),  # (atmet aus) Scheibe zugefroren? Enteiser …   Block ab 11 s
    (14.47, 17.68, 15.02),  # Ab in die Berge? Schneeketten. …            Block ab 15 s
    (17.86, 24.20, 18.35),  # Auto Parts Express. Adresse. Slogan.        Outro ab 19 s
]

STIMME_LUFS = -16.0  # Lautheit der Stimme
MUSIK_LUFS = -15.0  # Musik in den Sprechpausen
DUCK_DB = 5.0  # so weit tritt die Musik unter der Stimme zurück …
MITTEN_DB = 2.0  # … und zusätzlich dort, wo Sprache liegt (700–4500 Hz)
ZIEL_LUFS = -14.0  # fertige Tonspur, üblich für Reels und TikTok
DECKE_DB = -1.5  # höchste Spitze der fertigen Tonspur


def lade(pfad, kanaele):
    roh = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(pfad), "-f", "f32le", "-ac", str(kanaele), "-ar", str(SR), "-"],
        capture_output=True,
        check=True,
    ).stdout
    return np.frombuffer(roh, dtype=np.float32).astype(np.float64).reshape(-1, kanaele)


def lautheit(x):
    """Lautheit in LUFS (EBU R128), gemessen mit ffmpeg"""
    r = subprocess.run(
        ["ffmpeg", "-hide_banner", "-nostats", "-f", "f32le", "-ar", str(SR), "-ac", str(x.shape[1]), "-i", "-", "-af", "ebur128", "-f", "null", "-"],
        input=x.astype("<f4").tobytes(),
        capture_output=True,
        check=True,
    )
    return float(re.findall(r"I:\s+(-?[\d.]+) LUFS", r.stderr.decode())[-1])


def begrenzen(x, decke_db):
    """Vorausschauender Begrenzer: nimmt nur die Spitzen über der Decke zurück"""
    fenster = int(0.006 * SR)
    spitze = maximum_filter1d(np.abs(x).max(axis=1), fenster)
    gain = np.minimum(1.0, 10 ** (decke_db / 20) / np.maximum(spitze, 1e-9))
    return x * uniform_filter1d(gain, fenster)[:, None]


def auf_lautheit(x, ziel_lufs, decke_db):
    """Hebt auf die Ziel-Lautheit an und begrenzt die Spitzen (zwei Durchgänge, weil der Begrenzer etwas Pegel kostet)"""
    aus = x
    for _ in range(3):
        x = x * 10 ** ((ziel_lufs - lautheit(aus)) / 20)
        aus = begrenzen(x, decke_db)
    return aus


def db(x):
    return 10 ** (x / 20)


# ── Musik ──────────────────────────────────────────────────────────────────
musik = lade(MUSIK, 2)
n = len(musik)
musik = musik * db(MUSIK_LUFS - lautheit(musik))

# ── Stimme auf die Szenen legen ────────────────────────────────────────────
aufnahme = lade(AUFNAHME, 1)[:, 0]
stimme = np.zeros(n)
blende = int(0.02 * SR)
for von, bis, start in SCHNITT:
    stueck = aufnahme[int(von * SR) : int(bis * SR)].copy()
    stueck[:blende] *= np.linspace(0, 1, blende)
    stueck[-blende:] *= np.linspace(1, 0, blende)
    i = int(start * SR)
    if i + len(stueck) > n:
        raise SystemExit(f"Zeile ab {start} s ragt über das Video hinaus ({(i + len(stueck)) / SR:.2f} s > {n / SR:.2f} s)")
    stimme[i : i + len(stueck)] += stueck
    print(f"  Aufnahme {von:5.2f}–{bis:5.2f} s  →  Video {start:5.2f}–{start + len(stueck) / SR:5.2f} s")

stimme = sosfilt(butter(2, 70, btype="highpass", fs=SR, output="sos"), stimme)
stimme = auf_lautheit(stimme[:, None], STIMME_LUFS, -2.0)

# ── Musik unter der Stimme zurücknehmen ────────────────────────────────────
pegel = np.sqrt(uniform_filter1d(stimme[:, 0] ** 2, int(0.02 * SR)))
aktiv = (pegel > db(-42)).astype(float)
vor, nach = int(0.08 * SR), int(0.22 * SR)  # Musik weicht kurz vorher und kommt erst danach zurück
aktiv = maximum_filter1d(aktiv, vor + nach)
versatz = (nach - vor) // 2
aktiv = np.concatenate([np.zeros(versatz), aktiv[:-versatz]])
aktiv = uniform_filter1d(aktiv, int(0.24 * SR))[:, None]

mitten = sosfiltfilt(butter(2, [700, 4500], btype="bandpass", fs=SR, output="sos"), musik, axis=0)
musik = ((musik - mitten) + mitten * db(-MITTEN_DB * aktiv)) * db(-DUCK_DB * aktiv)

# Kontrolle: Abstand zwischen Stimme und Musik dort, wo das Ohr Sprache versteht
sprachband = butter(2, [300, 4000], btype="bandpass", fs=SR, output="sos")
spricht = pegel > db(-42)
abstand = 20 * np.log10(
    np.sqrt(np.mean(sosfilt(sprachband, stimme[:, 0])[spricht] ** 2))
    / np.sqrt(np.mean(sosfilt(sprachband, musik.mean(axis=1))[spricht] ** 2))
)

# ── Mischen und auf Sendelautstärke bringen ────────────────────────────────
mix = auf_lautheit(musik + stimme, ZIEL_LUFS, DECKE_DB)
subprocess.run(
    ["ffmpeg", "-y", "-v", "error", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", "-codec:a", "libmp3lame", "-b:a", "192k", str(ZIEL)],
    input=mix.astype("<f4").tobytes(),
    check=True,
)
print(f"OK: {ZIEL}  ({n / SR:.1f} s, {lautheit(mix):.1f} LUFS, Stimme im Sprachband {abstand:.1f} dB über der Musik)")
