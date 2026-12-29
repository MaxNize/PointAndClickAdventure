// Regeln für drei und vier Ebenen an einem kleinen Raum. Zwei Ebenen: layer.test.ts. Mit echten Räumen: pruefspiel.test.ts.
import assert from "node:assert/strict";
import test from "node:test";
import type { ContentFiles } from "@engine/core/content/load.ts";
import type { Condition, Room } from "@engine/core/schema/index.ts";
import { evalCondition } from "@engine/core/state/conditions.ts";
import { extraIssues } from "./extraChecks.ts";
import { joinContent, parseLayer } from "./layer.ts";
import { joinStack, type LevelFiles } from "./layerStack.ts";
import { joinWorld, joinWorlds } from "./layerWorld.ts";
import { composeRooms } from "./room3d.ts";

const ROOM = "content/rooms/stube/room.json", at = { x: 10, y: 10 }, FLAGS = ["mitte.an", "oben.an"], TIMES = [[], ["mitte.an"], FLAGS];
const say = (text: string) => ({ type: "say", text }), hotspot = (text: string) => ({ name: "Ding", walkTo: at, verbs: { look: [say(text)] } });
const person = (character: string) => ({ character, ...at, facing: "front", walkTo: at, verbs: { look: [say(character)] } });
const shell = { schemaVersion: 1, name: "Stube", walkable: { outer: [[0, 0], [100, 0], [100, 100]] }, depth: { far: { y: 0, scale: 1 }, near: { y: 100, scale: 1 } }, spawns: { start: { ...at, facing: "front" } } };
const own = (name: string, room: object = {}) => ({ schemaVersion: 1, id: "stube", characters: [person(name)], onEnter: [say(name)], hotspots: { [`hotspot-${name}`]: hotspot(name) }, ...room });
const layerOf = (since: string, file: string, flags: string[]) => ({ file, text: JSON.stringify({ schemaVersion: 1, since, start: { flags, inventory: [] } }) });
const level = (name: string, room: object = {}, flags = name === "oben" ? ["mitte.an"] : []): LevelFiles => ({ files: { "content/game.json": { startRoom: `flur-${name}` }, [`content/rooms/flur-${name}/room.json`]: { ...shell, id: `flur-${name}` }, [ROOM]: own(name, room) }, errors: [], layer: layerOf(`${name}.an`, `${name}/schicht.json`, flags) });
const bottom = (): LevelFiles => ({ files: { [ROOM]: { ...shell, ...own("unten"), parts: { licht: { visibleIf: { flag: "licht" } } } } }, errors: [] });

const holds = (c: Condition | undefined, flags: readonly string[]) => c === undefined || evalCondition(c, { flags: new Set(flags), inventory: new Map() });
const roomOf = ({ files }: { files: ContentFiles }) => files[ROOM] as Room;
const codes = (errors: readonly { code: string }[]) => errors.map((e) => e.code);
const part = (room: Room, name: string, flags: readonly string[]) => holds(room.parts![name]!.visibleIf, flags);

/** Was beim Betreten gesagt wird. Die Weichen aller Schichten stecken ineinander. */
const spoken = (list: Room["onEnter"], flags: string[]): string[] => (list ?? []).flatMap((e) => (e.type === "if" ? spoken(holds(e.cond, flags) ? e.then : e.else, flags) : e.type === "say" ? [e.text] : []));
/** Wessen Figur, Hotspot und Satz bei diesen Flags gelten */
const shown = ({ characters, hotspots, onEnter }: Room, flags: string[]) => [
  characters!.filter((c) => holds(c.visibleIf, flags)).map((c) => c.character), Object.keys(hotspots!).filter((h) => holds(hotspots![h]!.visibleIf, flags)).map((h) => h.slice("hotspot-".length)), spoken(onEnter, flags),
];
const only = (name: string) => [[name], [name], [name]];

test("FA-E-52: Drei Ebenen mit je einem Eintrag im selben Raum: Vor, zwischen und nach den zwei Flags gilt genau einer", () => {
  const { errors, layer, ...stack } = joinStack(bottom(), level("mitte"), level("oben"));
  assert.deepEqual([errors, layer!.since], [[], "oben.an"]);
  assert.deepEqual(TIMES.map((flags) => shown(roomOf(stack), flags)), ["unten", "mitte", "oben"].map(only));
});

test("FA-E-52: Vier Ebenen mit je einem Eintrag im selben Raum: In jedem Abschnitt gilt genau einer, geerbte Raumteile folgen der letzten Ebene, die sie nennt", () => {
  const set = (flag: string) => ({ inheritedParts: { licht: { visibleIf: { flag } } } }), times = [...TIMES, [...FLAGS, "dach.an"]];
  const { errors, layer, ...stack } = joinStack(bottom(), level("mitte", set("m")), level("oben"), level("dach", set("d"), FLAGS)), room = roomOf(stack);
  assert.deepEqual([errors, layer!.since], [[], "dach.an"]);
  assert.deepEqual(times.map((flags) => shown(room, flags)), ["unten", "mitte", "oben", "dach"].map(only));
  assert.deepEqual(times.map((flags) => ["licht", "m", "d"].filter((flag) => part(room, "licht", [...flags, flag]))), [["licht"], ["m"], ["m"], ["d"]]);
});

test("FA-E-52: Zwei Ebenen ergeben genau, was `joinContent` und `joinWorld` ergeben, ein Spiel allein bleibt, wie es ist", () => {
  const [low, top] = [bottom(), level("mitte")], { layer } = parseLayer(top.layer!.text), { files, errors, carried } = joinStack(low, top), plain = joinContent(low.files, top.files, layer!);
  assert.equal(JSON.stringify([files, errors, carried]), JSON.stringify([plain.files, plain.errors, plain.carried]), "auch in derselben Reihenfolge");
  assert.deepEqual(joinStack(low), { ...low, ownFiles: low.files });
  assert.deepEqual(joinWorlds([WORLD, { [EXTRA]: extra("krug") }]), joinWorld(WORLD, { [EXTRA]: extra("krug") }));
  assert.deepEqual(joinWorlds([WORLD]).files, WORLD);
});

test("FA-E-52: Fehlt eine schicht.json, nennt die Meldung ihren Pfad, und es bleibt nur die oberste Ebene", () => {
  const without = (name: string): LevelFiles => ({ ...level(name), layer: { file: `${name}/schicht.json` } }), named = (...levels: LevelFiles[]) => joinStack(bottom(), ...levels).errors.map((e) => `${e.code} ${e.file}`), top = level("oben");
  assert.deepEqual(named(without("mitte"), top), ["layer.invalid mitte/schicht.json"]);
  assert.deepEqual(named(without("mitte"), without("oben")), ["layer.invalid mitte/schicht.json", "layer.invalid oben/schicht.json"]);
  const { files, layer, ownFiles } = joinStack(bottom(), without("mitte"), top);
  assert.deepEqual([files, layer, ownFiles], [top.files, undefined, top.files]);
});

test("FA-E-52: Fehler jeder Ebene kommen an, ihr Startraum gehört ihr selbst", () => {
  const fault = (file: string) => ({ code: "content.json-invalid", file, message: "" }), clash = level("oben");
  assert.deepEqual(joinStack({ ...bottom(), errors: [fault("u")] }, { ...level("mitte"), errors: [fault("m")] }, { ...clash, errors: [fault("o")] }).errors.map((e) => e.file), ["u", "m", "o"]);
  assert.deepEqual(codes(joinStack(bottom(), level("mitte"), { ...clash, files: { "content/game.json": { startRoom: "flur-mitte" } } }).errors), ["layer.invalid"], "der Startraum der mittleren Ebene gehört ihr nicht");
});

test("FA-E-52: Ein geerbtes Raumteil gilt vor der Ebene, die es neu setzt, wie vorher, ab ihrem Flag nur nach ihrer Bedingung", () => {
  const set = (flag: string) => ({ visibleIf: { flag } }), low = bottom(), mid = level("mitte", { parts: { tafel: set("tafel") } });
  const under = roomOf(joinStack(low, mid)), { errors, ...stack } = joinStack(low, mid, level("oben", { inheritedParts: { tafel: set("neu"), licht: { visibleIf: { not: { flag: "oben.an" } } } } })), room = roomOf(stack);
  assert.deepEqual(errors, []);
  for (const time of TIMES.slice(0, 2)) for (const flags of [[], ["tafel"], ["licht"], ["neu"], ["tafel", "neu"]]) for (const name of ["licht", "tafel"])
    assert.equal(part(room, name, [...time, ...flags]), part(under, name, [...time, ...flags]), `${name} bei ${[...time, ...flags].join(", ")}`);
  assert.deepEqual([["tafel"], ["neu"], ["tafel", "neu"]].map((f) => part(room, "tafel", [...FLAGS, ...f])), [false, true, true]);
  assert.deepEqual([[], ["licht"]].map((f) => part(room, "licht", [...FLAGS, ...f])), [false, false], "mit dem Gegenteil des eigenen Flags ist es ganz weg");
  assert.deepEqual([[], ["licht"]].map((f) => part(under, "licht", ["mitte.an", ...f])), [false, true], "nicht genannt: gilt weiter");
});

test("FA-E-52: An einem geerbten Raumteil ändert eine Ebene nur `visibleIf`, alles andere ist ein Fehler", () => {
  const found = (licht: object) => joinStack(bottom(), level("mitte"), level("oben", { inheritedParts: { licht } })).errors.map((e) => `${e.code} ${e.message.split(":")[0]}`);
  assert.deepEqual(found({ visibleIf: { flag: "x" } }), []);
  assert.deepEqual(found({ visibleIf: { flag: "x" }, drives: [] }), ["content.schema inheritedParts.licht"]);
  assert.deepEqual(found({}), ["content.schema inheritedParts.licht.visibleIf"]);
});

test("FA-E-52: `parts` legt nur Neues an, `inheritedParts` ändert nur Vorhandenes, sonst meldet sich der Name", () => {
  const as = { visibleIf: { flag: "x" } }, mid = level("mitte", { parts: { tafel: as } }), found = (room: object) => {
    const { errors, ...stack } = joinStack(bottom(), mid, level("oben", room));
    return [errors.map((e) => `${e.code} ${e.file} ${e.message.split(":")[0]}`), Object.keys(roomOf(stack).parts!).sort()];
  };
  assert.deepEqual(found({ parts: { neu: as }, inheritedParts: { tafel: as, licht: as } }), [[], ["licht", "neu", "tafel"]]);
  assert.deepEqual(found({ parts: { tafel: as, licht: as } }), [[`layer.file-duplicate ${ROOM} parts.tafel`, `layer.file-duplicate ${ROOM} parts.licht`], ["licht", "tafel"]], "auch ein Name der mittleren Ebene");
  assert.deepEqual(found({ inheritedParts: { tafl: as } }), [[`layer.part-unknown ${ROOM} inheritedParts.tafl`], ["licht", "tafel"]], "ein Tippfehler wird kein neues Teil");
  assert.deepEqual(found({ parts: { neu: as }, inheritedParts: { neu: as } })[0], [`layer.part-unknown ${ROOM} inheritedParts.neu`], "das eigene Teil ist nicht geerbt");
  assert.deepEqual(codes(joinStack(bottom(), level("mitte", { inheritedParts: { tafel: as } })).errors), ["layer.part-unknown"], "auch bei zwei Ebenen");
});

test("FA-E-52: Nennt der Anfang einer Schicht das `since` der Schicht darunter nicht, meldet es ihre schicht.json", () => {
  const found = (...levels: LevelFiles[]) => joinStack(bottom(), ...levels).errors.map((e) => `${e.code} ${e.file} ${e.message.split(",")[0]}`);
  assert.deepEqual(found(level("mitte"), level("oben", {}, ["unten.ende", "mitte.an"])), []);
  assert.deepEqual(found(level("mitte"), level("oben", {}, ["unten.ende"])), ["layer.invalid oben/schicht.json „mitte.an“ fehlt in start.flags"]);
  assert.deepEqual(found(level("mitte")), [], "unter der ersten Schicht liegt ein ganzes Spiel ohne „since“");
});

test("FA-E-52: Der Anfang der obersten von vier Ebenen nennt das `since` jeder Schicht darunter, sonst meldet es sich mit Namen", () => {
  const found = (...flags: string[]) => joinStack(bottom(), level("mitte"), level("oben"), level("dach", {}, flags)).errors.map((e) => `${e.code} ${e.file} ${e.message.split(",")[0]}`);
  const lost = (flag: string) => `layer.invalid dach/schicht.json „${flag}“ fehlt in start.flags`;
  assert.deepEqual(found("mitte.an", "oben.an"), []);
  assert.deepEqual(found("oben.an"), [lost("mitte.an")], "auch das der Ebene ganz unten");
  assert.deepEqual(found("mitte.an"), [lost("oben.an")]);
  assert.deepEqual(found(), [lost("mitte.an"), lost("oben.an")]);
});

// ---- Die 3D-Seite ----

const BASE = "world3d/stube/base.json", EXTRA = "world3d/stube/beigabe.json";
const WORLD = { [BASE]: { schemaVersion: 1, id: "stube", frame: { position: [0, 0, 0], rotationY: 0, height: 3 }, assets: [{ id: "stube-huelle" }], cameras: { standard: { position: [0, 1, 5], target: [0, 1, 0], fov: 30 } } } };
const extra = (name: string) => ({
  schemaVersion: 1, assets: [{ id: name, at: [50, 20], grey: [{ box: [0.3, 0.7, 0.3], at: [0, 0.35, 0], part: name }] }],
  motions: { [`${name}-kippt`]: { type: "pose", node: `pivot:${name}`, a: {}, b: { rz: 9 }, hz: 1, damping: 0.3 } }, parts: { [name]: { drives: [{ do: "show", node: `part:${name}` }] } },
});

test("FA-E-53: Beigaben zweier Ebenen stehen im selben Raum, jede mit ihrer Herkunft", () => {
  const before = structuredClone(WORLD), { files, issues, extras, origins } = joinWorlds([WORLD, { [EXTRA]: extra("krug") }, { [EXTRA]: extra("napf") }]), { rooms, issues: found } = composeRooms(files, origins), { room } = rooms.get("stube")!;
  assert.deepEqual([issues, found, WORLD], [[], [], before]);
  assert.deepEqual([room.assets.map((a) => a.id), Object.keys(room.parts).sort(), Object.keys(room.motions).sort()], [["stube-huelle", "krug", "napf"], ["krug", "napf"], ["krug-kippt", "napf-kippt"]]);
  assert.deepEqual([...extras.get("stube")!], ["krug", "napf"]);
  assert.deepEqual([...origins.get("stube")!.keys()].sort(), ["krug", "napf"].flatMap((n) => [`assets.${n}`, `motions.${n}-kippt`, `parts.${n}`]).sort());
  // Dazu eine vierte: Alle drei Beigaben stehen im Raum.
  const four = joinWorlds([WORLD, ...["krug", "napf", "topf"].map((name) => ({ [EXTRA]: extra(name) }))]);
  assert.deepEqual([four.issues, [...four.extras.get("stube")!], composeRooms(four.files, four.origins).rooms.get("stube")!.room.assets.length], [[], ["krug", "napf", "topf"], 4]);
  // Hat nur eine der beiden Ebenen eine Beigabe, bleibt sie.
  assert.deepEqual([[...joinWorlds([WORLD, { [EXTRA]: extra("krug") }, {}]).extras.get("stube")!], [...joinWorlds([WORLD, {}, { [EXTRA]: extra("napf") }]).extras.get("stube")!]], [["krug"], ["napf"]]);
});

test("FA-E-53: Derselbe Schlüssel in den Beigaben zweier Ebenen ist ein Fehler, ebenso `base.json` für einen Raum der mittleren", () => {
  const { issues } = joinWorlds([WORLD, { [EXTRA]: extra("krug") }, { [EXTRA]: extra("krug") }]);
  assert.deepEqual(issues.map((i) => `${i.code} ${i.path}`), ["assets.krug", "motions.krug-kippt", "parts.krug"].map((key) => `room3d.duplicate-key ${key}`));
  assert.deepEqual(codes(joinWorlds([{}, WORLD, { [BASE]: {} }]).issues), ["game.base-light"]);
});

test("FA-E-53: Auch wenn die Schicht ein geerbtes Raumteil neu setzt, hängt sie nichts daran", () => {
  const found = (key: string) => extraIssues({ [EXTRA]: extra("krug") }, { [ROOM]: own("oben", { [key]: { krug: { visibleIf: { flag: "x" } } } }) }).map((i) => `${i.code} ${i.path}`);
  assert.deepEqual(found("parts"), []);
  assert.deepEqual(found("inheritedParts"), ["room3d.extra-part assets.krug.grey[0].part", "room3d.extra-part parts.krug"], "sonst stünde es auch vor dem Kapitel im Raum");
});
