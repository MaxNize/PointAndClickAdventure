# Licht am Platz am Incendium

Ergänzt [Licht und Bild](licht-und-bild.md) um den Platz aus Kapitel 1 und 2. **Der Stein macht seinen eigenen Abend:** Draußen ist heller, silberner Tag, aber der Stein steht vor der Sonne. Vor ihm ist es immer dämmrig und kalt, nur seine Risse glühen, und durch die Bögen des Rings leuchtet der Himmel.

## Modelle

Maße, Joche, Sonne und Mond stehen in `assets-src/platz-huelle/plan.ts`, alle anderen Modelle lesen sie dort.

| Asset | Inhalt | Licht |
|---|---|---|
| `platz-huelle` | Boden, Klickkörper, Orte für Feuer und Atem | gebacken |
| `platz-bruestung`, `platz-wachen` | Brüstung, Wachen, Feuerschalen | gebacken, die zwei fernen Wachen gemalt |
| `platz-ring`, `platz-mulde` | Mauer aus einzelnen Quadern, Einschlagkrater mit Trümmern | gemalt, je eine Fassung für Tag und Nacht, der Tag auch in Gelb |
| `platz-himmel` | Himmel als Rund und hinter jedem offenen Bogen der Flügel | gemalt, Tag und Nacht, der Tag auch in Gelb |
| `platz-stein` | der Stein mit seinen Rissen | gemalt mit Korn (`bild-fels`). Fuß bis 13 m in zwei Fassungen, Glut und alles darüber nur **einmal** |
| `platz-mondbogen` | Mauerstück mit zerbrochenem Bogen, nur für den Schatten | keins |

- **Warum Ring, Mulde und Stein gemalt sind:** `npm run licht` legt Messpunkte im Abstand von 0,5 m über alles, was gebackenes Licht bekommt. Mit dem Stein wären das rund 1,7 Millionen, mit dem Ring 600.000. Ohne beide sind es 62.000, und der Entwurf dauert eine halbe Minute. **Gib dem Ring oder dem Stein deshalb nie ein Material, das Raumlicht annimmt.**
- **Das Gemalte ist trotzdem gerechnet:** `platz-ring/daylight.ts` verfolgt beim Bau des Modells je Ecke 30 Strahlen und sammelt, was sie sieht: Himmel, Stein, Mauer, dazu Sonne, Feuer und Glut mit Schatten. Farben und Stärken stehen dort in `AIR`. Wer dort etwas ändert, baut nur das Modell neu.
- **Der gelbe Tag von Kapitel 2** ist eine zweite Fassung derselben Netze (`days` in `platz-ring/versions.ts`), mit eigenem Himmel (`schwefel` in `AIR`). Die Fassung für den Prolog, die der [Vertrag](vertrag/farbwelten.md#aussicht-und-buntglas) verlangt, ist leer, denn den Platz gibt es dort nicht. Der Stein hat keine: Er steht im eigenen Schatten und bleibt Schiefer.
- **Der Stein rechnet sein Licht beim Bau** (`platz-stein/light.ts`): Ein Raster der Höhen sagt je Ecke, wie viel Himmel sie sieht, am meisten von links oben. Große Flächen und Kanten stehen im Netz, das feine Korn im Material. Male dort kein feines Rauschen in die Ecken, es wird zu Schlieren.
- **Der Fels am Fuß ist nachts dunkler, die Glut nicht.** `rock(p, night)` in `platz-stein/skin.ts` nimmt nachts nur das Himmelslicht zurück. Der Schein der Risse kommt danach dazu und ist Tag und Nacht gleich (`mulde.test.ts`).
- **Die Mulde ist ein Einschlagkrater** (`platz-mulde/`): `ground.ts` gibt die Form (Rand, Wand in Stufen, Asche, aufgeworfene Erde), `debris.ts` die Trümmer von groß nach fein, `body.ts` bricht sie aus Körpern. Alles kippt von `HIT` weg. Die Farbe kommt aus `lightUp` mit eigener heller Himmelsstelle (`key`) und kurzer Reichweite der Glut (`reach`), sonst wird die Asche braun.
- **Fuß des Steins:** `platz-mulde/bank.ts` sagt, wie hoch die Erde am Fels steht. Mulde und Stein lesen dieselbe Linie, darüber wird der Fels dunkel. Wer sie ändert, baut beide Modelle neu.
- **Nachts zählt nur die Mitte.** `hush` in `platz-mulde/index.ts` nimmt den Platten hinter der Brüstung zu den Seiten hin das Himmelslicht. Sonst zieht der helle Gürtel den Blick vom Mondfleck weg.
- **Grate am Stein laufen in kurzen Knicken** (`bend` in `platz-stein/stone.ts`): Alle Netze des Steins verschieben sich seitlich um höchstens rund 40 cm, an den Rissen gar nicht. Ohne das sind die Ränder der Zellen schnurgerade und sehen aus wie Glasplatten.
- **Feuer und Glut sind gelber als sonst** (`#ffd060`, `#ffc050`). Mit dem üblichen Orange wird der bläuliche Boden rosa. Der gemalte Schein (`FIRE` in `platz-ring/daylight.ts`) steht oranger, denn die Mauer ist bläulich: Mit der Farbe der Lampen wird er dort oliv. Wer die Lampen ändert, vergleicht beides im Tor.
- **Der Gang im Tor ist dicht** (`passage` in `platz-ring/index.ts`): Hinter seinen Wänden ist gleich der Himmel, jeder Spalt leuchtet als heller Strich. Die Wandsteine stoßen aneinander, in den Fugen der Endmauer liegt Mörtel, und hinter ihrem Schlussstein schließt ein Stein die beiden Zwickel. `ring.test.ts` sucht nach Lücken.
- **Keine Halme im Tor** (`BARE` in `platz-huelle/floor.ts`): Auf dem hellen Boden sind sie schmaler als ein Bildpunkt und flimmern.
- **`putz` ist rötlich.** Unter blauem Licht wird er violett. Die kühlen Lampen am Platz gehen deshalb ins Türkis, erst zusammen mit dem Putz entsteht Silbergrau. Wer eine Lampe blauer stellt, bekommt das Violett zurück.
- **Risse als Spalten** (`platz-stein/cracks.ts`): Das Netz ist genau an Kante, Rand, Fuß der Wand und Kern der Glut aufgeschnitten (`CUT`). Der Verlauf der großen Risse steht in `CRACKS` und passt zum Stein in der Ferne.
- **Himmel hinter den Bögen:** Hinter den Flügeln läge im Durchblick der Stein. Eigene Himmelsflächen dicht hinter der Öffnung machen den Tag sichtbar. Mauer und Himmel lesen dieselben Maße (`platz-ring/opening.ts`).
- **Unten geschlossene Mauer im Rücken der Klasse:** Hinter Gesichtern bleibt es dunkel, sonst sieht man beim Gebet den Atem nicht. Tageslicht zeigt dort nur die kleine Pforte am Ende des Tors. Von vorn gesehen sind die zugemauerten Bögen fast schwarz und das Bild wirkt leer. Beim Gebet blickt die Kamera deshalb schräg an der Reihe entlang und leicht nach oben, zu den Bögen mit Himmel. Hinter den Atemwolken bleibt Mauer (`platzGebet.test.ts`).

## Lampen

Geschaltet wird in `tageszeit.json`, die Farbwelt ist `albedo`, die Lampen stehen in Endfarbe. Die Schicht `tag` hat die Rolle `himmel` und wird in Kapitel 2 gelb, der Saum der Figuren die Rolle `dunst`. Tag ist in Kapitel 1 nur unter `albedo`, dort ändert sich also nichts. Nacht, Feuer und Glut haben keine Rolle.

| Lampe | Schicht | Aufgabe |
|---|---|---|
| `himmel` | `tag` | kühles Licht über den linken Flügel, Hauptlicht mit Schatten |
| `bogen-*`, `tagluft` | `tag` | Himmel durch die Bögen, Aufhellung |
| `torlicht` | `tag` | Tageslicht auf dem Boden im Tor. Es endet schräg um z 18 an einer klaren Kante, dort beginnt der Schatten. Die Platten sind dort feiner geteilt (`platz-huelle/floor.ts`), sonst verliefe die Kante |
| `nachtluft` | `nacht` | blaues Grundlicht, damit nichts ins Schwarze fällt |
| `mond` | `mond` | löst `himmel` ab (`seat`) und scheint durch `platz-mondbogen` |
| `glut`, `feuer-*`, `schein-*` | keine | warmer Schein, am Tag und in der Nacht gleich |

- **Der Schatten auf der Mauer endet rund 8 m über dem Boden** (`SUN` in `plan.ts`). Tiefer läge eine helle Fläche hinter den Köpfen.
- **Der Mondfleck:** Lampe, Bogen und Standort der Figur hängen zusammen. Wer eins davon verschiebt, prüft mit `src/world/platzLicht.test.ts`, ob sie noch ganz im Licht steht, ihr Schatten vor der Brüstung endet und die Kamera außerhalb des Strahls bleibt.
- **Die Stimmung `platz-nacht` tönt nicht,** das Blau kommt aus `nachtluft`.

## Der Platz am Abend

Kapitel 3 endet am selben Ort. Der Abendplatz ist ein eigener Raum mit eigenen Modellen (`platz-abend-*`). Sie nehmen Raumlicht an, gemalt ist nur Ton, Schmutz und Abnutzung: **Rot und Gold kommen aus dem Licht,** nie aus dem Modell. Nur die Ferne ist ganz gemalt, aus demselben Grund wie am alten Platz. Lampen, Zustände und Kameras stehen unter [Licht am Abendplatz](licht-platz-abend.md).

| Asset | Inhalt | Ort |
|---|---|---|
| `platz-abend-stadt` | ferne Stadt in vier Vierteln (`part:viertel-1` bis `-4`), ihre Fenster als eigene Netze darunter (`part:lichter-1` bis `-4`), je Viertel ein `anchor:` | raumfest |
| `platz-abend-huelle` | Boden: gesprungener Fels, Asche, Schollen des alten Pflasters, Senke um den Stein, Kante zum Krater. `hotspot-mulde` ist ein Klickkörper für Senke und Krater. Steht auch in der Erinnerung, deshalb ohne `part:heute-…` | raumfest |
| `platz-abend-stein` | Rest des Incendiums, 2,1 m hoch, hohl, vorn rechts offen: Körper in `part:heute-stein`, Risse in `part:heute-risse` als `part:stein-1` (Rest Glut), `-2` (hell), `-3` (erkaltet), dazu `anchor:stein-vorn` | Ursprung Mitte am Boden |
| `platz-abend-scherben` | sechs erkaltete Schalenstücke im Krater, bis 9,5 m lang, in `part:heute-scherben` | raumfest |
| `platz-abend-krater` | leerer Krater, 85 m breit: Kamm, Stufe voller Platten, Grube. Gemalt (`bild-fels`), dasselbe Netz in zwei Fassungen: `part:krater` und `part:krater-a` für den Lichtzustand a | raumfest |
| `platz-abend-ring` | Rest des alten Rings, bis 9 m hoch: rechts vier Joche, die zur Seite abfallen, links ein Pfeiler. Gemalt wie der Krater, dasselbe Netz in zwei Fassungen: `part:heute-ring` und `part:ring-a` für den Lichtzustand a | raumfest |
| `platz-abend-krater-m`, `platz-abend-ring-m` | dieselben Netze im Licht des Morgens: `part:krater-m`, `part:ring-m`. In `covers` stehen sie vor den anderen Fassungen | raumfest |
| `platz-abend-himmel` | Himmel als geschlossenes Rund mit Deckel und Boden, gemalt, dasselbe Netz in zwei Fassungen: `part:himmel-abend` und dahinter in `covers` `part:himmel-morgen` | raumfest |
| `platz-abend-bruestung` | abgerutschtes Stück der alten Brüstung | Ursprung Mitte am Boden |
| `platz-abend-frueher` | die Erinnerung: der Stein aus Kapitel 1 im Maßstab 1 zu 3 vor dem ganzen Ring, Erde mit vier Wachen, unversehrte Brüstung. Ganz gemalt, alles in `part:frueher`, zwei Netze `bild-fels`, der Kern der Risse und die Flammen in `leuchten-flamme` | raumfest |
| `platz-abend-weg` | vier Stufen und der Rest des Bogens | Ursprung Mitte am Boden |
| `platz-abend-kleines` | zwei kalte Feuerschalen, Rest eines Geländers, Korb und Kerzenstummel | raumfest |
| `platz-abend-nah` | Nahaufnahme von Händen und Unterarmen in wahrer Größe, dunkle Umrisse (`figur`, `figur-hell`): `part:nah-1` und `part:nah-2`, getrennt schaltbar, einfache Netze ohne `InstancedMesh` | Ursprung Mitte zwischen den Händen, frei in der Luft, +Z zur Kamera |
| `platz-abend-rest` | Kleine Dinge auf dem Pflaster: `part:rest-1` zwei Handschuhe, `part:rest-2` ein Brief auf demselben Fleck, `part:rest-3` ein Halm, `part:rest-4` ein geschlossenes Notizbuch (Form aus `notizbuch-gutta`, dort steht es aufrecht für die Hand). Der Knick des Briefs zeigt zur Sonne, sonst läge das Blatt in seinem eigenen Schatten. Für einen flachen Blick aus 2,4 m gebaut, die Handschuhe aus den Umrissen in `handschuh-rechts/form.ts`, aber ohne einzelne Maschen | Ursprung Mitte am Boden, +Z zur Kamera |

- **Gemeinsame Bausteine werden importiert, nicht verschoben:** Maße aus `platz-huelle/plan.ts`, gebrochene Körper aus `platz-mulde/body.ts`. Wer sie verschiebt oder ändert, muss den alten Platz neu backen.
- **Jedes Haus der Stadt ist ein geschlossener Körper,** und keins durchdringt ein anderes. Die Stadt steht im Gegenlicht, durch jede offene Rückseite schiene der Himmel. Jedes Haus gehört zu genau einem Viertel.
- **Der Rest ist ein Stück desselben Steins:** `platz-abend-stein` legt die Bruchflächen, Risse und Haarrisse aus `platz-stein` im Maßstab 1 zu 26 um eine Achse (`plan.ts`: Maße, Bruchkante je Winkel). Ändern sich die Risse dort, ändern sie sich auch hier. Innen und außen sind eigene Flächen (`shell.ts`), zwischen ihnen bleiben mindestens 2 cm Stein. Das prüft `rest.test.ts`.
- **Die Schalenstücke gehören zu einer Schale:** Alle wölben sich um dieselbe Mitte (`HIT` in `platz-abend-huelle/plan.ts`) und kippen von ihr weg. `at` in `platz-abend-scherben/plan.ts` ist der Ort der Spitze. Die zwei großen ragen über den Horizont, die übrigen bleiben unter Augenhöhe. Fünf stecken in der Grube, eines liegt dahinter auf der Stufe, im letzten Gespräch sieht man es zwischen den Figuren. Keines steht in einer Ansicht hinter einem Kopf, auch nicht zwischen den Figuren des letzten Gesprächs. Das prüft `scherben.test.ts`.
- **Die Erinnerung ist auf eine einzige Ansicht hin gebaut** (`platz-abend-frueher/plan.ts`, `EYE`): `standard` bei der Ankunft. Was von dort niemand sieht, fehlt. Bruchflächen und Risse kommen aus dem Würfel von `platz-stein`, die Pfeiler rechts aus `platz-abend-ring/plan.ts`: Beim Schnitt bleibt stehen, was heute noch steht. Erde und Brüstung verdecken den Krater, das prüft `frueher.test.ts`.
- **Der Krater ist auf die Kameras hin gebaut** (`platz-abend-krater/plan.ts`): Die Sonne steht hinter seinem Kamm, jede Wand zur Kamera liegt also im Schatten. Licht fällt nur auf die flache Stufe zwischen Kamm und Grube, dort werfen die Platten ihre langen Schatten. Liegt die Stufe tiefer oder fällt sie nach innen ab, wird alles dunkel. Rippen und Trümmer laufen von `HIT` nach außen.
- **Der Ring lebt vom Umriss gegen den Himmel** (`platz-abend-ring/plan.ts`): `rise` sagt je Joch, bis zu welcher Höhe quer noch Steine liegen, `FLANKS`, wo er seitlich abgebrochen ist. Beides bekommt gebrochene Steine (`rubble.ts`), glatte Stufen sehen aus wie Bretter. Der hohe Pfeiler bei x 19,3 steht im Gespräch mit Gutta zwischen den beiden Köpfen, hinter jedem Kopf ist ein Bogen offen. Quader und Keilsteine kommen aus `platz-ring/bay.ts`: Wer dort etwas ändert, baut beide Ringe neu. Das prüft `ring.test.ts`.
- **Der Himmel ist hinter Umrissen ruhig** (`platz-abend-himmel/paint.ts`): Er beginnt mit dem Verlauf, der Krater und Ring beleuchtet (`skyAt`), und wird am Horizont, hinter Stadt und Ring nirgends dunkler. Wolkenbänke beginnen links bei 7 Grad über dem Horizont, rechts erst über dem Ring (`cloudy`). Der hellste Punkt liegt hinter dem Stein, eine Sonnenscheibe gibt es nicht. Das Rund steht 51 m um die Mitte: näher schnitte es den großen Stein von früher an, weiter weg endet die Sicht der Kamera. Der Morgen hat noch keinen Schalter. Wer ihn braucht, gibt `part:himmel-abend` einen Antrieb `show`. Geht der Abend, steht der Morgen da. Das prüft `himmel.test.ts`.
- **Farben des Gemalten stehen in `platz-abend-himmel/tones.ts`,** schon in den Tönen von Kapitel 3, denn die Farbwelt [rechnet Gemaltes nicht um](vertrag/farbwelten.md#aussicht-und-buntglas). Das Licht je Ecke rechnet `platz-abend-krater/light.ts`: Himmel, Sonne mit weichem Schatten, Abglanz der Felswand unter der Bank, Dunst. Seine Töne sind ein Parameter: Vorgabe ist der Abend, den Morgen nennt `dawn.ts`. Die Morgenfassungen sind eigene Modelle, damit die GLB von `platz-abend-krater` und `platz-abend-ring` und damit das gebackene Licht gültig bleiben. Das prüft `dawn.test.ts`. Die Bildkette hellt dunkle Töne um rund ein Viertel auf, dafür sind sie dunkler gemalt.
- **Der Boden liegt auf y 0, wo jemand geht oder etwas steht** (`calm` in `platz-abend-huelle/plan.ts`: Weg und `STANDS`). Fels, Asche und Platten weichen dort höchstens 2 cm nach oben ab. Daneben darf er wild sein. Wer ein Ding an der Kante verschiebt, passt `STANDS` an. Das prüft `huelle.test.ts`.
- **Die Füße der Häuser liegen bei y −2,5** (`FOOT` in `platz-abend-stadt/plan.ts`), zwischen den Häusern läuft ein Hang. Der Rand des Kraters davor liegt zwischen y −1,5 und −0,6: Tiefer sieht man die Füße, höher verdeckt er die Häuser.
- **Kein Turm hinter einem Kopf:** `HEADS` nennt die Stellen, an denen in den ruhigen Ansichten Köpfe vor der Stadt stehen. Wer eine Kamera oder einen großen Bau verschiebt, passt die Liste an.
- **Die Dinge stehen neben der begehbaren Fläche** (`WALK` in `platz-abend-kleines/plan.ts`).
- **In der Nahaufnahme suchen die Finger ihre Haltung selbst** (`platz-abend-nah/pose.ts`): Fest stehen nur Handgelenke und Richtungen, jeder Finger beugt sich, bis er 0,5 mm vor der anderen Hand anliegt. Wer ein Handgelenk verschiebt, bekommt deshalb wieder eine Haltung ohne Durchdringung. Gelenke und Dicken kommen aus `kit/figur/hand.ts`, die Ärmel (`sleeve.ts`) haben die Maße der Figuren. Die Arme reichen 0,56 m weit, bei einem Bild bis 0,9 m Breite sieht man ihr Ende nicht. Das Modell steht wie die Schattenbilder in 20 m Höhe vor dem Himmel. Das prüft `nah.test.ts`.
- Körper, Viertel, Füße und Köpfe prüft `stadt.test.ts`, die Lauffläche `kleines.test.ts`. Kamm, Löcher zum Himmel und die Schatten im Krater prüft `krater.test.ts`.

## Beim Ändern

- Farben des Gemalten (Ring, Mulde, Stein, Himmel): Modell neu bauen. Am gebackenen Licht ändert sich dabei nichts, die Datei gilt trotzdem als veraltet.
- Lampen, Boden, Brüstung, Wachen: `npm run licht -- platz`, zum Ausprobieren mit `--entwurf`.
- `torlicht` oder die Fahrt durch das Tor: Mit dem Tageslicht bricht auch der Klang von draußen ab ([Klang](partikel-physik-klang.md#klang-world3draumsoundsjson)), danach `src/world/platzLuftKlang.test.ts`.
- Nach jeder Änderung an Kamera, Mond, Bogen oder Atem: `src/world/platzLicht.test.ts` und `src/world/platz.test.ts`.
- **Schärfe des Mondflecks:** Der Kegel von `mond` ist nur 4,8° weit, damit die Schattenkarte allein auf den Fleck kommt. Weiter gestellt, wird sein Rand zackig.
