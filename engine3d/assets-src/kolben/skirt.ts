// Glockenrock an acht Schwungketten, darüber der geraffte Überrock und hinten die Turnüre. Alle drei teilen sich die
// Gewichte je Winkel und Zeile, deshalb schwingen sie gemeinsam und schneiden sich nicht.
import { Vector3 } from "three";
import type { Kit } from "../kit/index.ts";
import type { Rig, SkinnedPart, Weights } from "../kit/rig.ts";
import type { V3 } from "../kit/solid.ts";
import { at, rowOf, SKIRT, u, Y } from "./measures.ts";

const RAD = Math.PI / 180, TOP = 416;
export type SkirtAt = (angle: number, row: number, out?: number, folds?: number) => V3;
/** Ort auf dem Rock in Einheiten: Winkel um Y und Zeile. Breite und Tiefe folgen Vorder- und Seitenansicht. */
export function skirtAt(kit: Kit): SkirtAt {
  const { curve1 } = kit.sdf, side = curve1([[416, 22], [445, 28], [471, 35], [500, 41.5], [533, 50], [591, 64], [640, 77], [690, 91]]);
  const front = curve1([[416, 17.5], [440, 20.5], [470, 27.5], [510, 38], [560, 43], [600, 48], [650, 55], [690, 62]]), back = curve1([[416, 17], [440, 24], [470, 36], [510, 49], [600, 64], [650, 71], [690, 77]]);
  return (angle, row, out = 0, folds = 1) => {
    const a = angle * RAD, s = Math.sin(a), c = Math.cos(a), n = 2.15, r = 1 / ((Math.abs(s) / side(row)) ** n + (Math.abs(c) / (c > 0 ? front(row) : back(row))) ** n) ** (1 / n);
    // Orgelfalten: am Bund glatt, zum Saum tief, hinten mehr als vorn. Leicht ungleich, damit es kein Zahnrad wird
    const deep = Math.max(0, (row - 445) / 245) ** 1.15 * (3.1 - 1.1 * c), wave = Math.cos(a * 15 + 0.9 * Math.sin(a * 2 + 0.4)), fold = folds * deep * (wave * (1 + 0.25 * wave) + 0.4 * Math.cos(a * 7 + 1.3));
    return at(s * (r + fold + out), row, c * (r + fold + out));
  };
}

export function addSkirtChains(kit: Kit, rig: Rig): void {
  const place = skirtAt(kit);
  SKIRT.angles.forEach((angle, n) => rig.chain(`skirt_${n}`, "hips", SKIRT.rows.map((row) => place(angle, row, 0, 0)), 0.09));
}

/** Gewichte im Rock: zwischen zwei Ketten und zwei Gelenken linear, oben an Hüfte und Taille. */
export function skirtSkin(rig: Rig, angle: number, row: number): Weights {
  const rows = SKIRT.rows, middle = (k: number) => (rows[k] + rows[k + 1]) / 2, out: Weights = {}, add = (bone: string, w: number) => { if (w > 0) out[bone] = (out[bone] ?? 0) + w; };
  if (row < 476) return rig.weigh("spine", new Vector3(0, Y(row), 0));
  const f = ((((angle - 22.5) / 45) % 8) + 8) % 8, n = Math.floor(f), s = f - n;
  let k = 0;
  while (k < 2 && row > middle(k)) k++;
  const from = k ? middle(k - 1) : 476, t = Math.min(1, Math.max(0, (row - from) / (middle(k) - from)));
  for (const [chain, w] of [[n, 1 - s], [(n + 1) % 8, s]] as const) { add(k ? `skirt_${chain}_${k - 1}` : "hips", w * (1 - t)); add(`skirt_${chain}_${k}`, w * t); }
  return out;
}
/** Dasselbe für einen Punkt im Raum, für Turnüre und Kleinteile. */
export const skirtSkinAt = (rig: Rig) => (p: V3 | Vector3): Weights => { const [x, y, z] = p instanceof Vector3 ? [p.x, p.y, p.z] : p; return skirtSkin(rig, Math.atan2(x, z) / RAD, rowOf(y)); };

export function skirt(kit: Kit, rig: Rig): SkinnedPart[] {
  const parts: SkinnedPart[] = [], place = skirtAt(kit), { curve1 } = kit.sdf;
  const add = (cloth: ReturnType<Kit["cloth"]>, outer: "figur" | "figur-hell", inner: "figur" | "figur-hell" = "figur-hell") => { const [a, b] = rig.sew(cloth); parts.push([a, outer], [b, inner]); };
  const ring = (rows: readonly number[], n: number, thick: number, out: (row: number) => number, outer: "figur" | "figur-hell", folds = 1) => {
    const from = rows[0], to = rows[rows.length - 1];
    // Der Saum hängt vorn etwas tiefer, wie die runde Kante im Original
    const sag = (angle: number, row: number) => row + Math.max(0, (row - 600) / 90) * 4 * Math.abs(Math.cos(angle * RAD));
    add(kit.cloth({ u: n, v: rows.map((r) => (r - from) / (to - from)), closed: true, thick, at: (t, v) => { const row = from + v * (to - from); return place(t * 360, sag(t * 360, row), out(row), folds); }, skin: (t, v) => skirtSkin(rig, t * 360, from + v * (to - from)) }), outer);
  };
  ring([TOP, 440, 466, 492, 516, 540, 562, 584, 606, 627, 647, 666], 64, 0.005, () => 0, "figur");
  // Saumband mit Paspel darüber
  ring([662, 674, 686.5], 64, 0.0062, () => 0.9, "figur-hell");
  ring([658.5, 662.5], 64, 0.008, () => 0.8, "figur");

  // Überrock: vorn rund wie eine Schürze, an den Seiten hochgerafft, die Zipfel verschwinden unter der Turnüre
  const edge = curve1([[0, 574], [45, 570], [80, 552], [110, 520], [140, 492]]), half = 136, across = Array.from({ length: 37 }, (_, i) => i / 36);
  const apron = (angle: number, v: number, out = 0): V3 => {
    const row = TOP + 2 + v * (edge(Math.abs(angle)) - TOP - 2), side = Math.abs(angle) / half;
    // Zugfalten hängen von den Raffpunkten hinten in Bögen nach vorn durch
    const wave = Math.sin((((row - 412) / 160) * (1.9 + side * 1.7) - 0.1) * Math.PI * 2 + 0.5 * Math.sin(angle * RAD * 2.5)), swag = Math.sign(wave) * Math.abs(wave) ** 0.75, depth = 3 * Math.min(1, v * 2.6) * (0.85 + 0.3 * side) * (1 - 0.35 * v), pleat = 1.1 * Math.cos(angle * RAD * 17) * Math.max(0, 1 - v * 2.2);
    return place(angle, row, 2.9 + swag * depth + pleat + 1.6 * v + out, 0.25);
  };
  const apronSkin = (angle: number, v: number) => skirtSkin(rig, angle, TOP + 2 + v * (edge(Math.abs(angle)) - TOP - 2));
  // Die Innenseite liegt auf dem Rock und fehlt deshalb
  parts.push([rig.sew(kit.cloth({ u: across, v: 16, thick: 0.0045, at: (t, v) => apron((t * 2 - 1) * half, v), skin: (t, v) => apronSkin((t * 2 - 1) * half, v) }))[0], "figur"]);
  // Borte an der Kante, leicht gekräuselt
  add(kit.cloth({ u: 72, v: 1, thick: 0.004, at: (t, v) => { const angle = (t * 2 - 1) * half, p = apron(angle, 0.965, 1.6 + v * 1.6 + v * 1.2 * Math.sin(t * 72 * Math.PI * 0.5)); return [p[0], p[1] - u(7.5) * v, p[2]]; }, skin: (t) => apronSkin((t * 2 - 1) * half, 0.98) }), "figur-hell");

  // Rockbund
  add(kit.cloth({ u: 34, v: [0, 0.5, 1], closed: true, thick: 0.005, at: (t, v) => place(t * 360, 409 + v * 15, 1.6 + Math.sin(v * Math.PI) * 0.9 + (v < 0.01 ? 0.4 : 0), 0), skin: (_, v) => rig.weigh("spine", new Vector3(0, Y(409 + v * 15), 0)) }), "figur-hell");
  return parts;
}

/** Turnüre: drei Lagen Stoff übereinander, oben und unten gerafft, dazwischen gebauscht. Die Ränder stecken im Überrock. */
const POUFS = [{ rows: [419, 466], out: 27, half: 58, count: 17 }, { rows: [454, 510], out: 29, half: 66, count: 21 }, { rows: [497, 549], out: 23, half: 72, count: 25 }] as const;
export function bustle(kit: Kit, rig: Rig): SkinnedPart[] {
  const place = skirtAt(kit), { curve1 } = kit.sdf, round = curve1([[0, 0.12], [0.1, 0.55], [0.3, 0.93], [0.55, 1], [0.8, 0.86], [0.94, 0.5], [1, 0.12]]);
  return POUFS.map(({ rows: [from, to], out, half, count }, i): SkinnedPart => {
    const angleOf = (t: number) => 180 + (0.5 - t) * -2 * half;
    const cloth = kit.cloth({
      u: Array.from({ length: 45 }, (_, k) => k / 44), v: [0, 0.07, 0.17, 0.3, 0.45, 0.6, 0.75, 0.88, 1], thick: 0.003,
      at: (t, v) => {
        const angle = angleOf(t), side = Math.min(1, Math.abs(angle - 180) / half), wide = Math.max(0, 1 - side ** 2.6), row = from + v * (to - from);
        // Raffalten: am Rand scharf, im Bausch weich, ungleich breit. Die Mitte hängt etwas durch
        const w = (t - 0.5) * count, crease = Math.abs(Math.sin(w * 1.45 + 0.7 * Math.sin(w * 0.8 + i * 2))) ** 0.8 - 0.55, deep = 3.1 - 1.7 * Math.sin(Math.PI * v);
        return place(angle, row + 5 * wide * v - 3 * side * v, -3 + (out + 3) * round(v) * wide + crease * deep * Math.min(1, wide * 2), 0);
      },
      skin: (t, v) => skirtSkin(rig, angleOf(t), from + v * (to - from)),
    });
    return [rig.sew(cloth)[0], "figur"];
  });
}

/** Zwei Bänder der Schleife hängen über die Turnüre, je eine Kette mit zwei Gelenken. */
const TAILS = [{ name: "scarf_0", x: [-6, -11, -16, -20], turn: -10 }, { name: "scarf_1", x: [6, 11, 15, 18], turn: 8 }] as const, TAIL_ROWS = [418, 464, 498, 532];
const tailZ = (kit: Kit) => kit.sdf.curve1([[414, -24], [424, -40], [440, -56], [465, -70], [490, -75], [515, -74], [550, -69]]);
export function addTailChains(kit: Kit, rig: Rig): void {
  const z = tailZ(kit);
  for (const t of TAILS) rig.chain(t.name, "hips", [1, 2, 3].map((i) => at(t.x[i], TAIL_ROWS[i], z(TAIL_ROWS[i]))), 0.04);
}

export function bow(kit: Kit, rig: Rig): SkinnedPart[] {
  const parts: SkinnedPart[] = [], { curve1 } = kit.sdf, hold: Weights = { spine: 0.75, hips: 0.25 }, z = tailZ(kit), wide = curve1([[0, 5], [0.25, 11], [0.55, 18.5], [0.82, 17.5], [1, 11]]);
  const add = (cloth: ReturnType<Kit["cloth"]>) => { const [a, b] = rig.sew(cloth); parts.push([a, "figur-hell"], [b, "figur-hell"]); };
  for (const s of [-1, 1]) add(kit.cloth({
    // Ein Band läuft vom Knoten hinaus, wendet und kommt dahinter zurück. Zum Knoten hin gerafft
    u: 18, v: 6, thick: 0.0046,
    at: (t, v) => {
      const a = (s > 0 ? 1 - t : t) * Math.PI * 2, far = 0.5 - 0.5 * Math.cos(a), x = 3 + far * 41, w = v * 2 - 1, layer = Math.sin(a) * (4 + far * 12) * s * -1;
      const crease = Math.cos(w * 7) * 1.5 * (1 - far) ** 0.7 * (1 - far * 0.4);
      return at(s * x, 413 - far * 5 + w * wide(far) + Math.abs(w) * far * -1.5, -27 - far * 15 - w * far * 4 + layer * s * -1 + crease);
    },
    skin: () => hold,
  }));
  const knot = kit.sdf.body(rig, [{ on: "hips", skin: hold, shape: kit.sdf.bump(kit.sdf.egg(at(0, 415, -27), [u(9.5), u(12), u(8.5)]), (x) => u(0.7) * Math.cos(x * 900)) }], { cell: 0.007, min: 0.006, max: 0.014, tolerance: 0.0008 });
  parts.push([knot, "figur-hell"]);
  for (const t of TAILS) {
    const x = curve1(TAIL_ROWS.map((r, i) => [r, t.x[i]])), last = TAIL_ROWS[3], skin = skirtSkinAt(rig);
    add(kit.cloth({
      u: 4, v: 15, thick: 0.0042,
      at: (q, v) => { const w = 1 - q * 2, row = TAIL_ROWS[0] + v * (last - TAIL_ROWS[0]) - (v > 0.93 ? (1 - Math.abs(w)) * 8 : 0), half = 4.5 + v * 7.5; return at(x(row) + w * half, row, z(row) - 1 - Math.cos(w * 1.5 + v * 5) * 1.6 * v); },
      skin: (_, v) => { const row = TAIL_ROWS[0] + v * (last - TAIL_ROWS[0]), p: V3 = at(x(row), row, z(row)); return row < 440 ? { spine: 0.6 * (1 - (row - 418) / 22), hips: 0.4 + 0.6 * ((row - 418) / 22) } : row < 462 ? skin(p) : rig.weigh(t.name, new Vector3(...p)); },
    }));
  }
  return parts;
}
