# Mit der Engine arbeiten

Für Creative: vom eigenen Asset zur sichtbaren Szene. Stand 2026-12-06. Das Zielbild steht im [Autoren-Workflow](../../architektur/autoren-workflow.md), das Dateiformat im [Asset-Vertrag](../../architektur/asset-vertrag/README.md).

## Was schon geht

| Du willst … | Stand |
|---|---|
| einen Raum mit Ebenen sehen | geht |
| Figuren und Gegenstände im Raum sehen, nach Tiefe skaliert und richtig verdeckt | geht |
| Fehler in deinen Dateien finden | geht: im Browser und mit `npm run validate`, auch in SVG-Dateien und Animationen, siehe [Fehler lesen](#fehler-lesen) |
| Startdateien für Raum oder Figur anlegen | geht: `npm run scaffold -- room <raum-id>` bzw. `npm run scaffold -- character <figur-id>` (FA-DEV-09). Überschreibt nie etwas. Gegenstand und Rezept folgen. |
| Hotspot-Aktionen, Dialoge und Zwischensequenzen schreiben | geht: der Validator prüft Form, Verweise, Flags und Dialogknoten, aber nicht, was bei welchem Spielstand passiert |
| sehen, wo ein Flag oder Gegenstand gesetzt und gelesen wird, und Dialogverläufe als Diagramm | geht: `npm run graph -- --mermaid` schreibt `inhaltsgraph.md` in den Repo-Ordner, siehe [Inhaltsgraph](#inhaltsgraph) (FA-DEV-12) |
| Aktionen im Spiel ausprobieren | geht: Rechtsklick auf Hotspot, Figur oder Gegenstand öffnet das Kontextmenü mit „Ansehen“ und den Verben aus `room.json`. Nach der Auswahl läuft die Figur hin, dann laufen die Effekte, z. B. „Ansehen“ und „Reden“ mit Textblase, „Nehmen“ legt den Gegenstand ins Inventar. Ein Linksklick auf ein Ziel lässt die Figur zu dessen `walkTo`-Punkt laufen (FA-E-05, FA-E-06, FA-G-09). Mit Gegenständen im Inventar stehen dort „Gegenstand benutzen …“ bzw. „Geben …“, siehe nächste Zeile. |
| Gegenstände anwenden, geben und kombinieren | geht: „Gegenstand benutzen …“ (bei Figuren „Geben …“) im Kontextmenü zeigt die Gegenstände des Inventars, nach der Wahl läuft die Figur hin, dann laufen die Effekte aus `useItem` am Hotspot bzw. `give` an der Figur (FA-E-14). Rechtsklick auf einen Gegenstand im Inventar: „Ansehen“ sagt `description`, „Kombinieren mit …“ führt `combine` aus `item.json` aus, in beiden Reihenfolgen (FA-E-15), „Benutzen mit …“ nimmt ihn in die Hand, der nächste Klick auf ein Ziel wendet ihn an. Ohne Eintrag erscheinen die Standardtexte aus `game.json`, nichts wird verbraucht. Verbrauchen geht nur mit `removeItem` im Eintrag. |
| Dialoge im Spiel abspielen | geht: `startDialog` an einem Verb, z. B. `talk`. Die Zeilen erscheinen als Textblasen (ein Klick überspringt eine Zeile), danach unten die Auswahl mit den Optionen, deren `if` erfüllt ist. Ein Klick wählt (FA-E-19). Ohne Kontextmenü starten: Browser-Konsole, `window.__engine.runEffects([{ "type": "startDialog", "dialog": "<dialog-id>" }])`. Direkt an einem Knoten starten: `http://localhost:5173/?dialog=<dialog-id>&node=<knoten>` öffnen, ohne `node` am Startknoten. Ein unbekannter Dialog oder Knoten erscheint im Fehler-Overlay als `content.ref-missing`. Nur im Entwicklungsmodus (FA-DEV-13) |
| Zwischensequenzen abspielen (`startCutscene`) | geht: die Schritte laufen ohne Eingabe nacheinander. Figuren laufen (`walkTo` mit `character` oder Spielfigur, zu Punkt oder Hotspot), drehen sich (`face`), spielen eine Animation aus `animations.json` einmal (`playAnimation`), sprechen, warten. Ein Klick überspringt den Rest: Flags, Inventar und Positionen gelten sofort, Texte entfallen. Eine Nebenfigur steht nach dem Betreten oder Neuladen wieder an ihrer Platzierung. Ausprobieren in der Browser-Konsole mit `window.__engine.runEffects([{ "type": "startCutscene", "cutscene": "<sequenz-id>" }])` (FA-E-20) |
| eine Zwischensequenz ab einem Schritt ansehen | geht: `http://localhost:5173/?cutscene=<sequenz-id>&step=<n>` öffnen. Schritt 0 ist der erste. Die Schritte davor sind sofort erledigt wie nach einem Klick zum Überspringen, ab Schritt n läuft die Sequenz normal. Ohne `step` beginnt sie vorn. Unbekannte Sequenz oder ungültiger Schritt erscheinen im Fehler-Overlay (`content.ref-missing`, `cutscene.step-invalid`). Nur im Entwicklungsmodus (FA-DEV-14) |
| die Figur laufen lassen | geht: in den Raum klicken. Die Figur geht um Hindernisse herum, bei einem Klick außerhalb der Fläche zum nächsten Punkt darauf, und zeigt die Ansicht ihrer Laufrichtung (FA-E-07, FA-E-08, FA-E-09, FA-E-11). Sie spielt dabei `walk`, im Stehen `idle` (FA-E-12). |
| Figuren sprechen lassen (`say`) | geht: Textblase über dem Kopf in der `textColor` der Figur, die Figur spielt `talk`. Die Dauer kommt aus `text` in `game.json`, ein Klick überspringt den Text (FA-E-18). Auslösen über „Ansehen“ oder „Reden“ im Kontextmenü oder in der Browser-Konsole mit `window.__engine.runEffects([{ "type": "say", "text": "Hallo." }])` |
| Raumteile je nach Spielstand zeigen (`parts` mit `visibleIf`) | geht: ein Teil erscheint oder verschwindet, sobald sich ein Flag ändert. Ausprobieren über eine Aktion mit `setFlag` im Kontextmenü oder in der Browser-Konsole mit `window.__engine.setFlag("<flag>")` (FA-E-23) |
| Gegenstände aufnehmen und im Inventar sehen | geht: „Nehmen“ im Kontextmenü des Gegenstands, er verschwindet aus dem Raum (FA-G-09). Das Inventar oben links zeigt jedes `icon.svg` mit Anzahl (FA-G-10). Questgegenstände gibt es höchstens `maxCount` Mal (FA-G-07) |
| in einen anderen Raum wechseln (Ausgang-Hotspot mit `exit` in `room.json`) und beim Betreten etwas tun (`onEnter`) | geht: Linksklick auf den Ausgang, die Figur läuft zu dessen `walkTo`-Punkt, dann erscheint der Zielraum mit der Figur am `spawn`. Ist `exit.if` nicht erfüllt, laufen stattdessen die Effekte aus `exit.else`. `onEnter` des Raums läuft beim Spielstart und bei jedem Betreten. Ein ungültiger Zielraum zeigt den Fehlerraum, zurück geht es über die Browser-Konsole mit `window.__engine.runEffects([{ "type": "changeRoom", "room": "<raum-id>", "spawn": "<spawn>" }])` (FA-E-16). Zwei Räume, die sich per `onEnter` gegenseitig zurückschicken, meldet die Engine als `effect.loop` |
| Teile im Raum bewegen (`animations` in `room.json`, z. B. Flamme, Blasen) | geht: jede Raumanimation läuft in Schleife, solange ihr Teil sichtbar ist (FA-E-24) |
| das Spielende zeigen (`endGame`) | geht: der Endbildschirm zeigt den Titel aus `game.json` und „Ende“, danach reagiert der Raum nicht mehr. Ausprobieren über eine Aktion mit `endGame` in `room.json` (z. B. ein Verb im Kontextmenü oder ein `useItem`-Eintrag) oder in der Browser-Konsole mit `window.__engine.runEffects([{ type: "endGame" }])`. Ein eigener Abschlusstext geht noch nicht. Neu starten: Seite neu laden (FA-E-22) |
| Animationen einer Figur ansehen | geht: in der Figuren-Vorschau, siehe [Figuren und Gegenstände](#figuren-und-gegenstände) |
| eine Figur auf einer Bühne laufen sehen | geht: im Testraum, siehe [Figuren und Gegenstände](#figuren-und-gegenstände) |
| Änderungen sehen, ohne von vorn zu spielen | geht: Speichern unter `content/` zeigt die Änderung ohne Neuladen. Raum, Position der Figur, Flags und Inventar bleiben (FA-DEV-08). |
| den Lösungsweg aufzeichnen | geht: durchspielen, dann im Rekorder **Lösungsweg speichern**, siehe [Lösungsweg aufzeichnen](#lösungsweg-aufzeichnen) (FA-DEV-11) |
| Koordinaten mit der Maus setzen | teilweise: die begehbare Fläche im Raum-Overlay, Drehpunkte in der Figuren-Vorschau (FA-DEV-10). Spawns, `walkTo`, Tiefe und Basislinien noch im JSON. |

## Einmal einrichten

1. [Node 22](https://nodejs.org/) in Version 22.18 oder neuer und Git installieren. Unter Windows für `make` zusätzlich `scoop install make`.
2. Das Repo klonen und im Ordner `make setup` ausführen. Ohne `make` geht auch `npm ci`.
3. `npm run dev` starten und die angezeigte Adresse im Browser öffnen, meist `http://localhost:5173`.

Solange `content/` leer ist, zeigt das Spiel den Fehler `content.game-missing`. Das ist richtig so.

## Wo deine Dateien liegen

```
content/
  game.json                            Titel, Startraum, Spielfigur
  rooms/<raum-id>/room.svg             Grafik mit Ebenen und Hotspots
  rooms/<raum-id>/room.json            Fläche, Tiefe, Spawns, Hotspots, Platzierungen
  characters/<figur-id>/character.svg  drei Ansichten, Teile, Anker
  characters/<figur-id>/character.json Name, Größe, Textfarbe, Drehpunkte
  characters/<figur-id>/animations.json Animationen je Ansicht, darf vorerst fehlen
  items/<gegenstand-id>/item.json      Name, Beschreibung, Typ, Höchstmenge, Kombinationen
  items/<gegenstand-id>/world.svg      Gegenstand im Raum, mit Anker
  items/<gegenstand-id>/icon.svg       Inventar-Icon, viewBox 0 0 128 128, Pflicht
  items/quest/<gegenstand-id>/…        wie oben, nach Typ geordnet
  items/alchemie/<gegenstand-id>/…     wie oben, nach Typ geordnet
  props/<kategorie>/<prop-id>/…        Deko: prop.json und prop.svg, wiederverwendbar
  dialogs/<dialog-id>.json
  cutscenes/<sequenz-id>.json
```

IDs bestehen aus Kleinbuchstaben, Ziffern und Bindestrichen, Umlaute als `ae`, `oe`, `ue`, `ss`. Der Ordnername ist die ID. Ein Gegenstand liegt flach oder im Typordner `quest/` bzw. `alchemie/`, siehe [Gegenstand](../../architektur/asset-vertrag/gegenstand.md). Props beschreibt [Prop](../../architektur/asset-vertrag/prop.md): Ein Prop ist Deko ohne Verben, die `room.json` unter `props` beliebig oft platziert, auch gespiegelt.

## Einen Raum sichtbar machen

1. **Grafik:** `room.svg` mit viewBox `0 0 1920 1080`, oberste Gruppen `layer-background`, optional `layer-mid-<name>` und `layer-foreground`, Klickflächen als `hotspot-<name>` in der Gruppe `hotspots`. Keine `<style>`- und `<text>`-Elemente, Farben als Attribute. Details: [Raum](../../architektur/asset-vertrag/raum.md).
2. **Beschreibung:** In Prosa nach der [Vorlage](../../architektur/autoren-workflow.md#vorlage-prosa-beschreibung) aufschreiben, was der Raum kann.
3. **JSON schreiben lassen:** Claude Code im Repo starten und die Beschreibung mit „Raum anlegen“ geben. Der Skill `raum-anlegen` schreibt `room.json` und, falls nötig, `game.json`. Er fragt nach, statt zu raten.
4. **Ansehen:** `npm run dev`. Fehler erscheinen unten in einer roten Liste mit Code und Datei, nach jedem Speichern ohne Neuladen.
5. **Feinschliff:** Die begehbare Fläche im Raum-Overlay setzen (siehe unten). Andere Positionen (`walkTo`, Spawns, Basislinien) im JSON anpassen, speichern, im Browser ansehen. Die Figur bleibt dabei stehen, wo sie gerade ist.

## Begehbare Fläche mit der Maus setzen

Nur mit `npm run dev`, im fertigen Spiel gibt es das Overlay nicht.

1. Oben rechts auf **Raum-Overlay** klicken. Die begehbare Fläche erscheint blau über dem Raum, Löcher rot, jeder Eckpunkt als weißer Kreis. Mit der Maus über einem Punkt siehst du seine Koordinaten.
2. Punkte ziehen. Koordinaten sind ganze Zahlen im Raum (0–1920 × 0–1080).
3. **Speichern** schreibt die Punkte in `room.json` des Raums, sonst nichts. Das Spiel lädt die Änderung sofort. **Verwerfen** holt die Fläche aus der Datei zurück.
4. `npm run validate` ausführen. Liegt danach ein Spawn oder `walkTo` außerhalb der Fläche, meldet der Validator `room.point-outside-walkable`.

Neue Punkte anlegen oder löschen geht noch nicht. Dafür die Punktliste in `walkable` im JSON ändern.

## Lösungsweg aufzeichnen

Nur mit `npm run dev`. Der Rekorder merkt sich ab dem Spielstart jeden Klick, der im Spiel etwas auslöst.

1. Seite neu laden, damit die Aufnahme am Start beginnt. Dann das Spiel normal spielen.
2. Unten rechts auf **Rekorder** klicken. Du siehst, wie viele Schritte aufgezeichnet sind.
3. Optional: eine ID eintragen (z. B. `kiste-offen`) und **Checkpoint** klicken. Der Checkpoint gilt für den letzten Schritt.
4. Warten, bis die Figur steht und niemand mehr spricht. Dann **Lösungsweg speichern**. Das ersetzt `content/walkthrough.json`.
5. Prüfen: `node tools/content/demoPlay.mjs content` spielt den Lösungsweg ohne Browser ab. Reicht er noch nicht bis zum Spielende, meldet er `walkthrough.unsolvable`.

Der Rekorder lehnt das Speichern ab, wenn sich der Weg nicht genau nachspielen lässt: Du hast etwas über die Browser-Konsole geändert (`window.__engine.setFlag`, `runEffects`), eine Datei unter `content/` geändert oder zwei Gegenstände kombiniert, während die Figur noch lief. Dann neu laden und neu aufnehmen, beim Kombinieren vorher stehen bleiben.

## Figuren und Gegenstände

- Eine Figur ist **eine** `character.svg` mit drei Gruppen `view-side` (blickt nach rechts), `view-front`, `view-back`. In jeder Ansicht liegt genau ein Element `data-part="anchor"` am Fußpunkt. Bewegliche Teile tragen `data-part`, z. B. `kopf`, `arm-links`. Details: [Figur](../../architektur/asset-vertrag/figur.md).
- `height` in `character.json` ist die Höhe der viewBox in Raumeinheiten bei Skalierung 1. Wie groß die Figur im Raum erscheint, bestimmt zusätzlich die Tiefe des Raums.
- **Animationen ansehen:** `npm run dev` starten und `http://localhost:5173/?dev=figuren` öffnen (Port wie angezeigt). Die Figuren-Vorschau zeigt je Figur jede Animation aus `animations.json` in jeder Ansicht, in der sie definiert ist. „Abspielen“ startet sie, „Stopp“ setzt die Figur in die Ruhepose zurück. Nach einer Änderung an `animations.json` die Seite neu laden. Die Vorschau gibt es nur im Entwicklungsmodus (FA-DEV-15).
- **Drehpunkte setzen:** In der Figuren-Vorschau bei einer Figur auf **Drehpunkte setzen** klicken. Je Ansicht erscheint die Figur mit einem Kreis je Teil: weiß gesetzt, hohl noch nicht gesetzt (er steht dann in der Mitte des Teils), gelb geändert. Kreise ziehen, dann **Drehpunkte speichern**. Das schreibt nur die geänderten Werte nach `pivots.<ansicht>.<teil>` in `character.json`, die Vorschau spielt danach ohne Neuladen mit den neuen Drehpunkten. Die Koordinaten gelten im Koordinatensystem des Elements, in dem das Teil liegt, wie im [Asset-Vertrag](../../architektur/asset-vertrag/figur.md) (FA-DEV-10).
- **Figur auf der Bühne ansehen:** `http://localhost:5173/?dev=testraum` öffnen. Links die Figur wählen, ein Klick auf die Bühne lässt sie dorthin laufen, wie im Spiel mit Tiefe und Lauf-Animation. Die Einstellungen stehen in der Adresse, ein Link zeigt anderen dieselbe Ansicht. Gespeicherte Änderungen an Figur-Dateien erscheinen ohne Neuladen, die Figur bleibt stehen, wo sie war. Fehlt `animations.json`, sagt das Feld links das. Nur im Entwicklungsmodus ([Testraum](../../architektur/testraum.md)). Die Felder links:
  - **Assets einsetzen:** weitere Figuren und Gegenstände mit `world.svg` setzen und ziehen, „Alle aufstellen“ stellt sie zum Größenvergleich nebeneinander. Ein Klick wählt einen Akteur für die anderen Felder, ein Doppelklick auf eine Figur macht sie zur Spielfigur.
  - **Animation:** jede Animation einmal oder in Schleife, Blickrichtung setzen, sprechen lassen.
  - **Zeit:** Pause (Leertaste), Einzelschritt (Punkt), Tempo 0,1 bis 2. Schleife plus Zeitlupe zeigt, ob Füße rutschen.
  - **Hilfslinien:** begehbare Fläche, Weg, Fußpunkt, Drehpunkte, Rahmen, Tiefenlinien, dazu Position, Tiefenskalierung, Tempo und die Strecke je Durchlauf der Laufanimation.
  - **Werte:** `height`, `speed` und die `duration` jeder Animation ändern. Das wirkt sofort, in die Datei kommt es erst mit „Speichern“, und dort ändern sich nur die Zeilen mit diesen Werten.
  - **Bühne:** das Studio oder ein Raum des Inhalts mit seinen Props, mit Schaltern für die Flags des Raums.
  - **Asset-Galerie** (Reiter über der Bühne): alle Gegenstände, Räume, Figuren je Ansicht und Props mit Kategorie und Tags, auf hellem, dunklem oder kariertem Grund. „Auf die Bühne“ macht eine Figur zur Spielfigur, einen Raum zur Bühne und setzt einen Gegenstand mit `world.svg`. Icons und Props haben den Knopf nicht.
- **3D-Figur ansehen:** `npm run figurenraum` starten und die Lieferung in den Browser ziehen, siehe [Figur im Licht des Spiels ansehen](figur-im-licht-ansehen.md) (FA-DEV-28).
- **Die vorhandenen Figuren aus den Generatoren** (`creative/temp`) passen noch nicht: eine Datei je Ansicht, CSS-Klassen, kein `data-part`, kein Anker. Ein Export-Schritt in den Generatoren soll sie umwandeln. Bis er steht, sind sie im Spiel nicht nutzbar.
- Ein **Gegenstand** braucht eine gültige `item.json` mit `name`, `description` (Text bei „Ansehen“) und `type`: `quest` oder `splitter` mit `maxCount` (Höchstmenge ≥ 1) oder `alchemie` ohne `maxCount`. Ohne sie gibt es den Gegenstand nicht, auch wenn `world.svg` da ist. Pflicht ist außerdem `icon.svg` mit viewBox `0 0 128 128` (sonst `item.icon-missing`). Liegt der Gegenstand in einem Raum, kommt `world.svg` mit genau einem `data-part="anchor"` dazu. Details: [Gegenstand](../../architektur/asset-vertrag/gegenstand.md) (FA-G-11). Ein Gerüst für Gegenstände gibt es noch nicht.

## Dialoge und Zwischensequenzen

Gespräch oder kleine Szene skizzieren und Claude Code mit „Dialog anlegen“ bzw. „Zwischensequenz anlegen“ geben. Die Skills `dialog-anlegen` und `zwischensequenz-anlegen` schreiben die Dateien, schließen sie an Figur oder Hotspot an und prüfen sie. Dialoge (FA-E-19) und Zwischensequenzen (FA-E-20) spielt das Spiel ab. Der Validator meldet schon beim Schreiben:

- Knoten, die man nie erreicht, oder Gespräche ohne Ausgang,
- Flags, die gelesen, aber nie gesetzt werden,
- Verweise auf Figuren, Gegenstände, Räume oder Dialoge, die es nicht gibt.

### Inhaltsgraph

`npm run graph -- --mermaid` erzeugt `inhaltsgraph.md` im Repo-Ordner (für einen anderen Inhaltsordner `npm run graph -- demo --mermaid`). Ansehen in einer Markdown-Vorschau, die Mermaid darstellt, oder einen Diagrammblock auf [mermaid.live](https://mermaid.live) einfügen. Die Datei zeigt:

- **Nie gesetzte Flags** mit Datei und Ort.
- **Flags und Gegenstände:** Pfeil von der Datei zum Flag heißt „setzt“, gestrichelt „löscht“, vom Flag zur Datei „liest“. Bei Gegenständen steht der Effekt am Pfeil, z. B. `addItem`, `pickUp`, `placed` (im Raum platziert), `hasItem`, `useItem`, `give`, `combine`. „Standard“ heißt: „Nehmen“ eines Gegenstands ohne eigene `verbs`, das steht nicht in der Datei, setzt aber `item.<raum>.<gegenstand>.taken`.
- **pickUp ohne festen Raum:** `pickUp` in Dialog oder Zwischensequenz nimmt den Gegenstand im Raum, in dem es gerade läuft. Welches taken-Flag es setzt, steht deshalb nur hier.
- **Je Dialog** die Knoten, die Optionen als Pfeile und „Ende“, auch für Knoten ohne Optionen.

Die Datei wird nicht eingecheckt, nach jeder Änderung neu erzeugen. Ohne `--mermaid` kommt der Graph als JSON ins Terminal, für Agenten und Skripte.

## Fehler lesen

Jeder Fehler hat die Form `<code> <datei> <ort>: <meldung>`, z. B.

```
content.ref-missing content/rooms/labor/room.json hotspots.hotspot-tuer.exit: Raum „keller“ gibt es nicht
```

Alle Codes stehen in den [Fehlercodes](../../architektur/asset-vertrag/fehlercodes.md). `npm run validate` prüft auch die SVG-Dateien und Animationen, z. B. verbotene Elemente, IDs, Ebenen, Hotspots und Raumteile im Abgleich mit `room.json`, Ansichten und Anker von Figuren, Drehpunkte und Keyframes. `animations.json` darf vorerst fehlen, aber jede Animation, die ein `playAnimation` nennt, muss darin stehen (`content.animation-missing`). `make ci` führt denselben Validator über `demo/` und `content/` aus, ein Fehler dort macht den Lauf rot.

Ist ein Raum ungültig, zeigt das Spiel an seiner Stelle den **Fehlerraum**: Fehlercode, Datei und Meldung, z. B. `content.schema content/rooms/labor/room.json`. Das Spiel stürzt nicht ab. Datei korrigieren, dann erscheint der Raum wieder.

## Abgeben

Wie bei allen Änderungen: eigener Branch, Pull Request, Review durch eine andere Person ist freiwillig ([Entwicklungsprozess](../../prozess/entwicklungsprozess.md#review-freiwillig)). Vor dem PR muss `npm run validate` 0 Fehler melden.
