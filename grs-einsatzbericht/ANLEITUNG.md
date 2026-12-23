# GRS Einsatzbericht – so machst du ein neues Video

Die Vorlage läuft im **ANIME-MODUS**: Jede Szene ist ein eigener Anime-Clip mit echter Bewegung (z. B. aus Kling). Schnitt, Untertitel, Effekte und Ton kommen aus dem Code.
Wie jedes Video aussehen muss (Farben, Effekte, Timing, Regeln für die Clips), steht in [STYLE.md](STYLE.md).

## Einmalig einrichten

1. [Node.js](https://nodejs.org) installieren (Version 22 oder neuer).
2. Nur Mac: im Terminal `xcode-select --install` ausführen (braucht Whisper).
3. Im Ordner `grs-einsatzbericht`: `npm install`
4. Für die Aura: [Python](https://www.python.org/downloads/) installieren (3.10 oder neuer), dann im Terminal: `pip install "rembg[cpu]"`
   Damit wird die Figur im Aura-Clip freigestellt, und die Aura liegt hinter ihr. Ohne das läuft die Aura vereinfacht über dem Clip.

Beim ersten Render werden zusätzlich ein Browser, das Whisper-Sprachmodell (ca. 1,5 GB) und das Freistell-Modell (ca. 170 MB) geladen. Danach läuft alles lokal.

## Jedes neue Video

1. **Medien tauschen**
   - `input/clips/` – die Anime-Clips: `szene01.mp4`, `szene02.mp4` … (Hochformat 9:16), **für jede Szene ein eigener**
   - `input/fotos/` – echte Fotos und Handyvideos (jpg, png, heic, mp4, mov)
   - `input/voiceover.mp3` – Sprachaufnahme, 30–80 s
2. **`input/script.json` anpassen** (siehe unten)
3. **`npm run render`** – das fertige Video liegt in `out/`

Länge, Schnitt, Effekte, Untertitel, Datum, Karte, Musik und Sounds passieren automatisch.
`logo-grs.png` und `musik.mp3` bleiben einfach liegen. Die Akzentfarbe für HUD und Outro wird bei jedem Lauf aus dem Blau im Logo gelesen.

**Erst rendern, dann Clips machen.** Ohne Clips rendert die Vorlage eine Arbeitsfassung mit Platzhaltern (`…_PLATZHALTER.mp4`). Auf jedem Platzhalter steht, was der Clip zeigen soll, welcher Satz dazu läuft und wie lang er mindestens sein muss. Danach weißt du genau, welche Clips du brauchst.

## script.json

Eine Liste von Szenen in der Reihenfolge, in der sie im Video kommen:

```json
[
  { "typ": "clip", "datei": "szene01.mp4", "ort": "MÜNCHEN", "beschreibung": "GRS-Wagen fährt vor und bremst" },
  { "typ": "clip", "datei": "szene03.mp4", "bei": "heute eine Spüle", "zahl": "1 SPÜLE", "beschreibung": "Totale auf das Haus" },
  { "typ": "clip", "datei": "szene05.mp4", "bei": "Die Tür", "effekt": "aura", "schnee": false, "beschreibung": "…" },
  { "typ": "foto", "datei": "spuele-vorher.mp4",  "phase": "vorher",  "bei": "Und da steht sie" },
  { "typ": "clip", "datei": "szene06.mp4", "bei": "Null Ausreden", "zahl": "0 AUSREDEN", "effekt": "speed", "schnee": false, "beschreibung": "…" },
  { "typ": "foto", "datei": "spuele-nachher.jpg", "phase": "nachher", "paar": "spuele-vorher.jpg", "effekt": "glanz" }
]
```

| Feld | Bedeutung |
|---|---|
| `typ` | `clip` (aus `input/clips`) oder `foto` (aus `input/fotos`, steht im Manga-Panel mit Label „ECHTES FOTO“ bzw. „ECHTES VIDEO“) |
| `datei` | Dateiname. **Jede Datei nur in einer Szene** – auch nicht als Kopie unter anderem Namen. |
| `beschreibung` | Was der Clip zeigen soll. Steht auf dem Platzhalter, solange der Clip fehlt. |
| `phase` | bei Fotos Pflicht: `vorher` oder `nachher` |
| `ort` | Stadtteil oder „MÜNCHEN“. Gilt weiter, bis eine Szene einen neuen nennt. Der erste bestimmt die Karte im Intro. |
| `bei` | **Stichwort:** Die Szene beginnt mit dem Satz, in dem diese Wörter gesprochen werden. |
| `zahl` | Zahlen-Moment im Manga-Stil, z. B. `"6 STUNDEN"`, mit Impact-Blitz. Schlägt ein, wenn die Zahl gesprochen wird. |
| `effekt` | nur gezielt: `aura` (Szene 5), `speed` (Speedlines, Szene 6), `glanz` (Sparkles auf dem Nachher-Foto). Ohne Eintrag läuft kein Effekt. |
| `paar` | nur bei `nachher`: das passende Vorher-Foto. Daraus wird der **Wischer** von Vorher zu Nachher (beides Bilder, keine Clips). |
| `schnee` | nur Clips: `false` für Szenen in der Wohnung oder wenn es im Clip schon schneit. Ohne Angabe schneit es. |
| `ab` | nur Clips und Handyvideos: erst ab dieser Sekunde benutzen, z. B. `4.5` |
| `uebergang` | `blende`, `schnitt` oder (nur Fotos) `kachel`. Ohne Angabe: Clips schneiden hart auf den Satz, Fotos fliegen als Kachel rein. |
| `dauer` | Wunschlänge in Sekunden (selten nötig). Der Schnitt rastet trotzdem auf einen Satzanfang ein. |

**Der Schnitt folgt dem Satz.** Der Clip wechselt genau dann, wenn der Untertitel zum nächsten Satz springt. Mit `bei` bestimmst du, mit welchem Satz eine Szene beginnt. Szenen ohne `bei` verteilt das Programm auf die übrigen Satzanfänge.

**Wie viele Szenen?** Faustregel: Sekunden der Aufnahme ÷ 3,5 – und nie mehr Szenen als Sätze. Zu wenig oder zu viel meldet das Programm.

**Fotos:** Hochformat. Vorher und Nachher vom selben Standpunkt, sonst verpufft der Wischer. Handyvideos in 4K aufnehmen, 720p wird im Panel weich. Brauchst du ein Handyvideo in zwei Szenen, schneide zwei verschiedene Ausschnitte als eigene Dateien.

## Clips

- Hochformat 9:16, 1080×1920, mindestens so lang wie die Szene (steht auf dem Platzhalter).
- Immer dieselbe Figur nach `character-sheet/character-reference-sheet.png`. Das Charakterblatt ist die Vorlage für den Generator – es ist selbst nie ein Szenenbild.
- Kamera auf Augenhöhe, ruhig. **Keine Froschperspektive, keine starken Zooms.** Die Vorlage legt nur einen leichten Push-in darüber.
- **Keine** Speedlines, keine Aura, kein Text im Clip. Das legt die Vorlage selbst darüber – und nur an den vorgesehenen Stellen.

Der fertige Prompt-Baustein steht in [STYLE.md](STYLE.md), Abschnitt 4.

**Fehlt ein Clip,** bricht nichts ab: An der Stelle steht ein Platzhalter, und die Datei heißt `…_PLATZHALTER.mp4`. Das ist eine Arbeitsfassung, kein Video zum Posten.

**Aura-Clip (Szene 5):** Beim ersten Render wird die Figur Bild für Bild freigestellt (ein paar Minuten, danach gemerkt). Meldet das Programm „Figur nicht sauber freigestellt“ oder „keine Figur zu erkennen“, läuft die Aura vereinfacht. Dann den Clip neu erzeugen: Figur ganz im Bild, klare Kontur, deutlicher Kontrast zum Hintergrund.

## Untertitel korrigieren

Nach dem ersten Lauf liegt der erkannte Text in `input/untertitel.json`. Tippfehler dort im Feld `text` ändern und neu rendern. Die Korrektur bleibt, bis du `voiceover.mp3` tauschst.
Die Zeiten rasten automatisch an den Sprechpausen der Aufnahme ein.
Getrennt wird nur an Satzzeichen, Sprechpausen und zwischen Satzteilen. Fehlt ein Umbruch, setz im Feld `text` ein Komma oder einen Punkt.
Punkt, Ausrufezeichen und Fragezeichen sind zugleich die Stellen, an denen geschnitten werden kann: Ein Punkt mehr ist ein möglicher Schnitt mehr.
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
- **Kein Platzhalter im Video:** Dateien mit `_PLATZHALTER` im Namen sind Arbeitsfassungen.
- **Anime-Clips aus einem Generator (Kling u. a.):** Nutzungsrechte für gewerbliche Zwecke im Tarif des Anbieters prüfen. TikTok und Instagram verlangen bei realistisch wirkenden KI-Videos die KI-Kennzeichnung.
- **Freistell-Modell (isnet-anime):** wird von rembg geladen. Die Lizenz des Modells vor gewerblicher Nutzung prüfen: https://github.com/SkyTNT/anime-segmentation
- Die Zeile „© OpenStreetMap-Mitwirkende“ im Intro muss bleiben, das verlangt die Lizenz der Kartendaten.
