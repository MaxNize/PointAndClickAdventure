// Kittel: Schoß in zwei Bahnen an acht Schwungketten, Kragen, Knopfleiste, Taschen, Rückenriegel, Gürtel.
import { Vector3 } from "three";
import type { Kit } from "../kit/index.ts";
import type { Rig, SkinnedPart, Weights } from "../kit/rig.ts";
import type { V3 } from "../kit/solid.ts";
import { upperBody } from "./body.ts";
import { angleAt, around, at, onTrunk, SKIRT, trunkSkin, u, type Place } from "./measures.ts";

const RAD = Math.PI / 180, HEM = 612, TOP = 519;

/** Ort auf dem Schoß. Oben schließt er an den Bauch an, unten hängt er frei und legt sich in Falten. */
export function onSkirt(kit: Kit): Place {
  const { curve1 } = kit.sdf, side = curve1([[508, 87], [522, 84], [570, 85], [612, 88]]), front = curve1([[508, 93], [522, 87], [565, 79], [612, 78]]), back = curve1([[508, 62.5], [522, 60.5], [570, 63], [612, 67]]);
  return (angle, row, out = 0) => {
    const d = Math.max(0, (row - 520) / 92), fold = d ** 1.2 * (2.6 * Math.sin(angle * RAD * 8 + 0.7) + 1.3 * Math.sin(angle * RAD * 13 + 2.2));
    return around(angle, side(row), front(row), back(row), row + d * d * 1.8 * Math.sin(angle * RAD * 5), out + fold);
  };
}
export function addSkirtChains(kit: Kit, rig: Rig): void {
  const place = onSkirt(kit);
  SKIRT.angles.forEach((angle, n) => rig.chain(`skirt_${n}`, "hips", SKIRT.rows.map((row) => place(angle, row)), 0.09));
}
/** Gewichte im Schoß: zwischen zwei Ketten und den Gliedern linear, nie über einen Schlitz hinweg. */
function skirtSkin(angle: number, row: number): Weights {
  const half = angle < 180 ? 0 : 1, f = Math.min(3, Math.max(0, (angle - half * 180 - 22.5) / 45)), n = Math.min(2, Math.floor(f)), s = f - n, out: Weights = {}, [r0, r1, r2] = SKIRT.rows, stops = [r0 - 8, (r0 + r1) / 2 + 4, (r1 + r2) / 2 + 6];
  const k = row < stops[1] ? 0 : 1, t = Math.min(1, Math.max(0, (row - stops[k]) / (stops[k + 1] - stops[k])));
  for (const [chain, w] of [[half * 4 + n, 1 - s], [half * 4 + n + 1, s]] as const) {
    const bones = ["hips", `skirt_${chain}_0`, `skirt_${chain}_1`];
    out[bones[k]] = (out[bones[k]] ?? 0) + w * (1 - t); out[bones[k + 1]] = (out[bones[k + 1]] ?? 0) + w * t;
  }
  return out;
}

export function coat(kit: Kit, rig: Rig): SkinnedPart[] {
  const parts: SkinnedPart[] = [], place = onTrunk(kit), hem = onSkirt(kit), trunk = trunkSkin(rig), { curve1 } = kit.sdf, near = (p: V3): Weights => trunk(new Vector3(...p));
  type Mat = "figur" | "figur-hell";
  const add = (cloth: ReturnType<Kit["cloth"]>, outer: Mat = "figur-hell", inner: Mat = "figur-hell") => { const [a, b] = rig.sew(cloth); parts.push([a, outer], [b, inner]); };
  /** Streifen auf dem Rumpf zwischen zwei Winkeln und Zeilen. */
  const patch = (on: Place, [a0, a1]: readonly [number, number], [r0, r1]: readonly [number, number], out: number, thick: number, nu: number, nv: number, skin?: (a: number, r: number) => Weights, tone = 0) => {
    const where = (t: number, v: number): [number, number] => [a0 + (a1 - a0) * t, r0 + (r1 - r0) * v];
    add(kit.cloth({ u: nu, v: nv, thick, tone: () => tone, at: (t, v) => on(...where(t, v), out), skin: (t, v) => (skin ? skin(...where(t, v)) : near(on(...where(t, v), out))) }));
  };

  // Schoß: vorn übereinandergeschlagen und ab dem letzten Knopf offen, hinten geschlitzt
  const rows = [TOP, 530, 544, 558, 572, 586, 600, HEM], gap = curve1([[508, -3], [548, -3], [612, 9]]), slit = curve1([[508, -2], [530, -2], [612, 7]]);
  for (const half of [0, 1] as const) {
    const angleOf = (t: number, row: number) => { const [a, b] = half ? [slit(row), gap(row)] : [gap(row), slit(row)]; return half * 180 + a * 0.62 + t * (180 - (a + b) * 0.62); };
    const across = Array.from({ length: 23 }, (_, i) => { const t = i / 22; return 0.5 - 0.5 * Math.cos(Math.PI * t) * (0.6 + 0.4 * Math.abs(Math.cos(Math.PI * t))); });
    add(kit.cloth({
      u: across, v: rows.map((r) => (r - TOP) / (HEM - TOP)), thick: 0.0075, tone: () => 0.4,
      at: (t, v) => { const row = TOP + v * (HEM - TOP), edge = Math.max(0, 1 - Math.min(t, 1 - t) * 12); return hem(angleOf(t, row), row, half === 0 ? edge * 2 : -edge * 2); },
      skin: (t, v) => { const row = TOP + v * (HEM - TOP); return skirtSkin(angleOf(t, row), row); },
    }), "figur");
    // Aufgesetzte Seitentasche mit Patte
    const [a, b] = half ? [292, 334] : [26, 68];
    patch(hem, [a, b], [549, 596], 2.6, 0.007, 7, 5, skirtSkin, 0.2);
    patch(hem, [a - 1.5, b + 1.5], [543, 555], 4.4, 0.008, 7, 1, skirtSkin, 0.5);
  }

  // Gürtel: läuft hinten höher und unter dem Bauch durch
  const dip = (angle: number) => 512.5 + 3.5 * Math.cos(angle * RAD);
  add(kit.cloth({ u: 44, v: 2, closed: true, thick: 0.009, tone: () => -0.2, at: (t, v) => { const a = t * 360, row = dip(a) + v * 13; return hem(a, row, 2.6 + (a > 180 ? 0.3 : 0)); }, skin: (t, v) => { const a = t * 360, p = near(hem(a, dip(a) + v * 13, 2.6)); return { ...p, hips: (p.hips ?? 0) + 0.6 }; } }));
  const buckle = hem(0, 522.5, 5);
  parts.push([rig.attach(kit.place(kit.extrude(kit.rect(u(20), u(18)), { depth: 0.008, bevel: 0.003, round: 0.008, segments: 1, rim: 0, center: true }), { at: buckle, rotate: [-14, 0, 0] }), "hips"), "figur-hell"]);

  // Knopfleiste und fünf Knöpfe, die unten sichtbar arbeiten müssen
  patch(place, [-4.6, 4.6], [250, 514], 1.8, 0.008, 3, 20, undefined, -0.1);
  const button = kit.lathe([[0, 0], [u(5.4), 0], [u(5.4), 0.004], [u(3.6), 0.0055], [u(3), 0.0035], [0, 0.0035]], { segments: 12, bevel: 0.0012, bevelSegments: 1 });
  for (const row of [286, 336, 386, 434, 482]) {
    const p = place(0, row, 3.2), [, y0, z0] = place(0, row - 4), [, y1, z1] = place(0, row + 4);
    parts.push([rig.attach(kit.place(button, { at: p, up: [0, z1 - z0, y0 - y1] }), near(p)), "figur-hell"]);
  }

  // Brusttasche links mit Stift
  const left = angleAt(place, -51, 316), right = angleAt(place, -17, 316);
  patch(place, [left, right], [300, 333], 2.2, 0.008, 5, 4, undefined, 0.1);
  patch(place, [left - 1, right + 1], [298, 306], 3.8, 0.007, 5, 1, undefined, 0.5);
  const low = place(angleAt(place, -27, 304), 304, 4.6), high = place(angleAt(place, -31, 276), 275, 5);
  parts.push([rig.attach(kit.tube([low, high], u(2.9), { radial: 8 }), near(low)), "leuchten-hubert"], [rig.attach(kit.tube([[low[0] - u(4), low[1] + u(24), low[2] + u(1)], [low[0] - u(1), low[1] + u(6), low[2] + u(3.4)]], u(1), { radial: 5 }), near(low)), "leuchten-hubert"]);

  // Rückenriegel mit zwei Knöpfen
  const edge = angleAt(place, 61, 448, true);
  patch(place, [edge, 360 - edge], [440, 456], 2.4, 0.009, 12, 1, undefined, -0.1);
  for (const x of [-52, 52]) { const p = place(angleAt(place, x, 448, true), 448, 3.6); parts.push([rig.attach(kit.place(button, { at: p, up: [p[0] * 1.4, 0, p[2]] }), near(p)), "figur-hell"]); }

  // Umlegekragen: steigt am Hals auf, kippt nach außen, vorn zwei breite Ecken. Er liegt auf den Schultern auf.
  const edgeRow = curve1([[0, 254], [0.055, 277], [0.11, 262], [0.2, 240], [0.36, 239], [0.5, 243], [0.64, 239], [0.8, 240], [0.89, 262], [0.945, 277], [1, 254]]), wide = curve1([[0, 2], [0.12, 1], [0.24, -9], [0.4, -4], [0.5, 0], [0.6, -4], [0.76, -9], [0.88, 1], [1, 2]]), under = upperBody(kit), e = 1e-3;
  const lift = (p: V3, gap: number): V3 => {
    let [x, y, z] = p;
    for (let i = 0; i < 4; i++) { const d = under(x, y, z); if (d >= gap) break; const g = new Vector3(under(x + e, y, z) - d, under(x, y + e, z) - d, under(x, y, z + e) - d).normalize().multiplyScalar(gap - d); x += g.x; y += g.y; z += g.z; }
    return [x, y, z];
  };
  add(kit.cloth({
    u: 34, v: [0, 0.16, 0.3, 0.4, 0.55, 0.75, 1], thick: 0.0085, tone: () => 0.15,
    at: (t, v) => {
      const a = 3.5 + t * 353, c = Math.cos(a * RAD), ridge = 219 + Math.max(0, c) * 17 - Math.max(0, -c) * 3, inner = around(a, 43, 48, 41, 0, 0), k = Math.max(0, (v - 0.3) / 0.7), ahead = u(4) * Math.max(0, c);
      if (v < 0.3) return [inner[0] * (0.88 + v * 0.34), at(0, 242 - (242 - ridge) * (v / 0.3), 0)[1], inner[2] * (0.88 + v * 0.34) + ahead];
      const row = ridge + (edgeRow(t) - ridge) * k, q = place(a, Math.max(row, 238), wide(t)), bend = Math.min(1, k * 1.5) ** 0.7;
      return lift([inner[0] + (q[0] - inner[0]) * bend, at(0, row, 0)[1], inner[2] + ahead + (q[2] - inner[2] - ahead) * bend], 0.0105 + 0.003 * Math.sin(Math.PI * Math.min(1, k * 1.2)));
    },
    skin: (_, v) => { const w = v < 0.4 ? 0.35 : 0.1; return { chest: 1 - w, neck: w }; },
  }));
  return parts;
}
