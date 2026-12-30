// Hülle der Halle: Die Sonne kommt nur durch das Bogenfenster, und beide Hälften der Nische bleiben frei.
import assert from "node:assert/strict";
import test from "node:test";
import { DoubleSide, Mesh, MeshBasicMaterial, type Object3D, Raycaster, Vector3 } from "three";
import { createKit } from "../kit/index.ts";
import huelle from "./index.ts";
import { NICHE, ROOM, TUN, WINDOW } from "./measures.ts";

/** Sonne am Tag, Abendsonne, Mond: Richtung vom Fenster weg, wie in den Lampen des Raums */
const SUNS = { tag: new Vector3(14, -5.4, -7.5), abend: new Vector3(20.5, -5.9, -7.7), nacht: new Vector3(14, -6, -9.2) };
const build = async (): Promise<Object3D> => { const model = await huelle.build(createKit("huelle-test").kit); model.updateMatrixWorld(true); return model; };
function solid(model: Object3D, wanted: (o: Mesh) => boolean): Mesh[] {
  const out: Mesh[] = [];
  model.traverse((o) => {
    if (!(o instanceof Mesh) || !wanted(o)) return;
    const copy = new Mesh(o.geometry, new MeshBasicMaterial({ side: DoubleSide }));
    copy.applyMatrix4(o.matrixWorld); copy.updateMatrixWorld(true); out.push(copy);
  });
  return out;
}

/** Punkte am Boden und in Kopfhöhe, die Sonne sehen, getrennt danach, ob der Strahl durch das Bogenfenster kommt */
function lit(casters: Mesh[], sun: Vector3): { through: string[]; leaks: string[] } {
  const back = sun.clone().negate().normalize(), out = { through: [] as string[], leaks: [] as string[] };
  const inWindow = ({ y, z }: Vector3) => Math.abs(z - WINDOW.z) < WINDOW.half + 0.06 && y > WINDOW.sill - 0.06 && y < WINDOW.sill + WINDOW.spring + WINDOW.half + 0.06;
  for (let x = 0.4; x < ROOM.w; x += 0.8) for (let z = 0.4; z < 10.5; z += 0.8) for (const y of [0.05, 2.2]) {
    const from = new Vector3(x, y, z);
    if (new Raycaster(from, back, 0.01, 30).intersectObjects(casters, false).length) continue;
    out[inWindow(from.clone().addScaledVector(back, -x / back.x)) ? "through" : "leaks"].push(`${x.toFixed(1)}/${y}/${z.toFixed(1)}`);
  }
  return out;
}

test("FA-E-34 In die Halle fällt Sonne nur durch das Bogenfenster", async () => {
  const casters = solid(await build(), (o) => o.userData.castShadow !== false);
  assert.ok(casters.length > 0, "nichts wirft Schatten");
  for (const [name, sun] of Object.entries(SUNS)) {
    const { through, leaks } = lit(casters, sun);
    assert.ok(through.length > 5, `${name}: Das Fenster lässt keine Sonne herein`);
    assert.deepEqual(leaks, [], name);
  }
});
test("FA-E-32 Vor Rückwand und Gewölbe ragt nichts von der dunklen Haut in den Raum", async () => {
  const model = await build(), eye = new Vector3(7, 1.75, 10.8), skin = new Map<Mesh, boolean>(), seen: string[] = [];
  model.traverse((o) => { if (o instanceof Mesh) skin.set(o, (o.material as MeshBasicMaterial).name.endsWith("holz-dunkel")); });
  assert.ok([...skin.values()].includes(true), "die Haut heißt nicht mehr holz-dunkel");
  const heights = [0.3, 1.5, 2.7, ...Array.from({ length: 32 }, (_, i) => TUN.spring - 0.2 + i * 0.02), 5, 6]; // dicht am Kämpfer, dort treffen Wand und Tonne aufeinander
  for (const x of [0.6, 3.4, 8.7, 10.6, 13.2]) for (const y of heights) {
    const [hit] = new Raycaster(eye, new Vector3(x, y, 0).sub(eye).normalize()).intersectObjects([...skin.keys()], false);
    if (!hit || skin.get(hit.object as Mesh)) seen.push(`${x.toFixed(1)}/${y.toFixed(2)}`);
  }
  assert.deepEqual(seen, []);
});
test("FA-E-32 In der Nische bleibt links und rechts der Mitte ein Platz von 0,7 m im Quadrat frei", async () => {
  const model = solid(await build(), () => true);
  for (const s of [-1, 1]) for (let x = 0.36; x < 1.07; x += 0.1) for (let y = 0.1; y < 2.2; y += 0.2) {
    const hit = new Raycaster(new Vector3(NICHE.x + s * x, y, 3), new Vector3(0, 0, -1), 0, 2.9).intersectObjects(model, false);
    assert.equal(hit.length, 0, `Bei ${(s * x).toFixed(2)}/${y.toFixed(1)} steht etwas im Weg`);
  }
});
test("FA-E-34 Vor der Öffnung des Bogenfensters läuft weder Gesims noch Putz quer", async () => {
  const model = solid(await build(), () => true), crossed: string[] = [];
  for (let u = -WINDOW.half + 0.1; u <= WINDOW.half - 0.1; u += 0.2) for (let v = 0.06; v < WINDOW.spring + Math.sqrt(WINDOW.half ** 2 - u * u) - 0.06; v += 0.08) {
    const hit = new Raycaster(new Vector3(1.5, WINDOW.sill + v, WINDOW.z + u), new Vector3(-1, 0, 0), 0, 1.8).intersectObjects(model, false);
    if (hit.length) crossed.push(`${u.toFixed(1)}/${v.toFixed(2)}`);
  }
  assert.deepEqual(crossed, []);
});
