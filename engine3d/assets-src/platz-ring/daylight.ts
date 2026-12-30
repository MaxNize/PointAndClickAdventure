// Gerechnetes Licht für alles Gemalte am Platz. Der Ring ist 60 m breit: Als Material im Raumlicht bräuchte er Messpunkte über das ganze
// Rund (über 600.000). Deshalb rechnet schon der Bau des Modells je Ecke, was sie sieht: Himmel, Stein, Mauer, Sonne, Feuer und Glut.
import { type BufferGeometry, Vector3 } from "three";
import { buildBvh, type Bvh } from "../kit/bvh.ts";
import type { V3 } from "../kit/solid.ts";
import { clamp, HEARTHS, POSTS, smooth, STONE, SUN, TORCH } from "../platz-huelle/plan.ts";

/** `schwefel`: der Tag in Kapitel 2, unter gelbem Himmel */
export type Hour = "tag" | "nacht" | "schwefel";
const HOURS: readonly Hour[] = ["tag", "nacht", "schwefel"], DAYS = ["tag", "schwefel"] as const;
type Air = { zenith: V3; horizon: V3; stone: V3; wall: V3; ground: V3; sun: V3 };
/** Leuchtdichten, linear. Der Himmel ist am Horizont am hellsten, der Stein fast schwarz. */
const AIR: Record<Hour, Air> = {
  tag: { zenith: [0.3, 0.4, 0.62], horizon: [1.12, 1.22, 1.38], stone: [0.02, 0.022, 0.032], wall: [0.035, 0.042, 0.06], ground: [0.025, 0.028, 0.04], sun: [2.3, 2.4, 2.55] },
  nacht: { zenith: [0.022, 0.034, 0.1], horizon: [0.05, 0.075, 0.2], stone: [0.006, 0.006, 0.011], wall: [0.005, 0.007, 0.018], ground: [0.004, 0.006, 0.014], sun: [0, 0, 0] },
  schwefel: { zenith: [0.55, 0.43, 0.19], horizon: [1.55, 1.24, 0.44], stone: [0.026, 0.022, 0.02], wall: [0.064, 0.051, 0.025], ground: [0.042, 0.034, 0.018], sun: [2.95, 2.35, 0.85] },
};
/** Oranger als die Lampen `feuer-*` und `schein-*`: Die gemalte Mauer ist bläulich, der Boden rötlich. Im Bild sieht beides gleich warm aus. */
const FIRE: V3 = [1.48, 0.76, 0.24], EMBER: V3 = [0.95, 0.33, 0.1], FLAMES: readonly V3[] = [...POSTS.map((p) => p.fire), ...HEARTHS].map(([x, y, z]): V3 => [x, y + 1.35, z]).concat([TORCH]);
/** Woher der Schein des Steins kommt: vom Fuß der beiden großen Risse */
const EMBERS: readonly V3[] = [[13, 1, -26.5], [33, 6, -28]];
const RAYS = 30;
/** Gleichmäßig verteilte Richtungen um +Z, dichter zur Mitte. Alle Ecken nehmen dieselben, so rauscht nichts. */
const FAN: readonly V3[] = Array.from({ length: RAYS }, (_, i) => { const r = Math.sqrt((i + 0.5) / RAYS), a = i * 2.39996; return [r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - r * r)]; });

export function solidOf(...parts: readonly BufferGeometry[]): Bvh {
  const out: number[] = [];
  for (const g of parts) { const p = g.attributes.position!, i = g.index!.array; for (let k = 0; k < i.length; k++) out.push(p.getX(i[k]!), p.getY(i[k]!), p.getZ(i[k]!)); }
  return buildBvh(Float64Array.from(out));
}
/** Wie nah der Strahl am Stein vorbeigeht: unter 1 trifft er ihn */
function passes(o: Vector3, d: Vector3): number {
  const p = [0, 1, 2].map((k) => (o.getComponent(k) - STONE.at[k]!) / STONE.half[k]!), v = [0, 1, 2].map((k) => d.getComponent(k) / STONE.half[k]!), dot = (a: number[], b: number[]) => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;
  const t = -dot(p, v) / dot(v, v);
  return t <= 0 ? 9 : Math.sqrt(Math.max(0, dot(p, p) - t * t * dot(v, v)));
}
type Sum = Record<Hour, [number, number, number]>;
const add = (to: [number, number, number], c: V3, k: number) => { to[0] += c[0] * k; to[1] += c[1] * k; to[2] += c[2] * k; };

/** Was die Ecke ringsum sieht */
function around(o: Vector3, n: Vector3, solid: Bvh, sum: Sum): void {
  const side = new Vector3(Math.abs(n.y) > 0.9 ? 1 : 0, Math.abs(n.y) > 0.9 ? 0 : 1, 0).cross(n).normalize(), up = n.clone().cross(side), d = new Vector3();
  for (const [a, b, c] of FAN) {
    d.set(0, 0, 0).addScaledVector(side, a).addScaledVector(up, b).addScaledVector(n, c);
    const wall = solid.hit(o.x, o.y, o.z, d.x, d.y, d.z, 60), stone = !wall && passes(o, d) < 1;
    for (const hour of HOURS) {
      const air = AIR[hour];
      if (wall) add(sum[hour], air.wall, 1 / RAYS); else if (stone) add(sum[hour], air.stone, 1 / RAYS); else if (d.y < 0) add(sum[hour], air.ground, 1 / RAYS);
      else { const k = Math.sqrt(d.y); add(sum[hour], air.horizon, (1 - k) / RAYS); add(sum[hour], air.zenith, k / RAYS); }
    }
  }
}
/** Die Sonne, weich am Rand des Steins. Nachts gibt es keine. */
function sunlight(o: Vector3, n: Vector3, solid: Bvh, sum: Sum): void {
  const d = new Vector3(...SUN), face = n.dot(d), free = face > 0 ? smooth(0.985, 1.012, passes(o, d)) : 0;
  if (free > 0 && !solid.hit(o.x, o.y, o.z, d.x, d.y, d.z, 60)) for (const hour of DAYS) add(sum[hour], AIR[hour].sun, face * free);
}
/** Sonne, Feuer und Glut */
function shine(o: Vector3, n: Vector3, solid: Bvh, sum: Sum, { ember = 1, embers = EMBERS, reach = 7, key }: Skin): void {
  const d = new Vector3();
  sunlight(o, n, solid, sum);
  const lamp = (at: V3, c: V3, power: (far: number) => number, reach: number) => {
    const far = d.set(...at).sub(o).length(), lit = clamp(n.dot(d.divideScalar(far)) * 0.85 + 0.15);
    if (far > reach || lit <= 0 || solid.hit(o.x, o.y, o.z, d.x, d.y, d.z, far - 0.5)) return;
    for (const hour of HOURS) add(sum[hour], c, lit * power(far));
  };
  for (const at of FLAMES) lamp(at, FIRE, (far) => 0.5 / (0.6 + far * far) * smooth(6, 3, far), 6);
  for (const at of embers) lamp(at, EMBER, (far) => ember * Math.exp(-far / reach), 32);
  if (key) patch(o, n, solid, sum, key);
}
/** Die helle Stelle am Himmel, mit weichem Schatten aus drei nahen Richtungen */
function patch(o: Vector3, n: Vector3, solid: Bvh, sum: Sum, key: NonNullable<Skin["key"]>): void {
  const d = new Vector3();
  for (const by of [-0.09, 0, 0.09]) { d.set(key.way[0] + by, key.way[1], key.way[2] - by).normalize(); const lit = n.dot(d); if (lit > 0 && !solid.hit(o.x, o.y, o.z, d.x, d.y, d.z, 30)) for (const hour of HOURS) add(sum[hour], key[hour], (lit * key.power(o.x, o.z)) / 3); }
}
export type Skin = { /** Rückstrahlung, linear */ albedo: V3; ember?: number; grain?: number; /** eigene Orte der Glut */ embers?: readonly V3[]; /** Nach so vielen Metern ist ihr Schein auf ein Drittel gefallen */ reach?: number; /** helle Stelle am Himmel, die Trümmern eine Lichtseite gibt */ key?: Record<Hour, V3> & { way: V3; power(x: number, z: number): number }; /** Anteil des Himmels in der Nacht, 0 bis 1 */ hush?(x: number, z: number): number };
const byte = (v: number) => Math.round(255 * Math.min(1, v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));

/** Je Himmel eine Fassung desselben Netzes mit fertigen Farben für `bild`. Abnutzung, Schmutz und Ton kommen aus der bisherigen Vertexfarbe. */
export function lightUp(g: BufferGeometry, solid: Bvh, noise: (x: number, y: number, z: number) => number, skin: Skin): Record<Hour, BufferGeometry> {
  const { albedo, grain = 0.35 } = skin, out = { tag: g, nacht: g.clone(), schwefel: g.clone() }, p = g.attributes.position!, normal = g.attributes.normal!, own = Uint8Array.from(g.attributes.color!.array), o = new Vector3(), n = new Vector3();
  for (let i = 0; i < p.count; i++) {
    const sum: Sum = { tag: [0, 0, 0], nacht: [0, 0, 0], schwefel: [0, 0, 0] }, [, wear, dirt, tone] = [0, 1, 2, 3].map((k) => own[i * 4 + k]! / 255) as [number, number, number, number];
    n.fromBufferAttribute(normal, i); o.fromBufferAttribute(p, i).addScaledVector(n, 0.03);
    around(o, n, solid, sum);
    const { key } = skin, calm = skin.hush?.(o.x, o.z) ?? 1, dim = (c: V3): [number, number, number] => [c[0] * calm, c[1] * calm, c[2] * calm];
    sum.nacht = dim(sum.nacht);
    shine(o, n, solid, sum, key ? { ...skin, key: { ...key, nacht: dim(key.nacht) } } : skin);
    const k = (1 + 0.7 * (tone * 2 - 1)) * (1 - 0.55 * dirt) * (1 + 0.6 * wear) * (1 - grain / 2 + grain * (0.6 * noise(o.x * 0.9, o.y * 0.9, o.z * 0.9) + 0.4 * noise(o.x * 3.1, o.y * 3.1, o.z * 3.1)));
    for (const hour of HOURS) out[hour].attributes.color!.array.set([...sum[hour].map((v, c) => byte(v * albedo[c]! * k)), 0], i * 4);
  }
  for (const hour of HOURS) out[hour].userData.painted = true;
  return out;
}
