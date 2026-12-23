# STYLE.md – ANIME-MODUS

Der feste Look aller GRS-Videos: Einsatzbericht, Teaser und jedes künftige Format.
90er-Shōnen: dicke Konturen, harte Kanten, Himmelblau auf Nachtblau.

Diese Datei ist die Regel, `src/config.ts` (Block `STIL` und `ZEIT`) ist die Umsetzung.
Wer einen Wert ändert, ändert ihn an beiden Stellen. Kein Video bekommt eigene Farben, eigene Effekte oder eigenes Timing.

## 1. Grundsätze

1. **Bildszenen sind fertige Anime-Bilder** aus `input/anime/` (`szene01.png`, `szene02.png` …). Im Code werden keine Figuren und keine Szenen mehr gebaut.
2. **Bewegung und Effekte macht der Code**, nie das Bild. Speedlines, Schnee, Aura, Sparkles und Text werden nicht ins Bild gemalt.
3. **Echte Fotos bleiben echt.** Sie stehen im Manga-Panel mit Label „ECHTES FOTO“ und werden nicht gezeichnet, gefiltert oder verfremdet.
4. **HUD und Untertitel bleiben clean** (Inter, keine Kontur, kein Wackeln). Das hält das Video professionell.
5. **Eine Figur.** Immer dieselbe, nach `character-sheet/character-reference-sheet.png`.

## 2. Farben

| Name | Wert | Wofür |
|---|---|---|
| Himmelblau | `#5CC8FF` | Aura, Sparkles, Speedlines, Halbton, Schein am Panel |
| Himmelblau hell | `#C9EEFF` | Rand der Aura, Verlauf in Zahlen, Schneeflocken |
| Himmelblau tief | `#1E9BE6` | Halbton in den Ziffern, äußere Aura |
| Tinte | `#05060C` | Konturen, Panel-Rahmen, Schlagschatten, Speedlines im Impact-Frame |
| Papier | `#FFFFFF` | Impact-Blitz, Steg am Panel, Label, Kontur der Zahlen |
| Nachtblau | `#0B1A2E` | Seite hinter dem Panel, Intro, Outro |
| Tiefe | `#040A14` | Vignette, dunkelste Flächen |
| Warmweiß | `#FFE2BD` | nur der zweite Light Leak |
| Logo-Akzent | aus `logo-grs.png` | nur HUD, Titelstrich, Outro |

Himmelblau ist fest und kommt **nicht** aus dem Logo. Andere Farben gibt es in Effekten und Texten nicht. Kein Rot, kein Gelb, kein Grün.

Uniform der Figur: Navy `#1B2D66`, Schatten `#0F1A40`, Licht `#3352A8`, Stern `#5CC8FF`.

## 3. Schrift

| Wo | Schrift | Regel |
|---|---|---|
| Zahlen-Momente, Panel-Label | Bangers | Versalien, dicke Kontur |
| HUD, Untertitel, Titel, Outro | Inter | unverändert clean |

## 4. Anime-Bilder (`input/anime/`)

**Format:** Hochformat 9:16, mindestens 1080×1920, besser 1350×2400 oder größer. PNG, JPG oder WebP. Standbilder, keine Clips.

**Damit die Trennung in Ebenen klappt:**
- Figur ganz im Bild, Kopf und Füße nicht angeschnitten, nicht am Bildrand klebend.
- Klare dunkle Kontur, Figur deutlich heller oder dunkler als der Hintergrund.
- Eine Hauptfigur. Totale ohne Figur (Haus, Straße) ist erlaubt und läuft als eine Ebene.
- Extreme Nahaufnahmen (nur Gesicht oder Oberkörper) werden oft nicht als Figur erkannt. Dann gibt es nur die Kamerafahrt.

**Nicht ins Bild malen:** Speedlines, Schnee, Aura, Glanzsterne, Text, Logos, Rahmen. Das alles kommt aus dem Code und wäre sonst doppelt.

**Prompt-Baustein für jedes Bild** (Charakterblatt immer mit hochladen):

> Use the attached character sheet. Same character, same face, same uniform. Classic 1990s shonen anime style, bold thick outlines, sharp angular faces, strong cel shading, vivid saturated colors, hand-drawn look. Munich at night in winter, deep blue tones with sky-blue highlights. Vertical 9:16. Full body in frame, clear separation from the background. No speed lines, no snow, no aura, no sparkles, no text.
> Scene: …

## 5. Ebenen im Bild

Jedes Anime-Bild wird beim Aufbereiten automatisch getrennt (`scripts/ebenen.py`, rembg mit dem Modell `isnet-anime`):

- **Figur:** freigestellt, deckend, Kante 1 px eingezogen.
- **Hintergrund:** dasselbe Bild, das Loch hinter der Figur weich gefüllt.

Ist die Freistellung lückenhaft (weniger als 80 % sicher), wird sie verworfen. Das Bild läuft dann als eine Ebene, und das Programm meldet es. Ein fehlendes Bein sieht schlimmer aus als kein Parallax.

Kontrolle: `build/public/medien/anime-…-figur.png` ansehen.

**Bewegung der Ebenen**

| Was | Wert |
|---|---|
| Kamerafahrt | Zoom 1,06 → 1,15 oder Schwenk von −1,7 % bis +1,7 % der Bildbreite. Vier Fahrten im Wechsel: ran, Schwenk rechts, weg, Schwenk links |
| Parallax | Die Figur läuft dem Hintergrund voraus: über die Szene 5 % mehr Zoom, beim Schwenk ± 14 px. Deckungsgleich in der Mitte der Szene |
| Atmen | Figur streckt sich von den Füßen aus um 0,6 % der Höhe, ein Atemzug 3,4 s |
| Schweben | ± 5 px auf und ab, Periode 4,6 s |

Atmen und Schweben bleiben so klein, dass man sie spürt und nicht sieht.

## 6. Reihenfolge der Ebenen im Video

Von unten nach oben. Die Reihenfolge steckt in `src/anime/Buehne.tsx` und gilt für jedes Format.

1. **Bild:** Intro, Anime-Szenen (Hintergrund → Schnee hinten → Aura → Figur → Speedlines → Sparkles), Foto-Panels
2. **Schnee vorn**
3. **Filmlook:** Vignette, Light Leaks, Filmkorn
4. **Panel-Label** „ECHTES FOTO“
5. **Zahl**
6. **Impact-Blitz**
7. **HUD und Untertitel**
8. **Outro**

Der Screen-Shake bewegt die Ebenen 1, 2, 4 und 5. HUD und Untertitel wackeln nie.

## 7. Effekte

### Speedlines
- **Radial:** 86 Keile vom Rand Richtung Figur, die Mitte bleibt frei. Bei Zahlen-Momenten und beim Start der Aura für 0,7 s, im Power-up während des Aufladens, mit `"effekt": "speed"` über die Szene.
- **Horizontal:** 46 Striche, oben und unten dichter. Nur mit `"effekt": "fahrt"` (Fahrzeug, Rennen, Laufen).
- Weiß, jede vierte Linie Himmelblau. Im Impact-Frame schwarz auf Weiß.
- Flackern auf Zweiern: alle 2 Frames neu gewürfelt.
- Nie in ruhigen Szenen. Speedlines sind für Action.

### Impact-Frame
- Sitzt auf jedem harten Schnitt in eine Szene mit Zahl und im Power-up beim Wechsel auf Nachher.
- Frame 1: reines Weiß mit schwarzen radialen Speedlines. Frame 2: Weiß 82 %. Dann 34 % und 12 %.
- Screen-Shake: startet mit dem Blitz bei 26 px und klingt über 12 Frames quadratisch ab.
- Ton: `hit.wav` bei Lautstärke 0,4.
- Höchstens einer alle 2 Sekunden. Zu viele, und keiner wirkt mehr.

### Aura (Power-up)
- Himmelblaue Flammenhülle hinter der Figur: 3 Lagen, 18 Zungen, durchscheinend, der Rand ist das Helle.
- Flackert auf Dreiern, dazu ein Leuchtsaum an der Kontur und 14 aufsteigende Funken.
- Sitzt am Körper, nicht am Rahmen: ausgestreckte Arme ragen heraus.
- In der Szene: startet nach 6 Frames, ist nach 12 weiteren voll da. Mit `"effekt": "aura"`.
- Nur wenn die Figur loslegt. Eine Aura-Szene pro Video, dazu das Power-up.

### Sparkles
- Vierzackiger Stern, weiß mit himmelblauem Schein.
- Sitzen auf den hellsten Stellen des Bildes (bis zu 9, automatisch gesucht).
- Auf jedem Nachher-Foto und mit `"effekt": "glanz"`. Nie auf Vorher-Fotos: Dreck glänzt nicht.

### Schnee
- Hinten (zwischen Hintergrund und Figur): 64 kleine Flocken, langsam.
- Vorn: 24 große, schnelle, leicht unscharf.
- Leichter Wind nach links, 30 % der Flocken hellblau.
- Im Intro und in Anime-Szenen draußen. Szenen in der Wohnung bekommen `"schnee": false`.
- Nie über echten Fotos, nie im Outro.

### Light Leaks
- Himmelblau von links oben (Deckkraft 0,2 ± 0,1), Warmweiß von rechts (0,11 ± 0,08). Wandern langsam, Mischmodus Screen.

### Filmkorn
- Overlay bei 0,18, wechselt alle 2 Frames. Liegt über Anime und Fotos und hält beides zusammen.

## 8. Echte Fotos: das Manga-Panel

| Was | Wert |
|---|---|
| Panel | 1000×1440 px, Mitte bei 540/990 |
| Rahmen | 18 px Tinte, außen 5 px Papier |
| Schatten | hart, 16 px nach rechts unten, dazu ein himmelblauer Schein |
| Label | „ECHTES FOTO“ bzw. „ECHTES VIDEO“: weißer Kasten, schwarzer Rand, Bangers, 3° gekippt, ragt links oben über den Rahmen |
| Seite dahinter | Nachtblau mit Halbton-Raster in zwei Ecken |
| Einstieg | fliegt als Kachel rein (0,4 s), hält (0,5 s), wächst zum Panel (0,43 s), dazu `klick.wav` |

Das Foto selbst bekommt nur das leichte Grading (Vorher matter und kühler, Nachher heller und wärmer). In `input/fotos/` liegen ausschließlich echte Aufnahmen. „ECHTES FOTO“ ist eine Werbeaussage.

## 9. Vorher → Nachher: das Power-up

Ausgelöst durch `"paar"` am Nachher-Foto. Ablauf:

1. Vorher-Foto steht im Panel.
2. Nach 0,4 s kommt die Figur von unten vor das Panel und **lädt 0,9 s lang die Aura auf**. Speedlines laufen auf sie zu, das Panel zittert immer stärker, das Vorher-Foto dunkelt ab.
3. **Impact-Frame:** weißer Blitz, Shake, `hit.wav`.
4. **Nachher-Foto** steht im Panel: Sparkles blitzen nacheinander auf, ein Glanz läuft einmal schräg darüber (knapp 1 s), das Panel glüht 26 Frames himmelblau nach, `shine.wav`.

Die Figur kommt aus dem Bild in `"figur"`, sonst aus der letzten Anime-Szene davor.
Vorher und Nachher vom selben Standpunkt fotografieren, sonst verpufft der Moment.

## 10. Zahlen-Momente

`"zahl": "6 STUNDEN"` → riesige Ziffer, das Wort darunter.

- Bangers, 7° gegen den Uhrzeigersinn gedreht, 6° nach rechts geschert.
- Kontur von außen nach innen: harter Schlagschatten, Papier, dicke Tinte.
- Ziffer: Verlauf Weiß → Himmelblau, darin Halbton-Punkte, die nach unten wachsen.
- Dahinter ein rundes Halbton-Feld auf dunklem Grund, damit die Schrift auf jedem Bild steht.
- Schlägt 2 Frames nach dem Blitz ein (kommt groß von vorn, federt nach, zittert kurz), steht 1,5 s, geht in 0,25 s.
- Kurz halten: eine Ziffer plus ein Wort. „6 STUNDEN“, „1 SPÜLE“, „0 AUSREDEN“.
- Höchstens drei pro Video.

## 11. Timing

| Was | Wert |
|---|---|
| Bildrate, Format | 30 fps, 1080×1920 |
| Intro, Outro | je 3 s |
| Anime-Szene | 3 bis 3,5 s |
| Szene mit Zahl | 3 bis 3,5 s |
| Foto-Panel | 2,4 bis 3 s |
| Power-up | 3,6 bis 4,6 s (2,6 bis 3,3 s, wenn das Vorher-Foto schon steht) |
| Überblendung | 9 Frames |
| Harter Schnitt | nur auf Zahlen, immer mit Impact-Frame |
| Impact-Blitz | 2 Frames + 2 Frames Ausklang |
| Screen-Shake | 12 Frames (2 Blitz + 10 Ausklang) |
| Flackern | Speedlines alle 2 Frames, Aura alle 3 |

Faustregel für die Szenenzahl: Sekunden der Aufnahme ÷ 3,5.

## 12. Ton

| Moment | Datei | Lautstärke |
|---|---|---|
| Kachel fliegt rein | `klick.wav` | 0,5 (im Intro 0,28) |
| Impact-Frame | `hit.wav` | 0,4 |
| Nachher-Foto erscheint | `shine.wav` | 0,55 |
| Outro | `hit.wav` | 0,7 |

## 13. Neues Format bauen (Teaser und alles danach)

Jedes neue Video ist eine neue Komposition in `src/Root.tsx`, die dieselben Bausteine benutzt:

- `src/anime/Buehne.tsx` – die Ebenen-Reihenfolge aus Abschnitt 6 mit Shake, Schnee, Filmlook und Impact. **Jedes Format steht auf dieser Bühne.**
- `src/anime/AnimeSzene.tsx` – Bildszene mit Parallax, Atmen, Schweben und Effekten
- `src/komponenten/FotoSzene.tsx` – Manga-Panel und Power-up
- `src/komponenten/Zahl.tsx` – Zahlen-Moment
- `src/anime/` – Aura, Speedlines, Sparkles, Schnee, Halbton, Panel als einzelne Ebenen
- `scripts/lib/ebenen.ts` – Trennung in Figur und Hintergrund

Verboten in jedem Format: eigene Farbwerte, eigene Effekte, eigene Schrift, gebaute 3D-Figuren oder -Szenen, Zeiten an `ZEIT` vorbei.

## 14. Abnahme vor jedem Post

- [ ] Alle Bildszenen kommen aus `input/anime/`, überall dieselbe Figur
- [ ] Keine Warnung „Figur nicht sauber freigestellt“ bei Szenen mit Aura
- [ ] Jede Zahl sitzt auf einem Impact-Frame, höchstens drei Zahlen
- [ ] Jedes echte Foto steht im Panel mit Label
- [ ] Vorher → Nachher läuft als Power-up und endet auf Sparkles und Shine
- [ ] HUD und Untertitel sind lesbar und wackeln nicht
- [ ] Schnee nur draußen, nie über echten Fotos
