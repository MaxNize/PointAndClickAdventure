# Effekte

Effekte löst du in jedem Raum über Daten aus. Ein ganz **neuer** Effekt ist eine Aufgabe für die Engine, nie Teil eines Raums. Alle Werte mit Erklärung: [Effekte](../effekte.md).

## Was es gibt

| Effekt | Datei | Beispiele |
|---|---|---|
| Teilchen und Flammen (`emitters`) | `world3d/<raum>/emitters.json` | `sparks`, `steam`, `embers`, `flame`, `candle`, `dust`, `drip`, `squeak`, `water`, `firework`, `breath` |
| Heiße Luft (`heat`) | `world3d/<raum>/effekte.json` | Flimmern über einem Kessel |
| Schneefall (`snow`) | `world3d/<raum>/effekte.json` | es schneit in einem Hof |
| Farbwelt je Kapitel | `world3d/effekte/farbwelten.json` | Silber in Kapitel 1, siehe [Farbwelten](farbwelten.md) |
| Bildstimmung (`mood`) | Stimmungen in `world3d/effekte/stimmungen.json` | Farben verblassen, das Bild schwankt |
| Verwandlung (`changes`) | Stoffe in `world3d/effekte/verwandlungen.json` | ein Putto wird zu Gold |
| Auflösen (`dissolves`) | Stoffe in `world3d/effekte/aufloesungen.json` | eine Kiste zerfällt zu Staub, siehe [Auflösen](aufloesung.md) |
| Figur im Schatten (`shades`) | `world3d/<raum>/effekte.json` | eine Figur steht verborgen da, siehe [Figur im Schatten](figur-im-schatten.md) |
| Flüssigkeit (`liquids`) | `world3d/<raum>/effekte.json` oder Figur | ein Glas füllt sich und schwappt |
| Kulissen hintereinander (`covers`) | `world3d/<raum>/effekte.json` | neun Landschaften vor einem Fenster, gezeichnet wird nur die sichtbare |

## Teilchen

```json fragment
{ "schemaVersion": 1,
  "emitters": {
    "ventil": { "effect": "steam", "node": "emit:ventil", "rate": 12 },
    "funken": { "effect": "sparks", "node": "emit:amboss", "rate": 0, "phase": "presse", "burst": { "at": 0.28, "count": 40 } } } }
```

- `node` ist ein Knoten `emit:` oder `anchor:` in einem Asset. Sonst: `room3d.invalid` oder `room3d.node-missing`.
- `burst` gibt je Umdrehung der `phase` einen Stoß.
- `breath` ist Atem in der Kälte: `rate` sind **Atemzüge je Sekunde** (ruhig rund 0,25, frierend rund 0,4), der Knoten sitzt am Mund und zeigt dorthin, wohin die Figur blickt. Die Wolken sind klein und kühl, das Licht am Ort färbt sie kaum. Auch im Dunkeln bleibt der Atem deshalb sichtbar. Jeder Name atmet zu seiner eigenen Zeit, der erste Zug kommt bis zu 1/`rate` Sekunden nach dem Einschalten. Ausschalten bricht einen laufenden Zug ab. Ab rund 0,9 gehen die Züge ineinander über. `burst` gibt es hier nicht.
- An und aus geht es mit `{ "do": "emit", "emitter": "ventil" }`. Ohne Antrieb läuft der Effekt immer.
- Effekt, Licht und Klang derselben Sache heißen gleich: `ventil`, `ventil`, `ventil`.

## Schneefall

```json fragment
{ "schemaVersion": 1,
  "emitters": {
    "schnee-hof": { "effect": "snow", "node": "emit:hof", "rate": 4, "area": [[40, 140], [2760, 2800]], "top": 7, "wind": [0.08, 0], "figures": 0.5 } } }
```

Der Schnee fällt langsam in einem Kasten und nimmt jedes Licht des Raums mit seinem Schatten an. Er steht in `effekte.json`: Dichte und Fläche lassen sich ändern, ohne das Licht neu zu rechnen.

| Feld | Regel |
|---|---|
| `rate` | Flocken je m³ in der Stufe Hoch, über 0, höchstens 12. Mal Rauminhalt höchstens 20.000 je Eintrag, für mehr siehe „Große Flächen“ |
| `area` | Pflicht: zwei gegenüberliegende Ecken im Grundriss (Einheiten), die erste in beiden Werten kleiner |
| `top`, `bottom` | Höhe von oben bis unten in m. `top` ist Pflicht, `bottom` ohne Angabe 0 |
| `wind` | freiwillig: m/s in x und z, zusammen höchstens 0,6 |
| `node` | irgendein `emit:` oder `anchor:` im Raum, seine Lage zählt nicht |
| `figures` | freiwillig: So viel Schnee bleibt auf Figuren liegen, 0 bis 1. Ohne Angabe keiner, siehe [Schnee auf Figuren](#schnee-auf-figuren) |

- **Wände und Dächer kennt er nicht.** Endet eine Fläche vor der Wand, fällt nichts hindurch. Drinnen und draußen sind zwei Einträge, ein Vordach lässt man zwischen zwei Flächen aus.
- **Große Flächen** teilt man in mehrere Einträge mit gleichem `rate`, `top`, `bottom` und `wind`. 40 × 15 m bei 12 m Höhe und `rate` 4 wären 28.800 Flocken, also zwei Einträge. Nachbarn überlappen sich um **0,3 m (60 Einheiten)**: So weit blendet jede Fläche zum Rand hin aus, zusammen ergibt das an der Naht wieder volle Dichte. Ohne Überlappung bliebe dort ein Streifen ohne Schnee, mit mehr fiele er dichter. Zum Schalten bekommt jeder Eintrag seinen eigenen Antrieb `emit` im selben Signal.
- `phase` und `burst` gibt es nicht. An und aus geht es mit `emit`, in 8 s werden es mehr oder weniger Flocken. Nach dem Laden steht der Zustand sofort.
- **Stufen:** In Mittel sind es 40 % der Flocken, in Ultra 150 %.
- **„Bewegung verringern“:** In 2 s hören Pendeln und Böen auf, der gerade, langsame Fall bleibt. Angehalten sähen die Punkte wie ein Fehler aus.
- Im Spiegelbild des Bodens fehlen die Flocken. Liegender Schnee ist ein [Material](material.md#schnee).

### Schnee auf Figuren

Mit `figures` bleibt Schnee auf Mütze, Haar und Schultern jeder Figur liegen, die in `area` steht, auch auf der Spielfigur. Bei 0,5 ist eine Mütze geschlossen weiß und die Schultern tragen Reste, ab 0,65 werden sie zur weißen Fläche. An den Figuren selbst ist nichts einzutragen. Gesicht, Haut, Schleier und alles Leuchtende bleiben frei.

- **Anwachsen:** in 60 s Spielzeit bis zur vollen Menge. Menü, Titel und Türfahrt halten es an, Zwischensequenzen nicht. Beginnt das Spiel mit einem Spielstand im Schnee, liegt gleich die volle Menge.
- **Behalten:** Wer die Fläche verlässt, behält seinen Schnee. Hört es auf zu schneien (`emit`), bleibt er liegen. Überlappen sich zwei Flächen, zählt der größere Wert.
- **Raumwechsel:** Die Spielfigur kommt im nächsten Raum ohne Schnee an, mit Schnitt oder Blende sofort, durch eine Tür fällt er in höchstens 1,5 s ab. Alle anderen bleiben, wo sie sind, und behalten ihren.
- **Kosten:** Nur ein Raum mit `figures` übersetzt die Programme dafür, beim Laden und nicht beim ersten Schnee.

## Stimmung, Verwandlung, Flüssigkeit

```json fragment
{ "schemaVersion": 1,
  "mood": "still",
  "changes": { "statue": { "asset": "statue", "to": "gold", "from": "oben", "sec": 3 } },
  "liquids": { "kolben": { "node": "pivot:kolben", "shape": "schnitt", "fill": 0.2, "slosh": { "hz": 2, "damping": 0.15, "max": 20 } } },
  "signals": {
    "zauber": { "when": { "flag": "keller.verzaubert" }, "drives": [
      { "do": "change", "change": "statue" },
      { "do": "liquid", "liquid": "kolben", "fill": 0.8, "ms": 1500 },
      { "do": "mood", "mood": "werk", "ms": 1200, "forMs": 4000 }
    ] } } }
```

- `mood` ist die Grundstimmung des Raums. Der Antrieb `mood` legt eine andere darüber.
- `forMs` lässt den Effekt von selbst zurückgehen. Er beginnt nur, wenn die Bedingung gerade wahr **wird**, nicht nach dem Laden.
- `changes` nennt genau eins von `asset` und `node`. `from` ist `oben`, `unten` oder eine Liste mit ein bis vier Knoten.
- `liquids`: Bei `schnitt` ist das Netz das ganze Innere des Gefäßes. Bei `kugel` ist es ein Stück einer Kugel um den Knoten. Die Farbe kommt aus einem Material `leuchten-*`.

Eine neue Stimmung ist ein Eintrag, kein Code:

```json stimmungen
{ "schemaVersion": 1, "moods": { "still": { "tint": "#cfdcff", "contrast": 0.96, "saturation": 0.55 } } }
```

## Kulissen hintereinander

Verdecken Kulissen einander ganz, nennt `covers` sie der Reihe nach, die vorderste zuerst. Hinter der ersten, die voll steht, zeichnet das Spiel keine mehr.

```json fragment
{ "schemaVersion": 1, "covers": { "aussicht": [ "part:aussicht-tag", "part:aussicht-1", "part:aussicht-abend" ] } }
```

- **Wann eine steht,** sagt weiter ihr Antrieb `show`. Eine Kulisse ohne Antrieb steht immer. `covers` lässt nur weg, was dahinter liegt.
- **Im Wechsel fehlt nie eine:** Solange die vordere geht (`fadeMs`), steht die nächste schon dahinter.
- **Ob sie sich wirklich verdecken, prüft niemand.** Ist die vordere kleiner, durchsichtig oder von der Seite zu umgehen, entsteht ein Loch. Sieh dir jede Kamera an.
- Alle Knoten sind `part:` oder `pivot:`, jeder je Liste höchstens einmal, sonst `room3d.invalid`.

## Nasser Boden

`floor.wet` in `effekte.json` sagt, wann der [polierte Boden](raum.md#polierter-boden) nass ist. Nass sieht er aus, wie `polish`, `wiped` und `reflect` es sagen. Trocken ist er matt: Das Spiegelbild ist nur noch ein Schimmer.

```json fragment
{ "schemaVersion": 1, "floor": { "polish": 0.85, "reflect": "alles", "wet": {
  "when": { "not": { "flag": "tag.abend" } },
  "dry": { "when": { "not": { "flag": "korridor.betreten" } }, "area": [[1480, 860], [2060, 860], [2060, 1500], [1480, 1500]] },
  "mop": { "actor": "domus-lignum-hausmeister", "node": "anchor:mopp", "width": 0.44 },
  "prints": 40
} } }
```

| Feld | Bedeutung |
|---|---|
| `when` | Solange das gilt, ist der Boden nass, sonst trocken. Er trocknet in 20 s, die Pfützen zuletzt. Sieht niemand den Raum, wechselt er sofort |
| `matt` | freiwillig, 0 bis 1, Vorgabe 0,45: Anteil des Glanzes von `polish`, der trocken bleibt. Ein Faktor, kein eigener Glanz: 0 nichts, 1 wie nass, 0,45 bei `polish` 0,85 ergibt 0,38 |
| `dry` | freiwillig: Stück, das noch niemand gewischt hat, solange sein `when` gilt. Danach schließt sich der Film in 6 s vom Rand her. `area` in Einheiten, konvex und im Raum, sonst `room3d.wet-area` |
| `mop` | freiwillig: Wo dieser Knoten der Figur den Boden berührt, wird er nass. `width` in Metern, 0,1 bis 1 |
| `prints` | freiwillig, 5 bis 120: So viele Sekunden stehen Abdrücke, matt und mit einem hellen Hauch. Jede Figur mit Skelett macht sie, nur auf nassem Boden. Ohne das Feld gibt es keine |

- **Der Zustand folgt nur aus Flags,** auch aus Marken einer Szene ([Szenen](szene.md)). Im Spielstand steht nichts davon.
- `wet` braucht `reflect`, sonst `room3d.invalid`. Fehlt die Figur im Raum: `room3d.actor-unknown`. Fehlt der Knoten in ihrem Modell: `room3d.node-missing`.
- Wird `dry.when` wieder wahr, während der Boden nass ist, bleibt Gewischtes nass. Ein laufendes Schließen hält nur an.
- **Große Räume:** Die Nässekarte hat 2 cm je Bildpunkt, aber höchstens 512 je Seite. Über rund 10 m Kantenlänge wird sie gröber, und Abdrücke zerfallen: Bei 40 m sind es 8 cm, ein Abdruck ist 10 cm breit. Lass `prints` dort weg.
- Das gebackene Licht bleibt gültig, denn `effekte.json` zählt nicht dazu.
- **Übersprungen, geladen, neu betreten:** Der Boden steht sofort im Endzustand, ohne Abdrücke. Ein Übergang läuft nur vor den Augen des Spielers. Gefüllt wird die Karte in `src/features/wet`.
- Unter Mittel oder mit abgeschaltetem „Spiegelnden Boden“ fehlt das Spiegelbild, und mit ihm Pfützen, Bahnen und Abdrücke. Zu sehen ist nur, wie der Boden im Ganzen Glanz verliert, wenn er trocknet.

## Regeln

| Regel | Fehlercode |
|---|---|
| In `world3d/effekte/` liegen nur `stimmungen.json`, `verwandlungen.json`, `aufloesungen.json` und `farbwelten.json` | `effects.file-unknown` |
| Die Stimmung gibt es | `mood.unknown` |
| Den Stoff gibt es | `change.look-unknown` |
| Was sich verwandelt, gibt es im Raum | `change.node-missing` |
| Der Startpunkt der Verwandlung ist im Raum | `change.origin-missing` |
| Der Knoten der Flüssigkeit ist im Raum | `liquid.node-missing` |
| Mischen (`mix`) braucht eine zweite Farbe (`second`) | `liquid.second-missing` |
| Der Eintrag, den ein Antrieb nennt, steht im Raum | `room3d.ref-missing` |
| Jede Kulisse aus `covers` ist im Raum | `room3d.node-missing` |
| `effekte.json` enthält nur, was das gebackene Licht nicht ändert, und nur sie enthält `covers`, `dissolves`, `shades` und `snow` | `room3d.effects-only` |

Die letzte Regel hat einen Grund: `effekte.json` zählt nicht zum [gebackenen Licht](licht.md#gebackenes-licht). Du kannst sie ändern, ohne neu zu backen. Deshalb darf dort nichts stehen, was leuchtet. Einzige Ausnahme: welche Modelle sich [auflösen](aufloesung.md#licht).

Erst im Spiel fällt auf, wenn das Netz für `kugel` nicht rund ist (`liquid.not-round`) oder das Material nicht leuchtet (`liquid.not-glowing`). Sieh dir jede neue Flüssigkeit im Spiel an.

## „Bewegung verringern“

Diese Einstellung gilt für alle Effekte: kein Schwanken, kein Flimmern, eine Verwandlung springt sofort um. Bildstimmungen wechseln nie schneller als 0,7 s (`src/world/moodRamp.ts`). Schnee fällt gerade weiter. Neue Effekte müssen sie auch beachten. Bewegungen aus `motions` laufen weiter, außer ihre Phase trägt [`"calm": "still"`](raum.md#zustände-und-bewegung).
