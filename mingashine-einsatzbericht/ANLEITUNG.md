# Einsatzbericht – so machst du ein neues Video

## Einmalig einrichten

1. [Node.js](https://nodejs.org) installieren (Version 22 oder neuer).
2. Nur Mac: im Terminal `xcode-select --install` ausführen (braucht Whisper).
3. Im Ordner `mingashine-einsatzbericht`: `npm install`

Beim ersten Render werden zusätzlich ein Browser und das Whisper-Sprachmodell (ca. 1,5 GB) geladen. Danach läuft alles lokal.

## Jedes neue Video

1. **Medien tauschen**
   - `input/ki/` – KI-Bilder und -Clips (jpg, png, webp, mp4, mov, webm)
   - `input/fotos/` – echte Fotos (jpg, png, heic direkt vom iPhone)
   - `input/voiceover.mp3` – Sprachaufnahme, 30–80 s
2. **`input/script.json` anpassen** (siehe unten)
3. **`npm run render`** – das fertige Video liegt in `out/`

Das war's. Länge, Schnitt, Untertitel, Datum, Karte, Musik und Sounds passieren automatisch.
`logo.png` (transparent, helle Version) und `musik.mp3` bleiben einfach liegen.

## script.json

Eine Liste von Szenen in der Reihenfolge, in der sie im Video kommen:

```json
[
  { "typ": "ki",   "datei": "ki01.mp4",   "ort": "SCHWABING" },
  { "typ": "ki",   "datei": "ki02.jpg",   "zahl": "6 STUNDEN" },
  { "typ": "foto", "datei": "foto01.jpg", "phase": "vorher",  "bei": "In der Küche" },
  { "typ": "foto", "datei": "foto05.jpg", "phase": "nachher", "paar": "foto01.jpg" }
]
```

| Feld | Bedeutung |
|---|---|
| `typ` | `ki` (sucht in `input/ki`) oder `foto` (sucht in `input/fotos`, bekommt das Label „ECHTES FOTO“) |
| `datei` | Dateiname |
| `phase` | bei Fotos Pflicht: `vorher` oder `nachher` |
| `ort` | Stadtteil. Gilt weiter, bis eine Szene einen neuen nennt. Der erste bestimmt die Karte im Intro. |
| `paar` | nur bei `nachher`: das passende Vorher-Foto, daraus wird der Wischer |
| `zahl` | große Anzeigetafel, z. B. `"3 ZIMMER"`. Kommt die Zahl im Text vor, erscheint sie genau dann. |
| `bei` | **Stichwort:** Die Szene startet, wenn diese Wörter gesprochen werden. |
| `dauer` | feste Länge in Sekunden (selten nötig) |

Ohne `bei` werden die Szenen gleichmäßig verteilt. Setz es bei 3–5 wichtigen Szenen, dann passen Bild und Ton zusammen.

**Wie viele Szenen?** Faustregel: Sekunden der Aufnahme ÷ 3. Zu wenig oder zu viel meldet das Programm. Bei zu wenig Material schneidet es selbst auf Detailausschnitte.

**Fotos:** Hochformat. Vorher und Nachher vom selben Standpunkt, sonst wirkt der Wischer nicht.

## Untertitel korrigieren

Nach dem ersten Lauf liegt der erkannte Text in `input/untertitel.json`. Tippfehler dort im Feld `text` ändern und neu rendern. Die Korrektur bleibt, bis du `voiceover.mp3` tauschst.
„Mingashine“ wird automatisch richtig geschrieben. Andere Wörter, die Whisper immer wieder falsch versteht, kommen in `src/config.ts` unter `WOERTERBUCH`.

## Nützliche Befehle

| Befehl | Wirkung |
|---|---|
| `npm run render` | fertiges Video, 1080×1920 |
| `npm run render -- --schnell` | halbe Auflösung zum schnellen Prüfen |
| `npm run render -- --datum 22.12.` | anderes Datum als heute |
| `npm run vorschau` | Vorschau im Browser mit Zeitleiste |

Farben, Zeiten, Lautstärken und Texte stehen gesammelt in `src/config.ts`.

## Vor dem Posten

- **Remotion-Lizenz:** kostenlos nur für Einzelpersonen und Firmen mit bis zu 3 Mitarbeitern. Ab 4 Mitarbeitern brauchst du eine Firmenlizenz: https://www.remotion.dev/docs/license/pricing
- Das mitgelieferte Material in `input/` ist **Demo**: Fotos, Logo, Stimme und Musik sind Platzhalter, die Geschichte ist erfunden.
- Fotos aus Kundenwohnungen nur mit Einverständnis. In `input/fotos` gehören ausschließlich echte Aufnahmen, denn „ECHTES FOTO“ ist eine Werbeaussage.
- TikTok und Instagram verlangen bei realistisch wirkenden KI-Bildern die KI-Kennzeichnung. Beim Hochladen einschalten.
- Die Zeile „© OpenStreetMap-Mitwirkende“ im Intro muss bleiben, das verlangt die Lizenz der Kartendaten.
