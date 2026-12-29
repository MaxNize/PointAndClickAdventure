// Flags in Bedingungen von world3d, die der Inhalt nie setzt (FA-E-31).
import assert from "node:assert/strict";
import test from "node:test";
import type { ContentIndex } from "@engine/core/content/load.ts";
import { composeRooms } from "../../../world/room3d.ts";
import { checkFlags, type SharedRules } from "./checkFlags.ts";

const drives = [{ do: "mood", mood: "nacht", ms: 100 }];
/** Eine Stube, deren Sequenz `tag.abend` setzt und in der man eine Kerze nehmen kann */
function check(own: object, shared?: SharedRules) {
  const map = (o: object) => new Map(Object.entries(o)), def = { spawns: {}, items: [{ item: "kerze", x: 1, y: 1 }] };
  const content = { rooms: map({ stube: { def, file: "content/rooms/stube/room.json" } }), boards: new Map(), rounds: new Map(), epilogs: new Map(), timings: new Map(), cutscenes: map({ gruss: { steps: [{ type: "setFlag", flag: "tag.abend" }] } }), dialogs: new Map(), items: map({ kerze: { def: {} } }), recipes: new Map(), counters: new Map(), clocks: new Map(), scales: new Map(), characters: new Map() } as unknown as ContentIndex;
  const { rooms, issues } = composeRooms({
    "world3d/stube/base.json": { schemaVersion: 1, id: "stube", frame: { position: [0, 0, 0], rotationY: 0, height: 3 }, assets: [{ id: "kiste" }] },
    "world3d/stube/licht.json": { schemaVersion: 1, ...own },
  });
  assert.deepEqual(issues, []);
  return checkFlags(rooms, content, shared);
}
const signals = (...whens: object[]) => ({ signals: Object.fromEntries(whens.map((when, i) => [`s${i}`, { when, drives }])) });

test("FA-E-31: gesetzte Flags, genommene Gegenstände und Marken einer Szene sind keine Funde", () => {
  assert.deepEqual(check(signals({ flag: "tag.abend" }, { not: { flag: "tag.abend" } }, { flag: "item.stube.kerze.taken" }, { flag: "szene.gruss.blitz" }, { hasItem: "kerze" })), []);
});

test("FA-E-31: room3d.flag-never ist offen und nennt Datei, Stelle und den ähnlichen Namen", () => {
  const [found, ...more] = check(signals({ all: [{ flag: "tag.abend" }, { not: { flag: "tag.abnd" } }] }));
  assert.deepEqual([more, found!.level, found!.code, found!.file, found!.path], [[], "open", "room3d.flag-never", "world3d/stube/licht.json", "signals.s0.when"]);
  assert.match(found!.message, /„tag\.abnd“.*Meintest du „tag\.abend“/);
});

test("FA-E-47: ein nie gesetztes Flag fällt auch in einer Mindestzahl auf", () => {
  const found = check(signals({ atLeast: { count: 1, of: [{ flag: "tag.abend" }, { flag: "tag.abnd" }] } }));
  assert.deepEqual(found.map((i) => [i.code, i.path]), [["room3d.flag-never", "signals.s0.when"]]);
});

test("FA-E-31: dasselbe Flag zählt je Raum einmal, auch aus Clips und dem nassen Boden", () => {
  const when = { flag: "lampe.aus" }, clips = [{ for: "idle", clip: "wischen" }, { for: "idle", clip: "ruhen", when }];
  const found = check({ ...signals(when, { any: [when, when] }), actors: { wirt: { clips } } });
  assert.deepEqual([found.length, found[0]!.path], [1, "signals.s0.when"]);
  assert.match(found[0]!.message, /3 Stellen.*Fehlt die Szene/);
  assert.deepEqual(check({ actors: { wirt: { clips } } }).map((i) => i.path), ["actors.wirt.clips[1].when"]);
  assert.deepEqual(check({ floor: { polish: 0.5, reflect: "alles", wet: { when } } }).map((i) => i.path), ["floor.wet.when"]);
});

test("FA-E-55: Auch die Regeln der Farbwelten und Bildstimmungen fallen mit einem nie gesetzten Flag auf, je Datei einmal", () => {
  const typo = { flag: "tag.abnd" }, good = { flag: "tag.abend" }, mood = (when: typeof good) => ({ mood: "nacht", when, ms: 0 });
  assert.deepEqual(check({}, { moods: [mood(good)], palettes: [{ palette: "rot" }, { palette: "silber", when: good }] }), []);
  const found = check({}, { moods: [mood(good), mood(typo)], palettes: [{ palette: "rot" }, { palette: "silber", when: { any: [good, typo] } }, { palette: "winter", when: typo }] });
  assert.deepEqual(found.map((i) => [i.level, i.code, i.file, i.path]), [
    ["open", "room3d.flag-never", "world3d/effekte/stimmungen.json", "rules[1].when"],
    ["open", "room3d.flag-never", "world3d/effekte/farbwelten.json", "rules[1].when"],
  ]);
  assert.match(found[1]!.message, /2 Stellen in dieser Datei.*Meintest du „tag\.abend“/);
});
