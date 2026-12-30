// `inheritedSignals` an einem kleinen Raum: zwei bis vier Ebenen, was gilt, was ein Fehler ist und was unverändert bleibt. Mit echten
// Räumen: pruefspiel.test.ts und layerGames.test.ts. Welche Datei eine Meldung nennt: features/director/scenes/inheritedFlags.test.ts.
import assert from "node:assert/strict";
import test from "node:test";
import type { Condition } from "@engine/core/schema/index.ts";
import { evalCondition } from "@engine/core/state/conditions.ts";
import { INHERITED, type LayerInfo } from "./layerSignals.ts";
import { joinWorld, joinWorlds } from "./layerWorld.ts";
import { composeRooms } from "./room3d.ts";

const BASE = "world3d/stube/base.json", SOUNDS = "world3d/stube/sounds.json", LIGHT = "world3d/stube/licht.json", OWN = "world3d/stube/effekte.json", EXTRA = "world3d/stube/beigabe.json";
const drives = [{ do: "sound", sound: "wind" }], flag = (name: string): Condition => ({ flag: name });
const base = (id: string) => ({ schemaVersion: 1, id, frame: { position: [0, 0, 0], rotationY: 0, height: 3 }, assets: [{ id: `${id}-huelle` }], cameras: { standard: { position: [0, 1, 5], target: [0, 1, 0], fov: 30 } } });
const WORLD = {
  [BASE]: base("stube"),
  [SOUNDS]: { schemaVersion: 1, signals: { vorher: { when: flag("x"), drives }, regen: { when: flag("alt"), drives }, nachher: { when: flag("y"), drives } }, sounds: {} },
  [LIGHT]: { schemaVersion: 1, signals: { tag: { when: { not: flag("alt") }, drives } } },
};
const sets = (signals: object, more: object = {}, file = OWN) => ({ [file]: { schemaVersion: 1, ...more, [INHERITED]: signals } }), when = (name: string) => ({ when: flag(name) });
const [A, B, C]: LayerInfo[] = [{ since: "a.an", world: "a/world3d" }, { since: "b.an", world: "b/world3d" }, { since: "c.an" }];
const signalsIn = (files: Record<string, unknown>, file = SOUNDS) => (files[file] as { signals: Record<string, { when: Condition; drives: unknown }> }).signals;
const holds = (cond: Condition, flags: ReadonlySet<string>) => evalCondition(cond, { flags, inventory: new Map() });
const every = (names: readonly string[]) => Array.from({ length: 2 ** names.length }, (_, bits) => new Set(names.filter((_, i) => bits & (1 << i))));
/** Alle Funde, auch die beim Zusammensetzen */
const found = (...levels: Parameters<typeof joinWorlds>) => { const { files, issues, origins } = joinWorlds(...levels); return [...issues, ...composeRooms(files, origins).issues].map((i) => `${i.code} ${i.file} ${i.path}`); };

test("FA-E-87: Vor dem Flag der Schicht zählt nur die alte Bedingung, danach nur die neue, bei zwei, drei und vier Ebenen", () => {
  const layers = [sets({ regen: when("neu-a") }), sets({ regen: when("neu-b") }), sets({ regen: when("neu-c") })], infos = [A!, B!, C!];
  for (const count of [1, 2, 3]) {
    const { files, issues } = joinWorlds([WORLD, ...layers.slice(0, count)], infos), cond = signalsIn(files).regen!.when;
    assert.deepEqual(issues, []);
    for (const flags of every(["a.an", "b.an", "c.an", "alt", "neu-a", "neu-b", "neu-c"])) {
      const top = infos.slice(0, count).findLastIndex(({ since }) => flags.has(since!));
      assert.equal(holds(cond, flags), flags.has(top < 0 ? "alt" : ["neu-a", "neu-b", "neu-c"][top]!), `${count} Schichten, ${[...flags].join(", ")}`);
    }
  }
});

test("FA-E-87: Nennt die obere Schicht ein Signal nicht, gilt ab ihrem Flag weiter die Bedingung der Schicht darunter", () => {
  const { files } = joinWorlds([WORLD, sets({ regen: when("neu-a") }), sets({ tag: when("neu-b") })], [A!, B!]);
  for (const flags of every(["a.an", "b.an", "alt", "neu-a", "neu-b"])) {
    assert.equal(holds(signalsIn(files).regen!.when, flags), flags.has(flags.has("a.an") ? "neu-a" : "alt"));
    assert.equal(holds(signalsIn(files, LIGHT).tag!.when, flags), flags.has("b.an") ? flags.has("neu-b") : !flags.has("alt"), "auch in einer Datei, die die Schicht selbst nicht haben darf");
  }
});

test("FA-E-87: Nur `when` ändert sich: Datei, Antriebe, Reihenfolge und Eingaben bleiben, der Schlüssel verschwindet", () => {
  const before = structuredClone(WORLD), layer = sets({ regen: when("neu") }, { mood: "nacht" }), { files, issues } = joinWorld(WORLD, layer, A);
  assert.deepEqual([issues, WORLD], [[], before]);
  assert.deepEqual(layer, sets({ regen: when("neu") }, { mood: "nacht" }));
  assert.deepEqual([Object.keys(files), files[OWN]], [[BASE, SOUNDS, LIGHT, OWN], { schemaVersion: 1, mood: "nacht" }]);
  assert.deepEqual([Object.keys(signalsIn(files)), signalsIn(files).regen!.drives], [["vorher", "regen", "nachher"], drives]);
  const same = (json: unknown) => JSON.stringify(json, (key, value: unknown) => (key === "regen" ? 0 : value));
  assert.equal(same(files[SOUNDS]), same(WORLD[SOUNDS]));
  assert.equal(files[LIGHT], WORLD[LIGHT]);
});

test("FA-E-87: Ein Name, den es unter der Schicht nicht gibt, ist genau ein Fehler, auch ein eigener der Schicht", () => {
  const unknown = `layer.signal-unknown ${OWN} inheritedSignals.`;
  assert.deepEqual(found([WORLD, sets({ regn: when("neu") })], [A!]), [`${unknown}regn`]);
  assert.match(joinWorld(WORLD, sets({ regn: when("neu") }), A).issues[0]!.message, /im Grundspiel nicht\. Meintest du „regen“\? .*„signals“/);
  const own = { signals: { donner: { when: flag("neu"), drives: [{ do: "mood", mood: "nacht", ms: 0 }] } } };
  assert.deepEqual(found([WORLD, sets({ donner: when("neu") }, own)], [A!]), [`${unknown}donner`]);
  assert.deepEqual(found([WORLD, { [OWN]: { schemaVersion: 1, ...own } }, sets({ donner: when("neu") })], [A!, B!]), [], "für die Schicht darüber ist es geerbt");
  assert.deepEqual(found([WORLD, sets({ constructor: when("neu") })], [A!]), [`${unknown}constructor`]);
});

test("FA-E-87: Nur `when`, nur in effekte.json einer Schicht und nur zu einem geerbten Raum, sonst genau ein room3d.invalid", () => {
  const good = { regen: when("neu") }, at = (path: string, file = OWN) => [`room3d.invalid ${file} ${path}`];
  assert.deepEqual(found([WORLD, sets({ regen: { ...when("neu"), drives } })], [A!]), at("inheritedSignals.regen"));
  assert.deepEqual(found([WORLD, sets({ regen: {} })], [A!]), at("inheritedSignals.regen.when"));
  assert.deepEqual(found([WORLD, sets([] as object)], [A!]), at("inheritedSignals"));
  assert.deepEqual(found([WORLD, sets(good, {}, "world3d/stube/cameras.json")], [A!]), at("", "world3d/stube/cameras.json"));
  assert.deepEqual(found([{ ...WORLD, ...sets(good) }]), at(""), "im untersten Spiel");
  assert.deepEqual(found([WORLD, { "world3d/flur/base.json": base("flur"), ...sets(good, {}, "world3d/flur/effekte.json") }], [A!]), at("", "world3d/flur/effekte.json"), "im eigenen Raum");
  const { files } = joinWorld(WORLD, sets({ regen: { ...when("neu"), drives } }), A);
  assert.deepEqual(files[SOUNDS], WORLD[SOUNDS], "bei einem Fehler bleibt alles beim Alten");
});

test("FA-E-87: Ohne lesbares `since` bleibt alles beim Alten, ohne zweiten Fehler. Ein unbekannter Name fällt trotzdem auf", () => {
  const { files, issues, origins } = joinWorld(WORLD, sets({ regen: when("neu") }), {});
  assert.deepEqual([issues, files[SOUNDS], origins.size], [[], WORLD[SOUNDS], 0]);
  assert.deepEqual(found([WORLD, sets({ regn: when("neu") })]), [`layer.signal-unknown ${OWN} inheritedSignals.regn`]);
});

test("FA-E-87: Eine Beigabe und ein neu gesetztes Signal im selben Raum behalten beide ihre Herkunft", () => {
  const extra = { [EXTRA]: { schemaVersion: 1, assets: [{ id: "krug" }] } }, expected = [["assets.krug", EXTRA], ["inheritedSignals.regen.a.an", OWN]], info = { since: A!.since };
  for (const files of [{ ...extra, ...sets({ regen: when("neu") }) }, { ...sets({ regen: when("neu") }), ...extra }]) assert.deepEqual([...joinWorld(WORLD, files, info).origins.get("stube")!].sort(), expected);
  assert.deepEqual([...joinWorlds([WORLD, extra, sets({ regen: when("neu") })], [B!, info]).origins.get("stube")!].sort(), expected, "auch aus zwei Schichten");
});
