import assert from "node:assert/strict";
import { test } from "node:test";
import { Bone, BoxGeometry, Color, Float32BufferAttribute, Group, Skeleton, SkinnedMesh, type Material, type Mesh, type Object3D } from "three/webgpu";
import { createLibrary } from "../materials/library.ts";
import type { MaterialName } from "../materials/names.ts";
import { SHADE_SOOT, SHADE_TWIN } from "./figureNames.ts";
import { createFigureShade } from "./figureShade.ts";
import { createFigureSnow } from "./figureSnow.ts";

const INKED = { haar: "figur-haar", bluse: "figur-stoff", gesicht: "figur-gesicht", schnalle: "messing" }, BARE = { augen: "leuchten-figur", brille: "glas" };
const HALF = { on: 1, lift: 0.6, crumble: 0, fade: 1 }, FULL = { ...HALF, lift: 0 };
function figure() {
  const root = new Group(), library = createLibrary(), bones = ["root", "hand_l", "hand_r", "head"].map((name) => Object.assign(new Bone(), { name }));
  bones[1]!.position.set(0.3, 1, 0); bones[2]!.position.set(-0.3, 1, 0); bones[3]!.position.set(0, 1.5, 0);
  bones.slice(1).forEach((b) => bones[0]!.add(b)); root.add(bones[0]!); root.updateMatrixWorld(true);
  const skeleton = new Skeleton(bones), all = Object.entries({ ...INKED, ...BARE }).map(([name, material]) => {
    const box = new BoxGeometry(0.5, 1.7, 0.3).translate(0, 0.85, 0), n = box.attributes.position!.count;
    box.setAttribute("skinIndex", new Float32BufferAttribute(new Float32Array(n * 4), 4)); box.setAttribute("skinWeight", new Float32BufferAttribute(new Float32Array(n * 4), 4));
    const mesh = Object.assign(new SkinnedMesh(box, library.get(material as MaterialName)), { name, castShadow: name !== "gesicht" });
    mesh.bind(skeleton); root.add(mesh); return mesh;
  });
  return { shade: createFigureShade(root, library), snow: createFigureSnow(root, library), all, root, names: () => all.map((m) => (m.material as Material).name) };
}
const meshesIn = (root: Object3D) => { const found: Mesh[] = []; root.traverse((o) => { if ((o as Mesh).isMesh) found.push(o as Mesh); }); return found; };

test("FA-E-96: Ohne `prepare` hängt kein zusätzliches Netz an der Figur, mit je eins mit der Fassung, dazu Ruß an Haar und Stoff", () => {
  const { shade, root, all } = figure();
  assert.equal(meshesIn(root).length, all.length);
  shade.prepare(); shade.prepare();
  const added = meshesIn(root).filter((m) => !(all as Mesh[]).includes(m));
  assert.deepEqual(added.map((m) => m.name).sort(), ["bluse", "gesicht", "haar", "schnalle"].map((n) => n + SHADE_TWIN).concat(["bluse", "haar"].map((n) => n + SHADE_SOOT)).sort());
  assert.ok(added.every((m) => !m.visible && m.parent!.name === m.name.replace(/-[a-z]+$/, "")), "ausgeblendet und Kind ihres Netzes");
});

test("FA-E-96: Beim Verbergen kommt kein Netz dazu, danach trägt jedes wieder dasselbe Material und wirft seinen Schatten", () => {
  const { shade, root, all, names } = figure(), before = all.map((m) => [m.material, m.castShadow]);
  shade.prepare(); const count = meshesIn(root).length;
  shade.show(FULL);
  assert.deepEqual(names(), [...Object.values(INKED).map((n) => `${n}-schatten`), ...Object.values(BARE)]);
  assert.deepEqual(all.slice(0, 4).map((m) => m.castShadow), [false, false, false, false]);
  assert.ok(meshesIn(root).filter((m) => m.name.endsWith(SHADE_SOOT)).every((m) => m.visible));
  shade.show(HALF); assert.deepEqual(all.map((m) => m.castShadow), before.map(([, casts]) => casts), "unter der Hälfte wirft sie wieder Schatten");
  assert.equal(meshesIn(root).length, count);
  shade.show(FULL); shade.rest();
  assert.deepEqual(all.map((m) => [m.material, m.castShadow]), before);
  assert.ok(all.every((m) => m.userData.shade === undefined) && meshesIn(root).filter((m) => m.name.endsWith(SHADE_SOOT)).every((m) => !m.visible));
});

test("FA-E-96: Leuchtendes behält Material und Farbe", () => {
  const { shade, all } = figure(), eyes = all.find((m) => m.name === "augen")!, tint = new Color(0xff0000), { material } = eyes;
  eyes.userData.tint = tint; shade.show(FULL);
  assert.deepEqual([eyes.material === material, eyes.userData.tint === tint, eyes.userData.shade], [true, true, undefined]);
});

test("FA-E-96: Die Fronten beginnen an den Händen in Bindehaltung", () => {
  const { shade, all } = figure(); shade.show(FULL);
  const { hands, height, reach } = all[0]!.userData.shade as { hands: { x: number }[]; height: number; reach: number };
  assert.deepEqual(hands.map((h) => Math.round(h.x * 10)), [3, -3]); assert.ok(Math.abs(height - 1.7) < 1e-6 && reach > 0.5 && reach < 1);
});

test("FA-E-96: Angst bricht die Tusche, das Licht bleibt dabei aus. Wie weit, sagt der Griff, danach steht er auf 0", () => {
  const { shade, all } = figure(); assert.deepEqual([shade.crumble, shade.skin.length], [0, 0]);
  shade.show({ ...FULL, crumble: 0.4 });
  const { lift, crumble } = all[0]!.userData.shade as { lift: number; crumble: number };
  assert.deepEqual([lift, crumble, shade.crumble, shade.skin.map((m) => m.name)], [0, 0.4, 0.4, Object.keys(INKED)]);
  shade.rest(); assert.equal(shade.crumble, 0);
});

test("FA-E-96: Gibt der Schnee ihr inzwischen ein anderes Material, bleibt sie verborgen und trägt danach dieses", () => {
  const { shade, all } = figure(), hair = all[0]!, other = (hair.material as Material).clone();
  shade.show(FULL); const hidden = hair.material; hair.material = other as typeof hair.material; shade.show(FULL);
  assert.equal(hair.material, hidden); shade.rest(); assert.equal(hair.material, other);
});

test("FA-E-96: Liegt beim ersten Mal Schnee auf ihr, trägt trotzdem jedes Netz die Tusche, und die Zwillinge des Schnees bekommen keine", () => {
  const { shade, snow, root, names } = figure(), inked = [...Object.values(INKED).map((n) => `${n}-schatten`), ...Object.values(BARE)];
  snow.prepare(false); snow.set(0.5); assert.ok(names().includes("figur-haar-schnee"));
  shade.show(FULL); assert.deepEqual(names(), inked);
  const added = meshesIn(root).map((m) => m.name).filter((n) => n.endsWith(SHADE_TWIN) || n.endsWith(SHADE_SOOT));
  assert.deepEqual(added.sort(), ["bluse", "gesicht", "haar", "schnalle"].map((n) => n + SHADE_TWIN).concat(["bluse", "haar"].map((n) => n + SHADE_SOOT)).sort());
  snow.clear(); shade.rest(); assert.deepEqual(names(), Object.values({ ...INKED, ...BARE }), "danach das Grundmaterial");
});

test("FA-E-96: Taut nach der Tür noch Schnee auf ihr, deckt die Tusche in jedem Bild. Danach trägt sie, was der Schnee zuletzt gab", () => {
  const { shade, snow, names } = figure(), before = names();
  snow.set(0.6); const white = names(); shade.show(FULL); const inked = names();
  for (const left of [0.4, 0.2]) { shade.show(FULL); snow.set(left); assert.deepEqual(names(), inked); }
  shade.rest(); assert.deepEqual(names(), white); shade.show(FULL); snow.clear(); assert.deepEqual(names(), inked);
  shade.rest(); assert.deepEqual(names(), before);
});

test("FA-E-96: Solange sie verborgen ist, kommt ihr Glas nach Tusche und Ruß, danach wieder wie vorher", () => {
  const { shade, root, all } = figure(), glass = all.find((m) => m.name === "brille")!, others = () => meshesIn(root).filter((m) => m !== glass).map((m) => m.renderOrder);
  glass.renderOrder = -1; shade.prepare(); assert.equal(glass.renderOrder, -1);
  shade.show(FULL); shade.show(FULL); assert.ok(glass.renderOrder > Math.max(...others()));
  shade.rest(); assert.equal(glass.renderOrder, -1);
});
