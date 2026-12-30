// Vertrag zum Auflösen: Schema, Stoffe, Dateiregel und jeder Fehlercode einmal.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import type { Room } from "@engine/core/schema/index.ts";
import type { DissolveLook } from "../materials/dissolveState.ts";
import { checkDissolves, type DissolveModels } from "./dissolveChecks.ts";
import { composeEffects } from "./effects.ts";
import { composeRooms } from "./room3d.ts";
import { worlds } from "./testWorld.ts";

const FILE = "world3d/foyer/effekte.json", LOOKS = "world3d/effekte/aufloesungen.json";
const stock = JSON.parse(fs.readFileSync(LOOKS, "utf8")) as { schemaVersion: 1; looks: { staub: Record<string, object> } };
const { effects } = composeEffects({ [LOOKS]: stock });
const base = (...more: object[]) => ({ schemaVersion: 1, id: "foyer", frame: worlds.get("foyer")!.frame, assets: [{ id: "putto" }, { id: "kiste" }, { id: "haufen", at: [600, 1000] }, ...more] });
const compose = (fragment: object, file = FILE, assets: object[] = []) => composeRooms({ "world3d/foyer/base.json": base(...assets), [file]: { schemaVersion: 1, ...fragment } });
const MODELS: DissolveModels = {
  nodes: new Map([["putto", ["part:putto", "part:arm"]], ["kiste", ["part:kiste", "part:deckel", "anchor:deckel"]], ["haufen", []], ["testfigur", ["head", "hand_l"]], ["held", ["head"]]]),
  tree: (id) => (id === "kiste" ? { nodes: [{ name: "part:kiste", children: [1, 2] }, { name: "part:deckel", children: [3] }, { name: "part:boden" }, { extras: { fade: true } }] } : { nodes: [{ name: "part:putto", children: [1] }, { name: "part:arm" }] }),
  player: "held",
};
const NOT = { not: { flag: "weg" } }, PUTTO = { asset: "putto", to: "staub", from: "oben", sec: 6 }, FIGURE = { actor: "testfigur", to: "staub", from: "oben", sec: 4 };
const placed = (...visibleIf: (object | undefined)[]) => ({ characters: visibleIf.map((v, i) => ({ character: "testfigur", x: 600 + 200 * i, y: 1000, ...(v && { visibleIf: v }) })) }) as unknown as Pick<Room, "characters">;
const signal = (dissolve: string, share?: number, when: object = { flag: "weg" }) => ({ signals: { probe: { when, drives: [{ do: "dissolve", dissolve, ...(share && { share }) }] } } });
/** `code path` je Fund */
const find = (fragment: object, def = placed(NOT), models = MODELS, assets: object[] = []) => {
  const { rooms, issues } = compose(fragment, FILE, assets);
  assert.deepEqual(issues, []);
  return checkDissolves(rooms.get("foyer")!, def, effects, models).map((i) => { assert.deepEqual([i.level, i.file], ["error", FILE]); return `${i.code} ${i.path}`; });
};
const one = (d: object) => ({ dissolves: { eins: d } });

test("FA-E-91: Ein Modell, ein Teil, eine Figur und die Spielfigur lassen sich ohne Fund auflösen, auch in Stufen", () => {
  assert.deepEqual(find({ dissolves: { a: PUTTO, b: { node: "part:boden", to: "staub", from: ["anchor:deckel"], sec: 2 } } }, undefined, { ...MODELS, nodes: new Map([...MODELS.nodes!, ["kiste", ["part:boden", "anchor:deckel"]]]), tree: () => undefined }), []);
  assert.deepEqual(find({ ...one({ ...FIGURE, from: ["hand_l"], leaves: "haufen" }), ...signal("eins") }), []);
  assert.deepEqual(find({ ...one({ ...FIGURE, actor: "player", from: ["head"] }), ...signal("eins", 0.5) }), []);
});

test("FA-E-91: Jeder falsche Verweis ist genau ein Fehler mit Code und Stelle", () => {
  assert.deepEqual(find(one({ ...PUTTO, to: "stuab" })), ["dissolve.look-unknown dissolves.eins.to"]);
  assert.deepEqual(find(signal("nichts")), ["room3d.ref-missing signals.probe.drives[0].dissolve"]);
  assert.deepEqual(find(one({ ...PUTTO, asset: "puto" })), ["dissolve.target-missing dissolves.eins.asset"]);
  assert.deepEqual(find(one({ node: "part:bein", to: "staub", from: "oben", sec: 2 })), ["dissolve.target-missing dissolves.eins.node"]);
  assert.deepEqual(find(one({ ...FIGURE, actor: "niemand" })), ["dissolve.target-missing dissolves.eins.actor"]);
  assert.deepEqual(find(one({ ...PUTTO, from: ["part:arm", "anchor:fehlt"] })), ["dissolve.origin-missing dissolves.eins.from[1]"]);
  assert.deepEqual(find(one({ ...FIGURE, from: ["hand_x"] })), ["dissolve.origin-missing dissolves.eins.from[0]"]);
  assert.deepEqual(find(one({ ...FIGURE, actor: "player", from: ["hand_l"] })), ["dissolve.origin-missing dissolves.eins.from[0]"], "Die Spielfigur hat kein solches Gelenk");
});

test("FA-E-91, FA-E-77: Das Zurückbleibende gibt es, und es steht höchstens 2 cm neben einem Platz der Figur", () => {
  const code = ["dissolve.leaves-missing dissolves.eins.leaves"], at = (x: number) => find(one({ ...FIGURE, leaves: "rest" }), undefined, MODELS, [{ id: "rest", at: [x, 1000] }]);
  assert.deepEqual(find(one({ ...FIGURE, leaves: "hafen" })), code);
  assert.deepEqual([at(603), at(610)], [[], code], "1,5 cm und 5 cm");
});

test("FA-E-91: Dasselbe Ziel zweimal ist ein Fehler, auch ein Teil eines ganzen Modells, egal in welcher Reihenfolge", () => {
  const arm = { ...PUTTO, asset: undefined, node: "part:arm" };
  for (const [a, b] of [[PUTTO, PUTTO], [FIGURE, FIGURE], [PUTTO, arm], [arm, PUTTO]]) assert.deepEqual(find({ dissolves: { a, b } }), ["dissolve.twice dissolves.b"]);
});

test("FA-E-91: Ein Knoten unter einem anderen Ziel ist ein Fehler, auch über mehrere Ebenen. Geschwister dürfen", () => {
  const part = (node: string) => ({ node, to: "staub", from: "oben", sec: 2 }), tree = { nodes: [{ name: "part:kiste", children: [1, 3] }, { name: "part:deckel", children: [2] }, { name: "part:griff" }, { name: "part:boden" }] };
  const models = { ...MODELS, nodes: new Map([...MODELS.nodes!, ["kiste", ["part:kiste", "part:deckel", "part:griff", "part:boden"]]]), tree: () => tree }, both = (a: string, b: string) => find({ dissolves: { a: part(a), b: part(b) } }, undefined, models);
  for (const [a, b] of [["part:kiste", "part:griff"], ["part:griff", "part:kiste"], ["part:deckel", "part:griff"]] as const) assert.deepEqual(both(a, b), ["dissolve.twice dissolves.b.node"], `${a}, ${b}`);
  assert.deepEqual([both("part:deckel", "part:boden"), both("part:griff", "part:boden")], [[], []]);
});

test("FA-E-91: Eine laufende Sequenz oder ihre Marke löst nichts auf, auch nicht verschachtelt: Danach stünde alles wieder da", () => {
  const check = (when: object, share?: number) => find({ ...one(PUTTO), ...signal("eins", share, when) });
  for (const flag of ["szene.ende", "szene.ende.riss"]) for (const when of [{ flag }, { all: [{ flag: "weg" }, { not: { flag } }] }, { any: [{ flag: "weg" }, { all: [{ flag }] }] }])
    assert.deepEqual([check(when), check(when, 0.5)], [["room3d.invalid signals.probe.when"], ["room3d.invalid signals.probe.when"]], JSON.stringify(when));
  assert.deepEqual(check({ all: [{ flag: "weg" }, { not: { flag: "szenen.aus" } }] }), []);
  assert.deepEqual(find({ ...one(PUTTO), signals: { probe: { when: { flag: "szene.ende" }, drives: [{ do: "mood", mood: "nacht", ms: 100 }] } } }), [], "andere Antriebe dürfen");
});

test("FA-E-91, FA-E-77: Eine Figur, die ganz weg ist, darf keinen Platz mehr haben, der dann noch gelten kann", () => {
  const code = ["dissolve.still-there dissolves.eins.actor"], check = (def: Pick<Room, "characters">, ...how: [number?, object?]) => find({ ...one(FIGURE), ...signal("eins", ...how) }, def);
  assert.deepEqual(check(placed(undefined)), code, "ohne Bedingung");
  assert.deepEqual(check(placed({ flag: "da" })), code, "ein offenes Flag");
  assert.deepEqual(check(placed(NOT, { flag: "spaeter" })), code, "zweiter Auftritt");
  assert.deepEqual(check(placed({ all: [{ flag: "da" }, NOT] })), []);
  assert.deepEqual(check(placed(undefined), 0.5), [], "nur halb");
  assert.deepEqual(check(placed(NOT), 1, { any: [{ flag: "weg" }, { flag: "anders" }] }), code, "der zweite Weg lässt sie stehen");
  assert.deepEqual(check(placed({ all: [NOT, ...Array.from({ length: 12 }, (_, i) => ({ flag: `f${i}` }))] })), code, "zu groß zum Durchprobieren");
  assert.deepEqual(find({ ...one({ ...FIGURE, actor: "player" }), ...signal("eins") }, placed(undefined)), []);
});

test("FA-E-91: Ausblenden und Kulissen am selben Ziel sind ein Fehler", () => {
  const code = ["dissolve.conflict dissolves.eins"], part = (node: string) => ({ ...PUTTO, asset: undefined, node }), covers = { covers: { reihe: ["part:arm", "part:boden"] } };
  assert.deepEqual(find(one({ ...PUTTO, asset: "rest" }), undefined, MODELS, [{ id: "rest", fade: true }]), code, "fade in base.json");
  assert.deepEqual([find(one({ ...PUTTO, asset: "kiste" })), find(one(part("part:deckel")))], [code, code], "fade in der GLB, am Modell und unter dem Knoten");
  assert.deepEqual([find({ ...one(PUTTO), ...covers }), find({ ...one(part("part:arm")), ...covers }), find({ ...one(part("part:putto")), ...covers })], [code, code, code], "Modell, Knoten, Knoten darüber");
  assert.deepEqual(find({ ...one(PUTTO), covers: { reihe: ["part:boden", "part:deckel"] } }), []);
});

test("FA-E-91: Das Schema verlangt genau ein Ziel, gültige Zeiten und Anteile", () => {
  const paths = (d: object) => compose(one(d)).issues.map((i) => i.path);
  assert.deepEqual(paths(PUTTO), []);
  for (const d of [{ ...PUTTO, actor: "testfigur" }, { to: "staub", from: "oben", sec: 1 }]) assert.deepEqual(paths(d), ["dissolves.eins"]);
  assert.deepEqual(paths({ ...PUTTO, leaves: "haufen" }), ["dissolves.eins.leaves"]);
  for (const from of [[], ["part:a", "part:b", "part:c", "part:d", "part:e"], "links", ["hand_l"]]) assert.deepEqual(paths({ ...PUTTO, from }), ["dissolves.eins.from"], JSON.stringify(from));
  for (const sec of [0.4, 31]) assert.deepEqual(paths({ ...PUTTO, sec }), ["dissolves.eins.sec"]);
  for (const [share, count] of [[-1, 1], [0, 1], [0.01, 0], [1, 0], [1.1, 1]] as const)
    assert.equal(compose({ ...one(PUTTO), signals: { probe: { when: { flag: "weg" }, drives: [{ do: "dissolve", dissolve: "eins", share }] } } }).issues.length, count, `share ${share}`);
});

test("FA-E-91: Einträge und Antrieb stehen nur in effekte.json", () => {
  const codes = (fragment: object, file: string) => compose(fragment, `world3d/foyer/${file}`).issues.map((i) => `${i.code} ${i.path}`);
  assert.deepEqual(codes(one(PUTTO), "presse.json"), ["room3d.effects-only dissolves"]);
  assert.deepEqual(codes(signal("eins"), "presse.json"), ["room3d.effects-only signals.probe.drives[0].do"]);
  assert.deepEqual(codes({ parts: { rad: { drives: [{ do: "dissolve", dissolve: "eins" }] } } }, "presse.json"), ["room3d.effects-only parts.rad.drives[0].do"]);
});

test("FA-E-91: Die Stoffdatei passt zum Material, und jeder falsche Wert fällt auf", () => {
  const look: DissolveLook = effects.dissolves.get("staub")!, { staub } = stock.looks;
  assert.equal(look.edge.plates, 0.25);
  const paths = (change: object) => composeEffects({ [LOOKS]: { ...stock, looks: { staub: { ...staub, ...change } } } }).issues.map((i) => i.path);
  assert.deepEqual(paths({}), []);
  for (const plates of [undefined, -0.1, 1.1]) assert.deepEqual(paths({ edge: { ...staub.edge, plates } }), ["looks.staub.edge.plates"], `plates ${plates}`);
  const size = (value: unknown) => paths({ dust: { ...staub.dust, size: value } }).length;
  assert.deepEqual([[0.002, 0.007], [0.004, 0.004], [0.007, 0.002], [0, 0.007], 0.004].map(size), [0, 0, 1, 1, 1]);
  assert.equal(paths({ rough: 0.95 }).length, 1, "unbekanntes Feld");
});
