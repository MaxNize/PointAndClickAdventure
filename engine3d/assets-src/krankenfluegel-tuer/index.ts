// Tür zur Treppe an der rechten Wand, geht nie auf: Bohlen mit Eisenbändern, oben eine kleine vergitterte Scheibe, darum ein Rahmen aus
// Kalkstein mit Rundbogen wie an den Fenstern. Ursprung: Mitte der Schwelle, die Wand liegt bei x = +0,12, Blick nach −X.
import type { BufferGeometry } from "three";
import { block, heads } from "../kit/doorway.ts";
import { handled } from "../kit/doorframe.ts";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Goods } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { linen } from "../krankenfluegel-bett-1/bedding.ts";
import { arch } from "../krankenfluegel-huelle/measures.ts";
import { enamelled, laid, penned } from "../krankenfluegel-nachttische/crockery.ts";

// Gebaut vor der Wand bei z = 0 mit Blick nach +Z. Das Blatt sitzt vor der Holzverkleidung, die läuft hinter der Tür durch.
const HALF = 0.46, SPRING = 1.86, RIM = 0.16, LEAF = 0.08, OUT = 0.17, GRIP: V2 = [0.34, 1.04];
const PANE = { y: 1.78, w: 0.24, h: 0.34 } as const;
const topAt = (x: number): number => SPRING + Math.sqrt(Math.max(0, (HALF - 0.004) ** 2 - x * x));

const STONES = 9;
/** Stein Nummer `i` im Bogen, der mittlere ist der Schlussstein und steht rundum vor */
function voussoir(i: number, key: boolean): V2[] {
  const from = (Math.PI * i) / STONES + 0.004, to = (Math.PI * (i + 1)) / STONES - 0.004, mid = (from + to) / 2, near = HALF - (key ? 0.012 : 0), far = HALF + RIM + (key ? 0.05 : (i % 2) * 0.02);
  return ([[near, from], [far, from], [far, mid], [far, to], [near, to], [near, mid]] as const).map(([r, a]): V2 => [Math.cos(a) * r, SPRING + Math.sin(a) * r]);
}
/** Steine eines Pfostens von unten nach oben: Der unterste ist der breiteste, Reste unter 14 cm gehen im letzten auf */
function post(random: () => number, side: number, add: (line: V2[], deep: number) => void): void {
  for (let i = 0, y = 0; y < SPRING - 0.01; i++) {
    const foot = i === 0, h = foot ? 0.3 : Math.min(0.26 + random() * 0.08, SPRING - y), high = SPRING - y - h < 0.14 ? SPRING - y : h, wide = RIM + ((i + 1) % 2) * 0.035 - (foot ? 0 : 0.01);
    const a = Math.min(side * HALF, side * (HALF + wide)), b = a + wide;
    add([[a, y + 0.002], [b, y + 0.002], [b, y + high - 0.002], [a, y + high - 0.002]], foot ? OUT + 0.02 : OUT);
    y += high;
  }
}
/** Bogensteine mit offenen Fugen, dazu die beiden Pfosten */
function surround(kit: Kit): BufferGeometry[] {
  const random = kit.rng("steine"), out: BufferGeometry[] = [], add = (line: V2[], deep: number) => void out.push(linen(kit, kit.extrude(line, { depth: deep + (random() - 0.5) * 0.008, bevel: 0.008, segments: 1, rim: 0.012 }), 0.12 + random() * 0.2));
  for (const side of [-1, 1]) post(random, side, add);
  for (let i = 0; i < STONES; i++) { const key = i === (STONES - 1) / 2; add(voussoir(i, key), key ? OUT + 0.025 : OUT); }
  return out;
}
/** Sechs Bohlen bis zum Bogen, zwei davon mit dem Ausschnitt der Scheibe, vorn drei Querhölzer */
function leaf(kit: Kit): BufferGeometry[] {
  const n = 6, w = (HALF * 2 - 0.008) / n, out: BufferGeometry[] = [], random = kit.rng("bohlen"), lo = PANE.y - PANE.h / 2, hi = PANE.y + PANE.h / 2;
  const plankOf = (a: number, b: number, bottom: number, top: (x: number) => number) => out.push(handled(kit, kit.refine(kit.place(kit.extrude([[a, bottom], [b, bottom], [b, top(b)], [(a + b) / 2, top((a + b) / 2)], [a, top(a)]], { depth: 0.03, bevel: 0.006, segments: 1, rim: 0, along: "y" }), { at: [0, 0, LEAF - 0.012] }), 0.34), -0.05 + random() * 0.3, GRIP, 0.55));
  for (let i = 0; i < n; i++) {
    const a = -HALF + 0.004 + i * w + 0.0015, b = a + w - 0.003, cut = Math.abs((a + b) / 2) < PANE.w / 2;
    if (cut) { plankOf(a, b, 0.02, () => lo); plankOf(a, b, hi, topAt); } else plankOf(a, b, 0.02, topAt);
  }
  for (const [y, h] of [[0.2, 0.13], [1.28, 0.12]] as const) out.push(handled(kit, kit.place(kit.board(HALF * 2 - 0.05, h, 0.026, { bevel: 0.007, rim: 0 }), { at: [0, y, LEAF + 0.03] }), 0.2, GRIP));
  for (const s of [-1, 1]) out.push(handled(kit, kit.place(kit.board(0.03, PANE.h + 0.06, 0.03, { bevel: 0.006, rim: 0 }), { at: [s * (PANE.w / 2 + 0.05), PANE.y, LEAF + 0.026] }), 0.3, GRIP), handled(kit, kit.place(kit.board(PANE.w + 0.13, 0.03, 0.03, { bevel: 0.006, rim: 0 }), { at: [0, PANE.y + s * (PANE.h / 2 + 0.015), LEAF + 0.026] }), 0.3, GRIP));
  return out;
}
/** Bänder, Ring und das Kreuz vor der Scheibe */
function iron(kit: Kit): BufferGeometry[] {
  const out: BufferGeometry[] = [], z = LEAF + 0.043;
  for (const y of [0.2, 1.28]) {
    const tip: V2[] = [[-HALF + 0.01, y - 0.026], [0.16, y - 0.018], [0.2, y - 0.03], [0.25, y], [0.2, y + 0.03], [0.16, y + 0.018], [-HALF + 0.01, y + 0.026]];
    out.push(kit.place(kit.extrude(tip, { depth: 0.006, bevel: 0.002, segments: 1, rim: 0 }), { at: [0, 0, z] }), kit.place(kit.lathe([[0, -0.05], [0.014, -0.05], [0.014, 0.05], [0, 0.05]], { segments: 12, bevel: 0.002 }), { at: [-HALF + 0.012, y, z + 0.004] }));
    out.push(heads(kit, [-0.36, -0.24, -0.12, 0, 0.12].map((x): V2 => [x, y]), z + 0.006, 0.009));
  }
  out.push(kit.place(kit.extrude(kit.rect(0.07, 0.2, 0.02, 3), { depth: 0.007, bevel: 0.002, segments: 1, rim: 0 }), { at: [GRIP[0], GRIP[1], LEAF + 0.017] }));
  out.push(kit.place(kit.tube(kit.circle(0.046, 20).map(([x, y]): V3 => [x, y, 0]), 0.0065, { closed: true, radial: 8 }), { at: [GRIP[0], GRIP[1] - 0.02, LEAF + 0.036], rotate: [-12, 0, 0] }), kit.place(kit.lathe([[0, 0], [0.014, 0], [0.012, 0.02], [0, 0.024]], { segments: 10, bevel: 0 }), { at: [GRIP[0], GRIP[1] + 0.026, LEAF + 0.022], rotate: [90, 0, 0] }));
  for (const x of [-0.04, 0.04]) out.push(kit.tube([[x, PANE.y - PANE.h / 2, LEAF + 0.024], [x, PANE.y + PANE.h / 2, LEAF + 0.024]], 0.006, { radial: 7 }));
  out.push(kit.tube([[-PANE.w / 2, PANE.y, LEAF + 0.024], [PANE.w / 2, PANE.y, LEAF + 0.024]], 0.006, { radial: 7 }));
  return out;
}
/** Emailleschild unter der Scheibe */
const sign = (kit: Kit): Goods => ({ stein: [kit.place(enamelled(kit, kit.extrude(kit.rect(0.3, 0.085, 0.02, 3), { depth: 0.006, bevel: 0.002, segments: 1, rim: 0 }), 0.0425), { at: [0, 1.52, LEAF + 0.018] })], tafel: [kit.place(penned(kit, "Treppe", 0.034), { at: [0, 1.504, LEAF + 0.0256] })] });

export default defineAsset({
  id: "krankenfluegel-tuer",
  budget: { triangles: 18000, size: [0.25, 2.58, 1.34], tolerance: 0.12 },
  build(kit) {
    kit.ambient({ distance: 0.25, growth: 0.03, wall: false, ground: true });
    const dark = kit.paint(kit.place(kit.extrude(arch(HALF, SPRING), { depth: 0.012, bevel: 0, rim: 0 }), { at: [0, 0.01, LEAF - 0.034] }), { tone: -1, dirt: 0.6 });
    const pane = kit.paint(kit.place(block(PANE.w + 0.02, PANE.h + 0.02, 0.006), { at: [0, PANE.y, LEAF - 0.012] }), { dirt: 0.55 });
    const step = linen(kit, kit.place(kit.refine(kit.board(HALF * 2 + 0.02, 0.03, OUT + 0.05, { bevel: 0.008, rim: 0 }), 0.2), { at: [0, 0.008, (OUT + 0.05) / 2] }), 0.4);
    const board = sign(kit), goods: Goods = { "holz-dunkel": [dark], holz: leaf(kit), stein: [...surround(kit), step, ...board.stein!], "eisen-matt": iron(kit).map((g) => kit.paint(g, { tone: -0.7, dirt: 0.4 })), "glas-rauch": [pane], tafel: board.tafel! };
    const turned = Object.fromEntries(Object.entries(goods).map(([name, list]) => [name, list!.map((g) => kit.place(g, { rotate: [0, -90, 0], at: [0.12, 0, 0] }))])) as Goods;
    return kit.group(...laid(kit, turned), kit.hotspot("hotspot-tuer", kit.place(kit.bevelBox(0.3, 2.6, 1.3, { bevel: 0 }), { at: [0, 1.3, 0] })));
  },
});
