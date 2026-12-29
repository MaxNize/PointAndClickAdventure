// Nur für Tests in Node: Die Testfigur geht wie im Spiel durch die Welt, gemessen werden Hüfte und Sohlen.
import { Vector3, type Object3D } from "three";
import { createWalker } from "../figurenraum/walker.ts";
import { indexNodes } from "./assets.ts";
import { createFigure } from "./figures.ts";
import { body, spec } from "./testFigure.ts";

/** Tiefer (m) gilt eine Sohle als aufgesetzt */
const DOWN = 0.006;

/** Eine Figur auf ihrem Weg. `step` rechnet ein Bild und misst die Höhe der Hüfte und der tiefsten Sohle, dazu wie weit Ferse oder Ballen seit dem Aufsetzen verrutscht sind. */
export function walkingFigure(yaw = 0) {
  const { root, clips } = body(), model = createFigure("neu", { asset: { root, clips, node: indexNodes(root) } as never, spec: spec() }), walker = createWalker();
  const bones = new Map<string, Object3D>(), p = new Vector3();
  model.root.updateMatrixWorld(true);
  model.root.traverse((o) => { if ((o as { isBone?: boolean }).isBone) bones.set(o.name, o); });
  const soles = ["l", "r"].flatMap((s) => { const foot = bones.get(`foot_${s}`)!, h = foot.getWorldPosition(p).y, toe = bones.get(`toe_${s}`)!.position.z; return [-0.75, 1].map((k) => ({ foot, at: new Vector3(0, -h, k * toe), from: undefined as Vector3 | undefined })); });
  let rest = yaw;
  const put = (at: Vector3) => { walker.put(at, yaw); model.setActivity("idle"); model.settle(); for (const s of soles) s.from = undefined; };
  const measure = () => {
    let low = 1, slip = 0;
    for (const s of soles) {
      s.foot.localToWorld(p.copy(s.at));
      low = Math.min(low, p.y);
      if (p.y > DOWN) { s.from = undefined; continue; }
      s.from ??= p.clone();
      slip = Math.max(slip, Math.hypot(p.x - s.from.x, p.z - s.from.z));
    }
    return { low, slip };
  };
  put(new Vector3());
  return {
    put, walker,
    /** Blickrichtung im Stehen */
    face(to: number) { rest = to; },
    go(path: [number, number][], speed: number) { walker.go(path.map(([x, z]) => new Vector3(x, 0, z)), speed); model.setActivity("walk"); },
    step(dt: number) {
      walker.update(dt, rest);
      if (!walker.walking) model.setActivity("idle");
      model.root.position.copy(walker.position); model.root.rotation.y = walker.yaw;
      model.update(dt, walker); model.root.updateMatrixWorld(true);
      return { hips: bones.get("hips")!.getWorldPosition(p).y, ...measure() };
    },
  };
}
