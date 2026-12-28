// Was er bei sich trägt: der Stiel mit Maserung und Ästen, Fransen aus gedrehtem Garn an der Klemme, zwei Schlüsselringe, Knöpfe und Schild.
// Stiel und Mopp stehen im Bezug von `prop_r`: +Y läuft den Stiel hinauf, die Faust sitzt bei 0.
import type { Matrix4, Vector3 } from "three";
import { Net } from "../kit/figur/mesh.ts";
import { noise3, rng } from "../kit/figur/random.ts";
import { keyed, mix, smooth, v3, type FreshPart, type RGB } from "../kit/figur/shape.ts";
import { bibAt, skirtAt, skirtSkin, strapAt } from "./apron.ts";
import { PI, SIDES, trunk, trunkHold, type Bones, type Hold } from "./body.ts";
import { curve, ribbon, spaced } from "./folds.ts";
import { between, chainBone, CHAINS, MOP_AT } from "./kette.ts";
import { BUTTONS, DISC } from "./vest.ts";

/** Maserung an einer Stelle des Stiels, 0 dunkel bis 1 hell */
const rings = (u: number, y: number): number => smooth(0.12, 0.9, 0.5 + 0.5 * Math.sin(u * PI * 10 + 3 * noise3(Math.sin(u * PI * 2) * 0.7, y * 3.4, Math.cos(u * PI * 2) * 0.7)));
/** Stiel in den Maßen der Lieferung, von Hand gehobelt: nie ganz rund, drei Äste, oben vom Gebrauch gerundet */
const STICK = { top: 0.475, low: -0.985, radius: 0.0131 } as const, KNOTS = [[0.255, 1.1], [-0.36, 3.9], [-0.71, 5.4]] as const;
export function buildStick(paint: RGB, prop: Matrix4, bone: Bones): FreshPart {
  const net = new Net("holz", paint), rows = spaced([STICK.top + 0.0002, STICK.top, STICK.top - 0.002, STICK.top - 0.005, STICK.top - 0.009, ...Array.from({ length: 44 }, (_, i) => mix(STICK.top - 0.016, STICK.low, i / 43))]), cap = [0.05, 0.6, 0.84, 0.95, 1];
  net.grid(24, 48, (u, v) => {
    const y = rows(v), a = u * PI * 2, k = Math.round(v * 48), knot = KNOTS.reduce((s, [at, turn]) => s + 0.0007 * Math.exp(-(((y - at) / 0.012) ** 2)) * Math.max(0, Math.cos(a - turn)) ** 3, 0);
    const r = STICK.radius * (cap[k] ?? 1) * (1 + 0.012 * Math.sin(y * 7 + 1)) + 0.0004 * noise3(Math.cos(a) * 2.4, y * 9, Math.sin(a) * 2.4) + 0.00042 * Math.sin(a * 5 + 2.6 * noise3(1, y * 5, 2)) + 0.0003 * Math.sin(a * 9 + 3 * noise3(4, y * 4, 7)) + knot, x = 0.0007 * noise3(5, y * 3.2, 1), z = 0.0007 * noise3(9, y * 3.2, 4);
    return v3(x + Math.sin(a) * r, y, z + Math.cos(a) * r).applyMatrix4(prop);
  }, { closed: true, wear: (u, v) => 0.6 * smooth(0.06, 0, v) + /* blank gegriffen, wo die Fäuste sitzen */ 0.42 * Math.exp(-(((rows(v) - 0.02) / 0.13) ** 2)) + 0.24 * Math.exp(-(((rows(v) + 0.36) / 0.12) ** 2)) + 0.3 * rings(u, rows(v)) + 0.3 });
  // Jahresringe auch im Ton. Die feine Maserung ist das Korn des Stoffs, der Länge nach gestreckt
  for (let k = 0; k < net.count; k++) { const u = (k % 25) / 24, y = rows(Math.floor(k / 25) / 48), tone = mix(0.7, 1.25, rings(u, y)); for (let c = 0; c < 3; c++) net.color[k * 3 + c]! *= tone; net.uv[k * 2]! *= 1.7; net.uv[k * 2 + 1]! *= 0.045; }
  return net.part([], () => [[bone("prop_r"), 1]]);
}

/** Abstand vom Stiel, so weit unter der Klemme: gebunden, dann fällt das schwere Garn im Bogen über den Rand und hängt gerade hinunter */
const bulge = keyed([[-0.01, 0.017], [0.012, 0.032], [0.04, 0.0505], [0.08, 0.061], [0.13, 0.0655], [0.2, 0.0662], [0.31, 0.061]]);
/** Lagen von außen nach innen: Abstand, Abstand am Boden, Länge in Metern, Zahl der Schlingen */
const LAYERS = [[1, 1, 0.244, 16], [0.8, 0.94, 0.236, 11], [0.5, 0.92, 0.226, 6]] as const;
/** Das Garn biegt sich wie eine Schnur, nicht wie ein Scharnier: Jeder Punkt wechselt über ein ganzes Glied hinweg vom einen Gelenk zum nächsten.
 *  Bis zu vier Gelenke: zwei Nachbarketten, je zwei Glieder. Oben hält die Klemme. */
function yarnWeights(angle: number, down: number): [name: string, weight: number][] {
  const { count, down: at } = CHAINS, turn = (((angle / (2 * PI)) * count) % count + count) % count, first = Math.floor(turn), side = between(0, 1, turn - first), held = between(at[0] - 0.012, at[0] + 0.012, down), chains = [[first, 1 - side], [(first + 1) % count, side]] as const;
  if (held < 1) return [["prop_r", 1 - held], ...chains.map(([c, w]): [string, number] => [chainBone(c, 0), held * w])];
  const middle = (at[1] + at[2]) / 2, low = down > middle ? 1 : 0, w = low ? between(middle, at[2] + 0.07, down) : between(2 * at[1] - middle, middle, down);
  return chains.flatMap(([c, k]): [string, number][] => [[chainBone(c, low), k * (1 - w)], [chainBone(c, low + 1), k * w]]);
}
/** Auf der Seite, auf der beim Stehen der Schuh ist, sind die Schnüre kürzer und liegen enger am Stiel: 1 mitten vor dem Schuh, 0 ringsum */
const SHOE = { turn: PI * 0.98, wide: 1.6, short: 0.088, slim: 0.24 } as const;
const beside = (turn: number): number => between(SHOE.wide, SHOE.wide * 0.4, Math.abs(Math.atan2(Math.sin(turn - SHOE.turn), Math.cos(turn - SHOE.turn))));
/** Dicke Baumwollschnüre statt Borsten: Jede läuft hinunter, kehrt in einer Schlinge um und wieder hinauf in die Klemme. Die Lagen treffen
 *  sich nach unten: Innere lägen sonst unter dem Boden, wenn der Mopp aufliegt. Gewichte je Punkt nach seinem Winkel, wie die Ketten sie tragen. */
export function buildYarn(paint: RGB, prop: Matrix4, bone: Bones): FreshPart {
  const net = new Net("mopp-fransen", paint), random = rng(1902), owner: [turn: number, down: number][] = [], TOP = -0.006, ROUND = 5;
  LAYERS.forEach(([layer, low, long, count], l) => {
    for (let i = 0; i < count; i++) {
      const middle = ((i + 0.5 * l + 0.7 * (random() - 0.5)) / count) * 2 * PI, half = (PI / count) * (0.42 + 0.22 * random()), leg = long - random() ** 1.6 * 0.024 - SHOE.short * beside(middle), sway = random() * 6.3, wide = 0.09 + random() * 0.13, thick = 0.0049 + random() * 0.0009, shade = 0.8 + random() * 0.32, base = net.count;
      // Schenkel, Schlinge, Schenkel: In der Schlinge stehen die Ringe dicht
      const bend = 0.0045 + half * bulge(leg) * 0.86, arc = PI * bend, all = 2 * leg + arc, rows = [0, 0.014, 0.036, ...Array.from({ length: 9 }, (_, k) => mix(0.058, leg - 0.012, k / 8))].map((d) => d / all), turnOver = Array.from({ length: 6 }, (_, k) => (leg + (arc * k) / 5) / all), STEPS = rows.length * 2 + turnOver.length - 1, at = spaced([...rows, ...turnOver, ...rows.map((d) => 1 - d).reverse()]);
      const place = (t: number): [turn: number, down: number] => {
        const d = at(t) * all, under = d > leg && d < leg + arc ? (d - leg) / bend : d <= leg ? 0 : PI, down = TOP + (under > 0 && under < PI ? leg + bend * Math.sin(under) : Math.min(d, all - d)), open = Math.cos(under) * mix(1.12, 0.86, between(0.12, 0.23, down));
        return [middle - half * open + (Math.sin(sway + down * 19 + 1.3 * smooth(0.3, 0.7, t)) + 0.3 * Math.sin(sway * 3 + down * 47)) * wide * between(0.02, 0.15, down), down];
      };
      net.tube(STEPS, ROUND, (t) => { const [turn, down] = place(t), r = bulge(down) * mix(mix(1, layer, between(0, 0.04, down)), low, between(0.05, 0.13, down)) * (1 - SHOE.slim * beside(middle) * between(0.03, 0.1, down)) + 0.0026 * Math.sin(sway * 2 + down * 31 + 2.2 * smooth(0.3, 0.7, t)) * between(0.03, 0.1, down); return v3(Math.cos(turn) * r, MOP_AT.clamp - down, Math.sin(turn) * r).applyMatrix4(prop); },
        (t) => thick * mix(0.72, 1, smooth(0, 0.1, Math.min(t, 1 - t))) * (1 + 0.05 * Math.sin(sway + t * 40) + 0.16 * smooth(0.3, 0.5, Math.min(t, 1 - t))), { length: all, id: random(), up: v3(0.3, 0.1, 1).normalize() });
      for (let k = base; k < net.count; k++) {
        const ring = Math.floor((k - base) / (ROUND + 1)) / STEPS, around = ((k - base) % (ROUND + 1)) / ROUND, held = place(ring), along = at(ring) * all;
        owner.push(held);
        // Gedreht: Die Fäden laufen schräg um die Schnur. Unten ist sie vom Wischen grauer.
        net.uv[k * 2] = along * 0.77 + around * 2 * PI * thick * 0.64; net.uv[k * 2 + 1] = around * 2 * PI * thick * 0.77 - along * 0.64;
        for (let c = 0; c < 3; c++) net.color[k * 3 + c]! *= shade * mix(1, 0.72, between(0.08, 0.23, held[1]));
      }
    }
  });
  return net.part([], (_, k) => yarnWeights(owner[k]![0], owner[k]![1]).map(([name, w]) => [bone(name), w] as const));
}

/** Umlaufende Form um eine Achse: Knöpfe und Nieten */
function disc(net: Net, at: Vector3, n: Vector3, r: number, high: number, holes = false): void {
  const x = v3(0, 1, 0).cross(n).normalize(), y = n.clone().cross(x), dent = (a: number, k: number) => (holes ? 0.55 * Math.exp(-(((k - 0.3) / 0.13) ** 2)) * Math.max(0, Math.cos(a * 4)) ** 2 : 0);
  net.grid(holes ? 16 : 10, 6, (u, v) => { const a = u * PI * 2, k = DISC.wide(v); return at.clone().addScaledVector(x, Math.cos(a) * k * r).addScaledVector(y, Math.sin(a) * k * r).addScaledVector(n, (DISC.high(v) - dent(a, k)) * high); }, { closed: true, wear: (_, v) => 0.6 * smooth(0.5, 0.15, Math.abs(v - 0.3)) });
}
/** Schlüssel: Reide als Ring, Halm mit Bund, Bart mit Einschnitten. Liegt in der Ebene von `across` und `down`. */
type KeyLook = { long: number; bow: number; teeth: readonly number[]; shape: "ring" | "klee" | "oval" };
function key(net: Net, from: Vector3, down: Vector3, across: Vector3, { long, bow, teeth, shape }: KeyLook): void {
  const n = across.clone().cross(down).normalize(), put = (a: number, d: number, z = 0) => from.clone().addScaledVector(across, a).addScaledVector(down, d).addScaledVector(n, z), centre = bow * 0.72;
  const around = (t: number): Vector3 => { const a = t * PI * 2, r = shape === "klee" ? bow * (0.8 + 0.24 * Math.abs(Math.cos(a * 1.5))) : bow, wide = shape === "oval" ? 1.3 : 1; return put(Math.sin(a) * r * wide, centre - Math.cos(a) * r * (shape === "oval" ? 0.82 : 1)); };
  net.tube(20, 6, (t) => around(t % 1), () => 0.00165, { length: bow * 6, up: n });
  const stem = centre + bow * 0.92, r = keyed([[0, 0.0019], [0.05, 0.0031], [0.1, 0.0031], [0.14, 0.002], [0.2, 0.0027], [0.25, 0.0019], [0.94, 0.0018], [0.97, 0.0024], [1, 0.0007]]);
  net.tube(16, 7, (t) => put(0, mix(stem, stem + long, t)), (t) => r(t), { length: long, up: n });
  // Bart: Zähne verschiedener Länge an einem Steg
  const block = (a0: number, a1: number, d0: number, d1: number, z: number) => { const c = [put(a0, d0, z), put(a1, d0, z), put(a1, d1, z), put(a0, d1, z), put(a0, d0, -z), put(a1, d0, -z), put(a1, d1, -z), put(a0, d1, -z)] as const; for (const [i, j, k, l] of [[0, 1, 2, 3], [5, 4, 7, 6], [1, 5, 6, 2], [4, 0, 3, 7], [3, 2, 6, 7], [4, 5, 1, 0]] as const) net.grid(1, 1, (u, v) => (v < 0.5 ? (u < 0.5 ? c[i] : c[j]) : u < 0.5 ? c[l] : c[k]).clone()); };
  const end = stem + long * 0.93, step = 0.0036; teeth.forEach((w, i) => block(0.001, w, end - (i + 1) * step + 0.0007, end - i * step, 0.0011)); block(0.0008, 0.0042, end - teeth.length * step, end, 0.0009);
}
type Bunch = { at: Vector3; down: Vector3; across: Vector3; radius: number; keys: readonly (KeyLook & { lean: number; slip: number })[] };
function bunch(ring: Net, keys: Net, { at, down, across, radius, keys: list }: Bunch): void {
  const n = across.clone().cross(down).normalize(), point = (a: number, r = radius) => at.clone().addScaledVector(across, Math.sin(a) * r).addScaledVector(down, Math.cos(a) * r);
  ring.tube(28, 6, (t) => point(t * PI * 2), () => 0.0014, { length: 0.08, up: n });
  list.forEach((k, i) => { const d = down.clone().multiplyScalar(Math.cos(k.lean)).addScaledVector(across, Math.sin(k.lean)).normalize(), a = across.clone().addScaledVector(d, -across.dot(d)).normalize().addScaledVector(n, i % 2 ? 0.32 : -0.24).normalize(); key(keys, point(k.slip).addScaledVector(n, (i - (list.length - 1) / 2) * 0.0036).addScaledVector(d, -k.bow * 0.3), d, a.addScaledVector(d, -a.dot(d)).normalize(), k); });
}
/** Der Bund mit den hellen Schlüsseln hängt vorn an einer Schlaufe des Bandes, der eiserne hinter der Schürze an der Hüfte. */
const GOLD: Bunch["keys"] = [{ lean: -0.3, slip: -0.5, long: 0.036, bow: 0.0074, teeth: [0.0095, 0.0066], shape: "ring" }, { lean: 0.03, slip: 0, long: 0.043, bow: 0.0082, teeth: [0.0102, 0.0064, 0.0102], shape: "klee" }, { lean: 0.34, slip: 0.5, long: 0.033, bow: 0.0072, teeth: [0.0068, 0.0094], shape: "oval" }];
const IRON: Bunch["keys"] = [{ lean: -0.16, slip: -0.35, long: 0.04, bow: 0.0072, teeth: [0.0098, 0.0098], shape: "oval" }, { lean: 0.1, slip: 0.05, long: 0.046, bow: 0.0076, teeth: [0.0104, 0.006, 0.0088], shape: "ring" }, { lean: 0.3, slip: 0.45, long: 0.034, bow: 0.0068, teeth: [0.008, 0.0062], shape: "ring" }];
export function buildSmall(paint: { gold: RGB; iron: RGB; brass: RGB; wood: RGB; cloth: RGB; card: RGB }, bone: Bones): FreshPart[] {
  const shine = new Net("schluessel", paint.gold), iron = new Net("eisen", paint.iron), brass = new Net("messing", paint.brass), wood = new Net("knoepfe", paint.wood), loop = new Net("schlaufe", paint.cloth), card = new Net("plakette", paint.card), sets: [Net, number, Hold][] = [];
  const hang = skirtSkin(bone), rest = (p: Vector3): Hold => trunkHold(bone, p), fix = (net: Net, hold: Hold) => { sets.push([net, net.count, hold]); };
  // Vorn: Schlaufe, Ring und drei Schlüssel bewegen sich als Ganzes mit dem Schoß
  const turn = 0.66, high = 1.022, at = skirtAt(turn, high, 0.0075), spot = skirtAt(turn, 0.985), front = hang(spot, 0), down = skirtAt(turn, 0.94, 0.012).sub(at).normalize(), across = skirtAt(turn + 0.05, high).sub(skirtAt(turn - 0.05, high)).normalize();
  ribbon(loop, curve([[0, 0.052, 0.004], [0, 0.03, 0.0065], [0, 0.0135, 0.0045], [0, 0.0125, -0.0005], [0, 0.03, -0.001]].map(([, y, z]) => { const p = skirtAt(turn, high + y!, 0.0045 + z!); return [p.x, p.y, p.z] as const; })), () => v3(Math.sin(turn), 0, Math.cos(turn)), { steps: 16, across: 4, width: () => 0.0125, thick: 0.0016, stitched: 0.0024 });
  bunch(brass, shine, { at, down, across, radius: 0.0132, keys: GOLD }); fix(shine, front); fix(brass, front); fix(loop, front);
  const side = 1.83, hip = v3(Math.sin(side) * 0.1195, 1.012, Math.cos(side) * 0.112 - 0.004), pelvis: Hold = [[bone("hips"), 1]];
  bunch(iron, iron, { at: hip, down: v3(0.03, -1, 0).normalize(), across: v3(Math.cos(side), 0, -Math.sin(side)), radius: 0.0138, keys: IRON }); iron.tube(12, 5, (t) => v3(hip.x - 0.004, hip.y + 0.012 + 0.052 * t, hip.z), () => 0.0015); fix(iron, pelvis);
  // Knöpfe: Holz an den Trägern und an der Weste, Messing nur als Ring
  for (const s of SIDES) { const p = strapAt(s, 0.035, 0.0004), n = strapAt(s, 0.035, 0.01).sub(p).normalize(); disc(wood, p, n, 0.0072, 0.0034, true); }
  for (const y of BUTTONS.slice(0, 1)) { const p = trunk(0.004, y, 0.002), n = trunk(0.004, y, 0.01).sub(p).normalize(); disc(wood, p, n, 0.0048, 0.0026, true); }
  for (const y of [1.316, 1.268, 1.222]) { const p = trunk(-0.012, y, -0.0018), n = trunk(-0.012, y, 0.006).sub(p).normalize(); disc(wood, p, n, 0.0036, 0.002, true); }
  // Namensschild auf dem Latz: Messingrahmen, darin die Tafel
  const tag = (u: number, v: number, lift: number, grow = 0) => bibAt(-0.0215 + (u - 0.5) * (0.0235 + grow), 1.1915 - (v - 0.5) * (0.0125 + grow), 0.0014 + lift);
  card.cloth(8, 5, (u, v) => tag(u, v, 0.0012), { thick: 0.0012, open: "ous" });
  const outline = (t: number): Vector3 => { const a = t * 4, k = Math.floor(a) % 4, s = a - Math.floor(a), [u, v] = [[s, 0], [1, s], [1 - s, 1], [0, 1 - s]][k]!; return tag(u!, v!, 0.0013, 0.0016); };
  const base = brass.count; brass.tube(32, 5, outline, () => 0.0011, { length: 0.07, up: v3(0.1, 0.2, 1) });
  const parts = [shine, iron, loop].map((net) => net.part([], () => sets.find(([n]) => n === net)![2]));
  return [...parts, brass.part([], (p, k) => (k < base ? front : rest(p))), wood.part([], rest), card.part([], rest)];
}
