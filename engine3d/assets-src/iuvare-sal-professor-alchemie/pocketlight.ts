// Verdeckung am Ärmel des Arms, dessen Hand in der Tasche steckt. In der Ruheform hängt der Arm am Körper, und seine Innenseite liegt im Dunkeln.
// Mit der Hand in der Tasche steht er ab, in jeder Bewegung fast gleich, und dieselbe Stelle zeigt offen nach hinten. Gemessen wird deshalb im Stand.
import { occlusion, type Kept } from "../kit/import/occlusion.ts";
import { bend, poser } from "../kit/import/pose.ts";
import type { Source, SourcePart } from "../kit/import/read.ts";

const SLEEVE = ["aermel", "umschlag"];

/** Ersetzt in `light` die Werte dieses Ärmels. Alle anderen Teile und der freie Arm behalten ihre */
export function pocketLight(source: Source, parts: ReadonlyMap<string, SourcePart>, free: ReadonlySet<string>): (own: Kept, light: Float32Array) => Float32Array {
  const pose = poser(source)({ clip: "idle", at: 0 }), standing = new Map([...parts].map(([name, part]) => [name, { ...part, position: Float32Array.from(bend(part, pose)), normal: Float32Array.from(bend(part, pose, true)) }]));
  source.root.updateWorldMatrix(true, true);
  const open = occlusion({ parts: standing }, free);
  return ({ part, keep }, light) => {
    if (!SLEEVE.includes(part.name)) return light;
    const mine = [...keep.keys()].filter((i) => part.position[keep[i]! * 3]! < 0), seen = open({ part: standing.get(part.name)!, keep: Uint32Array.from(mine, (i) => keep[i]!) }), out = light.slice();
    mine.forEach((i, k) => { out[i] = seen[k]!; });
    return out;
  };
}
