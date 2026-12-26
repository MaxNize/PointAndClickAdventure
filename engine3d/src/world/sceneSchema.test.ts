// szenen.json (FA-E-41): Form der Szenen und Übergaben, was darin stehen darf, und dass sie das gebackene Licht nicht veraltet.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { readCatalog } from "../../../tools/check/docs/lib.mjs";
import { ROOT } from "../../tools/lib/alias.mjs";
import { GAMES, gameOf } from "../../tools/lib/games.mjs";
import { lightKey } from "../../tools/licht/key.mjs";
import type { BlockSpecs } from "./blockSpec.ts";
import { formatIssue } from "./issues.ts";
import { composeRooms } from "./room3d.ts";

const base = { schemaVersion: 1, id: "stube", frame: { position: [0, 0, 0], rotationY: 0, height: 3 }, assets: [{ id: "kiste" }] };
const compose = (json: object, file = "szenen.json", more: object = {}) => composeRooms({ "world3d/stube/base.json": { ...base, ...more }, [`world3d/stube/${file}`]: { schemaVersion: 1, ...json } });
const messages = (...how: Parameters<typeof compose>) => compose(...how).issues.map((i) => formatIssue(i).replace("world3d/stube/", ""));
const point = (t: number) => ({ t, position: [t, 1.5, 6], target: [1, 1, 0], fov: 30 }), shots = [{ path: [point(0)] }];
const scene = (more: object) => ({ scenes: { probe: { on: "cutscene", shots, ...more } } });
const gives = { box: { asset: "box", from: "mutter", to: "player", hands: "beide", given: { flag: "box.da" }, stowed: 3 } };

test("FA-E-41: Szenen und Übergaben kommen unverändert im Raum an", () => {
  const json = {
    ...scene({
      ui: false, back: "stay", marks: { satz: { when: { says: "mutter", nth: 2 }, after: 0.5 }, blitz: { mark: "satz", after: 1 }, spaet: 8, los: { when: { runs: "gehen" } }, da: { when: { all: [{ flag: "a" }, { not: { hasItem: "box" } }] } } },
      shots: [{ path: "standard" }, { mark: "satz", how: "schnitt", path: [point(0), point(2)] }], look: { exposure: [[0, 0.1], [2, 1]], letterbox: { mark: "blitz", keys: [[0, 0], [3, 1.4]] } },
      plays: [{ do: "text", lines: ["Kapitel", "Eins"], at: [1, 1.5] }, { do: "door", door: "tuer", open: [[0, 0], [1, 1]] }, { do: "figure", who: "player", points: [[0, 0], [1, 1, -0.4]], speed: 1.2, go: [[0, 2], [3, 9]], faces: "mutter", clips: [["winken", 2, 3]] }, { do: "own", mark: "blitz", block: "licht", curves: { hell: [[0, 1]] } }],
    }),
    gives, signals: { glas: { when: { flag: "szene.probe.blitz" }, drives: [{ do: "glow", node: "part:glas", on: 2, off: 0, ms: 100 }, { do: "light", light: "lampe" }] } },
  };
  const { rooms, issues } = compose(json), { room, origins } = rooms.get("stube")!;
  assert.deepEqual(issues, []);
  assert.deepEqual([room.scenes, room.gives], [json.scenes, gives]);
  assert.equal(origins.get("scenes.probe"), "world3d/stube/szenen.json");
  assert.deepEqual(compose({}).rooms.get("stube")!.room.scenes, {}, "ohne Szenen leer");
});

test("FA-E-41: Formfehler nennen die Stelle und was erwartet wird", () => {
  const wrong: [object, RegExp][] = [
    [{ marks: { a: { mark: "b" }, b: 2 } }, /scenes\.probe\.marks\.a\.mark: „b“ muss weiter oben stehen als „a“/],
    [{ marks: { a: { when: { says: "x", runs: "y" } } } }, /marks\.a: erwartet Sekunden ab Beginn der Szene, \{ when, after \} mit genau einem Auslöser/],
    [{ marks: { 7: 2 } }, /marks\.7: Name ist ungültig: der Name einer Marke braucht einen Buchstaben/],
    [{ look: { exposure: [[2, 1], [1, 0]] } }, /look\.exposure: die Zeiten müssen von Punkt zu Punkt wachsen/],
    [{ shots: [{ path: [point(1)] }] }, /shots\[0\]\.path: der erste Punkt liegt bei t = 0/],
    [{ shots: [{ path: [point(0), point(0)] }] }, /shots\[0\]\.path: t muss von Punkt zu Punkt wachsen/],
    [{ shots: [] }, /shots: braucht mindestens 1 Einträge/],
    [{ shots: [{ how: "schnitt", sec: 2, path: "standard" }] }, /shots\[0\]: ein „schnitt“ hat keine Dauer/],
    [{ plays: [{ do: "text", lines: ["a", "b"], at: [1] }] }, /plays\[0\]: „at“ braucht je Zeile eine Zeit/],
    [{ plays: [{ do: "text", lines: ["a"], at: [3], until: 2 }] }, /plays\[0\]: „until“ liegt nach jeder Zeit/],
    [{ plays: [{ do: "figure", who: "x", points: [[0, 0], [1, 1]] }] }, /plays\[0\]: ab zwei Punkten braucht der Weg „speed“ und „go“/],
    [{ plays: [{ do: "shake" }] }, /plays\[0\]\.do: erwartet eins von „text“, „door“, „figure“, „own“/],
  ];
  for (const [more, expected] of wrong) {
    const found = messages(scene(more));
    assert.equal(found.length, 1, found.join("\n"));
    assert.match(found[0]!, expected);
    assert.match(found[0]!, /\(room3d\.invalid\)$/);
  }
  assert.match(messages({ gives: { box: { ...gives.box, to: "mutter" } } })[0]!, /gives\.box: „from“ und „to“ sind dieselbe Figur\. .* \(room3d\.invalid\)/);
});

test("FA-E-41: Szenen stehen nur in szenen.json, und dort steht nichts, was das gerechnete Licht ändert", () => {
  const codes = (...how: Parameters<typeof compose>) => compose(...how).issues.map((i) => [i.code, i.file.split("/")[2], i.path]);
  const drives = (list: object[]) => ({ signals: { s: { when: { flag: "a" }, drives: list } } }), light = { do: "light", light: "lampe" };
  assert.deepEqual(codes({ ...scene({}), gives }, "tor.json"), [["room3d.scenes-only", "tor.json", "scenes"], ["room3d.scenes-only", "tor.json", "gives"]]);
  assert.deepEqual(codes({ gives }, "effekte.json"), [["room3d.scenes-only", "effekte.json", "gives"]]);
  assert.deepEqual(codes({}, "tor.json", scene({})), [["room3d.scenes-only", "base.json", "scenes"]]);
  assert.deepEqual(codes({ parts: {}, mood: "nacht" }), [["room3d.scenes-only", "szenen.json", "mood"], ["room3d.scenes-only", "szenen.json", "parts"]].sort((a, b) => Number(b[2] === "mood") - Number(a[2] === "mood")));
  assert.deepEqual(codes(drives([light, { do: "show", node: "part:glas" }])), [["room3d.scenes-only", "szenen.json", "signals.s.drives[1].do"]]);
});

test("FA-E-41: szenen.json ändert den Fingerabdruck des gebackenen Lichts nicht", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "licht-"));
  t.after(() => fs.rmSync(root, { recursive: true }));
  const write = (file: string, text = "") => { fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true }); fs.writeFileSync(path.join(root, file), text); };
  for (const f of ["src/render/baked/lightFile.ts", "src/render/baked/codec.ts", "src/features/light/values.ts", "tools/licht/bake.ts"]) write(f);
  write("world3d/r/base.json", '{ "assets": [] }');
  const before = lightKey("r", { root });
  write("world3d/r/szenen.json", JSON.stringify(scene({})));
  assert.equal(lightKey("r", { root }), before);
});

test("FA-E-41: Jeder eigene Baustein hat eine Story aus dem Anforderungskatalog, und sein Ruhewert liegt im Bereich", async () => {
  const catalog = readCatalog(path.join(ROOT, ".."));
  for (const [game, { blocks: file }] of Object.entries(GAMES)) {
    if (!file) continue;
    const { default: blocks } = await import(`../../${file}`) as { default: BlockSpecs };
    for (const [name, { story, curves }] of Object.entries(blocks)) {
      assert.ok(catalog.includes(`| ${story} |`), `${game}: „${name}“ nennt die Story „${story}“, die gibt es nicht`);
      for (const [curve, { min, max, rest }] of Object.entries(curves)) assert.ok(min < max && rest >= min && rest <= max, `${game}: ${name}.${curve}`);
    }
  }
  assert.equal(gameOf({ GAME: "hauptspiel" }).blocks, "src/hauptspiel/blocks.ts");
  assert.equal(gameOf({ GAME: "hauptspiel", WORLD_DIR: "x" }).blocks, undefined, "zu fremden Daten passen die Bausteine nicht");
});
