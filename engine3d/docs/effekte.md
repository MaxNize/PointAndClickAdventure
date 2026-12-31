# Bildstimmung, Verwandlung, Flüssigkeit, Hitzeflimmern

Vier Effekte der Grafikengine, die jeder Raum über Daten auslöst. Kein Raum steht im Code. Gebaut sind Bildstimmung, Flüssigkeit (`docs/fluessigkeit.md`) und Verwandlung an Gegenständen. Figuren und Funken (`sparks`) fehlen noch.

## Dateien

| Datei | Inhalt |
|---|---|
| `world3d/effekte/stimmungen.json` | alle Bildstimmungen mit Namen, dazu `rules` für das ganze Spiel |
| `world3d/effekte/verwandlungen.json` | alle Stoffe (`looks`): `gold`, `stein`, `asche` |
| `world3d/effekte/aufloesungen.json` | Stoffe zum [Auflösen](vertrag/aufloesung.md) (`looks`): `staub` |
| `world3d/<raum>/effekte.json` | was dieser Raum benutzt: `mood`, `floor` ([polierter Boden](vertrag/raum.md#polierter-boden)), `changes`, `dissolves`, `liquids`, `signals`, `covers` ([Kulissen hintereinander](vertrag/effekte.md#kulissen-hintereinander)), dazu `emitters` mit heißer Luft |
| `world3d/figuren/<id>.json` | `liquids` und `changes` einer Figur, beide dürfen fehlen |

`effekte.json` ist ein gewöhnliches Fragment des Raums, zählt aber nicht zum Fingerabdruck des gerechneten Lichts, außer den Modellen und Knoten unter `dissolves`. Der Raum muss also nicht neu gerechnet werden. Damit das stimmt, sind dort nur die drei Antriebe unten erlaubt, dazu `emit` für heiße Luft und Schnee aus derselben Datei, sonst `room3d.effects-only`.

```json
{ "schemaVersion": 1,
  "mood": "still",
  "changes": { "putto": { "asset": "brunnen", "to": "gold", "from": ["emit:wunderkerze"], "reach": 1.3, "sec": 3, "backSec": 1.5, "sparks": true } },
  "liquids": { "wasserstand": { "node": "pivot:wasserstand", "shape": "schnitt", "fill": 0.6, "slosh": { "hz": 2, "damping": 0.15, "max": 20 } } },
  "signals": {
    "maschine": { "when": { "flag": "maschinenraum.laeuft" }, "drives": [{ "do": "mood", "mood": "werk", "ms": 1200, "offMs": 2000 }] } } }
```

## Antriebe

| Antrieb | Felder |
|---|---|
| `mood` | `mood`, `ms`, dazu frei: `offMs`, `forMs`, `share` (Anteil am Bild, Vorgabe 1) |
| `change` | `change` (Eintrag aus `changes`, dort steht die Dauer) |
| `liquid` | `liquid`, `ms`, mindestens eins von `fill`, `mix`, `stir`, dazu frei: `offMs`, `forMs` |

- **`forMs`** lässt den Effekt nach dieser Zeit von selbst zurückgehen. Er beginnt nur, wenn die Bedingung von falsch nach wahr wechselt. Nach dem Laden oder Betreten läuft er nicht noch einmal.
- **Beim Betreten** steht alles andere sofort am Ziel. Was man sehen soll, muss ein Flag auslösen, das im Raum fällt.
- **`changes`:** genau eins von `asset` und `node`. `from` nennt ein bis vier Knoten des Raums oder `"oben"`, `"unten"`.
- **`liquids`:** `kugel` dreht nur einen Knoten, das Netz muss dafür ein Stück einer Kugel um diesen Knoten sein. `schnitt` nimmt das ganze Innere eines Gefäßes und lässt über dem Spiegel alles weg. `second` ist die Farbe, zu der `mix` mischt.
- **Zur Laufzeit** liefert `createRoomDrives` die Stände `moods`, `changed` und `liquids`, siehe `src/world/drives.ts`.

**Fehler in `npm run check`:** `mood.unknown`, `change.look-unknown`, `change.node-missing`, `change.origin-missing`, `liquid.node-missing`, `liquid.second-missing`, `room3d.ref-missing`, `effects.file-unknown`. Ob ein Netz für `kugel` rund ist, prüft der Schritt nicht.

## Verwandlung

Eine glühende Linie läuft von den Ausgangspunkten (`from`) über die Oberfläche, dahinter ist alles aus dem neuen Stoff. Sie klebt an der Oberfläche, auch wenn sich das Teil bewegt. Stoffe stehen in `world3d/effekte/verwandlungen.json`, neue brauchen keinen Code:

| Wert | Bedeutung |
|---|---|
| `color`, `dark` | Farbe außen und in Vertiefungen |
| `rough`, `metal` | Rauheit und Metall, 0 bis 1 |
| `grain` | Korn: `scale` in Kacheln je Meter, `strength` 0 bis 1. Wirkt auf Relief, Farbe und Rauheit |
| `keep` | so viel vom alten Relief bleibt, 0 bis 1 |
| `edge` | glühende Kante: `color`, `strength`, `width` in Metern. Von Weitem bleibt sie mindestens drei Bildpunkte breit |
| `ragged` | so weit franst der Rand aus, in Metern |

- **Was sich nicht verwandelt:** Glas, Wasser, Bilder und alles Leuchtende, Figuren, und was schon aus diesem Stoff ist (Material heißt wie `to`). `npm run check` nennt sie im Schritt `room3d`. Ganze Wände besser nicht: Ihr Widerschein auf die Umgebung steckt im gerechneten Licht und bleibt.
- **Verlauf:** Der Stand 0 bis 1 verteilt sich auf die Strecke von der ersten bis zur letzten Stelle, die sich verwandelt. Bei 0,9 ist die Linie am Ziel, danach erlischt sie.
- **`reach`** hält die Linie nach so vielen Metern an, der Rand bleibt ausgefranst stehen. Gemessen wird in Luftlinie. Ohne `reach` verwandelt sich das ganze Asset.
- **Kosten:** Nur Netze, die die Linie erreicht, bekommen die zweite Fassung ihres Materials (`<name>-wandel`, `src/materials/change.ts`). Sie entsteht beim Laden, das Auslösen baut kein Programm. Vor der Verwandlung liest sie das Rauschen nicht zusätzlich.
- **Farbiges Licht:** Metall verliert dabei 60 % der Farbe seiner Spiegelung und 75 % der Farbe aller Lampen, auch der gebackenen. Sonst machte ein blaues Fenster das Gold fleckig grün und Mondlicht machte es fliederfarben. Die Stärke des Lichts bleibt.
- **„Bewegung verringern“:** Der Stoff wechselt sofort und ohne glühende Kante, hin wie zurück.

## Bildstimmung

`world3d/effekte/stimmungen.json`, jeder Wert darf fehlen:

| Wert | Bedeutung | neutral |
|---|---|---|
| `exposure` | Belichtung als Faktor, bis 4 | 1 |
| `tint`, `shadows`, `lights` | Farbton über allem, in den Schatten, in den Lichtern. Nur Ton und Sättigung zählen, die Helligkeit bleibt | `#ffffff` |
| `contrast` | um das mittlere Grau (0,18), 0,5 bis 2 | 1 |
| `saturation` | 0 ist grau, bis 2 | 1 |
| `keep` | `color` und `width` (Grad, 5 bis 90): Dieser Farbton verblasst nicht mit | fehlt |
| `sway` | Schwanken: `roll` bis 1,2°, `drift` bis 0,6°, `zoom` bis 0,02 des Bildwinkels, Umlauf `sec` 4 bis 12 | fehlt |

```json
{ "schemaVersion": 1,
  "moods": { "still": { "tint": "#cfdcff", "contrast": 0.96, "saturation": 0.55 } },
  "rules": [{ "mood": "still", "when": { "flag": "kapitel.zwei" }, "share": 0.5, "ms": 2000 }] }
```

- **Welche gilt:** zuerst `mood` des Raums, darüber die `rules` in ihrer Reihenfolge, darüber die Antriebe `mood` des Raums. Jede Ebene mischt sich mit ihrem Anteil über das Bisherige. `neutral` gibt es immer.
- **Raumwechsel:** Ab der Schwelle blendet das Bild in 1,2 s zur Stimmung des neuen Raums.
- **`keep`** taugt für Grün und Blau. Gold trennt sich in den warmen Räumen nicht von Holz und Ziegel.
- **Farbtöne vorsichtig wählen:** Die Räume sind schon warm. Ein sattes Orange in `shadows` macht aus dem Maschinenraum eine rote Fläche.
- **Schwanken** dreht die Kamera nach der Regie (`src/world/sway.ts`), nicht das Bild. Deshalb zieht nichts nach und Klicks treffen. In Türfahrt, Vergleich und Auffaltung klingt es in 0,8 s aus. Bei „Bewegung verringern“ (`calmMotion` in `src/app/motion.ts`) gibt es keins.
- **Ausprobieren:** `viewer.html?scene=stimmung`. Die Werte im Feld wirken sofort und lassen sich in die Datei übernehmen.

**Bildwerte des Raums:** `look.picture` in `lights.json` wirkt über denselben Weg: `exposure` (malgenommen mit der Blende der Regie, auch für Funken und Dampf), `bloom`, `vignette`, `occlusion`. An der Schwelle blenden sie wie die Stimmung. `look.picture` zählt nicht zum Fingerabdruck des gerechneten Lichts, neu backen ist danach nicht nötig.

## Hitzeflimmern

Heiße Luft verschiebt das Bild dahinter ein wenig, das Muster steigt auf (`src/features/effects/heat.ts`). Sie ist ein Emitter mit `effect: "heat"` und steht in `effekte.json`, weil sie am gerechneten Licht nichts ändert:

```json
"emitters": { "hitze-haube": { "effect": "heat", "node": "emit:dampf-2", "rate": 1, "size": [1.7, 1.7], "offset": [0, -0.25, 0.1], "rest": 0.35 } },
"signals": { "kessel-heizt": { "when": { "flag": "maschinenraum.laeuft" }, "drives": [{ "do": "emit", "emitter": "hitze-haube" }] } }
```

| Feld | Bedeutung |
|---|---|
| `rate` | Stärke. 1 verschiebt um bis zu gut einen Zentimeter, mehr wird schnell zu Wasser |
| `size` | Breite und Höhe in Metern. Unten in der Mitte liegt der Knoten, zum Rand und nach oben läuft das Flimmern aus |
| `offset` | Versatz vom Knoten in Metern, in den Achsen des Raums. Vor eine Tür oder Wand rücken: Verschoben wird nur, was hinter der Fläche liegt |
| `rest` | Anteil, der auch ohne Antrieb bleibt, z. B. für einen Kessel, der immer glüht. Vorgabe 0 |
| `phase` | wie bei Dampf: Die Stärke folgt dem Schwung der Maschine |

- **An und ab** schwillt sie in 3 und 5 s, denn Luft bleibt warm.
- **Figuren und Gegenstände davor bleiben scharf.** Die Fläche hat eine Tiefe, und ein versetzter Messpunkt, der näher liegt als sie, fällt auf den eigenen Bildpunkt zurück.
- **Eine Bildkopie** für Glas und Hitze (`src/materials/behind.ts`), aufgenommen vor allem Durchsichtigen. Heiße Luft kommt zuerst, Glas, Wasser und Staub liegen unverzerrt darüber, Dampf und Funken erst über dem fertigen Bild.
- **Schalter** „Hitzeflimmern“ (`heat`), in Niedrig aus. Bei „Bewegung verringern“ ist es immer aus. Das Umschalten baut kein Programm.

## Auflösung

Eine Front läuft über eine Figur oder ein Modell: Der Stoff wird stumpf, reißt, bricht weg und bleibt als Haufen liegen. Das Aussehen rechnet `src/materials/dissolve.ts`, den Stand `dissolveState.ts`. Auf ein Flag hin lösen sich Figuren und Modelle auf (`src/world/dissolves.ts`, für Figuren `dissolveActor.ts`, Regeln im [Vertrag](vertrag/aufloesung.md)), im Spiel zuerst in der Halle von Kapitel 3 (`kapitel3/world3d/halle/effekte.json`, Kamera und Glut dazu in `szenen.json`).

- **Staub** (`src/features/effects/roomDust.ts`): Flocken (`crumbs.ts`) liegen wie der Schnee als weiche Vierecke im Hauptpass, mit echtem Licht und Schatten, nie schmaler als zwei Bildpunkte. Der Hauptprozessor schreibt nur Ort und Zeit der Geburt, den Fall rechnet das Programm. Wolken (`crumbClouds.ts`) kommen nach der Kantenglättung und machen die Kante weich. Wie weit Flocken streuen und wie groß die Wolken sind, folgt aus der Fläche des Ziels (`spreadOf`, `cloudsOf`). Ohne WebGPU sind fallende Flocken so gut zu sehen wie mit, denn der Ersatzfilter holt sie nach ihrer Maske aus dem neuen Bild ([Kantenglättung](kantenglaettung.md)). Auf Testbildern mit angehaltener Uhr fehlen sie leicht, warum, steht dort. `?effects=dissolve` zeigt nur den Staub. Die Ansicht hat noch ihre eigenen Krümel (`src/viewer/dissolveCrumbs.ts`).
- **Ausprobieren:** `viewer.html?scene=aufloesung`. `ziel=figur` (`figur=<id>`), `nah` (Ausschnitt, `knochen=<name>` ist Pflicht) oder `modell` (`asset=<id>`). Dazu `yaw`, `clip`, `quality` und `backend=webgl`. `heil=1` zeigt dasselbe Ziel ohne Vorbereitung, zum Vergleich mit Stand 0.
- **Ein Stand** von 0 bis 1 sagt, welchen Anteil ihres Wegs die Front hinter sich hat. Er darf unterwegs stehen bleiben, nichts wird simuliert. Was danach kommt, zählt in Sekunden (`settled`). Bei „Bewegung verringern“ blendet stattdessen das Ganze aus (`fade`).
- **Arme** gehen von ihrem Ende her, der Rumpf von oben, an der Schulter treffen sie sich. `dissolveParts(root, { arms: true })` (`src/world/dissolveParts.ts`) teilt dafür jedes Netz, an dem beides hängt, nach Knochen: dieselben Ecken, dasselbe Skelett, ein Zeichenaufruf mehr. Aufrufen, solange die Figur in Ruhelage steht, und erst, wenn sie sich auflösen soll. `undo` stellt die Netze wieder her. Den Weg der Arme gibt `limbOf`, `markDissolve` bekommt je Teil `arm`.
- **Material:** `library.dissolving(name)` ist eine eigene Fassung, mit `dissolving(name, true)` auch noch verwandelt. Nur vorgemerkte Netze bekommen sie (`markDissolve`), und vor dem Lauf zeichnet sie dasselbe Bild wie das heile Material.
- **Schatten:** `showGone` schreibt den Stand ans Netz (`userData.gone`), nach jeder Änderung am Lauf. Nur solange er sich ändert, zählt das Netz als bewegt.
- **Kein Abbild hinter der Front:** Das Band um die laufende Front meldet der Kantenglättung, dass dort gleich nichts mehr steht, siehe [Kantenglättung](kantenglaettung.md). Dafür merkt sich `showGone` den letzten Schritt der Front (`stride`).
- **Kein Varying mehr:** Der Bruch rechnet mit dem Ort in Ruhe, den die Muster der Materialien schon führen.

## Figur im Schatten

Wie eine Figur im Schatten steht (FA-E-96), Einträge siehe [Vertrag](vertrag/figur-im-schatten.md).

- **Kopie statt Raster:** `src/materials/shade.ts` zeichnet die Figur nach allem Undurchsichtigen und liest dabei die Kopie des Bildes hinter ihr, dieselbe wie Glas (`behind.ts`). Sie schreibt weiter Tiefe. So sieht man nur ihre vorderste Fläche, ohne Punktraster und ohne Sortieren. Die Kopie entsteht auch mit abgeschalteter Brechung, solange jemand im Schatten ist (`shadow.shown`).
- **Mischen im Shader:** Das Material gilt als durchsichtig, mischt aber nicht (`NoBlending`). Sonst bliebe im Hauptpass die Normale der Fläche dahinter stehen, bei der Tiefe der Figur, und die Verdeckung rechnete falsch.
- **Deckung:** 0,8 in der Fläche (`COVER`), am Rand weniger. Vor hellem Grund bleibt etwas vom Hintergrund stehen, sonst wäre sie ein Loch im Bild.
- **Zwillinge:** Beim Aufbau des Raums hängt an jedem Netz ein ausgeblendeter Zwilling mit der Fassung (`-schatten`), an Stoff, Haar und Leder dazu der Ruß (`-russ`). An ihnen findet das Aufwärmen die Programme. Der Beginn tauscht nur noch Materialien. Wer in keinem Raum einen Eintrag hat, bekommt keine.
- **Ihr Glas zuletzt:** Glas schreibt keine Tiefe, Tusche und Ruß übermalten es. Solange sie verborgen ist, kommt es deshalb nach beiden (`renderOrder`). Was es bricht, liest es aus der Kopie ohne ihren Körper: Im Glas sieht man den Raum hinter ihr.
- **Fronten:** Stand und Dauer rechnet `shadeState.ts`, ohne Shader. Alle Muster hängen an der Figur in Bindehaltung und wandern beim Gehen nicht.
- **Splitter:** Endet es aus Angst, löst `src/features/effects/shards.ts` bis zu 90 der Flocken, die auch beim Auflösen fallen (`crumbs.ts`), dunkel und größer. Es gibt sie nur in Räumen mit einem Eintrag `fear`, sie entstehen mit dem Raum und sind vorgewärmt. Die Plätze liegen gleichmäßig auf den Netzen, die zu sehen sind. `?effects=shade` zeigt nur sie.

## In der Demo

| Stelle | Auslöser | Was passiert |
|---|---|---|
| Die Maschine erwacht (Maschinenraum) | `maschinenraum.laeuft` | Das Bild kippt in 1,2 s zu `werk`: wärmere Lichter, sattere Farben. Darüber schlägt `anlauf` kurz aus: 0,6 s steigen Wärme und Helligkeit deutlich, das Bild schwankt leicht, nach 2,8 s ist es vorbei. Ein Hebel stellt es in 2 s zurück. In Ruhe gilt keine Stimmung, das ruhende Bild ist so freigegeben, wie das Licht es zeichnet. |
| Kessel (Maschinenraum) | glüht immer, `maschinenraum.laeuft` | Über der Haube und vor der Feuertür flimmert die Luft, in Ruhe mit einem Drittel der Stärke, dazu im Lauf am linken Dampfaustritt. |
| Blick in Vitas Kolben (Rotunde) | `vita.kolben-gezeigt`, gesetzt an jeder Frage nach dem Kolben | 4 s lang verblasst alles außer Grün, das Bild wiegt sich, der Trank leuchtet auf und wallt (`swell` in `world3d/figuren/vita.json`). Die Kamera zeigt dabei den Kolben (`cameras.json`, `gespraech-vita-foyer-knoten-kolben`). Nur beim ersten Fragen. |
| Der Putto wird zu Gold (Rotunde, Finale) | `foyer.feuerwerk-klein` oder `foyer.feuerwerk-gross` | Von der Wunderkerze an seinem Hut läuft in 3 s eine glühende Linie über Gesicht, Arme und Bauch hinab, dahinter ist er aus Gold. Am Sockel endet sie ausgefranst (`reach` 0,9 m), das Becken bleibt Stein, der Hut violett. Er bleibt golden bis zum Schlussbild, nach dem Laden steht er sofort so da. Beim großen Feuerwerk sieht man den Anfang, dann steigt der Blick mit den Raketen. |

`src/world/moments.test.ts` prüft alle drei an den echten Daten.

## Schalter in der Adresse

| Schalter | Wirkung |
|---|---|
| `stimmung=<name>` | überall diese Stimmung. `neutral`: unverändertes Bild. `aus`: ohne den Schritt in der Bildkette, zum Messen |
| `wandel=<name>:<stand>` | hält eine Verwandlung des Startraums fest, z. B. `room=foyer&wandel=putto:0.5` |
| `wandel=aus` | ohne die zweite Fassung der Materialien, zum Messen |
| `fluessigkeit=alt` | Flüssigkeiten der Figuren wie in den Clips, zum Vergleichen und Messen |
| `ruhig=1` | wie „Bewegung verringern“ für Kamera, Bild, Buch und Nahansicht. Code fragt immer `calmMotion` (`src/app/motion.ts`), nie `matchMedia`. Übergänge im CSS richten sich nur nach dem System |

`npm run e2e:effekte` prüft im Browser: neutral ist bildgleich, ein Wechsel baut kein Programm, ein Klick trifft auch bei vollem Schwanken.

`npm run e2e:wandel` (dazu `-- --backend webgl`, `-- --quality niedrig`) verwandelt den Putto und zurück: kein neues Programm, Stand 0 wie vorher, und sechs Bilder nach dem Durchgang der Kante steht das Bild, auch bei fahrender Kamera. Ein Zuspätkommen um ein einziges Bild macht den Test rot.

`npm run e2e:aufloesen` (dazu `-- --backend webgl`, `-- --quality niedrig`) löst den Brunnen mit dem Putto auf. Den Eintrag dazu bekommt nur die Seite des Tests, im Foyer steht keiner. Geprüft: Stand 0 sieht aus wie ohne Eintrag, bei 0,4 fehlt das Modell oben und steht unten noch, der Lauf vom Flag bis zum Verschwinden baut kein Programm, zehn Bilder nach der Front steht kein Abbild des alten Stoffs mehr, und mit gesetztem Flag geladen wird das Modell nie gezeichnet.

`npm run e2e:schatten` (dazu `-- --backend webgl`, `-- --quality niedrig`) verbirgt die Spielfigur im Foyer und zeigt sie durch Licht wieder, auch hier steht der Eintrag nur im Test. Geprüft: Ihre Netze tragen dabei die Tusche und danach nicht mehr, und in beiden Läufen entsteht kein Programm.

`npm run e2e:nachziehen` schaltet im Maschinenraum die Maschine an und aus und lässt einen Blitz aufleuchten: Kurz danach darf kaum mehr vom alten Bild stehen als beim unveränderten `@pmndrs/upscaler`, und im Stand muss das Bild schärfer sein als seines. Wer ein Licht oder eine Farbe wechseln lässt, während die Kamera steht, braucht dafür keine Maske, siehe [Bildkette](bildkette.md).

`npm run e2e:hitze` (dazu `-- --backend webgl`) vergleicht den Kessel bei stehender Uhr mit und ohne Hitzeflimmern: Dahinter verschiebt sich das Bild, eine Figur davor bleibt gleich und färbt nicht ab, „Bewegung verringern“ schaltet es aus, und der Schalter baut kein Programm.
