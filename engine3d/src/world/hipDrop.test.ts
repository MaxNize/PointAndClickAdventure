// Die Hüfte sinkt, wenn ein Bein sonst nicht zum Boden reicht. Sie darf dabei nie springen, auch wenn die Figur schneller geht als ihr Clip.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Vector3, type Object3D } from "three";
import { createWalker } from "../figurenraum/walker.ts";
import { indexNodes } from "./assets.ts";
import { createFigure } from "./figures.ts";
import { createHipDrop, MAX_DROP } from "./hipDrop.ts";
import { body, spec } from "./testFigure.ts";

/** Steht erst eine Sekunde mit `yaw`, geht dann den Weg. Misst Hüfte und Sohlen in jedem Bild. */
function walk({ path, yaw = 0, speed, fps }: { path: [number, number][]; yaw?: number; speed: number; fps: number }) {
  const { root, clips } = body(), model = createFigure("neu", { asset: { root, clips, node: indexNodes(root) } as never, spec: spec() }), walker = createWalker(), dt = 1 / fps;
  const bones = new Map<string, Object3D>(), p = new Vector3();
  model.root.updateMatrixWorld(true);
  model.root.traverse((o) => { if ((o as { isBone?: boolean }).isBone) bones.set(o.name, o); });
  const soles = ["l", "r"].flatMap((s) => { const foot = bones.get(`foot_${s}`)!, h = foot.getWorldPosition(p).y, toe = bones.get(`toe_${s}`)!.position.z; return [-0.75, 1].map((k) => ({ foot, at: new Vector3(0, -h, k * toe) })); });
  const hips: number[] = [], low: number[] = [];
  walker.put(new Vector3(), yaw); model.settle();
  for (let i = 0; i < 5 * fps; i++) {
    if (i === fps) { walker.go(path.map(([x, z]) => new Vector3(x, 0, z)), speed); model.setActivity("walk"); }
    walker.update(dt, yaw);
    if (!walker.walking) model.setActivity("idle");
    model.root.position.copy(walker.position); model.root.rotation.y = walker.yaw;
    model.update(dt, walker); model.root.updateMatrixWorld(true);
    hips.push(bones.get("hips")!.getWorldPosition(p).y);
    low.push(Math.min(...soles.map((s) => s.foot.localToWorld(p.copy(s.at)).y)));
  }
  const rates = hips.slice(1).map((h, i) => (h - hips[i]!) * fps);
  return { up: Math.max(...rates), down: -Math.min(...rates), float: Math.max(...low), sink: -Math.min(...low) };
}

for (const fps of [30, 60]) test(`FA-E-35: Wer schneller geht als sein Clip oder erst wendet und aufholt, hebt und senkt die Hüfte ruhig, ${fps} Bilder je Sekunde`, () => {
  for (const [name, way] of Object.entries({ geradeaus: { path: [[0, 4]] }, Kehrtwende: { path: [[0, 4]], yaw: Math.PI }, Ecken: { path: [[0, 1.5], [1.5, 1.5], [1.5, 4]] } } satisfies Record<string, { path: [number, number][]; yaw?: number }>)) {
    const r = walk({ ...way, speed: 2.1, fps });
    assert.ok(r.up < 0.6, `${name}: hebt sich mit ${r.up} m/s`);
    assert.ok(r.down < 0.9, `${name}: sinkt mit ${r.down} m/s`);
    assert.ok(r.float < 0.065, `${name}: schwebt ${r.float}`);
    assert.ok(r.sink < 0.012, `${name}: steckt im Boden ${r.sink}`);
  }
});

test("FA-E-35: Fällt der Bedarf weg, federt die Hüfte hinauf, statt zu springen, bei jeder Bildrate gleich", () => {
  const after = [20, 60, 240].map((fps) => {
    const drop = createHipDrop();
    let last = 0, fastest = 0;
    for (let i = 0; i < fps; i++) last = drop.update(1 / fps, 0.03);
    assert.ok(Math.abs(last - 0.03) < 2e-4, `${last} m`);
    for (let i = 0; i < 0.2 * fps; i++) { const now = drop.update(1 / fps, 0); fastest = Math.max(fastest, (last - now) * fps); last = now; }
    assert.ok(fastest < 0.15, `${fastest} m/s`);
    return last;
  });
  assert.ok(after[0]! > 0.005 && after[0]! < 0.015 && Math.max(...after) - Math.min(...after) < 2e-4, after.join(", "));
});

test("FA-E-35: Die Hüfte sinkt nie tiefer als die Grenze und nie schneller als 0,5 m/s, nach einem Ortswechsel steht sie sofort oben", () => {
  const drop = createHipDrop();
  let last = 0;
  for (let i = 0; i < 60; i++) { const now = drop.update(1 / 60, 0.3); assert.ok(now - last <= 0.5 / 60 + 1e-9 && now <= MAX_DROP, `${last} → ${now}`); last = now; }
  assert.ok(last > MAX_DROP - 0.001);
  drop.reset();
  assert.equal(drop.update(1 / 60, 0), 0);
});
