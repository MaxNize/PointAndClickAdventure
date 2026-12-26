// Regal in wählbarer Breite, samt Einräumen: Lehrsaal, später Bibliothek und Professorenzimmer. Unten Schränke oder nichts,
// darüber Fachböden, oben ein Gesims. Ursprung: Mitte der Standfläche, Schauseite +Z.
// Einbinden: import { rack, stock } from "../kit/rack.ts" (kein Teil von `kit`, wie stores.ts).
import type { BufferGeometry } from "three";
import type { MaterialName } from "../../src/materials/names.ts";
import { book, type Shape, vessel } from "../laborregal-links/glass.ts";
import { cast } from "./fittings.ts";
import { border, moulding, panel, plank, walnut } from "./joinery.ts";
import type { V2, V3 } from "./solid.ts";
import { canister, carton, type Goods, jar, put, scroll, stack, tin } from "./stores.ts";
import type { Kit } from "./types.ts";

export type Rack = {
  w: number; h: number; d: number; seed: string;
  /** Oberkanten der Böden von unten nach oben. Auf dem ersten steht der erste Vorrat, darunter ist der Schrank */ levels: readonly number[];
  /** Schranktüren unter dem ersten Boden, sonst offen bis zum Sockel */ doors?: number; /** Diese Tür steht offen, in Grad */ ajar?: readonly [door: number, deg: number];
  /** Durchhang je Boden in Metern: Bücher sind schwer */ sag?: readonly number[]; /** Messingreling vor diesen Böden */ rails?: readonly number[]; tone?: number;
};
/** Was auf einem Boden steht. `books`, `glass`: Anteile, der Rest sind Dosen, Töpfe und Schachteln */
export type Load = { level: number; from?: number; to?: number; books?: number; glass?: number; tall?: readonly [number, number]; /** Zweite, kleine Reihe davor */ front?: boolean };

const POST = 0.055, SHELF = 0.03, FOOT = 0.1, CROWN = 0.17;
const inner = (r: Rack): number => r.w / 2 - POST;
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
/** Durchhang an der Stelle x, an den Seiten null */
const dip = (r: Rack, level: number, x: number): number => (r.sag?.[level] ?? 0) * (1 - (x / inner(r)) ** 2);
/** `moulding` zählt nach innen, hier zählt das Profil nach außen */
const run = (kit: Kit, r: Rack, y: number, profile: readonly V2[], seed: string): BufferGeometry[] =>
  moulding(kit, { w: r.w - 0.02, d: r.d - 0.02 }, profile.map(([out, h]): V2 => [-out, h]), { seed }).map((g) => walnut(kit, kit.place(g, { at: [0, y, 0] }), (r.tone ?? 0) + 0.2));

function frame(kit: Kit, r: Rack): BufferGeometry[] {
  const out: BufferGeometry[] = [], random = kit.rng(`${r.seed}/holz`), top = r.h - CROWN, tone = r.tone ?? 0;
  const add = (g: BufferGeometry, at: V3, t: number) => out.push(walnut(kit, kit.place(g, { at }), tone + t + (random() - 0.5) * 0.16));
  for (const s of [-1, 1]) {
    add(kit.board(0.026, top, r.d - 0.07, { bevel: 0.003, rim: 0 }), [s * (r.w / 2 - 0.028), top / 2, -0.022], -0.1);
    add(kit.board(POST, top, 0.05, { bevel: 0.008, rim: 0 }), [s * (r.w / 2 - POST / 2), top / 2, r.d / 2 - 0.028], 0.1);
    // Rundstab am Pfosten, oben und unten abgesetzt
    add(kit.lathe([[0, 0], [0.011, 0], [0.011, top - r.levels[0]! - 0.1], [0, top - r.levels[0]! - 0.1]], { segments: 8, bevel: 0 }), [s * (r.w / 2 - POST / 2), r.levels[0]! + 0.05, r.d / 2 - 0.002], 0.25);
  }
  const boards = Math.max(4, Math.round(r.w / 0.17)), wide = (inner(r) * 2 + 0.04) / boards;
  for (let i = 0; i < boards; i++) out.push(kit.paint(kit.place(kit.board(top - 0.04, wide - 0.003, 0.012, { bevel: 0.002, rim: 0 }), { at: [-inner(r) - 0.02 + wide * (i + 0.5), top / 2, -r.d / 2 + 0.012 + random() * 0.002], rotate: [0, 0, 90] }), { tone: tone - 0.35 + random() * 0.3, dirt: 0.3 }));
  return out;
}
function shelves(kit: Kit, r: Rack): Goods {
  const random = kit.rng(`${r.seed}/boden`), brass: BufferGeometry[] = [], wood = r.levels.map((y, i) => {
    const g = kit.deform(kit.refine(kit.board(inner(r) * 2 + 0.006, SHELF, r.d - 0.05, { bevel: 0.005, rim: 0 }), 0.12), (p) => { p.y -= dip(r, i, p.x); });
    // Vorn blank gegriffen, wo man Dinge herauszieht
    return own(kit.paint(walnut(kit, kit.place(g, { at: [0, y - SHELF / 2, -0.004] }), (r.tone ?? 0) + (random() - 0.5) * 0.2), { wear: 0.85, where: ([x, , z]) => (z > r.d / 2 - 0.045 ? 0.3 + 0.7 * kit.noise(x * 5, i * 3, 1) : 0) }));
  });
  for (const i of r.rails ?? []) {
    const y = r.levels[i]! + 0.045, z = r.d / 2 - 0.034, w = inner(r);
    brass.push(kit.paint(kit.tube([[-w, y, z], [w, y, z]], 0.004, { radial: 7 }), { dirt: 0.4, wear: 0.45 }), ...[-0.5, 0, 0.5].map((k) => cast(kit.place(kit.lathe([[0, 0], [0.004, 0], [0.004, 0.045], [0.007, 0.049], [0, 0.056]], { segments: 7, bevel: 0 }), { at: [k * w * 1.3, r.levels[i]! - dip(r, i, k * w * 1.3), z] }), { wear: 0.4 })));
  }
  return { "holz-dunkel": wood, messing: brass };
}
/** Tür mit Füllung, um ihre linke oder rechte Kante gedreht, hinten geschlossen */
function door(kit: Kit, r: Rack, i: number, w: number, h: number): Goods {
  const left = i % 2 === 0, x0 = -inner(r) + i * w + (left ? 0 : w), deg = r.ajar?.[0] === i ? r.ajar[1] : 0, s = left ? 1 : -1, z = r.d / 2 - 0.03;
  const { frame: rim, field } = panel(kit, w - 0.006, h - 0.006, { deep: 0.014, grain: "y", step: 0.12, seed: `${r.seed}/${i}` }), back = kit.place(kit.board(w - 0.01, h - 0.01, 0.012, { bevel: 0, rim: 0, tone: -0.6 }), { at: [0, 0, -0.018] });
  const hang = (g: BufferGeometry) => kit.place(kit.place(g, { at: [(s * w) / 2, 0, 0] }), { at: [x0, FOOT + h / 2, z], rotate: [0, -s * deg, 0] });
  const knob = kit.place(kit.lathe([[0, 0], [0.006, 0], [0.005, 0.011], [0.013, 0.018], [0.012, 0.026], [0, 0.03]], { segments: 12 }), { at: [s * (w / 2 - 0.035), 0.03, 0.006], rotate: [90, 0, 0] });
  const scutcheon = kit.place(kit.lathe([[0, 0], [0.012, 0], [0.01, 0.003], [0, 0.003]], { segments: 14, bevel: 0 }), { at: [s * (w / 2 - 0.035), -0.02, 0.006], rotate: [90, 0, 0] });
  const hinges = [-1, 1].map((k) => kit.place(kit.lathe([[0, 0], [0.007, 0], [0.007, 0.05], [0, 0.05]], { segments: 8, bevel: 0 }), { at: [-s * (w / 2 - 0.002), k * h * 0.34 - 0.025, 0.008] }));
  const beading = kit.place(border(w - 0.1, h - 0.11, 0.015, 0.012), { at: [0, 0, 0.002] });
  return { "holz-dunkel": [rim, field, back, beading].map((g, k) => (k === 2 ? hang(g) : walnut(kit, hang(g), (r.tone ?? 0) + (k ? 0 : 0.2), { seed: `${r.seed}${i}` }))), messing: [knob, scutcheon, ...hinges].map((g) => cast(hang(g), { wear: 0.6 })) };
}
/** Das leere Möbel */
export function rack(kit: Kit, r: Rack): Goods {
  const low = r.levels[0]! - SHELF, w = r.doors ? (inner(r) * 2) / r.doors : 0, top = r.h - CROWN;
  const wood = [...frame(kit, r), ...run(kit, r, 0, [[0.006, 0], [0.006, 0.075], [0, 0.095]], `${r.seed}-fuss`), ...run(kit, r, top, [[0, 0], [0.006, 0.01], [0.006, 0.05], [0.02, 0.085], [0.03, 0.12], [0.03, 0.14], [0.036, 0.15], [0.036, CROWN], [0, CROWN]], `${r.seed}-gesims`), ...run(kit, r, low - 0.006, [[0, 0], [0.012, 0.006], [0.016, 0.02], [0.012, 0.034], [0, 0.037]], `${r.seed}-tisch`)];
  wood.push(walnut(kit, kit.place(plank(kit, r.w - 0.04, 0.03, r.d - 0.05, `${r.seed}/deckel`), { at: [0, r.h - 0.03, 0] }), -0.3), kit.paint(kit.place(kit.board(inner(r) * 2, 0.03, r.d - 0.06, { bevel: 0, rim: 0 }), { at: [0, FOOT - 0.015, 0] }), { tone: -0.5 }));
  return stack({ "holz-dunkel": wood }, shelves(kit, r), ...Array.from({ length: r.doors ?? 0 }, (_, i) => door(kit, r, i, w, low - FOOT)));
}

const SHAPES: readonly Shape[] = ["rund", "kegel", "flasche", "bauch", "bauch", "zylinder"];
const WIDE: Record<Shape, number> = { rund: 0.66, kegel: 0.74, flasche: 0.46, zylinder: 0.3, bauch: 0.8 };
const INSIDE: readonly MaterialName[] = ["wachs", "leder", "stein", "gusseisen", "papier"];
type Item = { goods: Goods; w: number; /** Darf sich um die eigene Achse drehen */ loose?: boolean };

function glassware(kit: Kit, random: () => number, h: number): Item {
  const shape = SHAPES[Math.floor(random() * SHAPES.length)]!, filled = random() < 0.62;
  return { w: h * WIDE[shape], loose: true, goods: vessel(kit, { shape, h, fill: 0.18 + random() * 0.42, inside: filled ? INSIDE[Math.floor(random() * INSIDE.length)] : undefined, tag: random() < 0.6, dust: 0.25 + random() * 0.45 }) };
}
function sundry(kit: Kit, random: () => number, h: number): Item {
  const roll = random(), tone = random() * 0.8 - 0.5, tag = (w: number) => ({ y: h * 0.45, w, h: h * 0.26, rows: 2, tone: tone * 0.6 });
  if (roll < 0.45) return { w: h * 0.62, loose: true, goods: jar(kit, { r: h * 0.3, h, tag: tag(h * 0.36), material: random() < 0.6 ? "gusseisen" : "stein" }) };
  if (roll < 0.7) return { w: h * 0.7, loose: true, goods: tin(kit, { r: h * 0.34, h: h * 0.9, label: tag(h * 0.5), tone }) };
  if (roll < 0.85) return { w: h * 0.6, goods: carton(kit, { w: h * 0.6, h: h * 0.72, d: 0.15, tag: { ...tag(h * 0.3), y: h * 0.36 }, tone, ajar: random() < 0.3 ? 8 : 0 }) };
  return { w: h * 0.55, goods: canister(kit, { w: h * 0.52, d: h * 0.36, h: h * 0.95, tag: tag(h * 0.3), tone }) };
}
/** Einige Bücher am Stück, das letzte lehnt sich an, wenn danach Luft ist */
function volumes(kit: Kit, random: () => number, tall: number): Item {
  const parts: Goods[] = [], n = 3 + Math.floor(random() * 5); let x = 0;
  for (let i = 0; i < n; i++) {
    const w = 0.022 + random() * 0.03, h = tall * (0.74 + random() * 0.26), lean = i === n - 1 && random() < 0.6 ? 9 + random() * 7 : 0, slip = Math.sin((lean * Math.PI) / 180) * h;
    parts.push(put(kit, book(kit, w, h, random() * 1.5 - 0.95), { at: [x + w / 2 + slip * 0.5 + lean * 0.0012, lean ? 0.004 : 0, (random() - 0.5) * 0.03], rotate: [0, 0, lean] })); x += w + 0.0015 + slip;
  }
  return { w: x, goods: put(kit, stack(...parts), { at: [-x / 2, 0, 0] }) };
}

function row(kit: Kit, r: Rack, load: Load, random: () => number, z: number, [low, high]: readonly [number, number], shares: { books: number; glass: number }): Goods[] {
  const out: Goods[] = [], y = r.levels[load.level]!, to = load.to ?? inner(r) - 0.01;
  for (let x = load.from ?? -inner(r) + 0.012; x < to - 0.04;) {
    const roll = random(), h = low + random() * (high - low), item = roll < shares.books ? volumes(kit, random, Math.max(0.2, high)) : roll < shares.books + shares.glass ? glassware(kit, random, h) : sundry(kit, random, h * 0.8);
    if (x + item.w > to) { if (item.w < 0.1) break; x += 0.05; continue; }
    const mid = x + item.w / 2;
    out.push(put(kit, item.goods, { at: [mid, y - dip(r, load.level, mid) + 0.0008, z + (random() - 0.5) * 0.02], rotate: [0, item.loose ? (random() - 0.5) * 60 : (random() - 0.5) * 5, 0] }));
    x += item.w + 0.006 + random() ** 2 * 0.07;
  }
  return out;
}
/** Räumt Böden ein. Wo nichts stehen soll, endet `to` früher: Lücken erzählen, dass jemand etwas geholt hat. */
export function stock(kit: Kit, r: Rack, loads: readonly Load[]): Goods {
  const random = kit.rng(`${r.seed}/vorrat`);
  return stack(...loads.flatMap((l) => {
    const clear = (r.levels[l.level + 1] ?? r.h - CROWN) - r.levels[l.level]! - 0.05, tall = l.tall ?? [clear * 0.55, clear * 0.92];
    return [...row(kit, r, l, random, -r.d / 2 + 0.12, tall, { books: l.books ?? 0, glass: l.glass ?? 0.4 }), ...(l.front ? row(kit, r, l, random, r.d / 2 - 0.1, [0.07, 0.13], { books: 0, glass: 0.45 }) : [])];
  }));
}
/** Gerollte Pläne, übereinander gelegt */
export const scrolls = (kit: Kit, seed: string, at: V3, count: number, long: number): Goods => {
  const random = kit.rng(seed);
  return stack(...Array.from({ length: count }, (_, i) => { const r = 0.014 + random() * 0.008, up = i % 3 === 2; return put(kit, scroll(kit, r, long * (0.8 + random() * 0.2), random() * 0.8 - 0.4), { at: [at[0] + (i % 3) * 0.036 - (up ? 0.054 : 0), at[1] + (up ? 0.032 : 0) + Math.floor(i / 3) * 0.05, at[2]], rotate: [0, (random() - 0.5) * 8, 0] }); }));
};
