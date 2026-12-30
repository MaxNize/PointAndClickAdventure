# Asset-Vertrag: Brauen

Teil des [Asset-Vertrags](README.md), **Status: Entwurf**. Brauen ist die Art `heat` des [Zeitspiels](zeitspiel.md) (FA-E-66). Hier steht, was nur dafür gilt.

## Aufbau

Der Spieler stellt die Flamme, der Sud folgt ihr träge. Jede Zutat gehört in ihren Hitzebereich, und zwar in der Reihenfolge der Runden. Hitze ist eine Zahl ab 0, Zeiten sind Millisekunden bis 60 000.

| Feld | Pflicht | Bedeutung |
|---|---|---|
| `schemaVersion`, `id`, `foam`, `restart`, `boiled`, `solved` | wie beim [Zeitspiel](zeitspiel.md#aufbau) | `foam` zählt über alle Runden bis zum Überkochen |
| `flames` | ja | 2 bis 9 Stufen, aufsteigend: die Hitze, der sich der Sud nähert. Die höchste liegt auch abzüglich der größten `load` über `max`, alle anderen auch mit der kleinsten (negativen) `load` darunter. `sway` zählt dabei nicht mit: Knapp unter `max` kann schwankendes Feuer trotzdem überkochen |
| `max` | ja | ab dieser Hitze kocht es über |
| `start` | ja | `heat` (unter `max`) und `flame` (Stelle in `flames`, ab 0): der lauwarme Kessel bei jedem Öffnen und nach dem Überkochen |
| `tauMs` | ja | ab 100. Je größer, desto träger folgt der Sud |
| `backMs` | ja | So lange nimmt der Kessel nach einem Fehler nichts an |
| `tray` | ja | 1 bis 9 Zutaten in der Reihenfolge der Knöpfe, je `item` und freiwillig `early`: Effekte statt eines Fehlers, wenn die Zutat vor ihrer Runde kommt. `early` braucht eine eigene Runde der Zutat und davor eine Runde mit anderer Zutat, sonst liefe es nie |
| `harder` | nein | Je wahrer Bedingung in `when` (höchstens 9) wird jeder Bereich an beiden Seiten um `by` enger, nie schmaler als 0,06 |
| `sway` | nein | Solange `when` gilt, schwankt die Flamme um `amp`. `waves`: 1 bis 9 Wellen mit Dauer `ms` (ab 100), Anteil `part` und Versatz `shift` |
| `easy` | ja | `after` wie beim Zeitspiel. Dann ist jeder Bereich an beiden Seiten um `wider` weiter, der Sud folgt mit `pace` (0,1 bis 1) träger, und `sway` (0 bis 1) dämpft das Schwanken |
| `calm` | ja | Ohne Zeitdruck: eigene `flames` (gleich viele, aufsteigend, alle unter `max`) und `tauMs` |
| `rounds` | ja | 1 bis 9 Runden, siehe unten |

| Feld einer Runde | Pflicht | Bedeutung |
|---|---|---|
| `from`, `to` | ja | Der Bereich, `to` mindestens 0,06 über `from` und höchstens `max`, die Grenzen zählen dazu. Die kleinste Stufe aus `flames` liegt nicht über `from`, auch wenn die `load` dieser oder der vorigen Zutat nachheizt. Eine Stufe aus `calm.flames` liegt zwischen `from` und `to` |
| `item` | nein | Zutat aus `tray`. Ohne sie geht es nur um das Feuer |
| `holdMs` | ja | Ohne Zutat: so lange am Stück im Bereich bleiben. Mit Zutat: so lange zieht sie. Das zählt nur im Bereich und wartet sonst |
| `cools`, `load` | nein, nur mit `item` | `cools` nimmt dem Sud sofort Hitze. `load` senkt jede Stufe bis zur nächsten angenommenen Zutat, negativ hebt es sie |
| `leave` | nein | Bedingung. Gilt sie nach `solved` der Runde, schließt das Spiel ungelöst. Nicht in der letzten Runde |
| `before`, `solved`, `boiled` | nein | wie beim Zeitspiel, `before` läuft aber bei jedem Beginn der Runde |

```json
{
  "schemaVersion": 1, "id": "leim-kochen", "kind": "heat", "foam": 3, "restart": "all",
  "max": 1, "start": { "heat": 0.1, "flame": 1 }, "tauMs": 5000, "backMs": 900,
  "flames": [0.05, 0.3, 0.6, 1.4],
  "tray": [{ "item": "salz", "early": [{ "type": "say", "text": "Das kommt zuletzt." }] }, { "item": "mehl" }],
  "harder": { "by": 0.025, "when": [{ "flag": "leim.klumpig" }] },
  "sway": { "when": { "not": { "flag": "leim.hilfe" } }, "amp": 0.5, "waves": [{ "ms": 7000, "part": 1, "shift": 0 }] },
  "easy": { "after": 2, "wider": 0.05, "pace": 0.7, "sway": 0.5 },
  "calm": { "flames": [0.1, 0.34, 0.6, 0.9], "tauMs": 350 },
  "rounds": [
    { "from": 0.24, "to": 0.46, "holdMs": 1500, "before": [{ "type": "say", "text": "Erst das Feuer." }] },
    { "item": "mehl", "from": 0.24, "to": 0.5, "cools": 0.1, "load": 0.3, "holdMs": 6000 },
    { "item": "salz", "from": 0.24, "to": 0.44, "holdMs": 0 }
  ],
  "boiled": [{ "type": "wait", "ms": 2200 }],
  "solved": [{ "type": "setFlag", "flag": "leim.fertig" }]
}
```

## Ablauf

- **Fehler:** Eine Zutat außerhalb ihres Bereichs oder in falscher Reihenfolge kostet einen. Fehler bleiben über die Runden und nach dem Zurücktreten stehen, erst das Überkochen und das Ende setzen sie auf 0.
- **Überkochen:** beim `foam`-ten Fehler oder sobald die Hitze `max` erreicht, auch während eine Zutat zieht.
- **Zu früh:** Hat die Zutat `early`, läuft diese Liste statt eines Fehlers. Danach geht die Runde weiter, wo sie war.
- **Verbraucht wird nichts.** Zutaten bleiben im Inventar, bis der Inhalt sie wegnimmt, am besten in `solved` ganz oben.
- **Zurücktreten** (`leaveTiming`) schließt das Spiel ungelöst, die Liste hinter `startTiming` läuft weiter. Beim nächsten `startTiming` ist der Kessel lauwarm, geschaffte Runden bleiben geschafft. Eine Zutat, die noch zog, zählt nicht. `leave` einer Runde wirkt genauso.
- **Zwischen den Runden** bleiben Hitze, Flamme und Last, wie sie sind.

## Ohne Zeitdruck

`calmTiming` lässt den Kessel offen (FA-E-85), ein Gespräch gibt es hier nicht. Die Hitze steht nach kurzer Zeit auf ihrer Stufe, nichts schwankt, zieht oder lastet, `harder` zählt nicht, und Hitze allein kocht nichts über. Was gerade zieht, ist sofort fertig. Es zählen nur noch Stufe und Reihenfolge, `foam` Fehler lassen es weiter überkochen. In einer Runde ohne Zutat gilt `holdMs` weiter: Sie ist geschafft, sobald die Stufe so lange passt, bei passender Anfangsstufe also ohne Zutun. Das gilt bis zum Ende, auch nach dem Zurücktreten und nach dem Laden. Am Ende stehen dieselben Flags wie mit Zeitdruck.

## Zur Laufzeit

| Befehl | Wirkung |
|---|---|
| `flame { to }` | Flamme auf Stufe `to` stellen, ab 0 |
| `drop { item }` | Zutat hineingeben. Ohne Wirkung in einer Runde ohne Zutat, während eine andere zieht, nach einem Fehler `backMs` lang und wenn sie schon drin ist |
| `leaveTiming` | zurücktreten |

Während einer Liste wirkt keiner davon, das ist kein Fehler. `recueTiming` ändert beim Brauen nichts: Nach einer Pause steht die Hitze, wo sie war.

Das Bild liest `state.timing.heat`: `heat`, `max`, `band` (gültiger Bereich), `fits`, `flame`, `flames` (Anzahl), `sway`, `calm`, `pulls` (Zutat, die zieht, `left` sinkt von 1 auf 0), `ready` (nimmt er eine Zutat an?) und `used`. Jeder Zugriff rechnet neu, also je Bild einmal lesen. `timingJudged` trägt bei `hit`, `miss` und `boiled` die Zutat als `item`. Kocht es durch Hitze über, fehlt sie.

Flags, Lösungsweg, Prüfungen und Fehlercodes stehen beim [Zeitspiel](zeitspiel.md#zur-laufzeit).
