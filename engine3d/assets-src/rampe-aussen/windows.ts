// Fenster der Fassade: tiefe, schräge Laibung unter einem Rundbogen aus Keilsteinen, Sohlbank, Pfosten und bleigefasste Scheiben.
// Ansicht wie in masonry.ts.
import type { BufferGeometry } from "three";
import { finish, type V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { chip, prism, quad } from "../rampe-huelle/stones.ts";
import { own } from "../rampe-huelle/walls.ts";
import type { Hole } from "./masonry.ts";

export type Window = { x: number; sill: number; spring: number; w: number; kind: "dark" | "lit" | "walled" };
/** Laibung: außen um `SPLAY` weiter, `DEEP` tief. `JAMB` breit ist der Rahmen aus Werkstein. */
export const SPLAY = 0.13, JAMB = 0.24, DEEP = 0.34;
const ARC = 12, RAD = Math.PI / 180;

/** Umriss mit Rundbogen, `grow` weiter nach allen Seiten, gegen den Uhrzeigersinn ab unten links */
export function arched({ x, sill, spring, w }: Window, grow = 0): V2[] {
  const r = w / 2 + grow;
  return [[x - r, sill - grow * 0.4], [x + r, sill - grow * 0.4], ...Array.from({ length: ARC + 1 }, (_, i): V2 => [x + r * Math.cos((i / ARC) * Math.PI), spring + r * Math.sin((i / ARC) * Math.PI)])];
}
/** Feld, das Rahmen und Bogen füllen: Dort liegen keine anderen Steine. */
export const fieldOf = ({ x, sill, spring, w }: Window): Hole => { const r = w / 2 + SPLAY + JAMB; return { from: x - r, to: x + r, low: sill - 0.2, high: spring + r }; };

/** Schräge Flächen der Laibung, von außen nach innen dunkler */
function reveal(kit: Kit, win: Window): BufferGeometry {
  const wide = arched(win, SPLAY), tight = arched(win), n = wide.length, index: number[] = [];
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; index.push(i, j, n + j, i, n + j, n + i); }
  return own(kit.paint(finish({ points: [...wide.map(([x, y]) => [x, y, 0.05]), ...tight.map(([x, y]) => [x, y, -DEEP])].flat(), index }, { crease: 30 }), { tone: -0.75, dirt: 0.4 }));
}
/** Werkstein: Läufer und Binder am Gewände, neun Keilsteine mit vorstehendem Schlussstein, Zwickel, Sohlbank */
function surround(kit: Kit, win: Window, seed: string): BufferGeometry[] {
  const { x, sill, spring, w } = win, roll = kit.rng(`fenster-${seed}`), r = w / 2 + SPLAY, R = r + JAMB, rows = Math.max(2, Math.round((spring - sill) / 0.3)), h = (spring - sill) / rows, out: BufferGeometry[] = [], tone = () => -0.62 + 0.3 * roll();
  for (const s of [-1, 1]) for (let i = 0; i < rows; i++) { const far = R + (i % 2 ? 0 : 0.14), a = x + s * r, b = x + s * far; out.push(chip(kit, quad(Math.min(a, b), Math.max(a, b), sill + i * h + 0.006, sill + (i + 1) * h - 0.006), { out: 0.075 + 0.015 * roll(), bevel: 0.02, tone: tone(), broken: roll() < 0.25 ? [Math.floor(roll() * 4), 0.05] : undefined })); }
  for (let i = 0; i < 9; i++) {
    const on = (q: number, a: number): V2 => [x + q * Math.cos(a * RAD), spring + q * Math.sin(a * RAD)], a = i * 20 + 0.6, b = (i + 1) * 20 - 0.6, key = i === 4, far = R + (key ? 0.12 : 0);
    out.push(chip(kit, [on(r, a), on(far, a), on(far, (a + b) / 2), on(far, b), on(r, b)], { out: key ? 0.13 : 0.075 + 0.015 * roll(), bevel: 0.02, tone: tone() }));
  }
  return [...out, prism(kit, [[-0.1, sill - 0.2], [0.13, sill - 0.2], [0.19, sill - 0.14], [0.19, sill - 0.05], [0.04, sill], [-0.1, sill]], x - R - 0.08, x + R + 0.08, -0.45)];
}
/** Pfosten, Querstäbe und Blei, dahinter die Scheibe */
function glazing(kit: Kit, win: Window): { bars: BufferGeometry[]; pane: BufferGeometry } {
  const { x, sill, spring, w } = win, top = (dx: number) => spring + Math.sqrt(Math.max(0, (w / 2) ** 2 - dx * dx)), z = -DEEP + 0.03;
  const bar = (from: V2, to: V2, thick: number, deep: number) => own(kit.paint(kit.place(kit.bevelBox(Math.max(thick, to[0] - from[0]), Math.max(thick, to[1] - from[1]), deep, { bevel: 0 }), { at: [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, z] }), { tone: -1, dirt: 0.5 }));
  const posts = w > 1 ? [[0, 0.075, 0.09], [-w / 4, 0.022, 0.03], [w / 4, 0.022, 0.03]] as const : [[0, 0.05, 0.07]] as const, bars = posts.map(([dx, thick, deep]) => bar([x + dx, sill], [x + dx, top(dx)], thick, deep));
  for (let y = sill + 0.27, i = 1; y < spring + w / 2 - 0.1; y += 0.27, i++) { const half = y > spring ? Math.sqrt((w / 2) ** 2 - (y - spring) ** 2) : w / 2, main = i % 3 === 0; bars.push(bar([x - half, y], [x + half, y], main ? 0.05 : 0.022, main ? 0.07 : 0.03)); }
  return { bars, pane: kit.place(kit.bevelBox(w + 0.1, spring - sill + w / 2 + 0.1, 0.02, { bevel: 0 }), { at: [x, (sill + spring + w / 2) / 2, -DEEP - 0.012] }) };
}
export type Parts = { stone: BufferGeometry[]; bars: BufferGeometry[]; dark: BufferGeometry[]; lit: BufferGeometry[]; infill?: Hole };
/** Ein Fenster in seinen Werkstoffen. Beim zugemauerten fehlt das Glas, in die Öffnung kommen Steine. */
export function windowOf(kit: Kit, win: Window, seed: string): Parts {
  const stone = [reveal(kit, win), ...surround(kit, win, seed)];
  if (win.kind === "walled") return { stone, bars: [], dark: [], lit: [], infill: { from: win.x - win.w / 2 - 0.05, to: win.x + win.w / 2 + 0.05, low: win.sill - 0.05, high: win.spring + win.w / 2 + 0.05 } };
  const { bars, pane } = glazing(kit, win);
  return win.kind === "lit" ? { stone, bars, dark: [], lit: [pane] } : { stone, bars, dark: [own(kit.paint(pane, { tone: -1, dirt: 1 }))], lit: [] };
}
