# Testraum

Entwicklungsansicht zum Beurteilen von Figuren, Animationen und anderen Assets, erreichbar unter `/?dev=testraum`. Sie steht als FA-DEV-17 bis FA-DEV-25 im [Katalog](../voranalyse/03-anforderungen.md) und ergänzt die Werkzeuge aus dem [Autoren-Workflow](autoren-workflow.md). Wie der ganze Entwicklungsmodus fehlt sie im Produktions-Build (FA-DEV-06).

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
| FA-DEV-25 | Asset-Galerie | auch alle [Props](asset-vertrag/prop.md) mit Kategorie und Tags, gezählt getrennt von den Kacheln aus FA-DEV-23 |

Jede Story ergänzt hier ihren Abschnitt, sobald sie umgesetzt ist.

## FA-DEV-17: Testraum

`npm run dev` starten, `/?dev=testraum` öffnen. Links wählt das Feld **Figur** die Spielfigur, ein Linksklick auf die Bühne lässt sie laufen. Die neue Figur steht dort, wo die alte stand. Fehlt `animations.json`, steht die Figur ohne Animation und das Feld sagt das. Fehler des Validators zur Figur stehen darunter, alle Inhaltsfehler zum Aufklappen unten, die Statuszeile zeigt das letzte Fehler-Ereignis. Der Kopf verlinkt die Figuren-Vorschau und umgekehrt.

**URL:** `?dev=testraum&figur=<id>&at=<x>,<y>,<blick>&buehne=_studio|<raum>&tiefe=<fernY>,<fernSkala>,<nahY>,<nahSkala>&p=c:<figur>@<x>,<y>,<blick>;i:<gegenstand>@…&w.<werkzeug>=<JSON>`. Ohne `figur` gilt die Spielfigur aus `game.json`, sonst die erste Figur nach ID. Das Studio heißt `buehne=_studio`, keine gültige ID, damit ein Raum namens `studio` nicht kollidiert. Ohne `buehne` gilt das Studio. `tiefe` steht nur da, wenn sie von der Vorgabe abweicht. Unbekannte IDs fallen weg (`testraum.ref-unknown`), unlesbare Werte auch (`testraum.param-invalid`). Kodieren und Dekodieren sind verlustfrei (`setup/url.ts`).

**Setup und Laufzeit:** Das Setup ist die Wahrheit, die Laufzeit Wegwerfware (`laufzeit/useStage.ts`). Dev-Code ändert `runtime.state` nie direkt.

| Aufruf | Wann | Wirkung |
|---|---|---|
| `restage(change)` | Aufstellung: Spielfigur, Bühne, Tiefe, gesetzte Assets, Startpose | `captureSetup` übernimmt die Posen aus der Laufzeit (gerundet), `change` ändert das Setup, eine neue Laufzeit entsteht (`data-epoch` + 1) |
| `update(change)` | Definitionen und Werkzeug-Einstellungen | gleiche Laufzeit, `replaceContent` mit neu abgeleitetem Inhalt. Die Bühne wird nur neu gebaut, wenn sich Raum, Figuren, Gegenstände oder Spielfigur im abgeleiteten Inhalt ändern. Ändert `change` doch die Aufstellung, gilt `restage` |
| neuer Inhalt (Hot Reload) | Datei unter `content/` gespeichert | wie `update` |

Die Laufzeit entsteht mit `createRuntime(abgeleitet, { room: "_buehne", spawn: "start" }, [])`, ohne Speicher: Der Testraum berührt den Spielstand nie. `window.__engine` hängt ohne Rekorder an (`installTestHandle(runtime, { record: false })`), im selben Commit wie die Bühne. Die Uhr (`laufzeit/stageClock.ts`) treibt `tick` (Bewegung, Sprechdauer, Effekte), fängt Ausnahmen je Frame ab und meldet `render.frame-failed`, die Schleife läuft weiter. Von sich aus laufen Figuren- und Raumanimationen auf dem GSAP-Ticker, nicht über diese Uhr. Ein Werkzeug kann GSAP in `wrapClock` übernehmen und aus derselben Uhr treiben (so die Zeitsteuerung, FA-DEV-20), dann fängt `stageClock` auch Ausnahmen aus GSAP-Callbacks. Wirft der Aufbau oder das Binden der Bühne, meldet die Statuszeile `render.room-failed`.

**Abgeleiteter Inhalt** (`buehne/derive.ts`): `deriveContent(base, setup, steps)` baut ohne Zod einen `ContentIndex` mit nur der Bühne `_buehne` und `game = { ...(base.game ?? DEFAULT_GAME), startRoom: "_buehne", startSpawn: "start", player }`. Gesetzte Assets kommen als `characters`/`items` der Bühne dazu, wenn es sie gibt, sie nicht die Spielfigur sind, ein Gegenstand `world.svg` hat und je `ref` nur das erste. `closestWalkablePoint` holt sie und `playerAt` in die begehbare Fläche, `walkTo` ist der Platz selbst. Danach laufen die `derive`-Schritte der Werkzeuge.

**Studio** (`buehne/studio.ts`): heller, neutraler Hintergrund für dunkle Scherenschnitt-Figuren, Boden mit Raster und Horizont bei y = 560, begehbar ist der Boden (40 bis 1880 × 600 bis 1050), Spawn `start` bei (960, 860). Tiefe aus dem Setup, Vorgabe fern y 600 Skala 0,5, nah y 1040 Skala 1. `stageFromRoom` (`buehne/stageRoom.ts`) macht einen Raum des Inhalts zur Bühne ohne Hotspots, Ausgänge, `onEnter` und Platzierungen, mit Spawn `start`. Wählbar wird das mit FA-DEV-24.

### Ein Werkzeug anlegen

Ordner `src/engine/dev/testraum/werkzeuge/<gruppe>/<werkzeug>/` mit `index.ts`, Default-Export ein `TestraumTool`. `werkzeuge.ts` findet es per `import.meta.glob`. Gruppen: `figuren/` (figur, einsetzen, animation, werte) und `ansicht/` (zeit, hilfslinien, galerie, buehnenwahl), `order` in dieser Reihenfolge 10, 20, …, 80. Vorlage ist `werkzeuge/figuren/figur/`. Typen und Werte (`actorRef`, `STAGE_TAB`, `toolSetting`) kommen aus `shell/tool.ts`, nicht aus `testraum/index.ts` (sonst Zyklus über `Testraum.tsx`).

Regeln, damit die Folgestories parallel und ohne Konflikt arbeiten:

- Eigenes CSS liegt im Werkzeugordner und wird dort importiert. `testraum.css` bleibt unangetastet.
- E2E-Helfer eines Werkzeugs kommen in eine eigene Datei unter `e2e/helpers/`. `e2e/helpers/testraum.ts` bleibt unangetastet.
- Ein `derive`-Schritt liefert bei gleicher Einstellung dieselben Referenzen (memoisieren). Sonst baut jedes `update` die Bühne neu.
- Jede Story ergänzt hier nur ihren eigenen Abschnitt und in den [Fehlercodes](asset-vertrag/fehlercodes.md) nur eigene Zeilen.
- Aufstellung ändern nur über `ctx.restage`, Einstellungen über `ctx.update(setTool(id, wert))`, als `w.<id>=<JSON>` in der URL. Prüfen muss das Werkzeug seine Einstellung selbst.

```ts
type TestraumTool = {
  id: string; title: string; order: number;
  Panel?: ComponentType<{ ctx: TestraumContext }>;   // Feld in der Seitenleiste, <section data-tool="<id>">
  Overlay?: ComponentType<{ ctx: TestraumContext }>; // eigenes <svg viewBox="0 0 1920 1080"> über der Bühne, pointer-events: none
  Main?: ComponentType<{ ctx: TestraumContext }>;    // Hauptansicht als Reiter neben „Bühne“, hängt die Bühne aus
  onStagePointer?(ctx: TestraumContext, e: StagePointer): boolean; // true = verbraucht, vor dem Laufen per Klick
  derive?: DeriveStep;                               // (content, setup) => ContentIndex
  wrapClock?(clock: Clock, ctx: () => TestraumContext): Clock; // einmal beim Laden, ctx() je Frame aktuell
  onRuntime?: ToolHook;                              // einmal je neuer Laufzeit
  onScene?: ToolHook;                                // einmal je neu gebauter Szene
};
type ToolHook = (ctx: TestraumContext) => void | (() => void); // Rückgabe räumt auf
type TestraumContext = {
  base: { content: ContentIndex; errors: readonly ContentError[] }; // geladener Inhalt
  content: ContentIndex;               // abgeleitet, nur der Raum _buehne
  setup: TestraumSetup;
  update(change: SetupChange): void;   // gleiche Laufzeit, bei geänderter Aufstellung wie restage
  restage(change: SetupChange): void;  // Posen übernehmen, neue Laufzeit, data-epoch + 1
  runtime: Runtime;
  scene: BuiltRoom | undefined;
  selected: string; select(actor: string): void;  // Akteur-Schlüssel, verschwindet er: wieder "player"
  tab: string; showTab(id: string): void;         // STAGE_TAB oder id eines Werkzeugs mit Main
  report(error: RuntimeError): void;              // Statuszeile
};
type StagePointer = { point: Point; actor?: string; downActor?: string } & // Raumeinheiten, data-actor unter dem Zeiger bzw. unter dem down
  ({ type: "down" | "move" | "up" | "cancel"; event: PointerEvent } | { type: "click"; event: MouseEvent } | { type: "dblclick"; event: MouseEvent });
```

Eine Geste reicht vom `down` bis zum nächsten `down`. Ein verbrauchtes `down` verbraucht auch das erste folgende `click`, auch wenn dazwischen `restage` lief: Die Bühne legt den Zeiger-Router einmal an, nicht je Szene. `up`, `cancel`, `click` und `dblclick` tragen `downActor`, den Akteur unter dem `down`, auch mit Pointer-Capture (dann fehlt `actor`). Nach `restage` steht er womöglich nicht mehr auf der Bühne, also mit `actorRef` prüfen. `actor` bleibt der Akteur unter dem Zeiger. `dblclick` kommt nach dem zweiten `click`, beide erreichen vorher `bindRoom` (die Figur läuft), außer ein Werkzeug verbraucht `down` bzw. `click`. Auf `dblclick` selbst reagiert die Bühne nicht. `cancel` kommt bei `pointercancel` und `lostpointercapture` (auch nach dem `up` einer Geste mit Pointer-Capture). Wirft ein Werkzeug: `testraum.tool-failed`. Ohne Spielfigur schluckt die Bühne jeden Klick. `actorRef(ctx, key)` liefert zu einem Akteur-Schlüssel `{ kind, ref }` (Figur- bzw. Gegenstands-ID, auch für `player`) oder `undefined`. Reine Änderungen am Setup: `setPlayer`, `setPlayerAt`, `place`, `removePlaced`, `movePlaced`, `setStage`, `setStudioDepth`, `setTool` (`setup/setup.ts`), dazu `captureSetup` und `takeOver` (`setup/capture.ts`).

**Haken** (`laufzeit/toolHooks.ts`): `onRuntime` läuft einmal je neuer Laufzeit, nach `runtime.start()` und vor dem ersten Bild (Layout-Effekt im selben Commit), auch wenn weder Panel noch Bühne eingehängt sind. `onScene` läuft danach einmal je neu gebauter Szene: mit jeder Laufzeit und auch ohne neue, z. B. bei Hot Reload einer `character.json`. Die Szene muss nicht eingehängt sein, ohne Szene läuft `onScene` nicht. Beide in der Reihenfolge `order`, vorher die Aufräumfunktionen der vorigen Laufzeit bzw. Szene. StrictMode und Fast Refresh rufen keinen Haken doppelt, geänderter Code eines Hakens gilt ab der nächsten Laufzeit bzw. Szene. Wirft ein Haken oder seine Aufräumfunktion: `testraum.tool-failed`, die anderen laufen trotzdem.

**Tests:** Unit-Tests liegen neben dem Code. E2E-Helfer in `e2e/helpers/testraum.ts`: `openTestraum`, `playerActor`, `waitForEpoch`, `clickStage` und `walkTo` (Ziel ist der Raumpunkt des geklickten Pixels, ein Pixel misst auf der Bühne mehr als 2 Einheiten, `unitsPerPixel`), `stageValues`, `engineErrors`, `fixtureCharacters`. Anker und Zustand wie im Spiel aus `e2e/helpers/raum.ts`. Hot Reload erreicht die Seite per Fast Refresh ohne Neuladen (`e2e/testraum.aendert-inhalt.spec.ts`). `src/main.tsx` darf keine Fast-Refresh-Grenze sein (keine großgeschriebene Variable auf oberster Ebene): Sonst importiert es sich selbst mit Zeitstempel und läuft bei einer Inhaltsänderung während des Ladens zweimal, mit zwei Seiten im DOM. Den Fall prüft dieselbe Spec. `tools/dev/auslieferung.test.mjs` baut für die Produktion und prüft, dass Testraum und Figuren-Vorschau fehlen, auch ihr CSS.

### FA-DEV-22 Werte abstimmen

Feld **Werte** (`werkzeuge/figuren/werte/`) für den gewählten Akteur, nur Figuren: `height` und `speed` aus `character.json`, `duration` je Animation aus `animations.json`, daneben der Wert aus der Datei, Knopf „Original“ je Wert und „Alle auf Original“ für die Figur (setzen zurück), Zahl der ungespeicherten Änderungen. Übernommen wird mit Enter, beim Verlassen des Felds oder per Klick auf „Speichern“, nur Dezimalzahlen größer 0 (Schema) bis `height` 2160, `speed` 5000, `duration` 60 s, `duration` nicht kürzer als der letzte Keyframe. Die Werte stehen absolut als `w.werte={"<figur>":{"speed":600,"duration":{"walk":1}}}` im Setup, der `derive`-Schritt rechnet sie ein (memoisiert). `update` bringt sie per `replaceContent` in die Laufzeit (`speed` sofort), und die geänderte Figur baut die Szene neu: `height` und `duration` gelten sofort, die laufende Animation startet dabei neu. Falsche Form in der URL (auch `__proto__`): `testraum.werte-invalid`, die Einstellung fällt weg. Eine Animation, die die Figur nicht hat (auch `constructor`), meldet dasselbe, nur ihr Wert fällt weg.

**Schrittweite** gegen Fußrutschen: `speed` × Tiefenskalierung am Fußpunkt × `duration` von `walk`, also die Strecke je Durchlauf der Laufanimation.

**Speichern** liest die Dateien frisch über den Schreibweg (FA-DEV-10), ersetzt nur die geänderten Felder (Reihenfolge bleibt, der Endpunkt schreibt 2 Leerzeichen Einrückung, LF und Zeilenumbruch am Ende) und schreibt nur Dateien mit Änderungen, nacheinander und nicht atomar: Scheitert die zweite, nennt die Meldung die geschriebene und die nicht geschriebene Datei. Ist eine Datei anders formatiert (z. B. kompakt wie unter `demo/`), formatiert Speichern sie ganz um. Das Feld warnt davor („Speichern formatiert … neu“), bis FA-DEV-26 (#301) das Format erhält. Bringt der Hot Reload die Werte, fallen sie aus dem Setup. Fehler zeigen Feld und Statuszeile mit Code (`dev.*`, `testraum.werte-file-invalid`). E2E: `e2e/testraum-werte.spec.ts`, Speichern in `e2e/testraum-werte.aendert-inhalt.spec.ts`.

## Grenzen

- Je Figur steht höchstens ein Exemplar auf der Bühne, weil der Schlüssel eines Akteurs aus der Figur-ID entsteht.
- Gegenstände ohne `world.svg` lassen sich nicht auf die Bühne setzen. Sie erscheinen in der Galerie.
- `src/engine/dev/` hat mit `testraum/` sechs Unterordner, einen mehr als EP-25 erlaubt. Das Gate gibt es noch nicht, der Umbau der Dev-Ordner ist eine eigene Aufgabe.
