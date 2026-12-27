// Schwungketten einer Figur aus ihren Gelenken: `<name>_<nummer>_<glied>`, die Spitze steht am letzten Glied in `userData.tip`.
import { Vector3, type Object3D } from "three";
import type { FigureSpec } from "./characterRig.ts";

export type FigureChain = { name: string; bones: Object3D[]; tip: Vector3; options: FigureSpec["chains"][number]; index: number };
export function chainsOf(spec: Pick<FigureSpec, "id" | "chains">, bones: ReadonlyMap<string, Object3D>): FigureChain[] {
  return spec.chains.flatMap((options) => {
    const found = [...bones.keys()].map((n) => new RegExp(`^${options.name}_(\\d+)_0$`).exec(n)).filter((m) => m !== null);
    if (!found.length) throw new Error(`Figur ${spec.id}: keine Kette „${options.name}“`);
    return found.map((m) => {
      const index = Number(m[1]), list: Object3D[] = [];
      for (let k = 0; bones.has(`${options.name}_${index}_${k}`); k++) list.push(bones.get(`${options.name}_${index}_${k}`)!);
      const tip = list.at(-1)!.userData.tip as [number, number, number] | undefined;
      if (!tip) throw new Error(`Figur ${spec.id}: Kette ${options.name}_${index} ohne Spitze (userData.tip)`);
      return { name: options.name, bones: list, tip: new Vector3(...tip), options, index };
    });
  });
}
