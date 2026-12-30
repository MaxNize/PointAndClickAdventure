// Regeln der Schicht an einem kleinen Raum: was gilt vor dem Flag, was danach, und was meldet sich. Mit echten Räumen: layerGames.test.ts.
import assert from "node:assert/strict";
import test from "node:test";
import type { ContentFiles } from "@engine/core/content/load.ts";
import { validateContent } from "@engine/core/content/validate.ts";
import type { Condition, Effect, Room } from "@engine/core/schema/index.ts";
import { evalCondition } from "@engine/core/state/conditions.ts";
import { SILENT } from "../../tools/licht/key.mjs";
import { extraIssues } from "./extraChecks.ts";
import { joinContent, parseLayer, type Layer } from "./layer.ts";
import { joinWorld, LAYER_FILES } from "./layerWorld.ts";
import { composeRooms } from "./room3d.ts";

const say = (text: string): Effect => ({ type: "say", text }), at = { x: 10, y: 10 }, ROOM = "content/rooms/stube/room.json", START = "content/rooms/flur/room.json";
const LAYER: Layer = { since: "teil2", start: { flags: ["alt.fertig"], inventory: [{ item: "krug", count: 2 }] } };
const shell = { schemaVersion: 1, name: "Stube", walkable: { outer: [[0, 0], [100, 0], [100, 100]] }, depth: { far: { y: 0, scale: 1 }, near: { y: 100, scale: 1 } }, spawns: { start: { ...at, facing: "front" } } };
const person = (visibleIf?: Condition) => ({ character: "wirt", ...at, facing: "front", walkTo: at, verbs: { look: [say("Der Wirt.")] }, ...(visibleIf && { visibleIf }) });
const hotspot = (name: string, extra: object = {}) => ({ name, walkTo: at, verbs: { look: [say(`${name} alt`)] }, ...extra });

const base = (): ContentFiles => ({
  "content/game.json": { title: "Alt" }, "content/walkthrough.json": { steps: [] }, "content/items/krug/item.json": { id: "krug" },
  [ROOM]: {
    ...shell, id: "stube", characters: [person({ flag: "wirt.da" })], items: [{ item: "krug", ...at, walkTo: at }], parts: { tag: { visibleIf: { not: { flag: "abend" } } } }, onEnter: [say("Alt.")],
    hotspots: {
      "hotspot-tuer": hotspot("Tür", { exit: { room: "flur", spawn: "start", if: { flag: "tuer.auf" }, else: [say("Zu.")] }, useItem: { krug: [say("Nicht damit.")] } }),
      "hotspot-fass": hotspot("Fass", { visibleIf: { flag: "fass.da" } }), "hotspot-bild": hotspot("Bild"),
    },
  },
});
const extension = (more: object = {}) => ({
  schemaVersion: 1, id: "stube", spawns: { treppe: { ...at, facing: "left" } }, characters: [person()], parts: { waage: { visibleIf: { flag: "waage.da" } } }, onEnter: [say("Neu.")],
  hotspots: { "hotspot-tuer": { verbs: { look: [say("Tür neu")] }, exit: { if: { flag: "zeit.abend" } } }, "hotspot-waage": hotspot("Waage"), "hotspot-bild": { visibleIf: { flag: "bild.da" } } }, ...more,
});
const own = (room: unknown = extension()): ContentFiles => ({ "content/game.json": { title: "Neu", startRoom: "flur" }, [START]: { ...shell, id: "flur", onEnter: [say("Flur.")] }, [ROOM]: room });

const join = (room?: unknown, more: ContentFiles = {}) => { const { files, errors } = joinContent(base(), { ...own(room), ...more }, LAYER); return { files, errors, room: files[ROOM] as Room }; };
const holds = (c: Condition | undefined, flags: string[]) => c === undefined || evalCondition(c, { flags: new Set(flags), inventory: new Map() });
/** Was die Effekte bei diesen Flags täten, ohne die Weichen davor */
const spoken = (list: Effect[] | undefined, flags: string[]): string[] => (list ?? []).flatMap((e) => (e.type === "if" ? spoken(holds(e.cond, flags) ? e.then : e.else, flags) : e.type === "say" ? [e.text] : [e.type]));
const codes = (errors: readonly { code: string }[]) => errors.map((e) => e.code);

test("FA-E-52: Vor dem Kapitel gilt der Prolog, danach die Schicht: Figuren, Gegenstände, Hotspots, Raumteile, Ankunft", () => {
  const { room, errors } = join(), seen = (flags: string[]) => ({
    figures: room.characters!.map((c) => holds(c.visibleIf, flags)), items: room.items!.map((i) => holds(i.visibleIf, flags)),
    hotspots: Object.keys(room.hotspots!).filter((h) => holds(room.hotspots![h]!.visibleIf, flags)), parts: Object.keys(room.parts!).filter((p) => holds(room.parts![p]!.visibleIf, flags)), enter: spoken(room.onEnter, flags),
  });
  assert.deepEqual(errors, []);
  const ALL = ["wirt.da", "fass.da", "waage.da"];
  assert.deepEqual(seen(ALL), { figures: [true, false], items: [true], hotspots: ["hotspot-tuer", "hotspot-fass", "hotspot-bild"], parts: ["tag"], enter: ["Alt."] });
  assert.deepEqual(seen(["teil2", ...ALL]), { figures: [false, true], items: [false], hotspots: ["hotspot-tuer", "hotspot-waage"], parts: ["waage", "tag"], enter: ["Neu."] });
  assert.deepEqual(seen([]).figures, [false, false], "die eigene Bedingung zählt weiter");
  assert.deepEqual(seen(["teil2"]).parts, ["tag"]);
  assert.deepEqual([Object.keys(room.spawns).sort(), room.name, room.walkable], [["start", "treppe"], "Stube", shell.walkable]);
});

test("FA-E-52: Gemeinsamer Hotspot: Was die Schicht nennt, gilt ab dem Flag, was sie weglässt, bleibt in beiden Zuständen", () => {
  const { "hotspot-tuer": door, "hotspot-bild": picture } = join().room.hotspots!, NEW = "teil2";
  assert.deepEqual([spoken(door!.verbs.look, []), spoken(door!.verbs.look, [NEW])], [["Tür alt"], ["Tür neu"]]);
  assert.deepEqual([["tuer.auf"], ["zeit.abend"], [NEW, "tuer.auf"], [NEW, "zeit.abend"]].map((f) => holds(door!.exit!.if, f)), [true, false, false, true]);
  // Nicht genannt: `exit.else`, `useItem` und `visibleIf` der Tür, `verbs` des Bilds
  const before = (base()[ROOM] as Room).hotspots!;
  assert.deepEqual([door!.exit!.else, door!.useItem, door!.visibleIf, door!.name], [before["hotspot-tuer"]!.exit!.else, before["hotspot-tuer"]!.useItem, undefined, "Tür"]);
  assert.deepEqual(picture!.verbs, before["hotspot-bild"]!.verbs);
  assert.deepEqual([[], [NEW], [NEW, "bild.da"]].map((f) => holds(picture!.visibleIf, f)), [true, false, true]);
});

test("FA-E-88: Gegenstand am gemeinsamen Hotspot: Der genannte sagt ab dem Flag Neues, ein neuer davor den Standardsatz, ein nicht genannter immer dasselbe", () => {
  const GAME = "content/game.json", NEW = ["teil2"], old = base(), stube = old[ROOM] as { hotspots: Record<string, { useItem?: object }> };
  stube.hotspots["hotspot-tuer"]!.useItem = { krug: [say("Nicht damit.")], besen: [say("Fegen?")] };
  const layer = (useItem: object, defaults: object = { defaults: { useItem: "Bringt nichts." } }) => joinContent(old, { ...own(extension({ hotspots: { "hotspot-tuer": { useItem }, "hotspot-bild": { useItem } } })), [GAME]: { startRoom: "flur", ...defaults } }, LAYER);
  const said = ({ files }: ReturnType<typeof layer>, name: string) => Object.fromEntries(Object.entries((files[ROOM] as Room).hotspots![name]!.useItem!).map(([item, list]) => [item, [spoken(list, []), spoken(list, NEW)].flat()]));
  const joined = layer({ krug: [say("Passt.")], seil: [say("Hält.")] });
  assert.deepEqual(joined.errors, []);
  assert.deepEqual(said(joined, "hotspot-tuer"), { krug: ["Nicht damit.", "Passt."], besen: ["Fegen?", "Fegen?"], seil: ["Bringt nichts.", "Hält."] });
  assert.deepEqual(said(joined, "hotspot-bild"), { krug: ["Bringt nichts.", "Passt."], seil: ["Bringt nichts.", "Hält."] }, "Klickziel ohne altes `useItem`");
  assert.deepEqual((joined.files[ROOM] as Room).hotspots!["hotspot-tuer"]!.useItem!.besen, [say("Fegen?")], "nicht genannt heißt unverändert");
  assert.deepEqual(said(layer({ seil: [say("Hält.")] }, {}), "hotspot-bild"), { seil: ["Hält."] }, "ohne Standardsatz bleibt es davor still, der Kern meldet das Feld");
  assert.deepEqual(codes(layer({ krug: "Passt." }).errors), ["content.schema", "content.schema"], "je Klickziel einer");
});

test("FA-E-52: Ohne den Prolog beginnt die Schicht mit dessen Endstand, danach geschieht im Startraum nichts mehr davon", () => {
  const { files } = join(), enter = (files[START] as Room).onEnter;
  assert.deepEqual(spoken(enter, []), ["setFlag", "addItem", "addItem", "setFlag", "Flur."]);
  assert.deepEqual(spoken(enter, ["teil2"]), ["Flur."]);
  assert.deepEqual([(files["content/game.json"] as { title: string }).title, "content/walkthrough.json" in files], ["Neu", false], "beide kommen nur von der Schicht");
  assert.deepEqual(codes(joinContent(base(), { "content/game.json": { startRoom: "stube" } }, LAYER).errors), ["layer.invalid"], "im Raum des Prologs begänne die Schicht mitten im Prolog");
});

test("FA-E-52: Doppelte Datei, neue Form, anderes Verb und eigenes base.json haben je einen Code", () => {
  const door = (h: object) => extension({ hotspots: { "hotspot-tuer": h } }), look = { look: [say("Neu")] };
  assert.deepEqual(codes(join(undefined, { "content/items/krug/item.json": { id: "krug" } }).errors), ["layer.file-duplicate"], "auch wenn beide gleich sind");
  assert.deepEqual(codes(join(extension({ spawns: { start: { ...at, facing: "left" } } })).errors), ["layer.file-duplicate"]);
  assert.deepEqual(codes(join(extension({ parts: { tag: { visibleIf: { flag: "x" } } } })).errors), ["layer.file-duplicate"]);
  assert.deepEqual(codes(join(extension({ name: "Neu", walkable: shell.walkable, depth: shell.depth })).errors), ["layer.shape-fixed", "layer.shape-fixed", "layer.shape-fixed"]);
  assert.deepEqual(codes(join(door({ name: "Tor", walkTo: at, exit: { room: "keller", spawn: "start" } })).errors), ["layer.shape-fixed", "layer.shape-fixed", "layer.shape-fixed", "layer.shape-fixed"]);
  assert.deepEqual(codes(join(extension({ hotspots: { "hotspot-bild": { exit: { if: { flag: "x" } } } } })).errors), ["layer.shape-fixed"], "das Bild führt nirgends hin");
  assert.deepEqual(codes(join(door({ verbs: { ...look, open: [say("Auf")] } })).errors), ["layer.verbs-differ"]);
  assert.deepEqual(codes(join(door({ verbs: {} })).errors), ["layer.verbs-differ"]);
  // Erst, wenn ein Raum sie braucht: Gegenstände in einer Ergänzung
  assert.deepEqual(codes(join(extension({ items: [] })).errors), ["content.schema"]);
  assert.match(join(door({ usItem: {} })).errors[0]!.message, /^hotspots\.hotspot-tuer\..*„usItem“, erlaubt: visibleIf, verbs, exit, useItem$/);
  assert.deepEqual(codes(join(extension({ hotspots: { "hotspot-neu": { name: "Neu" } } })).errors), ["content.schema", "content.schema"], "ein neuer Hotspot braucht die volle Form");
  assert.deepEqual(codes(join(extension({ id: "stubbe" })).errors), ["content.id-mismatch"]);
  assert.deepEqual(codes(joinWorld(WORLD, { "world3d/stube/base.json": {}, "world3d/stube/lights.json": {} }).issues), ["game.base-light", "game.base-light"]);
});

test("FA-E-52: schicht.json fehlt, ist kaputt oder nennt Falsches: layer.invalid", () => {
  const good = { schemaVersion: 1, since: "teil2", start: { flags: [], inventory: [] } };
  assert.deepEqual(parseLayer(JSON.stringify(good)), { layer: { since: "teil2", start: good.start }, errors: [] });
  for (const text of [undefined, "{", JSON.stringify({ ...good, since: "Teil 2" }), JSON.stringify({ ...good, start: { flags: [], inventory: [{ item: "krug", count: 0 }] } })])
    assert.deepEqual(codes(parseLayer(text).errors), ["layer.invalid"], text);
});

test("FA-E-89: Das Ansehen aus der Ferne kommt bei geerbten Hotspots vom Grundspiel, neue dürfen es selbst nennen", () => {
  const files = base();
  (files[ROOM] as Room).hotspots!["hotspot-tuer"]!.lookFromAfar = true;
  const joined = (hotspots: object) => { const { files: out, errors } = joinContent(files, own(extension({ hotspots })), LAYER); return { codes: codes(errors), hotspots: (out[ROOM] as Room).hotspots! }; };
  const good = joined({ "hotspot-tuer": { verbs: { look: [say("Tür neu")] } }, "hotspot-waage": hotspot("Waage", { lookFromAfar: true }) });
  assert.deepEqual([good.codes, good.hotspots["hotspot-tuer"]!.lookFromAfar, good.hotspots["hotspot-waage"]!.lookFromAfar], [[], true, true]);
  for (const lookFromAfar of [true, false]) assert.deepEqual(joined({ "hotspot-tuer": { lookFromAfar } }).codes, ["layer.shape-fixed"]);
});

// ---- Die 3D-Seite ----

const box = (part?: string) => ({ box: [0.3, 0.7, 0.3], at: [0, 0.35, 0], hotspot: "hotspot-waage", ...(part && { part }) }), EXTRA = "world3d/stube/beigabe.json", BASE = "world3d/stube/base.json";
const WORLD = {
  [BASE]: { schemaVersion: 1, id: "stube", frame: { position: [0, 0, 0], rotationY: 0, height: 3 }, assets: [{ id: "stube-huelle" }], hotspots: { "hotspot-tuer": { node: "hotspot:hotspot-tuer" } }, cameras: { standard: { position: [0, 1, 5], target: [0, 1, 0], fov: 30 } } },
  "world3d/stube/sounds.json": { schemaVersion: 1, signals: { abend: { when: { flag: "abend" }, drives: [{ do: "sound", sound: "wind" }] } } },
  "world3d/effekte/stimmungen.json": { schemaVersion: 1, moods: { alt: {} }, rules: [{ mood: "alt", when: { flag: "a" }, ms: 0 }] },
};
const extra = (part: string | undefined = "waage") => ({ schemaVersion: 1, assets: [{ id: "waage", at: [50, 20], grey: [box(part)] }], hotspots: { "hotspot-waage": { node: "hotspot:hotspot-waage" } }, passages: { flur: { how: "schnitt" } } });

test("FA-E-52: Dateien desselben Raums wachsen zusammen, derselbe Schlüssel auf beiden Seiten ist ein Fehler", () => {
  const signal = { when: { flag: "b" }, drives: [{ do: "sound", sound: "wind" }] }, moods = (name: string) => ({ schemaVersion: 1, moods: { [name]: {} }, rules: [{ mood: name, when: { flag: "b" }, ms: 0 }] });
  const { files, issues } = joinWorld(WORLD, { "world3d/stube/sounds.json": { schemaVersion: 1, signals: { neu: signal } }, "world3d/stube/cameras.json": { schemaVersion: 1 }, "world3d/effekte/stimmungen.json": moods("neu") });
  assert.deepEqual(issues, []);
  assert.deepEqual(Object.keys((files["world3d/stube/sounds.json"] as { signals: object }).signals).sort(), ["abend", "neu"]);
  const effects = files["world3d/effekte/stimmungen.json"] as { moods: object; rules: { mood: string }[] };
  assert.deepEqual([Object.keys(effects.moods).sort(), effects.rules.map((r) => r.mood)], [["alt", "neu"], ["alt", "neu"]]);
  assert.deepEqual(joinWorld(WORLD, { "world3d/stube/sounds.json": { schemaVersion: 1, signals: { abend: signal } } }).issues.map((i) => `${i.code} ${i.path}`), ["room3d.duplicate-key signals.abend"]);
  assert.deepEqual(codes(joinWorld(WORLD, { "world3d/effekte/stimmungen.json": moods("alt") }).issues), ["room3d.duplicate-key"]);
  assert.deepEqual(codes(joinWorld({ ...WORLD, "world3d/figuren/wirt.json": {} }, { "world3d/figuren/wirt.json": {} }).issues), ["layer.file-duplicate"]);
});

test("FA-E-52: Lampen und andere Abschnitte zum gebackenen Licht sind auch in einer erlaubten Datei ein Fehler", () => {
  const found = (name: string, json: object) => joinWorld(WORLD, { [`world3d/stube/${name}`]: { schemaVersion: 1, ...json } }).issues.map((i) => `${i.code} ${i.path}`), when = { flag: "b" };
  const lamp = { lights: { lampe: { type: "point", position: [0, 2, 0], color: "#ffffff", intensity: 5 } } };
  for (const name of ["sounds.json", "cameras.json", "figuren.json"]) assert.deepEqual(found(name, { ...lamp, look: {}, motions: {} }), ["lights", "look", "motions"].map((key) => `game.base-light ${key}`), name);
  assert.deepEqual(found("sounds.json", { signals: { neu: { when, drives: [{ do: "sound", sound: "wind" }, { do: "show", node: "move:truhe" }] } } }), ["game.base-light signals.neu.drives[1].do"], "`show` nimmt einen Knoten aus dem gebackenen Licht");
  // Gegenprobe: Was in diese Dateien gehört, geht.
  assert.deepEqual([found("sounds.json", { phases: {}, sounds: {}, signals: {} }), found("cameras.json", { cameras: {} }), found("figuren.json", { actors: {} })], [[], [], []]);
  // In den eigenen Räumen der Schicht gilt das nicht, sie bäckt sie selbst.
  assert.deepEqual(joinWorld(WORLD, { "world3d/flur/base.json": {}, "world3d/flur/cameras.json": { schemaVersion: 1, ...lamp } }).issues, []);
});

test("FA-E-53: Eine Beigabe hängt an der Basis des Prologs, die Quelle bleibt gleich", () => {
  const before = structuredClone(WORLD), { files, issues, extras } = joinWorld(WORLD, { [EXTRA]: extra() }), { rooms, issues: found } = composeRooms(files), { room } = rooms.get("stube")!;
  assert.deepEqual([issues, codes(found), EXTRA in files], [[], [], false]);
  assert.deepEqual([room.assets.map((a) => a.id), Object.keys(room.hotspots).sort(), Object.keys(room.passages)], [["stube-huelle", "waage"], ["hotspot-tuer", "hotspot-waage"], ["flur"]]);
  assert.deepEqual([[...extras.get("stube")!], WORLD], [["waage"], before]);
  const twice = { schemaVersion: 1, assets: [{ id: "stube-huelle" }], hotspots: { "hotspot-tuer": { node: "hotspot:hotspot-tuer" } } };
  assert.deepEqual(joinWorld(WORLD, { [EXTRA]: twice }).issues.map((i) => i.path), ["assets.stube-huelle", "hotspots.hotspot-tuer"]);
  assert.deepEqual(codes(joinWorld(WORLD, { [EXTRA]: { schemaVersion: 1, lights: {} } }).issues), ["room3d.invalid"], "Lampen gehören nie in eine Beigabe");
});

test("FA-E-53: Eine Beigabe gibt es nur in einer Schicht und nur zu einem Raum des Prologs", () => {
  assert.deepEqual(codes(composeRooms({ ...WORLD, [EXTRA]: extra() }).issues), ["room3d.extra-only"]);
  assert.deepEqual(codes(composeRooms(joinWorld({}, { ...WORLD, [EXTRA]: extra() }).files).issues), ["room3d.extra-only"], "im eigenen Raum der Schicht");
});

test("FA-E-53: Jeder Kasten einer Beigabe hängt an einem Raumteil, das die Schicht anlegt", () => {
  const found = (json: unknown) => extraIssues({ [EXTRA]: json }, own()).map((i) => `${i.code} ${i.path}`), bare = { ...extra(), assets: [{ id: "waage" }] }, loose = extra();
  delete (loose.assets[0]!.grey[0] as { part?: string }).part;
  assert.deepEqual(found(extra()), []);
  assert.deepEqual(found(loose), ["room3d.extra-part assets.waage.grey[0].part"]);
  assert.deepEqual(found(extra("tag")), ["room3d.extra-part assets.waage.grey[0].part"], "ein Raumteil des Prologs gälte auch dort");
  assert.deepEqual(found(bare), ["room3d.extra-part assets.waage"]);
});

test("FA-E-53: Eine Schicht darf im gebackenen Raum genau die Dateien haben, die nicht zum Lichtschlüssel zählen", () => {
  assert.deepEqual([...LAYER_FILES].sort(), [...SILENT].sort());
});

test("FA-E-69: Handlungszähler von Grundspiel und Kapitel gelten beide, dieselbe Datei auf beiden Seiten nicht", () => {
  const file = (id: string) => `content/counters/${id}.json`, counter = (id: string) => ({ schemaVersion: 1, id, stations: 2, arrived: [] });
  const joinCounters = (...ids: string[]) => joinContent({ ...base(), [file("alt")]: counter("alt") }, { ...own(), ...Object.fromEntries(ids.map((id) => [file(id), counter(id)])) }, LAYER);
  const { files, errors } = joinCounters("neu");
  assert.deepEqual([files[file("alt")], files[file("neu")], errors], [counter("alt"), counter("neu"), []]);
  assert.deepEqual(codes(joinCounters("alt").errors), ["layer.file-duplicate"]);
});

test("FA-E-69: Der Anfang der Schicht darf den Stand eines Zählers aus dem Grundspiel enthalten, ihr Inhalt nicht", () => {
  const counter = { schemaVersion: 1, id: "x", stations: 2, arrived: [] }, layer: Layer = { ...LAYER, start: { flags: ["counter.x.1", "scale.probe.equal"], inventory: [] } };
  const reserved = (...onEnter: Effect[]) => {
    const { files, carried, errors } = joinContent({ ...base(), "content/counters/x.json": counter }, { ...own(), [START]: { ...shell, id: "flur", onEnter }, "content/rooms/flur/room.svg": "<svg/>" }, layer);
    assert.deepEqual(errors, []);
    assert.ok((files[START] as Room).onEnter!.length === onEnter.length + 1, "der Anfang steht davor");
    return validateContent(files, carried).errors.filter((e) => e.code === "content.flag-reserved").map((e) => e.message.split(":")[0]);
  };
  assert.deepEqual(reserved(say("Flur.")), []);
  assert.deepEqual(reserved({ type: "setFlag", flag: "counter.x.1" }, { type: "clearFlag", flag: "counter.x.2" }), ["onEnter.1", "onEnter.2"], "dasselbe Flag im eigenen Inhalt bleibt ein Fehler");
});
