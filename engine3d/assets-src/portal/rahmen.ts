// Portalrahmen: zwei kannelierte Pfeiler, darüber der Balken mit Fries, Zahnschnitt und Gesims, darunter die Schabracke.
// Raumfest. Drei Flächen gehören der Bühnentechnik und bleiben eben: oben bei y 5,0 der Rollenbock, vorn bei z 1,80 die
// Rosetten der Girlande, innen bei x 2,70 und 6,90 die Haken der Raffhalter und die Schiene.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { strip } from "../buehne-huelle/leiste.ts";
import { STAGE } from "../buehne-huelle/plan.ts";

export const OPEN = { left: 2.7, right: 6.9, top: 4 }, OUTER = { left: 2.2, right: 7.4 }, FACE = 1.8, TOP = 5, BACK = 1.49, MIDDLE = 4.8;
/** Leisten liegen im Grundriss (x, −z) und wachsen nach oben. */
const flat = (kit: Kit, g: BufferGeometry) => kit.place(g, { rotate: [-90, 0, 0] });
const wood = (kit: Kit, g: BufferGeometry, along: "x" | "y", tone = 0) => kit.paint(kit.paintWear(kit.uv(g, "grain", { along, offset: [tone * 9, tone * 5] }), { amount: 0.9, radius: 0.01 }), { tone });

/** Fuß und Kapitell: Profil [heraus, Höhe], außen und vorn um den Pfeiler, innen bündig. */
const FOOT: readonly V2[] = [[0.052, STAGE.h - 0.02], [0.052, 1.13], [0.044, 1.142], [0.03, 1.148], [0.03, 1.165], [0.037, 1.18], [0.03, 1.197], [0.012, 1.21], [0, 1.24]];
const HEAD: readonly V2[] = [[0, 3.6], [0.018, 3.606], [0.022, 3.62], [0.018, 3.634], [0.004, 3.64], [0.004, 3.73], [0.012, 3.755], [0.034, 3.79], [0.045, 3.8], [0.045, 3.86], [0.05, 3.868], [0.05, 3.89], [0, 3.892]];

function pillar(kit: Kit, side: -1 | 1): BufferGeometry[] {
  const inner = side < 0 ? OPEN.left : OPEN.right, outer = side < 0 ? OUTER.left : OUTER.right, x = (inner + outer) / 2, half = 0.25, base = FACE - 0.03;
  const core = kit.place(kit.bevelBox(half * 2, OPEN.top - STAGE.h + 0.04, base - BACK, { bevel: 0.006, rim: 0.012 }), { at: [x, (OPEN.top + STAGE.h) / 2, (base + BACK) / 2] });
  // Schauseite mit fünf Kannelüren, sie laufen unten und oben im Fuß und im Kapitell aus
  const groove = (c: number): V2[] => [[c - 0.026, 0], [c - 0.019, -0.011], [c, -0.017], [c + 0.019, -0.011], [c + 0.026, 0]];
  const face: V2[] = [[-0.215, -0.02], [-0.215, 0], ...[-0.15, -0.075, 0, 0.075, 0.15].flatMap(groove), [0.215, 0], [0.215, -0.02]];
  const front = kit.place(kit.extrude(face.map(([a, b]): V2 => [a, -b]).reverse(), { depth: 2.6, bevel: 0.0025, segments: 1, rim: 0 }), { at: [x, 1.1, FACE - 0.004], rotate: [-90, 0, 0] });
  const path: V2[] = side < 0 ? [[inner, -base], [outer, -base], [outer, -1.5]] : [[outer, -1.5], [outer, -base], [inner, -base]];
  const wrap = (profile: readonly V2[]) => wood(kit, flat(kit, strip(path, profile.map(([a, y]): V2 => [a + (a > 0 ? 0.03 : 0), y]), { step: 0.25, caps: true })), "x", side * 0.06);
  return [wood(kit, core, "y", side * 0.05), wood(kit, front, "y", side * -0.06), wrap(FOOT), wrap(HEAD)];
}

const BEAM: readonly V2[] = [[BACK - FACE, OPEN.top], [-0.006, OPEN.top], [0, OPEN.top + 0.006], [0, 4.25], [0.008, 4.256], [0.02, 4.276], [0.02, 4.292], [0.008, 4.3], [-0.014, 4.306], [-0.014, 4.69], [0, 4.696], [0.016, 4.71], [0.028, 4.735], [0.028, 4.75], [0.034, 4.756], [0.034, 4.812], [0.08, 4.82], [0.094, 4.832], [0.094, 4.886], [0.104, 4.892], [0.118, 4.92], [0.14, 4.944], [0.14, 4.97], [0.132, TOP - 0.004], [0.12, TOP], [BACK - FACE, TOP]];

function beam(kit: Kit): BufferGeometry[] {
  const path: V2[] = [[OUTER.right, -BACK], [OUTER.right, -FACE], [OUTER.left, -FACE], [OUTER.left, -BACK]], tooth = kit.bevelBox(0.05, 0.046, 0.05, { bevel: 0 });
  const teeth = Array.from({ length: 44 }, (_, i) => kit.place(tooth, { at: [2.225 + (i * 5.15) / 43, 4.787, FACE + 0.05] }));
  // Fries: zwei lange Felder mit Rauten, in der Mitte bleibt Platz für die Masken
  const frame: V2[] = [[0, 0], [0.004, 0.012], [0.016, 0.018], [0.03, 0.012], [0.034, 0]], fields = [[2.3, 4.2], [5.4, 7.3]].map(([a, b]) => kit.place(strip([[a, 4.35], [b, 4.35], [b, 4.65], [a, 4.65]], frame, { closed: true, step: 0.4 }), { at: [0, 0, FACE - 0.014] }));
  const stone = kit.place(kit.lathe([[0.115, 0], [0.104, 0.008], [0.03, 0.026], [0, 0.028]], { segments: 4, bevel: 0 }), { rotate: [90, 0, 0], scale: [0.8, 1.05, 1] });
  const diamonds = [2.54, 2.9, 3.26, 3.62, 3.98, 5.62, 5.98, 6.34, 6.7, 7.06].map((x) => kit.place(stone, { at: [x, 4.5, FACE - 0.015] }));
  return [wood(kit, flat(kit, strip(path, BEAM, { step: 0.4, crease: 30 })), "x"), ...teeth.map((g) => wood(kit, g, "x", 0.15)), ...fields.map((g) => wood(kit, g, "x", 0.2)), ...diamonds.map((g) => wood(kit, g, "x", 0.3))];
}

export function frame(kit: Kit): { wood: BufferGeometry[]; gold: BufferGeometry[] } {
  // Goldstab um die Öffnung wie in der Zeichnung, dazu Perlen auf den Rauten
  const bead: V2[] = [[0.004, -0.004], [0.006, 0.008], [0.014, 0.012], [0.022, 0.008], [0.024, -0.004]];
  const runs: V2[][] = [[[OPEN.right, 1.23], [OPEN.right, 3.6]], [[OPEN.left, 3.6], [OPEN.left, 1.23]]];
  const uprights = runs.map((p) => strip(p, bead.map(([a, b]): V2 => [-a, b]).reverse(), { step: 0.3 }));
  const lintel = strip([[OUTER.left + 0.02, OPEN.top + 0.02], [OUTER.right - 0.02, OPEN.top + 0.02]], bead, { step: 0.3 }), pearl = kit.lathe([[0.014, 0], [0.012, 0.007], [0, 0.011]], { segments: 8, bevel: 0 });
  const pearls = [2.54, 2.9, 3.26, 3.62, 3.98, 5.62, 5.98, 6.34, 6.7, 7.06].map((x) => kit.place(pearl, { at: [x, 4.5, FACE + 0.01], up: [0, 0, 1] }));
  const rub = (g: BufferGeometry) => kit.paint(kit.paintWear(g, { amount: 0.25 }), { wear: 0.6, where: (p) => Math.max(0, kit.noise(p[0] * 5, p[1] * 5, 1) * 2 - 1) });
  return { wood: [...pillar(kit, -1), ...pillar(kit, 1), ...beam(kit)], gold: [...uprights.map((g) => kit.place(rub(g), { at: [0, 0, FACE - 0.028] })), kit.place(rub(lintel), { at: [0, 0, FACE] }), ...pearls.map(rub)] };
}

/** Schabracke: fünf Bögen unter dem Balken, vor dem Stoff (z 1,68) und hinter den Wimpeln (z 1,80). Sie verdeckt die Schiene. */
export function valance(kit: Kit): { cloth: BufferGeometry[]; gold: BufferGeometry[]; wood: BufferGeometry[] } {
  const wide = 0.84, z = 1.686, cloth: BufferGeometry[] = [], gold: BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    const height = 0.15, drop = 0.35 + (i % 2) * 0.012, bulge = 0.03, half = wide / 2 + 0.003, at: V3 = [OPEN.left + wide * (i + 0.5), 3.985, z + (i % 2) * 0.002];
    cloth.push(kit.place(kit.swag({ width: half * 2, height, drop, bulge, folds: 3, segments: 10, fringe: 0, tone: 0.9 - (i % 3) * 0.12, seed: `schabracke-${i}` }).cloth, { at }));
    // Saum wie in `swag`, aber mit breiteren Fransen: Aus der Loge sieht man keine einzelnen Fäden
    const hem = Array.from({ length: 21 }, (_, k): V3 => { const x = k / 10 - 1, belly = Math.max(0, 1 - x * x); return [x * half, -(height + (drop - height) * belly), 0.0075 + 0.943 * bulge * belly ** 0.7]; });
    gold.push(kit.place(kit.tube(hem.map(([x, y, q]): V3 => [x, y + 0.004, q + 0.003]), 0.006, { radial: 5 }), { at }), kit.place(kit.fringe(hem, { length: 0.05, width: 0.016, seed: `schabracke-${i}` }), { at }));
  }
  const boss = kit.lathe([[0, 0], [0.03, 0], [0.032, 0.006], [0.02, 0.014], [0, 0.018]], { segments: 12, bevel: 0 });
  for (let i = 1; i < 5; i++) gold.push(kit.place(kit.tassel({ length: 0.2, radius: 0.023, strands: 10, seed: `quaste-${i}` }), { at: [OPEN.left + wide * i, 3.93, 1.722] }), kit.place(boss, { at: [OPEN.left + wide * i, 3.945, 1.716], up: [0, 0, 1] }));
  return { cloth, gold, wood: [wood(kit, kit.place(kit.bevelBox(4.2, 0.036, 0.014, { bevel: 0.002, rim: 0 }), { at: [MIDDLE, 3.984, 1.706] }), "x", 0.1)] };
}
