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

## Türen

Die drei Türen der Rückwand halten sich an den engen Platz dort: Nichts reicht über 2,93 m (Rähm), neben der Tür zum Professorenzimmer bleiben links bis zur Vitrine nur 9 cm. `src/world/lehrgangTueren.test.ts` wacht darüber. Gemeinsame Teile stehen in `kit/doorframe.ts` (Futter, Schwelle, Griffspuren), Schilder in `kit/signs.ts`.

- **Guttas Tür** führt in keinen Raum. Dahinter liegt eine 38 cm tiefe Nische mit einem gemalten Bild (`guttas-tuer/glow.ts`), alles Gemalte hinter der Lampe `guttaschein`. Seine Farben stehen in `WARM`. In der silbernen Farbwelt bleibt die Tür warm.
- **`spaltlicht`** ist das Licht unter dem Blatt. Es steht 7 cm über dem Boden der Nische und wirft echten Schatten: Zwischen Lampe und Spalt wandern zwei Schuhe (`pivot:schuh-*`, `lehrgang/tueren.json`). Es leiht sich mit `seat` den Platz von `guttaschein`, denn nie brennen beide. `bakeGain` ist fast null: Der Abpraller reicht nur ein paar Zentimeter und lohnt keine Schicht, die Regel für `seat` verlangt aber eine.
- **Das Blatt** dreht sich mit einer Feder (`guttas-blatt`). Getrieben wird es von `guttas-tuer-zu`, deshalb ist `a` offen und `b` geschlossen.
- **Aufgesetzte Teile gehören in einen eigenen Knoten** (Schild, Buchstaben, Beschlag). Sonst malt ihre Verdeckung schwarze Flecken auf das Holz oder Blech darunter.
