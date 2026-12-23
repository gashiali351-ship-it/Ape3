#!/usr/bin/env python3
"""Stellt die Figur in den Bildern eines Clips frei, damit die Aura HINTER ihr liegen kann.

Aufruf (von scripts/lib/figur.ts):  python3 figur.py  < auftrag.json  > ergebnis.json
  Auftrag:  {"bilder": [".../bild/0000.jpg", ...], "figuren": [".../figur/0000.webp", ...]}
  Ergebnis: {"abdeckung": 0.2, "sicher": 0.93, "kasten": [[x, y, b, h], ...]}   (je Bild, Anteile 0..1)
            kasten ist null, wenn keine Figur da ist ("grund": "keine") oder die Freistellung
            lueckenhaft waere ("grund": "unsicher") – dann laeuft die Aura vereinfacht ueber dem Clip.

Einmalig noetig:  pip install "rembg[cpu]"
Das Modell (isnet-anime, ca. 170 MB) laedt rembg beim ersten Lauf selbst.
"""
import json
import os
import sys

try:
    import numpy as np
    from PIL import Image, ImageFilter
    from rembg import new_session, remove
    from scipy import ndimage
except ImportError as fehler:  # Rueckgabe 3: von figur.ts als "nicht eingerichtet" erkannt
    print(f"FEHLT: {fehler}", file=sys.stderr)
    sys.exit(3)

# Speziell auf Anime-Figuren trainiert. Das Standardmodell (u2net) erkennt gezeichnete Figuren oft gar nicht.
MODELL = os.environ.get("REMBG_MODELL", "isnet-anime")
# So viel der gefundenen Flaeche muss das Modell sicher als Figur erkennen. Darunter fehlen Arme oder Beine,
# und die Aura wuerde ueber Teile der Figur laufen.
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
    naehe = ndimage.binary_dilation(behalten[marken], iterations=3)
    return np.where(naehe, alpha, 0).astype(np.uint8)


def rahmen(alpha: np.ndarray):
    """Rahmen der Figur: nur was voll deckt, ohne duenne Auslaeufer (Bodenschatten sind halb durchsichtig)."""
    h, w = alpha.shape
    kern = ndimage.binary_opening(alpha > 224, iterations=max(2, round(w * 0.004)))
    ys, xs = np.nonzero(kern if kern.any() else alpha > 128)
    if len(xs) == 0:
        return None
    return [xs.min() / w, ys.min() / h, (xs.max() + 1 - xs.min()) / w, (ys.max() + 1 - ys.min()) / h]


def glaette(werte: np.ndarray, breite: int = 9) -> np.ndarray:
    """Gleitendes Mittel je Spalte: der Rahmen folgt der Figur, ohne zu zittern."""
    halb = breite // 2
    gepolstert = np.pad(werte, ((halb, halb), (0, 0)), mode="edge")
    kern = np.ones(breite) / breite
    return np.stack([np.convolve(gepolstert[:, s], kern, mode="valid") for s in range(werte.shape[1])], axis=1)


def main() -> None:
    print("FIGUR-START", file=sys.stderr, flush=True)  # daran erkennt figur.ts, dass wirklich dieses Skript lief
    auftrag = json.load(sys.stdin)
    bilder, figuren = auftrag["bilder"], auftrag["figuren"]
    n = len(bilder)

    # rembg schreibt Ladebalken auf stdout: fuer die Dauer der Arbeit auf stderr umlenken
    echt = os.dup(1)
    os.dup2(2, 1)
    try:
        sitzung = new_session(MODELL)
        # 1. Maske je Bild, in halber Groesse gemerkt (das Modell rechnet ohnehin nicht feiner)
        masken = []
        for i, pfad in enumerate(bilder):
            bild = Image.open(pfad).convert("RGB")
            maske = remove(bild, session=sitzung, only_mask=True).convert("L")
            masken.append(saeubere(np.asarray(maske.resize((bild.width // 2, bild.height // 2), Image.BILINEAR))))
            if i % 5 == 4 or i == n - 1:
                print(f"FORTSCHRITT {i + 1}/{n}", file=sys.stderr, flush=True)

        abdeckung = [float((m > 128).mean()) for m in masken]
        sicher = [float((m > 224).sum() / max(1, (m > 64).sum())) for m in masken]
        ergebnis = {"abdeckung": round(float(np.median(abdeckung)), 4), "sicher": round(float(np.median(sicher)), 3), "kasten": None}
        # In (fast) jedem Bild muss eine Figur stehen, die das Modell sicher erkennt
        da = float(np.mean([0.012 <= a <= 0.8 for a in abdeckung]))
        if ergebnis["abdeckung"] < 0.012 or ergebnis["abdeckung"] > 0.8:
            ergebnis["grund"] = "keine"
        elif da < 0.85 or ergebnis["sicher"] < SICHER:
            ergebnis["sicher"] = round(min(ergebnis["sicher"], da * SICHER), 3)
            ergebnis["grund"] = "unsicher"
        else:
            kaesten = []
            for i in range(n):
                # 2. Ausreisser in einem einzelnen Bild (ein Bein fehlt kurz) glaettet der Median ueber drei Bilder
                alpha = np.median(np.stack([masken[max(0, i - 1)], masken[i], masken[min(n - 1, i + 1)]]), axis=0).astype(np.uint8)
                kaesten.append(rahmen(alpha))
                # 3. Figur deckend machen und in voller Groesse speichern
                hart = np.clip((alpha.astype(np.float32) - 96) * (255 / 80), 0, 255).astype(np.uint8)
                bild = Image.open(bilder[i]).convert("RGBA")
                bild.putalpha(Image.fromarray(hart).resize(bild.size, Image.BILINEAR).filter(ImageFilter.GaussianBlur(0.8)))
                bild.save(figuren[i], "WEBP", quality=88, method=2)
            # Bilder ohne klaren Rahmen uebernehmen den vom Nachbarn
            gueltig = [k for k in kaesten if k is not None]
            if not gueltig:
                ergebnis["grund"] = "keine"
            else:
                for i in range(n):
                    if kaesten[i] is None:
                        kaesten[i] = next((kaesten[j] for j in list(range(i - 1, -1, -1)) + list(range(i + 1, n)) if kaesten[j] is not None), gueltig[0])
                ergebnis["kasten"] = [[round(float(v), 4) for v in zeile] for zeile in glaette(np.asarray(kaesten, dtype=np.float64))]
    finally:
        sys.stdout.flush()
        os.dup2(echt, 1)
    json.dump(ergebnis, sys.stdout)


if __name__ == "__main__":
    main()
