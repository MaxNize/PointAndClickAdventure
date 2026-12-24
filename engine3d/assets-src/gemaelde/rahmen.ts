// Der große Goldrahmen: Leiste mit Eierstab, Wulst, dunkler Hohlkehle und Perlstab, in der Kehle eine durchbrochene Akanthusranke,
// oben Kartuschen in den Ecken und eine Muschel mit Lorbeer, unten zwei Sockel. Blattgold über rotem Bolus, durchgerieben.
import type { BufferGeometry, Object3D } from "three";
import type { Kit } from "../kit/types.ts";
import { finish, pick, type V3 } from "../kit/solid.ts";
import { field } from "../galerie-huelle/relief.ts";
import { hanging, step } from "./aufhaengung.ts";
import { BAR, BASE, CROWN, FRAME, OPENING, STEP } from "./masse.ts";
import { beads, COVE, eggs, mirrored, PROFILE, run, surround } from "./profil.ts";
import { rear } from "./rueckseite.ts";
import { acanthus, cartouche, dome, RANKE, scroll, shell } from "./schnitzwerk.ts";

const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
const clamp = (v: number) => Math.max(0, Math.min(1, v));

/** Vergoldung. `high`: ab dieser Höhe über der Wand ist der Rücken gerieben, darunter liegt Schmutz. */
function gild(kit: Kit, g: BufferGeometry, high: number, low: number): BufferGeometry {
  kit.paint(g, { tone: 0.3, where: ([x, y]) => kit.noise(x * 1.6, y * 1.6, 8) });
  kit.paint(g, { dirt: 0.95, where: ([, , z], n) => clamp(0.75 - n[2]) * 0.55 + clamp((low - z) / 0.03) * 0.8 });
  return own(kit.paint(g, { wear: 0.62, where: ([x, y, z], n) => clamp((z - high) / 0.012) * clamp(n[2] * 2 - 0.6) * clamp(kit.noise(x * 7, y * 7, 2) * 2.6 - 0.95) }));
}

/** Zwei Fehlstellen, an denen das Gold bis aufs Holz fehlt: Mitte und Größe. Drumherum steht der rote Grund. */
const CHIPS: readonly (readonly [number, number, number])[] = [[-1.948, 1.28, 0.08], [1.953, 2.52, 0.055]];
function chipped(kit: Kit, g: BufferGeometry): { gold: BufferGeometry; wood: BufferGeometry } {
  const away = (x: number, y: number) => Math.min(...CHIPS.map(([cx, cy, r]) => Math.hypot((x - cx) * 2.3, (y - cy) * 0.85) / r - 0.55 * (kit.noise(x * 34, y * 34, 5) - 0.5)));
  own(kit.paint(g, { wear: 1, where: ([x, y, z]) => (z > 0.12 ? clamp((1.75 - away(x, y)) * 2) : 0) }));
  const p = g.attributes.position, index = g.index!.array, bare: number[] = [], rest: number[] = [];
  for (let i = 0; i < index.length; i += 3) { const v = [index[i], index[i + 1], index[i + 2]], [x, y, z] = [0, 1, 2].map((a) => v.reduce((s, k) => s + p.array[k * 3 + a], 0) / 3); (z > 0.12 && away(x, y) < 1 ? bare : rest).push(...v); }
  const compact = (list: number[]) => { const from = [...new Set(list)], to = new Map(from.map((v, i) => [v, i])); return pick(g, from, list.map((v) => to.get(v)!)); };
  const wood = compact(bare);
  kit.paint(wood, { wear: 0.85, dirt: 0, tone: 0.2 });
  return { gold: compact(rest), wood: own(wood) };
}
function carving(kit: Kit): BufferGeometry[] {
  const { half, top } = FRAME, axis = BAR / 2, cx = half - axis, cy = top - axis, out: BufferGeometry[] = [], add = (g: BufferGeometry, at: V3, turn: number, options: { flip?: boolean; scale?: number; lean?: number } = {}) => { const { flip = false, scale = 1, lean = 0 } = options; out.push(...mirrored(kit, [kit.place(g, { at, rotate: [0, lean, turn], scale: [scale, flip ? -scale : scale, scale] })])); };
  const wave = scroll(kit), foot = BASE.top + 0.36;
  for (const { at, turn, scale, i } of run(COVE.d, RANKE, { from: 0.42, corner: 0.27, foot })) out.push(...mirrored(kit, [kit.place(wave, { at: [...at, COVE.z], rotate: [0, 0, turn], scale: [scale, i % 2 ? -1 : 1, 1] })]));
  const long = acanthus({ length: 0.5, width: 0.094, lobes: 6, bend: 0.03, tip: 0.035, thick: 0.045 }), small = acanthus({ length: 0.27, width: 0.066, lobes: 5, bend: 0.06, tip: 0.04, thick: 0.034, small: true });
  // Obere Ecken: Kartusche auf der Gehrung, Blätter über beide Leisten, zwei Ohren nach außen
  const boss = cartouche(kit, 0.07, 0.088);
  add(boss, [cx, cy, 0.142], -45);
  add(long, [cx - 0.09, cy + 0.02, 0.13], 180); add(long, [cx + 0.02, cy - 0.09, 0.13], -90, { flip: true });
  add(small, [cx + 0.03, cy + 0.075, 0.1], 82, { flip: true, scale: 0.72 }); add(small, [cx + 0.075, cy + 0.03, 0.1], 8, { scale: 0.72 });
  // Untere Ecken: Sockel mit Spiegel und Kartusche, darüber ein Blatt nach oben
  const base = STEP.rise, tall = BASE.h, wide = BASE.w;
  out.push(...mirrored(kit, [kit.place(field(wide, tall, [[0, 0.02], [0, 0.17], [0.006, 0.178], [0.03, 0.178], [0.034, 0.19], [0.05, 0.19], [0.058, 0.168], [0.07, 0.164]]), { at: [OPENING.half + 0.004 + wide / 2, base + tall / 2, 0] })]));
  out.push(...mirrored(kit, [kit.place(field(wide + 0.024, 0.036, [[0, 0.02], [0, 0.188], [0.008, 0.198]]), { at: [OPENING.half + 0.004 + wide / 2 + 0.012, base + tall + 0.012, 0] })]));
  add(cartouche(kit, 0.052, 0.062, 0.7), [OPENING.half + 0.004 + wide / 2, base + tall / 2 - 0.008, 0.15], 0);
  add(long, [half - axis - 0.012, base + tall + 0.02, 0.125], 90, { scale: 0.8 });
  // Krone: Muschel, leicht vorgeneigt, zwei liegende Blätter, Lorbeerzweige auf der Oberkante
  out.push(kit.place(shell(kit, CROWN - top + 0.05), { at: [0, top - 0.045, 0.075], rotate: [13, 0, 0] }));
  add(long, [0.13, cy + 0.045, 0.132], 0, { flip: true, scale: 0.92 }); add(small, [0.2, top - 0.02, 0.085], 24, { flip: true, scale: 0.95 });
  const leaf = finish({ points: [0, 0, 0, 0.022, 0.013, 0.003, 0.05, 0.012, 0.004, 0.078, 0, 0.002, 0.05, -0.012, 0.004, 0.022, -0.013, 0.003, 0.03, 0, 0.012], index: [0, 6, 1, 1, 6, 2, 2, 6, 3, 3, 6, 4, 4, 6, 5, 5, 6, 0] }, { crease: 50 }), twig = (t: number): V3 => [0.27 + 0.74 * t, top + 0.055 + 0.055 * Math.sin(t * 2.7) - 0.035 * t, 0.1];
  const laurel = [kit.tube([0, 0.25, 0.5, 0.75, 1].map(twig), 0.007, { radial: 5, taper: (t) => 1 - 0.6 * t })];
  for (let i = 0; i < 24; i++) { const t = 0.03 + (0.97 * i) / 23, p = twig(t), side = [1, -1, 0][i % 3], k = 1.12 - 0.4 * t; laurel.push(kit.place(leaf, { at: [p[0], p[1], p[2] + 0.004 + (side ? 0 : 0.012)], rotate: [0, side ? -12 : -24, side * 38 + 8 - 14 * t], scale: k })); }
  const berry = dome([0.011, 0.011, 0.012], 5, false);
  for (const t of [0.14, 0.3, 0.46, 0.63, 0.8]) { const p = twig(t); laurel.push(kit.place(berry, { at: [p[0], p[1] + 0.016, p[2] + 0.018] })); }
  out.push(...mirrored(kit, laurel));
  return out;
}

export function frame(kit: Kit): Object3D[] {
  const steps = step(kit), behind = rear(kit), { gold, wood } = chipped(kit, gild(kit, surround(PROFILE.torus, { extra: CHIPS.flatMap(([, y, r]) => Array.from({ length: 15 }, (_, i) => y + ((i - 7) / 7) * r * 2.4 + 0.004 * Math.sin(i * 5))) }), 0.172, 0.07));
  // Die Kehle ist mit dunklem Samt ausgeschlagen, davor steht die Ranke frei. Heller Samt in der Fuge zum Bild.
  const cove = own(kit.paint(surround(PROFILE.cove, { step: 0.6 }), { tone: -0.35 })), velvet = own(kit.paint(surround(PROFILE.velvet, { step: 9, foot: STEP.rise }), { tone: 0.25 })), back = own(kit.paint(surround(PROFILE.back, { step: 9, foot: STEP.rise }), { tone: -0.9 }));
  const carved = carving(kit), stick = [...eggs(kit), ...beads(kit)];

  return [
    kit.mesh(kit.merge(gold, gild(kit, surround(PROFILE.outer), 0.12, 0.075), gild(kit, surround(PROFILE.inner), 0.104, 0.09), gild(kit, surround(PROFILE.lip, { foot: STEP.rise }), 0.9, 0.05), ...steps.gold.map((g) => gild(kit, g, 0.09, 0.075))), "gold"),
    // Laub liegt auf dem Profil: eigener Knoten, sonst malt seine Verdeckung Flecken ins Gold.
    kit.pivot("laub", [0, 0, 0], kit.mesh(kit.merge(...carved.map((g) => gild(kit, g, 0.15, 0.12)), ...stick.map((g) => gild(kit, g, 9, 0.08))), "gold")),
    kit.mesh(kit.merge(velvet, cove), "samt"), ...steps.stone.map((g) => kit.mesh(g, "stein")), kit.mesh(kit.merge(...steps.brass), "messing"),
    kit.mesh(kit.merge(wood, back, ...steps.wood, ...behind.wood), "holz"), kit.mesh(kit.merge(...behind.canvas), "papier"),
    kit.mesh(kit.merge(...hanging(kit), ...steps.iron, ...behind.iron), "gusseisen"),
  ];
}
