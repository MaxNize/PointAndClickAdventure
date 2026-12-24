// Spiegelung eines Raums, lagerichtig: Der Strahl läuft bis zur Wand, und erst dieser Punkt wird in der Aufnahme nachgesehen.
// Ohne das säße das Fenster für jede Kugel im Raum in derselben Richtung. Gerechnet wird in Raumachsen, die Aufnahme ist
// ebenso gedreht (render/capture.ts, `turn`). Als Raum gilt ein Kasten um den Grundriss, die Rotunde ist ein Zylinder darin.
import { Matrix4, PMREMNode, Vector3, type Node, type NodeBuilder, type Texture } from "three/webgpu";
import { float, mix, positionWorld, smoothstep, uniform, vec4 } from "three/tsl";
import { clearHeight, DEFAULT_OUTLINE, METERS_PER_UNIT, wallsOf, type RoomShape } from "../../world/roomShape.ts";
import type { V3 } from "./values.ts";

type F = Node<"float">;
type P = Node<"vec3">;
export type MirrorPlace = { /** Welt → Raum */ toRoom: Matrix4; low: Vector3; high: Vector3; /** Runder Grundriss: Halbmesser um die Mitte, sonst weit weg */ radius: number; /** Aufnahmepunkt */ from: Vector3 };

const FAR = 1000;
/** In einem offenen Raum steht nur dort eine Seite des Kastens, wo eine Wand ist. Der Rest liegt so weit weg wie der Himmel. */
function box(frame: RoomShape, [x0, x1, z0, z1]: readonly [number, number, number, number]): { low: Vector3; high: Vector3 } {
  const walls = wallsOf(frame), side = (k: 0 | 1, at: number, away: number) => (!frame.open || walls.some((w) => w.every((p) => Math.abs(p[k] * METERS_PER_UNIT - at) < 0.01)) ? at : at + away);
  return { low: new Vector3(side(0, x0, -FAR), 0, side(1, z0, -FAR)), high: new Vector3(side(0, x1, FAR), Math.min(FAR, clearHeight(frame)), side(1, z1, FAR)) };
}
/** Kasten eines Raums in Metern. Rund ist, wessen Umriss nirgends weiter von der Mitte liegt als dessen Seiten. */
export function mirrorPlace({ outline = DEFAULT_OUTLINE, height, open }: RoomShape, world: Matrix4, from: V3): MirrorPlace {
  const of = (k: 0 | 1, pick: (...n: number[]) => number) => pick(...outline.map((p) => p[k])) * METERS_PER_UNIT, [x0, x1, z0, z1] = [of(0, Math.min), of(0, Math.max), of(1, Math.min), of(1, Math.max)] as const;
  const far = outline.map(([x, z]) => Math.hypot(x * METERS_PER_UNIT - (x0 + x1) / 2, z * METERS_PER_UNIT - (z0 + z1) / 2)), radius = Math.max(...far);
  return { toRoom: world.clone().invert(), ...box({ outline, height, open }, [x0, x1, z0, z1]), radius: !open && radius < 1.03 * Math.min(x1 - x0, z1 - z0) / 2 ? radius : FAR, from: new Vector3(...from) };
}

/** Was von einer Aufnahme je Raum wechselt. Alles sind Werte, kein Wechsel baut ein Programm. */
export class RoomMirrorNode extends PMREMNode {
  static get type() { return "RoomMirrorNode"; }
  readonly strength = uniform(0);
  private readonly toRoom = uniform(new Matrix4());
  private readonly low = uniform(new Vector3());
  private readonly high = uniform(new Vector3(1, 1, 1));
  private readonly from = uniform(new Vector3());
  private readonly radius = uniform(FAR);

  set(texture: Texture, { toRoom, low, high, radius, from }: MirrorPlace, strength: number): void {
    this.value = texture; this.strength.value = strength;
    this.toRoom.value.copy(toRoom); this.low.value.copy(low); this.high.value.copy(high); this.from.value.copy(from); this.radius.value = radius;
  }

  /** Richtung vom Aufnahmepunkt zu der Stelle, an der ein Strahl in Weltrichtung `way` die Wand trifft */
  private aim(way: P): P {
    const { toRoom, low, high, from, radius } = this, middle = low.add(high).mul(0.5), half = high.sub(low).mul(0.5);
    // Wer in einer Nische oder draußen steht, zählt an der Wand: Sonst läge der Treffer hinter ihm.
    const at = toRoom.mul(vec4(positionWorld, 1)).xyz.sub(middle).clamp(half.negate().add(0.02), half.sub(0.02)).toVar() as unknown as P;
    const d = toRoom.mul(vec4(way, 0)).xyz.normalize().toVar() as unknown as P;
    const speed = d.abs().max(1e-4), sides = half.sub(at.mul(d.sign())).div(speed).toVar() as unknown as P;
    const a = d.xz.dot(d.xz).max(1e-6).toVar() as F, b = at.xz.dot(d.xz).toVar() as F, c = at.xz.dot(at.xz).sub(radius.mul(radius)).min(0) as F;
    const round = b.mul(b).sub(a.mul(c)).max(0).sqrt().sub(b).div(a) as F;
    return at.add(d.mul(sides.x.min(sides.y).min(sides.z).min(round))).add(middle).sub(from) as unknown as P;
  }

  override setup(builder: NodeBuilder): Node {
    const context = builder.context as { getUV(node: Node, builder: NodeBuilder): P; getTextureLevel(node: Node): F };
    const inner = this as unknown as { updateBefore(b: NodeBuilder): void; _texture: { sample(uv: Node): { level(l: Node): { rgb: P } } }; _maxLod: F };
    inner.updateBefore(builder);
    const rough = float(context.getTextureLevel(this)).clamp(0, 1).toVar() as F;
    // Rauheit → Stufe wie in three (PMREMUtils.js, `roughnessToMip`, dort nicht zugänglich)
    return inner._texture.sample(this.aim(context.getUV(this, builder))).level(inner._maxLod.mul(rough).mul(rough.oneMinus().add(1))).rgb.mul(this.strength);
  }
}

export type RoomMirror = { texture: Texture; place: MirrorPlace; strength: number };
/** Halbe Breite des Übergangs an der Tür in Metern */
const SEAM = 0.08;
/**
 * Spiegelung für alles, was wandert. An einer Tür gelten zwei Räume zugleich, je Bildpunkt der, in dem er liegt: Wer auf der
 * Schwelle steht, spiegelt vorn den einen und hinten den anderen, ohne Blende.
 */
export function createDoorMirror(texture: Texture): { readonly node: Node<"vec3">; set(here: RoomMirror, there?: RoomMirror, /** Punkt in der Tür und Richtung hinein nach `there` */ door?: { position: Vector3; into: Vector3 }): void } {
  const a = new RoomMirrorNode(texture), b = new RoomMirrorNode(texture), at = uniform(new Vector3()), into = uniform(new Vector3());
  return {
    node: mix(a as unknown as P, b as unknown as P, smoothstep(-SEAM, SEAM, positionWorld.sub(at).dot(into))) as unknown as Node<"vec3">,
    set(here, there = here, door) {
      a.set(here.texture, here.place, here.strength); b.set(there.texture, there.place, there.strength);
      if (door) { at.value.copy(door.position); into.value.copy(door.into); } else into.value.set(0, 0, 0);
    },
  };
}
