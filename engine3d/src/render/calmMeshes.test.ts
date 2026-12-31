import assert from "node:assert/strict";
import { afterEach, test, type TestContext } from "node:test";
import { BoxGeometry, Color, DataTexture, Mesh, MeshStandardNodeMaterial, Vector4, type Node, type Object3D, type WebGPURenderer } from "three/webgpu";
import { color, materialEnvIntensity, texture, uniform, velocity } from "three/tsl";
import { createFakeGpu } from "../../tools/lib/fakeGpu.ts";
import { readGameOptions } from "../app/options.ts";
import { floorPolish } from "../materials/floorPolish.ts";
import { glowOf } from "../materials/looks.ts";
import { meshKeys, readsMesh } from "../materials/meshValue.ts";
import { bakedLight, probeSlot, type ProbeSlot } from "./baked/sample.ts";
import { calmCounter, resetCalm, setCalm, skipCalm } from "./calmMeshes.ts";

type F = Node<"float">;
afterEach(() => { setCalm("an"); });

/** Drei Kästen mit einem Material, dazu Werte je Netz und für alle */
async function setup(extra?: F) {
  const gpu = await createFakeGpu(), shared = uniform(0.5), dots = () => { const t = new DataTexture(new Uint8Array(4), 1, 1); t.needsUpdate = true; return t; }, picture = texture(dots());
  skipCalm(gpu.renderer);
  const material = new MeshStandardNodeMaterial();
  material.colorNode = picture.rgb.mul(shared as never).mul(glowOf()).mul(extra ?? 1) as never;
  const meshes = [0, 1, 2].map((x) => { const m = new Mesh(new BoxGeometry(), material); m.position.x = x * 0.2; m.name = `kasten-${x}`; m.frustumCulled = false; return m; });
  gpu.scene.add(...meshes);
  material.emissiveNode = bakedLight().color as never;
  for (const m of meshes) m.userData.probe = probeSlot();
  material.envNode = color(0x445566).mul(materialEnvIntensity) as never;
  const draw = (): number => { resetCalm(); gpu.draw(); return calmCounter().skipped; };
  /** Zeichnet, bis alles ruht */
  const settle = () => { for (let i = 0; i < 4; i++) draw(); assert.equal(draw(), 2, "das erste Netz rechnet immer"); };
  return { ...gpu, material, meshes, shared, picture, dots, draw, settle };
}
type Setup = Awaited<ReturnType<typeof setup>>;

test("FA-E-33: Ruht die Szene, rechnet je Programm nur das erste Netz", async () => {
  const s = await setup();
  assert.deepEqual([s.draw(), s.draw(), s.draw()], [0, 0, 2]);
  s.camera.position.x = 1;
  assert.equal(s.draw(), 2, "die Kamera steht in gemeinsamen Werten");
});

test("FA-E-33: Was ein ruhendes Netz ändert, weckt es, auch unbemerkt im selben Objekt", async (t: TestContext) => {
  const wakes: Record<string, (s: Setup) => void> = {
    Lage: ({ meshes }) => { meshes[2]!.position.y = 1; },
    Leuchten: ({ meshes }) => { meshes[2]!.userData.glow = 0; },
    "Licht der Messpunkte": ({ meshes }) => { (meshes[2]!.userData.probe as ProbeSlot).high.y = 0.4; },
    "gebackenes Licht": ({ meshes }) => { meshes[2]!.userData.baked = new Vector4(3, 0, 1, 1); },
    Ecken: ({ meshes }) => { meshes[2]!.geometry.attributes.position!.needsUpdate = true; },
    Geometrie: ({ meshes }) => { meshes[2]!.geometry = new BoxGeometry(2, 1, 1); },
    "gemeinsamer Wert": ({ shared }) => { shared.value = 0.7; },
    "gewechselte Textur": ({ picture, dots }) => { picture.value = dots(); },
    "neuer Inhalt der Textur": ({ picture }) => { picture.value.needsUpdate = true; },
    "freigegebene Textur": ({ picture }) => { picture.value.dispose(); },
    "Stärke der Umgebung": ({ scene }) => { scene.environmentIntensity = 0.3; },
    "Wert des Materials": ({ material }) => { material.roughness = 0.2; },
  };
  for (const [name, wake] of Object.entries(wakes)) await t.test(name, async () => {
    const s = await setup();
    s.settle(); wake(s);
    assert.ok(s.draw() < 2, "sofort");
    s.settle();
  });
});

test("FA-E-33: Ändert sich ein gemeinsamer Wert, während ein Netz nicht im Bild ist, rechnet es beim Wiederkommen voll", async () => {
  const s = await setup(), last = s.meshes[2]!;
  s.settle();
  last.visible = false; s.shared.value = 0.9;
  for (let i = 0; i < 3; i++) s.draw();
  last.visible = true;
  assert.equal(s.draw(), 1, "nur das zweite ruht");
  s.settle();
});

test("FA-E-33: Übersetzt die Engine ein ruhendes Netz mit einem Wert, der danach zurückspringt, behält es nicht den Zwischenwert", async () => {
  const s = await setup(), last = s.meshes[2]!;
  s.settle();
  last.userData.glow = 0; await s.compile(); delete last.userData.glow;
  assert.equal(s.draw(), 0, "Übersetzt wurden alle drei, also rechnen alle voll");
  s.settle();
});

test("FA-E-33: Hält ein Netz an, steht danach die jetzige Lage auch als vorige im Bewegungsvektor", async () => {
  const s = await setup(), at = (velocity as unknown as { previousModelWorldMatrix: { value: { elements: number[] } } }).previousModelWorldMatrix;
  s.settle(); s.meshes[2]!.position.x = 3; s.draw();
  assert.notEqual(at.value.elements[12], 3, "im Bild der Bewegung die alte Lage");
  s.draw();
  assert.equal(at.value.elements[12], 3);
  s.settle();
});

test("FA-E-33: Liest ein Programm je Netz etwas Unangemeldetes oder ist es durchsichtig, ruht es nie", async () => {
  const unknown = await setup(uniform(1).onObjectUpdate(({ object }: { object: Object3D | null }) => (object?.userData.neu as number | undefined) ?? 1) as unknown as F);
  for (let i = 0; i < 5; i++) assert.equal(unknown.draw(), 0);
  const s = await setup();
  s.settle();
  s.material.transparent = true;
  for (let i = 0; i < 5; i++) assert.equal(s.draw(), 0);
});

test("FA-E-33: Der Prüfmodus meldet einen Wert, der stehen geblieben wäre, und schweigt sonst", async (t) => {
  const errors = t.mock.method(console, "error", () => {}).mock, lying = readsMesh(uniform(1).onObjectUpdate(({ object }: { object: Object3D | null }) => (object?.userData.neu as number | undefined) ?? 1), "falsch"), s = await setup(lying as unknown as F);
  setCalm("pruefen"); s.settle();
  assert.equal(errors.callCount(), 0);
  s.meshes[2]!.userData.neu = 0.3; s.draw();
  assert.match(String(errors.calls[0]?.arguments[0]), /^render\.calm-drift: .*kasten-2/);
  assert.equal(calmCounter().drift.size, 1);
});

test("FA-E-33: Mit ruhe=aus rechnet jedes Netz, danach beginnt der Vergleich von vorn", async () => {
  const s = await setup();
  s.settle(); setCalm("aus");
  assert.equal(s.draw(), 0);
  setCalm("an");
  assert.deepEqual([s.draw(), s.draw(), s.draw()], [0, 0, 2]);
});

test("FA-E-33: Angemeldete Werte lesen aus userData nur, was sie angemeldet haben", () => {
  const nodes = new Set<object>(), walk = (n: { getChildren(): Iterable<unknown> }) => { if (nodes.has(n)) return; nodes.add(n); for (const c of n.getChildren()) walk(c as typeof n); };
  const { color, direction, probe } = bakedLight();
  for (const n of [glowOf(), floorPolish(), color, direction, probe]) walk(n as never);
  const found = [...nodes].filter((n) => meshKeys(n)) as { update(frame: unknown): void }[];
  assert.equal(found.length, 7);
  for (const node of found) {
    const read = new Set<string>(), userData = new Proxy({ color: "#ffffff", tint: new Color(), baked: new Vector4() } as Record<string, unknown>, { get(of, key) { read.add(String(key)); return of[String(key)]; } });
    node.update({ object: { userData } });
    for (const key of read) assert.ok(meshKeys(node)!.includes(key), key);
  }
});

test("FA-E-33: Kennt die Engine das Innere von three nicht wieder, meldet sie render.calm-off und lässt alles beim Alten", (t) => {
  const errors = t.mock.method(console, "error", () => {}).mock, needsRefresh = () => 2, strange = { _nodes: { needsRefresh } };
  skipCalm(strange as unknown as WebGPURenderer);
  assert.match(String(errors.calls[0]?.arguments[0]), /^render\.calm-off: /);
  assert.equal(strange._nodes.needsRefresh, needsRefresh);
});

test("FA-E-33: `ruhe` in der Adresse wählt den Vergleich ruhender Netze, Unbekanntes ist ein Fehler", () => {
  assert.deepEqual(["", "ruhe=aus", "ruhe=pruefen"].map((q) => readGameOptions(q).calm), ["an", "aus", "pruefen"]);
  assert.throws(() => readGameOptions("ruhe=nie"), /ruhe/);
});
