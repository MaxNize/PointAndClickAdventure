import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { Bone, BoxGeometry, BufferAttribute, Group, Matrix4, MeshBasicMaterial, Skeleton, SkinnedMesh, Vector3, type Mesh, type Object3D } from "three";
import { createLibrary } from "../materials/library.ts";
import { createKnown } from "./acquaintance.ts";
import { figureSchema } from "./characterRig.ts";
import { createFigureLook } from "./figureLook.ts";
import { nightLookSchema, stageOf } from "./nightLook.ts";

const json = (file: string) => JSON.parse(fs.readFileSync(new URL(`../../${file}`, import.meta.url), "utf8")) as unknown;
const LOOK = nightLookSchema.parse(json("world3d/figurenlook/stufen.json"));
const who = (id: string) => figureSchema.parse(json(`world3d/figuren/${id}.json`)).acquaintance!;
const state = (...flags: string[]) => ({ flags: new Set(flags), inventory: [] }) as unknown as Parameters<typeof stageOf>[1];

test("FA-E-31: Bekanntschaft: Flags schalten die Stufen", () => {
  const steps: Record<string, [string, string]> = { kolben: ["kolben.vorgestellt", "siegel.buehne"], hubert: ["hubert.gesprochen", "hubert.erlaubnis"], vita: ["vita.hat-gegruesst", "vita.vorgestellt"] };
  for (const [id, [met, known]] of Object.entries(steps)) {
    assert.deepEqual([stageOf(who(id), state()), stageOf(who(id), state(met)), stageOf(who(id), state(met, known)), stageOf(who(id), state(known))], [0, 1, 2, 2], id);
  }
  assert.equal(stageOf(who("kolben"), state("foyer.intro-gesehen")), 1, "ein Start nach dem Intro kennt Kolben");
  assert.equal(stageOf({}, state()), 2, "ohne Bedingungen immer gut bekannt");
});

test("FA-E-31: Bekanntschaft: Jedes Flag der Bedingungen setzt der Inhalt auch", () => {
  const dir = new URL("../../content3d/", import.meta.url), set = new Set<string>();
  for (const f of fs.readdirSync(dir, { recursive: true }) as string[]) if (f.endsWith(".json")) for (const m of fs.readFileSync(new URL(f.replaceAll("\\", "/"), dir), "utf8").matchAll(/"type": "setFlag", "flag": "([^"]+)"/g)) set.add(m[1]!);
  for (const id of ["kolben", "hubert", "vita"]) for (const m of JSON.stringify(who(id)).matchAll(/"flag":"([^"]+)"/g)) assert.ok(set.has(m[1]!), `${id}: „${m[1]}“ setzt niemand`);
});

/** Kopf als Kasten von 20 cm Breite, 15 cm tief, dazu Leuchten am Rumpf (und auf Wunsch an den Augen) und ein Trank */
function figure({ ownEyes = false } = {}) {
  const root = new Group(), head = new Bone(), body = new Bone(), blick = new Group();
  head.name = "head"; head.position.y = 1.4; blick.name = blick.userData.name = "anchor:blick"; blick.position.set(0, 0.1, 0.09);
  head.add(blick); root.add(body, head);
  root.updateMatrixWorld(true);
  const skeleton = new Skeleton([head, body]);
  const add = (name: string, material: string, [x, y, z]: [number, number, number], size: [number, number, number], bone = 0) => {
    const g = new BoxGeometry(...size).translate(x, y, z), n = g.attributes.position!.count;
    g.setAttribute("skinIndex", new BufferAttribute(new Uint16Array(n * 4).fill(bone), 4)); g.setAttribute("skinWeight", new BufferAttribute(Float32Array.from({ length: n * 4 }, (_, i) => (i % 4 ? 0 : 1)), 4));
    const mesh = new SkinnedMesh(g, new MeshBasicMaterial({ name: `mat:${material}` }));
    mesh.name = name; root.add(mesh); mesh.bind(skeleton, new Matrix4());
  };
  add("kopf", "figur", [0, 1.5, 0], [0.2, 0.06, 0.15]); add("brosche", "leuchten-lio", [0, ownEyes ? 1.5 : 1, 0.08], [0.06, 0.02, 0.01], ownEyes ? 0 : 1); add("trank", "leuchten-gruen", [0.3, 0.8, 0], [0.05, 0.05, 0.05], 1); add("bügel", "kupfer", [0, 1, 0], [0.1, 0.1, 0.1], 1);
  return root;
}
function known(root: Object3D) {
  const library = createLibrary(), look = createFigureLook(root, library), k = createKnown(root, { soul: "leuchten-lio", keep: ["trank"] }, LOOK, { height: 1.7, look });
  library.apply(root); k.dress("dunkel");
  return k;
}
const seen = (root: Object3D) => { const out: Record<string, string> = {}; root.traverseVisible((o) => { const m = o as Mesh; if (m.isMesh) out[m.name] = (m.material as { name: string }).name; }); return out; };
const count = (root: Object3D) => { let n = 0; root.traverse(() => { n++; }); return n; };

test("FA-E-31: Fremd: nur zwei Augenpunkte in der Seelenfarbe leuchten, dazu der Trank. Nichts Buntes bleibt", () => {
  const root = figure(), k = known(root);
  k.set(0, { snap: true });
  assert.deepEqual(seen(root), { kopf: "figur", "brosche-fremd": "figur", augenpunkt: "leuchten-lio", trank: "leuchten-gruen", "bügel-dunkel": "figur-hell" });
  const points: Vector3[] = []; root.traverse((o) => { if (o.name === "augenpunkt") points.push(o.getWorldPosition(new Vector3())); });
  assert.equal(points.length, 2);
  for (const p of points) { assert.ok(Math.abs(Math.abs(p.x) - 0.1 * LOOK.eyes.spacing) < 1e-4); assert.ok(Math.abs(p.y - 1.5) < 1e-4); assert.ok(Math.abs(p.z - 0.075) < 1e-4, "liegt auf der Vorderseite des Kopfs"); }
});

test("FA-E-31: Wandel: läuft Schritt für Schritt, legt nichts an und lässt sich zurückdrehen", () => {
  const root = figure(), k = known(root), before = count(root), [first, second] = LOOK.wave.seconds;
  k.set(0, { snap: true }); k.set(2);
  k.update(LOOK.wave.delay * 0.9); assert.equal(k.known, 0, "wartet, bis die Kamera da ist");
  for (let t = 0; t < first; t += 0.05) k.update(0.05);
  assert.ok(k.known > 0.9 && k.known < 1.1, `nach dem ersten Schritt ${k.known}`);
  assert.equal(seen(root).brosche, "leuchten-lio"); assert.equal(seen(root)["brosche-fremd"], undefined);
  for (let t = 0; t < second + 1; t += 0.05) k.update(0.05);
  assert.equal(k.known, 2); assert.equal(count(root), before);
  assert.equal(seen(root).augenpunkt, "leuchten-lio", "ohne eigene Augenlichter bleiben die Punkte");
  k.set(0); for (let t = 0; t < 10; t += 0.05) k.update(0.05);
  assert.equal(k.known, 0);
});

test("FA-E-31: Wandel: wartet, solange die Kamera woanders hinsieht", () => {
  const root = figure(); let watched = true;
  const k = createKnown(root, { soul: "leuchten-lio" }, LOOK, { height: 1.7, watched: () => watched });
  k.dress("dunkel"); k.set(0, { snap: true }); k.set(1);
  k.update(LOOK.wave.delay + 0.01); k.update(0.5);
  const half = k.known; assert.ok(half > 0 && half < 1);
  watched = false; k.update(5); assert.equal(k.known, half);
  watched = true; k.update(5); assert.equal(k.known, 1);
});

test("FA-E-31: Eigene Augenlichter oder Brille nehmen die Punkte auf, farbig ist alles wie in der GLB", () => {
  const root = figure({ ownEyes: true }), k = known(root);
  k.set(2, { snap: true });
  assert.equal(seen(root).augenpunkt, undefined);
  k.set(0, { snap: true }); k.dress("farbig");
  assert.deepEqual(seen(root), { kopf: "figur", brosche: "leuchten-lio", trank: "leuchten-gruen", bügel: "kupfer" });
  k.dress("dunkel"); k.set(2, { snap: true });
  assert.equal(seen(root).brosche, "leuchten-lio", "nach dem Umweg über fremd und farbig wieder da");
});

test("FA-E-31: Seelenfarbe #rrggbb: Augenpunkte tragen leuchten-figur mit dieser Farbe am Netz, alles andere wie bei einer Farbe der Palette", () => {
  const root = figure(), library = createLibrary(), look = createFigureLook(root, library), k = createKnown(root, { soul: "#ffb48a" }, LOOK, { height: 1.7, look }), points: Mesh[] = [];
  library.apply(root); k.dress("dunkel"); k.set(0, { snap: true });
  root.traverse((o) => { if (o.name === "augenpunkt") points.push(o as Mesh); });
  assert.deepEqual(points.map((p) => [(p.material as { name: string }).name, p.userData.color]), [["leuchten-figur", "#ffb48a"], ["leuchten-figur", "#ffb48a"]]);
  assert.throws(() => figureSchema.shape.acquaintance.parse({ soul: "#FFB" }), /rrggbb/);
});
