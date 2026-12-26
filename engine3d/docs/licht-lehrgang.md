# Licht im Lehrgang

Ergänzt [Licht und Bild](licht-und-bild.md) um den Gang vor dem Lehrsaal (Kapitel 1).

**Die Mittagslinie** ist die Idee des Raums: ein Messingband im Boden, genau unter der Mitte des einzigen Fensters. Der Schatten des senkrechten Fensterholzes liegt auf ihr, das Querholz kreuzt sie an der Marke der Jahreszeit (Blatt, Kristall, Blüte). Die Marken rechnet `markOf` in `assets-src/lehrgang-huelle/measures.ts` aus der Sonnenhöhe (`NOON`). Ein Test vergleicht sie mit `lights.json`: Wer die Sonne dreht, verschiebt die Marke mit.

**So bleibt die Linie lesbar:** Sie liegt in einem Band aus Schiefer. Ihr Kern ist matt (`papier`), nur die schmalen Kanten sind `messing`. Ganz aus Metall war sie in der Standardkamera dunkel und gleißte im Gegenlicht weiß.

**Schichten:** `herbst`, `winter`, `abend`, `gutta`. Geschaltet wird in `jahreszeiten.json`, die Bedingungen schließen sich gegenseitig aus. `sonne-winter` ist ein Stand von `sonne`, `mond` eine Partnerin ohne Ort. Eine neue Jahreszeit ist ein Eintrag in beiden Dateien, eine Fassung in `assets-src/aussicht-lehrgang/sky.ts` und ein Platz in `covers`. Frühling zeigt bis dahin das Licht des Herbstes, die Sommernacht das des Abends.

- **Die Lampe der Sonne steht 11,5 m vor der Raummitte, nicht weiter.** Die Schattenkarte endet 19 m hinter der Lampe. Aus 14 m lag die linke Wand dahinter und leuchtete, als stünde sie im Freien.
- **`himmel-*`** steht in der Fensterebene und streift an der Wand mit den Türen entlang. Die Sonne selbst läuft genau an ihr vorbei.
- **`vorfeld`** beleuchtet den Boden zwischen Vorderwand und Bildrand. Dorthin reicht kein Fensterlicht.
- **`guttaschein`** steht in der Nische hinter Guttas Tür. Die Kante des Türlochs zeichnet den Keil auf dem Boden.
- **Nicht über die Belichtung abdunkeln.** `gang-abend` färbt nur noch.
- **Das Laub ist doppelt gebaut:** `laub-hell` ist gemalt und leuchtet im Gegenlicht, wirft aber keinen Schatten. `laub-dunkel` wirft ihn und bleibt am Abend allein stehen.
- **Die Aussicht** ist in Winkeln gemalt (`project.ts`) und biegt sich dicht um das Fenster, denn gleich links dahinter liegt die Bibliothek.
- **Farben für die Farbwelt von Kapitel 1** stehen an je einer Stelle: Putz in `weather` (`lehrgang-huelle/walls.ts`), Himmel in `aussicht-lehrgang/sky.ts`, Grundlicht in `look.baked.ambient`, Bildfarbe in den Stimmungen `gang-*`.
- **Aller Stein im Raum trägt dunklen `putz`, nicht `stein`.** Dessen helle Adern glühten im warmen Licht wie Lava.
- **Der Sockel endet neben dem Fenster.** Lief er durch, mauerte er die Scheibe bis 0,95 m zu, und durch die Fugen fielen helle Striche auf den Boden. Ein Test wacht darüber.
- **Winter:** `shaft` an `sonne-winter` hält den Dunst klein, sonst wird die Aussicht milchig. Die Bahn trägt das Bild, das übrige Licht bleibt schwach.
- **`guttaschein`** hat einen engen, weichen Kegel nach links unten und wenig Reichweite. So verläuft der Schatten des Türblatts an der Vorderwand weich, und der Boden vor dem Raum bleibt dunkel.
- **Staub:** Die Rate ist klein, denn der Effekt füllt den ganzen Raum und lässt sich nicht schalten.

## Treppe und Möbel

Assets `treppe`, `vitrine`, `aushang`, `lehrgang-bank`, `lehrgang-leuchten`. Was wechselt, steht in `world3d/lehrgang/moebel.json`, `room.json` bleibt dafür gleich.

- **Laternen:** Drei gebackene Lampen in einer eigenen Schicht `laternen`, denn sie brennen auch in der Sommernacht, wenn Abendmond und Abendhimmel aus sein sollen. Ein Signal schaltet Flamme und Licht zusammen. Die Bauform ist `lehrgang-leuchten/lantern.ts`, die Treppe benutzt sie mit. Die Lampe an der Treppe steht vor dem Pfosten, sonst bliebe der Wegweiser dunkel.
- **`vitrine-leuchten`** ist das einzige Licht der Möbel in Echtzeit (grün, 1,3 m weit), denn der Stein liegt ab Woche 2 zu jeder Tageszeit dort.
- **Aushang:** Die Blätter stehen in `aushang/texte.ts`, Wort für Wort aus den Sätzen beim Klick. Ein Test liest beides und vergleicht auch die Bedingungen. Ändert sich ein Satz in `room.json`, ändert sich das Blatt mit.
- **Wegweiser:** Die Ziele (`SIGNS` in `treppe/index.ts`) prüft ein Test gegen die Ausgänge der Treppe und des Korridors.
- **Der Aushang rechnet keine Verdeckung** (`kit.ambient(false)`). Alle Blätter der Wochen liegen am selben Platz und färbten sich sonst gegenseitig schwarz.
- **Grenzen für Möbel** wacht `src/world/lehrgangMoebel.test.ts`: höchstens bis z 0,61, nichts vor einer Tür, keine Kamera näher als 8 cm.
- **Bedingungen für wechselnde Teile immer positiv schreiben** (`any` der Wochen, kein `not`): Gebacken wird der Raum ohne ein einziges Flag. Was dort zu sehen ist, brennt seinen Schatten in die Wand und die Zettel dahinter.
- **`vitrine-innen`** hellt die Fächer schwach auf. Ohne sie blieben die Stücke am Tag schwarz.
