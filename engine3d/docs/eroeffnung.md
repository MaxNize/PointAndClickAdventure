# Eröffnung des Hauptspiels

Vom Klick auf „Neues Spiel“ bis zu dem Bild, in dem man spielt: 54 Sekunden, eine einzige Einstellung ohne Schnitt. Sie läuft in Echtzeit in der Engine, nie als Video. Der Vorplatz hat sein endgültiges Aussehen, siehe [Kulisse](#kulisse). Mit „Fortsetzen“ läuft sie nicht: Das Spiel steht dann schon hinter dem Titel ([Spielstand](vertrag/spielstand.md#womit-eine-seite-beginnt)).

**Code:** `src/hauptspiel/`, geladen über `@game` ([Welches Spiel](inhalt-und-raeume.md#welches-spiel)). Der Raum selbst besteht nur aus JSON: `hauptspiel/content/rooms/vorplatz` und `hauptspiel/world3d/vorplatz`.

| Datei | Inhalt |
|---|---|
| `opening/ride.ts` | alle Werte der Fahrt als Daten (`RIDE`), dazu die Rechnung `lookAt` |
| `opening/{spline,calm}.ts` | Kurve mit stetiger Beschleunigung, Messung von Ruck und Schwenk |
| `opening/index.ts` | Ablauf: Titel, Gefährt, Kamera, Übergabe |
| `opening/steer.ts` | Zeit, Sprung zum nächsten Teil, „Bewegung verringern“, Blick zur Maus |
| `opening/card.ts` | Zitat, Linie, Ortsschild und Blende über dem Bild |
| `opening/seated.ts` | Cura und Vita im Gefährt, Abzüge der echten Figuren. Sie behalten deren `userData`, sonst rechnet das Figurenlicht falsche Farben. Nur ihre Stufe (`known`) ist die mittlere: hinter der Scheibe fast schwarz. Ihr Lichtsaum (`EDGE`, `EDGES`) ist schmaler und dunkler als der Himmel, sonst sähen Gesicht, Hals und Bluse davor aus wie ein Loch. Umhang und Korb fehlen im Sitzen, gerafft lägen sie als heller Stoff im Schoß. Auch das Leuchtband am Schultertuch fehlt, es wäre bei dieser Belichtung weiß. Die Unterschenkel schrumpfen ins Knie, sonst hingen die Füße unter dem Rumpf |
| `opening/tread.ts` | meldet dem Klang, wann und wo ein Fuß aufsetzt |
| `title/`, `loading/`, `menu/` | Laden und Menü, siehe [Ladebildschirm](ladebildschirm.md) und [Hauptmenü](hauptmenue.md) |
| `farewell/` | was vom Abschied Code bleibt, siehe unten |
| `sound/` | Klang der Fahrt, des letzten Blicks und der Ankunft, siehe unten |
| `forecourt/` | Kulisse: Gelände, Boden, Himmel, Gras, Weg, Incendium, Ferne, Akademie, Licht. Alle Farben des Abends stehen in `tones.ts`: [Licht am Vorplatz](licht-vorplatz.md). Was davon gezeichnet wird: [Dreiecke](#dreiecke) |

## Ablauf

| Zeit | Was man sieht |
|---|---|
| Titel | Nach dem [Laden](ladebildschirm.md): Dunkel, der Name „Memento Auri“ auf einer Linie aus Licht, 60 % der Bildbreite |
| 0 bis 12,5 s | Zitat in 2,6 : 1. Auf der Linie läuft ein Käfer auf einen Stein zu, der in einer zerbrochenen Fassung steckt |
| 12,5 bis 17 s | Aus Violett wird Abend, die Balken gehen auf |
| 14 bis 26 s | gerade nach vorn durchs Gras, der Blick schwenkt langsam nach rechts: Der Käfer ist das Gefährt, der Stein das Incendium, die Fassung ein gewaltiger Ring aus Bogengängen. Mit der Glut gehen dort die Wachfeuer an |
| 26 bis 32 s | unter dem Bauch hindurch, die Akademie steht zwischen den Beinen |
| 32 bis 40 s | an der Laterne vorbei hinauf zum Fenster |
| 40 bis 45 s | Ankunft, Ortsschild, das Gefährt kniet sich hin |
| 45 bis 54 s | am Panzer entlang, dahinter stehen Cura und Vita, dann die Standardansicht |

## Werte ändern

**Regel: ruhige Bewegung oder ein bewusster Schnitt, nie ruckartig.** Die Kamera fährt in langen Bögen, nimmt eine Bewegung erst auf, wenn die vorige ausgelaufen ist, und schwenkt nie kurz hin und zurück. Bis jetzt braucht die Fahrt keinen Schnitt.

Ein Stützpunkt in `path` hat Zeit, Ort, Blickrichtung (`yaw`, `pitch` in Grad), Bildwinkel, Unschärfe und Abstand der Schärfe. Mit `with: 1` zählt der Ort vom Boden unter der Mitte des Gefährts. `lookAt` rechnet zuerst alle Punkte in den Raum um und legt dann eine einzige Kurve hindurch, deren Beschleunigung stetig ist. Wenige Punkte mit 2 bis 5 s Abstand laufen am ruhigsten. Die Anfahrt (`approach`) ist eine Gerade mit einem einzigen Bogen im Tempo. `open`, `letterbox` und `exposure` sind Kurven über die Zeit, `marks` die Zeitpunkte für Text, Glut, Halt und Ende.

- **Letzter Punkt** ist die Standardansicht aus `base.json`, sonst springt das Bild bei der Übergabe.
- **Linie:** Titel, Zitat und Horizont liegen auf 74,5 % der Bildhöhe (`LINE`, dieselben Werte in `title.css`, `loading.css` und `sceneText.css`).
- **Halt:** Das Gefährt wird so gestellt, dass es bei `marks.halt` steht. Seinen Weg nennt `gefaehrt.json`. `cartAt` rechnet ihn nach. Ändert sich dessen Ende oder Tempo, zieht `CART` nach.

`ride.test.ts` prüft: 25 cm über dem Boden, Abstand zu Rumpf und Beinen, höchstens 9 m/s² in der Anfahrt und 4 am Gefährt, Schwenk unter 14° je Sekunde ohne Richtungswechsel binnen 2 s, Horizont auf der Linie, Ende auf der Standardansicht, Sprünge zum nächsten Teil und die stehenden Bilder.

## Eingaben

- [Gedrückthalten](kamera.md#überspringen) führt vom Zitat zur Fahrt, noch einmal gehalten ins Spiel. Jede Taste zählt, auch `Esc`.
- Ab der Fahrt folgt der Blick der Maus um höchstens 1,5°.
- „Bewegung verringern“ zeigt vier stehende Bilder mit Blende, rund 27 s. Das erste ist das ganze Zitat mit seiner Quelle, 11 s lang.

## Abschied

Was geschieht, steht in JSON (`hauptspiel/content/{dialogs,cutscenes}`), wie es aussieht, in `hauptspiel/world3d/{vorplatz,zimmer}/szenen.json` ([Vertrag](vertrag/szene.md)). Der Spieler bestimmt das Tempo, die Kamera schneidet bis zum Schluss nie.

| Teil | Was man sieht |
|---|---|
| `cura-abschied` | Zweierbild, das Incendium steht genau zwischen beiden. Cura hält die Box schon seit der Ankunft |
| `box-geben` | Stille. Cura tritt näher, die Kamera auch, das Incendium bleibt zwischen den Gesichtern |
| `cura-box` | **Nahaufnahme der Hände.** Mit „Eins noch.“ gleitet die Kamera hinein, bei „Die ist nur für dich.“ streckt Cura die Box hin. „Zeig sie niemandem …“: Vita greift zu, beide halten sie, dann folgt der Blick der Box zu Vita. Nach „Was ist drin?“ wandert die Kamera ruhig über Vitas Schulter zu Cura und bleibt bei ihr. Mit „Und woher weiß ich, wann das ist?“ kehrt sie zurück |
| `cura-antwort` | wieder beide vor dem Incendium, langsam näher |
| `gutta-kommt`, `gutta-abholung` | Noch einmal Stille. Dann verschwindet die Box hinter Vitas Rock, erst danach kommt Gutta heran. Die Kamera gleitet zurück, beide wenden sich ihm zu, und er fragt nett |
| frei | Ein Klick auf Gutta oder den Weg startet den letzten Blick |
| `erster-schnitt` (15,4 s) | Die Kamera bleibt bei der Mutter. Gutta und Vita gehen, Cura tritt vor die Sonne und ruft „Hast du alles?“, beide winken. Dann der Kapitelname |
| harter Schnitt | der erste des Spiels, auch der Name bricht ab |
| `ankunft` (11,5 s) | Dunkel, der Lichtspalt unter der Zimmertür liegt genau auf der Linie des Namens. Zwei Schatten treten davor, die Tür geht auf, die Kamera zieht gerade zurück ins Zimmer |

| Datei | Inhalt |
|---|---|
| `world3d/vorplatz/szenen.json` | Kamera, Wege, Balken und Kapitelname des Abschieds, dazu die Übergabe der Box (`gives`) |
| `world3d/zimmer/szenen.json` | Kamera, Dunkel, Tür und Wege der Ankunft |
| `farewell/doorLight.ts` | Baustein `tuerlicht`: Licht an der Zimmertür |
| `farewell/hallway.ts` | der Gang hinter der offenen Zimmertür, nur gemalt: Der echte Korridor müsste dafür mitgeladen werden. |
| `farewell/comes.ts` | Gutta kommt näher, solange Vita und Cura reden. Das hängt am Spielstand, nicht an einer Szene. Wer `gutta-kommt` überspringt, findet ihn im nächsten Bild an seinem Platz. So steht er zum letzten Blick immer dort, wo sein Weg beginnt |
| `sound/farewell.ts` | Klang zu den Marken der beiden Szenen |

- **Box:** Sie steht nur unter `gives`, nicht in `base.json`. Zeiten und Griffe kommen aus der Engine (`features/director/scenes/gives/`). Eine Sekunde lang halten beide sie. Die Finger tragen sie von unten (`gives/fingers.ts`, gesucht mit `assets-src/kit/figur/grip.ts`), `farewell/handover.test.ts` misst es an der Haut beider Figuren: Wird eine Hand oder die Box neu geformt, meldet es der Test. Wer Sätze schnell wegklickt, sieht dieselbe Übergabe zügiger. Wer `box-geben` oder `gutta-kommt` überspringt, findet die Box gleich dort, wo sie danach hingehört. Betritt man den Vorplatz später wieder, ist die Box längst verstaut.
- **Kolben:** Streckt Cura die Box hin (Marke `hin`), hängt Vita ihn mit der Hand in die Schlaufe am Gürtel, bevor die Kamera nah ist. Klickt jemand so schnell, dass dafür keine Zeit bleibt, gleitet er dorthin.
- **Nahaufnahme:** lange Brennweite aus 1,6 m statt kurzem Abstand, so bleibt der Weg kurz. Der Blick senkt sich dabei um 15 bis 20°, deshalb braucht sie 6,4 s und beginnt schon mit „Eins noch.“. Die Marke `nimmt` hängt am Flag der Übergabe, nicht an einem Satz: Auch wer schnell klickt, sieht die Kamera erst mitgehen, wenn Cura loslässt. **Licht dazu** (`forecourt/hands.ts`): Im Gegenlicht wären die Hände schwarz, ein warmer Rückwurf vom Boden holt Finger und Sehnen heraus. Er hängt allein an der Kamera: Zeigt das Bild an der Stelle der Übergabe (`PLACE`) weniger als 0,76 m Höhe, kommt er, bei 0,36 m ist er ganz da. So sieht ihn niemand angehen, und jede andere Ansicht bleibt, wie sie war (`hands.test.ts`). Es sind zwei Lampen, die der Vorplatz ohnehin rechnet. Der Kegel endet vor dem Kolben am Gürtel, weiter offen setzt er einen hellen Fleck auf das Glas. Verschiebt sich die Übergabe, zieht `PLACE` nach.
- **`gutta-kommt`** steht erst 2,2 s still. Gutta geht los, sobald die Box im Inventar ist (`comes.ts`), nicht früher: Er soll sie nicht sehen.
- **Letzte Fahrt der Ankunft:** Ihr Ziel ist die normale Ansicht des Zimmers als feste Zahlen, nicht `standard`, denn die folgt Vita durch die Tür und wiche dabei zur Seite aus. Ändert sich die Ansicht in `base.json`, meldet es der Test.
- **Boden:** Die Wege in `erster-schnitt` haben ab dem Hang Höhen als dritte Zahl. Ändert sich das Gelände (`forecourt/plan.ts`), meldet es der Test.
- **Sätze zur Box:** Sie erscheinen einzeln, mit Pausen dazwischen. Weil es Pausen innerhalb eines Gesprächs nur in `effects` gibt, steht dort auch der Rest des Gesprächs als `say`. Kamera und Box hängen an gezählten Sätzen (`marks` in `szenen.json`): Kommt einer dazu oder fällt weg, zähl dort nach.
- **Zeiten:** `erster-schnitt.json` und `ankunft.json` warten so lange, wie ihre Bilder brauchen, das prüft `room3d` (`scene.too-long`).
- **Abend im Zimmer** (`box-verstecken`, 27 s): Vita kommt herein, das Bild sinkt ins Dunkle, dann steht sie mit der Box am Nachttisch. Schritte, der Lichtspalt unter der Tür, die Box geht in die Schublade, Regina kommt. Vita, Box und Schublade haben je einen Clip, alle drei beginnen an der Marke `allein` und rechnen mit denselben Orten (`assets-src/nachttisch/ablegen.ts`). Vita steht dafür vom ersten Augenblick an ihrem Platz (`points` 1 mm lang, nur für die Blickrichtung): Muss sie erst ankommen, beginnt ihr Clip zu spät, und die Hände greifen neben die Box. **Regina ist da, sobald Vita die Box nicht mehr im Inventar hat:** So stimmt es auch nach Überspringen und Laden.
- **Gemeinsam gehen:** `walkTo` hält eine Sequenz an, deshalb führt `figure` die Körper. Der Kern kennt nur ihren Platz davor und danach.
- **Dunkel im Zimmer** ist nur die Belichtung. Das Licht des Raums bleibt unberührt.
- **Überspringen:** [Gedrückthalten](kamera.md#überspringen) beendet die laufende Sequenz. Im nächsten Bild steht alles am Ziel, auch Gutta und die Box, und die Kamera schneidet ([Regel](vertrag/szene.md#überspringen)). **„Bewegung verringern“:** feste Bilder mit Schnitten statt Fahrten. Bei „Eins noch.“ bleibt dabei das Bild der Stille davor stehen, Cura hält die Box noch bei sich. Die Nahaufnahme schneidet nach 3,2 s, der Hälfte ihres Gleitens (`waits` in `sceneRide.ts`): Dann streckt sie die Box schon hin. Danach bleibt sie stehen, bis Vita fragt, denn die Einstellung `nimmt` zeigt fast dasselbe (`stills.ts`).

`farewell.test.ts` prüft die Kamera für jedes Klicktempo (höchstens 2 m/s², 12° je Sekunde), dass die Nahaufnahme Box und Hände ganz zeigt, die Wege, die Zeiten und die Lage des Lichtspalts. `comes.test.ts` prüft, dass Gutta im Bild nur springt, wenn jemand `gutta-kommt` überspringt.

## Klang

Keine Musik. Klang führt den Blick und trägt die Stille, er kommentiert nicht. Bausteine: `src/features/sound/blocks/journey.ts`, Lautstärken: `hauptspiel/world3d/{vorplatz,zimmer}/sounds.json`, Ablauf: `src/hauptspiel/sound/`.

| Wann | Was man hört |
|---|---|
| Titel | nichts. Mit dem Klick beginnt dünner Wind |
| Zitat | Sechs Füße ticken trocken und nah wie ein Insekt auf Papier |
| Anfahrt | Der Wind wird weit, Gras rauscht und streift am Ohr vorbei. Das Ticken wird tiefer und geht in Tritte aus Holz, Leder und Eisen über, allein nach dem Abstand der Linse |
| unter dem Bauch | Tritte links und rechts, Knarren von oben, Wind gedämpft |
| am Fenster | fast still: nur das Holz von innen |
| Ankunft | Eine ferne Glocke lenkt den Blick zur Akademie. Das Gefährt kniet sich mit einem Seufzen hin, eine Tür, zwei Paar Schritte im Kies |
| Platz | Wind, Gras, abkühlendes Blech |
| Box | Stoff und Finger auf Holz, in dem Augenblick, in dem sie die Hände wechselt |
| letzter Blick | Der Wind wird breiter, unter dem Kapitelnamen wächst ein Ton, die Glocke schlägt ein zweites Mal |
| harter Schnitt | bricht Wind, Ton und Glocke mitten im Klang ab |
| Zimmer | Stille, Schritte vor der Tür, Klinke, Tür |

- **Das Incendium summt** kaum hörbar und völlig gleichmäßig. Kein Puls und kein Atem: Nichts darf andeuten, dass es lebt. Ein Test wacht darüber.
- **Überspringen** bricht ab, was gerade klingt, und holt nichts nach. `M` schaltet den Ton auch in der Fahrt stumm, ohne sie zu überspringen.

`src/hauptspiel/sound/sound.test.ts` prüft Übergänge, Schnitt und Namen.

## Ansehen

`npm run dev` mit `GAME=hauptspiel`. Als Bogen oder Film, Bild für Bild und damit ohne Ruckeln:

```bash
node tools/shots/eroeffnung.mjs --film eroeffnung.webm --bogen bogen.jpg
node tools/shots/eroeffnung.mjs --film zeigen.webm --size 1920x1080 --rate 7M --query "gfx=output:1080p,upscale:native"
node tools/shots/eroeffnung.mjs --film eroeffnung.webm --ton eroeffnung.wav
node tools/shots/eroeffnung.mjs --at 24.4,30.2,54.5 --spalten 3
```

## Kulisse

Räume kennen noch keinen Himmel, keine Weite und kein Gras. Deshalb baut `forecourt/` sie im Code des Spiels und hängt sie an den Raum `vorplatz`. Solange dieser Raum gilt, reicht die Kamera 1200 m weit, die Verdeckung ist aus und Figuren stehen im Gegenlicht. Sobald Räume das als Daten können, entfällt der Ordner.

**Akademie** (`forecourt/academy/`): Bausteine in `kit.ts`, Zusammenstellung in `index.ts`. Links der Sternenturm als höchster Punkt wie im Storyboard, in der Mitte eine Kuppel in der Form eines Destillierhelms, deren Rohr in den alten Bergfried führt, rechts die Werkstätten, dahinter drei Reihen im Dunst. Rauch mischt sich den Himmel selbst hinein und darf deshalb nur vor freiem Himmel stehen.

**Haut der Akademie:** Mauern, Dächer, Kupfer und Fels haben ein Muster in echten Metern, ohne eigenes Programm.

| Datei | Aufgabe |
|---|---|
| `skin.ts` | welche Farbe aus welchem Stoff ist und wie das Muster auf Wand, Turm oder Dach liegt. Steht je Ecke in `look` |
| `courses.ts` | Musterkarte: je Stoff eine Lage zu 12,8 m mit Neigung, Ton und Fugen. Sie wird mit der Entfernung von selbst glatt, deshalb flimmert nichts |
| `wall.ts` | Licht: links warm vom Himmel um die Sonne, rechts kühl, von unten Schein der Wiese. Dazu Patina, Ruß an den Schloten, Moos und Nässe am Fuß. Schmale Seiten von Pfeilern und Gesimsen (`SLIM` in `skin.ts`) bleiben dunkel: Ein heller Streifen, dünner als ein Bildpunkt, zerfiele im Schwenk in jedem Bild anders |

**Zaun und Laternen** (`forecourt/craft.ts`): Holz mit Maserung und Rissen, glattes Gusseisen mit Gießwülsten und wenig Rost, Glas mit Flamme. Holz und Eisen sind zwei weitere Lagen derselben Musterkarte, zehnmal feiner aufgelegt. `made()` färbt ein Bauteil. Wird ihm der Ort einer Flamme genannt, leuchtet sie es an, je näher, desto heller.

**Schärfe:** Die Karten der Kulisse folgen der Einstellung „Anisotrope Filterung“, auch im laufenden Spiel. Alle Ableitungen in `land.ts` rechnen mit `fineness` aus `src/materials/filter.ts`, sonst nähme FSR eine zu grobe Stufe. Nah an der Kamera ist die Karte des Platzes zu grob, dort bricht die Krume ihre Kanten auf (`soil/node.ts`).

**Boden** (`forecourt/soil/`): Die Sonne steht still, deshalb ist ihr Streiflicht samt Schatten jedes Steinchens in Karten eingerechnet (`fields.ts`, `raking`). Alle Karten entstehen beim Laden, in der Fahrt nichts mehr. Sie fragen Hunderttausende Punkte ab: Je Punkt keine Listen oder Objekte anlegen, und nur prüfen, was in Reichweite liegt (`wayAt`, `besideTrail`).

| Datei | Inhalt |
|---|---|
| `crumb.ts` | Erde und Kies, 2,56 m kachelbar, 2,5 mm je Punkt. Zwei verschobene Griffe verbergen die Wiederholung |
| `yard.ts` | der Platz: Weg (`WAY`), Wagenspuren (`TRACKS`: einer hat gewendet, einer bog zur Akademie ab, ein alter quert), Schuhabdrücke, Steine, Schein der ersten Laternen, 3 cm je Punkt |
| `prints.ts` | Abdrücke des Gefährts. Es läuft beim Laden einmal in Gedanken, jeder Schritt steht samt Uhrzeit in der Karte. Der Boden zeigt ihn erst, wenn der Fuß aufgesetzt hat, auch nach dem Überspringen |
| `node.ts` | setzt alles im Programm der Kulisse zusammen, dazu das warme Licht der Laterne am Gefährt |

**Weg** (`wayside.ts`): Trittplatten, Wegstein, Feldsteine aus Bruchebenen mit abgeschlagenen Kanten (`boulder.ts`), ihr Korn kommt aus der Krume des Bodens (`stone` in `soil/node.ts`). Dazu Geländer und 15 Laternen bis zum Fuß der Bogenbrücke. Die Normalen der Geländerstangen blicken zum Platz: Sie laufen fast in Blickrichtung und wären im Gegenlicht sonst ganz hell. Er folgt der Linie, auf der Gutta kommt und geht. Das Gras weicht ihm aus (`maps.ts`).

**Incendium** (`incendium.ts`): Körper aus Bruchebenen und schrägen Schichten, darauf eine Karte der Vorderseite mit den Rissen (`CRACKS`). Kein Riss schließt eine Zelle, sonst wirkt der Stein wie ein Panzer. Nichts daran bewegt sich. Größe und Ort: `STONE` in `plan.ts`, die Karte wächst mit. Bei diesen Werten steht die Sonne vom Platz aus halb hinter seiner rechten Flanke.

**Ring um das Incendium** (`arena.ts`): ein uraltes Bauwerk aus Bogengängen, 156 m weit, der Stein ragt darüber hinaus. Links stehen drei Geschosse, vorn zwei, zur Sonne hin ist es abgetragen. Tor und Turm liegen links, damit sie die Risse nicht verdecken und sich vor dem Himmel abheben. `STOREYS` nennt die Geschosse, `PROFILE`, was an welchem Winkel noch steht, `POSTS` die Feuer mit Wache auf der Mauerkrone (nur auf heilen Jochen), `GATE` das Tor. Licht und Dunst stehen je Ecke, denn vom Platz aus füllt ein Meter nur zwei Bildpunkte. Hohe Flächen sind deshalb in Stücke von höchstens 3 m geteilt. Pfeiler sind mindestens 1,7 m breit, sonst flimmern sie in der Fahrt. Unter dem Zitat (`ember` 0) ist der Ring so dunkel wie der Stein, noch ohne Feuer. Innenseiten fehlen, näher als vom Platz aus ist das Netz nicht zu gebrauchen.

**Ferne** (`distance.ts` setzt sie zusammen): alles im Programm der Kulisse.

| Datei | Inhalt |
|---|---|
| `ridges.ts` | sechs Höhenzüge, jeder heller und tiefer im Dunst als der davor, mit Feldern, Hecken und Wald auf dem Kamm |
| `foliage.ts` | Bäume und Büsche. Eiche, Linde, Birke, Kiefer, Pappel, Busch und ein kahler Baum, jede Art am Umriss zu erkennen (`KINDS`). Eine Krone besteht aus Ballen, ein Ballen aus einem dunklen Kern und einzelnen Blättern. Alle Blätter zeigen zum Platz, von hinten sind sie unsichtbar |
| `countryside.ts` | wo sie stehen: `SET` einzeln gesetzt, `GROVES` lockere Gruppen weiter hinten, `HEDGES` Hecken |
| `farms.ts` | zwei Höfe mit Licht in den Fenstern, Feldwege, Weidezäune, Heuhaufen, Laternen am Tor |

- **Blattgröße** wächst mit dem Abstand (`leafAt`), damit kein Blatt kleiner als drei Bildpunkte wird. Kleinere flimmern in der Fahrt. Lichtes Laub (`dense`) hat einen kleineren Kern, aber immer einen: Lose Blätter allein flimmern ebenso.
- **Warmer Rand:** `look` 0,08 (`FOLIAGE`) lässt die Sonne durch Blätter am Rand eines Ballens scheinen. Vor der Akademie ist es dafür zu dunkel, dort gilt `shaded`.
- **Unter dem Zitat darf davon nichts über die Linie ragen,** sonst verriete es die Größe des Steins. `below(z)` nennt die erlaubte Höhe, `forecourt.test.ts` prüft jede Ecke des Netzes. Höher sind nur der Ring, der zur Silhouette gehört, und die Spitzen der Stadt (`spires.ts`): Sie fehlen, bis das Incendium in der Fahrt einmal aus dem Bild war oder die Kamera springt. Zwischen dem Gespräch auf dem Platz und dem Stein bleibt eine Lücke, hinten hält `veils` sie frei.

**Bauch** (`belly.ts`): Seit die Sonne nicht mehr durch den Rumpf scheint, wäre er bei 30 s fast schwarz. Dort kommt vom Boden das Fünffache an Licht, sonst nirgends: nur auf Flächen, die nach unten zeigen, nur zwischen Boden und Bordkante. Kniet das Gefährt, ist dieses Licht aus.

**Schatten** (`shade.ts`): ein Kasten von 17 × 6 m, der mit dem Gefährt läuft und am Ziel auch die Figuren erfasst. Eine Karte für alles: Kulisse, Gras und die Sonne auf dem Gefährt (`lamps` in `index.ts`) lesen dieselbe. Ohne sie schiene die Sonne durch den Rumpf auf die Träger darunter.

## Dreiecke

Höchstens 2,0 Mio. im Bild samt Figuren, Ziel 1,5 Mio. Gespart wird nur, was man nicht sieht:

| Datei | Was wegfällt |
|---|---|
| `forecourt/scenery.ts`, `pieces.ts` | Beim Laden: Dreiecke, die jeder Kamera den Rücken zeigen (`EYES`), und was im Boden steckt. Der Rest liegt in Keilen um den Platz, gezeichnet werden nur die im Bild |
| `forecourt/turf.ts` | Halme, die im Abstand schon auf null geschrumpft sind. Je Stufe ein eigenes Netz, alle im selben Programm. Kurzer Rasen nah an der Kamera hat vier statt sieben Abschnitte |
| `forecourt/cart.ts` | Schatten des Gefährts: ein grobes Netz aus denselben Ecken (Zelle 1 cm, rund ein Bildpunkt der Schattenkarte), ohne die Flächen zur Sonne. Im Bild steht immer das ganze Netz |

- **Steht eine Kamera außerhalb von `EYES`,** fehlen ihr Rückseiten. `pieces.test.ts` prüft Fahrt, freies Spiel und alle Ansichten aus `szenen.json`. Schlägt der Test an, den Kasten vergrößern. **Neue Bauteile** gehören in `sources()`, dann werden sie mit gekürzt.
- Der Test hält Kulisse und Gras fest: höchstens 950.000 auf der Anfahrt, 740.000 auf dem Platz. Gefährt, Figuren und Schatten zählt nur das laufende Spiel.

Im Spiel gemessen (1440p balanced, Schatten mitgezählt), in Tausend:

| Zeit | vorher | jetzt | davon Schatten |
|---|---|---|---|
| 0 s, Titel und Zitat | 2.694 | 1.812 | 370 |
| 18 s | 2.421 | 1.757 | 370 |
| 30 s | 1.873 | 1.432 | 370 |
| 48 s | 1.943 | 1.434 | 370 |
| 54,5 s | 2.033 | 1.508 | 455 |
| 87 s, Gespräch | 2.272 | 1.712 | 518 |
| 93 s | 2.177 | 1.586 | 518 |
| 126 s, letzter Blick | 2.075 | 1.557 | 439 |
