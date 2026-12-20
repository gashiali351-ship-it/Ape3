# Werbevideo AutoPartsExpress

Hochformat 1080×1920, 30 fps, 23 s – für Reels, TikTok und WhatsApp-Status.
Gebaut mit [Remotion](https://www.remotion.dev) (React).

Fertiges Video: `out/autopartsexpress-winter.mp4`

## Ändern

Alle Texte, Preise, Öffnungszeiten und die Telefonnummer stehen in **`inhalt.ts`**.
Leere Felder (Preis, Öffnungszeiten, Telefon) werden im Video einfach weggelassen.

```bash
npm install
npm run render    # → out/autopartsexpress-winter.mp4
npm run stills    # → out/standbilder/ (Intro, Pop-up, Outro)
npm run studio    # Vorschau im Browser
```

## Aufbau

| Datei | Inhalt |
| --- | --- |
| `inhalt.ts` | Texte, Preise, Kameraziele im Foto |
| `public/fotos/laden.jpg` | das einzige Foto (Blick vom Tresen) |
| `src/kamera.ts` | Kamerafahrt über das Foto |
| `src/illustrationen/` | die vier gezeichneten Produkte (SVG, animiert) |
| `src/szenen/` | Intro, Produktblock, Outro |
| `scripts/musik.py` | erzeugt die Platzhalter-Musik |

## Musik

`public/audio/musik.mp3` ist eine Platzhalter-Spur, komplett synthetisch erzeugt
(`npm run musik`, braucht Python mit numpy/scipy und ffmpeg) – also ohne Rechte Dritter.
Eigene Musik: Datei nach `public/audio/` legen und in `inhalt.ts` eintragen.

## Hinweis zur Lizenz

Remotion ist für Einzelpersonen und Firmen bis 3 Mitarbeiter kostenlos,
größere Firmen brauchen eine Lizenz: https://www.remotion.dev/license
