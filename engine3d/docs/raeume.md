# Räume nach Bedarf

Beim Start steht nur der Raum, in dem das Spiel beginnt. Die übrigen lädt es im Hintergrund, die nächsten zuerst. Wer an eine Tür kommt, soll davon nichts merken. In einem neuen Raum ist dafür nichts anzugeben: Türen (`exit`) und `passages` genügen.

## Ablauf

| Zustand | Was geschieht | Wo |
|---|---|---|
| `loading` | GLB und Lichtdatei holen. Die Lichtdatei entpackt ein eigener Rechenfaden | `src/app/roomFiles.ts`, `src/render/baked/lightReader.ts` |
| `building` | Bühne, Figuren und Gegenstände, dann die Pakete unter `src/features` | `src/app/roomWork.ts` |
| `warming` | Programme übersetzen, Schatten zeichnen, Spiegelung aufnehmen, einmal ungesehen durch die volle Bildkette zeichnen | `src/world/warmup.ts`, `src/app/previews.ts` |
| `ready` | Der Raum steht unsichtbar bereit | |

Von einer Figur mit feiner Fassung kommt immer nur eine der beiden Dateien. Lager und Räume kennen sie unter demselben Namen (`src/app/modelFiles.ts`).

Die Reihenfolge führt `src/world/roomHost.ts`. Gearbeitet wird am Ende eines Bildes, höchstens rund 4 ms je Bild und nicht während einer Türfahrt oder der Eröffnung. Wartet jemand vor einer Tür, ruhen alle anderen Räume, und ein Bild darf länger dauern (`src/app/rooms.ts`).

## Welcher Raum wann

`src/world/residency.ts` rechnet das ohne three:

- **Laden:** nach der Zahl der Wechsel vom aktuellen Raum aus, also Nachbarn, dann deren Nachbarn. Unter den Nachbarn kommt der zuletzt besuchte zuerst, danach die hinter offenen Türen: Die Tür ist sichtbar, und ihr `exit.if` gilt. Dasselbe gilt in jedem weiteren Ring. Ändert sich ein Flag oder das Inventar, zählt die Reihenfolge neu. Verschlossene Räume laden auch, nur später. An der Speichergrenze entscheidet die Reihenfolge auch, welche fernen Räume noch hineinpassen.
- **Freigeben:** erst ab 2 GB belegtem Grafikspeicher (`renderer.info.memory.total`). Dann geht, wo man am längsten nicht war.
- **Nie freigegeben** werden der aktuelle Raum, beide Räume einer Fahrt und alle Nachbarn, auch nicht über der Grenze.

`raeume=<n>` in der Adresse erlaubt höchstens `n` Räume, dann gehen auch Nachbarn. Das ist nur für Tests.

## An der Tür

- **Der Raum ist bereit:** Die Fahrt beginnt sofort. Mit [`how`](vertrag/raum.md#türen) an der Tür kommt stattdessen sofort der Schnitt, ebenso nach einer [Abblende](vertrag/szene.md#zeit-und-raumwechsel).
- **Er ist es noch nicht:** Die Figur geht zur Tür, im alten Raum läuft alles weiter, die Uhr des Kerns steht. Nach 1,5 s erscheint „Einen Moment, dahinter wird noch aufgebaut.“ Die Fahrt wird erst geplant, wenn der Raum steht, denn sie weicht seinen Figuren aus. Mit `how` wartet die Figur an der Tür, bis der Schnitt kommt, bei „Bewegung verringern“ bis die Blende beginnt. Der alte Raum bleibt so lange hell, außer [nach einer Abblende](vertrag/szene.md#zeit-und-raumwechsel): Dann bleibt das letzte Bild, meist also Schwarz.
- **Nach einer Abblende** gibt es keine Fahrt, sie liefe im Dunkeln. `darkEnd.ts` erkennt sie am Bild (`view.exposure` höchstens `DARK`) oder, wenn eine Sequenz übersprungen wurde, am letzten Wert ihrer Kurve. Dann nimmt `travel.ts` den Schnitt. Zwischen zwei Räumen ruht das Pult, deshalb gibt `rise.ts` das Bild zurück: Nach dem Schnitt, oder auf der Fahrt, wenn das Bild davor nur gedämpft war, steigt eine Obergrenze der Belichtung in 1,4 s auf 1. Räume ohne Tür (`passages`) berührt das nicht. `darkDoor.test.ts` prüft alle Fälle, auch jede Woche in Kapitel 1, die so beginnt.
- **Vor einer Szene, die dunkel beginnt,** dunkelt die Fahrt in ihren letzten 1,4 s auf deren ersten Wert ab (`dip.ts`). Den Wert nennt der Abspieler (`opens`), wie lange die Kamera noch fährt, steht in `view.rideLeft`. Klickt jemand mitten darin, geht der Rest schneller, springt aber nicht. `brightDoor.test.ts` prüft jede Tür in Prolog und Kapitel 1 mit jeder Szene, die beim Betreten so beginnen kann.
- **Nichts verbindet die Räume** (geladener Spielstand): Blende, je 0,25 s ab und auf.
- **Blende ohne Tür in einen Raum, der noch lädt:** Auch hier bleibt der alte Raum im Bild, nach 1,5 s mit demselben Satz.
- **Zwei Wechsel, bevor der erste Raum steht:** Es geht vom sichtbaren Raum direkt in den letzten, mit einem Schnitt, wenn die erste der beiden Türen `how` nennt. Nennt es nur die zweite, gilt das, solange die beiden Räume keine gemeinsame Tür haben, sonst entscheidet diese.
- **Während einer Fahrt beginnt schon der nächste Wechsel, und dessen Raum lädt noch:** Die Fahrt endet sofort. Die Figur steht, wo sie hinführte, und geht von dort zur nächsten Tür.

## Wenn etwas fehlt

Ein Raum wird immer bereit, denn der Kern steht schon darin. Jede Datei hat drei Versuche. Einer scheitert, wenn 20 s lang nichts mehr ankommt. Langsam darf es sein: Jedes Stück setzt die Frist für alle Dateien zurück, die gerade laden. Danach steht dort der Graukasten oder das Licht rechnet ohne Lichtdatei (`stage.degraded`). Das Spiel sieht nach 5, 20 und 60 s noch einmal nach und baut den Raum neu, sobald ihn niemand sieht. Das gilt auch für den Startraum. Alle Codes: [Fehlercodes im Betrieb](vertrag/fehlercodes-betrieb.md).

## Für Pakete

- `room(room)` darf ein Generator sein (`src/world/context.ts`). Er gibt nach jedem Stück dessen Namen her, dazwischen laufen Bilder. Nötig ist das, sobald der Aufbau länger als ein paar Millisekunden dauert. Für eine Szene der Regie gilt dasselbe (`inRoom` in `src/features/director/scene.ts`). Lange Schleifen teilt `portions` (`src/world/steps.ts`), das Muster dazu ist die Kulisse des Vorplatzes.
- Kein Schritt soll das Bild länger als 50 ms anhalten. Sieh zuerst nach, ob Arbeit doppelt läuft, und teile erst dann. Eine Textur, die sich mehrere Effekte teilen, entsteht mit `preparing` (`src/features/effects/noise.ts`) vor dem ersten Effekt, der sie braucht (`TEXTURES` in `registry.ts`). Große Texturen gehen Schicht für Schicht auf die Grafikkarte (`uploading` in `src/render/baked/mixer.ts`).
- Zwischen zwei Schritten können sich Figuren bewegen. Was von ihrer Haltung abhängt, liest der erste Schritt (Beispiel: `dressActor` in `src/world/dissolveActor.ts`).
- Zwischen zwei Schritten läuft das `update` aller Pakete. Melde dort also nichts halb Fertiges an. `undoableSteps` (`src/world/undoable.ts`) räumt bei Fehler und Abbruch auf.
- Zeichnest du in ein eigenes Ziel, übersetze dafür in `warmed` vor (Beispiel: `src/features/effects/overlay.ts`). Sonst entstehen die Programme beim ersten Zeigen des Raums, und das Bild steht 100 bis 500 ms. Zeichnet es innerhalb der Bildkette, übersetze mit `deeper` (`src/world/warmPass.ts`) auf derselben Ebene, sonst passen die Programme manchmal nicht.
- Übersetze Netz für Netz und prüfe dazwischen, ob gerade eine Fahrt läuft. Was three einmal begonnen hat, hält es nicht mehr an (`src/world/warmup.ts`, `src/ui/items/showcase.ts`). Ein Raum wartet nicht auf jedes Netz einzeln, hat aber höchstens zwölf zugleich offen, und er zeichnet erst, wenn alle fertig sind. Für den Hauptpass nimmt `compile(netz)` aus `src/world/warmPass.ts` nur dieses eine Netz und geht nicht durch die ganze Szene. Die Matrizen seiner Eltern müssen vorher stimmen: Ob sie spiegeln, steckt im Programm.
- **WebGL2 übersetzt zweimal.** ANGLE (Chromium unter Windows) bereitet ein Programm im Hintergrund nur für ein einzelnes Ziel vor. Der Hauptpass schreibt in zwei. Beim ersten Zeichnen übersetzt ANGLE deshalb noch einmal, im Hauptfaden der Grafik, und solange steht jedes Bild, je Programm 0,3 bis 7 s. Weder `compileAsync` noch `KHR_parallel_shader_compile` melden das. Der Startraum zeichnet dort deshalb alles schon hinter dem Ladebild, auch Ausgeblendetes. Weitere Räume bringen je Bild höchstens ein neues Material (`settle` in `src/world/warmPass.ts` und `src/world/warmup.ts`). Ein einzelnes schweres Programm lässt sich nicht teilen und hält das Bild auch dann noch an. WebGPU ist davon nicht betroffen.
- Mittelst du über mehrere Bilder, ruhe, solange `isUnseen()` gilt (`src/render/unseen.ts`). Dann steht ein Raum zum Vorzeigen neben dem sichtbaren in der Szene, und er schiene sonst in den nächsten Bildern durch. Das eigentliche Bild folgt gleich danach unter eigener Bildnummer. `unseen.test.ts` nennt jeden Durchgang, der ruhen muss.
- Was neu in die Szene kommt, bleibt unsichtbar, bis der ganze Raum steht. Sonst zeichnet es das nächste Bild am falschen Ort und übersetzt dafür sofort.
- Wie lange jedes Stück dauert, zeigen die Entwicklerwerkzeuge des Browsers unter „Timings“ (`raum <id>: …`).

## Prüfen

`node e2e/bedarf.mjs` geht durch die Türen und nennt, was das Bild am längsten aufhielt. Mit `--rooms 2` muss bei jeder Tür ein Raum gehen, mit `--unterwegs` beginnt jede Fahrt, während ein anderer Raum gerade übersetzt. Der Lauf ist rot, wenn eine Fahrt etwas übersetzt oder ein Programm erst beim Zeichnen entsteht. Was beim Gehen liegen bliebe, findet `npm run check -- raumplätze`.
