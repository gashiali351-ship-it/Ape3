# GRS Einsatzbericht – so machst du ein neues Video

Die Vorlage läuft im **ANIME-MODUS**: Bildszenen sind fertige Anime-Bilder, die Bewegung und alle Effekte kommen aus dem Code.
Wie jedes Video aussehen muss (Farben, Effekte, Timing, Regeln für die Bilder), steht in [STYLE.md](STYLE.md).

## Einmalig einrichten

1. [Node.js](https://nodejs.org) installieren (Version 22 oder neuer).
2. [Python](https://www.python.org/downloads/) installieren (3.10 oder neuer), dann im Terminal: `pip install "rembg[cpu]"`
   Damit wird in jedem Anime-Bild die Figur freigestellt.
3. Nur Mac: im Terminal `xcode-select --install` ausführen (braucht Whisper).
4. Im Ordner `grs-einsatzbericht`: `npm install`

Beim ersten Render werden zusätzlich ein Browser, das Whisper-Sprachmodell (ca. 1,5 GB) und das Freistell-Modell (ca. 170 MB) geladen. Danach läuft alles lokal.

## Jedes neue Video

1. **Medien tauschen**
   - `input/anime/` – die Anime-Bilder: `szene01.png`, `szene02.png` … (Hochformat 9:16)
   - `input/fotos/` – echte Fotos und Handyvideos (jpg, png, heic, mp4, mov)
   - `input/voiceover.mp3` – Sprachaufnahme, 30–80 s
2. **`input/script.json` anpassen** (siehe unten)
3. **`npm run render`** – das fertige Video liegt in `out/`

Länge, Schnitt, Ebenen, Effekte, Untertitel, Datum, Karte, Musik und Sounds passieren automatisch.
`logo-grs.png` und `musik.mp3` bleiben einfach liegen. Die Akzentfarbe für HUD und Outro wird bei jedem Lauf aus dem Blau im Logo gelesen.

## script.json

Eine Liste von Szenen in der Reihenfolge, in der sie im Video kommen:

```json
[
  { "typ": "anime", "datei": "szene01.png", "ort": "MÜNCHEN", "effekt": "fahrt" },
  { "typ": "anime", "datei": "szene03.png", "zahl": "1 SPÜLE" },
  { "typ": "foto",  "datei": "spuele-vorher.mp4",  "phase": "vorher",  "bei": "Und da steht sie" },
  { "typ": "anime", "datei": "szene07.png", "effekt": "aura", "schnee": false },
  { "typ": "foto",  "datei": "spuele-nachher.jpg", "phase": "nachher", "paar": "spuele-vorher.jpg" }
]
```

| Feld | Bedeutung |
|---|---|
| `typ` | `anime` (Bild aus `input/anime`) oder `foto` (aus `input/fotos`, steht im Manga-Panel mit Label „ECHTES FOTO“ bzw. „ECHTES VIDEO“) |
| `datei` | Dateiname |
| `phase` | bei Fotos Pflicht: `vorher` oder `nachher` |
| `ort` | Stadtteil oder „MÜNCHEN“. Gilt weiter, bis eine Szene einen neuen nennt. Der erste bestimmt die Karte im Intro. |
| `paar` | nur bei `nachher`: das passende Vorher-Foto. Daraus wird das **Power-up**: Figur lädt die Aura auf, weißer Blitz, Nachher-Foto mit Sparkles (beides Bilder, keine Clips) |
| `figur` | nur mit `paar`: Anime-Bild, dessen Figur das Power-up macht. Ohne Angabe: die aus der letzten Anime-Szene davor |
| `zahl` | Zahlen-Moment im Manga-Stil, z. B. `"6 STUNDEN"`. Hier wird hart geschnitten, mit Impact-Blitz. |
| `effekt` | nur wenn es passt: `speed` (Speedlines auf die Figur zu), `fahrt` (waagrechte Speedlines), `aura` (Figur lädt auf), `glanz` (Sparkles). Mehrere als Liste: `["speed", "glanz"]` |
| `schnee` | nur Anime: `false` für Szenen in der Wohnung. Ohne Angabe schneit es. |
| `bei` | **Stichwort:** Die Szene startet, wenn diese Wörter gesprochen werden. |
| `ab` | nur Clips: erst ab dieser Sekunde benutzen, z. B. `4.5` |
| `uebergang` | `blende`, `schnitt` oder (nur Fotos) `kachel`. Ohne Angabe: Anime-Szenen blenden weich über, Zahlen schneiden hart, Fotos fliegen als Kachel rein. |
| `dauer` | feste Länge in Sekunden (selten nötig) |

Ohne `bei` werden die Szenen gleichmäßig verteilt. Setz es bei den wichtigen Szenen, dann passen Bild und Ton zusammen.

**Wie viele Szenen?** Faustregel: Sekunden der Aufnahme ÷ 3,5. Zu wenig oder zu viel meldet das Programm.

**Fotos:** Hochformat. Vorher und Nachher vom selben Standpunkt, sonst verpufft das Power-up. Handyvideos in 4K aufnehmen, 720p wird im Panel weich.

## Anime-Bilder

Jedes Bild wird beim Rendern automatisch in zwei Ebenen getrennt: Figur und Hintergrund. Daraus entstehen Kamerafahrt mit Parallax, Atmen und Schweben der Figur. Das Ergebnis wird gemerkt, bis du die Bilddatei tauschst.

- Hochformat 9:16, mindestens 1080×1920.
- Immer dieselbe Figur nach `character-sheet/character-reference-sheet.png`.
- Figur ganz im Bild, mit klarer Kontur und deutlichem Kontrast zum Hintergrund.
- **Keine** Speedlines, kein Schnee, keine Aura, kein Text im Bild. Das alles legt die Vorlage selbst darüber.

Der fertige Prompt-Baustein steht in [STYLE.md](STYLE.md), Abschnitt 4.

Meldet das Programm „Figur nicht sauber freigestellt“, läuft das Bild ohne Parallax und Aura. Dann das Bild neu erzeugen, mit der Figur klarer vom Hintergrund abgesetzt.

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
| `npm run vorschau` | Vorschau im Browser mit Zeitleiste |

Zeiten, Lautstärken, Texte und alle Werte des Anime-Looks stehen gesammelt in `src/config.ts`. Die Regeln dazu stehen in `STYLE.md`. Beides gehört zusammen.

Anderes Python benutzen: Umgebungsvariable `PYTHON_PFAD` auf das Programm setzen.

## Vor dem Posten

- **Musik** in `input/` ist Demo-Material.
- **KI-Stimme (ElevenLabs):** gewerblich nur mit Bezahltarif. Den Text nur **einmal** in die Aufnahme nehmen und als `input/voiceover.mp3` speichern. Danach `untertitel.json` kontrollieren.
- **Remotion-Lizenz:** kostenlos nur für Einzelpersonen und Firmen mit bis zu 3 Mitarbeitern. Ab 4 Mitarbeitern brauchst du eine Firmenlizenz: https://www.remotion.dev/docs/license/pricing
- Aufnahmen aus Kundenwohnungen nur mit Einverständnis. In `input/fotos` gehören ausschließlich echte Aufnahmen, denn „ECHTES FOTO“ ist eine Werbeaussage. Der Ordner wird nicht ins Git-Repository übernommen.
- **Anime-Bilder aus einem Bildgenerator:** Nutzungsrechte für gewerbliche Zwecke im Tarif des Anbieters prüfen. TikTok und Instagram verlangen bei realistisch wirkenden KI-Bildern die KI-Kennzeichnung.
- **Freistell-Modell (isnet-anime):** wird von rembg geladen. Die Lizenz des Modells vor gewerblicher Nutzung prüfen: https://github.com/SkyTNT/anime-segmentation
- Die Zeile „© OpenStreetMap-Mitwirkende“ im Intro muss bleiben, das verlangt die Lizenz der Kartendaten.
