// Rechnet das indirekte Licht eines Raums. Reihenfolge: ungültige Proben finden, direktes Licht, drei Abpraller mit wenigen
// Strahlen auf den Stützstellen, dann ein genauer Durchgang, der sie liest. Zusammen vier Abpraller.
import type { RoomLight } from "../../src/features/light/values.ts";
import type { LightHeader } from "../../src/render/baked/lightFile.ts";
import { buildSahBvh, createCaster } from "./bvh.ts";
import { fitKnots, type FitSystem } from "./fit.ts";
import { WIDE, type Ambient, type BakeLamp, type GatherScene, type RGB } from "./gather.ts";
import { createPool, share, type Shared } from "./pool.ts";
import { buildAtlas, finishMap, type Atlas, type Wanted } from "./atlas.ts";
import { fillProbes, probeGrid, type Grid } from "./probes.ts";
import { average, doorSpots } from "./doors.ts";
import { placeSamples, type Samples } from "./samples.ts";
import type { BakeRoom } from "./scene.ts";

export type BakeOptions = { rays: number; soft: number; cores: number; /** Welche Netze eine Karte bekommen, Vorgabe: nach dem Restfehler */ map?: "auto" | "none" | number[]; log?: (text: string) => void; /** Meldet, was gerade beginnt und wie lange es höchstens dauern darf (watch.ts) */ begin?: (what: string, seconds: number) => void };
export type LayerName = "grund" | "ruhe-nah" | "ruhe-fern";
export type Layers = Record<LayerName, Float32Array>;
/** Schaltbare Schicht: `values` je Stützstelle, `map` je Bildpunkt der Karte, `probes` je Messpunkt, dort mit allem direkten Licht. Je `WIDE` Zahlen */
export type State = { name: string; values: Float32Array; map?: Float32Array; probes: Float32Array };
export type Baked = {
  /** Lampen mit eigener Schicht. Alles andere steckt in `layers`. */
  states: State[];
  /** Je Schicht `WIDE` Zahlen je Stützstelle, siehe gather.ts */
  layers: Layers;
  /** Dasselbe je Bildpunkt der Karte */
  map?: { atlas: Atlas; layers: Layers };
  /** Je Schicht `WIDE` Zahlen je Messpunkt, `direct`: das direkte Licht der ganz gebackenen Lampen, das Figuren schon in Echtzeit haben */
  probes: { grid: Grid; layers: Layers; direct: Layers };
  /** Je Tür und Schicht, erst `layers`, dann `states`, `WIDE` Zahlen der Wand daneben, unten und oben */
  doors: LightHeader["doors"];
  samples: number; /** Anteil der Proben, die in etwas stecken */ buried: number };

/** Ab dieser Kantenlänge (m) rechnet ein Treffer sein direktes Licht selbst: Der Rand des Sonnenflecks läuft quer durch große Dreiecke. */
const COARSE = 0.25;
/**
 * Eine Karte bekommt, was mindestens so groß ist (m²), zu diesem Anteil aus großen Dreiecken besteht und dessen Proben im
 * Mittel so weit neben den Ecken liegen. Fein geteilte Netze zerfielen in viele kleine Inseln und fräßen die Karte auf.
 */
const MAP_AREA = 0.5, MAP_COARSE = 0.4, MAP_ERROR = 0.05;
const BOUNCES = 3;
/** Zeitgrenzen (s), weit über dem, was ein voll belegter Rechner braucht: für einen Rechengang auf allen Kernen, für Schritte auf einem Kern, für ein Netz der Karte */
const LONG = 1800, QUICK = 300, ONE = 60;

const linear = (hex: number): RGB => [16, 8, 0].map((s) => { const v = ((hex >> s) & 255) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }) as RGB;
const times = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];

/** Namen der schaltbaren Schichten in der Reihenfolge der Lampen */
export const stateNames = ({ lights }: Pick<RoomLight, "lights">): string[] => [...new Set(lights.flatMap((l) => (l.layer !== undefined && l.bake !== "none" ? [l.layer] : [])))];

export function bakeLamps(values: Pick<RoomLight, "lights">): BakeLamp[] {
  const names = stateNames(values);
  return values.lights.filter((l) => l.bake !== "none").map((l) => {
    const outer = ((l.angle ?? 40) * Math.PI) / 180;
    return { name: l.name, type: l.type, position: [...l.position], target: [...(l.target ?? [l.position[0], 0, l.position[2]])], color: times(linear(l.color), l.intensity * (l.bakeGain ?? 1)), range: l.range ?? 0, decay: l.decay ?? 2, cone: [Math.cos(outer), Math.cos(outer * (1 - (l.soft ?? 0.7)))], radius: l.radius ?? 0.15, full: l.bake === "full", only: l.bakedOnly === true, slot: l.layer === undefined ? 0 : names.indexOf(l.layer) + 1 };
  });
}
export const bakeAmbient = ({ ambient, baked }: RoomLight, { sky, ground, intensity } = baked?.ambient ?? ambient): Ambient => ({ sky: times(linear(sky), intensity), ground: times(linear(ground), intensity), floor: baked?.open ?? 0.25, reach: baked?.reach ?? 2.5 });

/** Lampen, von denen aus die meisten Richtungen auf Rückseiten treffen: Sie stecken in etwas und erreichen den Raum nicht. */
export function lampsInWalls({ tri }: Pick<BakeRoom, "tri">, lamps: readonly BakeLamp[]): string[] {
  const ray = createCaster(buildSahBvh(tri)), N = 64;
  return lamps.filter((l) => l.type !== "sun" && Array.from({ length: N }, (_, i) => {
    const y = 1 - (2 * i + 1) / N, r = Math.sqrt(1 - y * y), a = i * 2.399963;
    return ray.nearest(...l.position, Math.cos(a) * r, y, Math.sin(a) * r, 60) && ray.back;
  }).filter(Boolean).length > N / 2).map((l) => l.name);
}

/** `names`: die schaltbaren Schichten, `slot` einer Lampe zählt darin ab 1 */
export async function bakeRoom(room: BakeRoom, lamps: BakeLamp[], ambient: Ambient, { rays, soft, cores, map: pick = "auto", log = () => {}, begin = () => {} }: BakeOptions, names: readonly string[] = []): Promise<Baked> {
  const S = names.length, colors = 3 * (1 + S);
  let mark = performance.now();
  const step = (text: string) => { log(`${text} (${((performance.now() - mark) / 1000).toFixed(1)} s)`); mark = performance.now(); };
  begin("Proben setzen", QUICK);
  const { samples, area, edge } = placeSamples(room), n = samples.area.length, zeros = () => share(new Float32Array(n * WIDE));
  const scene: GatherScene = {
    bvh: buildSahBvh(room.tri), albedo: share(room.albedo), knots: share(room.knots), coarse: share(Uint8Array.from({ length: room.tri.length / 9 }, (_, i) => (i < room.lit && edge[i]! > COARSE ? 1 : 0))),
    direct: share(new Float32Array(room.knotCount * colors)), indirect: share(new Float32Array(room.knotCount * colors)), lamps, ambient, states: S,
  };
  const shared: Shared = { point: share(samples.point), normal: share(samples.normal), inside: share(new Float32Array(n)), a: zeros(), b: zeros(), c: zeros(), states: share(new Float32Array(n * S * WIDE)), all: share(new Float32Array(n * S * 3)), next: share(new Int32Array(1)) };
  step(`${room.tri.length / 9} Dreiecke, ${room.knotCount} Stützstellen, ${n} Proben`);
  const pool = createPool({ scene, shared }, cores);
  try {
    begin("direktes Licht", LONG);
    await pool.run({ kind: "probe", rays: 16, soft: 1, seed: 5 });
    const weight = samples.area.slice();
    let buried = 0;
    shared.inside.forEach((v, i) => { if (v > 0.5) { weight[i] = 0; buried++; } });
    const system: FitSystem = { knots: room.knotCount, at: samples.knots, share: samples.share, weight, tri: room.knots.subarray(0, room.lit * 3), area };
    await pool.run({ kind: "lit", rays: 0, soft, seed: 9 });
    // Je Schicht einzeln eingepasst, danach stehen je Stützstelle alle Schichten hintereinander.
    const light = (into: Float32Array, slot: number, from: (i: number, c: number) => number) => {
      const out = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) out[i * 3 + c] = from(i, c);
      const got = fitKnots(system, out, 3);
      for (let k = 0; k < room.knotCount; k++) for (let c = 0; c < 3; c++) into[k * colors + slot * 3 + c] = got[k * 3 + c]!;
    };
    light(scene.direct, 0, (i, c) => shared.a[i * WIDE + c]!);
    for (let s = 0; s < S; s++) light(scene.direct, s + 1, (i, c) => shared.all![(i * S + s) * 3 + c]!);
    const full = shared.b.slice(), fullStates = shared.states.slice(), sum = new Float32Array(n * WIDE);
    step("direktes Licht");
    const quick = Math.max(16, rays >> 2);
    for (let i = 0; i < BOUNCES; i++) {
      begin(`Abpraller ${i + 1}`, LONG);
      await pool.run({ kind: "gather", rays: quick, soft: 1, seed: 100 + i });
      light(scene.indirect, 0, (i, c) => shared.b[i * WIDE + c]! + shared.c[i * WIDE + c]!);
      for (let s = 0; s < S; s++) light(scene.indirect, s + 1, (i, c) => shared.states[(i * S + s) * WIDE + c]!);
    }
    step(`${BOUNCES} Abpraller mit ${quick} Strahlen`);
    begin("letzter Durchgang", LONG);
    await pool.run({ kind: "gather", rays, soft: 1, seed: 1000 });
    step(`letzter Durchgang mit ${rays} Strahlen`);
    begin("Einpassen", QUICK);
    for (let k = 0; k < sum.length; k++) sum[k] = shared.c[k]! + full[k]!;
    const fit = (from: Float32Array) => fitKnots(system, from, WIDE, [3, 4, 5]), layers = { grund: fit(shared.a), "ruhe-nah": fit(shared.b), "ruhe-fern": fit(sum) };
    for (let k = 0; k < fullStates.length; k++) fullStates[k]! += shared.states[k]!;
    const states: State[] = names.map((name, s) => ({ name, values: fit(slice(fullStates, s, S)), probes: new Float32Array() }));
    step("Einpassen");
    // Karte und Messpunkte lesen dieselben Stützstellen, die Abpraller stehen fest.
    const trace = async (at: Pick<Shared, "point" | "normal">, count = rays, bvh = scene.bvh) => {
      const m = at.point.length / 3, field = () => share(new Float32Array(m * WIDE)), own: Shared = { point: share(at.point), normal: share(at.normal), inside: share(new Float32Array(m)), a: field(), b: field(), c: field(), states: share(new Float32Array(m * S * WIDE)), next: share(new Int32Array(1)) }, crew = createPool({ scene: { ...scene, bvh }, shared: own }, cores);
      try {
        // Ein Durchgang für beides: Licht und ob der Punkt in etwas steckt.
        await crew.run({ kind: "probe", rays: count, soft: 1, seed: 1000 });
        const [grund, near, far, seen] = [own.a, own.b, own.c, own.states].map((v) => v.slice()) as [Float32Array, Float32Array, Float32Array, Float32Array];
        for (const v of [own.b, own.c, own.states]) v.fill(0);
        await crew.run({ kind: "lit", rays: 0, soft, seed: 9 });
        const direct = own.b.slice(), only = own.c.slice();
        for (let k = 0; k < seen.length; k++) seen[k]! += own.states[k]!;
        return { grund, near, far, direct, only, states: names.map((_, s) => slice(seen, s, S)), inside: own.inside };
      } finally { await crew.close(); }
    };
    const chosen = pick instanceof Array ? pick.map((receiver) => ({ receiver, worth: 1 })) : pick === "none" ? [] : coarseMeshes(room, samples, shared.a, shared.b, sum, layers, area, edge);
    const atlas = buildAtlas(room, chosen, { halved: S > 0, begin: (what) => begin(`Karte aufteilen, ${what}`, ONE) });
    let map: Baked["map"];
    if (atlas) {
      step(`Karte aufgeteilt: ${atlas.meshes.length} von ${chosen.length} Netzen, ${atlas.density.toFixed(0)} Bildpunkte je Meter`);
      begin("Licht für die Karte", LONG);
      const got = await trace(atlas.texels, Math.max(32, rays >> 1)), bad = Uint8Array.from(got.inside, (v) => (v > 0.5 ? 1 : 0)), finish = (v: Float32Array) => { begin("Karte glätten", QUICK); return finishMap(atlas, v, bad); };
      for (let k = 0; k < got.far.length; k++) got.far[k]! += got.direct[k]!;
      map = { atlas, layers: { grund: finish(got.grund), "ruhe-nah": finish(got.near), "ruhe-fern": finish(got.far) } };
      states.forEach((state, s) => { state.map = finish(got.states[s]!); });
      step(`Licht für ${atlas.texels.at.length} Bildpunkte der Karte (${atlas.meshes.map((m) => room.receivers[m.receiver]!.asset).filter((a, i, all) => all.indexOf(a) === i).join(", ")})`);
      const left = chosen.filter((c) => !atlas.meshes.some((m) => m.receiver === c.receiver)).map((c) => room.receivers[c.receiver]!);
      if (left.length) log(`ohne Karte, Werte je Ecke: ${left.map((r) => `${r.asset}/${r.node}`).join(", ")}`);
    }
    begin("Messpunkte und Türen", LONG);
    // Bewegtes soll sich nicht selbst verdunkeln: Für die Messpunkte steht nur Ruhendes im Raum.
    const { grid, point } = probeGrid(room), got = await trace({ point, normal: new Float32Array(point.length) }, rays, buildSahBvh(room.tri.subarray(0, room.lit * 9))), none = () => new Float32Array(got.direct.length);
    // Was Figuren schon in Echtzeit haben, steht getrennt.
    for (let k = 0; k < got.far.length; k++) { got.far[k]! += got.only[k]!; got.direct[k]! -= got.only[k]!; }
    const probes: Baked["probes"] = { grid, layers: { grund: got.grund, "ruhe-nah": got.near, "ruhe-fern": got.far }, direct: { grund: none(), "ruhe-nah": none(), "ruhe-fern": got.direct } };
    fillProbes(point, Uint8Array.from(got.inside, (v) => (v > 0.25 ? 1 : 0)), [...Object.values(probes.layers), got.direct, ...got.states], WIDE);
    states.forEach((state, s) => { state.probes = got.states[s]!; });
    step(`${point.length / 3} Messpunkte`);
    const wall = doorSpots(room, scene.bvh), doors: Baked["doors"] = [];
    if (wall.point.length) {
      const seen = await trace(wall);
      for (let k = 0; k < seen.far.length; k++) seen.far[k]! += seen.direct[k]!;
      const side = (spots: readonly number[]) => [seen.grund, seen.near, seen.far, ...seen.states].map((v) => average(v, spots, seen.inside));
      for (const { asset, low, high } of wall.spots) if (low.length && high.length) doors.push({ asset, low: side(low), high: side(high) });
      step(`${doors.length} Türen`);
    }
    return { layers, states, doors, ...(map ? { map } : {}), probes, samples: n, buried: buried / n };
  } finally { await pool.close(); }
}

/** Die Zahlen einer von `count` Schichten, die je Punkt hintereinander stehen */
function slice(from: Float32Array, which: number, count: number): Float32Array {
  const out = new Float32Array(from.length / count);
  for (let i = 0; i * WIDE < out.length; i++) out.set(from.subarray((i * count + which) * WIDE, (i * count + which + 1) * WIDE), i * WIDE);
  return out;
}

/** Netze, bei denen das Licht auf der Fläche deutlich anders ist als zwischen den Ecken gemittelt. Der Fehler zählt gegen die Helligkeit des Netzes. `worth`: Fehlerquadrat mal Fläche */
function coarseMeshes(room: BakeRoom, { knots, share: w, area: weight, tri }: Samples, a: Float32Array, b: Float32Array, c: Float32Array, layers: Layers, area: Float32Array, edge: Float32Array): Wanted[] {
  const of = new Int32Array(room.lit), size = new Float64Array(room.receivers.length), error = new Float64Array(size.length), light = new Float64Array(size.length), seen = new Float64Array(size.length), large = new Float64Array(size.length);
  room.receivers.forEach((r, i) => { for (let t = r.first; t < r.first + r.tris; t++) { of[t] = i; size[i]! += area[t]!; if (edge[t]! > COARSE) large[i]! += area[t]!; } });
  const all = Object.values(layers);
  weight.forEach((s, i) => {
    const r = of[tri[i]!]!, truth = a[i * WIDE + 1]! + b[i * WIDE + 1]! + c[i * WIDE + 1]!;
    if (!truth) return; // steckt in etwas
    let fitted = 0;
    for (let j = 0; j < 3; j++) for (const l of all) fitted += w[i * 3 + j]! * l[knots[i * 3 + j]! * WIDE + 1]!;
    error[r]! += s * (truth - fitted) ** 2; light[r]! += s * truth; seen[r]! += s;
  });
  const off = (i: number) => Math.sqrt(error[i]! / seen[i]!);
  return room.receivers.flatMap((r, i) => (r.instances === 1 && !r.single && !r.cut && size[i]! >= MAP_AREA && large[i]! > MAP_COARSE * size[i]! && seen[i] && off(i) > MAP_ERROR * (light[i]! / seen[i]!) ? [{ receiver: i, worth: off(i) ** 2 * size[i]! }] : []));
}
