// Macht aus den Körpern in skyline.ts Bücher, Latten, Töpfe und Rollen, dazu die glatten Körper darin, die den Schatten werfen (`shade`).
import type { BufferGeometry } from "three";
import { COVERS, setDown } from "../kit/books.ts";
import { type Goods, put, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { plankOf } from "../lehrsaal-huelle/slab.ts";
import type { Piece } from "./skyline.ts";

const DUST = 0.7;
type Dice = () => number;
const cover = (random: Dice) => COVERS.store[Math.floor(random() * COVERS.store.length)]!;

type Box = Extract<Piece, { kind: "box" }>;
type Round = Exclude<Piece, Box>;
const book = (kit: Kit, { size: [w, h, d], turn = 0 }: Box, random: Dice): Goods =>
  put(kit, setDown(kit, { size: [h - 0.001, w, d], cover: cover(random), dust: DUST, title: random() < 0.4 ? "papier" : undefined, at: [0, -h / 2, 0], flat: true }, "near"), { rotate: [0, turn + (random() < 0.3 ? 180 : 0), 0] });
/** Buchdeckel mit seinem halben Seitenblock darunter */
const flap = (kit: Kit, { size: [w, h, d], roll = 0 }: Box, random: Dice): Goods => {
  const [material, tone] = cover(random), own = (y: number, thick: number, less: number, t: number) => { const g = kit.paint(kit.place(kit.bevelBox(w - less, thick, d - less, { bevel: 0.0015, segments: 1, rim: 0 }), { at: [0, y, 0] }), { tone: t, dirt: 0.25 }); g.userData.painted = true; return g; };
  return put(kit, stack({ [material]: [own(h / 2 - 0.003, 0.006, 0, tone)] }, { papier: [own(-0.003, h - 0.006, 0.014, -0.35)] }), { rotate: [0, 0, roll] });
};
const slat = (kit: Kit, { size: [w, h, d] }: Box, random: Dice): Goods => {
  const long = w > h, g = plankOf(kit, long ? h : w, long ? w : h, d, { bevel: 0.002, tone: random() - 0.4 });
  g.userData.painted = true;
  return { holz: [kit.place(g, { rotate: [0, 0, long ? 90 : 0] })] };
};

function pot(kit: Kit, p: Round): Goods {
  const n = 9, line = p.kind === "ball" ? Array.from({ length: n + 1 }, (_, i): [number, number] => [Math.sin((i * Math.PI) / n) * p.r * (i === 5 ? 1.03 : 1), -Math.cos((i * Math.PI) / n) * p.r]) : [[0, 0], [p.r, 0], [p.r, 0.035], [p.r * 1.25, 0.04], [p.r * 1.25, 0.05], [0, 0.05]] as [number, number][];
  const g = kit.paint(kit.lathe(line, { segments: 18, bevel: 0 }), { tone: 0.3, wear: 0.15 });
  g.userData.painted = true;
  return { gusseisen: [kit.paint(g, { dirt: 0.7, where: ([, y], normal) => normal[1] * DUST * (y > 0 ? 1 : 0) })] };
}
function roll(kit: Kit, p: Round & { h: number }): Goods {
  const g = kit.paint(kit.lathe([[0, 0], [p.r, 0], [p.r, p.h], [p.r * 0.8, p.h], [p.r * 0.7, p.h - 0.03], [0, p.h - 0.03]], { segments: 10, bevel: 0 }), { tone: -0.3, dirt: 0.3 });
  g.userData.painted = true;
  return { papier: [kit.paint(g, { tone: -1, where: ([x, , z]) => (Math.hypot(x, z) < p.r * 0.75 ? 1 : 0) })] };
}
const BOXES = { book, cover: flap, slat } as Record<Piece["thing"], (kit: Kit, p: Box, random: Dice) => Goods>;
const round = (kit: Kit, p: Round): Goods => (p.thing === "scroll" ? roll(kit, p as Round & { h: number }) : pot(kit, p));

/** Der Schatten eines Körpers: seine Form ohne Einzelheiten, eine Spur kleiner als das, was man sieht */
export function shade(kit: Kit, p: Piece): BufferGeometry {
  const slim = 0.003, line = (p: Round): [number, number][] => (p.kind === "ball" ? Array.from({ length: 9 }, (_, i) => [Math.sin((i * Math.PI) / 8) * (p.r - slim), -Math.cos((i * Math.PI) / 8) * (p.r - slim)]) : p.kind === "cone" ? [[0, 0], [p.r, 0], [0, p.h]] : [[0, 0], [p.r - slim, 0], [p.r - slim, p.h - slim], [0, p.h - slim]]);
  const g = p.kind === "box" ? kit.bevelBox(p.size[0] - slim, Math.max(0.004, p.size[1] - (p.thing === "book" ? 0 : slim)), p.size[2] - slim * 2, { bevel: 0, rim: 0 }) : kit.lathe(line(p), { segments: 14, bevel: 0 });
  const at = kit.paint(kit.place(g, { at: [...p.at], rotate: [0, p.turn ?? 0, p.kind === "box" ? p.roll ?? 0 : 0] }), { tone: -1, dirt: 0.6 });
  at.userData.painted = true;
  return at;
}
/** Ein Ding an seinem Platz */
export const thing = (kit: Kit, p: Piece, random: Dice): Goods => put(kit, p.kind === "box" ? BOXES[p.thing](kit, p, random) : round(kit, p), { at: [...p.at] });
