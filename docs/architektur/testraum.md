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

## FA-DEV-18: Assets einsetzen

Das Feld **Assets einsetzen** (`werkzeuge/figuren/einsetzen/`, `order` 20) listet alle Figuren und Gegenstände mit **Setzen** und **Entfernen**. Gesperrt, mit Grund: die Spielfigur, Figuren ohne `character.svg`, Gegenstände ohne `world.svg`. **Alle aufstellen** stellt alle Figuren mit SVG und die Gegenstände mit `world.svg` zum Größenvergleich auf die Basislinie des Spawns `start`, verteilt über die freien Abschnitte der begehbaren Fläche (ohne Löcher), mit Mindestabstand aus der Breite des breitesten Assets. Reicht eine Reihe nicht, kommen weitere dazu und das Feld sagt das. Die Spielfigur zählt als ihr Exemplar. **Alle entfernen** leert `placed`. Regeln in den Kopfkommentaren von `einsetzen.ts` und `aufstellung/aufstellung.ts`.

Auf der Bühne wählt ein Klick einen gesetzten Akteur aus (`ctx.select`, auch für Animation und andere Werkzeuge), Ziehen verschiebt ihn (live über `scene.place`, beim Loslassen `restage(movePlaced(…))`, `ziehen/ziehen.ts`), ein Doppelklick (`dblclick`) oder **Als Spielfigur übernehmen** ruft `takeOver` auf. Props sind keine Akteure des Werkzeugs. Für den gewählten Akteur steht die Platzierung als Schnipsel für `room.json` im Feld, gültig nach dem Raum-Schema. Eine erzwungene Schleife (FA-DEV-19) an einer gesetzten Figur gilt ihrem Schlüssel `figur-<id>`: Nach dem Übernehmen heißt die Figur `player`, die Schleife verwaist, und das Feld **Animation** meldet „Der Akteur steht nicht auf der Bühne“ (E2E-Test).

**Tests:** Unit-Tests neben dem Code, E2E `e2e/testraum-einsetzen.spec.ts` mit Helfern in `e2e/helpers/einsetzen.ts` (Akteure zählen über `[data-character], [data-item]`, Props zählen nicht).

## FA-DEV-19: Animation auslösen

Das Feld **Animation** (`werkzeuge/figuren/animation/`, `order` 30) gilt dem gewählten Akteur (`ctx.selected`, anfangs die Spielfigur). Je Animation aus `animations.json` zeigt es Dauer, „Schleife laut Datei“, die definierten Ansichten und die fehlenden Teile je Ansicht (eine Spur nennt ein Teil, das die Ansicht der Grafik nicht hat), dazu die Knöpfe **Einmal** und **Schleife**. Darunter stehen **Stopp**, die Blickrichtung (links, rechts, vorn, hinten) und **Sprechen** (3 s `talk` über `runtime.speak`). Ohne `animations.json` und für Gegenstände steht dort ein Hinweis.

- **Einmal** läuft wie im Spiel über den Effekt `playAnimation` (`ctx.runtime.runEffects`). Die Laufzeit ist so lange beschäftigt (`busy`). Eine Schleife desselben Akteurs endet vorher, sonst verdeckte sie die Animation.
- **Schleife** steht als `w.animation={"actor":"player","name":"walk"}` im Setup und damit in der URL. Das Feld erzwingt sie am Animator der Bühne (`ctx.scene.animators`, `ActorAnimator.force(name, { loop: true })`), nach jedem Neuaufbau der Bühne erneut. Der Kern kennt keine Schleife, deshalb die Erweiterung in `render/actorAnimation.ts` ([Engine-Konzept](engine-konzept.md), Figurenzustand): Die erzwungene Animation geht vor dem Zustand der Laufzeit und übersteht einen Wechsel der Ansicht. Fehlt ihr die Ansicht, spielt `idle`. Solange sie gilt, trägt der Akteur `data-animation-forced`. **Stopp** entfernt die Einstellung, `force(undefined)` gibt an den Zustand zurück. Eine Einstellung ohne `actor` und `name` fällt weg (`testraum.animation-invalid`). Fehlt die Animation (z. B. nach Hot Reload) oder der Akteur, wird nichts erzwungen, es läuft der Zustand und das Feld sagt, warum. Während einer Schleife ist **Sprechen** für diesen Akteur gesperrt, weil die Schleife `talk` verdecken würde.
- **Blickrichtung** geht über `ctx.restage` (`turnTo`: `playerAt` bzw. die gesetzte Figur über `movePlaced`), damit sie in `at` bzw. `p` der URL steht. Der Effekt `face` änderte nur die Laufzeit, in die URL käme sie erst beim nächsten `restage`.

Welche Animation läuft, steht in `data-animation` am Akteur. Tests: `animation.test.mjs` im Werkzeugordner, `render/animation/select.test.mjs` (Auswahlregel), `render/actorAnimation.test.mjs` (`force` mit Fake-Elementen, auch die Ersetzung von `loop`), E2E `e2e/testraum-animation.spec.ts` mit Helfern in `e2e/helpers/testraum-animation.ts`. Je Testfigur und Animation läuft sie einmal und in jeder definierten Ansicht in Schleife. Nach 2 × `duration` bewegt sich noch ein Teil von Frame zu Frame, verglichen werden `transform` und `opacity` in einem Fenster von `max(1 s, duration)`. Nach Stopp ist sie nicht mehr erzwungen und es läuft wieder `idle`. Damit die Ersetzung von `loop` greifbar wird, hat `figur-c` im Testinhalt die Animation `nicken` mit `loop: false`. Beim Laufen geht die Schleife vor `walk` und bleibt über den Wechsel der Ansicht in derselben Laufzeit.

## FA-DEV-20: Zeitsteuerung

Das Feld **Zeit** (`werkzeuge/ansicht/zeit/`, `order` 50): Pause und Weiter (Leertaste), Einzelschritt um genau einen Frame (1000/60 ms, Punkt, nur in der Pause), Tempo 0,1 bis 2 per Schieberegler oder Stufe. Einstellung `w.zeit={"paused":true,"tempo":0.5}`, die Vorgabe steht nicht in der URL, ungültig gilt sie mit `testraum.zeit-invalid`. Tastenregeln im Kopf von `ZeitPanel.tsx`.

**Eine Spielzeit für Kern und Animation** (`zeit.ts`): `wrapClock` macht je Frame eine Spielzeit (Tempo × Echtzeit, in der Pause kein Frame, Einzelschritt genau ein Frame) und gibt sie an `tick` und an GSAP. `gsapZeit.ts` nimmt dazu `gsap.updateRoot` vom GSAP-Ticker und treibt die Wurzelzeitleiste selbst, beim Stoppen der Uhr gibt es sie ohne Sprung zurück (Einzelheiten im Kopfkommentar). Alle Figuren- und Raumanimationen, auch erzwungene Schleifen (FA-DEV-19), halten so mit an und laufen im Tempo. Nebenwirkung: GSAP glättet im Testraum lange Frames nicht mehr. Höchstens eine Uhr treibt GSAP, eine zweite meldet `testraum.zeit-gsap-busy`.

**Tests:** `zeit.test.mjs` (die drei Aussagen des Unit-Kriteriums, auch an GSAP selbst), E2E `e2e/testraum-zeit.spec.ts` mit Helfern in `e2e/helpers/testraumZeit.ts`: Pause an Zustand, Anker und Teilen der laufenden Figur, Einzelschritt auf flacher Tiefe genau `speed` / 60 Einheiten, Schleife in Pause, Einzelschritt und Zeitlupe.

## FA-DEV-21: Hilfslinien

Feld **Hilfslinien** (`werkzeuge/ansicht/hilfslinien/`): Kästchen blenden über der Bühne begehbare Fläche mit Löchern, Restweg, Fußpunkt, Drehpunkte der gezeigten Ansicht, Rahmen und Tiefenlinien (fern, nah) des gewählten Akteurs (`ctx.selected`) ein. Einstellung `w.hilfslinien=["weg","drehpunkte",…]`, ungültig: `testraum.hilfslinien-invalid`. Darunter Pose, Ansicht, Zustand, laufende Animation, Tiefenskalierung (`depthScale`), effektives Tempo (`speed` × Skalierung wie in `advance`, Einheiten je Sekunde Spielzeit) und, mit `walk` in der Ansicht, die Strecke je Durchlauf, auch in Figurkoordinaten (`speed` × `duration` × viewBox-Höhe / `height`): Weicht sie von der Schrittlänge der Beine ab, rutscht die Figur.

Eine Drehpunkt-Marke liegt am `pivots`-Punkt durch die Bildschirmmatrix des Elternelements seines Teils, also mit Pose, Tiefe, Spiegelung und laufender Animation der Elternteile. Kein Re-Render je Frame: `ui/live.ts` setzt DOM-Attribute nach jedem Render (Pause, `restage`, Hot Reload), synchron bei `actorMoved` und `actorActivityChanged` des gewählten Akteurs (die Pose hinkt keinen Frame nach), Drehpunkte und Rahmen einen Mikrotask danach (erst dann hat die Bühne die Figur gesetzt). Solange eine Hilfe an bzw. die Bühne zu sehen ist (nicht in der Galerie), dazu je Bildschirm-Frame und einen Mikrotask nach jedem Frame der Uhr (`wrapClock` außen um die Zeitsteuerung, also nach dem Vorrücken von GSAP): Die Marken liegen im selben Frame wie die Animation, auch in Pause und Einzelschritt (E2E `testraum-hilfslinien-frames.spec.ts`, ohne `wrapClock` rund 0,4 Einheiten Verzug). Jede Zeile trägt den ungerundeten Wert in `data-value` (`data-testid="hilfslinien-<feld>"`), jede Marke `data-guide="pivot"` und `data-part`. Wirft der Abgleich: `testraum.tool-failed`.

## FA-DEV-22: Werte abstimmen

Feld **Werte** (`werkzeuge/figuren/werte/`) für den gewählten Akteur, nur Figuren: `height` und `speed` aus `character.json`, `duration` je Animation aus `animations.json`, daneben der Wert aus der Datei, Knopf „Original“ je Wert und „Alle auf Original“ für die Figur (setzen zurück), Zahl der ungespeicherten Änderungen. Übernommen wird mit Enter, beim Verlassen des Felds oder per Klick auf „Speichern“, nur Dezimalzahlen größer 0 (Schema) bis `height` 2160, `speed` 5000, `duration` 60 s, `duration` nicht kürzer als der letzte Keyframe. Die Werte stehen absolut als `w.werte={"<figur>":{"speed":600,"duration":{"walk":1}}}` im Setup, der `derive`-Schritt rechnet sie ein (memoisiert). `update` bringt sie per `replaceContent` in die Laufzeit (`speed` sofort), und die geänderte Figur baut die Szene neu: `height` und `duration` gelten sofort, die laufende Animation startet dabei neu. Falsche Form in der URL (auch `__proto__`): `testraum.werte-invalid`, die Einstellung fällt weg. Eine Animation, die die Figur nicht hat (auch `constructor`), meldet dasselbe, nur ihr Wert fällt weg.

**Schrittweite** gegen Fußrutschen: `speed` × Tiefenskalierung am Fußpunkt × `duration` von `walk`, also die Strecke je Durchlauf der Laufanimation.

**Speichern** liest die Dateien frisch über den Schreibweg (FA-DEV-10), ersetzt nur die geänderten Felder (Reihenfolge bleibt, der Endpunkt erhält das Format der Datei, FA-DEV-26: nur Zeilen mit geänderten Werten ändern sich) und schreibt nur Dateien mit Änderungen, nacheinander und nicht atomar: Scheitert die zweite, nennt die Meldung die geschriebene und die nicht geschriebene Datei. Bringt der Hot Reload die Werte, fallen sie aus dem Setup. Fehler zeigen Feld und Statuszeile mit Code (`dev.*`, `testraum.werte-file-invalid`). E2E: `e2e/testraum-werte.spec.ts`, Speichern in `e2e/testraum-werte.aendert-inhalt.spec.ts`.

## FA-DEV-23: Asset-Galerie

Reiter **Asset-Galerie** (`werkzeuge/ansicht/galerie/`, order 70, `Main` hängt die Bühne aus): je `icon.svg` und `world.svg` eines Gegenstands, je Raum und je Figur × Ansicht eine Kachel mit `data-tile` (`icon`, `world`, `room`, `character-view`), `data-id`, bei Figuren `data-view`, aus dem geladenen Inhalt (`ctx.base`). Ansichten sind die drei Pflichtgruppen `view-side`, `view-front`, `view-back`, unabhängig von `animations.json`. Fehlt eine Gruppe oder `character.svg`, bleibt die Kachel markiert (`data-error`), ebenso bei Befunden zur SVG-Datei (Figuren: zur eigenen Ansicht), gleiche Codes zusammengefasst. Ein Gegenstand ohne SVG steht als Hinweis da, ein Asset mit ungültiger JSON-Datei fehlt im Index und damit hier. Props zählen zu dieser Summe nicht, sie haben ihre Kacheln seit [FA-DEV-25](#fa-dev-25-props-in-der-galerie). Eine weitere Art braucht eine Quelle in `TILE_SOURCES` und ihre Art in `TileKind` und `KIND_LABEL` (`logik/tiles.ts`). SVGs mit `parseSvg` und `prefixIds` je Kachel, einmal je SVG gebaut.

Das Feld wählt Hintergrund (hell, dunkel, Schachbrett), Kachelgröße, Filter nach Text (ID, bei Props auch Kategorie und Tags) und nach `type` der Gegenstände (ein unbekannter Typ gilt als „alle“). `w.galerie={open,bg,size,q,typ}` hält nur Abweichungen, auch den offenen Reiter, weil das Gerüst ihn nicht in die URL legt, falsche Form: `testraum.galerie-invalid`. **Auf die Bühne** (`restage`, dann Reiter Bühne): Figur wird Spielfigur mit dem Blick der Ansicht, Raum wird Bühne (`setStage`), Gegenstand mit `world.svg` steht neben der Spielfigur (`place`). Grenze: „Auf die Bühne“ aus der Galerie lässt `w.buehnenwahl` unverändert, Flags, die der neue Raum nicht liest, wirken nicht, bleiben aber in der URL.

**Tests:** `logik/*.test.mjs`, E2E `e2e/testraum-galerie.spec.ts` mit Helfern in `e2e/helpers/testraum-galerie.ts`: Kacheln je Art und als Summe aus den Dateien des Testinhalts, Hintergrund, Neuladen, Filter, „Auf die Bühne“, und dass nach dem Wechsel Galerie → Bühne gesetzte Figuren, erzwungene Schleife und `w.zeit` erhalten bleiben.
## FA-DEV-24: Bühne wählen

Das Feld **Bühne** (`werkzeuge/ansicht/buehnenwahl/`, order 80) wählt das Studio oder einen Raum des Inhalts. Wählbar sind die gültigen Räume, also die in `content.rooms` (wie `resolveRoom`). Ein Raumordner mit Ladefehler, der deshalb fehlt, steht ausgegraut in der Liste, mit seinem ersten Fehler als Grund. Ein Wechsel läuft über `restage` mit `setStage`: neue Laufzeit, in der URL `buehne=<raum>`. Die Spielfigur und gesetzte Assets holt `deriveContent` in die begehbare Fläche des neuen Raums, das Werkzeug muss dafür nichts tun. Fehlt der gewählte Raum nach einer Inhaltsänderung, steht das Studio da und das Feld sagt das.

**Ein Raum als Bühne** (`stageFromRoom`) zeigt Bild, Mittelebenen mit Basislinien, Vordergrund, Raumteile und Raumanimationen. Es fehlen Hotspots samt Ausgängen, `onEnter` und die im Raum platzierten Figuren und Gegenstände. Die Gruppe `hotspots` bleibt im SVG, ihre Flächen haben aber keine Definition mehr: Ein Klick darauf wird zu `walkTo`, die Figur läuft bis an den Rand der Fläche. Alle anderen Felder des Raums bleiben erhalten, weil `stageFromRoom` nur die genannten Felder entfernt. Eine echte Bühne behält deshalb ihre Props (`room.props`), sie gehören zum Bild. Das Feld zeigt Tiefe und Fläche des Raums nur an und listet die Fehler des Validators unter `content/rooms/<id>/`.

**Flags der Raumteile und Props:** Ohne Spielstand sind alle Flags aus, Raumteile und Props mit `visibleIf: { flag }` wären nie zu sehen. Deshalb hat das Feld je Flag, das `visibleIf` eines Raumteils oder eines Props liest (auch in `not`, `all`, `any`), einen Schalter. Die Quellen der Bedingungen stehen in einer Liste (`CONDITION_SOURCES`), eine weitere ist eine Zeile. Die gesetzten Flags stehen in `w.buehnenwahl={"flags":[…]}`. Jede neue Laufzeit setzt sie im Haken `onRuntime` per `runtime.setFlag`. Der Haken läuft nach dem Binden der Bühne, aber im selben Commit vor dem ersten Bild und vor dem nächsten Tick: Kein Bild zeigt den falschen Zustand, keine Animation des falschen Zustands startet (E2E mit Gegenprobe: um einen Frame verzögert schlägt der Test fehl). Ein Schalter bei gleicher Laufzeit setzt das Flag direkt und ändert die Einstellung per `update`. Ein Wechsel der Bühne behält nur Flags, die der neue Raum liest. `hasItem` lässt sich nicht schalten, die Bühne hat kein Inventar. Das Feld nennt solche Gegenstände. Hat `w.buehnenwahl` die falsche Form, meldet die Statuszeile `testraum.buehnenwahl-invalid` und die Einstellung fällt aus dem Setup.

**Studio-Tiefe:** fern y, fern Skala, nah y und nah Skala über `setStudioDepth`, übernommen beim Verlassen des Feldes oder mit Enter. Skalen 0,1 bis 3, y 0 bis 1080, nah y mindestens 10 über fern y. Werte außerhalb holt das Feld an die Grenze, die übrigen Felder ebenso, auch wenn die URL eine Tiefe außerhalb der Grenzen mitbringt. So schreibt das Feld nie eine ungültige Tiefe ins Setup. Ein leeres, unlesbares oder unverändertes Feld ändert nichts. **Zurücksetzen** stellt die Vorgabe her.

**Tests:** Unit-Tests in `buehnenwahl.test.mjs`. E2E in `e2e/testraum-buehne.spec.ts`, Helfer in `e2e/helpers/buehnenwahl.ts`: je Raum des Testinhalts der Hintergrund wie im Raum-SVG, nur die Spielfigur auf der Bühne, Raumanimationen laufen, Tiefe und Fläche wie in `room.json`. Vor dem Klick auf jeden früheren Ausgang liegt am Klickpunkt dessen Hotspot-Fläche (`elementFromPoint`). Danach ist der Raum `_buehne`, die Figur steht am nächsten Randpunkt der Fläche, aus `room.json` nachgerechnet (Punkt im Polygon mit Löchern), und es gibt 0 Fehler. Dazu Neuladen, Flags ein und aus, Flags vor dem ersten Bild, Einstellung in falscher Form und Studio-Tiefe.

## FA-DEV-25: Props in der Galerie

Die Galerie (`werkzeuge/ansicht/galerie/`) zeigt in der Gruppe **Props** je [Prop](asset-vertrag/prop.md) eine Kachel mit `data-tile="prop"`, `data-id` (Prop-ID), `data-category` und `data-tags`. Gezählt wird je Prop, nicht je Platzierung in `room.json`: Der `hocker` des Testinhalts steht dreimal im Testraum und hat eine Kachel. Neu sind nur die Quelle `props` in `TILE_SOURCES`, die Art `prop` in `TileKind` und `KIND_LABEL` und die Felder `category`, `tags` und `name` am `Tile` (`logik/tiles.ts`).

- **Kategorie** ist der Ordner unter `content/props/` (`PropEntry.category` aus dem Ladepfad). `prop.json` kennt kein Feld dafür. Die Beschriftung zeigt sie wie bei Gegenständen der Typordner (`Prop, moebel/`).
- **Tags** stammen aus `prop.json`, ohne `tags` ist die Liste leer. `data-tags` verbindet sie mit `|` und ist ohne Tags leer. Sichtbar steht jeder Tag als eigenes Element `[data-tag]`, dazu der `name` aus `prop.json`.
- **Fehler:** Fehlt `prop.svg`, bleibt die Kachel ohne Bild und meldet `prop.svg-missing`. Befunde zu `prop.svg` markieren die Kachel (`data-error`), Befunde zu `prop.json` nicht. Ein Prop mit ungültiger `prop.json` fehlt im Index und damit hier.
- **Getrennte Zählung:** `TILE_KINDS` in `logik/tiles.ts` enthält `prop`, der E2E-Helfer `e2e/helpers/testraum-galerie.ts` hat dagegen eine eigene Liste der vier Arten aus FA-DEV-23. Deren Summe und die Prop-Kacheln werden unabhängig gezählt, alle Kacheln zusammen sind die Summe plus die Anzahl der Props.
- **Filter:** Der Textfilter findet Props auch über Kategorie und Tags, ohne Groß- und Kleinschreibung.
- **Grenze:** Props haben kein „Auf die Bühne“. Die Bühne setzt Figuren, Gegenstände und Räume. Einen Prop zeigt der Raum als Bühne (FA-DEV-24) über seine Platzierung in `room.json`.

**Tests:** `logik/tiles.test.mjs` und `logik/filter.test.mjs` (Kachel je Prop mit Kategorie und Tags, getrennte Zählung, Fehlerzuordnung, Filter). E2E `e2e/testraum-galerie.spec.ts` mit `fixtureProps()` und `shownProps()` in `e2e/helpers/testraum-galerie.ts`: Die erwartete Liste (ID, Kategorie = Ordner, Tags = `prop.json`) kommt aus den Dateien unter `e2e/fixtures/content/props/`. Der Test zählt `[data-tile="prop"]`, vergleicht Kategorie und Tags je Kachel (0 Abweichungen) und prüft, dass die Summe der vier Arten aus FA-DEV-23 unverändert ist. Der Testinhalt hat dafür zwei Props in zwei Kategorien: `hocker` (`moebel`, mit Tags) und `topfpflanze` (`pflanzen`, ohne `tags`, in keinem Raum platziert).

## Grenzen

- Je Figur steht höchstens ein Exemplar auf der Bühne, weil der Schlüssel eines Akteurs aus der Figur-ID entsteht.
- Gegenstände ohne `world.svg` lassen sich nicht auf die Bühne setzen. Sie erscheinen in der Galerie.
- `src/engine/dev/` hat mit `testraum/` sechs Unterordner, einen mehr als EP-25 erlaubt. Das Gate gibt es noch nicht, der Umbau der Dev-Ordner ist eine eigene Aufgabe.
