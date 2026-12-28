// Licht im Magazin: Geht Vitas Stein aus, bleibt der Raum zu erkennen, und das Gitter wirft seine Stäbe auf den Boden.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { ROOT } from "../../tools/lib/alias.mjs";

const read = (path: string) => JSON.parse(readFileSync(`${ROOT}kapitel1/world3d/${path}.json`, "utf8"));
type Lamp = { carried?: object; position: number[]; target: number[]; shadow?: string; figures?: true; roomOnly?: true; range?: number };
const lights = read("magazin/lights").lights as Record<string, Lamp>, moods = read("effekte/stimmungen").moods as Record<string, { exposure: number }>;

test("FA-E-34: Ist der Stein aus, sind genau seine Lampen aus, dunkel wird es nicht über die Belichtung", () => {
  const { when, drives } = read("magazin/szenen").signals["stein-leuchtet"] as { when: object; drives: { light: string }[] };
  assert.deepEqual(when, { flag: "k1.r04.licht" });
  assert.deepEqual(drives.map((d) => d.light).sort(), Object.keys(lights).filter((name) => lights[name]!.carried).sort());
  assert.ok(moods["stein-aus"]!.exposure >= 0.7);
});

test("FA-E-34: Der Schein des Steins färbt Vitas Gesicht nicht grün, nur das kleine Licht am Stein reicht bis zu ihrer Hand", () => {
  const { schein, steinlicht } = lights;
  assert.equal(schein!.roomOnly, true);
  // Von der Lampe bis zum Kinn sind es gut 50 cm.
  assert.ok(!steinlicht!.roomOnly && steinlicht!.range! <= 0.4, `Reichweite ${steinlicht!.range}`);
});

test("FA-E-34: Solange der Stein leuchtet, macht jedes falsche Regal das Bild dunkler", () => {
  const steps = [1, moods["stein-schwach"]!.exposure, moods["stein-glimmt"]!.exposure];
  steps.slice(1).forEach((v, i) => assert.ok(v <= steps[i]! * 0.85, `Stufe ${i + 1}: ${v} nach ${steps[i]}`));
});

test("FA-E-34: Die Lampe am Gitter steht hinter den Stäben und leuchtet in den Raum", () => {
  const { position, target, shadow } = lights.gitter!;
  // So nah an den Stäben, dass ihre Schatten sich zum Fächer öffnen, so weit weg, dass mehrere hineinpassen. Das Gitter sitzt bei x = -0,29.
  assert.ok(position[0]! < -0.8 && position[0]! > -1.8, `x ${position[0]}`);
  assert.ok(target[0]! > 2 && shadow !== undefined);
});

test("FA-E-40: Was der Spielstand im Magazin zeigt und versteckt, hängt an seinem Raumteil", () => {
  const parts = Object.keys(JSON.parse(readFileSync(`${ROOT}kapitel1/content/rooms/magazin/room.json`, "utf8")).parts as object);
  assert.deepEqual(read("magazin/teile").parts, Object.fromEntries(parts.map((name) => [name, { drives: [{ do: "show", node: `part:${name}` }] }])));
});
