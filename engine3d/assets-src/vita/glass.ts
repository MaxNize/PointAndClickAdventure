// Vitas Gläser: der Kolben an der Hand und das Fläschchen am Gürtel sind in der Vorlage ein Teil. Das Material bricht jedes Netz um
// seine eigene Mitte (src/materials/glass.ts). Zusammen lag sie zwischen beiden, und die halbe Kugel des Kolbens brach nichts.
import type { Slim } from "./model.ts";
import type { Net } from "./parts.ts";

type Built = { net: Net; slims: Slim[] };

/** Verschiebung am Rand des Kolbens in Metern (`extras.refract`), aus dem Halbmesser seines Bauchs. Sein Netz ist durch den Hals länger. 0,3 ist `HOLLOW` aus
 * src/materials/bend.ts, der Test vergleicht beide: Quellen eines Assets liegen unter assets-src, sonst baut die CI es nach einer Änderung nicht neu. */
export const FLASK_BEND = 0.3 * 0.0363;

/** Dreiecke, die `mine` nimmt, mit nur den Punkten, die sie brauchen */
function only({ part, keep, index, error }: Slim, mine: (point: number) => boolean): Slim {
  const own: number[] = [];
  for (let i = 0; i < index.length; i += 3) if (mine(keep[index[i]!]!)) own.push(...index.subarray(i, i + 3));
  const used = [...new Set(own)].sort((a, b) => a - b), at = new Map(used.map((k, i) => [k, i]));
  return { part, error, keep: Uint32Array.from(used, (k) => keep[k]!), index: Uint32Array.from(own, (k) => at.get(k)!) };
}

/** Macht aus dem Netz `glas` zwei: `glas` hängt an der Hand, `glas-guertel` an allen anderen Gelenken. */
export function splitGlass(built: Built, bones: readonly { name: string }[]): Built[] {
  if (built.net.name !== "glas") return [built];
  const hand = new Set(bones.flatMap((b, i) => (b.name === "prop_r" ? [i] : []))), held = (slim: Slim) => (v: number) => hand.has(slim.part.joint[v * 4]!);
  return [built, { ...built, net: { ...built.net, name: "glas-guertel" } }].map(({ net }, k) => ({ net, slims: built.slims.map((s) => only(s, k ? (v) => !held(s)(v) : held(s))) }));
}
