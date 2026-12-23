# GRS Einsatzbericht – so machst du ein neues Video

## Einmalig einrichten

1. [Node.js](https://nodejs.org) installieren (Version 22 oder neuer).
2. Nur Mac: im Terminal `xcode-select --install` ausführen (braucht Whisper).
3. Im Ordner `grs-einsatzbericht`: `npm install`

Beim ersten Render werden zusätzlich ein Browser und das Whisper-Sprachmodell (ca. 1,5 GB) geladen. Danach läuft alles lokal.

## Jedes neue Video

1. **Medien tauschen**
   - `input/fotos/` – echte Fotos und Handyvideos (jpg, png, heic, mp4, mov)
   - `input/voiceover.mp3` – Sprachaufnahme, 30–80 s
   - `input/ki/` – die 3D-Szenen. Die liegen schon da und können bleiben. Eigene Clips oder Bilder gehen auch.
2. **`input/script.json` anpassen** (siehe unten)
3. **`input/trailer.json` anpassen** (Texte für Trailer und Aufruf)
4. **`npm run render`** – das fertige Video liegt in `out/`

Länge, Schnitt, Untertitel, Datum, Karte, Musik und Sounds passieren automatisch.
`logo-grs.png` und `musik.mp3` bleiben einfach liegen. Die Akzentfarbe wird bei jedem Lauf aus dem Blau im Logo gelesen.

## script.json

Eine Liste von Szenen in der Reihenfolge, in der sie im Video kommen:

```json
[
  { "typ": "ki",   "datei": "anfahrt.mp4", "ort": "MÜNCHEN" },
  { "typ": "ki",   "datei": "haus.mp4",    "zahl": "1 SPÜLE" },
  { "typ": "foto", "datei": "spuele-vorher.mp4",  "phase": "vorher",  "bei": "Und da steht sie" },
  { "typ": "foto", "datei": "spuele-nachher.jpg", "phase": "nachher", "paar": "spuele-vorher.jpg" }
]
```

| Feld | Bedeutung |
|---|---|
| `typ` | `ki` (sucht in `input/ki`) oder `foto` (sucht in `input/fotos`, bekommt das Label „ECHTES FOTO“ bzw. „ECHTES VIDEO“) |
| `datei` | Dateiname |
| `phase` | bei Fotos Pflicht: `vorher` oder `nachher` |
| `ort` | Stadtteil oder „MÜNCHEN“. Gilt weiter, bis eine Szene einen neuen nennt. Der erste bestimmt die Karte im Intro. |
| `paar` | nur bei `nachher`: das passende Vorher-Foto, daraus wird der Wischer (beides Bilder, keine Clips) |
| `zahl` | große Anzeigetafel, z. B. `"3 ZIMMER"`. Hier wird hart geschnitten. |
| `bei` | **Stichwort:** Die Szene startet, wenn diese Wörter gesprochen werden. |
| `ab` | nur Clips: erst ab dieser Sekunde benutzen, z. B. `4.5` |
| `uebergang` | `blende`, `schnitt` oder (nur Fotos) `kachel`. Ohne Angabe: 3D-Szenen blenden weich über, Zahlen schneiden hart, Fotos fliegen als Kachel rein. |
| `dauer` | feste Länge in Sekunden (selten nötig) |

Ohne `bei` werden die Szenen gleichmäßig verteilt. Setz es bei den wichtigen Szenen, dann passen Bild und Ton zusammen.

**Wie viele Szenen?** Faustregel: Sekunden der Aufnahme ÷ 3,5. Zu wenig oder zu viel meldet das Programm.

**Fotos:** Hochformat. Vorher und Nachher vom selben Standpunkt, sonst wirkt der Wischer nicht. Handyvideos in 4K aufnehmen, 720p wird im Vollbild weich.

## Trailer, Hinweis und Aufruf

Alle Texte stehen in `input/trailer.json`:

| Feld | Bedeutung |
|---|---|
| `trailer.satz` | großer Satz in der Montage, kommt Wort für Wort (am besten 4–6 Wörter) |
| `trailer.frage` | Frage auf dem Standbild |
| `trailer.rueckblende` | Tafel nach dem Zurückspulen. Die Uhr dreht um genau so viele Stunden zurück, wie da stehen. |
| `trailer.fokus` | Ziel des Crash-Zooms im Vorher-Foto: Prozent von links, Prozent von oben |
| `hinweis` | kleiner Text oben rechts, kurz vor der Hälfte |
| `aufruf.frage` | große Frage, während die Figur in die Kamera zeigt |
| `aufruf.zeilen` | eine oder zwei Zeilen darunter |

- Vorher- und Nachher-Bild nimmt der Trailer automatisch aus der Szene mit `paar`.
- Einen Teil weglassen: den Block `trailer`, `hinweis` oder `aufruf` löschen. Ohne die Datei startet das Video direkt mit der Karte.
- **Bei jedem Einsatz anpassen:** Raum („Spüle“, „Dusche“ …), das Stichwort für die Nachricht und die Stunden. Was da steht, muss stimmen.
- Der Pfeil zielt auf den Folgen-Knopf der TikTok-App. Bei Instagram sitzt der Knopf woanders.

## 3D-Szenen

Zwölf fertige Szenen, die ersten acht je 5 Sekunden:

| Datei | Was passiert |
|---|---|
| `anfahrt.mp4` | GRS-Wagen fährt vor und bremst |
| `gehweg.mp4` | Figur geht mit Eimer die Straße entlang |
| `haus.mp4` | Totale auf das Haus, gut für Zahlen |
| `klingeln.mp4` | Arm hebt sich, Finger klingelt, Licht geht an |
| `tuer.mp4` | Tür geht auf, Figur winkt und tritt ein |
| `material.mp4` | Eimer auf die Platte, Griff zum Schwamm, gut für Zahlen |
| `schrubben.mp4` | Arm kreist im Becken |
| `fertig.mp4` | Daumen hoch, Spüle glänzt |
| `kundin-schreck.mp4` | Trailer: Kundin schlägt die Hände vors Gesicht |
| `kundin-staunt.mp4` | Trailer: Kundin fällt die Kinnlade runter |
| `handschuhe.mp4` | Trailer: Figur zieht den Handschuh fest, Blick in die Kamera |
| `zeigt.mp4` | Aufruf: Figur zeigt mit dem Finger in die Kamera |

`npm run szenen` rendert sie neu, `npm run szenen -- klingeln` nur eine. Nötig ist das nur, wenn du das Logo oder etwas in `src/szenen3d/` änderst.

## Untertitel korrigieren

Nach dem ersten Lauf liegt der erkannte Text in `input/untertitel.json`. Tippfehler dort im Feld `text` ändern und neu rendern. Die Korrektur bleibt, bis du `voiceover.mp3` tauschst.
Die Zeiten rasten automatisch an den Sprechpausen der Aufnahme ein.
Getrennt wird nur an Satzzeichen, Sprechpausen und zwischen Satzteilen. Fehlt ein Umbruch, setz im Feld `text` ein Komma oder einen Punkt.
„GRS“ wird automatisch richtig geschrieben. Andere Wörter, die Whisper immer wieder falsch versteht, kommen in `src/config.ts` unter `WOERTERBUCH`.

## Nützliche Befehle

| Befehl | Wirkung |
|---|---|
| `npm run render` | fertiges Video, 1080×1920 |
| `npm run render -- --schnell` | halbe Auflösung zum schnellen Prüfen |
| `npm run render -- --datum 22.12.` | anderes Datum als heute |
| `npm run szenen` | 3D-Szenen neu rendern |
| `npm run vorschau` | Vorschau im Browser mit Zeitleiste |

Zeiten, Lautstärken und Texte stehen gesammelt in `src/config.ts`.

## Vor dem Posten

- **Musik** in `input/` ist Demo-Material.
- **KI-Stimme (ElevenLabs):** gewerblich nur mit Bezahltarif. Den Text nur **einmal** in die Aufnahme nehmen und als `input/voiceover.mp3` speichern. Danach `untertitel.json` kontrollieren.
- **Remotion-Lizenz:** kostenlos nur für Einzelpersonen und Firmen mit bis zu 3 Mitarbeitern. Ab 4 Mitarbeitern brauchst du eine Firmenlizenz: https://www.remotion.dev/docs/license/pricing
- Aufnahmen aus Kundenwohnungen nur mit Einverständnis. In `input/fotos` gehören ausschließlich echte Aufnahmen, denn „ECHTES FOTO“ ist eine Werbeaussage. Der Ordner wird nicht ins Git-Repository übernommen.
- TikTok und Instagram verlangen bei realistisch wirkenden KI-Bildern die KI-Kennzeichnung.
- Die Zeile „© OpenStreetMap-Mitwirkende“ im Intro muss bleiben, das verlangt die Lizenz der Kartendaten.
