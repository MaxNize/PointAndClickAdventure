// Mantel unterhalb des Gürtels, Kragen, Revers, Knopfleiste, Gürtel. Der Schoß besteht aus zwei Bahnen, links und
// rechts, mit offenem Schlitz vorn und hinten. Jede hängt an vier Schwungketten.
import { Vector3 } from "three";
import type { Kit } from "../kit/index.ts";
import type { Rig, SkinnedPart, Weights } from "../kit/rig.ts";
import type { V3 } from "../kit/solid.ts";
import { at, COAT, Y } from "./measures.ts";

const RAD = Math.PI / 180;
/** Ort auf dem Schoß in Einheiten: Winkel um Y und Zeile. Breite und Tiefe folgen Vorder- und Seitenansicht. */
export function coatAt(kit: Kit): (angle: number, row: number, out?: number) => V3 {
  const { curve1 } = kit.sdf, side = curve1([[428, 46.5], [500, 53], [600, 71], [690, 87]]), front = curve1([[428, 34.5], [520, 40], [610, 50], [690, 59]]), back = curve1([[428, 37.5], [520, 43], [610, 55.5], [690, 65]]);
  return (angle, row, out = 0) => {
    const s = Math.sin(angle * RAD), c = Math.cos(angle * RAD), n = 2.3, r = 1 / ((Math.abs(s) / side(row)) ** n + (Math.abs(c) / (c > 0 ? front(row) : back(row))) ** n) ** (1 / n);
    // Falten: oben glatt, zum Saum hin tiefer
    const fold = Math.max(0, (row - 450) / 240) ** 1.4 * (3.4 * Math.sin(angle * RAD * 7 + 0.6) + 1.6 * Math.sin(angle * RAD * 11 + 2));
    return at(s * (r + fold + out), row + (row > 640 ? Math.sin(angle * RAD * 5) * ((row - 640) / 50) * 2 : 0), c * (r + fold + out));
  };
}

export function addCoatChains(kit: Kit, rig: Rig): void {
  const place = coatAt(kit);
  COAT.angles.forEach((angle, n) => rig.chain(`coat_${n}`, "hips", COAT.rows.map((row) => place(angle, row)), 0.09));
}

/** Gewichte im Schoß: zwischen zwei Ketten und zwei Gelenken linear, nie über den Schlitz hinweg. */
function coatSkin(angle: number, row: number, half: 0 | 1): Weights {
  const f = Math.min(3, Math.max(0, (angle - half * 180 - 22.5) / 45)), n = Math.min(2, Math.floor(f)), s = f - n, rows = COAT.rows, out: Weights = {};
  const middle = (k: number) => (rows[k] + rows[k + 1]) / 2, add = (bone: string, w: number) => { if (w > 0) out[bone] = (out[bone] ?? 0) + w; };
  let k = 0;
  while (k < 2 && row > middle(k)) k++;
  // `t` läuft von der Mitte des oberen zur Mitte des unteren Glieds
  const from = k ? middle(k - 1) : rows[0] - 14, t = Math.min(1, Math.max(0, (row - from) / (middle(k) - from)));
  for (const [chain, w] of [[half * 4 + n, 1 - s], [half * 4 + n + 1, s]] as const) { add(k ? `coat_${chain}_${k - 1}` : "hips", w * (1 - t)); add(`coat_${chain}_${k}`, w * t); }
  return out;
}

export function coat(kit: Kit, rig: Rig): SkinnedPart[] {
  const parts: SkinnedPart[] = [], place = coatAt(kit), { curve1 } = kit.sdf, chest = (p: V3): Weights => rig.weigh("spine", new Vector3(...p));
  const add = (cloth: ReturnType<Kit["cloth"]>, outer: "figur" | "figur-hell" = "figur", inner: "figur" | "figur-hell" = "figur-hell") => { const [a, b] = rig.sew(cloth); parts.push([a, outer], [b, inner]); };

  // Schoß: Der Schlitz ist oben übereinandergeschlagen und öffnet sich ab Zeile 610 zum umgekehrten V.
  const gap = curve1([[420, -5], [560, -4], [612, 0], [692, 9]]), rows = [420, 432, 450, 472, 496, 520, 544, 568, 592, 616, 640, 662, 680, 692];
  for (const half of [0, 1] as const) {
    const angleOf = (t: number, row: number) => { const edge = (Math.atan2(gap(row), 60) / RAD); return half * 180 + edge + t * (180 - 2 * edge); };
    const across = Array.from({ length: 23 }, (_, i) => { const t = i / 22; return 0.5 - 0.5 * Math.cos(Math.PI * t) * (0.55 + 0.45 * Math.abs(Math.cos(Math.PI * t))); });
    add(kit.cloth({
      u: across, v: rows.map((r) => (r - 420) / 272), thick: 0.006,
      at: (t, v) => { const row = 420 + v * 272, near = Math.max(0, 1 - Math.min(t, 1 - t) * 14); return place(angleOf(t, row), row, half === 0 ? near * 1.6 : -near * 1.6); },
      skin: (t, v) => coatSkin(angleOf(t, 420 + v * 272), 420 + v * 272, half),
    }));
  }

  // Kragen: steht hinten hoch, vorn laufen zwei Spitzen nach außen
  const tall = curve1([[0, 190], [0.09, 203], [0.25, 209], [0.5, 201], [0.75, 209], [0.91, 203], [1, 190]]), flare = curve1([[0, 37], [0.1, 25], [0.5, 15], [0.9, 25], [1, 37]]);
  add(kit.cloth({
    u: 26, v: [0, 0.2, 0.45, 0.7, 1], thick: (_, v) => 0.005 + v * 0.002,
    at: (t, v) => {
      const lift = 1 - v, a = (44 + t * 272 + (t < 0.5 ? 1 : -1) * lift * Math.max(0, 1 - Math.min(t, 1 - t) * 6) * 12) * RAD, r = flare(t) * lift ** 1.5, s = Math.sin(a), c = Math.cos(a);
      return at(s * (31 + r), 256 + (tall(t) - 256) * lift, c * (c > 0 ? 28 + r * 0.8 : 25 + r * 0.9) - 1);
    },
    skin: (_, v) => ({ chest: 0.55 + v * 0.45, neck: 0.45 - v * 0.45 }),
  }), "figur", "figur");

  // Revers: vom Kragen bis zum Verschluss, liegt mit der Kante leicht auf
  const front = curve1([[236, 20], [258, 28], [285, 35.5], [318, 40], [345, 39.5], [400, 35]]);
  for (const s of [-1, 1]) add(kit.cloth({
    u: 3, v: 7, thick: 0.005,
    at: (t, v) => { const w = s > 0 ? t : 1 - t, row = 246 + v * 86, inner = 15 * (1 - v) + 0.5, outer = inner + 17 * Math.sin(Math.PI * Math.min(1, 0.32 + v * 0.68)) + 0.8, x = inner + (outer - inner) * w; return at(s * x, row - w * 5 * (1 - v), front(row) - (x / 50) ** 2.4 * 24 + 1.2 + w * 1.2); },
    skin: (_, v) => chest(at(0, 246 + v * 86, 0)),
  }), "figur-hell", "figur-hell");

  // Knopfleiste bis zum Gürtel, danach setzt der übereinandergeschlagene Schoß sie fort
  add(kit.cloth({ u: 2, v: 5, thick: 0.004, at: (t, v) => { const row = 326 + v * 88; return at(-1.5 + t * 10, row, curve1([[326, 40.6], [370, 38], [414, 34.6]])(row) + 0.8); }, skin: (_, v) => chest(at(0, 326 + v * 88, 0)) }));
  const button = kit.lathe([[0, 0], [0.0062, 0], [0.0068, 0.0018], [0.0045, 0.0032], [0, 0.0026]], { segments: 8, bevel: 0 });
  for (const row of [346, 374, 402]) parts.push([rig.attach(kit.place(button, { at: at(4, row, curve1([[326, 40.6], [370, 38], [414, 34.6]])(row) + 1.6), up: [0, 0, 1] }), "spine"), "figur-hell"]);
  for (const row of [452, 486, 520, 554]) parts.push([rig.attach(kit.place(button, { at: place(4, row, 3.4), up: [0, 0.12, 1] }), () => coatSkin(5, row, 0)), "figur-hell"]);

  // Gürtel mit Schnalle
  add(kit.cloth({ u: 26, v: [0, 0.5, 1], closed: true, thick: 0.006, at: (t, v) => { const p = place(t * 360, 431, 2.6 + Math.sin(v * Math.PI) * 0.6); return [p[0], Y(412 + v * 16 + Math.cos(t * Math.PI * 2) * 2), p[2]]; }, skin: () => ({ hips: 1 }) }), "figur-hell", "figur-hell");
  const buckle = kit.csg.cut(kit.bevelBox(0.04, 0.044, 0.007, { bevel: 0.002, segments: 1, rim: 0 }), [kit.bevelBox(0.026, 0.028, 0.02, { bevel: 0 })]);
  parts.push([rig.attach(kit.place(buckle, { at: at(0, 422, 41.5) }), "hips"), "figur-hell"], [rig.attach(kit.place(kit.bevelBox(0.004, 0.034, 0.004, { bevel: 0.001, segments: 1, rim: 0 }), { at: at(2, 422, 43) }), "hips"), "figur-hell"]);
  return parts;
}
