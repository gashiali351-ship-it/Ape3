# STYLE.md – ANIME-MODUS

Der feste Look aller GRS-Videos: Einsatzbericht, Teaser und jedes künftige Format.
90er-Shōnen: dicke Konturen, harte Kanten, Himmelblau auf Nachtblau.

Diese Datei ist die Regel, `src/config.ts` (Block `STIL`, `ZEIT`, `SZENENLAENGE`) ist die Umsetzung.
Wer einen Wert ändert, ändert ihn an beiden Stellen. Kein Video bekommt eigene Farben, eigene Effekte oder eigenes Timing.

## 1. Grundsätze

1. **Jede Szene hat ihren eigenen Clip** aus `input/clips/` (`szene01.mp4`, `szene02.mp4` …). Ein Bild oder Clip kommt nie in zwei Szenen vor – auch nicht als Kopie unter anderem Namen. Das Programm bricht sonst ab.
2. **Das Charakterblatt ist Vorlage, kein Szenenbild.** Es wird beim Erzeugen der Clips hochgeladen, damit die Figur gleich bleibt. Im Video taucht es nicht auf, auch kein Ausschnitt daraus.
3. **Die Bewegung bringt der Clip mit.** Die Vorlage legt nur einen leichten Push-in darüber. Keine starken Zooms, keine Schwenks, keine Froschperspektive.
4. **Fehlt ein Clip, steht dort ein Platzhalter** mit Szenennummer und Beschreibung. Es wird nichts erfunden und nichts ersatzweise eingesetzt.
5. **Geschnitten wird auf den Satz.** Der Clip wechselt genau dann, wenn der Untertitel zum nächsten Satz springt.
6. **Effekte nur gezielt.** Jeder Effekt hat genau eine Stelle im Video (Abschnitt 7). Nichts läuft dauernd.
7. **Echte Fotos bleiben echt.** Sie stehen im Manga-Panel mit Label „ECHTES FOTO“ und werden nicht gezeichnet, gefiltert oder verfremdet.
8. **HUD und Untertitel bleiben clean** (Inter, keine Kontur, kein Wackeln). Das hält das Video professionell.

## 2. Farben

| Name | Wert | Wofür |
|---|---|---|
| Himmelblau | `#5CC8FF` | Aura, Sparkles, Speedlines, Halbton, Platzhalter-Rahmen |
| Himmelblau hell | `#C9EEFF` | Rand der Aura, Verlauf in Zahlen, Schneeflocken |
| Himmelblau tief | `#1E9BE6` | Halbton in den Ziffern, äußere Aura |
| Tinte | `#05060C` | Konturen, Panel-Rahmen, Schlagschatten, Speedlines im Impact-Frame |
| Papier | `#FFFFFF` | Impact-Blitz, Steg am Panel, Label, Kontur der Zahlen |
| Nachtblau | `#0B1A2E` | Seite hinter dem Panel, Intro, Outro |
| Tiefe | `#040A14` | Vignette, dunkelste Flächen |
| Warmweiß | `#FFE2BD` | nur der zweite Light Leak |
| Logo-Akzent | aus `logo-grs.png` | HUD, Titelstrich, Outro, Lichtkante des Wischers |

Himmelblau ist fest und kommt **nicht** aus dem Logo. Andere Farben gibt es in Effekten und Texten nicht.
Einzige Ausnahme: das Gelb `#FFD166` im Wort „PLATZHALTER“ – das soll auffallen und kommt in keinem fertigen Video vor.

Uniform der Figur: Navy `#1B2D66`, Schatten `#0F1A40`, Licht `#3352A8`, Stern `#5CC8FF`.

## 3. Schrift

| Wo | Schrift | Regel |
|---|---|---|
| Zahlen-Momente, Panel-Label | Bangers | Versalien, dicke Kontur |
| HUD, Untertitel, Titel, Outro, Platzhalter | Inter | unverändert clean |

## 4. Clips (`input/clips/`)

**Format:** Hochformat 9:16, 1080×1920 (720p wird weich). MP4, MOV oder WebM. Ton wird verworfen.

**Länge:** mindestens so lang wie die Szene. Die nötige Länge steht auf dem Platzhalter („mind. 3,2 s“) und im Protokoll. Ist ein Clip zu kurz, läuft er bis auf halbes Tempo verlangsamt und bleibt dann stehen – das Programm meldet es.

**Kamera im Clip**
- Augenhöhe. **Keine Froschperspektive**, keine Kamera von unten.
- Ruhig: Standkamera oder sehr langsame Fahrt. **Keine starken Zooms**, keine Reißschwenks.
- Die Bewegung macht die Figur und das Geschehen, nicht die Kamera.

**Inhalt**
- Immer dieselbe Figur nach `character-sheet/character-reference-sheet.png`.
- Jeder Clip zeigt etwas anderes. Nicht ein Motiv in acht Varianten.
- **Nicht in den Clip:** Speedlines, Aura, Glanzsterne, Text, Logos, Rahmen. Das kommt aus dem Code und wäre sonst doppelt.
- Schneit es im Clip schon, bekommt die Szene `"schnee": false`.

**Für die Aura-Szene zusätzlich:** Figur ganz im Bild, klare dunkle Kontur, deutlich heller oder dunkler als der Hintergrund. Nur dann lässt sie sich freistellen und die Aura liegt hinter ihr.

**Prompt-Baustein für jeden Clip** (Charakterblatt bzw. das Startbild immer mit hochladen):

> Same character as the reference: same face, same navy work uniform with the sky-blue star, navy cap. Classic 1990s shonen anime style, bold thick outlines, strong cel shading, vivid saturated colors, hand-drawn look. Munich at night in winter, deep blue tones with sky-blue highlights. Vertical 9:16. Eye-level camera, static or very slow push-in. No low angle, no fast zoom, no camera shake. No speed lines, no aura, no sparkles, no text.
> Action: …

## 5. Kamera der Vorlage

| Was | Wert |
|---|---|
| Push-in | Bild wächst über die Szene von 100 % auf 104 % (`STIL.pushIn`), Mittelpunkt bleibt in der Bildmitte |
| Schwenk, Parallax, Atmen, Schweben | gibt es nicht mehr |
| Standfotos im Panel | Push-in 8 %, bei langen Szenen Schnitt auf einen Detail-Ausschnitt |

Mehr Kamerabewegung gehört in den Clip, nicht in die Vorlage – und auch dort nur ruhig (Abschnitt 4).

## 6. Reihenfolge der Ebenen im Video

Von unten nach oben. Die Reihenfolge steckt in `src/anime/Buehne.tsx` und gilt für jedes Format.

1. **Bild:** Intro, Clips (Clip → Aura → Figur → Sparkles → Speedlines), Foto-Panels, Platzhalter
2. **Schnee**
3. **Filmlook:** Vignette, Light Leaks, Filmkorn
4. **Panel-Label** „ECHTES FOTO“
5. **Zahl**
6. **Impact-Blitz**
7. **HUD und Untertitel**
8. **Outro**

Der Screen-Shake bewegt die Ebenen 1, 2, 4 und 5. HUD und Untertitel wackeln nie.

## 7. Effekte – jeder an genau einer Stelle

Ein Effekt läuft nur, wenn `script.json` ihn für genau diese Szene verlangt. Ohne Eintrag passiert nichts.

| Effekt | Wo | Eintrag in script.json |
|---|---|---|
| Impact-Frame | **nur bei Zahlen** | kommt automatisch mit `"zahl"` |
| Aura | **Szene 5** (`szene05.mp4`) | `"effekt": "aura"` |
| Speedlines | **Szene 6** (`szene06.mp4`) | `"effekt": "speed"` |
| Sparkles | auf der sauberen Fläche: das Nachher-Foto nach dem Wischer | `"effekt": "glanz"` |

Budget je Video: höchstens drei Zahlen (also drei Impacts), eine Aura-Szene, eine Speedline-Szene, einmal Sparkles.
Verschiebt sich die Handlung, wandert der Eintrag in `script.json` mit – die Menge bleibt.

### Impact-Frame
- Sitzt genau in dem Moment, in dem die Zahl einschlägt (Abschnitt 10). Sonst nirgends.
- Frame 1: reines Weiß mit schwarzen radialen Speedlines. Frame 2: Weiß 82 %. Dann 34 % und 12 %.
- Screen-Shake: startet mit dem Blitz bei 26 px und klingt über 12 Frames quadratisch ab.
- Ton: `hit.wav` bei Lautstärke 0,4.

### Aura
- Himmelblaue Flammenhülle **hinter** der Figur: 3 Lagen, 18 Zungen, durchscheinend, der Rand ist das Helle.
- Flackert auf Dreiern, dazu ein Leuchtsaum an der Kontur und 14 aufsteigende Funken.
- Startet 6 Frames nach dem Schnitt, ist nach 12 weiteren voll da und bleibt bis zum Ende der Szene.
- Damit sie hinter der Figur liegt, wird die Figur in jedem Bild des Clips freigestellt (`scripts/figur.py`, rembg, Modell `isnet-anime`). Die Hülle folgt der Figur.
- Klappt die Freistellung nicht (unter 80 % sicher, keine Figur, rembg nicht installiert), läuft die Aura vereinfacht: nur der Rand der Hülle in der Bildmitte, über dem Clip. Das Programm meldet es. Besser: Clip neu erzeugen (Abschnitt 4).

### Speedlines
- **Radial** (`"speed"`): 86 Keile vom Rand Richtung Bildmitte, die Mitte bleibt frei. 0,7 s kräftig, danach bis zum Szenenende auf 45 %.
- **Horizontal** (`"fahrt"`): 46 Striche, oben und unten dichter. Nur wenn ein Skript es ausdrücklich verlangt; im Einsatzbericht nicht benutzt.
- Weiß, jede vierte Linie Himmelblau. Im Impact-Frame schwarz auf Weiß.
- Flackern auf Zweiern: alle 2 Frames neu gewürfelt.

### Sparkles
- Vierzackiger Stern, weiß mit himmelblauem Schein.
- Sitzen auf den hellsten Stellen des Bildes (bis zu 9, automatisch gesucht).
- Nach dem Wischer blitzen sie nacheinander auf. Nie auf Vorher-Fotos: Dreck glänzt nicht.

### Schnee, Light Leaks, Filmkorn (Grundlook, kein Effekt)
- **Schnee:** 64 kleine, langsame Flocken und 24 große, schnelle davor, leichter Wind nach links, 30 % hellblau. Im Intro und über Clips draußen. Szenen in der Wohnung und Clips, in denen es schon schneit, bekommen `"schnee": false`. Nie über echten Fotos, Platzhaltern oder dem Outro.
- **Light Leaks:** Himmelblau von links oben (Deckkraft 0,2 ± 0,1), Warmweiß von rechts (0,11 ± 0,08). Wandern langsam, Mischmodus Screen.
- **Filmkorn:** Overlay bei 0,18, wechselt alle 2 Frames. Liegt über Clips und Fotos und hält beides zusammen.

## 8. Echte Fotos: das Manga-Panel

| Was | Wert |
|---|---|
| Panel | 1000×1440 px, Mitte bei 540/990 |
| Rahmen | 18 px Tinte, außen 5 px Papier |
| Schatten | hart, 16 px nach rechts unten, dazu ein himmelblauer Schein |
| Label | „ECHTES FOTO“ bzw. „ECHTES VIDEO“: weißer Kasten, schwarzer Rand, Bangers, 3° gekippt, ragt links oben über den Rahmen |
| Seite dahinter | Nachtblau mit Halbton-Raster in zwei Ecken |
| Einstieg | fliegt als Kachel rein (0,4 s), hält (0,5 s), wächst zum Panel (0,43 s), dazu `klick.wav` |

Das Foto selbst bekommt nur das leichte Grading (Vorher matter und kühler, Nachher heller und wärmer). In `input/fotos/` liegen ausschließlich echte Aufnahmen. „ECHTES FOTO“ ist eine Werbeaussage – auf einem Platzhalter steht das Label deshalb nie.

Auch hier gilt: jede Aufnahme nur in einer Szene. Für zwei Szenen aus einem Handyvideo zwei verschiedene Ausschnitte als eigene Dateien schneiden.

## 9. Vorher → Nachher: der Wischer

Ausgelöst durch `"paar"` am Nachher-Foto. Ablauf im Panel:

1. Vorher-Foto steht.
2. Nach 0,4 s wischt das Nachher-Foto in 0,8 s von links darüber. Vorn läuft eine Lichtkante in der Logo-Farbe, dazu `shine.wav`.
3. Am Ende zieht ein Glanz schräg über das saubere Bild (0,6 s). Mit `"effekt": "glanz"` blitzen dazu die Sparkles auf.

Kein Blitz, kein Shake, keine Figur davor. Vorher und Nachher vom selben Standpunkt fotografieren, sonst verpufft der Moment.
Das Vorher-Foto in `"paar"` ist die einzige Datei, die ein zweites Mal vorkommen darf – ohne sie gibt es nichts zu wischen.

## 10. Zahlen-Momente

`"zahl": "6 STUNDEN"` → riesige Ziffer, das Wort darunter.

- **Zeitpunkt:** Die Zahl schlägt ein, wenn der Untertitel zu dem Satzteil springt, in dem sie gesprochen wird. Beispiel: „Der Auftrag heute: | eine Spüle.“ → Schnitt auf „Der Auftrag heute“, Impact und „1 SPÜLE“ auf „eine Spüle“. Wird die Zahl nicht gesprochen, kommt sie mit dem Schnitt.
- Bangers, 7° gegen den Uhrzeigersinn gedreht, 6° nach rechts geschert.
- Kontur von außen nach innen: harter Schlagschatten, Papier, dicke Tinte.
- Ziffer: Verlauf Weiß → Himmelblau, darin Halbton-Punkte, die nach unten wachsen.
- Dahinter ein rundes Halbton-Feld auf dunklem Grund, damit die Schrift auf jedem Bild steht.
- Schlägt 2 Frames nach dem Blitz ein (kommt groß von vorn, federt nach, zittert kurz), steht 1,5 s, geht in 0,25 s.
- Kurz halten: eine Ziffer plus ein Wort. „6 STUNDEN“, „1 SPÜLE“, „0 AUSREDEN“.
- Höchstens drei pro Video.

## 11. Schnitt und Timing

**Die Schnittregel:** Jede Szene beginnt auf dem Frame, an dem der Untertitel zum nächsten Satz springt. Satz heißt: nach Punkt, Ausrufezeichen, Fragezeichen.

- `"bei"` legt fest, mit welchem Satz eine Szene beginnt. Steht das Stichwort mitten im Satz, beginnt die Szene am Anfang dieses Satzes.
- Szenen ohne `"bei"` bekommen den Satzanfang, der ihre Länge am nächsten an die Wunschlänge bringt.
- Clips wechseln mit einem harten Schnitt. Fotos fliegen auf demselben Frame als Kachel rein.
- Mehr Szenen als Sätze geht nicht sauber: dann fällt ein Schnitt auf einen Satzteil, und das Programm warnt.
- Das Intro endet ebenfalls auf einem Satzanfang (3 s, verschoben um höchstens −0,5 bis +1,5 s).

| Was | Wert |
|---|---|
| Bildrate, Format | 30 fps, 1080×1920 |
| Intro, Outro | je ca. 3 s |
| Clip | Wunsch 3,5 s, mindestens 2,2 s – die echte Länge gibt der Satz vor |
| Clip mit Zahl | Wunsch 3,5 s, mindestens 2,6 s |
| Foto-Panel | Wunsch 3 s, mindestens 2,4 s |
| Wischer-Szene | Wunsch 4,2 s, mindestens 3,3 s |
| Überblendung (nur mit `"uebergang": "blende"`) | 9 Frames |
| Impact-Blitz | 2 Frames + 2 Frames Ausklang |
| Screen-Shake | 12 Frames (2 Blitz + 10 Ausklang) |
| Flackern | Speedlines alle 2 Frames, Aura alle 3 |

Faustregel für die Szenenzahl: Sekunden der Aufnahme ÷ 3,5, höchstens so viele wie Sätze.

## 12. Ton

| Moment | Datei | Lautstärke |
|---|---|---|
| Kachel fliegt rein | `klick.wav` | 0,5 (im Intro 0,28) |
| Impact-Frame (Zahl) | `hit.wav` | 0,4 |
| Wischer startet | `shine.wav` | 0,55 |
| Outro | `hit.wav` | 0,7 |

## 13. Platzhalter

Fehlt die Datei einer Szene, rendert das Video trotzdem – mit einer Karte an dieser Stelle:

- **SZENE 05** (Nummer aus dem Dateinamen) bzw. FOTO VORHER / FOTO NACHHER
- die erwartete Datei, z. B. `input/clips/szene05.mp4`
- **Soll zeigen:** der Text aus `"beschreibung"` in `script.json`
- **Dazu gesprochen:** der Satz der Sprachaufnahme, der in dieser Szene läuft
- **Länge:** so lang muss der Clip mindestens sein
- **Effekt laut Skript:** nur als Wort. Auf dem Platzhalter läuft kein Effekt.

Zahlen und ihr Impact laufen auch über dem Platzhalter, damit das Timing stimmt.
Ein Video mit Platzhaltern heißt `…_PLATZHALTER.mp4` und ist eine Arbeitsfassung. Nicht posten.

## 14. Neues Format bauen (Teaser und alles danach)

Jedes neue Video ist eine neue Komposition in `src/Root.tsx`, die dieselben Bausteine benutzt:

- `src/anime/Buehne.tsx` – die Ebenen-Reihenfolge aus Abschnitt 6 mit Shake, Schnee, Filmlook und Impact. **Jedes Format steht auf dieser Bühne.**
- `src/anime/ClipSzene.tsx` – Clip mit Push-in und den Effekten, die das Skript verlangt
- `src/anime/Platzhalter.tsx` – die Karte für fehlende Dateien
- `src/komponenten/FotoSzene.tsx` – Manga-Panel und Wischer
- `src/komponenten/Zahl.tsx` – Zahlen-Moment
- `src/anime/` – Aura, Speedlines, Sparkles, Schnee, Halbton, Panel als einzelne Ebenen
- `scripts/lib/zeitplan.ts` – Schnitte auf Satzanfänge
- `scripts/lib/figur.ts` + `scripts/figur.py` – Freistellung der Figur für die Aura

Verboten in jedem Format: eigene Farbwerte, eigene Effekte, eigene Schrift, dasselbe Bild in zwei Szenen, das Charakterblatt als Szenenbild, Ersatzbilder für fehlende Clips, Schnitte mitten im Satz, Zeiten an `ZEIT` vorbei.

## 15. Abnahme vor jedem Post

- [ ] Kein Platzhalter mehr im Video, Dateiname ohne `_PLATZHALTER`
- [ ] Jede Szene hat ihren eigenen Clip, überall dieselbe Figur, nirgends das Charakterblatt
- [ ] Kein Clip mit Froschperspektive oder starkem Zoom
- [ ] Jeder Clip wechselt mit dem Untertitel auf den nächsten Satz (keine Warnung „beginnt mitten im Satz“)
- [ ] Impact nur bei Zahlen, Aura nur in Szene 5, Speedlines nur in Szene 6, höchstens drei Zahlen
- [ ] Keine Warnung „Figur nicht sauber freigestellt“ bei der Aura-Szene
- [ ] Jedes echte Foto steht im Panel mit Label
- [ ] Vorher → Nachher läuft als Wischer und endet auf Glanz und Shine
- [ ] HUD und Untertitel sind lesbar und wackeln nicht
- [ ] Schnee nur draußen, nie über echten Fotos
