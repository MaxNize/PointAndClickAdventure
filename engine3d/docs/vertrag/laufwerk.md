# Laufwerk

Für Dinge, die auf Beinen laufen: einen Weg entlang, anhalten, hinknien. Du nennst Weg und Tempo, die Engine rechnet jeden Schritt. Einen Clip brauchst du nicht. Ein Fuß am Boden steht fest, er rutscht nicht.

## Im Raum

```json fragment
{ "schemaVersion": 1,
  "walkers": {
    "wagen": {
      "asset": "wagen", "body": "pivot:wagen-rumpf",
      "legs": { "wagen-l1": 0.05, "wagen-l2": 0.525, "wagen-l3": 0, "wagen-r1": 0.55, "wagen-r2": 0.025, "wagen-r3": 0.5 },
      "path": [[-8000, 240], [-480, 240]], "speed": 2.2, "stride": 1.64,
      "kneel": { "depth": 0.45, "sec": 2.4 },
      "swings": [{ "node": "pivot:wagen-laterne", "arm": [0, -0.27, 0], "hz": 0.95, "damping": 0.09, "max": 34, "hangs": true }] } },
  "parts": { "wagen-da": { "drives": [{ "do": "walk", "walker": "wagen", "kneel": true }] } } }
```

| Feld | Bedeutung | Vorgabe |
|---|---|---|
| `asset`, `body` | das Asset und der Knoten seines Rumpfs. Ursprung des Assets ist der Boden unter der Mitte, vorn ist `+z` | |
| `legs` | Name des Beins und Anteil der Runde, um den es später dran ist, höchstens `duty` | |
| `path` | Weg im Grundriss (Einheiten), wird rund durch alle Punkte geführt | |
| `speed`, `accelerate`, `brake` | Reisetempo in m/s, Anfahren und Bremsen in m/s² | –, 0,9, 0,8 |
| `moving` | am ersten Punkt schon in vollem Tempo | nein |
| `stride` | Weg je Runde aller Beine im Reisetempo, in Metern. Langsamer werden die Schritte von selbst kürzer | |
| `duty` | Anteil der Runde, in dem ein Fuß steht, ab 0,5 | 0,58 |
| `lift`, `give` | Höhe eines Schritts, Einfedern der Schiene unter Last, in Metern | 0,22, 0 |
| `kneel` | so tief (m) und so lange (s) kniet es sich hin | |
| `swings` | was nachschwingt: Eigenschwingungen je Sekunde, Dämpfung, Schwerpunkt vom Gelenk aus (`arm`), größter Ausschlag in Grad. `hangs`: bleibt senkrecht | |

**Zustand:** Der Antrieb `walk` an einem Raumteil oder Signal schickt es los. Am Ziel bleibt es stehen, mit `kneel` kniet es sich hin. Ist das Teil aus, steht es am Anfang.

- **Sofort am Ziel** steht es nach dem Laden eines Spielstands, beim Wiederkommen in den Raum und wenn jemand eine Szene überspringt, anders als der übrige Raum auch dann, wenn sie kein eigenes Bild hat ([Überspringen](szene.md#überspringen)).
- **Ohne Antrieb** läuft es beim Betreten los, jedes Mal von vorn, sobald der Raum zu sehen ist. Das Überspringen einer Szene ändert daran nichts.
- **Nimm ein Flag, das bleibt.** Setz es in der Szene mit `setFlag` und häng `walk` daran. An `szene.<id>` hängt es nur, solange die Szene läuft: Danach ist das Teil aus, und es spränge an den Anfang.

**Sechs Beine:** Zwei Gruppen zu drei wechseln sich ab, vorn und hinten links mit der Mitte rechts. Kleine Unterschiede in der Gruppe (0, 0,025, 0,05) lassen die Tritte nacheinander klingen.

Der Boden kommt aus `frame.floor`. Fehlt das Modell, fährt der [Graukasten](raum.md#graukästen) den Weg entlang.

## Im Modell

Ein Bein `<bein>` besteht aus Knoten, die ineinander stecken. Längen und Standplatz liest die Engine daraus ab. Alle Knicke drehen um die lokale `z`-Achse.

| Knoten | Steckt in | Lage |
|---|---|---|
| `pivot:<bein>-huefte` | Rumpf | Hochachse des Beins. `+x` zeigt nach außen |
| `pivot:<bein>-schenkel` | Hüfte | auf `+x`. Der Schenkel läuft entlang `+x` |
| `pivot:<bein>-schiene` | Schenkel | am Knie, auf `+x`. Die Schiene läuft entlang `−y` |
| `pivot:<bein>-stab`, `-feder` | Schiene | freiwillig: Stab, der um `give` einfedert, und die Feder darüber |
| `pivot:<bein>-fuss` | Stab, sonst Schiene | Knöchel, auf `−y`. Der Fuß folgt dem Boden |
| `anchor:<bein>-sohle` | Fuß | Mitte der Sohle |
| `pivot:<bein>-kolben-1`, `-stange-1` | je eins auf beiden Seiten eines Gelenks | freiwillig, durchnummeriert: zeigen mit `+x` aufeinander |

**Ruhelage:** So, wie das Modell gebaut ist, steht es im Stand auf dem Boden. Dorthin setzt jeder Fuß beim Anhalten. Die Winkel dafür rechnet `solveLeg` aus `src/world/walk/leg.ts`.

## Ansehen

Leg den Eintrag aus `walkers` als `assets-src/<asset>/laufwerk.json` neben das Modell. Dann läuft es im Betrachter durch ein Feld im Abendlicht: `npm run dev`, `viewer.html?scene=laufwerk&ding=<asset>`. Mit `view=flug` fliegt die Kamera 30 Sekunden lang mit. Weitere Ansichten stehen in `src/viewer/scenes/laufwerk.ts`.

## Regeln

| Regel | Prüfung |
|---|---|
| Asset und Antrieb führen zu einem Eintrag | `room3d.ref-missing` |
| Das Modell hat alle Knoten jedes Beins | `walk.node-missing` |
| Wer kniet, sagt wie tief | `walk.kneel-missing` |
| Der Weg hat eine Länge | `walk.path-empty` |
| Beine reichen bis zum Boden, schneiden weder Rumpf noch einander | Test neben dem Asset, Vorlage `assets-src/gefaehrt/laufwerk.test.ts` |
