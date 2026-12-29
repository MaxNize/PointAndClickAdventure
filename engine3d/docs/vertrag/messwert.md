# Einem Wert folgen

Eine Klappe ist offen oder zu, dafür gibt es `pose` ([Raum](raum.md#zustände-und-bewegung)). Der Balken einer [Waage](../../../docs/architektur/asset-vertrag/waage.md) kennt viele Lagen. Mit `gauge` folgt ein Knoten deshalb einem Wert des Spielstands (FA-E-67).

## Aufbau

```json fragment
{ "schemaVersion": 1,
  "motions": {
    "balken": { "type": "gauge", "node": "pivot:balken", "read": "scale.marktwaage",
      "stops": [[0, { "rz": 20 }], [6, { "rz": 8 }], [10, {}], [20, { "rz": -10 }]], "hz": 0.9, "damping": 0.2 },
    "schale-links": { "type": "gauge", "node": "pivot:schale-links", "read": "scale.marktwaage",
      "stops": [[0, { "rz": -20 }], [6, { "rz": -8 }], [10, {}], [20, { "rz": 10 }]], "hz": 0.9, "damping": 0.2 } } }
```

| Feld | Bedeutung |
|---|---|
| `read` | Name des Werts: `scale.<id>` ist die Summe auf der Waage, `clock.<id>` der Rest einer [Sanduhr](../../../docs/architektur/asset-vertrag/sanduhr.md) von 1 (voll, auch vor dem Start) bis 0 |
| `stops` | mindestens zwei Stufen `[Wert, Lage]`, die Werte wachsen. Die Lage hat dieselben Felder wie bei `pose`. Dazwischen geht es gerade, außerhalb gilt die letzte Stufe |
| `hz`, `damping` | freiwillig, nur zusammen: Eigenfrequenz und Dämpfung der Feder (größer als 0, `damping` höchstens 1), mit der der Knoten nachschwingt. Ohne sie folgt er dem Wert direkt |

- **Kein Antrieb:** `gauge` liest immer, `motion` oder `pose` darauf ist `room3d.drive-type`. Ob das Ding zu sehen ist, regelt weiter `show`.
- **Beim Betreten und Laden** steht der Knoten sofort richtig. Danach schwingt er ein.
- **Es federt die Lage, nicht der Wert.** Er schwingt deshalb auch über die äußerste Stufe hinaus. Lass dort am Modell etwas Luft.
- **Hängendes bleibt senkrecht**, wenn seine Stufen die Drehung des Balkens mit umgekehrtem Vorzeichen nennen und `hz` und `damping` gleich sind.
- **Bei „Bewegung verringern“** geht er weich ans Ziel, ohne nachzuschwingen.
- **`scale` und `sy`** sind größer als 0. Soll etwas ganz verschwinden, nimm dazu `show`. Nimm für beide keine Feder: Sie schwingt unter 0, und das Modell stülpt sich um.
- **Im Betrachter** steht der Knoten in seiner Ruhelage, denn dort gibt es keinen Spielstand.

## Regeln

| Regel | Fehlercode |
|---|---|
| Den Wert in `read` gibt es | `room3d.gauge-unknown` |
| Mindestens zwei Stufen, ihre Werte wachsen | `room3d.gauge-stops` |
| Kein Raumteil und kein Signal treibt ein `gauge` an | `room3d.drive-type` |
| Eine [Beigabe](schicht.md) bewegt nur eigene Knoten | `room3d.extra-node` |
