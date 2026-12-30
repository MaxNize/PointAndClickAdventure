# Einen Raum bauen

Vom leeren Ordner bis zur Abnahme, für Entwickler und Agenten. Du baust ein Übungsspiel mit zwei Räumen: Im Keller steht ein Fass, der Hausmeister erlaubt dir, es zu öffnen, danach geht es durch die Tür in den Flur. Am Ende löschst du alles wieder.

Was jedes Feld bedeutet, steht im [Vertrag für Räume](../vertrag/raum.md). Neue Wörter erklärt der [Überblick](01-ueberblick.md#begriffe). Alle Befehle laufen in `engine3d/`. Vorher einmal `npm ci` im Wurzelordner und `npm run assets`, das baut alle vorhandenen Modelle.

**Schneller:** `npm run neu` legt einen grauen Raum mit einem Befehl an, siehe [Gerüst](11-geruest.md). Hier baust du von Hand und lernst, was in den Dateien steht.

**Reihenfolge:** erst grau und spielbar, dann schön. Fehler im Grundriss willst du finden, bevor jemand Modelle baut.

## 1. Ordner und Spiel

Ein Spiel ist eine Zeile in `GAMES` in `tools/lib/games.mjs`: `uebung: { content: "uebung/content", world: "uebung/world3d", title: "Übung" },`

`uebung/content/game.json` nennt Startraum, Spielfigur und die Sätze, die immer passen:

```json
{ "schemaVersion": 1, "title": "Übung", "startRoom": "uebung-keller", "startSpawn": "start", "player": "vita", "text": { "minMs": 1500, "msPerChar": 70 },
  "defaults": { "look": "Nichts Besonderes.", "useItem": "Das bringt hier nichts.", "give": "Das brauche ich nicht.", "combine": "Das passt nicht." } }
```

Figuren schreibst du nicht ab, du kopierst sie: `npm run spiel:figuren -- uebung vita domus-lignum-hausmeister`.

## 2. Was geschieht: `room.json`

Miss zuerst auf Papier. 200 Einheiten sind 1 m, `x` geht nach rechts, `y` von der Rückwand nach vorn. Der Keller ist 5 × 4 m groß, also 1000 × 800.

`uebung/content/rooms/uebung-keller/room.json`:

```json
{ "schemaVersion": 1, "id": "uebung-keller", "name": "Keller",
  "walkable": { "outer": [[60, 270], [940, 270], [940, 740], [60, 740]] }, "depth": { "far": { "y": 270, "scale": 1 }, "near": { "y": 740, "scale": 1 } },
  "spawns": { "start": { "x": 480, "y": 600, "facing": "back" }, "von-flur": { "x": 500, "y": 330, "facing": "front" } },
  "parts": { "deckel-offen": { "visibleIf": { "flag": "uebung.fass-offen" } } }, "hotspots": {
    "hotspot-fass": { "name": "Fass", "walkTo": { "x": 760, "y": 300 }, "facing": "back",
      "verbs": { "look": [{ "type": "say", "text": "Ein Fass. Der Deckel sitzt locker." }], "open": [{ "type": "if", "cond": { "flag": "uebung.gefragt" }, "then": [{ "type": "setFlag", "flag": "uebung.fass-offen" }, { "type": "say", "text": "Offen." }], "else": [{ "type": "say", "text": "Ich frage lieber zuerst." }] }] } },
    "hotspot-tuer-flur": { "name": "Tür zum Flur", "walkTo": { "x": 500, "y": 290 }, "facing": "back", "verbs": { "look": [{ "type": "say", "text": "Dahinter liegt der Flur." }] },
      "exit": { "room": "uebung-flur", "spawn": "von-keller", "if": { "flag": "uebung.fass-offen" }, "else": [{ "type": "say", "text": "Erst das Fass." }] } } },
  "characters": [{ "character": "domus-lignum-hausmeister", "x": 230, "y": 200, "facing": "front", "walkTo": { "x": 320, "y": 330 },
    "verbs": { "look": [{ "type": "say", "text": "Der Hausmeister." }], "talk": [{ "type": "setFlag", "flag": "uebung.gefragt" }, { "type": "say", "text": "Mach es ruhig auf.", "speaker": "domus-lignum-hausmeister" }] } }] }
```

- **Begehbar** ist nur `walkable`. Fass und Hausmeister stehen außerhalb. Jedes `walkTo` und jeder Ankunftsort (`spawns`) liegt mindestens 10 Einheiten vom Rand der Fläche. Um Figuren braucht `walkable` kein Loch: Die Spielfigur geht nach einem Klick und hinter einer Tür von selbst um sie herum. In einer Zwischensequenz geht sie den kürzesten Weg, dort legst du ihn mit mehreren `walkTo` außen herum. Soll sie ein Ding von dort ansehen, wo sie steht, bekommt es `"lookFromAfar": true` ([Vertrag](../../../docs/architektur/asset-vertrag/raum.md#roomjson)).
- `scale` in `depth` bleibt auf 1. Eine Zeichnung `room.svg` brauchst du nicht.
- Alle Felder, Verben und Aktionen: [Asset-Vertrag](../../../docs/architektur/asset-vertrag/raum.md) und [Aktionen](../../../docs/architektur/asset-vertrag/aktionen.md).

## 3. Wie es aussieht: `base.json`

`uebung/world3d/uebung-keller/base.json`:

```json
{ "schemaVersion": 1, "id": "uebung-keller",
  "frame": { "position": [0, 0, 0], "rotationY": 0, "height": 3, "outline": [[0, 0], [1000, 0], [1000, 800], [0, 800]] },
  "cameras": { "standard": { "position": [2.5, 1.9, 8.2], "target": [2.5, 1.2, 1], "fov": 34 } }, "doors": { "hotspot-tuer-flur": { "asset": "uebung-tuer", "leaf": -100 } },
  "assets": [{ "id": "uebung-tuer", "at": [500, 0] },
    { "id": "uebung-fass", "at": [760, 170], "grey": [
      { "box": [0.7, 0.75, 0.7], "at": [0, 0.375, 0], "hotspot": "hotspot-fass" },
      { "box": [0.6, 0.04, 0.6], "at": [0.4, 0.95, 0], "part": "deckel-offen", "color": "#8a6a4a" }] }],
  "hotspots": { "hotspot-tuer-flur": { "node": "hotspot:hotspot-tuer-flur" }, "hotspot-fass": { "node": "hotspot:hotspot-fass" } } }
```

- Boden, Wände, Decke und Türblatt baut die Engine von selbst. Alles andere ist ein [Graukasten](../vertrag/raum.md#graukästen).
- **Zwei Maße:** `outline` und `at` eines Assets stehen in Einheiten. Kameras, Höhen und alles unter `grey` stehen in Metern.
- Die **Kamera** steht vorn außerhalb des Raums und schaut nach hinten. Die Vorderwand sieht sie nicht. Mehr unter [Kamera](../vertrag/kamera.md#standardansicht).

## 4. Die Tür und der zweite Raum

Eine Tür steht in beiden Räumen, und beide Räume liegen in derselben Welt. `uebung/content/rooms/uebung-flur/room.json`:

```json
{ "schemaVersion": 1, "id": "uebung-flur", "name": "Flur",
  "walkable": { "outer": [[60, 260], [840, 260], [840, 640], [60, 640]] }, "depth": { "far": { "y": 260, "scale": 1 }, "near": { "y": 640, "scale": 1 } },
  "spawns": { "von-keller": { "x": 450, "y": 320, "facing": "front" } }, "hotspots": {
    "hotspot-tuer-keller": { "name": "Tür zum Keller", "walkTo": { "x": 450, "y": 280 }, "facing": "back", "verbs": { "look": [{ "type": "say", "text": "Zurück in den Keller." }] }, "exit": { "room": "uebung-keller", "spawn": "von-flur" } },
    "hotspot-kiste": { "name": "Kiste", "walkTo": { "x": 700, "y": 290 }, "facing": "back", "verbs": { "look": [{ "type": "say", "text": "Eine Kiste." }], "open": [{ "type": "endGame" }] } } } }
```

`uebung/world3d/uebung-flur/base.json`:

```json
{ "schemaVersion": 1, "id": "uebung-flur",
  "frame": { "position": [4.75, 0, -0.4], "rotationY": 180, "height": 3, "outline": [[0, 0], [900, 0], [900, 700], [0, 700]] },
  "cameras": { "standard": { "position": [2.25, 1.9, 7.3], "target": [2.25, 1.2, 1], "fov": 34 } }, "doors": { "hotspot-tuer-keller": { "asset": "uebung-tuer", "leaf": -100 } },
  "assets": [{ "id": "uebung-tuer", "at": [450, -80], "rotationY": 180 },
    { "id": "uebung-kiste", "at": [700, 150], "grey": [{ "box": [0.8, 0.5, 0.5], "at": [0, 0.25, 0], "hotspot": "hotspot-kiste" }] }],
  "hotspots": { "hotspot-tuer-keller": { "node": "hotspot:hotspot-tuer-keller" }, "hotspot-kiste": { "node": "hotspot:hotspot-kiste" } } }
```

**So findest du `position` und `at`:** Beide Räume haben die Tür in ihrer Rückwand, also steht der Flur um 180° gedreht dahinter. Zwischen Räumen liegt immer eine 40 cm dicke Wand. Die Tür sitzt in der Wandfläche des Kellers, vom Flur aus 80 Einheiten hinter seiner Rückwand: `at` ist `[450, -80]`. In der Welt steht sie bei x 2,5 und z 0. Für `position` gilt mit `at` in Metern:

| `rotationY` des Raums | 0 | 180 (hier) | 90 | −90 |
|---|---|---|---|---|
| `position` x | Tür x − `at` x | Tür x + `at` x = 2,5 + 2,25 | Tür x − `at` y | Tür x + `at` y |
| `position` z | Tür z − `at` y | Tür z + `at` y = 0 − 0,4 | Tür z + `at` x | Tür z − `at` x |

`rotationY` von Raum und Tür ergeben zusammen in beiden Räumen denselben Winkel, hier 0 + 0 und 180 + 180. Passt etwas nicht, meldet die Prüfung `room3d.door-offset`.

## 5. Lösungsweg und erster Start

`uebung/content/walkthrough.json` löst das Spiel Schritt für Schritt. Die Prüfung spielt es durch.

```json
{ "schemaVersion": 1, "steps": [
  { "do": "interact", "target": "domus-lignum-hausmeister", "verb": "talk" }, { "do": "interact", "target": "hotspot-fass", "verb": "open" },
  { "do": "exit", "target": "hotspot-tuer-flur" }, { "do": "interact", "target": "hotspot-kiste", "verb": "open" }] }
```

```bash
npm run check -- room3d inhalt     # Sekunden. Muss ohne FEHLER enden
npm run spiel -- uebung            # http://127.0.0.1:5301/
npm run e2e:start -- --spiel uebung    # löst das Spiel mit echten Mausklicks, braucht eine Grafikkarte
```

Eine Warnung nennt, was noch fehlt, etwa ein Modell oder sein Knoten. Im grauen Raum ist das normal. Ein Fehler nennt Datei, Stelle und Code. Den Code schlägst du unter [Fehlercodes](../vertrag/fehlercodes.md) nach.

**Halt.** Jetzt spielt jemand anderes den grauen Raum. Stimmen Größe, Wege und Rätsel? Danach wird jede Änderung teurer.

## 6. Möbel: vom Kasten zum Modell

Ein Modell heißt wie sein Eintrag in `assets`. Gibt es `assets-out/<id>.glb`, zeigt das Spiel das Modell statt der Kästen. Das Fass gibt es schon: Schreib in `base.json` `fass` statt `uebung-fass`. Lass die `grey`-Kästen stehen. Das Modell hat einen Drehpunkt `pivot:deckel`. Was sich wann bewegt, steht in einer eigenen Datei je Thema. `uebung/world3d/uebung-keller/fass.json`:

```json
{ "schemaVersion": 1,
  "motions": { "deckel": { "type": "pose", "node": "pivot:deckel", "a": {}, "b": { "ry": 40, "y": 0.02 }, "hz": 2, "damping": 0.6 } }, "parts": { "deckel-offen": { "drives": [{ "do": "pose", "motion": "deckel" }] } } }
```

- Welche Knoten ein Modell hat, steht unter `nodes` in `assets-out/<id>.report.json`. Fehlt die Datei, hilft `npm run assets -- fass`. Alle Bewegungen: [Vertrag](../vertrag/raum.md#zustände-und-bewegung).
- Ein neues Modell baust du nach [Assets bauen](../assets-bauen.md). Es braucht für jeden Hotspot denselben Klickkörper wie der Kasten.

## 7. Hülle

Das Modell für Boden, Wände und Decke heißt immer `<raum>-huelle`, steht bei `[0, 0]` und löst die grauen Wände ab. Die Öffnung einer Tür ist 1,10 m breit und 2,35 m hoch. `assets-src/uebung-keller-huelle/index.ts`:

```ts
import { defineAsset, type V3 } from "../kit/index.ts";

const W = 5, D = 4, H = 3, T = 0.2, SUNK = 0.08, DOOR = { x: 2.5, half: 0.55, height: 2.35 };
export default defineAsset({
  id: "uebung-keller-huelle", budget: { triangles: 500, size: [W + 2 * T, H + 2 * T, D + T] },
  build(kit) {
    /** Kasten von Ecke a zu Ecke b */
    const slab = (a: V3, b: V3) => kit.place(kit.bevelBox(b[0] - a[0], b[1] - a[1], b[2] - a[2], { bevel: 0, rim: 0 }), { at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2] });
    const [from, to] = [DOOR.x - DOOR.half, DOOR.x + DOOR.half];
    const back = [slab([-T, -SUNK, -T], [from, H, 0]), slab([to, -SUNK, -T], [W + T, H, 0]), slab([from, DOOR.height, -T], [to, H, 0])];
    const rest = [slab([-T, -SUNK, 0], [0, H, D]), slab([W, -SUNK, 0], [W + T, H, D]), slab([-T, H, -T], [W + T, H + T, D])];
    return kit.group(kit.mesh(kit.uv(kit.merge(...back, ...rest), "wall"), "putz"), kit.mesh(slab([-T, -T, -T], [W + T, 0, D]), "dielen"));
  },
});
```

Dazu in `base.json` als erster Eintrag unter `assets`: `{ "id": "uebung-keller-huelle", "at": [0, 0] }`. Dann `npm run assets -- uebung-keller-huelle` und `npm run check -- assets room3d`.

Hier fehlt die Vorderwand, zum Üben genügt das. Echte Hüllen haben eine, deren Vorderseite nach innen zeigt: So schaut die Kamera von außen hindurch. Vorbild: `assets-src/zimmer-huelle`.

## 8. Licht

Ohne eigene Werte leuchtet ein einfaches Arbeitslicht. Stell die Standardkamera fertig ein, dann das Licht. `uebung/world3d/uebung-keller/lights.json`:

```json
{ "schemaVersion": 1,
  "look": { "ambient": { "sky": "#94809c", "ground": "#5e4a78", "intensity": 0.6 }, "environment": { "from": [2.5, 1.6, 2], "intensity": 0.5 },
    "picture": { "exposure": 1, "bloom": 0.24, "godrays": 0, "haze": "#ff8c4e", "vignette": 0.4, "occlusion": 0.9 } },
  "lights": {
    "lampe": { "type": "spot", "position": [2.3, 2.8, 2.2], "target": [2.6, 0, 1.4], "color": "#ffc386", "intensity": 70, "range": 8, "shadow": "static" },
    "glut": { "type": "point", "node": "light:fass", "color": "#ff9a40", "intensity": 3, "range": 4, "bake": "full" } } }
```

Zum Einregeln: `npm run licht -- uebung-keller --entwurf`. Vor dem Commit ohne `--entwurf`, bei großen Räumen dauert das einige Minuten. Danach prüft `npm run check -- licht`.

Lampen, Plätze und was ein neues Backen nötig macht: [Vertrag für Licht](../vertrag/licht.md). Einregeln: [Licht und Bild](../licht-und-bild.md). Im echten Raum gehört jede Lampe zu etwas, das man sieht.

## 9. Figuren

- Der Hausmeister steht schon da: unter `characters` in `room.json`. Sein Körper kommt aus `assets-out/`.
- **Eigene Bewegung im Raum,** etwa Fegen: [Clips im Raum](../vertrag/figur.md#clips-im-raum). **Neue Figur:** [Figuren-Import](../figuren-import.md).
- **Mehr als ein Satz** wird ein Dialog unter `content/dialogs/`. Er braucht je Sprecher [eine Kamera](../vertrag/kamera.md#gespräche), sonst bleibt das Bild in der Standardansicht.

## 10. Prüfen und abnehmen

| Befehl | Findet |
|---|---|
| `npm run check -- room3d inhalt` | falsche Namen, fehlende Klickkörper, versetzte Türen, unlösbares Spiel |
| `npm run check -- assets licht` | Modelle mit falschem Maß, veraltetes Licht |
| `npm run e2e:start -- --spiel uebung --bilder <ordner>` | was im Browser nicht klickbar ist, und speichert Bilder |

Alles zusammen, auch Typen und Lint, prüft `make ci` im Wurzelordner. Das sieht nur ein Mensch:

- Verdeckt ein Möbel ein Ziel oder die Spielfigur? Läuft sie durch etwas hindurch? Geh durch jede Tür in beide Richtungen. Zeigt eine Richtung nur Wand: [`how` an der Tür](../vertrag/raum.md#türen).
- Dreh den Blick mit `Q` und `E` bis zum Anschlag: Sieht man Lücken in der Hülle? Passt das Bild zur Vorlage von Creative? Erkennt man auch in dunklen Ecken noch etwas?

## 11. Im Hauptspiel

Dort brauchst du eine Story, sonst entsteht kein Code ([Regeln](../../../AGENTS.md)). Die Dateien liegen unter `hauptspiel/content/` und `hauptspiel/world3d/`, Schritt 1 entfällt. Soll ein späteres Kapitel einen fertigen Raum mitbenutzen, bau ihn nicht nach, sondern ergänze ihn als [Schicht](../vertrag/schicht.md). Neue Dinge kommen dort als [Beigabe](../vertrag/schicht.md#beigaben) hinein, auch als gebautes Modell, ohne das Licht neu zu backen.

- Der **Nachbarraum** bekommt dieselbe Tür in `base.json`, einen Hotspot mit Ausgang, einen `spawn` und in seiner Hülle eine Öffnung. Danach sein Licht neu backen.
- `hauptspiel/content/walkthrough.json` führt durch den neuen Raum. Ins Git gehören Quellen und `assets-out/licht/<raum>.*`, nie die GLB.

## 12. Aufräumen

Lösch `uebung/`, `assets-src/uebung-keller-huelle/`, in `assets-out/` alles, was `uebung-keller` heißt (auch unter `licht/`), und die Zeile in `games.mjs`. `git status` zeigt danach nichts mehr davon.
