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
- **Der Gang ist auch gegen die Sonne dicht.** Schatten wirft nur eine Fläche, die der Sonne den Rücken zeigt. Deshalb schließt `skin` in `assets-src/buero-huelle/walls.ts` die Lücke zwischen Vorderwand und Ende des Gangs mit einer eigenen Fläche. Ohne sie steht hinter der offenen Tür ein greller Streifen.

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
- **Feuer flackert mit seinem Licht:** Bei Kerze (`feuer.json`) und Pultlampe (`licht.json`) stehen `glow` und Lampe im selben Signal, so bewegt sich beides im selben Takt. Das Ganglicht steht still, sonst zitterten die Schatten der Schuhe.
- **Metall ist Silber, kein Gold.** Das Wappen kommt aus `assets-src/kit/crest.ts` und ist dort an einer Stelle zu tauschen.

## Klang

`sounds.json` nutzt nur vorhandene Bausteine.

- **Von der Tür:** die Luft im Gang, die Klinke, wenn Gutta geht, das Zufallen und seine Schritte davor. Rückt der Schatten, knarrt eine Diele.
- **Vom Pult:** jedes Beweisstück beim Hinlegen, dazu die Feder. Sie setzt mit der Marke `feder` in `szenen.json` an und ist fertig, bevor die Diele knarrt.
- **Dauernd:** Kerze und Raumton. Abendwind und Pultlampe kommen aus `kapitel3/world3d/buero/sounds.json`, weil es sie nur dort gibt.

`src/world/bueroKlang.test.ts` prüft Orte, Reihenfolge, Flackern, den Schatten vor der Tür und den Platz auf dem Pult in Kapitel 3.
