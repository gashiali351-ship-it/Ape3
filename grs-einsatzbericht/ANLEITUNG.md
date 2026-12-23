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
| `pause` | nur mit `bei`: So viele Sekunden schweigt die Stimme vor dem Stichwort, z. B. `2.2`. Gut für Spannung oder einen Weg ohne Text. |
| `nah` | nur Fotos: näher ran, `[Prozent von links, Prozent von oben, Zoom]`, z. B. `[58, 80, 1.35]`. Über 1,5 wird 720p-Material weich. |
| `uebergang` | `blende`, `schnitt` oder (nur Fotos) `kachel`. Ohne Angabe: 3D-Szenen blenden weich über, Zahlen schneiden hart, Fotos fliegen als Kachel rein. |
| `dauer` | feste Länge in Sekunden (selten nötig) |

Ohne `bei` werden die Szenen gleichmäßig verteilt. Setz es bei den wichtigen Szenen, dann passen Bild und Ton zusammen.

**Wie viele Szenen?** Faustregel: Sekunden der Aufnahme ÷ 2. Zu wenig oder zu viel meldet das Programm.

**Sätze weglassen, ohne neu aufzunehmen:** Dann steht die Liste in einem Block mit `szenen`:

```json
{
  "weglassen": ["Nicht mehr, nicht weniger."],
  "szenen": [ { "typ": "ki", "datei": "anfahrt.mp4", "ort": "MÜNCHEN" } ]
}
```

Der Satz muss genauso dastehen, wie er gesprochen wird. Satzzeichen sind egal.
Sprechpausen über 0,2 s kürzt das Programm von selbst (`pauseMax` in `src/config.ts`). `voiceover.mp3` bleibt dabei unverändert.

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

## Teaser

Das Ankündigungsvideo mit Countdown läuft getrennt vom Einsatzbericht.

1. In `input/teaser-voiceover.mp3` liegt eine KI-Stimme (Qwen3-TTS, Apache-2.0-Lizenz). Für eine eigene Aufnahme die Datei einfach ersetzen. Fehlt sie ganz, läuft der Teaser ohne Stimme und mit geschätzten Untertitel-Zeiten.
2. `npm run teaser` ausführen. Datum und „NOCH X TAGE“ rechnen sich jeden Tag neu aus. Ergebnis: `out/teaser_[Datum].mp4`

| Befehl | Wirkung |
|---|---|
| `npm run teaser` | Teaser mit dem heutigen Datum |
| `npm run teaser -- --datum 27.12.2026` | Version für einen anderen Tag |
| `npm run teaser -- --bilder` | nur fünf Standbilder nach `out/teaser_bilder/` |
| `npm run teaser -- --schnell` | halbe Auflösung zum schnellen Prüfen |

Alle Texte stehen in `input/teaser.json`. Ein `|` trennt die Untertitel-Blöcke, höchstens 4 Wörter pro Block.
Jeder Satz der Aufnahme wird automatisch auf seine Szene gelegt. Dauert er länger, wächst die Szene mit, der ganze Teaser soll unter 25 s bleiben.
Hat Whisper ein Wort falsch verstanden: `input/teaser-untertitel.json`.
Die 3D-Clips `teaser-…` werden beim ersten Lauf gerendert und danach wiederverwendet. Nach Änderungen in `src/szenen3d/` neu rendern: `npm run szenen -- teaser-fenster`.

## Spende

„Jeder Auftrag hilft doppelt“, 20 Sekunden, gleiche Figur und gleicher Stil wie das Spülen-Video.

| Befehl | Was passiert |
| --- | --- |
| `npm run spende -- --bilder` | nur vier Standbilder nach `out/spende_bilder/` |
| `npm run spende` | Video nach `out/`, fehlende 3D-Clips werden dabei gerechnet (beim ersten Mal dauert das) |
| `npm run spende -- --schnell` | halbe Auflösung zum schnellen Prüfen |

**Marke umschalten:** oben in `input/script.json` die Zeile `"brand": "GRS",` ergänzen. Ohne die Zeile gilt die zweite Marke. HUD, Aufdruck auf der Kleidung und Outro wechseln mit. Der Einsatzbericht bleibt davon unberührt.

**Zweite Marke:** Name, Spruch, Fußzeile und Logo liegen in `input/privat/` (`marke.json` und `logo.png`). Der Ordner wird bewusst nicht auf GitHub geladen, also selbst sichern. Neues Logo: `input/privat/logo.png` ersetzen (PNG mit durchsichtigem Hintergrund), die Clips mit Aufdruck werden dann neu gerechnet.

**Stimme:** In `input/spende-voiceover.mp3` liegt eine KI-Stimme (Qwen3-TTS, Apache-2.0-Lizenz). Für eine eigene Aufnahme die Datei ersetzen, die Untertitel laufen synchron. Hat Whisper ein Wort falsch verstanden: `input/spende-untertitel.json`. Ohne Aufnahme laufen Texteinblendungen mit ruhiger, selbst erzeugter Musik.

Alle Texte stehen in `input/spende.json`: `|` trennt zwei Einblendungen, `/` ist ein Zeilenumbruch. Zahlen, Prozente und Beträge lehnt das Programm ab.

## 3D-Szenen

21 fertige Szenen, je 1 bis 5 Sekunden. Passende Geräusche (Klingel, Schritte, Lichtschalter …) kommen automatisch dazu, einstellbar in `src/config.ts` unter `GERAEUSCHE`:

| Datei | Was passiert |
|---|---|
| `anfahrt.mp4` | GRS-Wagen fährt vor und bremst |
| `eimer.mp4` | Figur nimmt den Eimer neben dem Wagen |
| `gehweg.mp4` | Figur geht mit Eimer die Straße entlang |
| `haus.mp4` | Totale auf das Haus, gut für Zahlen |
| `kundin-aufgabe.mp4` | Kundin schrubbt selbst und gibt auf, gut für Zahlen |
| `klingeln.mp4` | Arm hebt sich, Finger klingelt, Licht geht an |
| `kundin-licht.mp4` | Dunkler Flur, Kundin macht Licht und freut sich |
| `tuer.mp4` | Kundin öffnet, Figur steht draußen und winkt |
| `gruss.mp4` | Handschlag im Flur |
| `flur.mp4` | Kundin geht vor und zeigt den Weg, Figur mit Eimer hinterher |
| `kueche.mp4` | Beide kommen in die Küche, Kundin zeigt auf die Spüle |
| `kundin-sorge.mp4` | Kundin will alles rausreißen, Figur winkt mit dem Finger ab |
| `material.mp4` | Eimer auf die Platte, Griff zum Schwamm, gut für Zahlen |
| `schrubben.mp4` | Arm kreist im Becken |
| `zuschauen.mp4` | Figur schrubbt, Kundin schaut mit der Tasse über die Schulter |
| `highfive.mp4` | Kundin und Figur klatschen ab |
| `fertig.mp4` | Daumen hoch, Spüle glänzt |
| `kundin-schreck.mp4` | Trailer: Kundin schlägt die Hände vors Gesicht |
| `kundin-staunt.mp4` | Kundin fällt die Kinnlade runter, Hände an die Wangen (auch im Trailer) |
| `handschuhe.mp4` | Figur zieht den Handschuh fest, Blick in die Kamera (auch im Trailer) |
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
