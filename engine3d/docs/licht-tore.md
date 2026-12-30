# Licht an den Toren

Ergänzt [Licht und Bild](licht-und-bild.md) um den Hof am Ende von Semester 1 (Kapitel 1). In Kapitel 2 ist derselbe Hof [im Frühsommer](#frühsommer-in-kapitel-2) zu sehen.

**Das Tor geht auf wie der Mond:** Das Rad (`tore-rad`) rollt nach links vor ein blindes Rund. Tor und Rad sind beide rund, deshalb wächst das Licht rechts von selbst als Sichel bis zum vollen Kreis. Als Umriss, ganz ohne Texturen, liest man zwei Kreise, eine Sichel und einen kleinen Menschen.

- **Die Mitte nicht verschieben:** Tor, Ring und Stein liegen nur von der Achse aus ineinander. Die Ferne (`tore-ferne`) ist für das Auge der Standardkamera gemalt (`onto` in `assets-src/tore-huelle/plan.ts`). Fahrten gehen deshalb gerade voraus, höchstens bis z 15,5. Weiter vorn fällt das offene Rad links aus dem Bild.
- **Man sieht in einer Sekunde, dass man draußen steht:** Über der ganzen Mauer steht Himmel, neben dem Tor rund ein Fünftel der Bildhöhe (`CROWN` in `plan.ts`). Hinter der Mauer liegen verschneite Dächer der Akademie (`tore-dach`), auf der Krone liegt dicker Schnee. Ein Test rechnet den Himmel nach. Früher füllte die Mauer das Bild bis oben, und der Hof wirkte wie eine Halle, in der es schneit.
- **Der Hof steht 200 m neben dem Platz am Incendium** (`frame.position`). Näher ragte dessen Kulisse in den Hof: Lädt der Platz im Hintergrund fertig, zeichnet das Spiel ihn einmal mit, und man sah ihn für ein Bild.
- **Eine Rechnung für alles:** `assets-src/tore-rad/roll.ts` nennt Weg, Drehung, Anschlag (`HIT`) und Zähne (`teethAt`), dazu `openShare`, den freien Anteil des Runds. Clip und Tests lesen dort.

| Lampe | Aufgabe | Schaltet |
|---|---|---|
| `morgen` | Hauptlicht durchs Tor, wirft das Rund und das Fenster des Rads auf den Boden | immer an, das Rad sperrt es |
| `hofschein`, `mauerschein` | Abpraller vom hellen Boden an Mauer und Kranz. Sie stehen im Hof, denn gebacken wird mit geschlossenem Tor | `tor-offen`, wächst in 7,5 s |
| `himmel` | Saum in der Laibung | `tor-offen` |
| `daemmerung` | Nachthimmel über dem Hof, hält Mauer und blindes Rund lesbar | immer an |
| `laterne`, `laternenschein` | einzige warme Insel. `laterne` streift am Rad entlang und wirft Schatten, `laternenschein` ist ihr gebackener Schein an der Mauer | `laterne-an` |
| `saum` | silberne Lichtkante der Figuren | immer an |

- **Das Rad bekommt kein gebackenes Licht,** weil es sich bewegt. Plastisch machen es die Laterne im Streiflicht und seine Tiefe: Bohlen, Speichen und Ringe liegen bis zu 10 cm auseinander. Zieh die Laterne nicht näher an die Mauer.
- **Hinter den Bohlen liegt ein dunkler Ring.** Ohne ihn fiel Licht durch jede Fuge, und das Tor war vor dem Öffnen schon hell.
- **`morgen` hängt hoch und fällt steil:** Sein Kegel wirft das ganze Rund als Lichtfleck auf Stein und Schnee, von der Schwelle bis z 5. Rollt das Rad, wächst der Fleck als Sichel zum Kreis. Bei geschlossenem Tor bleibt davon das Fenster des Rads, es liegt vor Vitas Füßen. Hängt die Lampe tiefer, zieht sich der Fleck bis unter die Kamera und hat keine Form mehr.
- **Der Kegel von `morgen` ist kaum weiter als das Tor** (`angle` 10,5, `soft` 0,5). So wird das Licht zum Rand des Runds hin schwächer, und der Fleck läuft weich aus. Ein weiter Kegel zeichnet dort die harte Kante des Schattens.
- **`near` 8 bei `morgen`:** Die Schattenkarte beginnt erst kurz vor der Mauer. Ohne die Angabe beginnt sie an der Lampe, 11 m hinter dem Tor, und die Schatten von Koffer und Füßen lösen sich ab.
- **`hofschein` steht weit vorn und hoch** (z 14, Höhe 3,2), noch hinter dem unteren Bildrand. Weiter hinten machte er den Boden unter sich zu hell. Er bleibt so schwach, dass der Lichtfleck vor dem Tor heller ist als die Mauer.
- **Quader ohne Seitenflächen:** In den Fugen glühten sonst helle Striche, denn `edgeGlow` legt den Saum auf jede Fläche, die vom Auge wegkippt.
- **Aller Stein trägt dunklen `putz`,** wie im [Lehrgang](licht-lehrgang.md). Er ist rötlich, und Blau macht Rot nur violett. Silbergrau wird er auf zwei Wegen zugleich: Die Tönung bleibt nahe −1, dort ist er am wenigsten rot (Unterschiede zwischen den Steinen macht `dirt`), und das Licht hat mehr Grün als im Lehrgang (`#a0d2ff`, Dämmerung `#72b0e6`). Kein `wear`: Abgewetzter Putz ist rosa.
- **Die Laibung ist gemalt** (`reveal` in `masonry.ts`, Material `bild`). Man sieht sie nur bei offenem Tor, also immer im selben Licht. `putz` zeichnete dort im streifenden Licht Flecken wie Tarnfarbe. Nach draußen wird sie heller, links mehr als rechts, an der äußeren Kante liegt ein Saum aus Reif.
- **Das Gegengewicht ist im Modell winzig,** erst der Clip gibt ihm seine Größe. Das Backen rechnet mit der Ruhelage des Modells. Hing es dort in voller Größe, blieb sein Schatten als schwarzer Fleck am Pfeiler stehen, bei offenem Tor oben, sonst unten.
- **Die Lampen stehen in Endfarbe** für den Winter von Kapitel 1 (`look.palette` ist `albedo-winter`). Dort ist jeder Faktor 1. Ihre Rollen wirken erst in Kapitel 2.

## Szenen

Die Bilder stehen in `kapitel1/world3d/tore/szenen.json`, der Ablauf in den Sequenzen `tor-oeffnen` und `semester1-ende`. `src/world/toreSzenen.test.ts` rechnet beide mit `roll.ts` nach.

- **Die Laterne geht aus, wenn das Licht Vita erreicht** (`tore.hell`). Mit demselben Flag läuft das Gefährt los (`gefaehrt.json`).
- **Vor den Toren steht `gefaehrt-fern`** statt `gefaehrt`: derselbe Bau mit gröberen Rundungen, 179.000 statt 340.000 Dreiecke. Man sieht es nie näher als acht Meter. Umriss, Gelenke und Namen sind gleich, deshalb läuft es mit denselben Zahlen.
- **Das Gefährt bleibt am linken Rand.** Der Stein bleibt frei, nur vor dem unteren Teil des Rings darf ein Bein stehen. Der letzte Punkt seines Wegs ist sein Platz in `base.json`, denn dort ist sein Licht gebacken.
- **Hinter dem Fenster des Rads steht es nie.** Beim Öffnen kommt es erst, wenn das Fenster schon vor der Mauer ist. Beim Schließen verdeckt das Rad es ganz, bevor das Fenster vorbeikommt. In diesem Augenblick (Marke `gedeckt`) springt es an den Anfang seines Wegs zurück.
- **Der Koffer wechselt beim ersten Schnitt.** `tore.koffer` nimmt ihn vom Boden und gibt ihn Vita in die Hände (`tore-koffer-hand`). Der erste Schnitt zeigt nur Cura, denn das Aufheben dauert 1,7 s.
- **Vita mit Koffer nie von hinten zeigen, solange sie geradeaus geht.** Eine Übergabe hält jeden Gegenstand mit beiden Händen vor dem Bauch. Bei 72 cm Breite stehen die Arme dabei weit auseinander. Von der Seite sieht das natürlich aus. Deshalb steht die Kamera im zweiten Bild rechts von beiden im Hof, und die Standardansicht kommt in dem Augenblick, in dem Vita zum Gefährt abbiegt. Wer den Weg ändert, ändert `after` des Schnitts mit.
- **Die Farbwelt wechselt erst im Schwarz:** `tore.schwarz` startet die Blende (1,6 s), 2 s später springt die Zeit ([Farbwelten](vertrag/farbwelten.md#wechsel)).

## Dinge im Hof

- **Inschrift** (`tore-inschrift`): Die Zeilen sind in den Stein geschnitten, am Grund der Kerben sitzt Reif aus `eisen-matt`. Darüber liegt ein Hauch `leuchten-eisen` (`pivot:tore-inschrift-reif`), er wächst über `glow` mit dem Licht im Tor. Bei geschlossenem Tor ist er aus, und man liest den Satz kaum. Den Wortlaut vergleicht ein Test mit `room.json`.
- **Laterne** (`tore-laterne`): dieselbe Bauform wie im Lehrgang, 1,28-mal so groß. Auf den Scheiben sitzen graue Eisblumen. Brennt sie, leuchten andere dahinter und auf der vorderen Scheibe eine davor (`eisblumen-schein` unter `laterne-an`). Ohne sie wäre die Flamme aus 18 m nur ein Punkt. Gebackenes Licht haben die grauen nicht, denn `winter` schaltet sie.
- **Glocke, Laterne und Luke** tragen Eiszapfen aus `glas` (`icicles` in `tore-laterne/bracket.ts`), Glocke und Laterne denselben geschmiedeten Arm (`bracket`). Schnee gehört nicht in diese Assets, das Eis liegt je in einem eigenen Teil.
- **Klickkörper** liegen genau dort, wo die Graukästen lagen (`tore-inschrift/dinge.test.ts`).
- **Koffer** (`tore-koffer`): baut denselben Koffer wie `koffer`, steht aber unter eigener ID im Raum. In Vitas Händen ist es `tore-koffer-hand` (`scene.give-twice`). Beide sind dunkler und weniger abgewetzt als das Original (`wintry`), denn helles Leder wirkt im blauen Licht lila. Klickkörper und Modell liegen zusammen unter `koffer-da`.
- **Prellstein** (`tore-poller`): Seine Kette führt zur linken Mauer. Die Schneehaube gehört zu `tore-schnee`.

## Ferne

- **Alles ist gemalt** (`assets-src/tore-ferne`), für das Auge der Standardkamera, je Jahreszeit in eigenen Farben (`Season` in `tones.ts`). Entfernung entsteht aus Dunst: Am Fuß des Rings ist er am dichtesten, der Hang davor ist klar und dunkler. Die Tannen am Hang geben den Maßstab. Ohne sie sah der Ring aus wie ein Modell.
- **Der Stein** (`stone.ts`): große Schollen, darin kleinere Abschläge, jeder mit einer eigenen Farbe und scharfer Kante. Schnee liegt nur auf Flächen, die nach oben zeigen. Größe, Lage und Umriss sind abgenommen, nicht ändern.
- **Die Risse** kommen aus `assets-src/platz-huelle/cracks.ts`, dieselben Linien wie auf dem Vorplatz. Wer sie ändert, ändert beide Bilder.
- **Der Ring** (`arcade.ts`) ist rechts gebrochen. Schnee liegt nur auf Krone und Gesimsen.

## Himmel und Dächer

- **Zwei Himmel hintereinander:** `part:daemmerung` (`tore-ferne/dusk.ts`) liegt vor dem Morgenhimmel, dunkel und mit Sternen. Er beginnt über dem Rand des Tors, durchs Rund sieht man ihn also nie. Rollt das Tor auf, blendet er in 8 s aus (`noch-nacht` in `tor.json`). Er kommt nicht wieder, wenn das Tor zugeht: Der Tag bleibt.
- **Die Dächer enden knapp über der Mauer** (`BASE`). Tiefer sähe man sie in den Szenen durchs offene Tor, wo das Tal liegt.
- **Schnee auf den Dächern ist gemalt** (`bild`). Hinter der Mauer gibt es keine Messpunkte, `wasser-schnee` bliebe dort schwarz.

## Boden

- **Pflaster aus rauem Naturstein** (`paving` in `ground.ts`), jeder Stein ein eigener Buckel, die Fugen 5 cm tief. Kein polierter Boden: Ein Hof ist nicht blank, und das Spiegelbild war der teuerste Posten im Raum.
- **Die Schneedecke** (`tore-schnee/cover.ts`) ist eine Rechnung für Netz und Test: an den Mauern geschlossen, in der Gasse festgetreten bis in die Fugen, darin Fußspuren und eine Karrenspur zum Tor. Auf der Lauffläche liegt sie höchstens 1,6 cm hoch (`TROD`), sonst versinken Füße.
- **Sie ist ein einziges Netz** und damit länger als die 2,5 m, die der [Vertrag](vertrag/material.md#schnee) nennt. Kürzere Stücke bekämen je eine eigene Farbe, und man sähe jede Naht. Das ist eine Ausnahme nur für diese Decke. Der Preis: Sie hat überall dasselbe gebackene Licht. Laterne und Tor treffen sie in Echtzeit.
- **Gefrorene Pfützen** (`PUDDLES`) sind klein, wellig und matt.

## Schnee

Fallender Schnee steht in `effekte.json` ([Schneefall](vertrag/effekte.md#schneefall)), liegender im Asset `tore-schnee`.

- **Eine Rechnung:** `assets-src/tore-schnee/heights.ts` nennt jede Wehe mit Fläche und Höhe, Netz und Test lesen dort. Der Wind kommt von links vorn: Die Wehen steigen flach an, lehnen sich an Mauerfüße und Ecken und laufen nach rechts in Zungen aus.
- **Frei von Wehen bleiben** die Lauffläche (`LANE`) und die Rinne, in der das Rad läuft. Vor dem Pfeiler liegt er flach, denn dort sinkt das Gegengewicht bis auf 32 cm über den Boden. `src/world/toreSchnee.test.ts` wacht darüber.
- **Der Rand läuft flach aus** (`toe`) und taucht in den Boden ein (`SUNK`). Fasern im Höhenfeld und lose Krümel lösen ihn auf. Die Wehen vorn im Bild (`near`) haben dafür ein feineres Netz.
- **Die Farbe:** Das Licht im Hof ist eisblau, damit der rötliche Putz grau wirkt. Weißer Schnee sähe darin türkis aus. Deshalb trägt er Schmutz (Vertexfarbe B), der Grün und Blau schluckt. Dreh dafür nicht am Licht. Im Schein der Laterne macht derselbe Schmutz ihn rosa. Dort (Haube der Luke, `warm` in `heights.ts`) liegt deshalb weniger, und die Laterne ist eher gelb als orange. Noch weniger Schmutz, und der Schnee wird am Tag türkis.
- **Die Haube auf der Luke** (`roof.ts`) ist ein Stück, ungleich dick, und hängt über die Traufe.
- **Die Tönung ist niedrig,** denn Schnee darf dem Stein draußen den Höhepunkt nicht nehmen. Bei geschlossenem Tor ahnt man ihn nur.
- **Auf dem Rad** liegt Schnee, solange das Tor zu ist. Beim ersten Ruck bricht er ab (Clip `rieseln`, Zeiten aus `roll.ts`). Er hängt in `tor.json` an `tore.offen` oder `tore.fort`: Nach dem Abschied rollt das Rad zurück, und der Schnee darf nicht wieder darauf liegen.

## Frühsommer in Kapitel 2

In s4w19 ist es Tag und Frühsommer. Derselbe Raum, dasselbe gebackene Licht, umgestellt über Signale, Rollen und Fassungen:

- **Zwei Signale** aus `tor.json` setzt `kapitel2/world3d/tore/effekte.json` unter [`inheritedSignals`](vertrag/schicht.md#geerbte-signale) neu: `winter` zeigt Schnee, Eis und Reif, `noch-nacht` den Nachthimmel. Beide sind ab Kapitel 2 aus.
- **Neues Weiß gehört unter ein Teil,** das `winter` schaltet, sonst bleibt es im Sommer liegen. `src/world/toreSchnee.test.ts` nennt alle.
- **Gebacken ist davon nichts:** `wasser-schnee`, `glas` und `bild` lässt das Backen aus. Ein geschaltetes Teil aus anderem Material verliert dagegen sein gebackenes Licht, so wie die Eisblumen der Laterne.
- **Rollen der Lampen:** `sonne` für das Licht durchs Tor, seine Abpraller und den Saum der Figuren, `himmel` für `himmel` und `daemmerung`, `lampe` für die Laterne.
- **Zwei Fassungen** haben Ferne (`part:ferne`) und Laibung (`part:laibung`): Silber und Gelb, dieselben Formen in anderen Farben. Das Signal `fassungen` hält sie immer an, der Vertrag verlangt das für [Fassungen](vertrag/farbwelten.md#aussicht-und-buntglas).
- **Die Inschrift** hat ohne Reif nur ihre Kerben. Am Tag liest man sie auch so.

### Grün

`tore-gruen` ist eine [Beigabe](vertrag/schicht.md#beigaben) von Kapitel 2: Efeu, Gras, Moos und eine Linde hinter der Mauer. Kapitel 1 lädt es nicht, das gebackene Licht bleibt gültig.

- **Alles ist gemalt** (`bild`) und nimmt kein Licht vom Raum an. Deshalb darf es größer sein, als eine Beigabe sonst sein sollte. Die Helligkeit am Ort rechnet `light.ts` aus.
- **Zwei Lagen:** `part:gruen` steht immer da und ist so dunkel wie der Hof bei geschlossenem Tor. `part:gruen-licht` sind helle Blätter knapp davor, sie blenden mit dem offenen Tor in 7,5 s ein. Ohne sie leuchtete der Efeu, wenn das Tor zugeht.
- **Orte stehen in `plan.ts`:** Polster (`PATCHES`) und Ranken (`TENDRILS`). An der Torwand ist Efeu höchstens 17 cm dick, davor rollt das Rad. Frei bleiben Klickziele, Gegengewicht und Gasse. `src/world/toreGruen.test.ts` wacht darüber.
- **Lieber wenige große Blätter:** Eines ist aus der Standardkamera rund 15 Bildpunkte lang. Schmaleres flimmert. Nichts bewegt sich.
- **Büschel statt Tapete:** Helle Blätter stehen in Gruppen (`clump`), dazwischen bleiben dunkle Mulden.
- **Moos bleibt unter den Steinen.** Höher läse es sich als grüne Pfütze.
- **Die Ranken im Torbogen werfen Schatten** in den Lichtfleck. Weil `bild` keinen wirft, hängen dunkle Zwillinge dahinter (`shades`).

## Klang

- **Das Rad hat zwei eigene Klänge** (`src/features/sound/blocks/tore.ts`): `tor-rollt` beim Öffnen, `tor-rollt-zu` beim Schließen. Schwer und tief: Keil, Ruck, Grollen, Zahn um Zahn, Anschlag. Dahinter wird der Wind mit der Öffnung lauter.
- **Jeder Schlag sitzt auf der Bewegung:** Zähne, Tempo und Anschlag kommen aus `roll.ts`. Wer das Rad schneller macht, ändert den Klang mit.
- **Zurück läuft dieselbe Rechnung in umgekehrter Folge,** denn auch der Clip läuft rückwärts. Der schwere Schlag kommt am Ende, wenn das Rad in seinen Sitz fällt. Das Signal ist `tore.fort` ohne `tore.offen`.
- **Der Startwert des Zufalls steht fest** (`SEED`). Er gehört zur ausgesuchten Hörprobe, mit einem anderen klingt das Tor anders.
- Dazu kommen Wind, Schritte, Glocke und Schloss.
