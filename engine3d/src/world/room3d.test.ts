// Schema, Fragmente und Prüfungen. Die Meldungen stehen wörtlich im Test, weil Asset-Pakete allein damit arbeiten.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import type { Condition, Room } from "@engine/core/schema/index.ts";
import roomStep from "../../tools/check/steps/room3d.mjs";
import { duplicateKeys, readAssetNodes, readWorld } from "../../tools/world3d/readWorld.mjs";
import { formatIssue, type Issue } from "./issues.ts";
import { composeRooms } from "./room3d.ts";
import { areOpposite, checkRoom, type CheckOptions } from "./roomChecks.ts";

const root = fileURLToPath(new URL("../../", import.meta.url));
const read = (p: string) => JSON.parse(fs.readFileSync(`${root}${p}`, "utf8"));
const FILE = "world3d/maschinenraum/dampfmaschine.json";
const def = read("content3d/rooms/maschinenraum/room.json") as Room;
const base = () => read("world3d/maschinenraum/base.json");

/** Prüft den Maschinenraum mit einem oder mehreren Fragmenten. */
function check(fragment: object, more: Record<string, unknown> = {}, options?: CheckOptions): Issue[] {
  const { rooms, issues } = composeRooms({ "world3d/maschinenraum/base.json": base(), [FILE]: { schemaVersion: 1, ...fragment }, ...more });
  const room = rooms.get("maschinenraum");
  return [...issues, ...(room ? checkRoom(room, def, options) : [])];
}
const errors = (issues: Issue[]) => issues.filter((i) => i.level === "error").map(formatIssue);
const wheel = { type: "spin", node: "pivot:rad", rpm: -5, upSec: 3, downSec: 5 };

test("FA-E-31: die eingecheckten Räume haben keine Fehler, offene Teile sind nur Warnungen", () => {
  const world = readWorld(root);
  const { rooms, issues } = composeRooms(world.files);
  assert.deepEqual([...world.issues, ...issues], []);
  assert.deepEqual([...rooms.keys()].sort(), ["buehne", "foyer", "galerie", "maschinenraum", "werkstatt"]);
  for (const [id, room] of rooms) assert.deepEqual(errors(checkRoom(room, read(`content3d/rooms/${id}/room.json`))), []);
});

test("FA-E-31: `near` einer Lampe gibt es nur für einen Kegel mit Schatten und vor dem Ende der Reichweite", () => {
  const spot = { type: "spot", position: [0, 7, -14], target: [0, 0, 0], color: "#ffffff", intensity: 1, shadow: "static", range: 45, near: 8 };
  assert.deepEqual(errors(check({ lights: { sonne: spot } })), []);
  for (const wrong of [{ shadow: undefined }, { type: "sun" }, { near: 50 }]) assert.match(errors(check({ lights: { sonne: { ...spot, ...wrong } } })).join(), /„near“ gibt es nur für „spot“/);
});

test("FA-E-31: `with` und `box` einer Lampe: falsche Angaben fallen schon beim Prüfen auf", () => {
  const sun = { type: "sun", position: [0, 9, 0], color: "#ffffff", intensity: 1, shadow: "static", box: 8 }, moon = { type: "sun", with: "sonne", color: "#8888ff", intensity: 1, layer: "nacht" };
  const HALF = "„with“ mit eigenem Ort ist ein weiterer Stand der Sonne: nur für „sun“, mit „position“ und „target“, nicht ganz gebacken";
  assert.deepEqual(errors(check({ lights: { sonne: sun, mond: moon, tiefer: { ...moon, position: [0, 5, 0], target: [0, 0, 1] } } })), []);
  const found = errors(check({ lights: { sonne: { ...sun, type: "spot" }, ohne: { ...moon, layer: undefined }, doppelt: { ...moon, position: [0, 1, 0] }, ziel: { ...moon, target: [0, 0, 0] } } }));
  assert.deepEqual(found.map((t) => t.split(" › ")[1]!.split(" (")[0]), [
    "lights.sonne: „box“ gibt es nur für „sun“ mit „shadow“", "lights.ohne: „with“ braucht „layer“ und nimmt „shadow“ von der anderen Lampe",
    `lights.doppelt: ${HALF}`, `lights.ziel: ${HALF}`,
  ]);
});

test("FA-E-31: Schemafehler nennen Datei, Schlüssel, Erwartung und Fund", () => {
  const found = errors(check({
    motions: { rad: { ...wheel, rpm: "5" }, welle: { type: "spinn", node: "pivot:x" }, hebel: { type: "pose", node: "hebel", a: {}, b: { rz: 28 }, hz: 7 },
      hub: { type: "cycle", node: "pivot:hub", phase: "p", channel: "y", keys: [[0, 0], [0.5, 1]] }, frei: { type: "spin", node: "pivot:x", rpm: 1 } },
    parts: { glut: { drives: [{ do: "glow", node: "part:kohlen", on: 1, off: 0, ms: 200, farbe: "rot" }] }, "dampf-1": { drives: [] } },
    lights: { glut: { type: "point", color: "rot", intensity: 1 } },
    emmiter: {},
  }));
  assert.deepEqual(found, [
    `${FILE} › parts.glut.drives[0]: unbekannter Schlüssel „farbe“, erlaubt: do, node, on, off, ms, offMs, pulse, flicker (room3d.invalid)`,
    `${FILE} › parts.dampf-1: leere „drives“ sind nur mit „pair“ erlaubt (room3d.invalid)`,
    `${FILE} › motions.rad.rpm: erwartet Zahl, gefunden "5" (room3d.invalid)`,
    `${FILE} › motions.welle.type: erwartet eins von „spin“, „geared“, „cycle“, „pose“, „sway“, „gauge“, gefunden "spinn" (room3d.invalid)`,
    `${FILE} › motions.hebel.node: Knotenname beginnt mit „part:“ oder „pivot:“, danach Kleinbuchstaben, Ziffern, Bindestrich, gefunden "hebel" (room3d.invalid)`,
    `${FILE} › motions.hebel.damping: fehlt, erwartet Zahl (room3d.invalid)`,
    `${FILE} › motions.hub.keys: der letzte Wert muss gleich dem ersten sein, sonst springt die Bewegung (room3d.invalid)`,
    `${FILE} › motions.frei: ohne „phase“ braucht spin „upSec“ und „downSec“ (room3d.invalid)`,
    `${FILE} › lights.glut.color: Farbe als #rrggbb, gefunden "rot" (room3d.invalid)`,
    `${FILE} › lights.glut: braucht genau eins von „node“, „position“ und „with“ (room3d.invalid)`,
    `${FILE}: unbekannter Schlüssel „emmiter“, erlaubt: schemaVersion, look, mood, floor, hotspots, parts, phases, signals, motions, lights, emitters, cameras, sounds, actors, changes, dissolves, shades, covers, liquids, walkers, scenes, gives, boards, epilogs, timings, rests (room3d.invalid)`,
  ]);
});

test("FA-E-31: Rahmen: Winkel sind frei, Umriss und Boden müssen stimmen", () => {
  const file = "world3d/maschinenraum/base.json", frame = (change: object) => {
    const json = base();
    return errors(composeRooms({ [file]: { ...json, frame: { ...json.frame, ...change } } }).issues);
  };
  assert.deepEqual(frame({ rotationY: -61.5, floor: [{ h: 0.4 }] }), []);
  assert.deepEqual(frame({ outline: [[0, 0], [100, 0], [50, 40], [100, 100], [0, 100]] }), [`${file} › frame.outline: der Umriss muss konvex sein (room3d.invalid)`]);
  assert.deepEqual(frame({ floor: [{ h: 0.4, from: { y: 0, h: 1 }, to: { y: 9, h: 0 } }] }), [`${file} › frame.floor[0]: braucht entweder „h“ oder „from“ und „to“ (room3d.invalid)`]);
  assert.deepEqual(frame({ floor: [{ from: { y: 3, h: 1 }, to: { y: 3, h: 0 } }] }), [`${file} › frame.floor[0]: die Rampe braucht zwei verschiedene y (room3d.invalid)`]);
});

test("FA-E-31: doppelte Schlüssel über Fragmente hinweg sind ein Fehler, der beide Dateien nennt", () => {
  const other = { "world3d/maschinenraum/rohr.json": { schemaVersion: 1, motions: { rad: wheel } } };
  assert.deepEqual(errors(check({ motions: { rad: wheel } }, other)),
    [`world3d/maschinenraum/rohr.json › motions.rad: steht schon in ${FILE}. Jeder Schlüssel gehört genau einer Datei (room3d.duplicate-key)`]);
});

test("FA-E-31: ein Raum hat genau ein „look“, ein zweites nennt die erste Datei", () => {
  const look = { ambient: { sky: "#826c94", ground: "#6457bc", intensity: 1 }, environment: { from: [4, 1.7, 3], intensity: 0.9 }, picture: { exposure: 1, bloom: 0.2, godrays: 0, haze: "#ff8c4e", vignette: 0.3, occlusion: 0.9 } };
  assert.deepEqual(errors(check({ look })), []);
  assert.deepEqual(errors(check({ look }, { "world3d/maschinenraum/rohr.json": { schemaVersion: 1, look } })), [`world3d/maschinenraum/rohr.json › look: steht schon in ${FILE}. Ein Raum hat genau ein „look“ (room3d.duplicate-key)`]);
});

test("FA-E-31: doppelte Schlüssel in einer Datei findet der Leser, gleiche Namen an anderer Stelle nicht", () => {
  assert.deepEqual(duplicateKeys('{ "a": { "x": 1, "y": "x\\": {" },\n "b": [{ "x": 1 }, { "x": 2 }],\n "a": 3 }'), [{ path: "a", line: 3 }]);
  assert.deepEqual(duplicateKeys('{ "motions": { "rad": 1,\n "rad": 2 } }'), [{ path: "motions.rad", line: 2 }]);
});

test("FA-E-31: Hotspots wachsen feldweise: Griff und Blick ergänzt das Asset-Paket, den Knoten nennt base.json", () => {
  const grip = { hotspots: { "hotspot-hebel-a": { grip: "anchor:griff-a" } } };
  const { rooms, issues } = composeRooms({ "world3d/maschinenraum/base.json": base(), [FILE]: { schemaVersion: 1, ...grip } });
  assert.deepEqual(issues, []);
  assert.deepEqual(rooms.get("maschinenraum")!.room.hotspots["hotspot-hebel-a"], { node: "hotspot:hotspot-hebel-a", grip: "anchor:griff-a" });
  assert.deepEqual(errors(check({ hotspots: { "hotspot-hebel-a": { node: "hotspot:x" } } })),
    [`${FILE} › hotspots.hotspot-hebel-a.node: steht schon in world3d/maschinenraum/base.json. Jeder Schlüssel gehört genau einer Datei (room3d.duplicate-key)`]);
  assert.deepEqual(errors(check({ hotspots: { "hotspot-hebel-x": { grip: "anchor:griff-a" } } })),
    [`${FILE} › hotspots.hotspot-hebel-x: world3d/maschinenraum/base.json kennt diesen Hotspot nicht. Meintest du „hotspot-hebel-a“? (room3d.hotspot-unknown)`]);
});

test("FA-E-31: falscher Raumordner und fehlender Hotspot fallen auf, der Ordner figuren ist kein Raum", () => {
  const stray = composeRooms({ "world3d/maschinenraum/base.json": base(), "world3d/maschinenraun/dampfmaschine.json": { schemaVersion: 1 }, "world3d/figuren/lio.json": { beliebig: true } });
  assert.deepEqual(errors(stray.issues), ["world3d/maschinenraun/dampfmaschine.json: im Ordner „maschinenraun“ fehlt base.json. Falscher Raumname? Meintest du „maschinenraum“? (room3d.base-missing)"]);
  const thin = base();
  delete thin.hotspots["hotspot-kessel"];
  const { rooms } = composeRooms({ "world3d/maschinenraum/base.json": thin });
  assert.deepEqual(errors(checkRoom(rooms.get("maschinenraum")!, def)),
    ['world3d/maschinenraum/base.json › hotspots.hotspot-kessel: Hotspot aus room.json ist nicht zugeordnet, erwartet { "node": "hotspot:hotspot-kessel" } (room3d.hotspot-missing)']);
});

test("FA-E-31: unbekannte Teile, falsche Paare und falsche Verweise nennen den nächsten Namen", () => {
  const found = errors(check({
    parts: {
      "zahnrad-gros": { drives: [{ do: "motion", motion: "rad" }] },
      "schalter-aus": { drives: [], pair: "schacht-offen" },
      "hebel-a-oben": { drives: [{ do: "pose", motion: "rad" }] },
      "zahnrad-gross": { drives: [{ do: "motion", motion: "rat" }] },
    },
    motions: { rad: wheel, klein: { type: "geared", node: "pivot:klein", from: "rda", ratio: -2 }, ring: { type: "geared", node: "pivot:ring", from: "ring", ratio: 1 },
      zylinder: { type: "cycle", node: "pivot:kolben", phase: "wrk", channel: "y", keys: [[0, 0], [1, 0]] } },
    phases: { werk: { part: "zahnrad-gross", rpm: 5, upSec: 3.5, downSec: 5 } },
  }));
  assert.deepEqual(found, [
    `${FILE} › parts.zahnrad-gros: ist kein data-part von „maschinenraum“. Meintest du „zahnrad-gross“? (room3d.part-unknown)`,
    `${FILE} › parts.schalter-aus.pair: „schalter-aus“ und „schacht-offen“ sind in room.json nicht genau gegenteilig sichtbar, sie können kein Paar sein (room3d.pair-not-opposite)`,
    `${FILE} › parts.hebel-a-oben.drives[0]: „do“: „pose“ passt nicht zur Bewegung „rad“ vom Typ „spin“, erwartet „motion“ (room3d.drive-type)`,
    `${FILE} › parts.zahnrad-gross.drives[0].motion: „rat“ steht nicht unter „motions“. Meintest du „rad“? (room3d.ref-missing)`,
    `${FILE} › motions.zylinder.phase: „wrk“ steht nicht unter „phases“. Meintest du „werk“? (room3d.ref-missing)`,
    `${FILE} › motions.klein.from: „rda“ steht nicht unter „motions“. Es gibt: rad, ring, zylinder (room3d.ref-missing)`,
    `${FILE} › motions.ring.from: die Zahnräder treiben sich im Kreis an: ring → ring (room3d.gear-cycle)`,
  ]);
});

test("FA-E-31: Verweise auf Lichter, Effekte, Klänge und Kameras sind offen, bis ihre Datei sie liefert", () => {
  const issues = check({ parts: { glut: { drives: [{ do: "light", light: "glut" }] } } });
  assert.deepEqual(errors(issues), []);
  const open = issues.filter((i) => i.code === "room3d.ref-missing").map(formatIssue);
  assert.deepEqual(open, [`${FILE} › parts.glut.drives[0].light: „glut“ steht nicht unter „lights“. Kommt aus lights.json. Es gibt noch keinen (room3d.ref-missing)`]);
});

test("FA-E-31: Knoten werden geprüft, sobald Berichte da sind: fehlend, doppelt, am falschen Asset", () => {
  const fragment = { motions: { rad: wheel }, parts: { "zahnrad-gross": { drives: [{ do: "motion", motion: "rad" }] } } };
  const all = (extra: Record<string, string[]>) => new Map(base().assets.map((a: { id: string }) => [a.id, extra[a.id] ?? []] as const)) as Map<string, string[]>;
  const hotspots = Object.keys(def.hotspots!).map((h) => `hotspot:${h}`);
  assert.deepEqual(errors(check(fragment, {}, { nodes: all({ zahnradwerk: ["pivot:rad"], pult: hotspots }) })), []);
  assert.deepEqual(errors(check(fragment, {}, { nodes: all({ zahnradwerk: ["pivot:rat"], pult: hotspots }) })),
    [`${FILE} › motions.rad.node: Knoten „pivot:rad“ ist in keinem gebauten Asset. Meintest du „pivot:rat“? (room3d.node-missing)`]);
  assert.deepEqual(errors(check(fragment, {}, { nodes: all({ zahnradwerk: ["pivot:rad"], kessel: ["pivot:rad"], pult: hotspots }) })),
    [`${FILE} › motions.rad.node: Knoten „pivot:rad“ gibt es in mehreren Assets: kessel, zahnradwerk. Knotennamen sind je Raum eindeutig (room3d.node-ambiguous)`]);
  // Teilweise gebaut: Ein fremder Knoten bleibt offen, der Klickkörper im fertigen Asset aber ist ein Fehler.
  const partly = check(fragment, {}, { nodes: new Map([["kessel", ["hotspot:kessel"]]]), hotspotAsset: (h) => (h === "hotspot-kessel" ? "kessel" : "pult") });
  assert.deepEqual(errors(partly), ["kessel.glb: Klickkörper „hotspot:hotspot-kessel“ fehlt. Es gibt: hotspot:kessel (room3d.node-missing)"]);
  assert.ok(partly.some((i) => i.level === "open" && i.path === "motions.rad.node"));
});

test("FA-E-47: areOpposite rechnet auch mit einer Mindestzahl", () => {
  const [a, b, c] = ["a", "b", "c"].map((flag) => ({ flag })) as [Condition, Condition, Condition], two: Condition = { atLeast: { count: 2, of: [a, b, c] } };
  assert.ok(areOpposite(two, { any: [{ all: [{ not: a }, { not: b }] }, { all: [{ not: a }, { not: c }] }, { all: [{ not: b }, { not: c }] }] }));
  assert.ok(!areOpposite(two, { not: { any: [a, b, c] } }));
});

test("FA-E-31: areOpposite rechnet, statt Schreibweisen zu vergleichen", () => {
  const [a, b] = [{ flag: "a" }, { flag: "b" }];
  assert.ok(areOpposite({ all: [a, b] }, { any: [{ not: a }, { not: b }] }));
  assert.ok(!areOpposite(a, { all: [{ not: a }, b] }));
  assert.ok(areOpposite({ hasItem: "siegel" }, { not: { hasItem: "siegel" } }));
});

test("FA-E-31: Clips, Figuren und neue Effekte: Tippfehler nennen den nächsten Namen", () => {
  const fragment = {
    parts: { "schacht-offen": { drives: [{ do: "clip", asset: "schacht", clip: "auf", mode: "hold" }] }, glut: { drives: [{ do: "clip", asset: "schact", clip: "auf", mode: "hold" }] } },
    signals: { rueckweg: { when: { flag: "a" }, drives: [{ do: "clip", asset: "schacht", clip: "auf", mode: "once" }] } },
    actors: { kolben: { clips: [{ for: "idle", clip: "ohren-su" }] }, kolbn: { clips: [{ for: "talk", clip: "spielen" }] } },
  };
  const clips = new Map([["schacht", ["zu"]], ["kolben", ["idle", "ohren-zu"]]]);
  assert.deepEqual(errors(check(fragment, {}, { clips })), [
    `${FILE} › parts.schacht-offen.drives[0].clip: „schacht“ hat keinen Clip „auf“. Es gibt: zu (room3d.clip-missing)`,
    `${FILE} › parts.glut.drives[0].asset: „schact“ steht nicht unter „assets“. Meintest du „schacht“? (room3d.ref-missing)`,
    `${FILE} › signals.rueckweg.drives[0].clip: „schacht“ hat keinen Clip „auf“. Es gibt: zu (room3d.clip-missing)`,
    `${FILE} › signals.rueckweg.drives[0].mode: derselbe Clip läuft an anderer Stelle mit „hold“ (room3d.clip-mode)`,
    `${FILE} › actors.kolben.clips[0].clip: „kolben“ hat keinen Clip „ohren-su“. Meintest du „ohren-zu“? (room3d.clip-missing)`,
    `${FILE} › actors.kolbn: steht nicht unter „characters“ in room.json. Meintest du „kolben“? (room3d.actor-unknown)`,
  ]);
  assert.deepEqual(errors(check({
    emitters: { bogen: { effect: "water", node: "emit:bogen", rate: 40, color: "#5ac8ff" }, rauch: { effect: "steam", node: "emit:x", rate: 1, color: "#ffffff" } },
    phases: { auge: { rpm: 12, upSec: 0, downSec: 0 } }, motions: { blinzeln: { type: "cycle", node: "pivot:lid", phase: "auge", channel: "sy", keys: [[0, 1], [0.5, 0], [1, 1]] } },
  })), [
    `${FILE} › motions.blinzeln: „sy“ ist ein Faktor und größer als 0 (room3d.invalid)`,
    `${FILE} › emitters.rauch: „color“ gibt es nur für „water“ und „firework“ (room3d.invalid)`,
  ]);
});

test("FA-E-31: je Regel eine fehlerhafte Datei: Codes, die sonst kein Test auslöst", () => {
  const codes = (issues: Issue[]) => issues.map((i) => i.code), has = (issues: Issue[], code: string) => assert.ok(codes(issues).includes(code), `${code} fehlt in ${codes(issues).join(", ")}`);
  has(check({ motions: { hub: { type: "sway", node: "pivot:hub", deg: 3, sec: 2 }, rad: { type: "geared", node: "pivot:rad", from: "hub", ratio: 2 } } }), "room3d.gear-source");
  has(check({ phases: { werk: { rpm: 5, upSec: 3, downSec: 5 } }, motions: { rad: { ...wheel, phase: "werk", upSec: 9 } } }), "room3d.spin-timing");
  has(check({ parts: { "hebel-a-oben": { drives: [], pair: "hebel-a-unten" }, "hebel-a-unten": { drives: [], pair: "hebel-a-oben" } } }), "room3d.pair-empty");
  // Was noch jemand liefert, ist offen, kein Fehler.
  const open = check({}).filter((i) => i.level === "open");
  assert.deepEqual(codes(open).sort(), ["room3d.asset-missing", "room3d.part-missing"]);
  has(check({}, { "world3d/maschinenraum/base.json": { ...base(), id: "keller" } }), "room3d.id-mismatch");
});

test("FA-E-31: Dateien, die niemand lesen kann, und Asset-Berichte ohne Knotenliste", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "world3d-"));
  t.after(() => fs.rmSync(dir, { recursive: true }));
  const write = (file: string, text: string) => { fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true }); fs.writeFileSync(path.join(dir, file), text); };
  write("world3d/keller/base.json", "{ kaputt");
  write("world3d/keller/unten/licht.json", "{}");
  write("assets-out/uhr.report.json", "{}");
  assert.deepEqual(readWorld(dir).issues.map((i: Issue) => `${i.file} ${i.code}`), ["world3d/keller/base.json room3d.json-invalid", "world3d/keller/unten/licht.json room3d.path-invalid"]);
  assert.deepEqual(readAssetNodes(dir).issues.map((i: Issue) => `${i.file} ${i.code}`), ["assets-out/uhr.report.json room3d.report-invalid"]);
});

test("FA-E-55: Ein Bericht, der gemalte Fassungen unter den Knoten hat, muss sie auch unter „palettes“ nennen", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "world3d-")), nodes = ["palette:nigredo", "palette:silber", "part:aussicht"];
  t.after(() => fs.rmSync(dir, { recursive: true }));
  fs.mkdirSync(path.join(dir, "assets-out"));
  const read = (report: object) => { fs.writeFileSync(path.join(dir, "assets-out/fenster.report.json"), JSON.stringify(report)); const { issues, painted } = readAssetNodes(dir); return { found: issues.map((i: Issue) => i.code), text: issues.map((i: Issue) => i.message).join(), painted: [...painted.keys()] }; };
  const lost = read({ nodes }), half = read({ nodes, palettes: { "part:aussicht": ["nigredo"] } });
  assert.deepEqual([lost.found, half.found, lost.painted], [["room3d.report-invalid"], ["room3d.report-invalid"], []]);
  assert.match(half.text, /^„palettes“ nennt „palette:silber“ nicht/);
  assert.deepEqual(read({ nodes, palettes: { "part:aussicht": ["nigredo", "silber"] } }), { found: [], text: "", painted: ["fenster"] });
  assert.deepEqual(read({ nodes: ["part:aussicht"] }), { found: [], text: "", painted: [] });
});

test("FA-E-31: der Prüfschritt meldet Räume, die nur auf einer Seite stehen", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "raeume-"));
  t.after(() => fs.rmSync(dir, { recursive: true }));
  for (const d of ["content3d", "world3d"]) fs.cpSync(`${root}${d}`, path.join(dir, d), { recursive: true });
  fs.renameSync(path.join(dir, "world3d/werkstatt"), path.join(dir, "world3d/keller"));
  const found = (await roomStep.run({ root: dir })).errors;
  assert.ok(found.some((e) => /^world3d\/keller\/base\.json: .*\(room3d\.room-unknown\)$/.test(e)));
  fs.rmSync(path.join(dir, "world3d/keller"), { recursive: true });
  assert.ok((await roomStep.run({ root: dir })).errors.some((e) => e.startsWith("world3d/werkstatt/base.json: fehlt oder ist ungültig (room3d.base-missing)")));
});

test("FA-E-31: der Prüfschritt meldet Lichtwerte ohne „look“, ein Raum ganz ohne Licht ist erlaubt", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "raeume-")), file = path.join(dir, "world3d/galerie/lights.json");
  t.after(() => fs.rmSync(dir, { recursive: true }));
  for (const d of ["content3d", "world3d"]) fs.cpSync(`${root}${d}`, path.join(dir, d), { recursive: true });
  const found = async () => (await roomStep.run({ root: dir })).errors.filter((e) => e.includes("light."));
  const { look, ...rest } = JSON.parse(fs.readFileSync(file, "utf8")), missing = /^world3d\/galerie\/lights\.json: .*„look“.*\(light\.look-missing\)$/;
  assert.ok(look);
  assert.deepEqual(await found(), []);
  for (const broken of [rest, { schemaVersion: 1 }]) {
    fs.writeFileSync(file, JSON.stringify(broken));
    const errors = await found();
    assert.equal(errors.length, 1);
    assert.match(errors[0]!, missing);
  }
  fs.rmSync(file);
  assert.deepEqual(await found(), []);
  // Eine Lampe ohne „look“ fällt auch auf, wenn sie in einer anderen Datei steht, und die falsche Datei dazu.
  fs.writeFileSync(path.join(dir, "world3d/galerie/emitters.json"), JSON.stringify({ schemaVersion: 1, lights: rest.lights }));
  const stray = await found();
  assert.equal(stray.filter((e) => missing.test(e)).length, 1);
  assert.equal(stray.filter((e) => /^world3d\/galerie\/emitters\.json › lights\..*\(light\.file-wrong\)$/.test(e)).length, Object.keys(rest.lights).length);
});
