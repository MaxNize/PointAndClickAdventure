# Auflösen von Figuren und Modellen

Eine Figur, ein Modell oder ein Teil davon zerfällt zu Staub (FA-E-77, FA-E-91): Eine Front läuft über die Oberfläche, davor wird der Stoff stumpf und reißt, dahinter ist er weg.

**Stand:** Figuren, Modelle und Teile davon lösen sich im Spiel auf, mit Staub und weichen Wolken. Ohne WebGPU kann hinter Stehendem kurz ein Abbild des alten Stoffs bleiben ([Staub](#staub)). Ansehen lässt sich der Effekt in der [Ansicht zum Ausprobieren](../effekte.md#auflösung).

## Einträge im Raum

Einträge und Antrieb stehen in `world3d/<raum>/effekte.json`, nirgends sonst (`room3d.effects-only`).

```json fragment
{ "schemaVersion": 1,
  "dissolves": {
    "aufloesen-1": { "actor": "testfigur", "to": "staub", "from": "oben", "sec": 4, "leaves": "test-haufen" },
    "aufloesen-2": { "asset": "putto", "to": "staub", "from": ["anchor:putto-kopf"], "sec": 6 },
    "aufloesen-3": { "node": "part:kiste", "to": "staub", "from": "unten", "sec": 3 }
  },
  "signals": {
    "kiste-reisst": { "when": { "flag": "test.riss" }, "drives": [{ "do": "dissolve", "dissolve": "aufloesen-3", "share": 0.4 }] },
    "kiste-weg": { "when": { "flag": "test.weg" }, "drives": [{ "do": "dissolve", "dissolve": "aufloesen-3" }] }
  } }
```

| Feld | Regel |
|---|---|
| `actor`, `asset`, `node` | genau eins. `actor` ist eine Figur aus `room.json` oder `player`, `asset` ein ganzes Modell, `node` ein Teil davon (`part:` oder `pivot:`) |
| `to` | Stoff aus `world3d/effekte/aufloesungen.json` |
| `from` | `oben`, `unten` oder eine Liste mit 1 bis 4 Knoten, bei Figuren Gelenken wie `hand_l` |
| `sec` | Dauer des ganzen Wegs der Front, 0,5 bis 30. Der Staub setzt sich danach noch |
| `leaves` | Modell aus `assets`, das von der Figur zurückbleibt. Freiwillig, nur mit `actor` |
| `share` am Antrieb | Anteil des Wegs, über 0 bis 1, Vorgabe 1 (ganz weg) |

- **In Stufen:** Im Beispiel reißt die Kiste erst zu 40 % auf und verschwindet mit dem zweiten Flag ganz. Gelten mehrere Signale, zählt der größte `share`. Bei 0,5 und `sec` 10 läuft die Front 5 s.
- **In einer Zwischensequenz:** Eine Sequenz löst über ein Spielflag aus, das sie setzt. `szene.<id>` und Marken gelten nur, solange sie läuft, danach stünde alles wieder heil da.
- **Die Figur muss weg sein:** Löst ein Flag sie ganz auf, nimmst du es in `room.json` mit `not` in ihr `visibleIf` auf. Sonst stünde sie danach wieder da.
- **`player`** verschwindet nur im Bild, das Spiel kennt sie weiter. Nimm das nur, wenn danach Epilog oder Spielende folgt. Eine Prüfung dafür gibt es nicht.

## Stoffe

`world3d/effekte/aufloesungen.json` gilt für alle Räume. Neue Stoffe brauchen keinen Code. Es gibt `staub`.

```json aufloesungen
{ "schemaVersion": 1,
  "looks": {
    "staub": {
      "color": "#9a9186", "dark": "#3b3630",
      "cracks": { "scale": 42, "ahead": 0.42 },
      "edge": { "width": 0.05, "ragged": 0.07, "plates": 0.25 },
      "dust": { "perM2": 2500, "size": [0.002, 0.007], "fall": 1.1, "wind": [0.05, 0.03] },
      "cloud": 0.3 } } }
```

| Feld | Bedeutung |
|---|---|
| `color`, `dark` | Farbe des müden Stoffs und des Staubs, Farbe von Bruch und hohler Innenseite |
| `cracks` | `scale`: Platten je Meter. `ahead`: So weit vor der Front reißt es (m) |
| `edge` | `width`: Breite des rauen Rands (m). `ragged`: So weit franst er aus (m). `plates`: Bei 0 rieselt der Rand, bei 1 lösen sich ganze Schollen |
| `dust` | `perM2`: Flocken je m² Oberfläche. `size`: Größe von und bis (m). `fall`: Endtempo (m/s). `wind`: nach x und z (m/s) |
| `cloud` | Dichte der weichen Wolken, 0 bis 1 |

## Staub

- Flocken lösen sich, wo die Front gerade ist, bei Figuren in der Haltung dieses Bildes. Sie fallen bis zur Fläche unter dem Ziel, bleiben 2 bis 6 s liegen und vergehen. Was von einer Figur bleiben soll, steht unter `leaves`.
- Ein Raum hat höchstens 12.000 Flocken, mal Anteil der Teilchen je Qualitätsstufe. Reicht das nicht, werden alle Einträge gleich viel dünner. Große Ziele bekommen größere Wolken, nicht mehr.
- Leuchtendes und Glas geben keinen Staub.
- Trägt eine Figur etwas lose in der Hand (alles am Knoten `prop_r` und an den Gelenken darunter), entscheidet seine Größe. Misst es in Ruhehaltung höchstens 0,5 m (Diagonale), ist es mit dem Beginn weg, samt dem Schein, den es auf Hand und Rock wirft, und gibt keinen Staub. Lass die Auflösung dann hinter einem Schnitt beginnen, wenn man es sieht. Größeres zerfällt mit der Figur.
- Wie weit die Flocken streuen, folgt aus der Fläche des Ziels: ab 2,25 m² (jede Figur) bis 0,3 m, an einer Hand wenige Zentimeter. Ein Feld gibt es dafür nicht. Die Dicke der Flocken steht fest im Code (`src/features/effects/crumbField.ts`).
- In WebGPU steht hinter der Front kein Abbild des alten Stoffs, auch nicht bei einer stehenden Figur und nicht hinter Staub. Der Ersatzfilter ohne WebGPU kennt die Marke dafür nicht, dort kann für wenige Bilder eines bleiben. Zehn Bilder nach der Front ist es auch dort weg. In WebGPU bleiben direkt am Rand für wenige Bilder feine Reste, und wo etwas weniger als 5 cm hinter dem Stoff liegt, kann er länger nachleuchten.

## So verhält es sich im Spiel

| Fall | Was geschieht |
|---|---|
| Dasselbe Flag schaltet das Modell über `show` ab | bleibt zu sehen, bis die Front durch ist. War es vorher nicht zu sehen, taucht es nicht auf |
| Dasselbe Flag nimmt die Figur aus dem Raum | bleibt zu sehen, bis die Front durch ist, und behält Platz, Sitz und Clip. Anklicken lässt sie sich ab dem Flag nicht mehr. War sie vorher nicht zu sehen, taucht sie nicht auf |
| `leaves` | wächst aus dem Boden, während die Front von 30 auf 90 % läuft. Vorher fehlt es, auch ohne `show` |
| Spielfigur in einem anderen Raum | ganz. Der Eintrag gilt nur in seinem Raum |
| Auf der Figur liegt [Schnee](effekte.md#schnee-auf-figuren) | verschwindet, sobald die Front losläuft. Lös Figuren nicht im Schnee auf |
| Laden, Rückkehr in den Raum | sofort am Ziel, ohne Staub. `leaves` steht da |
| [Überspringen](szene.md#überspringen) mit eigenem Bild | im selben Bild am Ziel |
| Überspringen ohne eigenes Bild | läuft zu Ende |
| Flag wieder gelöscht (Wiederholung, Testraum) | sofort heil, ein Rückwärts gibt es nicht |
| Pause, Menü | steht still, auch der Staub |
| „Bewegung verringern“ | ganz weg: ruhiges Ausblenden in 1 s. Teilweise: springt. Keine Front, kein Staub |

## Licht

Modelle und Knoten unter `dissolves`, auch die aus `leaves`, werden [nicht mitgebacken](licht.md#gebackenes-licht), weder als Empfänger noch als Schattenwerfer. Sie bekommen ihr Licht aus den Messpunkten wie alles Bewegte. Deshalb gilt:

- Kommt ein Ziel dazu oder fällt eins weg, meldet die Prüfung `light.stale`: Der Raum braucht neues Licht.
- `sec`, `to`, `from` und `share` kannst du ändern, ohne neu zu backen. Von Einträgen mit `actor` zählt nur `leaves`, Figuren sind nicht gebacken.
- Eine [Schicht](schicht.md) darf in einem Raum des Spiels darunter nur Figuren auflösen und Modelle, die sie selbst in `beigabe.json` hineinstellt. Alles andere ist dort mitgebacken, sein Schatten bliebe stehen (`dissolve.inherited`). Auch `leaves` nennt dort nur ein eigenes Modell.

## Regeln

| Regel | Fehlercode |
|---|---|
| Den Stoff gibt es | `dissolve.look-unknown` |
| Figur, Modell oder Knoten gibt es im Raum | `dissolve.target-missing` |
| Knoten und Gelenke aus `from` gibt es | `dissolve.origin-missing` |
| `leaves` steht im Raum, höchstens 2 cm neben einem Platz der Figur | `dissolve.leaves-missing` |
| Je Ziel ein Eintrag. Ziele liegen nicht ineinander: kein Teil eines Modells, das selbst ein Ziel ist, und kein Knoten unter einem anderen Ziel | `dissolve.twice` |
| Eine Figur, die ganz weg ist, hat keinen Platz mehr, der dann noch gelten kann | `dissolve.still-there` |
| Das Ziel blendet nicht aus (`fade`) und steht nicht in `covers` | `dissolve.conflict` |
| In einer Schicht: Modell, Knoten und `leaves` kommen nicht aus dem Spiel darunter | `dissolve.inherited` |
| `when` eines Signals, das auflöst, fragt nie `szene.<id>` oder eine Marke, auch nicht in `all`, `any` und `not` | `room3d.invalid` |
| Der Eintrag, den ein Antrieb nennt, steht unter `dissolves` | `room3d.ref-missing` |

`dissolve.still-there` probiert alle Flags durch, die das Signal und `visibleIf` nennen, bis zu 12. Flags, die im Spiel nur zusammen vorkommen, kennt die Prüfung nicht: Nenn das Flag des Signals deshalb selbst in `visibleIf`.
