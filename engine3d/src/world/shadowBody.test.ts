// Schattenkörper: Alles, was die Figur in die Karte wirft, wirft auch er, Ecke für Ecke, und im Zweifel werfen die Netze selbst.
import assert from "node:assert/strict";
import { test } from "node:test";
import { BackSide, Bone, BoxGeometry, BufferAttribute, DoubleSide, Group, Layers, Matrix4, MeshStandardNodeMaterial, Scene, Skeleton, SkinnedMesh, Uint8BufferAttribute, type BufferGeometry, type Object3D } from "three/webgpu";
import { vec3 } from "three/tsl";
import { createLibrary } from "../materials/library.ts";
import { COVER_LAYER, coverOf } from "../render/casterCovers.ts";
import { createCasterWatch, MOVING_LAYER } from "../render/casters.ts";
import { shareSkeletons } from "./assets.ts";
import { dressActor } from "./dissolveActor.ts";
import { createFigureLook } from "./figureLook.ts";
import { createShadowBody } from "./shadowBody.ts";
import { finish } from "./steps.ts";
import { readBuilt } from "./testMeshes.ts";

/** Kasten mit Haut an einem Gelenk */
function skinned(size: number): BufferGeometry {
  const g = new BoxGeometry(size, size, size), n = g.attributes.position!.count;
  return g.setAttribute("skinIndex", new Uint8BufferAttribute(new Uint8Array(n * 4), 4)).setAttribute("skinWeight", new BufferAttribute(new Float32Array(n * 4).map((_, i) => (i % 4 ? 0 : 1)), 4));
}
function setup(count = 3, change: (meshes: SkinnedMesh[]) => void = () => {}) {
  const scene = new Scene(), root = new Group(), bone = new Bone(), skeleton = new Skeleton([bone], [new Matrix4()]);
  root.add(bone);
  const meshes = Array.from({ length: count }, (_, i) => { const m = new SkinnedMesh(skinned(i + 1), new MeshStandardNodeMaterial()); m.bind(skeleton, new Matrix4()); m.castShadow = true; root.add(m); return m; });
  change(meshes);
  const cast = createShadowBody(root, scene), watch = createCasterWatch();
  scene.add(root);
  return { scene, root, meshes, cast, look: () => { scene.updateMatrixWorld(); return watch.look(scene); } };
}
const on = (o: Object3D, layer: number) => { const l = new Layers(); l.set(layer); return o.layers.test(l); };
/** Dreiecke, die jeder Werfer der bewegten Seite zeichnet */
const drawn = (body: SkinnedMesh) => { if (!on(body, MOVING_LAYER)) return 0; (body.onBeforeRender as () => void)(); return body.geometry.drawRange.count / 3; };
const own = (meshes: readonly SkinnedMesh[]) => meshes.map((m) => on(m, MOVING_LAYER));

test("FA-E-33: Schattenkörper: Er wirft für alle Netze, sie bleiben im Bild und zählen weiter als bewegt", () => {
  const { meshes, cast, look } = setup(), [body] = cast!.meshes;
  assert.equal(look().movers, 3);
  assert.deepEqual([own(meshes), drawn(body!)], [[false, false, false], 36]);
  assert.ok(meshes.every((m) => on(m, 0)), "Hauptpass und Weg „direkt“ sehen die Netze");
  assert.deepEqual([on(body!, 0), on(body!, COVER_LAYER)], [false, true], "Den Körper sieht der Hauptpass nie");
});

const masked = () => { const m = new MeshStandardNodeMaterial(); (m as { maskNode: unknown }).maskNode = vec3(1).x.greaterThan(0); return m; };
const doubts: Record<string, (m: SkinnedMesh) => void> = {
  ausgeblendet: (m) => { m.visible = false; },
  "auf keiner Ebene": (m) => { m.layers.mask = 0; },
  "ohne Schatten": (m) => { m.castShadow = false; },
  "blendet aus": (m) => { m.userData.shown = 0.5; },
  "löst sich auf": (m) => { m.userData.gone = 0.1; },
  "Material mit Maske": (m) => { m.material = masked(); },
  "Material mit Verschiebung": (m) => { m.material = Object.assign(new MeshStandardNodeMaterial(), { positionNode: vec3(1) }); },
  durchsichtig: (m) => { m.material = new MeshStandardNodeMaterial({ transparent: true }); },
  "andere Seite": (m) => { m.material = new MeshStandardNodeMaterial({ side: DoubleSide }); },
  "andere Form": (m) => { m.geometry = skinned(9); },
  "andere Lage": (m) => { m.position.x = 1; },
  "anderes Skelett": (m) => { m.skeleton = new Skeleton([new Bone()], [new Matrix4()]); },
};
for (const [what, doubt] of Object.entries(doubts)) test(`FA-E-33: Schattenkörper: Im Zweifel wirft das Netz selbst, ohne Lücke und ohne doppelten Schatten: ${what}`, () => {
  const casts = (m: SkinnedMesh) => m.visible && m.castShadow && (m.layers.mask & 1) === 1;
  // Hinten fehlt nur dieses Stück. Vorn fällt der Körper ganz weg, denn er zeichnet immer vom ersten an.
  const last = setup(), first = setup();
  last.look(); first.look();
  doubt(last.meshes[2]!); doubt(first.meshes[0]!);
  last.look(); first.look();
  assert.deepEqual([own(last.meshes), drawn(last.cast!.meshes[0]!)], [[false, false, casts(last.meshes[2]!)], 24]);
  assert.deepEqual([own(first.meshes).slice(1), drawn(first.cast!.meshes[0]!)], [[true, true], 0]);
  assert.equal(own(first.meshes)[0], casts(first.meshes[0]!));
});

test("FA-E-33: Schattenkörper: Ist der Zweifel vorbei, übernimmt er im nächsten Bild wieder", () => {
  const { meshes, cast, look } = setup();
  look(); meshes[0]!.userData.shown = 0.5; look(); delete meshes[0]!.userData.shown; look();
  assert.deepEqual([own(meshes), drawn(cast!.meshes[0]!)], [[false, false, false], 36]);
});

test("FA-E-33: Schattenkörper: Zeichnet eine Lampe alles ohne Kopie, fehlt der Körper und jedes Netz wirft einmal", () => {
  const { meshes, cast, look } = setup(), eye = new Layers();
  look();
  assert.deepEqual([...meshes, ...cast!.meshes].map((m) => m.layers.test(eye)), [true, true, true, false]);
});

test("FA-E-33: Schattenkörper: Beim Aufwärmen zeichnet er nur ein Dreieck ohne Fläche", () => {
  const { cast } = setup(), body = cast!.meshes[0]!, { geometry } = body;
  (body.onBeforeRender as () => void)();
  const { start, count } = geometry.drawRange;
  assert.deepEqual([start, count, start + count, [0, 1, 2].map((i) => geometry.index!.getX(start + i))], [108, 3, geometry.index!.count, [0, 0, 0]]);
});

test("FA-E-33: Schattenkörper: Jede Seite bekommt ihren eigenen, Unverbindbares keinen", () => {
  const two = setup(4, (m) => { for (const i of [1, 3]) m[i]!.material = new MeshStandardNodeMaterial({ side: DoubleSide }); });
  two.look();
  assert.deepEqual([two.cast!.meshes.map((b) => coverOf(b)!.side), own(two.meshes), two.cast!.meshes.map(drawn)], [[BackSide, DoubleSide], [false, false, false, false], [24, 24]]);
  assert.ok(!setup(1).cast);
  assert.ok(!setup(2, (m) => { m[1]!.material = masked(); }).cast, "Maske");
  assert.ok(!setup(2, (m) => { m[1]!.geometry.setAttribute("skinWeight", new Uint8BufferAttribute(new Uint8Array(96), 4, true)); }).cast, "andere Zahlen: Umrechnen rundet");
  assert.ok(!setup(2, (m) => { m[1]!.bind(m[0]!.skeleton, new Matrix4().makeTranslation(1, 0, 0)); }).cast, "andere Bindung");
});

test("FA-E-33: Schattenkörper: Zwei Exemplare teilen sich die Form, jedes behält seinen Ausschnitt", () => {
  const a = setup(), b = setup(3, (m) => m.forEach((mesh, i) => { mesh.geometry = a.meshes[i]!.geometry; })), [one, two] = [a.cast!.meshes[0]!, b.cast!.meshes[0]!];
  assert.ok(one.geometry === two.geometry);
  b.meshes[2]!.visible = false; a.look(); b.look();
  assert.deepEqual([drawn(one), drawn(two), drawn(one)], [36, 24, 36]);
});

test("FA-E-33: Schattenkörper: Beim Freigeben geht er aus der Szene und meldet es der Grafik", () => {
  const { scene, cast } = setup(), body = cast!.meshes[0]!;
  let told = 0;
  (body as unknown as { addEventListener(type: string, run: () => void): void }).addEventListener("dispose", () => { told++; });
  cast!.free();
  assert.deepEqual([told, body.parent === null, scene.children.length], [1, true, 1]);
});

/**
 * Zahl der Dreiecke und Summe ihrer Prüfzahlen aus Ort, Normale und Gelenken aller Ecken, die Reihenfolge der Dreiecke zählt nicht.
 * Bewusst nur zwei Zahlen: Vergliche der Test die Ecken selbst, schriebe Node bei einem Fehler Gigabytes an Text.
 */
function digest(parts: readonly { g: BufferGeometry; end?: number }[]): [number, number] {
  let triangles = 0, sum = 0;
  const float = new Float32Array(1), bits = new Uint32Array(float.buffer);
  for (const { g, end = Infinity } of parts) {
    const all = ["position", "normal", "skinIndex", "skinWeight"].map((name) => g.attributes[name]!), n = Math.min(end, g.index?.count ?? all[0]!.count);
    for (let i = 0; i < n; i += 3) {
      let hash = 2166136261;
      for (let v = i; v < i + 3; v++) for (const a of all) for (let k = 0; k < a.itemSize; k++) { float[0] = a.getComponent(g.index ? g.index.getX(v) : v, k); hash = Math.imul(hash ^ bits[0]!, 16777619); hash ^= hash >>> 15; }
      triangles++;
      sum = (sum + (hash >>> 0)) % 2 ** 48;
    }
  }
  return [triangles, sum];
}
for (const id of ["vita", "vita-fein", "regina-aurum-zimmerpartnerin", "regina-aurum-zimmerpartnerin-fein", "domus-lignum-hausmeister", "iuvare-sal-professor-alchemie"]) test(`FA-E-33: Schattenkörper: ${id} wirft farbig und dunkel jede Ecke genau einmal, auch nach dem Auflösen`, async () => {
  const root = await readBuilt(id), library = createLibrary(), look = createFigureLook(root, library), scene = new Scene(), watch = createCasterWatch();
  shareSkeletons(root); library.apply(root);
  const cast = createShadowBody(root, scene)!, skins: SkinnedMesh[] = [];
  scene.add(root);
  root.traverse((o) => { if ((o as SkinnedMesh).isSkinnedMesh) skins.push(o as SkinnedMesh); });
  const step = () => { scene.updateMatrixWorld(); watch.look(scene); };
  const seen = () => { const out: SkinnedMesh[] = []; scene.traverseVisible((o) => { if (skins.includes(o as SkinnedMesh) && o.castShadow && on(o, 0)) out.push(o as SkinnedMesh); }); return out; };
  /** Was auf der bewegten Ebene liegt, gegen das, was die Figur zeigt */
  const same = (what: string) => {
    step();
    const wanted = seen(), selves = wanted.filter((m) => on(m, MOVING_LAYER)), bodies = cast.meshes.filter((b) => on(b, MOVING_LAYER));
    const got = digest([...selves.map((m) => ({ g: m.geometry })), ...bodies.map((b) => ({ g: b.geometry, end: drawn(b) * 3 }))]);
    assert.deepEqual(got, digest(wanted.map((m) => ({ g: m.geometry }))), what);
    return { before: wanted.length, after: selves.length + bodies.length };
  };
  for (const to of ["farbig", "dunkel"] as const) { look?.set(to); const { before, after } = same(to); assert.ok(after <= 4 && after < before, `${to}: ${before} → ${after}`); }
  const wear = finish(dressActor(root, { actor: id, to: "staub", from: "oben", sec: 4 }, { color: "#9a9186", dark: "#3b3630", cracks: { scale: 42, ahead: 0.4 }, edge: { width: 0.05, ragged: 0.07, plates: 0.25 }, dust: { perM2: 1, size: [0.002, 0.007], fall: 1, wind: [0, 0] }, cloud: 0.3 }, { material: (name) => library.dissolving(name), prepare() {} }));
  wear.show({ level: 0.3, fade: 1, settled: 0 }); step();
  assert.ok(cast.meshes.every((b) => !on(b, MOVING_LAYER)), "Solange sie zerfällt, werfen ihre Zwillinge den Schatten");
  wear.rest(); same("wieder heil"); wear.undo(); same("ohne Zwillinge");
});
