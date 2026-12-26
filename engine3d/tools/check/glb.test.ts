import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { AnimationClip, BoxGeometry, BufferAttribute, DirectionalLight, Group, Mesh, MeshStandardMaterial, PerspectiveCamera, SphereGeometry, VectorKeyframeTrack } from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { InstancedMesh, KeyframeTrack , Object3D} from "three";
import { buildAsset } from "../../assets-src/kit/export.ts";
import { defineAsset, type Kit } from "../../assets-src/kit/index.ts";
import { codesIn } from "../vertrag/codes.mjs";
import { checkGlb } from "./glb.mjs";
import { runSteps } from "./run.mjs";
import { failures, summary } from "./steps/assets.mjs";

const budget = { triangles: 1000, size: [1, 0.5, 0.2] as [number, number, number] };
const build = async (make: (kit: Kit) => Object3D, clips?: AnimationClip[]) => buildAsset(defineAsset({ id: "test", budget, build: make, clips: clips && (() => clips) }));
const plate = (kit: Kit) => kit.mesh(kit.bevelBox(1, 0.5, 0.2), "messing");
const errorsOf = (glb: Uint8Array, b = budget) => checkGlb(glb, b).errors.join(" | ");
/** Am Kit vorbei geschrieben: So sähe ein Asset aus, das die Regeln umgeht. */
const raw = async (object: Object3D, animations: AnimationClip[] = []) => new Uint8Array(await new GLTFExporter().parseAsync(object, { binary: true, animations }) as ArrayBuffer);
const bare = (change: (mesh: Mesh<SphereGeometry, MeshStandardMaterial>) => void = () => {}) => {
  const g = new SphereGeometry(0.5, 12, 8), m = new Mesh(g, new MeshStandardMaterial({ name: "mat:messing" }));
  g.setAttribute("color", new BufferAttribute(new Uint8Array(g.attributes.position.count * 4).fill(255), 4, true));
  g.setIndex([...g.index!.array].filter((_, i, a) => { const t = i - (i % 3); return new Set([a[t], a[t + 1], a[t + 2]]).size === 3; }));
  change(m);
  return m;
};

test("FA-E-32: ein gutes Asset ist fehlerfrei, Maße und Dreiecke stimmen mit dem Bericht", async () => {
  const { glb, report } = await build((kit) => kit.group(plate(kit), kit.hotspot("platte", kit.bevelBox(1.1, 0.6, 0.3, { bevel: 0 })), kit.pivot("rad", [0, 0, 0.05])));
  const found = checkGlb(glb, budget);
  assert.deepEqual(found.errors, []);
  assert.equal(found.triangles, report.triangles);
  found.size!.forEach((v, i) => assert.ok(Math.abs(v - report.size[i]) < 1e-3));
  assert.equal(errorsOf(await raw(bare()), { triangles: 500, size: [1, 1, 1] }), "");
});

test("FA-E-55: Fassungen je Farbwelt heißen in jedem Teil gleich, doppelt sind sie nur im selben Teil", async () => {
  const named = (name: string, ...children: Object3D[]) => { const g = new Group(); g.name = name; return g.add(...children); };
  const window = (...parts: Object3D[]) => raw(named("fenster", bare(), ...parts)), size = { triangles: 500, size: [1, 1, 1] as [number, number, number] }, both = () => [named("palette:rot"), named("palette:silber")];
  assert.equal(errorsOf(await window(named("part:tag", ...both()), named("part:abend", ...both())), size), "");
  assert.equal(errorsOf(await window(named("part:tag", named("palette:rot"), named("palette:rot"))), size), "Knotenname doppelt: palette:rot (asset.node-duplicate)");
  assert.equal(errorsOf(await window(named("palette:Rot")), size), "Knotenname nicht nach Vertrag: palette:Rot (asset.node-name)");
});

test("FA-E-32: Budget und Maße", async () => {
  const { glb } = await build(plate);
  const heavy = checkGlb(glb, { ...budget, triangles: 10 });
  assert.deepEqual(heavy.errors, []);
  assert.match(heavy.hints.join(), /^\d+ Dreiecke, Budget ist 10 \(asset\.heavy\)$/);
  assert.deepEqual(checkGlb(glb, budget).hints, []);
  assert.match(errorsOf(glb, { ...budget, size: [1, 0.7, 0.2] }), /Maß y ist 0\.500 m/);
});

test("FA-E-32: fehlende Attribute, falsches Material, NaN, krumme Normalen, entartete Dreiecke", async () => {
  const bad: [RegExp, Parameters<typeof bare>[0]][] = [
    [/COLOR_0 fehlt/, (m) => m.geometry.deleteAttribute("color")], [/TEXCOORD_0 fehlt/, (m) => m.geometry.deleteAttribute("uv")],
    [/unbekanntes Material „mat:unfug“/, (m) => { m.material.name = "mat:unfug"; }], [/NaN in POSITION/, (m) => m.geometry.attributes.position.setX(3, NaN)],
    [/entartete Dreiecke/, (m) => m.geometry.setIndex([...m.geometry.index!.array, 1, 1, 2])], [/COLOR_0 muss RGBA/, (m) => m.geometry.setAttribute("color", new BufferAttribute(new Float32Array(m.geometry.attributes.position.count * 3), 3))],
  ];
  for (const [pattern, change] of bad) assert.match(errorsOf(await raw(bare(change)), { triangles: 500, size: [1, 1, 1] }), pattern);
  // Krumme Normalen heilt der Exporter selbst, deshalb direkt in den Bytes verfälschen.
  const glb = await raw(bare()), text = new TextDecoder().decode(glb.subarray(20)), json = JSON.parse(text.slice(0, new DataView(glb.buffer).getUint32(12, true)));
  const view = json.bufferViews[json.accessors[json.meshes[0].primitives[0].attributes.NORMAL].bufferView], at = 28 + new DataView(glb.buffer).getUint32(12, true) + (view.byteOffset ?? 0);
  new DataView(glb.buffer).setFloat32(at, 5, true);
  assert.match(errorsOf(glb), /Normalen ohne Länge 1/);
});

test("FA-E-32: Kamera, Licht, falsche und doppelte Namen, großer Klickkörper", async () => {
  const named = (name: string, o: Object3D = new Group()) => { o.name = name; return o; };
  const scene = new Group().add(bare(), new PerspectiveCamera(), new DirectionalLight(), named("teil:rad"), named("part:Rad"), named("part:a"), named("part:a"), named("hotspot:kugel", bare((m) => { m.geometry = new SphereGeometry(1, 24, 16); })));
  const errors = errorsOf(await raw(scene));
  for (const p of [/Kamera/, /Licht/, /teil:rad/, /part:Rad/, /doppelt: part:a/, /hotspot:kugel: \d+ Dreiecke/]) assert.match(errors, p);
  // Texturen kann der Exporter in Node nicht schreiben, deshalb nur der Kopf der Datei.
  const json = new TextEncoder().encode(JSON.stringify({ textures: [{}], scenes: [{ nodes: [] }] }).padEnd(64)), glb = new Uint8Array(20 + json.length), head = new DataView(glb.buffer);
  head.setUint32(0, 0x46546c67, true); head.setUint32(12, json.length, true); glb.set(json, 20);
  assert.match(errorsOf(glb), /Textur in der GLB/);
  assert.match(checkGlb(new Uint8Array(40), budget).errors.join(), /keine GLB/);
});

test("FA-E-32: Clips auf Knoten mit Präfix und auf unbekannte Knoten brechen schon beim Bauen ab", async () => {
  const clip = (track: KeyframeTrack) => [new AnimationClip("x", 1, [track])], arm = () => { const g = new Group(); g.name = "arm"; return g; };
  for (const name of ["pivot:rad", "fehlt"]) await assert.rejects(build((kit) => kit.group(plate(kit), kit.pivot("rad", [0, 0, 0]), arm()), clip(new VectorKeyframeTrack(`${name}.position`, [0, 1], [0, 0, 0, 1, 1, 1]))), /ohne Präfix/);
  const { report } = await build((kit) => kit.group(plate(kit), arm()), clip(new VectorKeyframeTrack("arm.position", [0, 1], [0, 0, 0, 1, 1, 1])));
  assert.deepEqual(report.clips, [{ name: "x", duration: 1 }]);
});

test("FA-E-32: Unbewegtes mit gleichem Material wird ein Mesh, Benanntes bleibt eigen", async () => {
  const { report } = await build((kit) => kit.group(plate(kit), kit.group(plate(kit)), kit.mesh(kit.bevelBox(0.2, 0.2, 0.1), "kupfer"), kit.part("a", plate(kit), plate(kit))));
  assert.equal(report.drawCalls, 3);
});

test("FA-E-32: InstancedMesh übersteht Export und Laden: Zahl, Lage, Drehung, Größe, Farbe, extras", async () => {
  const { glb } = await build((kit) => {
    const m = kit.instances(kit.bevelBox(0.1, 0.1, 0.1), "messing", [{ at: [-0.45, 0.2, 0] }, { at: [0.4, 0, 0.05], rotate: [0, 0, 90], scale: [1, 2, 1] }], { castShadow: false });
    return kit.pivot("kette", [0, 0.1, 0], m);
  });
  (globalThis as { self?: unknown }).self ??= globalThis;
  const { scene } = await new GLTFLoader().parseAsync(glb.buffer as ArrayBuffer, "");
  let found: InstancedMesh | undefined;
  scene.traverse((o) => { if ((o as InstancedMesh).isInstancedMesh) found = o as InstancedMesh; });
  assert.ok(found);
  assert.equal(found.count, 2);
  assert.deepEqual([...found.instanceMatrix.array].slice(16).map((v) => Math.round(v * 100) / 100 + 0), [0, 1, 0, 0, -2, 0, 0, 0, 0, 0, 1, 0, 0.4, 0, 0.05, 1]);
  assert.equal(found.userData.castShadow, false);
  assert.equal(found.parent!.userData.name, "pivot:kette");
  assert.ok(found.geometry.attributes.color.normalized);
});

test("FA-E-32: gleiche Quelle, gleiche Bytes", async () => {
  const make = (kit: Kit) => kit.group(plate(kit), kit.mesh(kit.board(0.5, 0.05, 0.1), "holz"), kit.mesh(kit.text7("ÄB ß7!", { height: 0.05 }), "kupfer"));
  assert.deepEqual((await build(make)).glb, (await build(make)).glb);
});

test("FA-E-32: Figuren werden in Ruhe gemessen, nicht in der Bindehaltung. Lose Gewichte fallen auf", async () => {
  const arm = (kit: Kit) => {
    const rig = kit.rig({ joints: { root: { at: [0, 0, 0] }, arm: { at: [0, 1, 0], parent: "root" } }, bind: { arm: [0, 0, 90] } });
    return { rig, g: rig.attach(kit.place(kit.bevelBox(0.1, 1, 0.1), { at: [0, 0.5, 0] }), "arm") };
  };
  const good = await build((kit) => { const { rig, g } = arm(kit); return rig.build([[g, "figur"]]); });
  assert.deepEqual(checkGlb(good.glb, { triangles: 1000, size: [0.1, 1, 0.1], tolerance: 0.001 }).errors, []);
  const loose = await build((kit) => { const { rig, g } = arm(kit); g.attributes.skinWeight.setX(0, 0.5); return rig.build([[g, "figur"]]); });
  assert.match(errorsOf(loose.glb), /1 Punkte, deren Gewichte nicht 1 ergeben/);
});

type Json = { nodes: { name?: string; mesh?: number }[]; meshes: { primitives: { mode?: number; attributes: Record<string, number> }[] }[]; materials: { name: string }[]; animations: { channels: unknown[] }[]; scenes: { nodes: number[] }[]; [key: string]: unknown };
/** Dieselbe GLB mit geändertem Kopf, die Zahlen bleiben. So lässt sich jede Regel einzeln brechen. */
function tamper(glb: Uint8Array, change: (json: Json) => void): Uint8Array {
  const length = new DataView(glb.buffer, glb.byteOffset).getUint32(12, true), json = JSON.parse(new TextDecoder().decode(glb.subarray(20, 20 + length))) as Json;
  change(json);
  let text = new TextEncoder().encode(JSON.stringify(json));
  text = new TextEncoder().encode(JSON.stringify(json) + " ".repeat((4 - (text.length % 4)) % 4));
  const out = new Uint8Array(20 + text.length + glb.length - 20 - length);
  out.set(glb.subarray(0, 20)); out.set(text, 20); out.set(glb.subarray(20 + length), 20 + text.length);
  new DataView(out.buffer).setUint32(12, text.length, true);
  return out;
}

test("FA-E-32: je Regel eine fehlerhafte Datei: Jede meldet genau ihren Code", async () => {
  const make = (kit: Kit, rounds = 8) => kit.group(plate(kit), kit.hotspot("platte", new SphereGeometry(0.5, rounds, rounds)), Object.assign(new Group(), { name: "arm" }));
  const swing = () => [new AnimationClip("x", 1, [new VectorKeyframeTrack("arm.position", [0, 1], [0, 0, 0, 1, 1, 1])])];
  const { glb } = await build(make, swing()), heavy = await build((kit) => make(kit, 24), swing());
  const rig = await build((kit) => { const r = kit.rig({ joints: { root: { at: [0, 0, 0] } } }), g = r.attach(kit.bevelBox(1, 0.5, 0.2), "root"); g.attributes.skinWeight.setX(0, 0.5); return r.build([[g, "figur"]]); });
  const node = (json: Json, name: string) => json.nodes.find((n) => n.name === name)!, visible = (json: Json) => json.meshes.find((m) => m.primitives[0].attributes.COLOR_0 !== undefined)!.primitives[0];
  const broken: Record<string, [Uint8Array, typeof budget?]> = {
    "asset.unreadable": [new Uint8Array(40)],
    "asset.texture": [tamper(glb, (j) => { j.textures = [{}]; })],
    "asset.camera": [tamper(glb, (j) => { j.cameras = [{}]; })],
    "asset.light": [tamper(glb, (j) => { j.extensionsUsed = ["KHR_lights_punctual"]; })],
    "asset.facets": [(await build((kit) => kit.group(kit.mesh(kit.lathe([[0, 0], [0.1, 0], [0.1, 0.2], [0, 0.2]]), "glas-splitter")))).glb, { ...budget, size: [0.2, 0.2, 0.2] }],
    "asset.material-unknown": [tamper(glb, (j) => { for (const m of j.materials) m.name = "mat:unfug"; })],
    "asset.attributes": [tamper(glb, (j) => { delete visible(j).attributes.COLOR_0; })],
    "asset.mesh-broken": [tamper(glb, (j) => { visible(j).mode = 1; })],
    "asset.weights": [rig.glb],
    "asset.node-name": [tamper(glb, (j) => { node(j, "hotspot:platte").name = "hotspot:Platte"; })],
    "asset.node-duplicate": [tamper(glb, (j) => { j.nodes.push({ name: "arm" }); j.scenes[0].nodes.push(j.nodes.length - 1); })],
    "asset.hotspot-empty": [tamper(glb, (j) => { delete node(j, "hotspot:platte").mesh; })],
    "asset.hotspot-heavy": [heavy.glb],
    "asset.clip-target": [tamper(glb, (j) => { node(j, "arm").name = "pivot:arm"; })],
    "asset.clip-broken": [tamper(glb, (j) => { j.animations[0].channels = []; })],
    "asset.empty": [tamper(glb, (j) => { j.scenes[0].nodes = []; })],
    "asset.heavy": [glb, { ...budget, triangles: 10 }],
    "asset.size": [glb, { ...budget, size: [1, 0.7, 0.2] }],
  };
  assert.deepEqual(checkGlb(glb, budget).errors, []);
  for (const [code, [bytes, limit]] of Object.entries(broken)) {
    // Eine leere Szene hat auch kein Maß, deshalb dort ohne Vorgaben.
    const { errors, hints } = checkGlb(bytes, limit ?? (code === "asset.empty" ? undefined : budget)), found = [...errors, ...hints].map((e) => /\((asset\.[a-z-]+)\)$/.exec(e)?.[1]);
    assert.deepEqual([...new Set(found)], [code]);
    assert.equal(hints.length, code === "asset.heavy" ? 1 : 0, `${code}: Nur das Dreiecksbudget ist ein Hinweis`);
  }
  const known = codesIn(fs.readFileSync(new URL("./glb.mjs", import.meta.url), "utf8"), new Set(["asset"]));
  assert.deepEqual(Object.keys(broken).sort(), [...known].sort(), "Regel ohne fehlerhafte Datei");
});

test("FA-E-33: Splitter: Offen, zu groß oder als Instanz meldet die Prüfung der GLB asset.facets, einzeln und geschlossen nicht", async () => {
  const errors = async (make: (kit: Kit) => Object3D) => checkGlb((await build((kit) => kit.group(make(kit)))).glb).errors.join(" | ");
  const box = (side = 0.1, faces = 6) => { const g = new BoxGeometry(side, side, side); g.setIndex([...g.index!.array].slice(0, faces * 6)); return g; };
  assert.equal(await errors((kit) => kit.mesh(box(), "glas-splitter")), "");
  assert.match(await errors((kit) => kit.mesh(box(0.1, 5), "glas-splitter")), /nicht geschlossen.* \(asset\.facets\)$/);
  assert.match(await errors((kit) => kit.mesh(box(2), "glas-splitter")), /misst 3\.46 m.* \(asset\.facets\)$/);
  assert.match(await errors((kit) => kit.instances(box(), "glas-splitter", [{ at: [0, 0, 0] }, { at: [1, 0, 0] }])), /Instanz.* \(asset\.facets\)$/);
});

test("FA-E-32: ein Asset, das nicht baut, meldet der Prüfschritt mit Code und Grund", () => {
  assert.deepEqual(failures({ id: "uhr", error: "csg: Ring ist nicht geschlossen" }), ["uhr: baut nicht (asset.build-failed)\ncsg: Ring ist nicht geschlossen"]);
  assert.deepEqual(failures({ id: "uhr" }, { errors: ["Textur in der GLB (asset.texture)"] }), ["uhr: Textur in der GLB (asset.texture)"]);
});

test("FA-E-32: ein Asset über dem Dreiecksbudget ist nur ein Hinweis, auch mit CHECK_STRICT, falsche Maße bleiben ein Fehler", async () => {
  const { glb } = await build(plate), run = async (limit: typeof budget) => {
    const log: string[] = [], result = summary([{ id: "uhr", budget: limit, found: checkGlb(glb, limit) }], new Map());
    return { red: await runSteps([{ name: "assets", run: () => result }], { strict: true }, (line: string) => log.push(line)), log: log.join("\n") };
  };
  const heavy = await run({ ...budget, triangles: 10 });
  assert.equal(heavy.red, 0);
  assert.match(heavy.log, /1 Assets; Hinweis, über dem Budget: uhr \d+ Dreiecke, Budget ist 10 \(asset\.heavy\)$/);
  const wrong = await run({ ...budget, size: [1, 0.7, 0.2] });
  assert.equal(wrong.red, 1);
  assert.match(wrong.log, /Fehler {3}uhr: Maß y .*\(asset\.size\)/);
});

test("FA-E-32: der Prüfschritt nennt die Dreiecke je Raum, eine Tür zählt in beiden Räumen", () => {
  const checked = [["tuer", 1000], ["tisch", 250], ["ofen", 850]].map(([id, triangles]) => ({ id: id as string, budget, found: { errors: [], hints: [], triangles: triangles as number } }));
  const rooms = new Map([["keller", ["tuer", "tisch"]], ["turm", ["tuer", "ofen", "fehlt-noch"]]]);
  assert.deepEqual(summary([{ id: "kaputt", error: "csg" }, ...checked], rooms), {
    errors: ["kaputt: baut nicht (asset.build-failed)\ncsg"], info: "4 Assets; über 80 % vom Budget: tuer, ofen; Dreiecke je Raum ohne Figuren: keller 1.250, turm 1.850 (ohne fehlt-noch)",
  });
});
