// Vitas Trank aus der gebauten GLB: Drehpunkt, Abstand zum Glas, Clips bei jeder Bildrate. Dazu das Gefäß mit Schnittebene.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { before, test } from "node:test";
import { BoxGeometry, Euler, Group, Mesh, Quaternion, SphereGeometry, Vector3, type SkinnedMesh } from "three";
import { buildAssets } from "../../tools/assets/build.mjs";
import { loadFigure } from "../../tools/check/figure.ts";
import { ROOT } from "../../tools/lib/alias.mjs";
import { liquidState } from "../materials/liquidState.ts";
import { createCharacterRig, figureSchema } from "./characterRig.ts";
import { setWorldQuaternion } from "./ik.ts";
import { createFigureLiquids, createSwell } from "./figureLiquids.ts";
import { createLiquid } from "./liquids.ts";

const RAD = Math.PI / 180;
const spec = figureSchema.parse(JSON.parse(fs.readFileSync(path.join(ROOT, "world3d/figuren/vita.json"), "utf8")));
const TRANK = spec.liquids![0]!, SLOSH = TRANK.slosh;
before(async () => { const [built] = await buildAssets(["vita"]); assert.ok(!built.error, built.error ?? ""); });

async function vita(clip?: string, { calm = false, by = spec }: { calm?: boolean; by?: typeof spec } = {}) {
  const figure = await loadFigure(fs.readFileSync(path.join(ROOT, "assets-out/vita.glb"))), rig = createCharacterRig(figure.root, figure.clips, by, { calm: () => calm }), node = rig.bones.get("liquid")!;
  if (clip) { rig.play(clip, { fade: 0 }); rig.update(0); }
  /** Neigung der Oberfläche in Grad nach x und z. */
  const lean = () => { const n = new Vector3(0, 1, 0).applyQuaternion(node.getWorldQuaternion(new Quaternion())); return [Math.atan2(n.x, n.y) / RAD, Math.atan2(n.z, n.y) / RAD]; };
  return { ...figure, rig, node, lean };
}
const points = (mesh: SkinnedMesh) => Array.from({ length: mesh.geometry.attributes.position.count }, (_, i) => mesh.getVertexPosition(i, new Vector3()).applyMatrix4(mesh.matrixWorld));

test("FA-E-31: Vitas Trank: Bei jeder Neigung bis 24° bleibt er mindestens 3 mm vom Glas weg", async () => {
  const { root, meshes, node, rig } = await vita("idle"), mesh = (name: string) => meshes.find((m) => m.name === name)!, center = node.getWorldPosition(new Vector3());
  root.updateMatrixWorld(true);
  // Innen ist das Glas eine Kugel um das Gelenk, nur am Hals ist es offen und weiter weg
  const glass = Math.min(...points(mesh("glas")).map((p) => p.distanceTo(center))), rest = node.getWorldQuaternion(new Quaternion());
  for (const [x, z] of [[0, 0], [SLOSH.max, 0], [-SLOSH.max, 0], [0, SLOSH.max], [0, -SLOSH.max], [17, 17]]) {
    setWorldQuaternion(node, new Quaternion().setFromEuler(new Euler(x * RAD, 0, z * RAD)).multiply(rest));
    root.updateMatrixWorld(true);
    const gap = (glass - Math.max(...points(mesh("trank")).map((p) => p.distanceTo(center)))) * 1000;
    assert.ok(gap >= 3, `${x}°/${z}°: ${gap.toFixed(2)} mm`);
  }
  rig.dispose();
});

test("FA-E-31: Vitas Trank: Im Stand waagerecht, und über 300 Bilder ohne neue Haltung summiert sich nichts auf", async () => {
  const { root, node, lean } = await vita("idle"), liquid = createLiquid(root, TRANK);
  // Kein Mixer, das Gelenk behält also die Drehung vom letzten Bild
  liquid.update(0);
  const start = node.quaternion.clone();
  for (let i = 0; i < 300; i++) liquid.update(1 / 60);
  assert.ok(Math.hypot(...lean()) < 0.01, lean().join());
  assert.ok(node.quaternion.angleTo(start) < 1e-4);
});

test("FA-E-31: Vitas Trank: Gehen und Winken schwappen sichtbar, nie über 24°, und bei 30, 60 und 120 Bildern gleich", async () => {
  for (const clip of ["winken", "walk"]) {
    const runs = await Promise.all([30, 60, 120].map(async (fps) => {
      const { rig, lean } = await vita(clip), seen: number[][] = [];
      for (let i = 1; i <= fps * 3; i++) { rig.update(1 / fps); if (i % (fps / 30) === 0) seen.push(lean()); }
      return seen;
    }));
    const size = runs[2].map((v) => Math.hypot(...v));
    assert.ok(Math.max(...size) > 10 && Math.max(...size) <= SLOSH.max + 1, `${clip}: größte Neigung ${Math.max(...size)}`);
    for (const r of runs) r.forEach((v, i) => { const off = Math.hypot(v[0] - runs[2][i][0], v[1] - runs[2][i][1]); assert.ok(off < 1, `${clip}, Bild ${i}: ${off.toFixed(2)}° Abstand`); });
  }
});

test("FA-E-31: Vitas Trank: „Bewegung verringern“ halbiert die größte Neigung", async () => {
  const { rig, lean } = await vita("jubeln", { calm: true });
  let most = 0;
  for (let i = 0; i < 160; i++) { rig.update(1 / 60); most = Math.max(most, Math.hypot(...lean())); }
  assert.ok(most > 5 && most <= SLOSH.max / 2 + 0.2, `${most}`);
});

/** Dasselbe ohne Rechnung: reine Handanimation */
const plain = { ...spec, liquids: undefined };

/** Hin zum Schwenken und zurück, einmal in Ruhe und einmal mitten im Übergang abgebrochen */
const SWINGS = [["walk", 1], ["kolben", 2.5], ["walk", 1], ["kolben", 0.1], ["walk", 1]] as const;

/** Größte Drehung der Oberfläche in einem Bild, in Grad. */
async function fastest(by: typeof spec, fps: number, fade = 0.22): Promise<number> {
  const { rig, node } = await vita("walk", { by }), up = () => new Vector3(0, 1, 0).applyQuaternion(node.getWorldQuaternion(new Quaternion()));
  let last = up(), most = 0;
  for (const [clip, sec] of SWINGS) {
    rig.play(clip, { fade });
    for (let i = 0; i < sec * fps; i++) { rig.update(1 / fps); const now = up(); most = Math.max(most, now.angleTo(last) / RAD); last = now; }
  }
  return most;
}

test("FA-E-31: Vitas Trank: Im Clip „kolben“ gilt die Bewegung der Vorlage", async () => {
  const fps = 120, one = await vita("walk"), hand = await vita("walk", { by: plain });
  let swung = 0;
  for (const [clip, sec] of SWINGS) {
    for (const { rig } of [one, hand]) rig.play(clip, { fade: 0.22 });
    for (let i = 0; i < sec * fps; i++) {
      for (const { rig } of [one, hand]) rig.update(1 / fps);
      if (clip === "kolben" && i > 0.3 * fps) { const [a, b] = [one.lean(), hand.lean()]; swung = Math.max(swung, Math.hypot(...a)); assert.ok(Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!) < 0.01, `Bild ${i}: ${a} statt ${b}`); }
    }
  }
  assert.ok(swung > 10, `kolben schwappt nur ${swung.toFixed(1)}°`);
});

test("FA-E-31: Vitas Trank: Der Weg in den Clip „kolben“ und heraus springt nicht", async () => {
  // Eine stetige Bewegung schafft bei doppelt so vielen Bildern je Bild halb so viel, ein Sprung bleibt gleich groß.
  const slow = await fastest(spec, 120), fine = await fastest(spec, 240), sheet = await fastest(plain, 120);
  assert.ok(fine < 0.6 * slow, `Sprung: ${fine.toFixed(2)}° je Bild bei 240 Bildern, ${slow.toFixed(2)}° bei 120`);
  assert.ok(slow <= sheet, `${slow.toFixed(2)}° in einem Bild, die Handanimation kommt nur auf ${sheet.toFixed(2)}°`);
  assert.ok((await fastest(spec, 240, 0)) > 0.9 * (await fastest(spec, 120, 0)), "Ohne Übergang springt es, und die Prüfung merkt es");
});

test("FA-E-31: Flüssigkeit einer Figur: keepClips nennt nur Clips, die es gibt, ausgeschaltet bleibt alles wie im Clip", async () => {
  await assert.rejects(vita(undefined, { by: { ...spec, liquids: [{ ...TRANK, keepClips: ["kolbn"] }] } }), /kein Clip „kolbn“/);
  const one = await vita("walk"), hand = await vita("walk", { by: plain });
  one.rig.liquids.on = false;
  for (let i = 0; i < 60; i++) for (const { rig } of [one, hand]) rig.update(1 / 60);
  assert.ok(Math.hypot(one.lean()[0]! - hand.lean()[0]!, one.lean()[1]! - hand.lean()[1]!) < 1e-6);
});

const state = (...f: string[]) => ({ flags: new Set(f), inventory: new Map<string, number>() });
for (const fps of [30, 120]) test(`FA-E-31: Aufleuchten: steigt, sinkt nach forMs, beginnt weder beim zweiten Abgleich noch nach dem Laden neu, ${fps} Bilder/s`, () => {
  const def = { when: { flag: "gezeigt" }, to: 2.2, ms: 1500, forMs: 4000 }, swell = createSwell(def), run = (sec: number) => { let v = 0; for (let i = 0; i < sec * fps; i++) v = swell.update(1 / fps); return v; };
  swell.sync(state(), true);
  assert.equal(run(1), 1);
  swell.sync(state("gezeigt"), false);
  assert.ok(Math.abs(run(2) - 2.2) < 1e-9);
  swell.sync(state("gezeigt", "anderes"), false);
  assert.ok(Math.abs(run(4) - 1) < 1e-9, "nach 4 s wieder wie vorher");
  const loaded = createSwell(def);
  loaded.sync(state("gezeigt"), true);
  assert.equal(loaded.update(1), 1);
  const lasting = createSwell({ ...def, forMs: undefined });
  lasting.sync(state("gezeigt"), true);
  assert.equal(lasting.update(0), 2.2, "ohne forMs steht es nach dem Laden sofort");
});

test("FA-E-31: Aufleuchten einer Figur: malgenommen mit der Stärke aus der GLB", async () => {
  const { root } = await vita(undefined, { by: plain }), mesh = root.getObjectByName("trank") as Mesh;
  mesh.userData.glow = 0.5;
  const liquids = createFigureLiquids(root, [{ ...TRANK, swell: { when: { flag: "an" }, to: 2, ms: 0 } }]);
  liquids.update(1 / 60, () => 0);
  assert.equal(mesh.userData.glow, 0.5);
  liquids.sync(state("an"), false); liquids.update(1 / 60, () => 0);
  assert.equal(mesh.userData.glow, 1);
});

test("FA-E-31: Aufleuchten einer Figur: Der Trank wallt dabei auf, bei „Bewegung verringern“ nicht", async () => {
  const pace = async (calm: boolean, ...flags: string[]) => {
    const { root } = await vita(undefined, { by: plain }), mesh = root.getObjectByName("trank") as Mesh;
    const liquids = createFigureLiquids(root, [{ ...TRANK, swell: { when: { flag: "an" }, to: 2, ms: 0 } }], () => calm);
    liquids.sync(state(...flags), false);
    liquids.update(1 / 60, () => 0);
    const before = liquidState(mesh).time;
    liquids.update(1 / 60, () => 0);
    return (liquidState(mesh).time - before) * 60;
  };
  for (const [calm, flags, want] of [[false, [], 1], [false, ["an"], 6], [true, ["an"], 1]] as const) assert.ok(Math.abs(await pace(calm, ...flags) - want) < 1e-6, `${calm} ${flags}`);
});

test("FA-E-31: Kugel ohne Skelett: Das Netz unter dem Knoten dreht sich um ihn, zwei Netze sind ein Fehler", () => {
  const root = new Group(), pivot = new Group(), mesh = new Mesh(new SphereGeometry(0.04, 24, 16, 0, 2 * Math.PI, Math.PI / 2, Math.PI / 2)), def = { node: "pivot:trank", shape: "kugel", slosh: SLOSH } as const;
  pivot.userData.name = "pivot:trank"; pivot.position.y = 1; pivot.add(mesh); root.add(pivot);
  const liquid = createLiquid(root, def);
  assert.equal(mesh.userData.liquid, "kugel");
  root.rotation.z = 0.3; liquid.update(1 / 60);
  assert.ok(new Vector3(0, 1, 0).applyQuaternion(pivot.getWorldQuaternion(new Quaternion())).y > 0.999999, "bleibt waagerecht");
  for (let i = 1; i < 8; i++) { root.position.x = 0.001 * i * i; liquid.update(1 / 60); }
  assert.ok(new Vector3(0, 1, 0).applyQuaternion(pivot.getWorldQuaternion(new Quaternion())).y < 0.9999, "schwappt");
  pivot.add(new Mesh());
  assert.throws(() => createLiquid(root, def), /liquid\.mesh-unclear/);
});

test("FA-E-31: Schnitt: Ebene liegt beim Füllstand, bleibt im gekippten Gefäß waagerecht und wird von der Menge nicht größer", () => {
  const root = new Group(), mesh = new Mesh(new BoxGeometry(0.1, 0.2, 0.1)), { level } = liquidState(mesh);
  mesh.name = "inhalt"; root.add(mesh);
  const liquid = createLiquid(root, { node: "inhalt", shape: "schnitt", fill: 0.25, slosh: SLOSH });
  liquid.update(1 / 60);
  assert.ok(level.toArray().every((v, i) => Math.abs(v - [0, 1, 0, -0.05][i]) < 1e-9), level.toArray().join());
  root.rotation.z = 0.4; root.position.set(2, 1, 0);
  liquid.reset(); liquid.set({ fill: 0.5 }); liquid.update(1 / 60);
  const world = new Vector3(level.x, level.y, level.z).applyQuaternion(root.quaternion);
  assert.ok(world.y > 0.999999 && Math.abs(level.w) < 1e-9);
});

test("FA-E-31: Flüssigkeit: falscher Name und falscher Drehpunkt sind Fehler mit Code", async () => {
  const { root } = await vita();
  assert.throws(() => createLiquid(root, { ...TRANK, mesh: "saft" }), /liquid\.node-missing/);
  assert.throws(() => createLiquid(root, { ...TRANK, node: "hand_r" }), /liquid\.not-round/);
  assert.throws(() => createLiquid(root, { ...TRANK, mesh: "glas", node: "prop_r" }), /liquid\.not-round/);
});

test("FA-G-01: Schnitt: Leer liegt die Ebene unter dem Boden, der erste Tropfen steht gleich am richtigen Ort", () => {
  const body = new Mesh(new BoxGeometry(0.1, 0.4, 0.1)), pot = new Group(), { level } = liquidState(body);
  body.name = "inhalt"; pot.add(body);
  /** Höhe des Bodens über der Ebene */
  const liquid = createLiquid(pot, { node: "inhalt", shape: "schnitt", fill: 0, slosh: SLOSH }), above = () => -0.2 * level.y - level.w;
  liquid.update(1 / 60);
  assert.ok(above() > 1, "auch der Boden liegt über der Ebene, es ist nichts zu sehen");
  liquid.set({ fill: 0.5 });
  liquid.update(1 / 60);
  assert.ok(Math.abs(above() + 0.2) < 1e-6);
});
