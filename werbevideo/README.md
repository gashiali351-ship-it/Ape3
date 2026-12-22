# Werbevideo AutoPartsExpress

Hochformat 1080×1920, 30 fps, 25 s – für Reels, TikTok und WhatsApp-Status.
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
| `scripts/musik.py` | erzeugt die Musik |
| `scripts/sprecher.py` | schneidet die Sprecher-Aufnahme auf die Szenen und mischt sie mit der Musik |
| `audio-quelle/sprecher-original.mp3` | Sprecher-Aufnahme aus ElevenLabs, am Stück |

## Ton

`npm run ton` baut die Tonspur `public/audio/ton.mp3` (braucht Python mit numpy/scipy und ffmpeg):

1. `scripts/musik.py` erzeugt die Musik – komplett synthetisch, also ohne Rechte Dritter.
2. `scripts/sprecher.py` teilt die Aufnahme an den Sprechpausen, legt jede Zeile auf ihre Szene
   und nimmt die Musik zurück, solange gesprochen wird. Fertige Lautheit: −14 LUFS.

Neue Sprecher-Aufnahme: als `audio-quelle/sprecher-original.mp3` ablegen und die Tabelle `SCHNITT`
in `scripts/sprecher.py` an die neuen Pausen anpassen (der Befehl dafür steht oben im Skript).
Eigene Musik: als `public/audio/musik.mp3` ablegen und nur `python3 scripts/sprecher.py` starten.
Ohne Sprecher: in `inhalt.ts` bei `ton.datei` `"audio/musik.mp3"` eintragen.

## Hinweis zur Lizenz

Remotion ist für Einzelpersonen und Firmen bis 3 Mitarbeiter kostenlos,
größere Firmen brauchen eine Lizenz: https://www.remotion.dev/license
