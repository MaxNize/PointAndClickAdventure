// Von der Quelle zu den fertigen Netzen: verstecktes weglassen, vereinfachen, Farbe und Verdeckung eintragen, je Zeile der
// Tabelle zusammenfassen. Kennt die Knoten der Figur nicht, das macht index.ts.
import fs from "node:fs";
import { BufferAttribute, BufferGeometry, Color } from "three";
import { buildBvh } from "../kit/bvh.ts";
import { NETS, SMALL, UNSHADED, type Limit, type Net } from "./parts.ts";
import { distinct, moments, poser, type Moment } from "./pose.ts";
import { MAX_POSES, pieceSizes, reduce } from "./reduce.ts";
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

export async function slim(source: Source, net: Net): Promise<Slim[]> {
  const pose = poser(source), poses = candidates(source).map((m) => pose(m)), out: Slim[] = [];
  for (const [name, limit] of Object.entries(net.parts) as [SourceName, Limit][]) {
    const part = source.parts.get(name)!, fit = distinct(part, poses, MAX_POSES + 1), hidden = hiddenOf(name), sizes = net.small && pieceSizes(part), parts: number[] = [];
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

const RAYS = 36, REACH = 0.085, STRENGTH = 0.9;
/** Verdeckung in der Bindehaltung gegen das Original, dieselben Werte wie in der Farbfassung der Vorlage. */
export function occlusion(source: Source): (s: Slim) => Float32Array {
  const soup: number[] = [];
  for (const p of source.parts.values()) if (!UNSHADED.has(p.name)) for (const i of p.index) soup.push(p.position[i * 3], p.position[i * 3 + 1], p.position[i * 3 + 2]);
  const bvh = buildBvh(Float64Array.from(soup));
  return ({ part, keep }) => {
    const out = new Float32Array(keep.length).fill(1);
    if (UNSHADED.has(part.name)) return out;
    keep.forEach((v, at) => {
      const [nx, ny, nz] = part.normal.subarray(v * 3, v * 3 + 3), [x, y, z] = [nx, ny, nz].map((n, k) => part.position[v * 3 + k] + n * 0.0012), flat = Math.abs(nx) < 0.8, l = flat ? Math.hypot(nz, ny) : Math.hypot(nz, nx);
      const t = flat ? [0, -nz / l, ny / l] : [nz / l, 0, -nx / l], b = [ny * t[2] - nz * t[1], nz * t[0] - nx * t[2], nx * t[1] - ny * t[0]];
      let open = 0;
      for (let i = 0; i < RAYS; i++) {
        const u = (i + 0.5) / RAYS, r = Math.sqrt(u), a = i * Math.PI * (3 - Math.sqrt(5)), p = Math.cos(a) * r, q = Math.sin(a) * r, w = Math.sqrt(1 - u), far = REACH * (0.12 + 0.88 * ((i * 0.6180339887 + 0.37) % 1));
        if (!bvh.hit(x, y, z, t[0] * p + b[0] * q + nx * w, t[1] * p + b[1] * q + ny * w, t[2] * p + b[2] * q + nz * w, far)) open++;
      }
      out[at] = 1 - (1 - open / RAYS) * STRENGTH;
    });
    return out;
  };
}

/** Kanten blank: `messing` liest hier Verdeckung, Abnutzung, Schmutz, Tönung wie überall im Spiel. Ein wenig blank trifft den Goldton der Vorlage. */
const BRASS_WEAR = 90;

/** Fasst die Teile eines Netzes zusammen. Punkte, Normalen, UV und Gewichte gehen unverändert hinein. */
export function assemble(net: Net, slims: readonly Slim[], shade: (s: Slim) => Float32Array): BufferGeometry {
  const count = slims.reduce((s, x) => s + x.keep.length, 0), g = new BufferGeometry(), c = new Color();
  const position = new Float32Array(count * 3), normal = new Float32Array(count * 3), uv = new Float32Array(count * 2), color = new Uint8Array(count * 4), joint = new Uint16Array(count * 4), weight = new Float32Array(count * 4), index: number[] = [];
  let base = 0;
  for (const s of slims) {
    const { part, keep } = s, open = shade(s);
    keep.forEach((v, k) => {
      const i = base + k;
      position.set(part.position.subarray(v * 3, v * 3 + 3), i * 3); normal.set(part.normal.subarray(v * 3, v * 3 + 3), i * 3); uv.set(part.uv.subarray(v * 2, v * 2 + 2), i * 2);
      joint.set(part.joint.subarray(v * 4, v * 4 + 4), i * 4); weight.set(part.weight.subarray(v * 4, v * 4 + 4), i * 4);
      if (net.material === "messing") color.set([Math.round(open[k] * 255), BRASS_WEAR, 0, 128], i * 4);
      else { c.setRGB(part.color[v * 3], part.color[v * 3 + 1], part.color[v * 3 + 2]).convertLinearToSRGB(); color.set([c.r, c.g, c.b, open[k]].map((x) => Math.round(Math.min(1, x) * 255)), i * 4); }
    });
    for (const i of s.index) index.push(base + i);
    base += keep.length;
  }
  g.setAttribute("position", new BufferAttribute(position, 3)); g.setAttribute("normal", new BufferAttribute(normal, 3)); g.setAttribute("uv", new BufferAttribute(uv, 2));
  g.setAttribute("color", new BufferAttribute(color, 4, true)); g.setAttribute("skinIndex", new BufferAttribute(joint, 4)); g.setAttribute("skinWeight", new BufferAttribute(weight, 4));
  g.setIndex(new BufferAttribute(count > 65535 ? Uint32Array.from(index) : Uint16Array.from(index), 1));
  return g;
}

export type Model = { nets: { net: Net; geometry: BufferGeometry; slims: Slim[] }[]; triangles: number };
export async function buildModel(source: Source): Promise<Model> {
  const shade = occlusion(source), nets: Model["nets"] = [];
  for (const net of NETS) { const slims = await slim(source, net); nets.push({ net, slims, geometry: assemble(net, slims, shade) }); }
  return { nets, triangles: nets.reduce((s, n) => s + n.geometry.index!.count / 3, 0) };
}
