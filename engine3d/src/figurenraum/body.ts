// Eine Figur im Figurenraum, gebaut wie in world/actors.ts: Körper, zwei Aussehen, Stufen der Bekanntschaft, Oberflächen.
// Zwei Antriebe am selben Skelett: Beim Laufen durch den Raum führt sie das Spiel selbst (rigFigure.ts, Füße bleiben in der
// Welt stehen), für einzelne Bewegungen ein zweites characterRig, dessen Stelle sich anspringen lässt.
import { Vector3, type Mesh, type Object3D } from "three/webgpu";
import type { Library } from "../materials/library.ts";
import { createKnown } from "../world/acquaintance.ts";
import type { LoadedAsset } from "../world/assets.ts";
import { createCharacterRig } from "../world/characterRig.ts";
import { createFigureLook } from "../world/figureLook.ts";
import type { FigureMotion } from "../world/figures.ts";
import type { NightLook } from "../world/nightLook.ts";
import { createRigFigure } from "../world/rigFigure.ts";
import { LOOKS, type LookId } from "./address.ts";
import type { Entry } from "./roster.ts";

export type ClipInfo = { name: string; seconds: number; /** Strecke einer Schleife in Metern, nur bei Bewegungen vom Fleck */ stride: number };
export type Body = {
  entry: Entry;
  root: Object3D;
  clips: readonly ClipInfo[];
  /** Höhe des Gesichts über den Füßen */
  face: number;
  /** So viele wie in der GLB */
  triangles: number;
  /** Zeigt sie die Stufen fremd, angesprochen, bekannt? */
  staged: boolean;
  dress(look: LookId, options?: { snap?: boolean }): void;
  /** Bewegung von vorn, weich aus der alten heraus */
  play(clip: string, loop: boolean): void;
  /** Stellt genau diese Stelle hin, der Stoff ist eingeschwungen */
  pose(clip: string, time: number, loop: boolean): void;
  /** Laufen durch den Raum, führt danach `walk` */
  beginWalk(): void;
  walk(dt: number, motion: FigureMotion): void;
  update(dt: number): void;
  /** Zuletzt im Bild, auch in der Pause: Wandel der Stufe */
  glow(dt: number): void;
};

export type Maker = { library: Library; night: NightLook; prepare(root: Object3D): void };

/** So lange (s) läuft eine Figur vor, bis Haar und Stoff eingeschwungen sind */
const WARM = 1.2, STEP = 1 / 60;

export function trianglesIn(root: Object3D): number {
  let sum = 0;
  root.traverse((o) => { const { isMesh, geometry } = o as Mesh; if (isMesh) sum += (geometry.index ?? geometry.attributes.position!).count / 3; });
  return sum;
}

export function createBody(entry: Entry, asset: LoadedAsset, { library, night, prepare }: Maker): Body {
  const { spec } = entry, triangles = trianglesIn(asset.root), model = createRigFigure(asset, spec), { root } = model;
  const look = createFigureLook(root, library), known = spec.acquaintance && createKnown(root, spec.acquaintance, night, { height: spec.height, look });
  prepare(root);
  // Die Flüssigkeiten führt schon das Spiel-Rig, zwei stritten sich um dieselben Netze.
  const rig = createCharacterRig(root, asset.clips, spec);
  const clips = asset.clips.map((c) => ({ name: c.name, seconds: c.duration, stride: (c.userData.stride as number | undefined) ?? 0 }));
  const infoOf = (name: string) => clips.find((c) => c.name === name)!, back = new Vector3();
  let current = "", dark = true;
  /** Fahrtwind wie beim Gehen durch den Raum, obwohl sie auf der Stelle geht */
  const wind = () => { const { stride, seconds } = infoOf(current); rig.springs.wind.copy(back.set(0, 0, -stride / seconds).applyQuaternion(root.quaternion)); };
  const run = (seconds: number) => { const n = Math.ceil(seconds / STEP); for (let i = 0; i < n; i++) rig.update(seconds / n); };
  return {
    entry, root, clips, triangles, face: spec.height * 0.88, staged: known !== undefined,
    dress(next, { snap = false } = {}) {
      const was = dark, fabric = next === "farbig" ? "farbig" : "dunkel";
      dark = fabric === "dunkel";
      if (!known) { look?.set(fabric); return; }
      known.dress(fabric);
      if (dark) known.set(LOOKS.indexOf(next), { snap: snap || !was });
      known.update(0);
    },
    play(clip, loop) { current = clip; wind(); rig.play(clip, { once: !loop, restart: true }); },
    pose(clip, time, loop) {
      const { seconds } = infoOf(clip);
      current = clip;
      wind();
      rig.play(clip, { fade: 0, once: !loop, restart: true, from: loop ? (((time - WARM) % seconds) + seconds) % seconds : 0 });
      rig.update(0);
      rig.settle();
      run(loop ? WARM : time);
    },
    beginWalk() { current = ""; model.settle(); },
    walk(dt, motion) { model.update(dt, motion); },
    update(dt) { wind(); rig.update(dt); },
    glow(dt) { known?.update(dt); },
  };
}
