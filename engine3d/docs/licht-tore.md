# Licht an den Toren

Ergänzt [Licht und Bild](licht-und-bild.md) um den Hof am Ende von Semester 1 (Kapitel 1).

**Das Tor geht auf wie der Mond:** Das Rad (`tore-rad`) rollt nach links vor ein blindes Rund. Tor und Rad sind beide rund, deshalb wächst das Licht rechts von selbst als Sichel bis zum vollen Kreis. Als Umriss, ganz ohne Texturen, liest man zwei Kreise, eine Sichel und einen kleinen Menschen.

- **Die Mitte nicht verschieben:** Tor, Ring und Stein liegen nur von der Achse aus ineinander. Die Ferne (`tore-ferne`) ist für das Auge der Standardkamera gemalt (`onto` in `assets-src/tore-huelle/plan.ts`). Fahrten gehen deshalb gerade voraus, höchstens bis z 15,5. Weiter vorn fällt das offene Rad links aus dem Bild.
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
- **`morgen` schwach, der Boden glatt:** Sonst liegt bei offenem Tor ein breiter weißer Fleck vor Vita. Mit `polish` 0,92 läuft der Glanz schmal, und das Rund steht scharf im Eis. Hell wird das Bild durch den gespiegelten Himmel, nicht durch die Lampe. Häng sie nicht höher: Dann rückt der Fleck, den das Fenster des Rads auf den Boden wirft, an die Schwelle und verblasst.
- **`hofschein` steht weit vorn und hoch** (z 14, Höhe 3,2), noch hinter dem unteren Bildrand. Auch eine gebackene Lampe glänzt im Eis und macht den Boden unter sich hell: Bei z 9,6 und Höhe 1,4 lag vorn ein lila-weißer Fleck, und der Prellstein daneben leuchtete rosa. Spiegelpunkt: z = 18 − (18 − Lampe z) · 1,75 / (1,75 + Lampe y).
- **Quader ohne Seitenflächen:** In den Fugen glühten sonst helle Striche, denn `edgeGlow` legt den Saum auf jede Fläche, die vom Auge wegkippt.
- **Aller Stein trägt dunklen `putz`,** wie im [Lehrgang](licht-lehrgang.md). Er ist rötlich, und Blau macht Rot nur violett. Silbergrau wird er auf zwei Wegen zugleich: Die Tönung bleibt nahe −1, dort ist er am wenigsten rot (Unterschiede zwischen den Steinen macht `dirt`), und das Licht hat mehr Grün als im Lehrgang (`#a0d2ff`, Dämmerung `#72b0e6`). Kein `wear`: Abgewetzter Putz ist rosa.
- **Die Laibung ist gemalt** (`reveal` in `masonry.ts`, Material `bild`). Man sieht sie nur bei offenem Tor, also immer im selben Licht. `putz` zeichnete dort im streifenden Licht Flecken wie Tarnfarbe. Nach draußen wird sie heller, links mehr als rechts, an der äußeren Kante liegt ein Saum aus Reif.
- **Das Gegengewicht ist im Modell winzig,** erst der Clip gibt ihm seine Größe. Das Backen rechnet mit der Ruhelage des Modells. Hing es dort in voller Größe, blieb sein Schatten als schwarzer Fleck am Pfeiler stehen, bei offenem Tor oben, sonst unten.
- **Die Lampen stehen in Endfarbe,** ohne Rolle. `look.palette` nennt die Farbwelt, in der sie geschrieben sind.

## Szenen

Die Bilder stehen in `kapitel1/world3d/tore/szenen.json`, der Ablauf in den Sequenzen `tor-oeffnen` und `semester1-ende`. `src/world/toreSzenen.test.ts` rechnet beide mit `roll.ts` nach.

- **Die Laterne geht aus, wenn das Licht Vita erreicht** (`tore.hell`). Mit demselben Flag läuft das Gefährt los (`gefaehrt.json`).
- **Vor den Toren steht `gefaehrt-fern`** statt `gefaehrt`: derselbe Bau mit gröberen Rundungen, 179.000 statt 340.000 Dreiecke. Man sieht es nie näher als acht Meter, und das Eis zeichnet es ein zweites Mal. Umriss, Gelenke und Namen sind gleich, deshalb läuft es mit denselben Zahlen.
- **Das Gefährt bleibt am linken Rand.** Der Stein bleibt frei, nur vor dem unteren Teil des Rings darf ein Bein stehen. Der letzte Punkt seines Wegs ist sein Platz in `base.json`, denn dort ist sein Licht gebacken.
- **Hinter dem Fenster des Rads steht es nie.** Beim Öffnen kommt es erst, wenn das Fenster schon vor der Mauer ist. Beim Schließen verdeckt das Rad es ganz, bevor das Fenster vorbeikommt. In diesem Augenblick (Marke `gedeckt`) springt es an den Anfang seines Wegs zurück.
- **Der Koffer wechselt beim ersten Schnitt.** `tore.koffer` nimmt ihn vom Boden und gibt ihn Vita in die Hände (`tore-koffer-hand`). Der erste Schnitt zeigt nur Cura, denn das Aufheben dauert 1,7 s.
- **Vita mit Koffer nie von hinten zeigen, solange sie geradeaus geht.** Eine Übergabe hält jeden Gegenstand mit beiden Händen vor dem Bauch. Bei 72 cm Breite stehen die Arme dabei weit auseinander. Von der Seite sieht das natürlich aus. Deshalb steht die Kamera im zweiten Bild rechts von beiden im Hof, und die Standardansicht kommt in dem Augenblick, in dem Vita zum Gefährt abbiegt. Wer den Weg ändert, ändert `after` des Schnitts mit.
- **Die Farbwelt wechselt erst im Schwarz:** `tore.schwarz` startet die Blende (1,6 s), 2 s später springt die Zeit ([Farbwelten](vertrag/farbwelten.md#wechsel)).

## Dinge im Hof

- **Inschrift** (`tore-inschrift`): Die Zeilen sind in den Stein geschnitten, am Grund der Kerben sitzt Reif aus `eisen-matt`. Darüber liegt ein Hauch `leuchten-eisen` (`pivot:tore-inschrift-reif`), er wächst über `glow` mit dem Licht im Tor. Bei geschlossenem Tor ist er aus, und man liest den Satz kaum. Den Wortlaut vergleicht ein Test mit `room.json`.
- **Laterne** (`tore-laterne`): dieselbe Bauform wie im Lehrgang, 1,28-mal so groß. Unter `laterne-an` liegen die Flamme und hinter den Scheiben leuchtende Eisblumen. Ohne sie wäre die Flamme aus 18 m nur ein Punkt.
- **Glocke, Laterne und Luke** tragen Eiszapfen aus `glas` (`icicles` in `tore-laterne/bracket.ts`), Glocke und Laterne denselben geschmiedeten Arm (`bracket`). Schnee gehört nicht in diese Assets.
- **Klickkörper** liegen genau dort, wo die Graukästen lagen (`tore-inschrift/dinge.test.ts`).
- **Koffer** (`tore-koffer`): baut denselben Koffer wie `koffer`, steht aber unter eigener ID im Raum. In Vitas Händen ist es `tore-koffer-hand` (`scene.give-twice`). Beide sind dunkler und weniger abgewetzt als das Original (`wintry`), denn helles Leder wirkt im blauen Licht lila. Klickkörper und Modell liegen zusammen unter `koffer-da`.
- **Prellstein** (`tore-poller`): Seine Kette führt zur linken Mauer. Die Schneehaube gehört zu `tore-schnee`.

## Ferne

- **Alles ist gemalt** (`assets-src/tore-ferne`), für das Auge der Standardkamera. Entfernung entsteht aus Dunst: Am Fuß des Rings ist er am dichtesten, der Hang davor ist klar und dunkler. Die Tannen am Hang geben den Maßstab. Ohne sie sah der Ring aus wie ein Modell.
- **Der Stein** (`stone.ts`): große Schollen, darin kleinere Abschläge, jeder mit einer eigenen Farbe und scharfer Kante. Schnee liegt nur auf Flächen, die nach oben zeigen. Größe, Lage und Umriss sind abgenommen, nicht ändern.
- **Die Risse** kommen aus `assets-src/platz-huelle/cracks.ts`, dieselben Linien wie auf dem Vorplatz. Wer sie ändert, ändert beide Bilder.
- **Der Ring** (`arcade.ts`) ist rechts gebrochen. Schnee liegt nur auf Krone und Gesimsen.

## Schnee

Fallender Schnee steht in `effekte.json` ([Schneefall](vertrag/effekte.md#schneefall)), liegender im Asset `tore-schnee`.

- **Eine Rechnung:** `assets-src/tore-schnee/heights.ts` nennt jede Wehe mit Fläche und Höhe, Netz und Test lesen dort. Der Wind kommt von links vorn: Die Wehen steigen flach an, lehnen sich an Mauerfüße und Ecken und laufen nach rechts in Zungen aus.
- **Frei bleiben** die Lauffläche (`LANE`), die Rinne, in der das Rad läuft, und das Eis in der Mitte (`MIRROR`). Schnee hat kein Spiegelbild. Vor dem Pfeiler liegt er flach, denn dort sinkt das Gegengewicht bis auf 32 cm über den Boden. `src/world/toreSchnee.test.ts` wacht darüber.
- **Der Rand läuft flach aus** (`toe`) und taucht in den Boden ein (`SUNK`). Fasern im Höhenfeld und lose Krümel lösen ihn auf. Die Wehen vorn im Bild (`near`) haben dafür ein feineres Netz.
- **Keine Reste in den Fugen:** Aus 14 m sind sie dünner als ein Bildpunkt und zerfallen in Striche.
- **Die Farbe:** Das Licht im Hof ist eisblau, damit der rötliche Putz grau wirkt. Weißer Schnee sähe darin türkis aus. Deshalb trägt er Schmutz (Vertexfarbe B), der Grün und Blau schluckt. Dreh dafür nicht am Licht.
- **Die Haube auf der Luke** (`roof.ts`) ist ein Stück, ungleich dick, und hängt über die Traufe.
- **Die Tönung ist niedrig,** denn Schnee darf dem Stein draußen den Höhepunkt nicht nehmen. Bei geschlossenem Tor ahnt man ihn nur.
- **Auf dem Rad** liegt Schnee, solange das Tor zu ist. Beim ersten Ruck bricht er ab (Clip `rieseln`, Zeiten aus `roll.ts`). Er hängt in `tor.json` an `tore.offen` oder `tore.fort`: Nach dem Abschied rollt das Rad zurück, und der Schnee darf nicht wieder darauf liegen.

## Klang

- **Heute:** Wind, Schritte, Glocke, Schloss und beim Öffnen `tor-auf` aus der Demo. Das Zurückrollen ist stumm.
- **Der Klang des Rads** braucht einen Baustein in `src/features/sound/blocks/` und einen Eintrag in `sounds.json`. Zähne, Ruck und Anschlag liest er aus `roll.ts` (`teethAt`, `WEDGE`, `HIT`). Zurück läuft dieselbe Rechnung rückwärts, das Signal ist `tore.fort` ohne `tore.offen`.
