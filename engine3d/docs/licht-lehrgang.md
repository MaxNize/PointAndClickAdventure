# Licht im Lehrgang

Ergänzt [Licht und Bild](licht-und-bild.md) um den Gang vor dem Lehrsaal (Kapitel 1 und 2).

**Die Mittagslinie** ist die Idee des Raums: ein Messingband im Boden, genau unter der Mitte des einzigen Fensters. Der Schatten des senkrechten Fensterholzes liegt auf ihr, das Querholz kreuzt sie an der Marke der Jahreszeit (Blatt, Kristall, Blüte). Die Marken rechnet `markOf` in `assets-src/lehrgang-huelle/measures.ts` aus der Sonnenhöhe (`NOON`). Ein Test vergleicht sie mit `lights.json`: Wer die Sonne dreht, verschiebt die Marke mit.

**Der erste Blick in Kapitel 1** gehört ihr: `kapitel1-beginn` in `world3d/lehrgang/szenen.json` beginnt am Fenster, zieht in einer einzigen geraden Fahrt über der Linie zurück und ruht vor der Lehrsaaltür. Vita steht dann vorn, das Licht hinter ihr. Dieses letzte Bild steht auch bei „Bewegung verringern“. Die Fahrt bleibt dicht an der Vorderwand, denn weiter hinten käme sie dem Platz zu nah, an dem Audacia in Woche 2 wartet. `lehrgangAnkunft.test.ts` hält Anfang und Ende fest.

**So bleibt die Linie lesbar:** Sie liegt in einem Band aus Schiefer. Ihr Kern ist matt (`papier`), nur die schmalen Kanten sind `messing`. Ganz aus Metall war sie in der Standardkamera dunkel und gleißte im Gegenlicht weiß.

**Schichten und Zeiten:** Geschaltet wird in `jahreszeiten.json`, die Bedingungen der Lampen schließen sich gegenseitig aus, auch wenn zwei Zeitflags zugleich stehen. Deshalb hängen die Sonnenstände an `signals` und nicht an den Raumteilen.

| Zeit | Hauptlicht | Schichten | Vor dem Fenster |
|---|---|---|---|
| Herbst, Woche 1, 2 und 4 | `sonne` | `herbst` | volles Laub, ab Woche 4 letzte Blätter |
| Regen, Woche 6 | `wolken`, Partnerin ohne Ort | `regen` | Tropfen, Fäden, Pfützen im Hof |
| Winter, Woche 19 und 20 | `sonne-winter`, Stand von `sonne` | `winter` | Schnee, Eisblumen |
| Abend, Woche 2 und 20 | `mond`, Partnerin ohne Ort | `abend`, `lehrsaalglas` (darin die Laternen des Abends) | Nachthimmel, in Woche 20 mit Schnee |
| Frühling, Semester 2, Woche 1 | `sonne-fruehling`, Stand | `fruehling` | Blüten |
| Sommernacht, Semester 2, Woche 14 | `mond-sommer`, Stand | `sommernacht`, `laternen` | dunkles Laub, Glühwürmchen |

Dazu kommt `gutta` für die offene Tür. Eine neue Zeit ist ein Eintrag in beiden Dateien, eine Fassung in `assets-src/aussicht-lehrgang/sky.ts`, ein Platz in `covers` und eine Zeile in `src/world/lehrgangLicht.test.ts`.

**Je Zeit genau eine Schicht,** Sonne und Himmel zusammen, denn sie gehen immer gemeinsam an. Warmes Licht (`laternen`, `lehrsaalglas`, `gutta`, `spalt`) liegt nie mit silbernem in einer Schicht. `lehrgangLicht.test.ts` prüft beides an den Lampenfarben.

**Farbwelt Albedo:** `look.palette` ist `albedo` ([Farbwelten](vertrag/farbwelten.md)), die Lampen stehen in Endfarbe. Eine Rolle hat nur, was auch Kapitel 2 zeigt: die Schicht `herbst` (`sonne`), das Licht ohne Schicht (`schatten`) und die Säume der Figuren. `herbst` brennt in Kapitel 1 nur unter `albedo`, deshalb ändert die Rolle dort nichts. Die Schicht `abend` hat die Rolle `nacht`, auch sie ist in Kapitel 1 immer gleich. Winter, Regen, Frühling und Sommernacht bekämen mit einer Rolle dagegen andere Farben, sie haben keine. Kapitel 2 leuchtet am Tag deshalb immer mit `herbst`, auch wenn vor dem Fenster die Blüten stehen. Nur am Abend von Woche 6 gilt `abend` mit den Laternen: Das Mondlicht wird durch die Farbwelt `citrinitas-abend` zur letzten, orangen Sonne, passend zur Halle. Beides setzt `kapitel2/world3d/lehrgang/effekte.json` unter [`inheritedSignals`](vertrag/schicht.md#geerbte-signale), dazu Laubschatten, Klänge und Guttas Licht. `kapitel2Lehrgang.test.ts` prüft jede Woche. Der Stein ist rötlich und bleibt es. Silbern wird er durch bläulicheres Licht als im Lehrsaal (Werte wie im Korridor) und durch `bounceTint` 0,65: Mit 0,3 färbte der Abpraller vom Boden die Unterseiten der Balken orange. Stimmungen `gang-*` ändern nur den Kontrast, sie tönen nie, sonst färbten sie auch Augen und Kolben. Warm sind nur kleine Inseln: Laternen (Reichweite rund 3 m), Guttas Licht, das Glas der Lehrsaaltür, Fenster im Hof.

- **Die Lampe der Sonne steht 11,5 m vor der Raummitte, nicht weiter.** Die Schattenkarte endet 19 m hinter der Lampe. Aus 14 m lag die linke Wand dahinter und leuchtete, als stünde sie im Freien.
- **`himmel-*`** steht in der Fensterebene und streift an der Wand mit den Türen entlang. Die Sonne selbst läuft genau an ihr vorbei.
- **`vorfeld`** beleuchtet den Boden zwischen Vorderwand und Bildrand. Dorthin reicht kein Fensterlicht.
- **`guttaschein`** steht in der Nische hinter Guttas Tür. Die Kante des Türlochs zeichnet den Keil auf dem Boden.
- **Nicht über die Belichtung abdunkeln.**
- **Ein feiner Saum an Balken und Sockel** kommt von keiner Lampe: `edgeGlow` in `src/materials/surface.ts` legt ihn auf jedes Material, wo die Fläche vom Auge wegkippt. Er leuchtet selbst und bleibt deshalb in jeder Zeit gleich hell. Seine Farbe steht als `kante` in der [Farbwelt](vertrag/farbwelten.md), hier Silber. Im Raum lässt sie sich nicht ändern.
- **Das Laub ist doppelt gebaut:** `laub-hell` ist gemalt und leuchtet im Gegenlicht, wirft aber keinen Schatten. `laub-dunkel` wirft ihn und bleibt am Abend allein stehen.
- **Die Aussicht in Kapitel 2** hat zwei gelbe Fassungen: `schwefel` unter `aussicht-herbst` und `schwefelbluete` unter `aussicht-fruehling`. Welche steht, regeln die geerbten Teile in `kapitel2/content/rooms/lehrgang/room.json`. `herbst-tag` steht dort immer, sonst wäre das Fenster in Wochen ohne eigene Aussicht schwarz. Blüten und Abend (`herbst-abend`) verdecken es über `covers`. Die Blüte am Baum (`bluete` in `lehrgang-fenster/tree.ts`) hat eine eigene gelbe Fassung, sonst stünde sie lila vor dem gelben Himmel.
- **Die Aussicht** ist in Winkeln gemalt (`project.ts`) und biegt sich dicht um das Fenster, denn gleich links dahinter liegt die Bibliothek.
- **Farben für die Farbwelten** stehen an je einer Stelle: Putz in `weather` (`lehrgang-huelle/walls.ts`), Himmel in `aussicht-lehrgang/sky.ts`, Grundlicht in `look.baked.ambient`, Bildfarbe in den Stimmungen `gang-*`.
- **Aller Stein im Raum trägt dunklen `putz`, nicht `stein`.** Dessen helle Adern glühten im warmen Licht wie Lava.
- **Der Sockel endet neben dem Fenster.** Lief er durch, mauerte er die Scheibe bis 0,95 m zu, und durch die Fugen fielen helle Striche auf den Boden. Ein Test wacht darüber.
- **Winter:** `shaft` an `sonne-winter` hält den Dunst klein, sonst wird die Aussicht milchig. Die Bahn trägt das Bild, das übrige Licht bleibt schwach.
- **`guttaschein`** hat einen engen, weichen Kegel nach links unten und wenig Reichweite. So verläuft der Schatten des Türblatts an der Vorderwand weich, und der Boden vor dem Raum bleibt dunkel.
- **Staub:** Die Rate ist klein, denn der Effekt füllt den ganzen Raum und lässt sich nicht schalten.
- **Regen und Sommernacht** sind dunkel mit Kontrast: `wolken` und `mond-sommer` zeichnen das Fenster deutlich auf den Boden, `himmel-*` streift die Türen und reicht nur 10 m weit. Links bleibt es finster. Nicht über die Belichtung aufhellen.
- **Der Mond der Sommernacht steht 9° neben der Achse.** Sein Licht fällt schräg vor Guttas Tür, und die Scheibe am gemalten Himmel steht an derselben Stelle (`MOON` in `measures.ts`).
- **Regen, Blütenblätter und Glühwürmchen** sind Clips im Asset `lehrgang-fenster`, gemalt mit `bild`. Die fallenden Fäden wiederholen ihr Muster nach genau einem Umlauf, deshalb sieht man den Rücksprung nicht.
- **Eisblumen nur am Tag** (`schnee-tag`): `bild` nimmt kein Licht an, vor dem Nachthimmel leuchteten sie.
- **Bleiruten nicht dünner machen.** Mit 11 mm waren sie aus der Standardkamera schmaler als ein Bildpunkt und zerfielen in Punkte. Jetzt sind sie flach, 24 mm senkrecht und 17 mm waagrecht.
- **Hüllen am Baum:** Was nur vom Gang aus zu sehen ist, baut `new Foliage(true)` ohne die Rückseiten.

## Türen

Die drei Türen der Rückwand halten sich an den engen Platz dort: Nichts reicht über 2,93 m (Rähm), neben der Tür zum Professorenzimmer bleiben links bis zur Vitrine nur 9 cm. `src/world/lehrgangTueren.test.ts` wacht darüber. Gemeinsame Teile stehen in `kit/doorframe.ts` (Futter, Schwelle, Griffspuren), Schilder in `kit/signs.ts`.

- **Guttas Tür** führt in keinen Raum. Dahinter liegt eine 38 cm tiefe Nische mit einem gemalten Bild (`guttas-tuer/glow.ts`), alles Gemalte hinter der Lampe `guttaschein`. Seine Farben stehen in `WARM`. In der silbernen Farbwelt bleibt die Tür warm.
- **`spaltlicht`** ist das Licht unter dem Blatt. Es steht 7 cm über dem Boden der Nische und wirft echten Schatten: Zwischen Lampe und Spalt wandern zwei Schuhe (`pivot:schuh-*`, `lehrgang/tueren.json`). Es leiht sich mit `seat` den Platz von `guttaschein`, denn nie brennen beide. `bakeGain` ist `1e-10`: Der Abpraller reicht nur ein paar Zentimeter und lohnt keine Schicht, die Regel für `seat` verlangt aber eine. So klein wird sie ganz schwarz und kostet fast nichts, mit 0,001 war sie 1,3 MB Rauschen.
- **Das Blatt** dreht sich mit einer Feder (`guttas-blatt`). Getrieben wird es von `guttas-tuer-zu`, deshalb ist `a` offen und `b` geschlossen.
- **Aufgesetzte Teile gehören in einen eigenen Knoten** (Schild, Buchstaben, Beschlag). Sonst malt ihre Verdeckung schwarze Flecken auf das Holz oder Blech darunter.

## Treppe und Möbel

Assets `treppe`, `vitrine`, `aushang`, `lehrgang-bank`, `lehrgang-leuchten`. Was wechselt, steht in `world3d/lehrgang/moebel.json`, `room.json` bleibt dafür gleich.

- **Laternen:** Sie brennen am Abend und in der Sommernacht, aber verschieden stark. In der Sommernacht sind es `laterne-*` in der Schicht `laternen`, am Abend die schwächeren `abend-*` am selben Ort. Dort sind sie nur kleine Inseln, den Rest macht der Mond: Mehr warmes Licht färbt den rötlichen Putz rot. Die `abend-*` liegen mit in `lehrsaalglas`, das zur selben Zeit an ist, und kosten so keine Schicht. Die Bauform ist `lehrgang-leuchten/lantern.ts`, die Treppe benutzt sie mit. Die Lampe an der Treppe steht vor dem Pfosten, sonst bliebe der Wegweiser dunkel.
- **`vitrine-leuchten`** ist das einzige Licht der Möbel in Echtzeit (grün, 1,3 m weit), denn der Stein liegt ab Woche 2 zu jeder Tageszeit dort.
- **Aushang:** Die Blätter stehen in `aushang/texte.ts`, Wort für Wort aus den Sätzen beim Klick. Ein Test liest beides und vergleicht auch die Bedingungen. Ändert sich ein Satz in `room.json`, ändert sich das Blatt mit.
- **Wegweiser:** Die Ziele (`SIGNS` in `treppe/index.ts`) prüft ein Test gegen die Ausgänge der Treppe und des Korridors.
- **Rückseiten fehlen** an Bank, Hakenleiste und Zetteln (`kit/hidden.ts`): Jede Ecke kostet einen Lichtwert je Schicht. Türflügel zählen nicht, sie bewegen sich und sind nicht im gebackenen Licht.
- **Der Aushang rechnet keine Verdeckung** (`kit.ambient(false)`). Alle Blätter der Wochen liegen am selben Platz und färbten sich sonst gegenseitig schwarz.
- **Grenzen für Möbel** wacht `src/world/lehrgangMoebel.test.ts`: höchstens bis z 0,61, nichts vor einer Tür, keine Kamera näher als 8 cm.
- **Bedingungen für wechselnde Teile immer positiv schreiben** (`any` der Wochen, kein `not`): Gebacken wird der Raum ohne ein einziges Flag. Was dort zu sehen ist, brennt seinen Schatten in die Wand und die Zettel dahinter.
- **`vitrine-innen`** hellt die Fächer schwach auf. Ohne sie blieben die Stücke am Tag schwarz.
