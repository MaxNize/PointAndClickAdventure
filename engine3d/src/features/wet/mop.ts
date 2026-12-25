// Der Mopp einer Figur: Wo sein Knoten den Boden berührt, zieht er von Bild zu Bild einen Streifen.
import { Vector3, type Object3D } from "three/webgpu";
import type { Spot } from "./grid.ts";
import type { WetPaint } from "./paint.ts";

/** Höher hängt der Mopp in der Luft, m */
const TOUCH = 0.03;
/** Weiter kommt in einem Bild kein Zug, m: Die Figur wurde versetzt. */
const JUMP = 0.5;
/** Kürzere Wege sammeln sich, m. Ein Mopp, der still steht, rechnet nichts. */
const LEAST = 0.01;

/** `ground`: Höhe des Bodens in der Welt. `figure`: wer den Mopp trägt, in jedem Bild neu gefragt */
export function createMop({ node: name, width }: { node: string; width: number }, ground: number, figure: () => Object3D | undefined): { wipe(paint: Pick<WetPaint, "mop">): void } {
  const at = new Vector3();
  let root: Object3D | undefined, node: Object3D | undefined, last: Spot | undefined;
  /** Der Knoten des Mopps, solange man seine Figur sieht */
  const held = (): Object3D | undefined => {
    const now = figure();
    if (now !== root) { root = now; node = undefined; root?.traverse((o) => { if ((o.userData.name ?? o.name) === name) node = o; }); }
    return root?.visible ? node : undefined;
  };
  return {
    wipe(paint) {
      const mop = held();
      if (!mop || mop.getWorldPosition(at).y - ground > TOUCH) { last = undefined; return; }
      const here: Spot = [at.x, at.z], long = last ? Math.hypot(here[0] - last[0], here[1] - last[1]) : Infinity;
      if (long < LEAST) return;
      if (last && long <= JUMP) paint.mop(last, here, width);
      last = here;
    },
  };
}
