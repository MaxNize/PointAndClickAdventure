# Eine Szene bauen

Für Creative und Entwickler. Eine Szene ist ein Stück, in dem das Spiel selbst erzählt: Jemand kommt herein, ein Gespräch rückt nah heran, ein Gegenstand wechselt die Hand. Du beschreibst sie in Textdateien. Programmieren musst du dafür nichts.

Alle Felder und Regeln stehen im [Vertrag für Szenen](vertrag/szene.md). Diese Seite zeigt den Weg dorthin.

## Zwei Dateien

| Frage | Datei | Wer schreibt sie |
|---|---|---|
| **Was geschieht?** Sätze, Pausen, Schalter | `cutscenes/<name>.json` oder `dialogs/<name>.json` im Inhalt des Spiels | Creative, mit den Skills „Zwischensequenz anlegen“ und „Dialog anlegen“ |
| **Was sieht man?** Kamera, Schrift, Türen, Wege, Übergaben | `szenen.json` im Ordner des Raums unter `world3d/` | Entwicklung, nach einer Beschreibung von Creative |

Beide tragen denselben Namen. Fehlt die zweite, läuft die Szene trotzdem, nur in der normalen Kamera des Raums. Fang deshalb mit der ersten an und spiel sie einmal durch.

## Was Creative beschreibt

Sätze genügen, Zahlen brauchst du nicht:

1. **Was ist im Bild?** „Wir sehen die Tür von weitem und kommen langsam näher.“
2. **Wann wechselt das Bild?** Nenn einen Satz oder ein Ereignis, keine Sekunde: „Mit Guttas erstem Satz sind wir nah bei ihm.“
3. **Schnitt oder Fahrt?** Eine Fahrt ist immer ruhig. Ist der Weg weit, nimm einen Schnitt.
4. **Wer geht wohin?** Und wohin schaut die Person danach?
5. **Was wechselt die Hand?** Wer gibt, wer nimmt, mit welcher Hand oder mit beiden?
6. **Steht Schrift im Bild?** Wie lange?
7. **Was bleibt am Ende stehen?**

## Beispiel zum Abschreiben

Es stammt aus dem Testspiel [`e2e/fixtures/szenen`](../e2e/fixtures/szenen/world3d/probe-empfang/szenen.json), das nur aus solchen Dateien besteht. Der Raum heißt „Empfang“. In Worten:

- **Ankunft:** Jemand läutet die Glocke. Die Kamera zieht langsam auf die Tür zu, im Bild steht „Der Empfang“ und darunter „Am Morgen“. Die Tür geht auf, Professor Gutta kommt herein und bleibt stehen. Mit seinem ersten Satz schneidet das Bild nah auf ihn.
- **Gespräch:** Beide stehen im Bild. Beim zweiten Satz rückt die Kamera heran, und Gutta streckt Vita eine Flasche Funkenpulver hin. Nach dem Satz nimmt sie die Flasche.

```json
{
  "schemaVersion": 1,
  "scenes": {
    "probe-ankunft": {
      "on": "cutscene",
      "ui": false,
      "marks": { "gruss": { "when": { "says": "cognitio-gutta-professor" } } },
      "shots": [
        {
          "path": [
            { "t": 0, "position": [ 2.4, 1.6, 7 ], "target": [ 2.6, 1.2, 0.5 ], "fov": 32 },
            { "t": 6, "position": [ 2.4, 1.5, 6 ], "target": [ 2.7, 1.2, 0.5 ], "fov": 32 }
          ]
        },
        { "mark": "gruss", "how": "schnitt", "path": "gutta" }
      ],
      "look": { "letterbox": [ [ 0, 0 ], [ 2, 1 ] ] },
      "plays": [
        { "do": "text", "lines": [ "Der Empfang", "Am Morgen" ], "at": [ 1, 2 ], "until": 5 },
        { "do": "door", "door": "probe-lagertuer", "open": [ [ 1, 0 ], [ 2.5, 1 ], [ 4.5, 1 ], [ 6, 0 ] ] },
        {
          "do": "figure",
          "who": "cognitio-gutta-professor",
          "points": [ [ 2.5, -0.7 ], [ 2.5, 1 ], [ 3.2, 2.1 ] ],
          "speed": 0.9,
          "go": [ [ 2.2, 5.8 ] ],
          "faces": "player"
        }
      ]
    },
    "probe-pulver": {
      "on": "dialog",
      "marks": {
        "zeigt": { "when": { "says": "cognitio-gutta-professor", "nth": 2 } },
        "hat": { "when": { "flag": "probe.pulver" } },
        "hebt": { "mark": "hat", "after": 2 },
        "strahlt": { "mark": "hat", "after": 3.5 }
      },
      "shots": [
        { "path": [ { "t": 0, "position": [ 2.8, 1.45, 5.4 ], "target": [ 2.8, 1.2, 2.1 ], "fov": 28 } ] },
        { "mark": "zeigt", "path": [ { "t": 0, "position": [ 2.8, 1.4, 4.6 ], "target": [ 2.8, 1.2, 2.1 ], "fov": 26 } ] },
        { "mark": "strahlt", "sec": 3, "path": [ { "t": 0, "position": [ 3.3, 1.7, 6.6 ], "target": [ 2.2, 1.35, 0.5 ], "fov": 34 } ] }
      ],
      "plays": [
        {
          "do": "figure",
          "who": "player",
          "points": [ [ 2.45, 2.1 ] ],
          "faces": "cognitio-gutta-professor",
          "turn": { "mark": "strahlt", "keys": [ [ 0, 0 ], [ 2.5, -40 ] ] }
        }
      ]
    }
  },
  "gives": {
    "pulver": {
      "asset": "funkenpulver",
      "from": "cognitio-gutta-professor",
      "to": "player",
      "hands": [ "rechts", "links" ],
      "held": { "flag": "probe.gutta-da" },
      "offers": { "flag": "szene.probe-pulver.zeigt" },
      "given": { "flag": "probe.pulver" },
      "raise": { "when": { "flag": "szene.probe-pulver.hebt" }, "to": 1.4, "ms": 1000 }
    }
  },
  "signals": {
    "pulverschein": {
      "when": { "flag": "probe.gutta-da" },
      "drives": [ { "do": "light", "light": "pulverschein", "ms": 600, "offMs": 600 } ]
    },
    "pulverstrahl": {
      "when": { "flag": "szene.probe-pulver.strahlt" },
      "drives": [ { "do": "light", "light": "pulverstrahl", "ms": 900, "offMs": 900 } ]
    }
  }
}
```

## So liest du es

| Stelle | Heißt |
|---|---|
| `"probe-ankunft"` | Bild zur Sequenz mit diesem Namen |
| `"marks": { "gruss": … }` | „gruss“ ist der Augenblick, in dem Gutta zum ersten Mal spricht. Einstellungen, Schrift und Wege können darauf warten |
| `"shots"` | Kameraeinstellungen. Zwei Punkte in `path` sind eine langsame Fahrt, einer ist ein stehendes Bild, ein Name wie `"gutta"` ist eine Ansicht aus `base.json` |
| `"how": "schnitt"` | Schnitt. Ohne das gleitet die Kamera hinüber |
| `[ [ 0, 0 ], [ 2, 1 ] ]` | Kurve: bei 0 Sekunden der Wert 0, bei 2 Sekunden der Wert 1 |
| `"position"`, `"target"` | wo die Kamera steht und wohin sie schaut: `[ rechts, hoch, nach vorn ]` in Metern, vom hinteren linken Eck des Raums aus |
| `"fov"` | Bildwinkel. Klein ist nah wie ein Fernglas, 20 bis 35 ist üblich |
| `"gives"` | Übergabe: Gutta hält das Pulver (`held`), streckt es hin (`offers`), gibt es her (`given`). `raise` hebt es, solange die Marke „hebt“ gilt |
| `"turn": { … -40 … }` | Vita dreht sich in 2,5 s um 40 Grad im Uhrzeigersinn, von oben gesehen |
| `"signals"` | schaltet Lampen aus `lights.json`. Beide hängen dort mit `carried` am Pulver und wandern mit ihm, siehe [Getragenes Licht](vertrag/licht.md#getragenes-licht) |

## Schritt für Schritt

1. **Ablauf anlegen** und im Spiel durchspielen, noch ohne eigenes Bild.
2. **`szenen.json` anlegen** neben der `base.json` des Raums. Kopier das Beispiel, streich die Teile, die du nicht brauchst, und setz deine Namen ein.
3. **Zuerst nur eine Einstellung.** Ansehen, dann die nächste. Schrift, Wege und Türen kommen zuletzt.
4. **Prüfen:** `npm run check -- room3d` nennt jeden Fehler mit der Stelle in der Datei und sagt meist, was du stattdessen meinst.
5. **Ansehen**, einmal in Ruhe und einmal mit schnellen Klicks. Beides muss gut aussehen.

Eine Kamera stellst du am leichtesten ein, wenn du eine Ansicht aus `cameras` nimmst, die schon gut ist, und sie Stück für Stück verschiebst.

## Was oft schiefgeht

| Meldung oder Bild | Hilfe |
|---|---|
| Die Kamera ruckt (`scene.jerky`) | Mehr Zeit geben, näher zusammenrücken oder schneiden |
| Der Schwenk von der Tür in die Szene ist zu schnell | Mehr als 20° je Sekunde gibt es dort nicht: Liegt das erste Bild zu weit zur Seite, schneidet die Türfahrt von selbst. In der Szene sind höchstens 12° je Sekunde erlaubt, sonst meldet die Prüfung `scene.jerky` |
| Etwas ist zu spät fertig (`scene.too-long`) | Im Ablauf eine Pause (`wait`) einfügen. In einem Gespräch zählen Sätze nicht, weil man sie wegklicken kann: Setz die Pause hinter die Sätze |
| Eine Person springt am Ende (`scene.end-jump`) | Ihr Weg muss dort enden, wo sie in `room.json` steht. Schickt der Ablauf sie selbst los (`walkTo`), zählt das Ziel ihres letzten Wegs. Stört ein Platz aus einem späteren Kapitel, lässt sich die Szene dort noch starten: Gib ihrem Klickziel im neuen Kapitel eigene `verbs`, oder lass die Person genau dort enden |
| Die Hände greifen daneben (`scene.give-far`) | Beide auf 0,7 bis 0,8 m zusammenstellen, von Körpermitte zu Körpermitte |
| Nach dem Laden fehlt etwas | Marken gelten nur in der Szene. Was bleiben soll, braucht einen Schalter (`setFlag`) im Ablauf |
| Die Kamera steckt in einer Wand oder Figur | Das meldet ein Test (`scenes.data.test.ts`), 25 cm Luft müssen bleiben |

Reicht das alles nicht, etwa für einen Zauber mit eigenem Licht, braucht es einen [eigenen Baustein](vertrag/szene.md#bausteine) und eine eigene Story.
