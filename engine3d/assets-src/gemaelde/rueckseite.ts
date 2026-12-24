// Von innen sieht man die Rückseite des Rahmens: einen Keilrahmen aus Rohholz, darum die umgeschlagene Leinwand mit Nägeln,
// Keile und Winkeleisen in den Ecken, ein Zettel. Alles bei z < 0, sichtbar von −Z.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit/types.ts";
import { finish, type V2, type V3 } from "../kit/solid.ts";
import { facesFront } from "../kit/statue.ts";
import { OPENING, REAR } from "./masse.ts";
import { dome } from "./schnitzwerk.ts";

const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
const clamp = (v: number) => Math.max(0, Math.min(1, v));
type Rear = { wood: BufferGeometry[]; canvas: BufferGeometry[]; iron: BufferGeometry[] };

export function rear(kit: Kit): Rear {
  const { width: w, front, back } = REAR, { half, top, bottom } = OPENING, out = half + w, head = top + w, thick = front - back, foot = bottom - 0.1, random = kit.rng("rueckseite");
  // Zeichnen wie von innen gesehen (x nach rechts, Blick nach +Z), dann umdrehen: `turn` legt es mit der Schauseite auf `back`.
  const turn = (g: BufferGeometry, lift = 0) => kit.place(g, { at: [0, 0, back - lift], rotate: [0, 180, 0] });
  /** Rohholz: hell, gemasert, Äste dunkler, unten feucht. */
  // Dunkel und verstaubt: Die Abendsonne scheint senkrecht darauf, blankes Holz und helle Leinwand würden lachsrosa.
  const raw = (g: BufferGeometry, tone: number) => { kit.paint(g, { wear: 0.25, dirt: 0.45, tone: tone - 0.8 }); kit.paint(g, { wear: 0.4, where: ([x, y]) => clamp(kit.noise(x * 5, y * 5, tone * 9) * 3 - 1.7) }); return own(kit.paint(g, { dirt: 0.6, where: ([, y]) => clamp(1 - (y - bottom) / 0.35) })); };
  // Leisten auf Gehrung, 3 mm Fuge. Innen stehen sie genau auf der Kante der Öffnung.
  const slat = (outline: V2[], tone: number) => raw(turn(kit.uv(kit.refine(kit.extrude(outline, { depth: thick, bevel: 0.006, segments: 1, rim: 0 }), 0.9), "grain", { offset: [tone * 3, tone] }), -thick), tone);
  const gap = 0.0015, post = (s: number): V2[] => { const p: V2[] = [[half, foot], [out, foot], [out, head - gap * 2], [half, top - gap * 2]]; return s > 0 ? p : p.map(([x, y]): V2 => [-x, y]).reverse(); };
  const wood = [slat(post(1), 0.35), slat(post(-1), 0.15), slat([[-half, top + gap], [half, top + gap], [out, head], [-out, head]], 0.25)];

  // Leinwand: um die Außenkante geschlagen, der Rand ausgefranst geschnitten, an den Ecken gefaltet
  const edge = 0.085, canvas: BufferGeometry[] = [], fold = (from: V2, to: V2, inward: V2) => {
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]), n = Math.round(length / 0.11), points: number[] = [], index: number[] = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = from[0] + (to[0] - from[0]) * t, y = from[1] + (to[1] - from[1]) * t, deep = edge * (1 + 0.16 * Math.sin(y * 2.3 + x * 1.7) + 0.12 * (random() - 0.5) + (random() < 0.12 ? -0.3 : 0)), swell = 0.0022 + 0.0016 * Math.sin(i * 2.1);
      for (const [d, z] of [[-0.007, thick * 0.55], [-0.008, -0.003], [0.004, -0.007], [deep * 0.55, -swell - 0.002], [deep, -0.0008]]) points.push(x + inward[0] * d, y + inward[1] * d, -z);
    }
    for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const a = i * 5 + k; index.push(a, a + 5, a + 6, a, a + 6, a + 1); }
    const g = finish({ points, index }, { crease: 60 });
    kit.paint(g, { tone: -0.9, dirt: 0.4 }); kit.paint(g, { dirt: 0.8, where: ([px, py]) => clamp(kit.noise(px * 4, py * 4, 1) * 2 - 0.8) });
    canvas.push(turn(own(g)));
  };
  fold([out, foot], [out, head], [-1, 0]); fold([out, head], [-out, head], [0, -1]); fold([-out, head], [-out, foot], [1, 0]);
  const tack = dome([0.01, 0.01, 0.006], 6, false), tacks: V3[] = [];
  for (let y = foot + 0.18; y < head - 0.06; y += 0.17) for (const s of [-1, 1]) tacks.push([s * (out - 0.03 - 0.012 * random()), y + 0.02 * random(), 0.008]);
  for (let x = -out + 0.14; x < out - 0.08; x += 0.17) tacks.push([x + 0.02 * random(), head - 0.03 - 0.012 * random(), 0.008]);
  const iron = tacks.map((at) => turn(kit.place(tack, { at })));

  // Zwei Keile je Ecke, in den Schlitz der Gehrung getrieben
  for (const s of [-1, 1]) for (const k of [0, 1]) {
    const wedge = kit.extrude([[0, -0.024], [0.1, -0.009], [0.1, 0.009], [0, 0.024]], { depth: 0.022, bevel: 0.002, segments: 1, rim: 0 }), a = k ? 74 : 16;
    wood.push(raw(turn(kit.place(wedge, { at: [s * (half + 0.016), top + 0.016, 0.0005], rotate: [0, 0, s > 0 ? a : 180 - a] })), 0.7));
  }
  // Winkeleisen über beiden Ecken, je Schenkel drei Schrauben
  for (const s of [-1, 1]) {
    const x0 = half + 0.112, y1 = top + 0.152, L = 0.34, b = 0.04, shape: V2[] = [[x0 - L, y1 - b], [x0, y1 - b], [x0, y1 - L], [x0 + b, y1 - L], [x0 + b, y1], [x0 - L, y1]];
    const bracket = kit.extrude(s > 0 ? shape : shape.map(([x, y]): V2 => [-x, y]).reverse(), { depth: 0.006, bevel: 0.0012, segments: 1, rim: 0, round: 0.004 });
    const screws = kit.rivets(([[x0 - L + 0.03, y1 - b / 2], [x0 - L / 2, y1 - b / 2], [x0 + b / 2, y1 - L / 2], [x0 + b / 2, y1 - L + 0.03]] as V2[]).map(([x, y]): V3 => [s * x, y, 0.006]), { radius: 0.0085, height: 0.004, segments: 6 });
    iron.push(turn(own(kit.paint(bracket, { wear: 0.7, where: ([x, y]) => 0.4 + 0.6 * kit.noise(x * 20, y * 20, 4) }))), turn(screws));
  }
  // Zettel am linken Holm in Augenhöhe: Titel und Schreibmaschinenzeilen, eine Ecke steht ab
  const zx = -(half + 0.098), zy = 1.72, pw = 0.16, ph = 0.2, cols = 4, rows = 5, paper = finish({
    points: Array.from({ length: (rows + 1) * (cols + 1) }, (_, i): V3 => { const u = (i % (cols + 1)) / cols, v = Math.floor(i / (cols + 1)) / rows, curl = Math.max(0, u + (1 - v) - 1.45); return [(u - 0.5) * pw, (v - 0.5) * ph, 0.003 + curl * curl * 0.09]; }).flat(),
    index: Array.from({ length: rows * cols }, (_, i) => { const a = Math.floor(i / cols) * (cols + 1) + (i % cols); return [a, a + 1, a + cols + 2, a, a + cols + 2, a + cols + 1]; }).flat(),
  }, { crease: 80 });
  kit.paint(paper, { tone: 1 });
  const tilt = (g: BufferGeometry) => turn(kit.place(g, { at: [zx, zy, 0], rotate: [0, 0, -3.5] }));
  canvas.push(tilt(own(paper)));
  const line = (y: number, l: number, h = 0.004) => kit.place(kit.bevelBox(l, h, 0.0006, { bevel: 0 }), { at: [-0.062 + l / 2, y, 0.0042] });
  iron.push(tilt(kit.place(facesFront(kit.text7("FLUCHTPUNKT", { height: 0.0145, depth: 0.0008, bevel: 0, weight: 0.16, spacing: 0.24 })), { at: [0, 0.058, 0.0035] })), ...[[0.034, 0.124, 0.002], [0.012, 0.1], [-0.006, 0.112], [-0.024, 0.07]].map(([y, l, h]) => tilt(line(y, l, h))), tilt(kit.rivets([[0, 0.092, 0.003]], { radius: 0.006, segments: 6 })));
  return { wood, canvas, iron };
}
