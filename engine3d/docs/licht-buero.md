# Licht im Büro

Das Büro (`kapitel2/world3d/buero/`) hat zwei Hälften: rechts fällt flache Sonne durch das Fenster quer über das Pult, links an der Tür bleibt es dunkel. Dort sieht man nur den hellen Strich unter dem Blatt.

## Lampen

| Lampe | Wofür | An |
|---|---|---|
| `sonne` | Hauptlicht. Der Mittelstrahl geht durch die Fenstermitte auf die Pultplatte, die Tür liegt im Schatten | Tag |
| `fensterluft`, `gegenueber-licht` | Himmel am Fenster und auf der Wand im Hof. Ohne eigenes Licht wäre der Hof schwarz, denn `buero-gegenueber` wirft und fängt keinen Sonnenschatten | Tag |
| `ganglicht` | steht im Gang 12 cm über dem Boden und scheint durch den 3 cm hohen Spalt. Schuhe und Keil bei offener Tür sind ihr echter Schatten | immer |
| `siegelkerze` | kleiner Schein auf dem Siegelwachs | immer |
| `abendsonne`, `gegenueber-abend` | ein schmaler Strich auf dem Regal | Abend |
| `pultlampe`, `pultschein` | Lampe auf dem Pult, `pultschein` nur für Figuren | Abend |

- **Höhe des Ganglichts nicht ändern:** Der Strich reicht `Spalt × Weg ÷ (Lampenhöhe − Spalt)` weit in den Raum. Bei 12 cm sind das gut 30 cm, bei 35 cm nur noch 9.
- **Die Lampe im Gang hat kein Modell.** Jede Einstellung mit offener Tür steht deshalb so, dass das Blatt die Stelle verdeckt.
- **Abend:** `abend` und `pultlampe` sind in Kapitel 2 Vorrat und nie an. Kapitel 3 setzt alle drei Signale in `effekte.json` neu, immer zusammen ([Geerbte Signale](vertrag/schicht.md#geerbte-signale)).
- **Zwei Lampen mit Schatten** sind das Höchste. `sonne` und `ganglicht` belegen beide Plätze.

## Einstellungen

| Szene | Bild |
|---|---|
| `s4w19-gutta-geht` | Die Tür geht auf, sobald er näher kommt. Ist er hinaus, schneidet die Kamera unter die Tür: Das Licht wird zum Strich, darin stehen zwei Schuhe |
| `s4w19-schatten` | dieselbe Einstellung mitten im Gespräch. Erst stehen die Schuhe, dann rücken sie. Das Flag dafür setzt die Sequenz, nicht das Gespräch, sonst wären sie vor dem Schnitt schon gerückt |
| `s4w19-gutta` | offene Tür mit dem Keil aus dem Gang, danach nah |

`src/world/buero.test.ts` rechnet Sonne, Strich, Tageszeiten und die verdeckte Stelle nach. Das gebackene Licht ist noch ein Entwurf und liegt nicht im Git.

## Möbel und Licht

- **Lampen stehen in ihren Dingen:** Die Flamme der Pultlampe (`buero-pultlampe`) und die Kerze zum Siegeln (Knoten im `buero-pult`) liegen genau dort, wo `lights.json` leuchtet. Wer eins verschiebt, verschiebt beides.
- **Flamme der Pultlampe:** `part:pultlampe-brennt` hängt am Signal `pultlampe`, das auch das Licht schaltet. Am Tag steht die Lampe kalt da.
- **Lücke im Regal:** `GAP` in `assets-src/buero-regal/files.ts` und die grauen Kästen in `base.json` nennen dieselbe Stelle. Dort trifft abends die Sonne. In Kapitel 3 füllt `buero-regal-voll` sie.
- **Metall ist Silber, kein Gold.** Das Wappen kommt aus `assets-src/kit/crest.ts` und ist dort an einer Stelle zu tauschen.
