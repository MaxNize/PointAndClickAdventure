// Kleines Zeug des Krankenflügels: Emaille, Gläser, Löffel, gefaltetes Leinen, Mullbinden. Sparsam, weil vieles davon nebeneinander steht.
// Fuß bei y = 0, Schauseite +Z.
import type { BufferGeometry, Mesh } from "three";
import type { MaterialName } from "../../src/materials/names.ts";
import { sheet } from "../kit/ink.ts";
import { script } from "../kit/script.ts";
import { finish, type V2, type V3 } from "../kit/solid.ts";
import { type Goods, put, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { linen } from "../krankenfluegel-bett-1/bedding.ts";

const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
/** Je Material ein Mesh, so gemalt, wie es ist. `refract`: Glas bricht das Bild nur um 6 mm, sonst rechnete es mit der Größe des ganzen Netzes. */
export const laid = (kit: Kit, goods: Goods): Mesh[] => (Object.entries(goods) as [MaterialName, BufferGeometry[]][]).filter(([, list]) => list.length > 0).map(([name, list]) => {
  const glass = name.startsWith("glas"), mesh = kit.mesh(own(kit.merge(list)), name, { castShadow: !glass });
  if (glass) mesh.userData.refract = 0.006;
  return mesh;
});
/** Weiße Emaille: Kalk auf `stein`, am Rand bis aufs Eisen abgestoßen. `rim` ist die Höhe des Rands. */
export const enamelled = (kit: Kit, g: BufferGeometry, rim = 9, shade = 0): BufferGeometry =>
  own(kit.paint(linen(kit, g, shade), { tone: -0.8, dirt: 0, where: ([x, y, z]) => Math.max(0, 1 - Math.abs(y - rim) / 0.005) * Math.max(0, Math.min(1, (kit.noise(x * 60, 2, z * 60) - 0.35) * 5)) }));
/** Gefäß mit dünner Wand: außen hoch, über den Rand, innen zurück auf die Achse */
const hollow = (line: readonly V2[], wall = 0.003): V2[] => [[0, 0], ...line, ...[...line].reverse().slice(0, -1).map(([r, y]): V2 => [Math.max(0.002, r - wall), Math.max(y, 0.006) - (y === line.at(-1)![1] ? 0.001 : 0)]), [0, 0.006]];
const turnedPot = (kit: Kit, line: readonly V2[], segments: number, shade = 0): BufferGeometry => enamelled(kit, kit.lathe(hollow(line), { segments, bevel: 0, crease: 50 }), line.at(-1)![1], shade);
const ear = (kit: Kit, r: number, low: number, high: number, out: number, thick = 0.004): BufferGeometry => kit.tube([[r - 0.003, high, 0], [r + out * 0.8, high + 0.004, 0], [r + out, (low + high) / 2, 0], [r + out * 0.5, low, 0], [r - 0.004, low, 0]], thick, { bend: out * 0.4, bendSegments: 2, radial: 6 });

export const bowl = (kit: Kit, r = 0.085, h = 0.052): Goods => ({ stein: [turnedPot(kit, [[r * 0.45, 0], [r * 0.5, 0.004], [r * 0.82, h * 0.42], [r * 0.95, h * 0.8], [r, h]], 22)] });
export const cup = (kit: Kit, r = 0.036, h = 0.075, over = false): Goods => put(kit, { stein: [turnedPot(kit, [[r * 0.86, 0], [r * 0.95, 0.004], [r, h * 0.5], [r * 1.04, h]], 16), enamelled(kit, ear(kit, r, h * 0.25, h * 0.75, 0.024))] }, over ? { at: [0, h, 0], rotate: [180, 40, 0] } : {});
/** Krug mit Schnauze nach −X und Henkel nach +X */
export function jug(kit: Kit, h = 0.2): Goods {
  const r = h * 0.33, body = kit.deform(kit.lathe(hollow([[r * 0.7, 0], [r * 0.78, 0.005], [r, h * 0.3], [r * 0.92, h * 0.52], [r * 0.62, h * 0.76], [r * 0.64, h * 0.9], [r * 0.78, h]]), { segments: 22, bevel: 0, crease: 50 }), (p) => {
    const lip = Math.max(0, (p.y / h - 0.82) / 0.18) * Math.max(0, -p.x / Math.hypot(p.x, p.z || 1e-6)) ** 6; p.x -= lip * r * 0.5; p.y += lip * h * 0.05;
  });
  return { stein: [enamelled(kit, body, h), enamelled(kit, ear(kit, r * 0.72, h * 0.34, h * 0.88, r * 0.62, 0.006))] };
}
/** Nachttopf mit Henkel, Rand nach außen gebogen */
export const pot = (kit: Kit): Goods => ({ stein: [turnedPot(kit, [[0.07, 0], [0.078, 0.006], [0.1, 0.04], [0.102, 0.085], [0.094, 0.11], [0.112, 0.118]], 24, 0.1), enamelled(kit, ear(kit, 0.1, 0.03, 0.09, 0.035, 0.006))] });
/** Wasserglas, `fill` Anteil der Höhe */
export function tumbler(kit: Kit, h = 0.1, fill = 0.6): Goods {
  const r = h * 0.34, wall = kit.lathe([[0, 0], [r * 0.86, 0], [r, h], [r - 0.002, h], [r * 0.82, 0.008], [0, 0.008]], { segments: 18, bevel: 0, crease: 50 });
  return { glas: [own(kit.paint(wall, { dirt: 0.12 })), ...(fill > 0 ? [own(kit.place(kit.lathe([[0, 0], [r * 0.93 - 0.002, 0], [0, 0.0004]], { segments: 18, bevel: 0 }), { at: [0, h * fill, 0] }))] : [])] };
}
/** Löffel, liegt entlang X, die Laffe bei −X */
export function spoon(kit: Kit, long = 0.17): Goods {
  const laffe = kit.deform(kit.refine(kit.lathe([[0, 0], [0.02, 0.0045], [0.021, 0.006], [0, 0.0022]], { segments: 16, bevel: 0 }), 0.02), (p) => { p.x *= 1.35; });
  return { "stahl-blank": [kit.place(laffe, { at: [-long / 2 + 0.028, 0, 0] }), kit.tube([[-long / 2 + 0.052, 0.005, 0], [-long / 2 + 0.075, 0.009, 0], [long / 2, 0.004, 0]], 0.003, { radial: 6, bend: 0.02, bendSegments: 2, taper: (t) => 0.8 + 0.7 * t })] };
}
/** Arzneiflasche mit Korken und Papierschild */
export type Phial = { r: number; h: number; glass: "glas" | "glas-rauch" | "glas-alt"; inside?: "wachs" | "papier" | "stein" | "leder"; fill?: number; neck?: number; tag?: boolean };
export function phial(kit: Kit, { r, h, glass, inside, fill = 0.55, neck = 0.42, tag = true }: Phial): Goods {
  const n = r * neck, out: Goods = { [glass]: [own(kit.paint(kit.lathe([[0, 0], [r * 0.94, 0], [r, h * 0.04], [r, h * 0.62], [r * 0.86, h * 0.72], [n, h * 0.8], [n, h * 0.9], [n * 1.3, h * 0.91], [n * 1.3, h * 0.95], [0, h * 0.95]], { segments: 14, bevel: 0, crease: 46 }), { dirt: 0.25 }))] };
  const plug = own(kit.paint(kit.place(kit.lathe([[0, 0], [n * 0.82, 0], [n * 1.02, h * 0.07], [0, h * 0.07]], { segments: 9, bevel: 0 }), { at: [0, h * 0.951, 0] }), { tone: -0.4 }));
  const paper = own(kit.paint(kit.deform(kit.place(sheet(r * 1.5, h * 0.24, 0.0008, 4), { at: [0, h * 0.33, 0] }), (p) => { const a = p.x / r; p.x = Math.sin(a) * (r + 0.0012 + p.z); p.z = Math.cos(a) * (r + 0.0012 + p.z); }), { tone: 0.6 }));
  const drink = inside && own(kit.lathe([[0, 0.003], [r * 0.9, 0.003], [r * 0.9, h * fill], [0, h * fill]], { segments: 12, bevel: 0 }));
  return stack(out, { papier: tag ? [plug, paper] : [plug] }, inside && drink ? { [inside]: [drink] } : {});
}
/** Ein gefaltetes Stück Leinen, vorn die runde Bruchkante. Ohne `fine` ein Drittel der Dreiecke, für Stapel im Schrank. */
export function folded(kit: Kit, w: number, h: number, d: number, seed: number, shade = 0, fine = true): BufferGeometry {
  const { noise } = kit, whole = kit.bevelBox(w, h, d, { bevel: h * 0.46, segments: 2, rim: 0 }), raw = fine ? kit.refine(whole, 0.09) : whole;
  const g = kit.place(kit.deform(raw, (p) => {
    const side = p.x / w, sag = noise(p.x * 7 + seed, p.z * 6, seed) - 0.5;
    p.y += sag * h * 0.32 - (Math.abs(side) > 0.42 ? h * 0.05 : 0); p.x += (noise(p.y * 60 + seed, p.z * 9, 2) - 0.5) * 0.008; p.z += (noise(p.x * 8, seed, 4) - 0.5) * 0.008;
  }), { at: [0, h / 2, 0] });
  return own(kit.paint(linen(kit, g, shade), { tone: -0.25, where: ([, y], n) => (Math.abs(n[1]) < 0.5 ? 0.6 * Math.max(0, 1 - Math.abs(y - h / 2) / (h * 0.16)) : 0) }));
}
/** Stapel aus `count` Lagen, jede etwas anders gelegt */
export function pile(kit: Kit, count: number, [w, h, d]: V3, seed: number, fine = true): BufferGeometry[] {
  const random = kit.rng(`stapel-${seed}`); let y = 0;
  return Array.from({ length: count }, (_, i) => { const thick = h * (0.75 + random() * 0.5), g = kit.place(folded(kit, w * (0.93 + random() * 0.07), thick, d * (0.92 + random() * 0.08), seed + i, random() * 0.28, fine), { at: [(random() - 0.5) * 0.012, y, (random() - 0.5) * 0.014], rotate: [0, (random() - 0.5) * 4, 0] }); y += thick * 0.93; return own(g); });
}
/** Mullbinde, steht auf der Rolle oder liegt */
export const bandage = (kit: Kit, r: number, w: number, flat = false): BufferGeometry => {
  const g = linen(kit, kit.lathe([[0, 0], [r * 0.3, 0.001], [r * 0.34, 0.003], [r * 0.62, 0.0005], [r * 0.66, 0.003], [r, 0], [r, w], [r * 0.66, w - 0.003], [r * 0.62, w - 0.0005], [r * 0.3, w - 0.004], [0, w - 0.004]], { segments: 16, bevel: 0, crease: 40 }), 0.1);
  return own(flat ? kit.place(g, { at: [0, r, w / 2], rotate: [-90, 0, 0] }) : g);
};
/** Handschrift aus flachen Bändern, Mitte bei x = 0, Schauseite +Z: ein Zehntel der Dreiecke von `handwritten`, für Schilder, die man nur im Raum sieht */
export function penned(kit: Kit, text: string, size: number, wide = size * 0.13): BufferGeometry {
  const points: number[] = [], index: number[] = [];
  for (const full of script(text, [0, 0], { size, align: "center", random: kit.rng(`feder-${text}`) }).strokes) {
    const line = full.filter((_, i) => i % 2 === 0 || i === full.length - 1), first = points.length / 3;
    line.forEach(([x, y], i) => {
      const [a, b] = [line[Math.max(0, i - 1)]!, line[Math.min(line.length - 1, i + 1)]!], dx = b[0] - a[0], dy = b[1] - a[1], long = Math.hypot(dx, dy) || 1;
      points.push(x - (dy / long) * wide, y + (dx / long) * wide, 0, x + (dy / long) * wide, y - (dx / long) * wide, 0);
      if (i > 0) { const k = first + i * 2; index.push(k - 2, k - 1, k + 1, k - 2, k + 1, k); }
    });
  }
  return own(finish({ points, index }, { crease: 60 }));
}
