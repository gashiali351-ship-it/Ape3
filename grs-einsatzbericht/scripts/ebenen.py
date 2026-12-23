#!/usr/bin/env python3
"""Trennt Anime-Bilder in zwei Ebenen: Figur (freigestellt mit rembg) und Hintergrund (Loch gefuellt).

Aufruf (von scripts/lib/ebenen.ts):  python3 ebenen.py  < auftraege.json  > ergebnisse.json
  Auftrag:  {"ein": "...png", "figur": "...png", "hintergrund": "...jpg"}
  Ergebnis: {"abdeckung": 0.2, "sicher": 0.95, "kasten": [x0, y0, x1, y1]}   (Anteile des Bildes, 0..1)
            kasten ist null, wenn keine Figur da ist ("grund": "keine") oder die Freistellung
            lueckenhaft waere ("grund": "unsicher") – dann bleibt das Bild eine Ebene.

Einmalig noetig:  pip install "rembg[cpu]"
Das Modell (isnet-anime, ca. 170 MB) laedt rembg beim ersten Lauf selbst.
"""
import json
import os
import sys

try:
    import numpy as np
    from PIL import Image, ImageFilter, ImageOps
    from rembg import new_session, remove
    from scipy import ndimage
except ImportError as fehler:  # Rueckgabe 3: von ebenen.ts als "nicht eingerichtet" erkannt
    print(f"FEHLT: {fehler}", file=sys.stderr)
    sys.exit(3)

# Speziell auf Anime-Figuren trainiert. Das Standardmodell (u2net) erkennt gezeichnete Figuren oft gar nicht.
MODELL = os.environ.get("REMBG_MODELL", "isnet-anime")
# So viel der gefundenen Flaeche muss das Modell sicher als Figur erkennen. Darunter fehlen Arme oder Beine,
# oder die Figur waere halb durchsichtig – das sieht in Bewegung schlimmer aus als gar kein Parallax.
SICHER = 0.8


def saeubere(alpha: np.ndarray) -> np.ndarray:
    """Wirft Kruemel weg: nur zusammenhaengende Flaechen ab 8 % der groessten bleiben."""
    fest = alpha > 96
    marken, anzahl = ndimage.label(fest)
    if anzahl == 0:
        return np.zeros_like(alpha)
    flaechen = ndimage.sum(fest, marken, index=np.arange(1, anzahl + 1))
    behalten = np.zeros(anzahl + 1, dtype=bool)
    behalten[1:] = flaechen >= flaechen.max() * 0.08
    kern = behalten[marken]
    # weiche Kante der behaltenen Flaechen mitnehmen
    naehe = ndimage.binary_dilation(kern, iterations=6)
    return np.where(naehe, alpha, 0).astype(np.uint8)


def fuelle(bild: np.ndarray, loch: np.ndarray) -> np.ndarray:
    """Fuellt das Loch hinter der Figur aus der Umgebung (Pyramide: grob zusammenfassen, fein zurueckholen).
    Das Ergebnis ist weich, kein Kunstwerk: es blitzt nur am Rand hervor, wenn sich die Figur bewegt."""
    farbe = bild.astype(np.float32) * (1 - loch)[..., None]
    gewicht = (1 - loch).astype(np.float32)
    stufen = [(farbe, gewicht)]
    while min(stufen[-1][1].shape) > 2:
        f, g = stufen[-1]
        h, w = (g.shape[0] + 1) // 2 * 2, (g.shape[1] + 1) // 2 * 2
        f = np.pad(f, ((0, h - g.shape[0]), (0, w - g.shape[1]), (0, 0)))
        g = np.pad(g, ((0, h - g.shape[0]), (0, w - g.shape[1])))
        stufen.append((f.reshape(h // 2, 2, w // 2, 2, 3).sum(axis=(1, 3)), g.reshape(h // 2, 2, w // 2, 2).sum(axis=(1, 3))))
    voll = None
    for f, g in reversed(stufen):
        mittel = f / np.maximum(g, 1e-6)[..., None]
        if voll is not None:
            hoch = np.asarray(Image.fromarray(np.clip(voll, 0, 255).astype(np.uint8)).resize((g.shape[1], g.shape[0]), Image.BILINEAR), dtype=np.float32)
            deckung = np.clip(g, 0, 1)[..., None]
            mittel = mittel * deckung + hoch * (1 - deckung)
        voll = mittel
    return voll


def stelle_frei(sitzung, bild: Image.Image):
    """Maske der Figur plus: Abdeckung (Anteil des Bildes) und Sicherheit (Anteil der Maske, der voll deckt)."""
    alpha = saeubere(np.asarray(remove(bild, session=sitzung, only_mask=True).convert("L")))
    flaeche = int((alpha > 64).sum())
    sicher = float((alpha > 224).sum() / flaeche) if flaeche else 0.0
    return alpha, float((alpha > 128).mean()), sicher


def trenne(sitzung, auftrag: dict) -> dict:
    bild = Image.open(auftrag["ein"]).convert("RGB")
    alpha, abdeckung, sicher = stelle_frei(sitzung, bild)
    if sicher < SICHER or abdeckung < 0.012:
        # zweiter Versuch am gespiegelten Bild: das Modell sieht dieselbe Figur dann oft besser
        zweite = stelle_frei(sitzung, ImageOps.mirror(bild))
        if zweite[2] * min(zweite[1], 0.05) > sicher * min(abdeckung, 0.05):
            alpha, abdeckung, sicher = np.ascontiguousarray(zweite[0][:, ::-1]), zweite[1], zweite[2]
    ergebnis = {"abdeckung": round(abdeckung, 4), "sicher": round(sicher, 3), "kasten": None}
    if abdeckung < 0.012 or abdeckung > 0.8:
        # keine Figur im Bild (z. B. Totale auf ein Haus) oder alles ist "Figur": Bild bleibt eine Ebene
        return {**ergebnis, "grund": "keine"}
    if sicher < SICHER:
        return {**ergebnis, "grund": "unsicher"}

    h, w = alpha.shape
    # Rahmen der Figur: nur was voll deckt, ohne duenne Auslaeufer (Bodenschatten, Leuchtsaum sind halb durchsichtig)
    kern = ndimage.binary_opening(alpha > 224, iterations=max(2, round(w * 0.004)))
    ys, xs = np.nonzero(kern if kern.any() else alpha > 128)
    kasten = [float(xs.min() / w), float(ys.min() / h), float((xs.max() + 1) / w), float((ys.max() + 1) / h)]

    # Figur: deckend machen (keine halb durchsichtigen Stellen), Kante 1 px einziehen gegen Hintergrundsaum
    hart = np.clip((alpha.astype(np.float32) - 96) * (255 / 80), 0, 255).astype(np.uint8)
    kante = Image.fromarray(hart).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
    aus = bild.convert("RGBA")
    aus.putalpha(kante)
    aus.save(auftrag["figur"], optimize=True)

    # Hintergrund: Loch grosszuegig (ca. 1,6 % der Breite) aufweiten, damit auch Kontur und Leuchtsaum verschwinden
    rand = max(6, round(w * 0.016))
    loch = ndimage.binary_dilation(alpha > 24, iterations=rand)
    gefuellt = fuelle(np.asarray(bild), loch.astype(np.float32))
    weich = np.asarray(Image.fromarray((loch * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(rand * 0.5)), dtype=np.float32)[..., None] / 255
    weich = np.maximum(weich, loch[..., None].astype(np.float32))
    fertig = np.asarray(bild, dtype=np.float32) * (1 - weich) + gefuellt * weich
    Image.fromarray(np.clip(fertig, 0, 255).astype(np.uint8)).save(auftrag["hintergrund"], quality=92, subsampling=0)
    return {**ergebnis, "kasten": kasten}


def main() -> None:
    print("EBENEN-START", file=sys.stderr)  # daran erkennt ebenen.ts, dass wirklich dieses Skript lief
    auftraege = json.load(sys.stdin)
    # rembg schreibt Ladebalken auf stdout: fuer die Dauer der Arbeit auf stderr umlenken
    echt = os.dup(1)
    os.dup2(2, 1)
    try:
        sitzung = new_session(MODELL)
        ergebnisse = [trenne(sitzung, a) for a in auftraege]
    finally:
        sys.stdout.flush()
        os.dup2(echt, 1)
    json.dump(ergebnisse, sys.stdout)


if __name__ == "__main__":
    main()
