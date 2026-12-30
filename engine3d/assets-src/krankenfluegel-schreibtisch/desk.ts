// Der Tisch selbst: zwei Unterschränke aus hellem Holz, dazwischen Platz für die Knie. Gebaut mit dem Sitzplatz nach +Z und der Breite
// entlang X, `index.ts` dreht ihn an seine Wand.
import type { BufferGeometry } from "three";
import { moulding, panel, plank } from "../kit/joinery.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Goods } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { own, pale } from "./things.ts";

export const DESK = { w: 1.3, d: 0.8, high: 0.78, top: 0.032 } as const;
const BODY = { d: 0.7, low: 0.07, high: 0.735, w: 0.36 } as const, X = DESK.w / 2 - 0.035 - BODY.w / 2, FACE = BODY.d / 2;

/** Porzellanknopf auf einem Eisenteller */
function knob(kit: Kit, at: V3): Goods {
  const turn = (g: BufferGeometry) => kit.place(g, { at, rotate: [90, 0, 0] });
  return {
    stein: [own(kit.paint(turn(kit.lathe([[0, 0.004], [0.007, 0.004], [0.0075, 0.012], [0.0135, 0.019], [0.0145, 0.025], [0.011, 0.03], [0, 0.0315]], { segments: 18, bevel: 0, crease: 60 })), { tone: 0.5, dirt: 0.9 }))],
    gusseisen: [turn(kit.lathe([[0, 0], [0.013, 0], [0.012, 0.004], [0, 0.0045]], { segments: 16, bevel: 0 }))],
  };
}
/** Unterschrank: Schubladen vorn, gestemmte Seite nach außen, Sockel */
function pedestal(kit: Kit, side: -1 | 1, holz: BufferGeometry[], knobs: Goods[]): void {
  const { d, low, high, w } = BODY, h = high - low, mid = (high + low) / 2, x = side * X, put = (g: BufferGeometry, at: V3, turn: number, tone: number, seed = "hell") => holz.push(pale(kit, kit.place(kit.refine(g, 0.2), { at, rotate: [0, turn, 0] }), tone, seed));
  holz.push(own(kit.paint(kit.place(kit.bevelBox(w - 0.02, h, d - 0.02, { bevel: 0 }), { at: [x, mid, 0] }), { tone: -0.7, dirt: 0.3 })));
  // Front: drei Schubladen, die unterste höher. Eine steht einen Fingerbreit offen.
  for (const s of [-1, 1]) put(plank(kit, 0.03, h, 0.022, `pfosten/${side}/${s}`), [x + s * (w / 2 - 0.015), mid, FACE - 0.012], 0, -0.12);
  const rows = [0.15, 0.2, 0.255], gap = (h - rows.reduce((a, b) => a + b)) / 4;
  let y = high;
  rows.forEach((tall, i) => {
    const out = side > 0 && i === 0 ? 0.022 : 0.002, wide = w - 0.066;
    put(plank(kit, w - 0.06, gap, 0.02, `steg/${side}/${i}`), [x, y - gap / 2, FACE - 0.012], 0, -0.16); y -= gap;
    const { frame, field } = panel(kit, wide - 0.03, tall - 0.034, { deep: 0.009, step: 0.1, seed: `lade/${side}/${i}` }), at: V3 = [x, y - tall / 2, FACE + out];
    put(kit.place(kit.board(wide, tall - 0.004, 0.018, { bevel: 0.003, segments: 1, rim: 0 }), {}), [at[0], at[1], at[2] - 0.0125], 0, -0.1, `kasten/${i}`);
    for (const g of [frame, field]) put(g, [at[0], at[1], at[2] + 0.0055], 0, i % 2 ? 0.02 : 0.1, `feld/${i}`);
    knobs.push(knob(kit, [x, at[1], at[2] - 0.0025])); y -= tall;
  });
  put(plank(kit, w - 0.06, gap, 0.02, `steg/${side}/u`), [x, low + gap / 2, FACE - 0.012], 0, -0.16);
  // Außenseite mit Rahmen und Füllung, zur Kniekammer glattes Brett
  const sx = x + side * (w / 2), { frame, field } = panel(kit, d - 0.15, h - 0.15, { grain: "y", step: 0.1, seed: `seite/${side}` });
  for (const g of [frame, field]) put(g, [sx, mid, 0], side * 90, 0, `seite/${side}`);
  for (const s of [-1, 1]) { put(plank(kit, 0.075, h, 0.022, `stolle/${side}/${s}`), [sx - side * 0.012, mid, s * (d / 2 - 0.0375)], side * 90, -0.08); put(plank(kit, d - 0.15, 0.075, 0.0218, `riegel/${side}/${s}`), [sx - side * 0.012, mid + s * (h / 2 - 0.0375), 0], side * 90, -0.05); }
  put(plank(kit, d, h, 0.02, `innen/${side}`), [x - side * (w / 2 - 0.01), mid, 0], -side * 90, -0.25);
  holz.push(...moulding(kit, { w: w + 0.012, d: d + 0.012 }, [[0, 0], [0, 0.052], [0.006, 0.06], [0.018, 0.078]], { step: 0.14, seed: `sockel/${side}` }).map((g) => pale(kit, kit.place(g, { at: [x, 0, 0] }), -0.35)));
}
/** Platte aus drei Brettern mit rundgegriffener Kante, hell gescheuert */
function board(kit: Kit): BufferGeometry[] {
  const { w, d, high, top } = DESK, deep = [0.27, 0.262, 0.262], out: BufferGeometry[] = []; let z = -d / 2;
  deep.forEach((t, i) => {
    const g = kit.place(kit.refine(kit.board(w, top, t + 0.004, { bevel: 0.005, segments: 2, rim: 0.012 }), i === 2 ? 0.1 : 0.17), { at: [0, high - top / 2, z + (t + 0.004) / 2] }); z += t + 0.003;
    pale(kit, g, 0.12 + (i % 2) * 0.1, `platte/${i}`);
    // Vorn, wo die Ellbogen liegen, ist die Platte blank
    kit.paint(g, { tone: 0.7, wear: 0.35, where: ([x, y, q]) => (y > high - 0.004 ? 0.75 * Math.exp(-(((q - 0.32) / 0.13) ** 2)) * (0.5 + 0.7 * kit.noise(x * 7, q * 20, 3)) : 0) });
    out.push(own(g));
  });
  // Ränder von Tassen und ein Tintenfleck, als dunkles Holz einen Hauch über der Platte
  const stain = (line: readonly V2[], x: number, q: number, k: number) => own(kit.paint(kit.deform(kit.lathe(line, { segments: 30, bevel: 0, crease: 80 }), (p) => { const r = 1 + 0.05 * (kit.noise(p.x * 40 + k, p.z * 40, k) - 0.5); p.x = x + p.x * r; p.z = q + p.z * r; }), { tone: -0.55, dirt: 0.4 }));
  const ring: V2[] = [[0.0345, high], [0.0342, high + 0.0003], [0.0318, high + 0.0003], [0.0315, high]];
  return [...out, stain(ring, 0.4, -0.1, 1), stain(ring, 0.27, -0.24, 5), stain(ring, 0.47, 0.13, 8), stain([[0.021, high], [0.02, high + 0.0003], [0, high + 0.0003]], -0.015, -0.255, 3)];
}
export function desk(kit: Kit): Goods[] {
  const holz: BufferGeometry[] = [], knobs: Goods[] = [];
  pedestal(kit, -1, holz, knobs); pedestal(kit, 1, holz, knobs);
  const put = (g: BufferGeometry, at: V3, turn: number, tone: number) => holz.push(pale(kit, kit.place(kit.refine(g, 0.2), { at, rotate: [0, turn, 0] }), tone));
  const knee = DESK.w - 0.07 - 2 * BODY.w;
  // Blende über der Kniekammer, Rückwand bis fast zum Boden
  put(plank(kit, knee, 0.085, 0.02, "blende"), [0, BODY.high - 0.0425, FACE - 0.03], 0, -0.1);
  put(plank(kit, knee, 0.5, 0.02, "rueckwand"), [0, BODY.high - 0.25, -FACE + 0.1], 0, -0.4);
  holz.push(...moulding(kit, { w: DESK.w - 0.02, d: DESK.d - 0.02 }, [[0.034, BODY.high - 0.016], [0.026, BODY.high - 0.004], [0.012, DESK.high - DESK.top + 0.0005]], { step: 0.14, seed: "kehle" }).map((g) => pale(kit, g, -0.2)));
  return [{ holz: [...holz, ...board(kit)] }, ...knobs];
}
