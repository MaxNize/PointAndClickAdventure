# Hauptpass und Schatten

Was der Hauptpass in welcher Reihenfolge zeichnet, was er auslässt und welche Karten er dafür braucht. Danach übernimmt die [Bildkette](bildkette.md).

## Reihenfolge im Hauptpass

`src/render/drawOrder.ts` sortiert undurchsichtige Netze nach dem fernsten Punkt ihres Kastens: Kleines vorn zuerst, Hülle und Boden zuletzt. Verdeckte Bildpunkte rechnen dann kein Licht. three nimmt sonst den Ursprung des Netzes, der bei zusammengefassten Teilen nichts aussagt. Netze klein halten hilft: Ein Netz quer durch den Raum kommt immer spät.

## Was der Hauptpass überspringt

- **Lampen** (`src/materials/skipLamps.ts`): Jedes Material aus `withBakedLight` rechnet eine Lampe samt Schatten nur, wo sie etwas beiträgt. Sie fällt weg bei Stärke 0, auf abgewandten Flächen, außer Reichweite und neben dem Kegel. Bei dunklen Figuren zählt eine Lampe auch auf abgewandten Flächen (`litFromBehind`), ihre Lichtkante lebt von Lampen im Rücken. Was die Lichtfarbe braucht (`lampAnswer`, `answerDark`), hängt sich vor `skipLamps` ein: Außerhalb des Zweigs rechnet three den Schatten sonst ein zweites Mal, und zwar immer. Ein Blitz, der gerade nicht brennt, kostet also fast nichts und darf trotzdem immer in der Lampenliste stehen. Die Bedingung ist ein Wert im Shader, an- und ausgehende Lampen übersetzen nichts.
- **Bewegungsvektoren** (`src/render/velocity.ts`) entstehen je Ecke statt je Bildpunkt.
- **Ruhende Netze** behalten ihre Werte auf der Grafikkarte, siehe [unten](#ruhende-netze).

Das Bild bleibt dabei gleich, das prüfen `npm run check -- hauptpass` an kleinen Szenen (WebGPU und WebGL2) und `node tools/bench/hauptpass.mjs pruefen <raum> ueberspringen+tempo+ruhe` im ganzen Spiel. `messen` statt `pruefen` misst die GPU-Zeit je Teil, dafür muss der Rechner ruhig sein. Fälle und Optionen stehen oben in der Datei.

## Ruhende Netze

three rechnet in jedem Bild für jedes Netz alle Werte neu und vergleicht sie mit dem Puffer. `src/render/calmMeshes.ts` erspart das Netzen, an denen sich nichts geändert hat. Gezeichnet werden sie weiterhin.

- **Verglichen wird**, wovon die Werte abhängen: Weltmatrix, Geometrie, Material, Kamera, die angemeldeten Schlüssel aus `userData` und einmal je Programm alle gemeinsamen Werte und Texturen. Ist etwas anders, rechnet das Netz sofort voll. Es ruht erst nach einem zweiten gleichen Bild, vorher stünde im Bewegungsvektor noch die alte Lage.
- **Je Programm rechnet ein Netz immer**, es schreibt Kamera, Lampen und Schatten fort.
- **Immer voll:** Figuren, Durchsichtiges, `positionNode` und alles, was der Vergleich nicht einordnen kann.
- **Neues Uniform je Netz:** `readsMesh(uniform(…).onObjectUpdate(…), "schluessel")` (`src/materials/meshValue.ts`) nennt, was es aus `userData` liest. Ohne Anmeldung bleibt das Bild richtig, aber alle Netze mit diesem Material rechnen jedes Bild. Liest es mehr als angemeldet, bleibt der Wert stehen.
- **Eine Uhr oder ein flackernder Pegel** gehört mit `.setGroup(renderGroup)` in die gemeinsame Gruppe. Sonst weckt der Wert in jedem Bild jedes Netz seines Programms.
- **Prüfen:** `ruhe=pruefen` rechnet auch Ruhendes und meldet jede Abweichung als `render.calm-drift`. `ruhe=aus` schaltet es ab.
- **Beim Aktualisieren von three prüfen:** `_nodes.needsRefresh`, `_textures`, `_bindings.updateForRender`, `NodeFrame.js` und `Bindings.js` (`calmMeshes.test.ts`). Meldung `render.calm-off`: Alles rechnet voll wie ohne den Vergleich.

## Schatten

Eine Schattenkarte wird nur so weit neu gezeichnet, wie sich etwas geändert hat (`src/render/shadowCache.ts`). Ruhendes liegt als Kopie der Tiefe daneben, in der Ruhekarte. Je Lampe und Bild gibt es vier Wege:

| Weg | wann | was gezeichnet wird |
|---|---|---|
| `nichts` | nichts hat sich geändert | nichts |
| `bewegtes` | nur Bewegtes hat sich geändert | Kopie zurück, Bewegtes ohne Löschen darüber. Der Normalfall: Figuren atmen immer |
| `alles` | Ruhendes, Lampe oder Kartengröße hat sich geändert | Ruhendes, Kopie sichern, Bewegtes |
| `direkt` | drehende Lampe, Aufwärmen, keine Ruhekarte frei, `schatten=immer` | alles, ohne Kopie |

- **Was ruht, stellt `src/render/casters.ts` selbst fest**, einmal je Bild für die ganze Szene. Er vergleicht Weltmatrix, Geometrie, Instanzen, Material und den Anteil beim Ausblenden (`userData.shown`). Was sich ändert, gilt sofort als bewegt und nach 120 ruhigen Bildern wieder als ruhend. Skelette, `positionNode` und Masken von Flüssigkeiten sind immer bewegt. Anmelden muss man nichts.
- **Eine Änderung nur über ein `uniform` sieht er nicht**, wenn sie den Schatten verformt, ohne dass das Material `positionNode` oder `maskNode` hat. Dann `invalidateShadows()` rufen.
- **Raum einsetzen oder entfernen:** danach `invalidateShadows()`. Beim Aufwärmen liegt nur eine Portion der Netze im Bild, `warmPass.ts` zeichnet deshalb in `withoutShadowCache`. Dabei zeichnen auch dunkle Lampen ihre Karte, damit das erste Einschalten nicht stockt.
- Ruhendes liegt zusätzlich auf Ebene 29, Bewegtes auf 30. Beide sieht nur die Schattenkamera, `layers.set(0)` an einem Netz schadet nicht.
- **Schattenkörper:** Die Hautnetze einer Figur trennt nur das Material, im Schatten zählt die Form. `src/world/shadowBody.ts` verbindet sie deshalb je Schattenseite zu einem Netz auf Ebene 30, die Originale verlassen diese Ebene. `src/render/casterCovers.ts` entscheidet das jedes Bild neu: Ist ein Netz verborgen, löst es sich auf, blendet aus oder trägt es ein Material mit Maske, Verschiebung oder Durchsicht, wirft es selbst, und mit ihm alle Stücke dahinter. Der Weg `direkt` zeichnet immer die Originale. Auf Ebene 27 sieht nur das Aufwärmen den Körper, damit sein Programm bereitsteht.
- Ein Schattenkörper liegt neben den Figuren in der Szene, nicht unter ihrer Wurzel. Wer einer Figur ein Netz mit neuer Form gibt, muss nichts anmelden: Es wirft selbst.
- Es gibt zwei Ruhekarten, bei 2048² je 16 MB: für den Raum und den Nachbarn in der Türfahrt.
- Nur Räume mit Lichtdatei speichern zwischen. Mit `licht=alt` wird jede Karte ganz gezeichnet.

Prüfen: `npm run check -- schattenkarte` liest die Tiefe zurück (WebGPU und WebGL2), `npm run e2e:schatten` vergleicht das Bild im Spiel und zählt die Zeichenaufrufe. Meldung `shadow.cache-off`: Die Kopie ist gescheitert, das Spiel zeichnet wieder alles.

## Aufnahmen für Spiegelungen

`src/render/capture.ts` nimmt einen Raum in sechs Seiten auf (256 × 256) und macht daraus die Spiegelung. Gezeichnet wird in ein Ziel, das dem Hauptpass gleicht, mit dessen `mrt()`-Knoten. So gelten die Programme, die ohnehin entstehen. `PMREMGenerator.fromScene` zeichnet in ein einzelnes Ziel und übersetzte jedes Material ein zweites Mal, sofort, vor dem Titel: 75 Programme für alle Räume.

- **Ablauf:** Vor dem ersten Übersetzen bekommt jedes Material seine Spiegelung, noch leer und mit Stärke 0 (`capture.empty`, `setMirror`). Stehen die Programme eines Raums, ruft das Aufwärmen `warmed(raum)` der Teile unter `src/features` auf, dort nimmt `features/light` ihn auf. Danach wechselt nur die Stärke.
- **Vor dem Titel** kommt nur der Startraum dran, am Stück. Die übrigen folgen je nach ihrem Aufwärmen, eine Seite je Bild und nie während einer Fahrt. Erst mit seiner Spiegelung ist ein Raum bereit.
- **Weitere Aufnahmen** gehen jederzeit über `begin(szene, ort, ziel, drehung, flammen)`. Die erste baut ein Programm (die Kopie in den Würfel), jede weitere keines. Mit `drehung` liegen die Seiten in den Achsen des Raums.
- **Zustände:** Schaltet in einem Raum Licht oder kommt und geht ein Teil, nimmt `src/features/light/mirrors.ts` ihn neu auf, eine Seite je Bild, nie während einer Fahrt. Solange sich etwas ändert, folgt Aufnahme auf Aufnahme, zuletzt kommt eine, wenn alles steht. Flackern zählt nicht (`lightLevel(name, true)`). Räume, in denen Lio nicht ist, werden nachgeholt, sobald sie stehen. Aufnahmen je Lichtschicht zu mischen, bräuchte in der Rotunde sechsmal so viel Speicher und zeigte weder Vorhang noch Himmel.
- **Ohne eigene Spiegelung:** Während der Aufnahme ist die Spiegelung des Raums aus, sonst fiele jede weitere heller aus. Der umlaufende Strahl der Warnlampe ist auch aus, er stünde sonst still.
- **Flammen:** Die Effekte zeichnen sie in einem eigenen Durchgang, im Bild der Aufnahme fehlen sie. Der Schritt, der jede Seite in den Würfel kopiert, malt sie als leuchtende Punkte dazu (`src/render/captureGlow.ts`), verdeckt durch die Tiefe der Seite. Welche brennen, sagt `src/features/light/flames.ts`. Leuchtende Netze im Raum kosteten ein weiteres Programm im Hauptpass (113 statt höchstens 112, `e2e/loading.mjs`).
- **Speicher:** 4,2 MB je Raum (256 × 256, sechs Seiten, sechs Stufen), dazu einmal rund 10 MB zum Aufnehmen.
- **Schatten:** Es liegt nur der aufgenommene Raum im Bild, deshalb läuft jede Seite in `withoutShadowCache`. Der Hauptpass desselben Bilds zeichnet seine Karten danach neu, sonst fehlten darin die Figuren und ihr Schatten spränge, solange Licht umblendet. three teilt eine Karte nur unter Augen mit denselben Ebenen, deshalb hat das Auge der Aufnahme eine Ebene für sich (`CAPTURE_LAYER`). Preis: je Seite eine Karte mehr, in der Rotunde 105 Zeichenaufrufe (546 statt 441), nur solange aufgenommen wird.
- **Prüfung:** `npm run check -- spiegelung` zählt die Programme und vergleicht jede Seite mit `fromScene`, mit WebGPU und WebGL2, in Hoch und Niedrig. Dazu steht eine Kugel an drei Orten eines gedrehten Raums und muss dasselbe spiegeln wie mit einer Aufnahme an ihrem Ort. Gemalte Flammen müssen dort sitzen, wo eine leuchtende Kugel säße, und hinter einem Gegenstand verschwinden.
- **Beim Aktualisieren von three prüfen:** `_callDepth`, `nodeFrame.frameId`, `needsRefresh` in `ShadowBaseNode.js` (`capture.test.ts`, `unseen.test.ts`), der Schlüssel in `RenderContexts.js` und dass `fromCubemap` ein fertiges Ziel wieder füllt.
