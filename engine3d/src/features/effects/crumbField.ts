// Rechnung zum Staub beim Auflösen (FA-E-91), ohne Grafik: wie viele Flocken es gibt, wo sie sich lösen und wo sie zu einer Zeit sind.
// Jede kennt ihren Platz auf der Oberfläche und den Stand, bei dem die Front ihn erreicht. Danach fällt sie nach geschlossener Formel.
// Dieselbe Formel steht als Programm in crumbs.ts (`crumbNode`).
import { MathUtils, Vector3, type Mesh, type Object3D, type SkinnedMesh } from "three/webgpu";
import { levelAt, wayOf } from "../../materials/dissolveState.ts";
import type { DustBody } from "../../world/dissolves.ts";
import type { DissolveStuff } from "../../world/dissolveSchema.ts";

export type Dust = DissolveStuff["dust"];
export type Seed = readonly [number, number, number, number];
/** So viele Flocken hat ein Raum höchstens, mal Anteil der Teilchen je Qualitätsstufe */
export const MOST = 12000;
/** So flach ist eine Flocke, wenn sie die Kante zeigt */
export const FLAT = 0.35;
/** Streuung bis zum Boden (m) nach der Kante eines Quadrats mit der Fläche des Ziels. Ab 2,25 m² (jede Figur) gilt der volle Wert, an einer Hand sind es wenige Zentimeter. */
const SPREAD = { most: 0.3, share: 0.2 };
export const spreadOf = (area: number): number => Math.min(SPREAD.most, SPREAD.share * Math.sqrt(area));
/** Eine Flocke rutscht erst (`slow`, s), dann fällt sie mit einem Anteil des Endtempos (`pace`). Bis sie liegt, streut sie halb so weit wie ganz nach `half` Sekunden. */
export const FALL = { slow: [0.12, 0.47], pace: [0.55, 1.25], half: 0.5 } as const;
/** Am Boden bleibt sie so lange liegen, dann vergeht sie. `rise`: So schnell ist sie nach der Geburt da (s). */
export const LIFE = { rise: 0.08, lie: [2, 6], fade: 3 } as const;

/** Ein Netz einer Auflösung und seine Dreiecke, die Flächen fortlaufend summiert */
type Patch = { mesh: Mesh; arm: boolean; toRest: DustBody["parts"][number]["toRest"]; /** Je Dreieck die Summe bis dahin (m²) */ sums: Float64Array };
export type Surface<B extends Pick<DustBody, "parts"> = DustBody> = { body: B; patches: Patch[]; /** m² */ area: number };
/** Platz einer Flocke: Dreieck, Lage darin und Stand, bei dem die Front kommt */
export type Spot = { mesh: Mesh; corners: readonly [number, number, number]; weights: readonly [number, number, number]; level: number };

/** Leuchtendes und Glas geben keinen Staub */
const dusty = ({ material }: Mesh): boolean => !/^mat:(leuchten|glas)|^(leuchten|glas)/.test((material as { name: string }).name);
const a = new Vector3(), b = new Vector3(), c = new Vector3(), corner = (mesh: Mesh, i: number): number => mesh.geometry.index?.getX(i) ?? i;

export function surfaceOf<B extends Pick<DustBody, "parts" | "lost">>(body: B): Surface<B> {
  let area = 0;
  const patches = body.parts.filter(({ mesh }) => dusty(mesh)).map(({ mesh, arm, toRest }) => {
    const { index, attributes: { position } } = mesh.geometry, sums = new Float64Array(Math.floor((index?.count ?? position!.count) / 3)), read = (i: number, to: Vector3) => to.fromBufferAttribute(position!, corner(mesh, i)).applyMatrix4(toRest);
    for (let i = 0; i < sums.length; i++) {
      if (body.lost?.(mesh, corner(mesh, 3 * i))) { sums[i] = area; continue; }
      read(3 * i, a); read(3 * i + 1, b); read(3 * i + 2, c);
      sums[i] = area += b.sub(a).cross(c.sub(a)).length() / 2;
    }
    return { mesh, arm, toRest, sums };
  });
  return { body, patches, area };
}

/** Anzahl je Eintrag. Reicht der Vorrat des Raums nicht, werden alle im selben Verhältnis dünner. */
export function shareOut(wanted: readonly number[], amount: number): number[] {
  const total = wanted.reduce((sum, n) => sum + n * amount, 0), scale = Math.min(1, (MOST * amount) / Math.max(1, total));
  return wanted.map((n) => Math.floor(n * amount * scale));
}

const firstAbove = (sums: Float64Array, at: number): number => {
  let low = 0, high = sums.length - 1;
  while (low < high) { const mid = (low + high) >> 1; if (sums[mid]! < at) low = mid + 1; else high = mid; }
  return low;
};
/** Plätze nach Fläche verteilt. `levelOf` sagt, wann der Platz an der Reihe ist, aus seinem Ort in Ruhe. */
export function spotsOn({ patches, area }: Pick<Surface, "patches" | "area">, count: number, random: () => number, levelOf: (at: Vector3, arm: boolean) => number): Spot[] {
  const used = patches.filter(({ sums }) => sums.length);
  if (!used.length || area <= 0) return [];
  return Array.from({ length: count }, (): Spot => {
    const at = random() * area, { mesh, arm, toRest, sums } = used.find((p) => p.sums.at(-1)! >= at) ?? used.at(-1)!, i = 3 * firstAbove(sums, at);
    // Gleichmäßig im Dreieck, auch in einem großen
    const s = Math.sqrt(random()), t = random(), weights = [1 - s, s * (1 - t), s * t] as const, corners = [corner(mesh, i), corner(mesh, i + 1), corner(mesh, i + 2)] as const;
    a.set(0, 0, 0);
    corners.forEach((v, k) => a.addScaledVector(b.fromBufferAttribute(mesh.geometry.attributes.position!, v), weights[k]!));
    return { mesh, corners, weights, level: levelOf(a.applyMatrix4(toRest), arm) };
  });
}
/** Dasselbe in der Reihenfolge, in der die Front sie erreicht */
export function scatter(surface: Surface, count: number, random: () => number): Spot[] {
  const { run } = surface.body, levelOf = (at: Vector3, arm: boolean) => MathUtils.clamp(levelAt(run, wayOf(run, at, arm) + (random() * 1.6 - 0.8) * run.look.edge.ragged), 1e-6, 1);
  return spotsOn(surface, count, random, levelOf).sort((x, y) => x.level - y.level);
}
/** Diese Fassung eines Netzes hängt am Netz der Figur, das je nach Aussehen fehlt. */
export const worn = ({ mesh }: Spot, root: Object3D): boolean => { for (let o: Object3D | null = mesh; o && o !== root; o = o.parent) if (!o.visible) return false; return true; };
/** Wo der Platz jetzt in der Welt ist, bei Figuren mit der Haltung dieses Bildes */
export function placeOf({ mesh, corners, weights }: Spot, out: Vector3): Vector3 {
  out.set(0, 0, 0);
  for (let k = 0; k < 3; k++) out.addScaledVector((mesh as SkinnedMesh).getVertexPosition(corners[k]!, b), weights[k]!);
  return out.applyMatrix4(mesh.matrixWorld);
}

const within = ([from, to]: readonly [number, number], x: number): number => from + (to - from) * x, part = (x: number, m: number): number => (x * m) % 1;
/** Fall einer Flocke aus der Höhe `high` über dem Boden: Endtempo, Zeit des Rutschens und Zeit bis zum Boden */
const fallOf = (seed: Seed, dust: Dust, high: number) => { const slow = within(FALL.slow, seed[0]), pace = dust.fall * within(FALL.pace, seed[1]); return { slow, pace, land: high / pace + slow }; };
/** Wie die Flocken eines Körpers fallen: Stoff, Boden und Streuung (m) */
export type Fall<T> = { dust: Dust; floor: T; spread: number };
/** Ort `age` Sekunden nach der Geburt bei `from`. Unter den Boden fällt keine. */
export function crumbAt(from: readonly [number, number, number], seed: Seed, { dust, floor, spread }: Fall<number>, age: number): [number, number, number] {
  const high = Math.max(0, from[1] - floor), { slow, pace, land } = fallOf(seed, dust, high), t = Math.max(0, age), flown = Math.min(t, land);
  const dropped = pace * (t - slow * (1 - Math.exp(-t / slow))), out = spread * within([0.1, 1], seed[3]) * (flown / (flown + FALL.half)), turn = seed[2] * 2 * Math.PI;
  return [from[0] + Math.cos(turn) * out + flown * dust.wind[0], from[1] - Math.min(dropped, high), from[2] + Math.sin(turn) * out + flown * dust.wind[1]];
}
/** Deckung: 0 vor der Geburt und wenn sie vergangen ist */
export function coverAt(high: number, seed: Seed, dust: Dust, age: number): number {
  const gone = fallOf(seed, dust, Math.max(0, high)).land + within(LIFE.lie, part(seed[3], 13));
  return MathUtils.clamp(age / LIFE.rise, 0, 1) * MathUtils.clamp(1 - (age - gone) / LIFE.fade, 0, 1);
}
/** So lange lebt höchstens, was aus dieser Höhe fällt (s) */
export const longest = (high: number, dust: Dust): number => Math.max(0, high) / (dust.fall * FALL.pace[0]) + FALL.slow[1] + LIFE.lie[1] + LIFE.fade;
