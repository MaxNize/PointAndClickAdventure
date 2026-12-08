# Testraum

Entwicklungsansicht zum Beurteilen von Figuren, Animationen und anderen Assets, erreichbar unter `/?dev=testraum`. Sie steht als FA-DEV-17 bis FA-DEV-24 im [Katalog](../voranalyse/03-anforderungen.md) und ergänzt die Werkzeuge aus dem [Autoren-Workflow](autoren-workflow.md). Wie der ganze Entwicklungsmodus fehlt sie im Produktions-Build (FA-DEV-06).

Der Name meint hier die Ansicht, nicht den Raum `testraum` des Testinhalts unter `e2e/fixtures/content`.

## Wozu

Die Figuren-Vorschau (FA-DEV-15) zeigt jede Animation einzeln als Karte. Ob eine Figur beim Laufen rutscht, ob sie neben anderen Figuren zu groß wirkt oder ob eine Animation im Raum trägt, sieht man dort nicht. Der Testraum stellt Figuren auf eine Bühne, lässt sie laufen und zeigt die Werte dazu.

Bewusst nicht Teil: ein Editor für Keyframes oder Grafik (siehe [Autoren-Workflow](autoren-workflow.md)). Der Testraum zeigt, misst und stimmt Zahlenwerte ab.

## Aufbau

Der Code liegt unter `src/engine/dev/testraum/`. Der Kern (`src/engine/core`) bleibt unverändert.

| Baustein | Aufgabe |
|---|---|
| Setup | Bühne, Spielfigur, gesetzte Assets und Einstellungen der Werkzeuge. Steht in der URL, eine Ansicht lässt sich so weitergeben. |
| Abgeleiteter Inhalt | Aus dem geladenen Inhalt und dem Setup entsteht ein Inhalt mit genau einem Raum, der Bühne `_buehne`, und der gewählten Figur als Spielfigur. Das geht auch ohne `game.json`, ohne Räume und mit Figuren ohne `animations.json`. |
| Laufzeit | Eine eigene Laufzeit des Kerns ohne Spielstand. Ändert sich die Aufstellung, übernimmt das Setup die Posen und eine neue Laufzeit entsteht. Ändern sich nur Definitionen (Hot Reload, Werte), bekommt die Laufzeit den neuen Inhalt. |
| Werkzeuge | Je Werkzeug ein Ordner unter `werkzeuge/`. Ein Werkzeug bringt ein Feld für die Seitenleiste, eine Ebene über der Bühne oder eine eigene Hauptansicht mit. |

Die ID `_buehne` verstößt absichtlich gegen die ID-Regel des [Asset-Vertrags](asset-vertrag/README.md) und kann deshalb mit keinem Raum des Inhalts zusammenfallen.

## Werkzeuge

| Story | Werkzeug | Was es zeigt oder ändert |
|---|---|---|
| FA-DEV-17 | Testraum | Bühne, Figur wählen und wechseln, per Klick laufen |
| FA-DEV-18 | Assets einsetzen | Figuren und Gegenstände setzen, ziehen, entfernen, eine Figur übernehmen, alle zum Größenvergleich aufstellen |
| FA-DEV-19 | Animation auslösen | jede Animation einmal oder in Schleife, Blickrichtung, sprechen |
| FA-DEV-20 | Zeitsteuerung | Pause, Einzelschritt, Tempo 0,1 bis 2 |
| FA-DEV-21 | Hilfslinien | begehbare Fläche, Weg, Fußpunkt, Drehpunkte, dazu Pose, Tiefenskalierung und effektives Tempo |
| FA-DEV-22 | Werte abstimmen | `height`, `speed` und `duration` ändern und in die Inhaltsdatei schreiben |
| FA-DEV-23 | Asset-Galerie | alle Gegenstände, Räume und Figuren je Ansicht |
| FA-DEV-24 | Bühne wählen | Studio oder ein Raum des Inhalts als Bühne |

Jede Story ergänzt hier ihren Abschnitt, sobald sie umgesetzt ist.

## FA-DEV-17: Testraum

`npm run dev` starten, `/?dev=testraum` öffnen. Links wählt das Feld **Figur** die Spielfigur, ein Linksklick auf die Bühne lässt sie laufen. Die neue Figur steht dort, wo die alte stand. Fehlt `animations.json`, steht die Figur ohne Animation und das Feld sagt das. Fehler des Validators zur Figur stehen darunter, alle Inhaltsfehler zum Aufklappen unten, die Statuszeile zeigt das letzte Fehler-Ereignis. Der Kopf verlinkt die Figuren-Vorschau und umgekehrt.

**URL:** `?dev=testraum&figur=<id>&at=<x>,<y>,<blick>&buehne=studio|<raum>&tiefe=<fernY>,<fernSkala>,<nahY>,<nahSkala>&p=c:<figur>@<x>,<y>,<blick>;i:<gegenstand>@…&w.<werkzeug>=<JSON>`. Ohne `figur` gilt die Spielfigur aus `game.json`, sonst die erste Figur nach ID, ohne `buehne` das Studio. `tiefe` steht nur da, wenn sie von der Vorgabe abweicht. Unbekannte IDs fallen weg (`testraum.ref-unknown`), unlesbare Werte auch (`testraum.param-invalid`). Kodieren und Dekodieren sind verlustfrei (`setup/url.ts`).

**Setup und Laufzeit:** Das Setup ist die Wahrheit, die Laufzeit Wegwerfware (`laufzeit/useStage.ts`). Dev-Code ändert `runtime.state` nie direkt.

| Aufruf | Wann | Wirkung |
|---|---|---|
| `restage(change)` | Aufstellung: Spielfigur, Bühne, Tiefe, gesetzte Assets, Startpose | `captureSetup` übernimmt die Posen aus der Laufzeit (gerundet), `change` ändert das Setup, eine neue Laufzeit entsteht (`data-epoch` + 1) |
| `update(change)` | Definitionen und Werkzeug-Einstellungen | gleiche Laufzeit, `replaceContent` mit neu abgeleitetem Inhalt. Die Bühne wird nur neu gebaut, wenn sich Raum, Figuren, Gegenstände oder Spielfigur im abgeleiteten Inhalt ändern. Ändert `change` doch die Aufstellung, gilt `restage` |
| neuer Inhalt (Hot Reload) | Datei unter `content/` gespeichert | wie `update` |

Die Laufzeit entsteht mit `createRuntime(abgeleitet, { room: "_buehne", spawn: "start" }, [])`, ohne Speicher: Der Testraum berührt den Spielstand nie. `window.__engine` hängt ohne Rekorder an (`installTestHandle(runtime, { record: false })`), im selben Commit wie die Bühne. Die Uhr (`laufzeit/stageClock.ts`) fängt Ausnahmen je Frame ab und meldet `render.frame-failed`, die Schleife läuft weiter.

**Abgeleiteter Inhalt** (`buehne/derive.ts`): `deriveContent(base, setup, steps)` baut ohne Zod einen `ContentIndex` mit nur der Bühne `_buehne` und `game = { ...(base.game ?? DEFAULT_GAME), startRoom: "_buehne", startSpawn: "start", player }`. Gesetzte Assets kommen als `characters`/`items` der Bühne dazu, wenn es sie gibt, sie nicht die Spielfigur sind, ein Gegenstand `world.svg` hat und je `ref` nur das erste. `playerAt` holt `closestWalkablePoint` in die Fläche. Danach laufen die `derive`-Schritte der Werkzeuge.

**Studio** (`buehne/studio.ts`): heller, neutraler Hintergrund für dunkle Scherenschnitt-Figuren, Boden mit Raster und Horizont bei y = 560, begehbar ist der Boden (40 bis 1880 × 600 bis 1050), Spawn `start` bei (960, 860). Tiefe aus dem Setup, Vorgabe fern y 600 Skala 0,5, nah y 1040 Skala 1. `stageFromRoom` (`buehne/stageRoom.ts`) macht einen Raum des Inhalts zur Bühne ohne Hotspots, Ausgänge, `onEnter` und Platzierungen, mit Spawn `start`. Wählbar wird das mit FA-DEV-24.

### Ein Werkzeug anlegen

Ordner `src/engine/dev/testraum/werkzeuge/<gruppe>/<werkzeug>/` mit `index.ts`, Default-Export ein `TestraumTool` (`shell/tool.ts`, Typen auch aus `testraum/index.ts`). `werkzeuge.ts` findet es per `import.meta.glob`, keine gemeinsame Datei ändert sich. Gruppen: `figuren/` (figur, einsetzen, animation, werte) und `ansicht/` (zeit, hilfslinien, galerie, buehnenwahl). `order` in dieser Reihenfolge: 10, 20, …, 80. Vorlage ist `werkzeuge/figuren/figur/`.

| Feld | Wirkung |
|---|---|
| `Panel` | Feld in der Seitenleiste, `<section data-tool="<id>">` |
| `Overlay` | eigenes `<svg viewBox="0 0 1920 1080">` über der Bühne, Koordinaten wie der Raum. Die Ebene lässt Zeigerereignisse durch (`pointer-events: none`), das Werkzeug setzt sie, wo es sie braucht |
| `Main` | Hauptansicht als eigener Reiter neben „Bühne“ |
| `onStagePointer(ctx, e)` | `down`, `move`, `up`, `click` auf der Bühne mit Punkt in Raumeinheiten und Akteur (`data-actor`), vor dem Laufen. `true` verbraucht das Ereignis, ein verbrauchtes `down` auch das folgende `click`. Wirft das Werkzeug: `testraum.tool-failed` |
| `derive` | `(content, setup) => content` auf dem abgeleiteten Inhalt |
| `wrapClock(clock)` | legt sich um die Uhr, außen um `stageClock` |
| `setup.tools[id]` | eigene Einstellung, als `w.<id>=<JSON>` in der URL. Ändern mit `ctx.update(setTool(id, wert))`, prüfen muss das Werkzeug selbst |

`TestraumContext`: `base` (geladener Inhalt und Fehler), `content` (abgeleitet), `setup`, `update`, `restage`, `runtime`, `scene` (gebaute Bühne), `selected`/`select` (Akteur, anfangs `player`), `report` (Statuszeile). Reine Änderungen am Setup: `setPlayer`, `setPlayerAt`, `place`, `removePlaced`, `movePlaced`, `setStage`, `setStudioDepth`, `setTool` (`setup/setup.ts`), dazu `captureSetup` und `takeOver` (`setup/capture.ts`).

**Tests:** Unit-Tests liegen neben dem Code. E2E-Helfer in `e2e/helpers/testraum.ts`: `openTestraum`, `playerActor`, `waitForEpoch`, `clickStage` und `walkTo` (Ziel ist der Raumpunkt des geklickten Pixels, ein Pixel misst auf der Bühne mehr als 2 Einheiten), `stageValues`, `engineErrors`, `fixtureCharacters`. Anker und Zustand wie im Spiel aus `e2e/helpers/raum.ts`. Hot Reload erreicht die Seite per Fast Refresh ohne Neuladen (`e2e/testraum.aendert-inhalt.spec.ts`). `tools/dev/auslieferung.test.mjs` baut für die Produktion und prüft, dass Testraum und Figuren-Vorschau fehlen.

## Grenzen

- Je Figur steht höchstens ein Exemplar auf der Bühne, weil der Schlüssel eines Akteurs aus der Figur-ID entsteht.
- Gegenstände ohne `world.svg` lassen sich nicht auf die Bühne setzen. Sie erscheinen in der Galerie.
