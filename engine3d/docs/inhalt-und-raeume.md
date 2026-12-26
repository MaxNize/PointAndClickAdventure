# Inhalt und Räume

Woraus das Spiel besteht: `content3d/` sagt, was es gibt und was geschieht, `world3d/`, wie es in 3D aussieht und sich bewegt.

## Welches Spiel

`tools/lib/games.mjs` nennt alle Spiele mit ihren Ordnern. Die Umgebungsvariable `GAME` wählt eines, ohne sie läuft die Demo. `npm run spiel -- <name>` setzt sie und startet Vite, das geht in jeder Konsole. `CONTENT_DIR` und `WORLD_DIR` zeigen für Tests auf andere Ordner und gehen vor. Für den Browser müssen sie unter `engine3d/` liegen.

- **`kapitel1` ist ein vorläufiges drittes Spiel** (`draft: true`) und liegt als Schicht über dem Hauptspiel: acht eigene Räume, bis auf den Lehrsaal noch grau (Lehrgang, Lehrsaal, Platz am Incendium, Professorenzimmer, Bibliothek, Magazin, Festsaal, Tore) mit der ersten Vorlesung, dem Gebet am Incendium, der Suche nach dem Professor, einer kurzen zweiten Vorlesung, dem Botengang im Festsaal, Prüfung und Noten am Ende des Semesters und dem Abschied an den Toren, zum Prüfen von Größe, Wegen, Kamera und Tempo. Start mit `npm run spiel -- kapitel1`. Seine Namenslampen stehen in `assets-src/festsaal-lampen/plan.ts`: Jede ist im Modell ein eigenes Teil `part:lampe-<id>`. Es läuft nur im Entwicklungs-Server, `vite build` bricht mit `game.draft` ab. Die Räume ziehen später in das Hauptspiel um, dann entfällt die Zeile.
- **`over`** legt ein Spiel als Schicht über ein anderes: Es lädt dessen Räume mit und ergänzt sie ab einem Flag. Heute benutzt es `kapitel1` über `hauptspiel`. Zusammengeführt wird mit demselben Code (`src/world/layer.ts`, `layerWorld.ts`), in Node in `loadGame`, im Browser in `src/app/gameFiles.ts` und `src/world/worldFiles.ts`. `own` nennt in Node die Räume, die dem Spiel selbst gehören, `layer` das Flag und den Anfang der Schicht. `?room=<raum>` und der Rundgang `szenengrenze` beginnen einen Raum mit diesem Anfang samt Flag, sonst zeigten sie den Prolog. Nach einer Änderung an `schicht.json` startet man Vite neu. Regeln: [Vertrag](vertrag/schicht.md). Ein Baugerüst: Mit dem Umzug des Kapitels ins Hauptspiel entfällt es.
- Der Code dahinter kennt nur ein Spiel: Alle Schlüssel heißen `content/…` und `world3d/…`, egal aus welchem Ordner. Im Browser sorgen dafür `browserContent.ts` im Kern und `src/world/worldFiles.ts`, in Node `readContent.mjs` und `tools/world3d/readWorld.mjs`.
- **Zeichnungen sind freiwillig.** Der Kern verlangt zu Raum, Figur, Gegenstand und Deko ein SVG. `withStandIns` (`src/content/standInSvg.ts`) ergänzt fehlende im Speicher, bevor er prüft. Bei einer Figur ohne `character.svg` darf auch `views` in `animations.json` leer sein. Eine vorhandene Zeichnung bleibt stehen und wird voll geprüft. Den Vergleich mit der Zeichnung (Knopf, Taste `V`, Zeile in der Hilfe) gibt es nur, wenn ein Raum des Spiels eine eigene `room.svg` hat (`hasDrawings` ebenda).
- **Namen in der Oberfläche** stehen in `games.mjs`: `title` auf dem Titelbild, `page` im Browser-Tab (sonst „<title> in 3D“) und `help` über der Hilfe (sonst „Hilfe“). Den Tab-Titel setzt `vite.config.ts` schon in die ausgelieferte Seite.
- `src/world/stock.ts` legt fest, was alle Spiele gemeinsam haben: `world3d/figuren`, `figurenlook` und `effekte`. Eine gleichnamige Datei im Ordner des Spiels ersetzt die ganze Datei.
- **Eigener Code eines Spiels** steht in einer Datei, die `extras` in `games.mjs` nennt, und kommt über `@game` herein (Typ `GameExtras` in `src/world/gameExtras.ts`): Spielfiguren zur Wahl, ein Satz auf dem Titel, ein eigener Titel, die [Eröffnung](kamera.md#eigene-eröffnung), eigene [Kameraszenen](kamera.md#eigene-kamerafahrten-auffaltung-reparatur-hochfahren-theaterstück-finale). Alles ist freiwillig. Für die Demo ist es `src/demo/index.ts`, für das Hauptspiel `src/hauptspiel/index.ts`, für Kapitel 1 `src/kapitel1/index.ts`: nur, was die Räume des Prologs brauchen. Ohne ihn beginnt das Spiel mit `player` aus `game.json`, und die Türen des Titels schwingen auf. Zeigt `CONTENT_DIR` oder `WORLD_DIR` woanders hin, entfällt er.
- **Licht:** Eigene Lichtwerte hat jeder Raum mit `look` (`src/features/light/rooms.ts`), seine Lampen stehen in `lights.json`. Geladen werden nur die Lichtdateien dieser Räume, nicht die der anderen Spiele.
- `npm run e2e:start` startet das Testspiel `e2e/fixtures/graukasten` im Browser über den Titel und löst es mit Mausklicks, mit `-- --testspiel szenen` das Testspiel mit Szenen (`e2e/fixtures/szenen`), mit `-- --spiel hauptspiel` das Hauptspiel. Rot auch, wenn es Licht fremder Räume lädt oder eine gebaute Lichtdatei seiner eigenen Räume nicht.
- `loadGame({ content, world })` (`src/world/loadGame.ts`) liest in Node ein ganzes Spiel samt Fehlern. Die Tests der Demo bekommen es über `testWorld.ts`.
- **Prüfen:** `npm run check -- inhalt` lässt den Kern jedes Spiel neben der Demo prüfen und spielt `walkthrough.json` durch. Fehlt der Lösungsweg noch, ist das eine Warnung. Eigene Dateien in `figuren/` und `figurenlook/` prüft er gegen dasselbe Schema wie den Vorrat, eigene in `effekte/` der Schritt `room3d`. `room3d`, `licht` und `schaerfe` laufen über alle Spiele, `figuren` über den Vorrat. Der Schritt `assets` nennt die Dreiecke je Raum für alle Spiele.
- **Wege durch Kapitel 1:** Der Lösungsweg zeigt nur einen Weg. Jeden weiteren (andere Antwort, falsch gelöst, abgekürzt) beschreibt eine Datei `kapitel1/wege/<name>.json`: `steps` wie in `walkthrough.json`, `expect` nennt, was danach gilt (`flags`, `items`, `without` für Flags oder Gegenstände, die es nicht geben darf, `ended`). Mit `from` (`room`, `player`, `flags`, `inventory` wie im Spielstand) beginnt der Weg mitten im Kapitel, `onEnter` läuft dann nicht. Unter `flags` steht dann immer `kapitel1.begonnen`, sonst gälten in den Räumen des Prologs dessen Einträge. `src/world/kapitel1Wege.test.ts` findet neue Dateien von selbst und spielt sie ohne Browser (`tools/lib/ways.mjs`, FA-E-50). Fehler: `way.invalid`, `way.from-invalid`, `way.step-invalid`, `way.step-stuck`, `way.unexpected`.
- **Licht im Magazin:** Vita trägt den Leuchtstein selbst. Er steht als Übergabe ohne Nehmer unter `gives` in `kapitel1/world3d/magazin/szenen.json`, daran hängen zwei Lampen mit `carried` ([Getragenes Licht](vertrag/licht.md#getragenes-licht)). Wie hell er ist, sagt die Zahl der falschen Regale (`k1.r04.regal-…`): Sie wählt mit `atLeast` eine Bildstimmung in `effekte.json`, nach dem dritten geht er aus. Beim Betreten ist er wieder voll.
- **Anfang von Kapitel 1:** Der Startraum setzt zuerst den Endstand des Prologs aus `kapitel1/schicht.json`. Danach räumt die Sequenz `kapitel1-beginn` auf: Sie löscht `prolog.ende` (sonst schweigt das Zimmer), `tag.abend` und `zimmer.lampe-aus`, setzt `zeit.s1w1` und gibt den Splitter, falls er fehlt (Spielstände aus einem Prolog, der ihn noch nicht gab). Ändert sich das Ende des Prologs, wird der Test zu FA-E-54 rot, dann zieht `schicht.json` nach.
- **Zeit in Kapitel 1:** `zeit.*` nennt Semester und Woche, `tag.abend` die Stunde. Licht, Stimmung und Klang der Prologräume hängen an `tag.abend` und `zimmer.lampe-aus`. Jede Sequenz, die eine neue Zeit setzt, setzt oder löscht deshalb auch `tag.abend` und löscht `zimmer.lampe-aus`. Neue Zeiten stehen mit ihrer Stunde in `HOURS` in `kapitel1Wege.test.ts`. Welche Klänge und Stimmungen je Raum laufen, hält `kapitel1Signale.test.ts` fest.
- **Treppe und Jahreszeit im Lehrgang:** `hotspot-treppe` führt zu allen Räumen ohne eigene Tür dorthin. Ein weiteres Ziel ist ein Zweig `{ "type": "if", "cond": …, "then": [{ "type": "changeRoom", … }], "else": [bisherige Liste] }` um `exit.else` in `kapitel1/content/rooms/lehrgang/room.json`, dazu ein Eintrag unter `passages` in dessen `base.json`. Zurück kommt man am Spawn `von-treppe` an. Setzt eine Sequenz eine neue Woche `zeit.…`, bekommt sie ihre Jahreszeit im Fenster: unter `parts` (`jahr-…`) und in der Tabelle in `src/world/lehrgang.test.ts`. Den dunklen Himmel zeigt `fenster-abend`. Was nur zu einer Tageszeit gehört, ist ein eigener Teil: `herbst-tag`, `herbst-abend` (dunkles Laub), `schnee-tag` (Licht auf dem Boden). Woche 20 hat zwei Tageszeiten: Zu den Noten ist es Mittag, ab `k1.w20.abend` dunkel.
- **Zimmer und Korridor in Kapitel 1:** Beide kommen aus dem Prolog, `kapitel1/content/rooms/{zimmer,korridor}/room.json` ergänzt sie. Hinauf geht es über `hotspot-treppe` im Lehrgang, im Korridor steht das Geländer der Treppe als Beigabe. Ein Abend im Zimmer ist ein Gespräch mit Regina, danach eine Sequenz, die dunkel endet, und erst dann `changeRoom`. Der nächste Raum beginnt ebenfalls dunkel. Abends führt keine Tür hinaus. Die neue Woche setzt der Lehrgang in `onEnter`, weil sein Fenster die Jahreszeit zeigt.
- **Figuren:** `npm run spiel:figuren -- <spiel> [figur …]` kopiert `character.json` und `animations.json` aus `assets-src/<id>/inhalt/`, bei Figuren ohne diesen Ordner aus `content3d/characters/<id>/` (Vita). Ohne Figuren zieht der Befehl alle nach, die das Spiel schon hat. Der Schritt `inhalt` vergleicht Kopie und Quelle. Eine Figur ohne Quelle pflegt das Spiel selbst.
- Der Schlüssel des gebackenen Lichts enthält den Ordner des Spiels nicht. Zieht er um, bleibt das Licht gültig.

## Inhalt (`content3d/`)

`content3d/` ist der Engine-Inhalt der 3D-Fassung und wird vollständig erzeugt, aber eingecheckt. **Nie von Hand ändern**, der Test `derive` wird sonst rot. Quellen:

- `demo`: das Original.
- `tools/content3d/overlay.json`: jede Abweichung in Text und Logik. `alt` muss wörtlich zum Original passen. Unter `hotspotsNeu` stehen Klickziele, die es in der Demo nicht gibt, mit ihrem Rechteck in der Zeichnung.
- `tools/content3d/grundriss.json`: jede Geometrie (begehbare Fläche, Standplätze, Kästen, unter `sequenzen` die Gänge der Zwischensequenzen in Dateireihenfolge). Verbindliche Fassung des Grundrisses.
- `tools/content3d/eigene/`: ganze Dateien, die es in der Demo nicht gibt, im selben Aufbau wie `content3d/` (Figur Vita).

**Fassungen (`spielfigur3d/`):** Der Inhalt selbst ist Lios Spiel mit Vita als Gast in der Rotunde. `tools/content3d/variants.mjs` leitet daraus zwei Fassungen ab, je eine Datei mit allen geänderten Inhaltsdateien, ebenfalls eingecheckt und nie von Hand geändert:

- `vita.json`: Man spielt Vita. `ohne-gast.json` streicht sie als Gast, `spielfigur-vita.json` setzt `player` und ihre Texte. `loadGameContent().variants.get("vita")` liefert den fertigen Inhalt für `runtime.replaceContent`.
- `lio-ohne-gast.json`: Lios Spiel ohne Gast. Gilt von selbst, solange `assets-out/vita.glb` fehlt, sonst stünde ein grauer Körper in der Rotunde.

Danach `npm run content3d` und `npm run check -- test`. Die Tests spielen zwei Lösungswege durch: `content3d/walkthrough.json` (der originale) und `tools/content3d/nebenweg.json` (ohne Funkenpulver, Presse zuletzt, kleines Feuerwerk). Sie prüfen auch Randabstände, alle Laufwege die Verdeckung aus der Standardkamera, die Größe jedes Ziels im Bild und ob jede Tür von überall zu sehen ist.

## Räume in 3D (`world3d/`)

Ein Raum ist die Vereinigung aller Dateien in `world3d/<raum>/`. `base.json` hat Rahmen, Asset-Liste und Hotspots. **Wer etwas baut, legt eine eigene Datei daneben** (`presse.json`, `dampfmaschine.json`, `lights.json`, …) und fasst keine fremde an. Neue Dateien werden ohne Codeänderung gefunden. Schema: `src/world/schema.ts`, Prüfung: `npm run check -- room3d`.

```json
{ "schemaVersion": 1,
  "phases": { "werk": { "part": "zahnrad-gross", "rpm": 5, "upSec": 3.5, "downSec": 5 } },
  "motions": {
    "rad-gross": { "type": "spin", "node": "pivot:rad-gross", "rpm": -5, "phase": "werk" },
    "rad-klein": { "type": "geared", "node": "pivot:rad-klein", "from": "rad-gross", "ratio": -2 } },
  "parts": {
    "zahnrad-gross": { "drives": [{ "do": "motion", "motion": "rad-gross" }] },
    "zahnrad-gross-steht": { "drives": [], "pair": "zahnrad-gross" } },
  "hotspots": { "hotspot-hebel-a": { "grip": "anchor:griff-a", "lookAt": "anchor:griff-a" } } }
```

- **`frame`** (nur `base.json`): `position`, `rotationY` in beliebigen Grad und `height`. `outline` ist die konvexe Raumfläche in Einheiten des Grundrisses, `floor` nennt Flächen mit fester Höhe `h` oder Rampen `from`/`to` entlang y. Die erste passende gilt, daneben liegt der Boden auf 0. `frame.toWorld(p)` ohne Höhe steht auf diesem Boden.
- **`cameras.standard`** (nur `base.json`) ist die Standardkamera des Raums. `follow` lässt sie Lio seitlich nachgleiten, mit `ahead` auch in die Tiefe. Dabei bleibt der Blickpunkt stehen, mit `ahead.target` fährt er mit. Rahmen und Standardkamera folgen `grundriss.json` (`rahmen`, `kamera`), ein Test vergleicht beide.
- **`passages`** und **`frame.open`** (nur `base.json`): Wechsel ohne Tür und Räume ohne Decke, siehe [Vertrag](vertrag/wechsel.md#wechsel-ohne-tür). `roomChanges.ts` findet alle Wechsel im Inhalt, `passageChecks.ts` vergleicht sie mit Türen und Einträgen.
- **`annex`** (nur `base.json`) ist ein Anbau, den Lio durch eine Wand betritt, etwa das Innere eines Gemäldes: `{ "bild": { "area": [[…]], "height": 5, "opening": { "from": [620, 0], "to": [1300, 0], "h": [0.22, 3.16] }, "camera": "im-bild", "yaw": 12 } }`. Es bleibt derselbe Raum mit einer begehbaren Fläche, nur Klicks und Kamera rechnen dort anders. `area` ist konvex, liegt außerhalb von `outline` und grenzt an die Wand mit der `opening` (Strecke im Grundriss, Höhen in Metern). Klicks gehen in beide Richtungen nur durch die Öffnung. `camera` nennt eine eigene Ansicht unter `cameras`, sie gilt, solange Lio in `area` steht (`viewAt`). Nur dort darf `ahead.from` negativ sein. `yaw` ist die Drehgrenze in Grad. Fehler: `room3d.annex-area`, `room3d.annex-opening`, `room3d.annex-camera`.
- **`doors`** (nur `base.json`): je Ausgang aus `room.json` ein Eintrag `{ "asset": "tuer-werkstatt", "leaf": -100 }`. Eine Tür ist **ein** Asset, das in beiden Räumen steht, an derselben Stelle der Welt und mit einem Klickkörper je Seite. Vorn (+Z) ist die Seite, in die der Flügel um `leaf` Grad aufschlägt, der Ursprung liegt in der vorderen Wandfläche. `open`: steht immer offen, dann vergeht `pivot:schleier` statt `pivot:tuerblatt`. `side` im vorderen Raum nennt die Seite, auf der die Kamera kommt (1 rechts, −1 links). Lage und Werte folgen `tueren` in `grundriss.json`.
- **Einmal je Schlüssel:** Steht `motions.rad-gross` in zwei Dateien, ist das ein Fehler. Nur Hotspots wachsen feldweise zusammen: `node` nennt `base.json`, `grip`, `lookAt` und `closeup` ergänzt, wer das Asset baut.
- **Drehsinn:** positiv = gegen den Uhrzeigersinn, von vorn (+Z) gesehen, wie in three. Im SVG ist es umgekehrt: Ein Rad mit `rotate: 360` bekommt hier eine negative `rpm`.
- **`phase`** ist ein Schwungrad mit Anlauf und Auslauf, `rpm` immer positiv. Mit `part` läuft es, solange das Teil sichtbar ist. Ohne `part` läuft es, solange ein `motion`-Drive eine seiner Bewegungen antreibt, und immer, wenn es keinen solchen Drive gibt.
- **`spin`** mit `phase` dreht im festen Verhältnis zu ihr (`upSec`, `downSec` entfallen), ohne `phase` hat er ein eigenes Schwungrad. **`geared`** und **`cycle`** rechnen aus demselben Winkel. `t` in `cycle.keys` und `burst.at` ist der Anteil einer Umdrehung (0 bis 1), nicht Sekunden.
- **Ohne Drive immer an:** Bewegungen, Lichter, Effekte und Klänge, die kein Drive nennt, laufen dauernd.
- **`clip`** `{ "do": "clip", "asset": "vorhang", "clip": "auf", "mode": "hold" }` spielt einen Clip der GLB. `hold` läuft beim Einschalten vor, hält das Ende und läuft beim Ausschalten zurück. `loop` läuft durch und beendet die angefangene Runde. `once` läuft je Einschalten einmal. Nach dem Betreten (`snap`) steht sofort das Endbild. Zwei `loop` am selben Knoten (Vogel: `zucken`, `fliegen`) lösen sich ab, `hold` und `once` halten ihre Knoten immer. Abgespielt wird in `src/world/clipPlayer.ts`.
- **`sy`** ist ein Faktor nur für die Höhe, in `pose` und als `channel` von `cycle` (Blinzeln, Wasserbogen).
- **`actors`** `{ "kolben": { "clips": [{ "for": "idle", "clip": "wippen", "when": { "flag": "…" } }] } }`: welchen Clip eine Figur in diesem Raum statt `idle` oder `talk` zeigt. Der erste mit erfülltem `when` gilt. Während einer Zwischensequenz gilt hier zusätzlich das Flag `szene.<id>`, so spielt Kolben nur im Stück (`szene.theaterstueck`) mit großen Gesten. Die Einträge stehen in `figuren.json` des Raums, die Clips liefert die GLB der Figur. Fehlt einer, bleibt es bei `idle` oder `talk`.
- **`water`** und **`firework`** sind Effekte mit eigener `color`. Der Takt eines Feuerwerks kommt aus einer `phase` und `burst.at`.
- **Mehrere Bewegungen am selben Knoten** addieren sich (Stempel: Schiefstand und Hub).
- **Gemeinsame Namen:** Licht, Effekt und Klang heißen wie das Raumteil, zu dem sie gehören (`glut-stark`, `funken`). So passen `{ "do": "emit", "emitter": "funken" }` und `emitters.json` zusammen, ohne Absprache.

**Warnung oder Fehler:** Noch nicht zugeordnete Teile, noch nicht gebaute Assets und Verweise auf Lichter, Effekte, Klänge und Kameras sind Warnungen, mit `CHECK_STRICT=1` Fehler. Alles andere ist sofort ein Fehler. Gibt es `assets-out/<asset>.report.json` mit einer Liste `nodes` voller Knotennamen (`part:rad`), prüft der Schritt jeden genannten Knoten und jeden Clip (`clips`).

**Zur Laufzeit** macht `createRoomDrives(room, def, onHit)` (`src/world/drives.ts`) daraus Zahlen, ohne three:

```ts
drives.sync(runtime.state, { snap: true }); // nach roomEntered: alles steht sofort richtig
drives.sync(runtime.state);                 // nach flagChanged und inventoryChanged: Anlauf, Auslauf, Federn
drives.update(dtSec);                       // je Bild, danach auf die Szene übertragen:
drives.offsets;                             // Knoten → Abweichung von der Ruhelage (m, Bogenmaß)
drives.shown; drives.glow;                  // Knoten → Sichtbarkeit 0…1, Leuchtstärke
drives.clips;                               // { asset, clip, time }: Stelle im Clip in Sekunden, die Länge kommt aus der GLB
drives.isOn("lights", "glut");              // Licht, Effekt, Klang
drives.phase("werk").level;                 // Anteil der vollen Drehzahl, z. B. für Dampf und Klang
```

`onHit` meldet `phaseHit` genau einmal je Umdrehung für `burst.at` und `sounds.*.at`. Der Schlüssel trägt den Abschnitt (`emitters.funken`, `sounds.funken`). Alle Werte sind Formeln über der Zeit und hängen nicht von der Bildrate ab. `flickerAt` und `pulseAt` (`motions.ts`) mit derselben Zeit und `seedOf(name)` halten Licht und Glut im Takt.

**Türen und Fahrten:** `doorBetween(worlds, a, b)` (`src/world/doors.ts`) nennt die Tür zwischen zwei Räumen, `overlapping(worlds, ids)` meldet Räume, die nicht zusammen gezeichnet werden dürfen, weil sie sich in der Welt überlappen. `planTransit` (`transitPath.ts`) rechnet daraus Lios Weg und die Kamerafahrt durch jede Tür in beide Richtungen und weicht den Figuren aus.

Umrechnung zwischen Grundriss und Welt nur über `src/world/roomFrame.ts`. Graukästen neuer Räume stehen unter `grey` in `base.json` (`src/world/greyRoom.ts`, [Vertrag](vertrag/raum.md#graukästen)). Für die fünf Räume der Demo stehen Kästen und Zuordnung Kasten → Asset in `src/world/greybox.ts`. Ursprung und Drehung jedes Assets rechnet `planPlace` daraus, ein Test vergleicht sie mit `base.json`: `room` ist der Raumpunkt (0, 0), alle anderen wie in [assets-bauen.md](assets-bauen.md#regeln-für-die-glb).
