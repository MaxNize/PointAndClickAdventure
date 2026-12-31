# Spiel

Wie aus Inhalt, Räumen und Assets das laufende Spiel wird. Der Code liegt in `src/`.

`src/app/startGame.ts` baut Welt, Eingabe und Bildschleife, `src/App3D.tsx` legt die Oberfläche darüber. Der Kern der Engine läuft unverändert, die Darstellung liest seinen Zustand und schickt Befehle.

| Schalter in der Adresse | Werte |
|---|---|
| `quality` | Voreinstellung `niedrig` und `mittel` (beide 1080p), `hoch`, `ultra`. Ohne Angabe gilt, was gespeichert ist, sonst die [Startstufe](grafikstufen.md#startstufe): Hoch mit eigener Grafikkarte, Niedrig bei WebGL2, sonst Mittel |
| `gfx` | einzelne Einstellungen, z. B. `gfx=upscale:native,bloom:0,output:720p,fps:30`, siehe [Grafikstufen](grafikstufen.md#einstellungen). Vergleichsbilder immer mit `gfx=upscale:native` |
| `backend` | `webgpu` (Vorgabe), `webgl` |
| `szene` | Beginnt an einer Szene der Lösungswege, z. B. `?szene=korridor-abend`, nur im Entwicklungsserver ([Hilfen für Tester](handbuch/02-spielen-und-pruefen.md#hilfen-für-tester)) |
| `room`, `flags`, `items` | Startraum in Ruhe mit diesem Stand, z. B. `?room=maschinenraum&flags=maschinenraum.laeuft`. `onEnter` läuft dann nicht |
| `ui=0` | ohne Oberfläche, für Bilder |
| `muster` | nur zum Messen: `aus` nimmt allen Oberflächen das Muster, `aus:ziegel,dielen` nur diesen, `ohne-griffe` rechnet weiter, liest aber kein Rauschen, siehe [Leistung messen](bilder-und-messen.md#leistung-messen) |
| `schatten=immer` | jede Schattenkarte jedes Bild ganz neu statt nur das Bewegte, siehe [Bildkette](hauptpass.md#schatten) |
| `ruhe` | `aus`: jedes Netz rechnet jedes Bild voll. `pruefen`: meldet Werte, die bei ruhenden Netzen stehen geblieben wären, siehe [Hauptpass](hauptpass.md#ruhende-netze) |
| `raster=aus` | ohne das Rauschen gegen Farbstufen, siehe [Bildkette](bildkette.md#rauschen-gegen-farbstufen) |
| `stimmung`, `ruhig=1` | feste Bildstimmung und „Bewegung verringern“, siehe [Effekte der Engine](effekte.md#schalter-in-der-adresse) |
| `effects` | `0` schaltet alle Effekte aus, `sparks,steam` zeigt nur diese |
| `figuren` | `dunkel`, `farbig`: geht vor der gespeicherten Wahl |
| `leistung` | `1` zeigt das Performance-Overlay, `0` nicht: geht vor der gespeicherten Wahl |
| `physics=0` | Zahnräder in der Glaskugel und Kette stehen still |
| `figur=lio` oder `vita` | wen man spielt, geht vor der letzten Wahl vom Titel und wird nicht gespeichert. Mit einem Spielstand gilt dessen Figur. Ab „Eintreten“ steht die Figur fest |
| `title=0` | ohne Titel, das Kapitel beginnt sofort. Mit `room` und `ui=0` gibt es nie einen Titel. Mit `title=0`, `ui=0`, `room`, `flags` oder `items` liest und schreibt das Spiel keinen [Spielstand](vertrag/spielstand.md) |

Taste `G` öffnet das Grafikmenü (`src/ui/grafik`), auch im Titel. Was dort steht, wirkt sofort und bleibt nach dem Neuladen, nur „Figurenmodelle“ gilt erst ab dem nächsten Start, siehe [Grafikstufen](grafikstufen.md#grafikmenü).

Taste `L` zeigt oben links FPS, Frametime, CPU- und GPU-Zeit (`src/ui/leistung`), siehe [Bildkette](bildkette.md#performance-overlay).

Taste `M` schaltet allen Ton stumm. Lautstärke und Musik stehen hinter dem Knopf mit dem Lautsprecher (`src/ui/toolbar`).

Taste `V` schiebt die Zeichnung des Originals über den Raum. Das geht, solange niemand spricht und keine Szene läuft.

Taste `R` oder der Knopf neben dem Inventar schlägt das Rezeptbuch auf (`src/engine/render/RecipeBook` im Hauptordner, eingekleidet von `src/ui/styles/book.css`). Knopf und Taste gibt es erst mit dem ersten freigeschalteten [Rezept](../../docs/architektur/asset-vertrag/gegenstand.md#rezept). Solange das Buch offen ist, steht die Uhr des Kerns (`host.hold("rezeptbuch")`). Beim allerersten Rezept öffnet es sich von selbst, sobald kein Skript mehr läuft: Eine Übergabe, die danach noch zu sehen sein soll, braucht im Skript ein `wait` hinter dem `setFlag`. Was im Buch entsteht, zeigt der Raum erst einen Atemzug nach dem Zuklappen (`src/app/afterBook.ts`): Die Antriebe an `hasItem` warten so lange, das Inventar nicht.

**Buch vor der Kamera** (`src/ui/book/`): Sobald die Grafik es übersetzt hat, zeigt das Spiel statt der Doppelseite das Buch aus dem Raum. Hält gerade jemand `rezeptbuch` in den Händen, steigt es von dort auf und kehrt dorthin zurück, sonst kommt es von unten. Zum ersten Mal dauert das 2,2 s, danach 0,5 s, jede Taste kürzt ab. Die Doppelseite liegt unsichtbar darüber und trägt weiter Knöpfe, Fokus und Vorlesetext. Ihre Orte rechnet `fit.ts` auf die geneigten Seiten um.

- **Nichts doppelt:** Die Seiten werden von der gesetzten Doppelseite abgelesen (`ink/read.ts`): Umbruch, Schrift, Farben und Papier. Wer `layout.ts` oder `recipeBook.css` ändert, ändert beide Fassungen.
- **Gefäß:** entsteht aus dem Umriss des 3D-Modells von `result` (`ink/vessel.ts`). Ein neues Rezept braucht keine Zeichnung. Ohne Modell bleibt der gezeichnete Kolben.
- **Herstellen:** Die Feder hakt die Zutaten ab, im Gefäß steigt der Trank, der Bestand wird überschrieben, zusammen 1,3 s (`ink/read.ts`, `CRAFT`). Es ist dasselbe Blatt: Die neue Tinte liegt mit eigenen Zeiten über der alten (`pageMaterial.ts`, `before`). Mit „Bewegung verringern“ steht das Ergebnis gleich da. Haken bleiben, bis man umblättert oder schließt.
- **Klänge:** `sounds.ts` nennt je Bewegung, was wann klingt, die Bausteine stehen in `src/features/sound/blocks/buch.ts`. Abkürzen beendet auch den Klang.
- **Im Bild bleiben:** Solange Deckel und Blätter stehen, hält das Buch Abstand und legt sich erst danach hin (`motion.ts`, `lies`). `view.test.ts` prüft es über den ganzen Ablauf.
- **Uhr:** Sie steht, bis das Buch ganz weg ist, nicht nur, bis man es schließt. Alle Bewegungen im Buch zählen Bilder und hängen nicht an ihr.
- **Doppelseite springt ein,** solange die Grafik nicht bereit ist, in schmalen Fenstern (eine Seite) und unter 640 Bildpunkten Höhe. Passt das Fenster wieder, liegt das Buch gleich aufgeschlagen da.
- **Vorbereiten:** `warm.ts` lädt und übersetzt in ruhigen Augenblicken (`src/ui/items/calm.ts`), jeder Schritt in einem eigenen Bild. Die Schicht hängt von Anfang an in der Bildkette. Ein Inhalt ohne Rezepte lädt nichts davon.
- **Speicher:** Bild und Seiten gibt das Zuklappen frei. Übersetzte Programme bleiben.

Feste Ansichten für `npm run shot -- --scene game`: `standard`, `links`, `mitte`, `rechts`, `tuer` (die erste Tür), `tuer-<raum>` (die Tür dorthin), abgeleitet aus Größe und Standardkamera des Raums (`src/app/views.ts`), dazu frei `"x,y,z>x,y,z@fov"` in Metern des Raums.

**Assets erscheinen einzeln.** Liegt `assets-out/<asset>.glb`, steht es in der Szene, sonst sein Graukasten samt Zuständen (`src/world/greyParts.ts`). Der Entwicklungsserver lädt neu, wenn eine GLB dazukommt. Ohne Klickkörper für jeden Hotspot oder wenn sie nicht lädt, meldet die Konsole einen Fehler, `shot` und `e2e` werden rot. Jede `tuer-*` braucht zusätzlich `pivot:tuerblatt` in der Angel (x = −0,55 bei negativem `leaf`, sonst +0,55), die Türfahrt dreht ihn um y bis `leaf`. `tuer-galerie` steht offen und braucht stattdessen `pivot:schleier`.

**Hier docken die Teile an:**

| Teil | Datei | bekommt |
|---|---|---|
| Räume aufnehmen und freigeben | `src/world/stage.ts`, `add` und `remove` | baut einen Raum auf (`roomBuild.ts`), stellt seine Türen (`betweenRooms.ts`), gibt alles wieder her (`freeRoom.ts`), auch wenn der Aufbau mittendrin scheitert. Wann ein Raum kommt und geht: [raeume.md](raeume.md) |
| Raumplätze | `src/world/seats.ts` | Lampen und Materialien gehören einem Platz, er bleibt für den nächsten Raum stehen. `spare` legt einen im Voraus an |
| GLB je Raum | `src/world/assetStore.ts` | zählt, welche Räume eine GLB brauchen, der letzte gibt sie her. Gezählt wird je Aufruf von `want`: Bricht das Vorladen ab, lädt weiter, worauf ein anderer Raum oder das Betreten desselben Raums wartet. Das Spiel lädt noch alles am Anfang (`loadBuilt`) |
| Raum verlassen | `src/world/roomExit.ts`, `leave` | hält erst die Programme des Platzes fest (`src/render/keepPrograms.ts`), dann geht der Raum. Kommt er wieder, baut er nichts neu. Nach einem Grafikwechsel mit neuem Durchgang gibt `keeper.clear()` die alten Aufbauten her. Ein Raum ohne Lichtdatei bringt eigene Lampen mit und nimmt sie samt Schattenkarten wieder mit: Er baut beim Wiederkommen seine Shader neu auf, aber keine Programme. `npm run check -- raumplätze` geht mit allen Paketen, Figuren und Dateien drei Runden durch Räume beider Spiele und zählt auf der Grafikkarte, dazu Zuhörer, Dauerklänge und Rechenfäden |
| Materialien | `src/world/seats.ts`, `prepare` | setzt je Platz eine eigene Bibliothek ein und ersetzt `mat:<name>` der GLB |
| Figuren | `assets-src/<id>`, `world3d/figuren/<id>.json` | mehr nicht: Gibt es GLB und Angaben, ersetzt die Figur überall ihren Graukasten, siehe [docs/figuren-bauen.md](figuren-bauen.md), „Im Spiel“ |
| Licht | `src/features/light` | je Raum nur Werte (`RoomLight`), siehe Kopf von `index.ts`. Figuren, Türen und Gegenstände (`shared`) haben feste Lichtplätze in Weltachsen, ein Raumwechsel blendet deren Werte über. `stage.setLights` baut Programme neu, also nur beim Laden |
| Nasser Boden | `src/features/wet` | füllt die Nässekarte aus Flags, `footPlanted` und dem Mopp einer Figur, siehe [Nasser Boden](vertrag/effekte.md#nasser-boden) |
| Effekte | `src/features/effects` | siehe [Effekte](partikel-physik-klang.md) |
| Physik | `src/features/physics` | siehe [Physik](partikel-physik-klang.md) |
| Klang | `src/features/sound` | `events`: `phaseHit`, `footstep`, `interactionStarted`, `transit`. An und aus: `stage.active.drives.isOn("emitters", "funken")` |
| Regie | `src/features/director`, `src/world/transit.ts` | läuft nach der Folgekamera und darf `ctx.camera` überschreiben, schreibt `ctx.view` |
| Bildstimmung | `src/features/mood` | mischt Raum, Regeln und Antriebe, siehe [docs/effekte.md](effekte.md) |
| Oberfläche | `src/ui`, `src/features/compare` | `src/ui` folgt den Klickregeln der Engine, Prüfschritt `klickregeln` |

Ein Teil exportiert aus `src/features/<name>/index.ts` eine Funktion `Feature` (`src/world/context.ts`) als Vorgabe. `update({ dt, time })` läuft in jedem Bild, auch während der Türfahrt. Alle Teile starten vor dem ersten sichtbaren Bild und bekommen dabei `update` mit `dt` 0. Vor dem Titelbild entstehen nur die Programme des Startraums, die der übrigen Räume danach in kleinen Portionen (`src/world/warmup.ts`), auf Wunsch zuerst der hinter der angeklickten Tür. Zeichne deshalb beim Start nichts und füge später keine Lampen hinzu. `ctx.host.hold("grund")` hält die Uhr des Kerns an und sperrt Eingaben, bis die Rückgabe gerufen wird.

**Je Raum:** Was an den Netzen und Knoten eines Raums hängt, baut ein Teil in `room(room)` auf und gibt es in dessen `dispose` wieder her, samt Zuhörern, Stimmen und Material. `room` läuft einmal je Raum, sobald er steht, und wieder, wenn er zurückkommt. Außerhalb davon merkt sich kein Teil einen Raum: Lage und Maße gibt `ctx.stage.plan(id)`, auch wenn der Raum gerade nicht steht. Scheitert ein Teil an einem Raum, der beim Start steht, bricht der Start mit einer Fehlermeldung ab. Kommt der Raum erst später, läuft er ohne diesen Teil (beides `feature.room-failed`). Was der Aufbau bis zum Fehler hinterlassen hat, nimmt `undoable` zurück (`src/world/undoable.ts`).

**Lio oder Vita:** Gewählt wird auf dem Titelschild (`src/ui/title/PlayerChoice.tsx`), gemerkt in `src/app/playerStore.ts`. Der Wechsel wirkt sofort, noch hinter dem Titel: `dressPlayer.ts` ruft `runtime.replaceContent` mit der Fassung aus `spielfigur3d/` und `actors.setPlayer`. Beide Körper stehen von Anfang an unter derselben Gruppe `ctx.actor("player").root` und wärmen gemeinsam vor, mit dem Kapitel verlässt der nicht gewählte die Szene. Deshalb stockt nichts, und Regie, Klang und Türfahrt merken nichts. Neue Szenen fragen nach `PLAYER`, nie nach `lio`. `stage.rooms[].def` bleibt Lios Fassung mit Vita als Gast, Texte und Figuren kommen aus `runtime.content`. Klicktest mit ihr: `npm run e2e -- --only haupt --figur vita`.

**Titel und Übergang:** Ein Spiel darf einen eigenen Titel mitbringen (`Title` in `src/world/gameExtras.ts`), das Hauptspiel zeigt dort sein [Hauptmenü](hauptmenue.md). Er bekommt den Ton des Spiels als `sound` (Lautstärke, Musik, stumm), sobald die Welt steht, vor `ready`. Solange ein Titel deckt, zeichnet die Engine nicht, und die Räume sind still (`src/app/behindTitle.ts`). Der Titel der Demo (`src/ui/title`) zeigt den Ladestand, das Kapitel beginnt nach „Eintreten“. Ohne Zutun schwingen dann die Türen auf. Die Regie ersetzt den Übergang über `src/ui/title/gate.ts`. Der Kern steht, bis das Versprechen erfüllt ist:

```ts
const undo = titleGate.openWith(async (title) => { zeigeSvg(); title.clear(); await auffaltung(); });
```

**Grafikkarte weg:** Reißt die Verbindung ab, meldet `src/render/deviceLoss.ts` es allen, die zuhören. Die Bildschleife (`src/app/frameLoop.ts`) hält an, der Klang verstummt, und `src/ui/loss` legt ein Fenster mit „Neu laden“ über alles, auch beim Laden und im Titel. Figurenraum, Betrachter und Probeszene hängen dasselbe Fenster über `src/ui/loss/standalone.tsx` ein. Beim Verlassen der Seite bleibt es zu. Gibt es einen [Spielstand](vertrag/spielstand.md), sagt das Fenster, dass es dort weitergeht, und bietet daneben „Neues Spiel“ an. Sonst beginnt das Spiel von vorn. `npm run e2e:verlust` beendet dafür den Grafikprozess seines Browsers in WebGPU und WebGL2, mit `-- --spiel hauptspiel` im Hauptspiel.

**Aussehen:** `src/ui/styles` kleidet die Teile der Engine über `.game3d …` ein, die Engine bleibt unberührt. Farben und Maße stehen in `theme.css`, die Maße und was Seiten ohne Spiel davon brauchen in `tokens.css`: `--u` ist ein Bildpunkt bei 1920 × 1080, Schrift hat immer eine Untergrenze (`max(16px, …)`). Zeichen für Menü und Mauszeiger kommen aus `src/ui/icons.ts`.

**Zeiger und Saum:** `src/ui/hover` tastet höchstens einmal je Bild und entscheidet in `aim.ts`, was Zeiger und Schild sagen. Der Saum (`src/render/highlight.ts`) zeichnet nur die Teile des Ziels als Maske, die Ausgabe der Bildkette liest sie im Rechteck des Ziels. Zu einem Klickkörper gehört, was im selben Asset in seinem Kasten liegt, auch wenn es ein Teil eines größeren Meshes ist. Assets brauchen dafür nichts Eigenes. Bei Figuren und Gegenständen gilt das ganze Modell.

**Drehende Gegenstände:** `src/ui/items/studio.ts` legt neben jedes Bildchen der Engine (`svg[data-icon]`: Fach, Hand, Auswahl) eine kleine Leinwand. Der Renderer des Spiels zeichnet alle Gegenstände der Tasche in einem Durchgang, höchstens 30-mal je Sekunde, und liest das kleine Bild aus. Licht und Spiegelung stehen in `showcase.ts`. Was beim Laden schon in der Tasche liegt oder am Anfang eines Kapitels gleich hineinkommt, bereitet `bag.ts` neben dem Startraum vor, noch vor dem Titel: So steht jedes Bildchen im ersten Bild. Steht der Startraum, wartet der Titel darauf höchstens 5 s, dann füllt sich der Rest im Spiel nach. Alles andere holt `fill.ts`, jeden Gegenstand, sobald seine Datei da ist. Das geschieht in Portionen, sobald der Titel drei Sekunden ruhig steht, sonst gleich nach der Auffaltung (`calm.ts`). Die Reihenfolge steht in `order.ts`: Tasche vor Rest, Bildchen vor Nahansicht. Kommt in dieser Zeit ein Gegenstand dazu, ist er als Nächster dran. Bis dahin steht im Fach die Zeichnung oder, wenn es keine gibt, ein matter Messingring (`src/content/standInSvg.ts`). So lange warten auch die übrigen Säle. `part:halter` ist dort ausgeblendet. Lädt eine GLB beim Start nicht, gibt es im Spiel einen zweiten Versuch. Scheitert auch der, bleibt nur dieser Gegenstand bei Zeichnung oder Ring.

**Splitter:** Ihr Feld oben rechts (`src/ui/shards`, FA-G-16) ist eine kleine Vitrine. Bis zu drei Splitter stehen hintereinander, die Zahl gilt immer. Kommt einer dazu, sinkt er durch den Bogen, geht einer, steigt er hinaus, mit „Bewegung verringern“ blendet er nur. Der Kern ist da schon weiter: `shardView.ts` zieht nach und wartet, solange eine Szene die Oberfläche ausblendet. Schein und Schale stehen still, kein Pulsieren und kein Wippen. Ändert sich eine Zeit in `shards.css`, gehört sie auch in `MOVE_MS`, ein Test vergleicht beide.

**Brett** (FA-E-68): Papierstreifen in einer Holzablage (`src/engine/render/Board` im Hauptordner, eingekleidet von `src/ui/styles/board.css`). Plätze mit `at` liegen am Klickkörper und folgen der Kamera (`src/ui/boardSpots.ts`). Bedienung und Regeln: [Vertrag](../../docs/architektur/asset-vertrag/brett.md).

**Epilog** (FA-E-79): Schattenbilder an der Wand (`src/features/director/epilogs/`), darunter der Text mit dem Knopf „Weiter“ (`src/engine/render/Epilog` im Hauptordner). Ein kurzer Druck geht ein Bild weiter, Gedrückthalten überspringt den Rest (`src/input/sequence.ts`). Daten und Bedienung: [Schattenbild](vertrag/schattenbild.md).

**Zeitspiele** (FA-E-63, FA-E-64, FA-E-66, FA-E-85): Leiste unten im Bild (`src/engine/render/Timing` im Hauptordner, eingekleidet von `src/ui/styles/timing.css`).

- **Bedienung:** Im Takt schlägt ein Klick ins Bild, die Leertaste oder die Eingabe. Beim Rufen gibt es je Ruf einen Knopf, dazu die Ziffern, oder Pfeile und Eingabe. „Ohne Zeitdruck“ ist immer da, auch während eines Satzes, und leuchtet einmal auf, wenn das Spiel leichter wird. Gewertet wird das Drücken mit `event.timeStamp`, nicht das nächste Bild.
- **Brauen:** „Kleiner“ und „Größer“, das Mausrad oder Pfeil hoch und runter stellen die Flamme, je Druck eine Stufe, das Rad höchstens alle 120 ms. Zutaten gehen mit ihrem Knopf, ihrer Ziffer oder Pfeil links und rechts samt Eingabe hinein. Blass ist, was gerade nichts bewirkt, fast unsichtbar, was schon im Kessel ist oder fehlt. „Zurücktreten“ schließt das Spiel ungelöst. „Ohne Zeitdruck“ lässt den Kessel offen und verschwindet dann. Ein Klick ins Bild tut nichts. Reihenfolge und Namen der Knöpfe kommen aus `tray` und den Gegenständen ([Vertrag](../../docs/architektur/asset-vertrag/brauen.md)).
- **Schlichte Ansicht:** ein Ring, der auf dem Schlag voll ist, oder der Satz aus `seen`, beim Brauen ein Balken mit Hitze und gültigem Bereich samt Satz, dazu die Fehler als Punkte. Zeigt der Raum das Zeitspiel selbst, schaltet `drawn` sie ab. Für Vorleser bleibt der Satz.
- **Unterbrechung:** Pause, verdeckter Tab, Fokusverlust und ein Bild über 250 ms kosten nichts (`pace.ts`). Der Kern bekommt so lange keine Zeit, danach `recueTiming` und höchstens 50 ms. Beim Brauen steht so lange die Hitze, die Runde beginnt nicht neu. Ein Klick in dieser Lücke zählt nicht.
- **Prüfung:** `npm run e2e:zeitspiel` spielt beide Zeitspiele der Demo nur mit der Maus, nur mit Tasten und ohne Zeitdruck, danach einen Kessel aus `e2e/timingBrew.mjs` (`-- --only takt` oder `brauen`: nur einen Teil). `node e2e/kettle.mjs takt` und `… rufen` spielen die beiden am Kessel von Kapitel 1, `node e2e/kesselbrauen.mjs tasten` und `… maus` das Brauen dort.

**Gesperrte Antwort** (FA-E-46): ein Schloss statt der Nummer, der Satz bleibt lesbar, ein Grund steht nie da. Pfeiltasten und Vorlesehilfe erreichen sie.

**Vorwärmen:** Chromium übersetzt für Verläufe und Formen in CSS und SVG eigene Programme, beim ersten Auftauchen stand dafür das Bild bis zu 700 ms. `src/ui/warmUp.ts` stellt Fach, Menü, Tontafel, Schild und Vergleich deshalb einmal unsichtbar auf, Element für Element, noch beim Laden, während die Grafik den Startraum übersetzt. Danach trägt `<html>` das Attribut `data-warm-surface`, mit den Gegenständen auch `data-warm`. Die übrigen Säle übersetzen erst nach den Gegenständen (`warmup.after`), nur einer, vor dessen Tür schon jemand steht, wartet nicht. Wer ein Teil der Oberfläche mit neuen Verläufen baut, trägt es dort ein. Die Szene `erster-gegenstand` in `npm run e2e:oberflaeche` wird rot, wenn beim ersten Gegenstand noch ein Verlauf übersetzt wird.

**„Eintreten“ reagiert sofort:** Was der Klick braucht, steht vorher bereit: Papiermodell samt erstem Bild (`director/unfold`), Mischpult und Tonausgang (`features/sound`, stumm bis zum ersten Klick). Neue Arbeit gehört nicht in den Klick und nicht in die ersten drei Sekunden des Titels. `npm run e2e:laden` misst beides.

**Ansehen:** Schickt jemand `inspect`, öffnet `ItemView.tsx` den Gegenstand groß. Der Satz kommt weiter aus dem Kern. Das Modell liegt als Schicht in der Bildkette (`closeUp.ts`, `pipeline.addOverlay`), nicht auf einer eigenen Leinwand.

**Vergleich:** `src/features/compare` folgt `settings.compare` (Anteil der Zeichnung, 0 ist zu). Offen steht die Uhr des Kerns, und die Kamera gleitet auf die Standardansicht. Die Zeichnung bauen die Teile der Engine aus `demo`: Tiefe, Ebenen und Gegenstände aus dem Original, Bedingungen und Flags aus dem laufenden Spiel. Figuren stehen, wo die Standardkamera ihre Füße zeigt, in der Größe der Zeichnung. `npm run e2e:oberflaeche -- --only vergleich-galerie` prüft einen Raum.

**Tastatur:** `TargetList.tsx` legt für jedes Ziel und jeden Gegenstand einen unsichtbaren Knopf an. Er löst dieselben Mausereignisse aus, die Klickregeln gelten also unverändert. Die Tasten stehen im Spiel unter H.

**Klickregeln:** `npm run check -- klickregeln` hängt im Browser die Oberfläche der Engine und die eigene nacheinander ein, schickt beiden dieselben Mausereignisse und vergleicht nach jedem Schritt Befehle, Menü, Hand, Sprechblase und Spielstand. Neue Lagen kommen in `CASES` in `e2e/rules.tsx`.

**Klicktest:** `npm run e2e` (rund 2,5 Minuten) spielt Hauptweg und Nebenweg, `--only haupt|neben` nur einen. `--shots <ordner>` speichert ein Bild je Station. `--von 14 --bis 25` spielt nur diese Schritte (ab 1), `--raum werkstatt` nur die in diesem Raum, je Besuch auf einer eigenen Seite. Den Spielstand davor rechnet der Kern aus (`tools/content3d/sections.mjs`), am Ende muss der Stand im Browser dazu passen. `--query "quality=niedrig&backend=webgl"` spielt mit WebGL2. Er liest nur, wo ein Ziel im Bild liegt, alles andere sind echte Klicks. Rot bei Konsolenfehlern, verfehlten Zielen, unerwarteten Fehlerereignissen und wenn die Grafik während einer Türfahrt Programme neu baut (dann stockt das Bild).
