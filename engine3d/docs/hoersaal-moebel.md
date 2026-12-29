# Möbel im Hörsaal

Bausätze für Bänke, Kreide und Handschrift, zuerst im Lehrsaal benutzt. Allgemeines zu Assets: [assets-bauen.md](assets-bauen.md).

## Bank

`lectureBench` in `kit/benches.ts` baut Pult, Fach, gusseiserne Wangen und Sitze in wählbarer Länge. Plätze, Metallzeichen, Kerben und Sitze stehen in einem `Desk`, Vorlage `bank-links-1/blocks.ts`. `carve` schneidet Worte ins Holz. Der Sitz steht `SEAT.away` hinter der Mitte des Pults, so sitzt man daran. Zum Stehen ist dazwischen kein Platz. Bücher, Hefte, Federn, Schiefertäfelchen, Kerzen und eine Tasche liegen in `kit/deskThings.ts`.

| Maß | Wert | Grund |
|---|---|---|
| Platte `DESK.top` | 79 cm | |
| Sitz `SEAT.top` | 56 cm | Unsere Figuren haben lange Beine und einen kurzen Rumpf. Bei 46 cm lägen die Schultern auf Höhe der Platte. |
| Abstand `SEAT.away` | 44 cm, je Sitz höchstens 3 cm anders (`z`) | Knie und Unterschenkel passen unter das Pult, die Hände reichen auf die Platte. |
| Fach `DESK.shelf` | 65 cm, darunter 64 cm frei | Platz für die Schenkel. Im Fach bleiben knapp 9 cm, Bücherstapel sind höchstens 7 cm hoch. |

`care` im `Desk` sagt, wie genau die Platte ihren Kerben folgt. Reihen, die jede Kamera nur aus der Ferne sieht, nehmen weniger (`FAR` in `blocks.ts`). Wangen ohne Zeichen stehen in der Mitte und sind einfacher gebaut. Alle sechs Bänke zusammen bleiben unter 150.000 Dreiecken.

## Klasse

**Sitzplätze** stehen als Ruheplätze in `world3d/lehrsaal/figuren.json` ([Ruheplatz](vertrag/ruheplatz.md)). Der Name nennt die Bank und den Platz. Knie brauchen Abstand zu den Wangen: 19 cm links und 24 cm rechts der Mitte, 25° gedreht 43 cm auf der Seite, zu der sie zeigen. `src/world/lehrsaalSitzen.test.ts` prüft jeden Platz gegen die Maße der echten Bank.

**Umrisse:** Das Asset `mitschueler` zeigt acht Mitschüler ohne Namen, Klickziel und Skelett: vier in Reihe 1, vier lose verteilt in Reihe 2. `mitschueler/klasse.ts` nennt Platz, Haltung und Blick. Beim Bau setzt sich die unbekannte Person mit derselben Rechnung hin wie im Spiel, ihr Stoff fällt, dann wird sie eingefroren und auf 7.600 Dreiecke gekürzt. Kleidung und Haar sind fast schwarz und nehmen das Licht des Raums an. `rimAt` malt eine schmale blanke Kante auf Scheitel und Schultern: Sie steht silbern im Fensterlicht. Sind die Läden zu, bleibt nur ein schwacher blauer Rest der Nachtluft. Jeder Kopf ist ein eigener `pivot:`, `world3d/lehrsaal/klasse.json` bewegt ihn. Einen weiteren Platz trägst du als Zeile in `CLASS` ein, `row: 2` setzt ihn aufs Podest der zweiten Reihe. Dazu gehören drei Graukästen in `lehrsaal/base.json` und eine Bewegung in `klasse.json`. Reihe 2 lässt in der Standardkamera Audacia, Fides, Salus und Venia frei: Der Klicktest in `kapitel1Pruefung.test.ts` meldet, wer sie verdeckt.

## Kreide und Handschrift

`chalk(kit, name)` in `kit/chalk.ts` sammelt Striche, Kreise, Pfeile, Schraffuren und Schrift, `done()` gibt eine Geometrie für das Material `stein`. Sie liegt gut 1 mm vor der Tafel in einem eigenen `pivot:`, sonst hält die Verdeckung den Schiefer darunter für vergraben. Die Buchstaben stehen in `kit/script.ts`, ein fehlendes Zeichen bricht den Bau ab.

**Neues Tafelbild im Lehrsaal:** eine Funktion in `assets-src/tafel/pictures.ts`, ein Eintrag unter `parts` in `moebel.json` und die Bedingung unter `parts` in `room.json`. Dazu ein Satz für Vita am `hotspot-tafel`: `lehrsaalTafel.test.ts` prüft, dass zitierte Worte wirklich auf der Tafel stehen.

**Kleine Schrift:** Unter 2 cm braucht `write` einen kleineren `step`, sonst werden die Bögen eckig. `narrow` macht die Schrift enger, `slant: 0` stellt sie auf. Fülltext schreibt `scrawl`, unleserlich und mit höchstens zwölf Dreiecken je Buchstabe.

**Zweites Semester** (`tafel/semester2.ts`): Incendiumkunde bis Woche 3, Heilkunde in Woche 5, Plakettenkunde ab Woche 14. In den Alchemie-Techniken ab Woche 6 steht wieder `tafel-techniken` mit demselben Satz. Bekommt ein Zeitpunkt sein eigenes Bild, muss die Bedingung von `tafel-geschichte` ihn ausschließen: Der Leihzettel bleibt gesetzt. Neue Bilder ändern nur den Schlüssel der Lichtdatei, nicht das Licht: `npm run licht -- lehrsaal` muss trotzdem laufen.

**Zeitleiste von Memoria Pulvis** (`tafel/geschichte.ts`, ab Woche 4 bis zu den Noten in Woche 20): Mit dem Lineal und im Maßstab, `yearX(jahr)` gibt den Ort. Leserlich sind nur Jahre, die sie in der Stunde selbst nennt, dazu das Jahr der Handlung. Alles andere bleibt Gekritzel, denn was in den Jahren dazwischen geschah, ist im Kanon offen. Der Test meldet jedes weitere Jahr. Im Rahmen steht der Rest von „TRENDS!“: `headline` ist in beiden Bildern der erste Strich und bekommt denselben Anfang (`HANDS` in `pictures.ts`), darum ist es Strich für Strich dieselbe Schrift.

## Seile zu den Läden

Die drei Seile vom Hebel laufen am Lehrerpult in den Boden (`lehrerpult/lever.ts`). An jedem Fenster kommt eines wieder heraus, läuft über eine Rolle am Fuß des Ständers nach oben und von dort zum Laden (`pulley` in `lehrsaal-fenster-1/window.ts`). Es ist derselbe helle Hanf wie am Hebel, dunkles Seil sieht man vor dem Holz nicht. Es bewegen sich nur der Hebel und die Gewichte.
