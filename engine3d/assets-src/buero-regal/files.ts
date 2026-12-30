// Akten von Ordo Cera: alle gleich hoch, alle auf derselben Linie, jede mit Rückenschild, Band und Griffloch. Auch `buero-regal-voll`
// stellt sie. Ursprung einer Reihe: Oberkante des Bodens, Schauseite +Z.
import type { BufferGeometry } from "three";
import { block } from "../kit/doorway.ts";
import { sheet } from "../kit/ink.ts";
import { capitals } from "../kit/signs.ts";
import { type Goods, put, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";

/** Oberkanten der Böden von unten nach oben. Auf `ROW` fehlt etwas: Dort trifft abends die Sonne durch die Lücke. */
export const LEVELS = [0.115, 0.515, 0.905, 1.295, 1.685] as const, ROW = 1;
/** Lücke in der Reihe, Mitte des Regals ist 0. Muss zu den grauen Kästen in base.json passen, die Tests lesen sie dort. */
export const GAP = { from: -0.23, to: 0.36 } as const;
export const FRONT = 0.155;
const HIGH = 0.305, DEEP = 0.25, own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };

/** Eine Akte, Rücken nach vorn. `fresh`: noch nicht verblichen */
function file(kit: Kit, w: number, tone: number, random: () => number, fresh: boolean): Goods {
  const flat = (bw: number, bh: number, y: number, z: number, t: number, dirt = 0.15) => own(kit.paint(kit.place(sheet(bw, bh, 0.0008, 1), { at: [0, y, z] }), { tone: t, dirt }));
  const body = kit.paint(kit.paintWear(kit.paint(kit.place(block(w, HIGH, DEEP, 0.003), { at: [0, HIGH / 2, -DEEP] }), { tone }), { amount: fresh ? 0.2 : 0.75, dirt: 0.4, radius: 0.012 }), { dirt: 0.5, tone: tone - 0.3, where: ([, y]) => (fresh ? 0 : Math.max(0, 1 - y / 0.05) * 0.7) });
  const writing = [0, 1, 2].map((i) => { const long = w * (i ? 0.3 + random() * 0.22 : 0.5); return flat(long, i ? 0.0022 : 0.0042, 0.236 - i * 0.012, 0.0012, -0.6, 0); });
  return { leder: [own(body)], papier: [flat(w * 0.74, 0.062, 0.226, 0.0002, fresh ? 0.75 : 0.1 + random() * 0.4)], tafel: [...writing, own(kit.place(kit.lathe([[0, 0], [w * 0.17, 0], [0, 0.0006]], { segments: 10, bevel: 0 }), { at: [0, 0.07, 0.0002], rotate: [90, 0, 0] }))], samt: [flat(w * 1.02, 0.007, 0.135, 0.0003, -0.8)] };
}
/** Füllt von `from` bis `to` ohne Luft: Die Breiten gehen genau auf */
export function files(kit: Kit, seed: string, from: number, to: number, y: number, fresh = false): Goods {
  const random = kit.rng(seed), count = Math.round((to - from) / 0.066), raw = Array.from({ length: count }, () => 0.8 + random() * 0.4), k = (to - from) / raw.reduce((a, b) => a + b, 0);
  let x = from;
  return stack(...raw.map((r) => { const w = r * k, mid = x + w / 2; x += w; return put(kit, file(kit, w - 0.0012, fresh ? 0.25 : (random() - 0.5) * 0.7, random, fresh), { at: [mid, y + 0.0004, FRONT - (fresh ? 0 : random() * 0.0016)] }); }));
}
/** Buchstabe auf einem Schild in Silber, sitzt auf der Kante des Bodens */
export function letter(kit: Kit, text: string, x: number, y: number, z: number): Goods {
  const put3 = (g: BufferGeometry, off: number) => kit.place(g, { at: [x, y, z + off] }), wide = 0.05 + (text.length - 1) * 0.024;
  return { "stahl-blank": [kit.paintWear(put3(kit.extrude({ outline: kit.rect(wide, 0.044, 0.004, 2), holes: [kit.rect(wide - 0.008, 0.036, 0.002, 2)] }, { depth: 0.0024, bevel: 0.0007, segments: 1, rim: 0 }), 0), { amount: 0.5, dirt: 0.6, radius: 0.005 })], papier: [own(kit.paint(put3(sheet(wide - 0.007, 0.037, 0.0008, 6, 5), 0.0008), { tone: 0.6, dirt: 0.08 }))], tafel: [own(put3(capitals(kit, { text, at: [0, -0.0115], size: 0.023 }, 0), -0.0012))] };
}
