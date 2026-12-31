// Netze einer Figur, die sich auflöst (FA-E-77, FA-E-91), ohne Bühne. Mit Bühne und Raumwechsel: features/director/dissolveActor.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { Bone, BoxGeometry, Group, Mesh, MeshBasicNodeMaterial, Vector3, type Object3D } from "three/webgpu";
import { spotsOn, surfaceOf } from "../features/effects/crumbField.ts";
import { createRandom } from "../features/effects/emission.ts";
import { frontAt, readDissolve, wayOf } from "../materials/dissolveState.ts";
import { createLibrary } from "../materials/library.ts";
import { dressActor, type ActorWear } from "./dissolveActor.ts";
import { heldBy, restOf } from "./dissolveParts.ts";
import type { DissolveDef, DissolveStuff } from "./dissolveSchema.ts";
import { finish } from "./steps.ts";
import { body } from "./testFigure.ts";
import { readBuilt } from "./testMeshes.ts";

const STAUB: DissolveStuff = { color: "#9a9186", dark: "#3b3630", cracks: { scale: 42, ahead: 0.4 }, edge: { width: 0.05, ragged: 0.07, plates: 0.25 }, dust: { perM2: 1, size: [0.002, 0.007], fall: 1, wind: [0, 0] }, cloud: 0.3 };
const at = (level: number, fade = 1) => ({ level, fade, settled: 0 }), drawn = (mesh: Object3D) => (mesh.layers.mask & 1) === 1 && mesh.visible;

const MANN: DissolveDef = { actor: "mann", to: "staub", from: "oben", sec: 4 };
/** Figur mit einem Ring an der Hand und einer Flüssigkeit an der Hüfte. `bend`: Sie hebt beim Einrichten schon den Arm. */
function dressed({ from = "oben" as DissolveDef["from"], bend = 0, stuff = true } = {}) {
  const { root } = body(), library = createLibrary(), hang = (bone: string, name: string) => { const mesh = new Mesh(new BoxGeometry(0.02, 0.02, 0.02), new MeshBasicNodeMaterial({ name: "mat:messing" })); mesh.name = name; root.getObjectByName(bone)!.add(mesh); return mesh; };
  const ring = hang("hand_l", "ring"), flask = hang("hips", "trank"), before = root.getObjectByName("hand_l")!;
  root.updateMatrixWorld(true);
  const rest = restOf(root, "hand_l"); // Die Bindehaltung, nicht die der Knochen: Die Arme stehen darin ab
  library.apply(root); flask.userData.liquid = "kugel";
  before.parent!.parent!.rotation.z = bend;
  const old = new Map<Mesh, unknown[]>(), look3 = (o: Object3D) => { const m = o as Mesh; if (m.isMesh) old.set(m, [m.material, m.geometry, m.layers, m.visible]); };
  root.traverse(look3);
  const wear = finish(dressActor(root, { ...MANN, from }, stuff ? STAUB : undefined, { material: (name) => library.dissolving(name), prepare() {} }));
  const twin = (mesh: Mesh) => mesh.children.find((o) => o.name === `${mesh.name}-aufloesen`) as Mesh | undefined;
  return { root, library, wear, ring, flask, old, twin, rest };
}

test("FA-E-77: Bis es losgeht, zeichnet die Figur ihre eigenen Netze, dann nur die Zwillinge, am Ende nichts", () => {
  const { wear, ring, twin } = dressed(), pair = () => [drawn(ring), drawn(twin(ring)!)];
  assert.deepEqual(pair(), [true, false]);
  wear.show(at(0.1)); assert.deepEqual(pair(), [false, true]);
  wear.show(at(0, 0.5)); assert.deepEqual(pair(), [false, true], "ohne Front blendet sie aus");
  assert.equal(twin(ring)!.userData.gone, 0.5, "der Schatten erfährt es");
  wear.show(at(1)); assert.deepEqual(pair(), [false, false]);
  wear.rest(); assert.deepEqual(pair(), [true, false]);
});

test("FA-E-77: Der Zwilling folgt Sichtbarkeit und Glut seines Netzes, auch wenn sie sich mitten im Lauf ändern", () => {
  const { root, wear, ring, twin } = dressed(), seen = () => { let found = false; root.traverseVisible((o) => { found ||= o === twin(ring); }); return found; };
  wear.show(at(0.2)); assert.equal(seen(), true);
  ring.userData.glow = 0.3; assert.equal(twin(ring)!.userData.glow, 0.3);
  ring.visible = false; assert.equal(seen(), false);
  assert.equal(ring.userData.dissolve, undefined, "am Netz selbst steht nichts");
});

test("FA-E-91: Der Bruch sitzt in der Bindehaltung, auch wenn die Figur beim Einrichten schon den Arm hebt", () => {
  const { ring, twin, rest } = dressed({ bend: 1 }), { toRest } = readDissolve(twin(ring)!);
  assert.ok(new Vector3().applyMatrix4(toRest).distanceTo(rest) < 1e-6);
});

test("FA-E-91: Eine Front ab einem Gelenk beginnt dort. Fehlt das Gelenk oder der Stoff, bleibt die Figur ganz und ist am Ende weg", (t) => {
  const warn = t.mock.method(console, "warn", () => {}), { ring, twin, rest } = dressed({ from: ["hand_l"] }), { run } = readDissolve(twin(ring)!);
  assert.ok(wayOf(run, rest) < 1e-6 && run.end > 0.3, `${wayOf(run, rest)} bis ${run.end}`);
  assert.equal(warn.mock.calls.length, 0);
  for (const [code, options] of [["origin-missing", { from: ["fluegel"] }], ["look-unknown", { stuff: false }]] as const) {
    const bare = dressed(options as never);
    assert.match(String(warn.mock.calls.at(-1)?.arguments[0]), new RegExp(`^dissolve\\.${code}`));
    assert.equal(bare.twin(bare.ring), undefined);
    bare.wear.show(at(0.9)); assert.equal(drawn(bare.ring), true);
    bare.wear.show(at(1)); assert.deepEqual([drawn(bare.ring), drawn(bare.flask)], [false, false]);
    bare.wear.rest(); assert.equal(drawn(bare.ring), true);
  }
});

test("FA-E-77: Was keine Fassung hat, geht im Ganzen, wenn die Front dort ankommt, und schwebt nicht allein weiter", () => {
  const { wear, flask, ring, twin } = dressed(), { run } = readDissolve(twin(ring)!);
  let last = 0;
  for (let level = 0.01; level < 1; level += 0.01) { wear.show(at(level)); if (drawn(flask)) last = level; }
  run.level = last;
  const way = wayOf(run, flask.getWorldPosition(new Vector3()));
  assert.ok(last > 0.1 && last < 0.95 && Math.abs(frontAt(run).line - way) < 0.05, `bis ${last}`);
});

test("FA-E-91: Nach dem Abmelden ist jedes Netz wie vorher, auch mitten im Lauf", () => {
  const { root, wear, old } = dressed();
  wear.show(at(0.5)); wear.undo();
  const now: Mesh[] = [];
  root.traverse((o) => { if ((o as Mesh).isMesh) now.push(o as Mesh); });
  assert.equal(now.length, old.size);
  for (const m of now) assert.deepEqual([m.material, m.geometry, m.layers, m.visible].map((v, i) => v === old.get(m)![i]), [true, true, true, true], m.name);
});

test("FA-E-91: Zwei Räume mit derselben Spielfigur verstecken ihre Netze gemeinsam, danach ist sie in beiden Reihenfolgen wieder ganz", () => {
  for (const first of [0, 1]) {
    const { root, library, wear, ring, flask, old } = dressed(), next = finish(dressActor(root, MANN, STAUB, { material: (name) => library.dissolving(name), prepare() {} })), wears = [wear, next];
    let doubled = 0; root.traverse((o) => { if (o.name.split("-aufloesen").length > 2) doubled++; });
    assert.equal(doubled, 0, "kein Zwilling eines Zwillings");
    const seen = () => { const names: string[] = []; root.traverseVisible((o) => { if (o.layers.mask & 1 && o.name.startsWith("ring")) names.push(o.name); }); return names; };
    wear.show(at(1)); next.show(at(1));
    assert.deepEqual(seen(), []);
    wears[first]!.rest();
    assert.deepEqual([seen(), drawn(flask)], [[], false], "der andere versteckt sie noch");
    wears[1 - first]!.rest();
    assert.deepEqual([seen(), drawn(flask)], [["ring"], true]);
    for (const [mesh, was] of old) assert.equal(mesh.layers, was[2], mesh.name);
    wear.show(at(0.5)); assert.deepEqual(seen(), ["ring-aufloesen"]);
    wear.undo(); next.show(at(0.5)); assert.deepEqual(seen(), ["ring-aufloesen"]);
    next.undo(); assert.deepEqual(seen(), ["ring"]);
    assert.equal(ring.children.length, 0);
  }
});

test("FA-E-31: Netze teilen, Weg messen und zusammensetzen sind drei Schritte. Bricht der Aufbau nach einem davon ab, bleibt kein Zwilling an der Figur", () => {
  const { root, library, wear } = dressed(), shape = () => { const all: unknown[] = []; root.traverse((o) => all.push(o, (o as Mesh).geometry)); return all; };
  wear.undo();
  const before = shape(), start = () => dressActor(root, MANN, STAUB, { material: (name) => library.dissolving(name), prepare() {} });
  for (const at of [1, 2, 3]) {
    const steps = start();
    for (let i = 0; i < at; i++) assert.equal(steps.next().done, false, `Schritt ${i + 1}`);
    assert.ok(shape().length > before.length);
    steps.return(undefined as never);
    assert.ok(shape().length === before.length && shape().every((v, i) => v === before[i]), `Abbruch nach Schritt ${at}`);
  }
});

test("FA-E-91: Was lose in der Hand liegt, ist mit dem Beginn weg und nach dem Zurücksetzen wieder da", () => {
  const { root } = body(), library = createLibrary(), prop = new Mesh(new BoxGeometry(0.02, 0.02, 0.02), new MeshBasicNodeMaterial({ name: "mat:messing" }));
  prop.name = "prop_r"; root.getObjectByName("hand_r")!.add(prop); library.apply(root);
  const wear = finish(dressActor(root, MANN, STAUB, { material: (name) => library.dissolving(name), prepare() {} })), size = () => prop.scale.x;
  wear.show(at(0));
  assert.equal(size(), 1);
  wear.show(at(0.01));
  assert.ok(size() < 0.001);
  wear.rest();
  assert.equal(size(), 1);
});

test("FA-E-91: Ein großer Gegenstand in der Hand zerfällt mit, auch wenn er an Gelenken unter ihr hängt, und ist nach dem Zurücksetzen wieder da", () => {
  const { root } = body(), library = createLibrary(), prop = new Group(), chain = new Bone();
  const part = (name: string, high: number, y: number) => { const mesh = new Mesh(new BoxGeometry(0.02, high, 0.02).translate(0, y, 0), new MeshBasicNodeMaterial({ name: "mat:messing" })); mesh.name = name; return mesh; };
  const grip = part("griff", 0.1, 0), broom = part("besen", 0.1, -1);
  prop.name = "prop_r"; prop.add(grip, chain); chain.add(broom); root.getObjectByName("hand_r")!.add(prop); library.apply(root);
  const wear = finish(dressActor(root, MANN, STAUB, { material: (name) => library.dissolving(name), prepare() {} })), twin = (mesh: Mesh) => mesh.children.find((o) => o.name.endsWith("-aufloesen"))!;
  wear.show(at(0.3));
  assert.deepEqual([prop.scale.x, drawn(twin(grip)), drawn(twin(broom))], [1, true, true]);
  wear.show(at(1)); assert.deepEqual([drawn(twin(grip)), drawn(twin(broom))], [false, false]);
  wear.rest(); assert.deepEqual([prop.scale.x, drawn(grip), drawn(broom)], [1, true, true]);
});

test("FA-E-91: Blendet ein Clip den Gegenstand aus, bleibt er es nach dem Zurücksetzen, auch wenn zwei Räume die Hand leeren", () => {
  const { root } = body(), library = createLibrary(), prop = new Mesh(new BoxGeometry(0.02, 0.02, 0.02), new MeshBasicNodeMaterial({ name: "mat:messing" }));
  prop.name = "prop_r"; root.getObjectByName("hand_r")!.add(prop); library.apply(root);
  const [one, two] = [0, 1].map(() => finish(dressActor(root, MANN, STAUB, { material: (name) => library.dissolving(name), prepare() {} }))) as [ActorWear, ActorWear];
  for (const own of [0, 1]) {
    prop.scale.setScalar(own);
    one.show(at(0.1)); two.show(at(0.1)); one.rest();
    assert.equal(prop.scale.x, 1e-4, "der andere leert sie noch");
    two.rest(); assert.equal(prop.scale.x, own);
  }
});

for (const [id, small] of [["domus-lignum-hausmeister", false], ["cognitio-gutta-professor", true], ["vita", true]] as const) test(`FA-E-91: Echte Figur „${id}“: Was an der Hand hängt, ${small ? "ist mit dem Beginn weg und gibt keinen Staub" : "zerfällt mit und gibt Staub"}`, async () => {
  const root = await readBuilt(id), library = createLibrary(), prop = root.getObjectByName("prop_r")!, hung = new Set<Object3D>();
  prop.traverse((o) => hung.add(o)); library.apply(root);
  const wear = finish(dressActor(root, { ...MANN, from: ["head"] }, STAUB, { material: (name) => library.dissolving(name), prepare() {} })), { area, patches } = surfaceOf(wear.body!);
  const spots = spotsOn({ area, patches }, 4000, createRandom(7), () => 0), share = spots.filter(({ mesh, corners: [i] }) => heldBy(mesh, hung)(i) > 0.5).length / spots.length;
  wear.show(at(0.01));
  assert.equal(prop.scale.x, small ? 1e-4 : 1);
  assert.ok(small ? share === 0 : share > 0.1, `${(share * 100).toFixed(1)} % des Staubs`);
  wear.rest(); assert.equal(prop.scale.x, 1);
});
