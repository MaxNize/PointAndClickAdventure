// Von der Quelle zu den fertigen Netzen: verstecktes weglassen, vereinfachen, Farbe und Verdeckung eintragen, je Zeile der
// Tabelle zusammenfassen. Kennt die Knoten der Figur nicht, das macht index.ts.
import fs from "node:fs";
import type { BufferGeometry } from "three";
import { assemble } from "../kit/import/assemble.ts";
import { occlusion } from "../kit/import/occlusion.ts";
import { NETS, SMALL, UNSHADED, type Limit, type Net } from "./parts.ts";
import { distinct, moments, poser, type Moment } from "../kit/import/pose.ts";
import { MAX_POSES, pieceSizes, reduce } from "../kit/import/reduce.ts";
import { SOURCE_SHA256, type Source, type SourceName, type SourcePart } from "./source.ts";

/** So steht sie die meiste Zeit. Von hier aus wird vereinfacht. */
const STAND: Moment = { clip: "idle", at: 0.3 };
/** Aus so vielen Augenblicken je Clip sucht jedes Teil seine acht verschiedensten Haltungen, Rock und Haar mal ruhig, mal ausgelenkt. */
export const candidates = (source: Source): Moment[] => [STAND, ...moments(source, 12)].map((m, i) => ({ ...m, swing: [0, 12, -12][i % 3] }));

/** Dreiecke, die nie jemand sieht, aus tools/vita/hidden.mjs. */
export function hiddenOf(name: SourceName): (triangle: number) => boolean {
  const list = JSON.parse(fs.readFileSync(new URL("./hidden.json", import.meta.url), "utf8")) as { source: string; hidden: Partial<Record<SourceName, { bits: string }>> };
  if (list.source !== SOURCE_SHA256) throw new Error("vita.hidden-stale: hidden.json gehört zu einer anderen Quelle, bitte `node tools/vita/hidden.mjs`");
  const bits = list.hidden[name] && Buffer.from(list.hidden[name].bits, "base64");
  return (t) => bits !== undefined && ((bits[t >> 3] >> (t & 7)) & 1) === 1;
}

/** Ein vereinfachtes Teil: gebliebene Punkte der Quelle und Dreiecke darauf. */
export type Slim = { part: SourcePart; /** Nummern in der Quelle */ keep: Uint32Array; index: Uint32Array; error: number };

export async function slim(source: Source, net: Net, hide = hiddenOf): Promise<Slim[]> {
  const pose = poser(source), poses = candidates(source).map((m) => pose(m)), out: Slim[] = [];
  for (const [name, limit] of Object.entries(net.parts) as [SourceName, Limit][]) {
    const part = source.parts.get(name)!, fit = distinct(part, poses, MAX_POSES + 1), hidden = hide(name), sizes = net.small && pieceSizes(part), parts: number[] = [];
    const runs: [Limit, (t: number) => boolean][] = sizes ? [[limit, (t) => sizes[t] > SMALL], [net.small!, (t) => sizes[t] <= SMALL]] : [[limit, () => true]];
    let error = 0;
    for (const [{ mm, normal, color }, mine] of runs) {
      const found = await reduce(part, { error: mm / 1000, normal, color, loose: true, hidden: (t) => hidden(t) || !mine(t) }, fit);
      if (found.error > (mm / 1000) * 1.01) throw new Error(`vita.reduce-error: ${name} weicht ${(found.error * 1000).toFixed(2)} mm ab, erlaubt sind ${mm}`);
      for (const i of found.index) parts.push(i);
      error = Math.max(error, found.error);
    }
    const index = Uint32Array.from(parts);
    const keep = Uint32Array.from(new Set(index)).sort(), at = new Map([...keep].map((v, i) => [v, i]));
    out.push({ part, keep, index: index.map((v) => at.get(v)!), error });
  }
  return out;
}

export type Model = { nets: { net: Net; geometry: BufferGeometry; slims: Slim[] }[]; triangles: number };
export async function buildModel(source: Source): Promise<Model> {
  const shade = occlusion(source, UNSHADED), nets: Model["nets"] = [];
  for (const net of NETS) { const slims = await slim(source, net); nets.push({ net, slims, geometry: assemble(net, slims, shade) }); }
  return { nets, triangles: nets.reduce((s, n) => s + n.geometry.index!.count / 3, 0) };
}
