// Der Mopp des Hausmeisters: Klemme und Fransen über dem Reisig seines Besens. Die Fransen hängen an acht Ketten zu drei Gliedern, wie
// sie fallen und schleifen, rechnet fransen.ts. Maße im Bezug von `prop_r`: +Y läuft den Stiel hinauf, die Faust sitzt bei 0.
import type { Matrix4} from "three";
import { Bone, Color, Vector3, type BufferGeometry } from "three";
import type { MaterialEntry } from "../kit/import/delivery.ts";
import type { Extension } from "../kit/import/extend.ts";
import { raised } from "../kit/import/props.ts";
import { fail, type Source, type SourcePart } from "../kit/import/read.ts";
import { createKit } from "../kit/index.ts";
import { mopClamp, mopFringe, type Lay } from "../kit/mop.ts";
import type { V3 } from "../kit/solid.ts";
import { swinging } from "./fransen.ts";
import { between, chainBone, CHAINS, MOP_AT, ropeEnd, ropeWeights } from "./kette.ts";
import { wipingClips } from "./wischen.ts";

/** So viel höher sitzt der Stiel in der Faust, in Metern: im Stand liegt eine Lage Fransen unter dem Reisig, beim Gehen hängen sie frei. */
export const RAISE = { stand: 0.022, walk: 0.19 } as const;
const STRANDS = 60, SEAMS = 12;

/** Abstand vom Stiel, so weit unter der Klemme: über das Reisig hinweg, dann gerade hinunter */
function bulge(down: number): number {
  const { radius, down: at } = CHAINS, k = Math.min(at.length - 2, Math.max(0, at.findIndex((d) => d > down) - 1));
  return down < at[0] ? radius[0] * (0.55 + 0.45 * (down / at[0])) : radius[k] + (radius[k + 1] - radius[k]) * between(at[k], at[k + 1], Math.min(down, at[3]));
}
/** Franse in Ruhe: gerade nach unten, leicht gewellt, in drei Lagen */
const straight: Lay = (angle, random) => {
  const length = 0.225 + random() * 0.085, layer = 1 - random() * 0.16, sway = random() * 6.3, wide = 0.1 + random() * 0.16;
  return Array.from({ length: SEAMS }, (_, i): V3 => { const down = -0.004 + (length * i) / (SEAMS - 1), a = angle + Math.sin(sway + down * 34) * wide * between(0, 0.1, down), r = bulge(Math.max(0, down)) * layer; return [Math.cos(a) * r, -down, Math.sin(a) * r]; });
};

type Paint = (down: number) => Color;
/** Geometrie im Bezug von `prop_r` als Teil der Figur */
function partOf(name: string, bones: readonly Bone[], place: Matrix4, pieces: readonly { geometry: BufferGeometry; paint: Paint; hold: (down: number) => [string, number][] }[]): SourcePart {
  const position: number[] = [], normal: number[] = [], color: number[] = [], joint: number[] = [], weight: number[] = [], index: number[] = [], number = new Map(bones.map((b, i) => [b.name, i])), v = new Vector3();
  for (const { geometry, paint, hold } of pieces) {
    const { position: p, normal: n } = geometry.attributes, base = position.length / 3;
    for (let i = 0; i < p.count; i++) {
      const down = MOP_AT.clamp - v.fromBufferAttribute(p, i).y, on = hold(down);
      position.push(...v.applyMatrix4(place).toArray()); normal.push(n.getX(i), n.getY(i), n.getZ(i)); color.push(...paint(down).toArray());
      for (let k = 0; k < 4; k++) { joint.push(on[k] ? number.get(on[k][0])! : 0); weight.push(on[k]?.[1] ?? 0); }
    }
    for (const i of geometry.index?.array ?? Array.from({ length: p.count }, (_, k) => k)) index.push(base + i);
  }
  return { name, position: Float32Array.from(position), normal: Float32Array.from(normal), uv: new Float32Array((position.length / 3) * 2), color: Float32Array.from(color), joint: Uint16Array.from(joint), weight: Float32Array.from(weight), index: Uint32Array.from(index) };
}

/** Garn: trocken hell an der Klemme, unten nass und grauer */
const DRY = new Color("#cdcabf"), WET = new Color("#807f7a"), IRON = new Color("#5d606a");
function partsOf(bones: readonly Bone[], place: Matrix4): SourcePart[] {
  const { kit } = createKit("domus-mopp"), random = kit.rng("garn"), at: V3 = [0, MOP_AT.clamp, 0];
  const strands = mopFringe(kit, { lay: straight, count: STRANDS, seed: "domus", thick: 0.0062, bend: 0 }).map((g, i) => {
    const tone = 0.78 + random() * 0.4, angle = angleOf(g);
    return { geometry: kit.place(g, { at }), paint: (down: number) => DRY.clone().lerp(WET, between(0.06, 0.2, down)).multiplyScalar(tone * (i % 7 ? 1 : 0.82)), hold: (down: number) => ropeWeights(angle, down) };
  });
  return [partOf("mopp-fransen", bones, place, strands), partOf("mopp-klemme", bones, place, [{ geometry: kit.place(mopClamp(kit), { at }), paint: () => IRON, hold: () => [["prop_r", 1]] }])];
}
/** Winkel einer Franse um den Stiel, aus ihrer Mitte */
function angleOf({ attributes: { position: p } }: BufferGeometry): number {
  let x = 0, z = 0;
  for (let i = 0; i < p.count; i++) { x += p.getX(i); z += p.getZ(i); }
  return Math.atan2(z, x);
}

function withChains({ bones, inverses }: Source, prop: Bone): Pick<Source, "bones" | "inverses"> {
  const added = Array.from({ length: CHAINS.count }, (_, c) => [0, 1, 2].map((k) => { const b = new Bone(); b.name = chainBone(c, k); return b; }));
  added.forEach((chain, c) => chain.forEach((b, k) => { (k ? chain[k - 1] : prop).add(b); b.position.copy(ropeEnd(c, k)).sub(k ? ropeEnd(c, k - 1) : new Vector3()); }));
  prop.updateWorldMatrix(false, true);
  const own = added.flat();
  return { bones: [...bones, ...own], inverses: [...inverses, ...own.map((b) => b.matrixWorld.clone().invert())] };
}

const IRON_LOOK: MaterialEntry = { color: "#5d606a", metal: 0.85, game: "figur-hell" }, YARN_LOOK: MaterialEntry = { color: "#b3b1a8", game: "figur-hell" };

/** Hängt den Mopp an seinen Besen. In den gelieferten Clips rutscht nur der Stiel in der Faust, alles andere bleibt. */
export function withMop(source: Source): Extension {
  const prop = source.bones.find((b) => b.name === "prop_r") ?? fail("figure.stage-bone", "kein Gelenk „prop_r“, daran hängt der Mopp");
  source.root.updateMatrixWorld(true);
  const skeleton = withChains(source, prop), parts = partsOf(skeleton.bones, prop.matrixWorld.clone());
  const kept = source.clips.map((c) => raised(c, prop, c.name === "walk" ? RAISE.walk : RAISE.stand)), full: Source = { ...source, ...skeleton, clips: kept, parts: new Map([...source.parts, ...parts.map((p) => [p.name, p] as const)]) };
  const clips = [...kept, ...wipingClips(full)];
  return { source: { ...full, clips: clips.map((c) => swinging(full, c)) }, materials: { "mopp-fransen": YARN_LOOK, "mopp-klemme": IRON_LOOK }, anchors: [{ name: "mopp", bone: "prop_r", at: [0, MOP_AT.floor, 0] }], moves: ["prop_r.position"] };
}
