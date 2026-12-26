# Ruheplatz

Auf einem Ruheplatz sitzt eine Figur: Bank, Stuhl, Bettkante. Wer dort sitzt und wann, steht in `room.json` ([Asset-Vertrag](../../../docs/architektur/asset-vertrag/raum.md)), wie der Sitz gemessen ist, hier. Aus den Maßen rechnet die Engine die Haltung. Deshalb passt sie zu jeder Körpergröße, und kein Modell braucht einen Clip dafür.

## Stand

- Eine Figur, deren gültiger Platz `rest` nennt, sitzt im Raum sofort richtig: beim Betreten, nach dem Laden, nach einem Schnitt und nach einem Platzwechsel.
- Hinsetzen und Aufstehen sieht man vorerst nicht. Schalte das Flag nur, wenn die Figur nicht im Bild ist, etwa in einem Schnitt.
- **In einer [Schicht](schicht.md) zu einem Raum des Grundspiels** ist `rests` noch nicht erlaubt (`game.base-light`). In ihren eigenen Räumen schon.

## Zwei Angaben

**1. Der Platz der Figur** in `room.json` bekommt `rest`. `x`, `y` ist die Mitte der Sitzfläche, bei tiefen Möbeln wie einem Bett ein Punkt rund 15 cm hinter der Vorderkante, sonst säße sie mitten darauf. `facing` ist die Richtung über die Platte: `{ "character": "gaertnerin", "x": 778, "y": 923, "facing": "back", "rest": "bank-1", … }`.

**2. Der Ruheplatz** desselben Namens steht in `world3d/<raum>/` unter `rests`:

```json fragment
{ "schemaVersion": 1, "rests": {
  "bank-1": { "height": 0.56, "clear": 0.55, "desk": { "height": 0.79, "edge": 0.23 }, "turn": -25, "leave": [900, 923] },
  "hocker": { "height": 0.46, "depth": 0.34 } } }
```

| Feld | Pflicht | Bedeutung |
|---|---|---|
| `height` | ja | Oberkante des Sitzes über dem Boden an dieser Stelle (m). Eine Stufe aus `frame.floor` zählt nicht mit |
| `depth` | nein | Tiefe des Sitzes von vorn nach hinten (m), Vorgabe 0,29. Bei tiefen Möbeln weglassen |
| `clear` | nein | freie Tiefe vor der Sitzmitte für Knie und Füße (m), Vorgabe frei |
| `desk` | nein | Platte davor: `height` über dem Boden, `edge` Abstand ihrer Kante von der Sitzmitte (m). Fehlt sie, liegen die Hände auf den Schenkeln |
| `turn` | nein | so weit sitzt die Figur gegenüber `facing` gedreht, −90 bis 90 Grad, positiv nach ihrer linken Seite. Die Platte dreht sich nicht mit |
| `leave` | nein | Punkt `[x, y]` im Grundriss, an dem sie steht, wenn sie sichtbar aufsteht. **Wird schon geprüft, wirkt aber erst, wenn es das sichtbare Aufstehen gibt** |

`rests` gehören am besten in `figuren.json`: Die Datei zählt nicht zum gebackenen Licht, und eine neue Sitzhöhe macht es nicht ungültig.

## Grenzen

Ein schräger Tisch geht nicht, die Platte ist immer waagerecht. Auf Treppenstufen sitzt niemand: Vor dem Sitz muss der Boden so hoch sein wie unter ihm.

## Aufstehen und hinsetzen

Es gibt keinen eigenen Effekt. Ein Flag macht einen anderen Platz der Figur gültig, einen mit oder einen ohne `rest` ([mehrere Plätze](figur.md#clips-im-raum)). Nach dem Laden sitzt sie sofort richtig.

- **Loslaufen:** erst das Flag, dann `walkTo`. Umgekehrt bleibt sie sitzen, und der Kern meldet `effect.character-resting`.
- **Hingehen und setzen:** erst `walkTo`, dann das Flag. Wechselt das Flag, während sie läuft, geht sie den Weg zu Ende und sitzt danach.
- **Ansprechen, `face`, `say` und `playAnimation`** gehen im Sitzen wie im Stehen. Ein Platzwechsel ist das nicht.

## Im Sitzen

- **Blick:** Oberkörper und Kopf wenden sich zum Sprecher, bis rund 80° ab der Richtung des Körpers. Becken und Beine bleiben. `face` dreht nur Oberkörper und Kopf, höchstens 45°. Zurück geht es mit `face` auf die Richtung des Platzes. Soll die Gesprächskamera das Gesicht sehen, sitzt die Figur mit `turn` schräg.
- **Hände:** Sie liegen auf der Platte oder den Schenkeln. Tut ein Arm im Clip etwas (`talk`, `winken`), folgt er ihm, immer über der Platte. Eine Hand mit Requisite folgt ganz dem Clip.
- **Sprechblase, Augen und Klickkörper** sinken mit. Schritte meldet eine Sitzende nicht.
- **In einer Szene**, die sie mit `figure` führt, steht sie. Danach sitzt sie sofort wieder.

## Regeln

| Regel | Fehlercode |
|---|---|
| Jedes `rest` in `room.json` steht im Raum unter `rests`. Ein Sitz ohne Figur ist erlaubt | `room3d.rest-missing` |
| `height` liegt zwischen 0,3 und 0,7 m, die Platte 0,18 bis 0,30 m über dem Sitz. `clear` ist 0,45 bis 2 m, `depth` höchstens 0,6 m, `edge` höchstens 0,35 m | `room3d.rest-fit` |
| `leave` liegt auf der begehbaren Fläche und höchstens 0,8 m von jedem Platz, der diesen Sitz nennt | `room3d.rest-leave` |
| Zwei Figuren sitzen nie zugleich auf demselben Ruheplatz | `room3d.rest-twice` |

Die letzte Regel meldet nur, was die Bedingungen sicher zeigen: Der eine Platz gilt nie, ohne dass auch der andere gilt. Hängen beide an verschiedenen Flags wie `woche1` und `woche2`, musst du selbst darauf achten.
