# Licht

Jeder Raum hat eine Datei `world3d/<raum>/lights.json`. Das meiste Licht wird vorher ausgerechnet („gebacken“) und kostet im Spiel fast nichts. Nur wenige Lampen rechnen in Echtzeit. Anleitung mit Erfahrungen aus allen Räumen: [Licht und Bild](../licht-und-bild.md).

## Stil

Dunkle Räume mit klaren Lichtinseln und starken Schatten. Jede Lampe gehört zu etwas, das man sieht: ein Fenster, eine Kerze, eine Glut. Farbig leuchtet nur, was fürs Spiel wichtig ist.

## `lights.json`

```json fragment
{ "schemaVersion": 1,
  "look": {
    "ambient": { "sky": "#94809c", "ground": "#5e4a78", "intensity": 0.7 },
    "environment": { "from": [3, 1.6, 2.5], "intensity": 0.6 },
    "picture": { "exposure": 1, "bloom": 0.24, "godrays": 0.7, "haze": "#ff8c4e", "vignette": 0.4, "occlusion": 0.9 } },
  "lights": {
    "fenster": { "type": "sun", "position": [0.6, 8, -5], "target": [3, 0, 2], "color": "#ffb468", "intensity": 17, "shadow": "static" },
    "kerze": { "type": "point", "node": "light:kerze", "color": "#ffa050", "intensity": 3, "range": 4, "bake": "full", "layer": "kerze" } } }
```

**`look`** gilt für den ganzen Raum und steht genau einmal da: Grundlicht (`ambient`), Aufnahmepunkt der Spiegelungen (`environment`), Bild (`picture`). Freiwillig: `baked`, `shaft` (Lichtbahn durchs Fenster), `dim` (Nacht), `palette` ([Farbwelt](farbwelten.md), in der die Lampen geschrieben sind).

**`lights`** nennt jede Lampe:

| Feld | Bedeutung |
|---|---|
| `type` | `sun` (paralleles Licht), `spot` (Kegel), `point` (Kugel) |
| `position`, `node` oder `with` | genau eins davon: Ort in Metern, Knoten in einem Asset, oder dieselbe Öffnung wie eine andere Lampe. Ausnahme: `with` mit `position` und `target` ist ein weiterer Stand derselben Sonne |
| `target` | wohin sie zeigt |
| `color`, `intensity`, `range`, `decay` | Farbe, Stärke, Reichweite, Abfall |
| `shadow` | wirft in Echtzeit Schatten. Die erste solche Lampe ist das Hauptlicht |
| `bake` | was gebacken wird, siehe unten |
| `layer` | Name einer schaltbaren Schicht |
| `figures` | nur für Figuren, etwa eine Lichtkante von hinten |
| `flicker` | Flackern |
| `role` | was sie in der [Farbwelt](farbwelten.md) ist, etwa `sonne`. Ohne Rolle bleibt sie in jedem Kapitel gleich |
| `glass` | scheint durch eine bunte Scheibe, siehe [Buntes Glas](#buntes-glas) |
| `carried` | wandert mit einer Übergabe, siehe [Getragenes Licht](#getragenes-licht) |

| `bake` | Bedeutung | Nimm es für |
|---|---|---|
| `bounce` (Vorgabe) | direktes Licht in Echtzeit, Abpraller gebacken | das Hauptlicht |
| `full` | alles gebacken | fast alle anderen Lampen |
| `none` | alles in Echtzeit | Lichtkanten, Blitze, drehende Lampen |

| Regel | Fehlercode |
|---|---|
| Ein Raum mit `lights.json` hat ein `look`, und es steht nur einmal | `light.look-missing`, `room3d.duplicate-key` |
| Mindestens eine Lampe hat `shadow`, ohne `figures`. Sie ist das Hauptlicht, ohne sie startet das Spiel nicht | `light.shadow-missing` |
| Alle Lampen stehen in `lights.json`, in keiner anderen Datei des Raums. Ausnahme: der Blitz eines Effekts (`sparks`, `firework`) steht unter dessen Namen neben ihm in `emitters.json` | `light.file-wrong` |
| Jede Lampe hat einen Ort | `room3d.invalid`, `light.position-missing` |
| `dim`, `with` und `seat` nennen eine passende Lampe | `light.dim-unknown`, `light.with-unknown`, `light.seat-unknown` |
| Ein Stand der Sonne (`with` mit eigenem Ort) ist eine `sun` mit `position` und `target`. Der Spielstand schaltet genau einen Stand an, oder keinen, solange eine Lampe mit `with` ohne eigenen Ort die Sonne ablöst. Geprüft wird jede Kombination der Flags und Gegenstände in den Bedingungen, höchstens 12. In einem Spiel aus [Schichten](schicht.md) gilt beides je Kapitel, denn zwei Kapitel gelten nie zugleich. Wer dort einen Stand [neu setzt](schicht.md#geerbte-signale), setzt alle. Zwei Stände dürfen sich eine `layer` teilen. Ihr Gebackenes addiert sich dort, also trägt nur einer bei, der andere hat `bakeGain` nahe 0 (höchstens 0,01) | `room3d.invalid` |

## Schalten

Soll eine Lampe an- und ausgehen, bekommt sie eine `layer` und einen Antrieb `{ "do": "light", "light": "kerze" }` ([raum.md](raum.md#zustände-und-bewegung)). Lampen mit derselben `layer` schalten zusammen. Dann braucht jede von ihnen einen Antrieb, sonst bleibt die Schicht immer an.

## Getragenes Licht

Mit `carried` hängt eine Lampe an einem Gegenstand, den jemand in der Hand hält. Sie nennt den Namen der Übergabe aus `gives` ([Zwischensequenz](szene.md#übergaben)):

```json fragment
{ "schemaVersion": 1,
  "lights": {
    "schein": { "type": "point", "carried": "splitter", "position": [3, 1.2, 2], "color": "#8dffbd", "intensity": 2, "range": 3, "bake": "none" },
    "strahl": { "type": "spot", "carried": { "give": "splitter", "ahead": 0.6, "up": -0.3 }, "position": [3, 1.2, 2], "target": [1, 1.9, 0], "angle": 65, "color": "#8dffbd", "intensity": 9, "range": 12, "shadow": "dynamic", "bake": "none" } } }
```

- Nur der Name: Die Lampe sitzt im Gegenstand. Mit `ahead` und `up` (Meter, höchstens 1,5) sitzt sie vor und über ihm, in Blickrichtung dessen, der ihn hält, und dreht sich mit ihm. Weiter weg wirft die Figur einen kleineren, klareren Schatten. Wechselt der Halter, gleitet sie in 2 s auf dessen Seite, mitten durch den Gegenstand. Beide stehen dabei nah an ihr, ihre Schatten jagen über die Wände. Einen `spot` mit Schatten schaltest du deshalb erst rund 3,5 s nach `given` an (mit beiden Händen 5 s).
- Sie geht nicht von selbst an. Schalte sie mit `{ "do": "light" }` unter `signals`.
- Hält niemand den Gegenstand, wartet sie auf `position`. Wird er eingesteckt, solange sie leuchtet, bleibt sie am letzten Ort, bis sie aus ist.
- `target` bleibt stehen, `near` ist ohne Angabe 0,2 m. Das Wippen beim Gehen ist geglättet, damit die Schatten an der Wand ruhig ziehen.
- In den Spiegelungen fehlt sie, im Bild leuchtet sie auch weiter, während eine Aufnahme läuft (`src/features/light/liveLamp.ts`). Sie belegt einen Lampenplatz und wird nie gebacken.

| Regel | Fehlercode |
|---|---|
| `carried` gibt es für `point` und für `spot` mit `target`, mit `"bake": "none"` und `position`, ohne `figures`, `rotate`, `seat` und `layer` | `room3d.invalid` |
| Die Übergabe steht unter `gives` in `szenen.json` desselben Raums | `light.carried-unknown` |
| Das Hauptlicht, also die erste Lampe mit `shadow`, wird nicht getragen | `light.shadow-missing` |

## Buntes Glas

Scheint das Hauptlicht durch buntes Glas, färbt jede Scherbe ihren eigenen Strahl. Lichtbahnen, Boden, Möbel und Figuren bekommen überall die Farbe der Stelle, durch die das Licht fällt.

```json fragment
{ "schemaVersion": 1,
  "lights": {
    "lagerlampe": { "type": "spot", "position": [4.5, 4.4, -1.25], "target": [4.5, 0, 2.5], "angle": 46, "color": "#c6dcff", "intensity": 540, "range": 14, "shadow": "static", "glass": "anchor:glas" } } }
```

- `glass` nennt den Knoten mit dem Bild der Scheibe. Das Asset schreibt es mit `stained` aus `assets-src/kit/stained.ts`, aus derselben Rechnung, mit der es sein Glas bemalt. Zieh die Farben nie von Hand nach, sonst passen Fenster und Fleck nicht zusammen.
- Das Bild ist ein ebenes Rechteck, höchstens 256 Punkte breit. Wo kein Glas ist, bleibt es weiß. Licht neben der Scheibe vorbei, etwa durch eine offene Tür darunter, bleibt ungefärbt.
- Die Nähte zwischen den Scherben gehören als Netz ins Asset und werfen Schatten. Erst sie trennen die Strahlen.
- Lass `look.shaft` weg: Es zeichnet gerade Bahnen, die nichts von den Scherben wissen. Stärke und Grundfarbe des Dunstes stehen in `picture.godrays` und `picture.haze`.
- Eine Lampe mit `with` scheint durch dasselbe Glas, eine mit `seat` nicht: Solange sie brennt, färbt das Glas nichts.
- Das Farbbild rechnet keine [Farbwelt](farbwelten.md) um: Ein Raum mit Glas gehört in genau eine.
- Ohne Lichtdatei färben sich nur Dunst, Figuren und Türen, nicht Boden und Möbel.
- Die Abpraller im gebackenen Licht bleiben ungefärbt.
- Liegt unter dem Licht etwas, das gleich aussehen muss, etwa zwei Fundorte eines Rätsels, prüfe Helligkeit und Farbe mit einem Test.

| Regel | Fehlercode |
|---|---|
| `glass` steht nur am Hauptlicht, und das ist ein `spot` | `light.glass-unseated` |
| Den Knoten gibt es in einem Asset des Raums | `light.glass-unknown` |

## Lampenplätze

Jeder Raum hat dieselbe Zahl Plätze für Lampen in Echtzeit. Nur so ruckelt ein neuer Raum nicht beim ersten Betreten.

| Plätze | Wer dort sitzt |
|---|---|
| 2 | Lampen mit `shadow` |
| 1 | `sun` ohne Schatten |
| 2 | `point` oder `spot` ohne Schatten |

Lampen mit `"bake": "full"` brauchen keinen Platz. Figuren haben eigene Plätze: 2 mit Schatten, 3 `sun`, 3 `point` oder `spot`.

| Regel | Fehlercode |
|---|---|
| Alle Lampen finden einen Platz | `light.slots-full` |
| `shadow` steht nur an Lampen, die in Echtzeit rechnen | `light.shadow-unseated` |

**Lösung bei vollen Plätzen:** Stell eine Lampe auf `"bake": "full"`.

## Gebackenes Licht

```bash
npm run assets                       # zuerst die Modelle bauen
npm run licht -- keller --entwurf    # zum Einregeln, rund eine Minute
npm run licht -- keller              # für den Commit, einige Minuten
```

`npm run licht` rechnet die Räume aller Spiele. Das Ergebnis sind `assets-out/licht/<raum>.json` und `.bin`. Beide gehören ins Git, zusammen mit der Änderung, die sie nötig macht.

**Neu backen** musst du, sobald sich etwas ändert, das zum Fingerabdruck des Raums zählt. Die Prüfung schaut auf ganze Dateien, nicht darauf, ob man die Änderung sieht.

| Zählt dazu | Zählt nicht dazu |
|---|---|
| `base.json`, auch die Standardkamera darin | `cameras.json` |
| `lights.json` | darin nur `look.picture`, `look.palette` und `role` |
| `emitters.json` und alle Dateien nach Themen, etwa `presse.json` | `sounds.json`, `figuren.json`, `effekte.json`, `szenen.json` |
| die GLB jedes Assets im Raum | Assets, die nicht im Raum stehen, und die [Beigaben](schicht.md#beigaben) eines späteren Kapitels |
| welche Modelle und Knoten sich [auflösen](aufloesung.md#licht) (`dissolves` in `effekte.json`), und was von Figuren zurückbleibt (`leaves`), sie werden nicht mitgebacken | wie sie sich auflösen, und Figuren |
| der Rechenschritt selbst (`tools/licht/`) | |

**Beispiel:** Du änderst in `base.json` nur `fov` der Standardkamera. Das Licht sähe gleich aus, trotzdem meldet die Prüfung `light.stale`. Stell die Standardkamera also ein, bevor du für den Commit backst.

| Regel | Fehlercode |
|---|---|
| Jeder Raum mit `lights.json` hat eine Lichtdatei | `light.missing` |
| Die `.bin` ist wirklich da, nicht nur ihr Verweis von Git LFS | `light.pointer` |
| Sie passt zum heutigen Stand des Raums | `light.stale` |
| Sie ist kein Entwurf | `light.draft` |
| Richtwert: höchstens 10 MB je Raum | `light.large` (Hinweis) |

## Kommt noch

- Zielfarben an festen Stellen im Bild, mit Warnung bei Abweichung (`light.off-target`).
