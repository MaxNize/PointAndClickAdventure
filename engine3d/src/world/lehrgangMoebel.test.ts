// Treppe und Möbel im Lehrgang, gerechnet aus den gebauten Assets: Laufweg und Türen bleiben frei, keine Kamera steckt in ihnen, die
// Klickkörper sind so groß wie ihre Graukästen. Dazu, was sie erzählen: Wegweiser, Aushang, Haken und Vitrine folgen dem Inhalt.
import assert from "node:assert/strict";
import test from "node:test";
import { Box3, type Mesh, type Object3D, Triangle, Vector3 } from "three";
import aushang from "../../assets-src/aushang/index.ts";
import { GLOVE, NOTES, sentence } from "../../assets-src/aushang/texte.ts";
import { createKit } from "../../assets-src/kit/index.ts";
import bank, { SEAT } from "../../assets-src/lehrgang-bank/index.ts";
import { BEAM, DADO, DOORS, PLATE, ROOM } from "../../assets-src/lehrgang-huelle/measures.ts";
import leuchten from "../../assets-src/lehrgang-leuchten/index.ts";
import treppe, { SIGNS } from "../../assets-src/treppe/index.ts";
import vitrine from "../../assets-src/vitrine/index.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { createRoomDrives } from "./drives.ts";
import { play } from "./kapitel1Stage.ts";
import { loadGame } from "./loadGame.ts";

const { worlds, content } = loadGame(GAMES.kapitel1!), world = worlds.get("lehrgang")!, { def } = content.rooms.get("lehrgang")!;
type Built = { id: string; meshes: Mesh[]; targets: Mesh[] };
/** Gebaut wie für die GLB, an ihrem Platz im Raum */
const built: Built[] = await Promise.all([bank, vitrine, aushang, treppe, leuchten].map(async (asset): Promise<Built> => {
  const root: Object3D = await asset.build(createKit(asset.id).kit), [x, z] = world.assets.find(({ id }) => id === asset.id)!.at!, all: Mesh[] = [];
  root.position.set(x / 200, 0, z / 200); root.updateMatrixWorld(true);
  root.traverse((o) => { if ((o as Mesh).isMesh) all.push(o as Mesh); });
  return { id: asset.id, meshes: all.filter((m) => !m.name.startsWith("hotspot:")), targets: all.filter((m) => m.name.startsWith("hotspot:")) };
}));
const corner = (mesh: Mesh, i: number) => new Vector3().fromBufferAttribute(mesh.geometry.attributes.position!, i).applyMatrix4(mesh.matrixWorld);
const boxOf = (meshes: Mesh[]) => meshes.reduce((box, m) => box.expandByObject(m, true), new Box3());

const doors = [...DOORS.back, 9];
/** Was ein Punkt eines Möbels nicht darf. Vor der Treppe endet der Laufweg bei z 1,25, sonst bei 0,7. Hängendes und Bretter am Pfosten liegen über den Köpfen, die Pfütze ist flach. */
const LIMITS: Record<string, (id: string, at: Vector3) => boolean> = {
  "ragt in den Laufweg": (id, { y, z }) => y > 0.01 && y < 2.5 && z > (id === "treppe" ? 1.17 : 0.61),
  "steht vor einer Tür": (_, { x, y, z }) => y < 2.35 && z < 0.7 && doors.some((d) => Math.abs(x - d) < 0.6),
  "hängt zu tief": (id, { y }) => id === "lehrgang-leuchten" && y < 2.55,
};
test("FA-E-40: Treppe und Möbel im Lehrgang lassen den Laufweg frei und stoßen an keine Tür", () => {
  const out = new Set<string>();
  for (const { id, meshes } of built) for (const mesh of meshes) for (let i = 0; i < mesh.geometry.attributes.position!.count; i++) {
    const at = corner(mesh, i);
    for (const [what, broken] of Object.entries(LIMITS)) if (broken(id, at)) out.add(`${id} ${what}`);
  }
  assert.deepEqual([...out], []);
});

type Path = { position: number[]; target: number[] };
const pathsOf = (value: unknown): Path[] => (typeof value !== "object" || value === null ? [] : [...("position" in value && "target" in value ? [value as Path] : []), ...Object.values(value).flatMap(pathsOf)]);
/** Zu nah an einer der vier Wände, unten zählt der Sockel mit */
const walled = (x: number, y: number, z: number): boolean => Math.min(x, ROOM.w - x, z) < 0.1 || z > ROOM.d - 0.08 - (y < DADO.top ? 0.04 : 0);
/** Kommt dieser Punkt einer Fläche näher als 8 cm? */
function touches({ meshes }: Built, p: Vector3): boolean {
  const near = new Vector3(), t = new Triangle();
  return meshes.some((m) => {
    if (boxOf([m]).distanceToPoint(p) > 0.08) return false;
    const index = m.geometry.index!;
    for (let i = 0; i < index.count; i += 3) { t.set(corner(m, index.getX(i)), corner(m, index.getX(i + 1)), corner(m, index.getX(i + 2))); if (t.closestPointToPoint(p, near).distanceTo(p) < 0.08) return true; }
    return false;
  });
}
test("FA-E-41: Keine Kamera im Lehrgang steckt in Wand, Balken, Treppe oder Möbeln, auch nicht unterwegs", () => {
  const { cameras, scenes = {} } = world as unknown as { cameras: Record<string, Path>; scenes?: Record<string, { shots?: { path?: Path[] }[] }> }, out: string[] = [];
  const solid = built.map((asset) => ({ asset, box: boxOf(asset.meshes) }));
  const check = (name: string, [x, y, z]: number[]) => {
    // `standard` und `einfahrt` stehen vor dem Raum, dort ist die Vorderwand durchsichtig.
    if (z! > ROOM.d + 1) return;
    if (walled(x!, y!, z!)) out.push(`${name}: in der Wand`);
    if (y! > PLATE.y - PLATE.h / 2 - 0.05 && BEAM.x.some((b) => Math.abs(b - x!) < BEAM.w / 2 + 0.05)) out.push(`${name}: im Balken`);
    const p = new Vector3(x, y, z);
    for (const { asset, box } of solid) if (box.distanceToPoint(p) < 0.08 && touches(asset, p)) out.push(`${name}: in ${asset.id}`);
  };
  for (const [name, c] of Object.entries(cameras)) check(name, c.position);
  const shots = Object.entries(scenes).flatMap(([name, s]) => (s.shots ?? []).map((shot) => ({ name, path: pathsOf(shot) })));
  assert.ok(shots.length > 10, `nur ${shots.length} Einstellungen gefunden`);
  for (const { name, path } of shots) for (const [i, a] of path.entries()) {
    const b = path[i + 1] ?? a;
    for (let k = 0; k <= 8; k++) check(name, a.position.map((v, axis) => v + ((b.position[axis]! - v) * k) / 8));
  }
  assert.deepEqual([...new Set(out)], []);
});

test("FA-E-40: Jeder Klickkörper im Lehrgang ist mindestens so groß wie sein Graukasten", () => {
  for (const { id, targets } of built) {
    const place = world.assets.find((a) => a.id === id)!, grey = (place.grey ?? []).filter((g) => g.hotspot), [x, z] = place.at!;
    assert.deepEqual([...new Set(grey.map((g) => `hotspot:${g.hotspot}`))], targets.map((m) => m.name), id);
    for (const { box, at = [0, 0, 0] } of grey) {
      const middle = new Vector3(at[0] + x / 200, at[1], at[2] + z / 200), want = new Box3().setFromCenterAndSize(middle, new Vector3(...box)), have = boxOf(targets);
      assert.ok(have.expandByScalar(0.001).containsBox(want), `${id}: Kasten bei ${middle.toArray().map((v) => v.toFixed(2)).join(" | ")} ragt heraus`);
    }
  }
});
test("FA-E-40: Die Sitzfläche der Bank liegt 0,44 m hoch", () => {
  const { meshes } = built.find(({ id }) => id === "lehrgang-bank")!, seat = meshes.flatMap((m) => Array.from({ length: m.geometry.attributes.position!.count }, (_, i) => corner(m, i))).filter(({ y }) => y < 0.6);
  assert.equal(SEAT, 0.44);
  assert.ok(Math.abs(Math.max(...seat.filter(({ z }) => z > 0.4).map(({ y }) => y)) - SEAT) < 0.01);
});

/** Ziele hinter der Treppe in Semester 1: ihre Ausgänge und die Türen des Korridors, durch den man dort oben kommt */
const NAMES: Record<string, string> = { festsaal: "Festsaal", zimmer: "Zimmer", pruefungssaal: "Prüfungssaal" };
test("FA-E-40: Der Wegweiser an der Treppe nennt genau die Ziele, zu denen sie im Lauf von Semester 1 führt", () => {
  const goals = (text: string) => [...text.matchAll(/"room":"([\w-]+)"/g)].map((m) => m[1]!), stairs = JSON.stringify(def.hotspots!["hotspot-treppe"]!.exit), up = goals(stairs);
  assert.ok(up.includes("korridor"));
  // Die Türen des Korridors stehen in der Hauptspiel-Schicht: Der Raum weiß, wohin sie führen.
  const beyond = Object.values(content.rooms.get("korridor")!.def.hotspots!).flatMap((h) => goals(JSON.stringify(h.exit ?? {}))).filter((room) => room !== "lehrgang");
  const rooms = [...new Set([...up.filter((room) => room !== "korridor"), ...beyond])];
  assert.deepEqual(rooms.map((room) => NAMES[room] ?? room).sort(), [...SIGNS].sort());
});

const drivesAt = (flags: string[], items: string[] = []) => {
  const d = createRoomDrives(world, def);
  d.sync({ flags: new Set(flags), inventory: new Map(items.map((i) => [i, 1])) }, { snap: true }); d.update(0);
  return (prefix: string) => [...d.shown].filter(([node, on]) => on > 0 && node.startsWith(prefix)).map(([node]) => node);
};
/** Alle Lagen, in denen der Aushang etwas anderes sagt */
const BOARD: [string[], string[], string | null][] = [
  [["zeit.s1w1"], [], "grundlagen"], [["zeit.s1w1", "vorlesung.vorbei"], [], null], [["zeit.s1w1-techniken", "vorlesung.vorbei"], [], "techniken"], [["zeit.s1w1-techniken", "k1.r01.geloest"], [], "techniken-gefunden"],
  [["zeit.s1w2"], [], "ueben"], [["zeit.s1w2", "k1.r02.vorbei"], [], "trends"], [["zeit.s1w2", "k1.r02.vorbei", "k1.r03.vorbei"], [], "abendruhe"],
  [["zeit.s1w4"], [], "geschichte"], [["zeit.s1w4"], ["leihzettel"], "ausleihe"], [["zeit.s1w4"], ["geschichtsbuch"], "suppe"], [["zeit.s1w4"], ["leihzettel", "geschichtsbuch"], "suppe"],
  [["zeit.s1w6"], [], "post"], [["zeit.s1w19"], [], "pruefung"], [["zeit.s1w20"], [], "ferien"], [["zeit.s1w20-morgen"], [], null], [["zeit.s2w1"], [], null], [["zeit.s2w14"], [], null],
];
test("FA-E-41: Am Aushang hängt, was Vita dort vorliest, und der Handschuh nur, wenn sie ihn erwähnt", (t) => {
  assert.deepEqual([...new Set(BOARD.map(([, , id]) => id).filter(Boolean))].sort(), NOTES.map(({ id }) => id).sort());
  for (const [flags, items, id] of BOARD) {
    const { runtime, enter } = play(t), said: string[] = [], when = [...flags, ...items].join();
    enter("lehrgang", ["lehrgang.betreten", "k1.w19.begonnen", "k1.r09.begonnen", ...flags]);
    for (const item of items) runtime.runEffects([{ type: "addItem", item }]);
    runtime.events.on("say", ({ text }) => said.push(text));
    runtime.runEffects(def.hotspots!["hotspot-aushang"]!.verbs.look!);
    assert.equal(said.length, 1, when);
    const wanted = [...(id ? [`part:zettel-${id}`] : []), ...(/Handschuh/.test(said[0]!) ? ["part:zettel-handschuh"] : [])];
    assert.deepEqual(drivesAt(flags, items)("part:zettel-").sort(), wanted.sort(), when);
    const note = NOTES.find((n) => n.id === id);
    if (!note) continue;
    // Bleistiftzeilen und Zusätze stehen für sich, alles andere ist der Satz auf dem Blatt.
    const parts = [sentence(note.rows.filter((r) => !r.thin)), ...note.rows.filter((r) => r.thin && !r.strike).map((r) => r.text), ...(note.extraText ? [note.extraText] : [])];
    for (const part of parts) assert.ok(said[0]!.includes(part), `${id}: „${part}“ steht nicht in „${said[0]}“`);
  }
  for (const word of GLOVE.split(", ")) assert.ok(JSON.stringify(def.hotspots!["hotspot-aushang"]).includes(word), word);
});
test("FA-E-41: An den Haken über der Bank hängt, was zum Wetter passt, und in der Vitrine liegt der Stein erst nach der Vorführung", () => {
  const hooks = (...flags: string[]) => ["muetzen", "umhang", "schals"].filter((n) => drivesAt(flags)(`part:${n}`).length);
  assert.deepEqual([hooks("zeit.s1w1"), hooks("zeit.s1w4"), hooks("zeit.s1w6"), hooks("zeit.s1w19"), hooks("zeit.s1w20"), hooks("zeit.s1w20-morgen"), hooks("zeit.s2w1")], [["muetzen"], ["muetzen"], ["umhang"], ["schals"], ["schals"], [], []]);
  assert.deepEqual([drivesAt(["zeit.s1w2"])("part:vitrine-stein").length, drivesAt(["zeit.s1w2", "k1.r03.vorbei"])("part:vitrine-stein").length], [0, 1]);
});
test("FA-E-34: Die Laternen im Lehrgang brennen genau dann, wenn ihr Licht an ist, und nur am Abend", () => {
  for (const [flags, on] of [[["zeit.s1w1"], false], [["zeit.s1w2"], false], [["zeit.s1w2", "tag.abend"], true], [["zeit.s1w19"], false], [["zeit.s1w20", "k1.w20.abend"], true], [["zeit.s1w20-morgen", "k1.w20.abend"], false], [["zeit.s2w14"], true]] as [string[], boolean][]) {
    const d = createRoomDrives(world, def);
    d.sync({ flags: new Set(flags), inventory: new Map() }, { snap: true }); d.update(0);
    for (const part of ["part:gang-laternen", "part:treppenlaterne-an"]) assert.equal((d.shown.get(part) ?? 1) > 0, on, `${flags.join()}: ${part}`);
    const summer = flags.includes("zeit.s2w14");
    for (const place of ["links", "mitte", "treppe"]) assert.deepEqual([d.isOn("lights", `laterne-${place}`), d.isOn("lights", `abend-${place}`)], [on && summer, on && !summer], `${flags.join()}: ${place}`);
  }
});
test("FA-E-34: Die Laternen im Lehrgang haben eine eigene Schicht, sonst schalteten sie in der Sommernacht Abendmond und Abendhimmel mit an", () => {
  const { lights = {}, signals = {} } = world as unknown as { lights?: Record<string, { layer?: string; intensity?: number }>; signals?: Record<string, { drives: { do: string; light?: string }[] }> };
  const lanterns = ["laterne-links", "laterne-mitte", "laterne-treppe"], lamps = (name: string) => signals[name]!.drives.flatMap((d) => (d.do === "light" ? [d.light] : []));
  assert.deepEqual(Object.keys(lights).filter((name) => lights[name]!.layer === "laternen"), lanterns, "in der Schicht liegen nur die Laternen");
  assert.deepEqual(lamps("laternen-sommer"), lanterns, "das Signal schaltet nichts anderes");
  // Am Abend brennen sie schwächer (docs/licht-lehrgang.md), an denselben Orten.
  for (const name of lanterns) assert.ok(lights[name.replace("laterne", "abend")]!.intensity! < lights[name]!.intensity!, name);
  for (const name of ["mond", "himmel-abend"]) assert.notEqual(lights[name]!.layer, "laternen", name);
});
