// Was die Wände erzählen: links die Tafeln aller, die bestanden haben, Zeile um Zeile, die letzten Zeilen warten noch.
// Über den Regalen zwei Scheiben für die beiden Handgriffe der Prüfung: links trennen, rechts verbinden.
import type { BufferGeometry } from "three";
import type { V2, V3 } from "../kit/solid.ts";
import type { Goods } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { DISC } from "./measures.ts";

const half = (r: number, from: number): V2[] => Array.from({ length: 19 }, (_, i): V2 => { const a = ((from + i * 10) * Math.PI) / 180; return [Math.cos(a) * r, Math.sin(a) * r]; });

/** Steinscheibe mit Messing: `split` zeigt zwei getrennte Hälften und Tropfen, sonst zwei verschlungene Ringe */
export function handwork(kit: Kit, split: boolean): Goods {
  const at: V3 = [split ? DISC.left : DISC.right, DISC.y, 0], disc = kit.lathe([[0, 0], [DISC.r, 0], [DISC.r, 0.035], [DISC.r - 0.03, 0.05], [DISC.r - 0.045, 0.034], [0, 0.034]], { segments: 40, bevel: 0.004 });
  const wire = (points: V2[], closed = false) => kit.tube(points.map(([x, y]): V3 => [x, y, 0.037]), 0.0062, { radial: 8, closed });
  const ring = (x: number) => wire(kit.circle(0.078, 28, [x, 0]), true);
  const drops = [0.075, 0, -0.075].map((y): BufferGeometry => kit.place(kit.lathe([[0, 0], [0.012, 0], [0.008, 0.008], [0, 0.01]], { segments: 12 }), { at: [0, y, 0.034], rotate: [90, 0, 0] }));
  const brass = split ? [wire([...half(0.105, 90), half(0.105, 90)[0]].map(([x, y]): V2 => [x - 0.035, y])), wire([...half(0.105, -90), half(0.105, -90)[0]].map(([x, y]): V2 => [x + 0.035, y])), ...drops] : [ring(-0.043), ring(0.043)];
  const set = (g: BufferGeometry) => kit.place(g, { at });
  return { stein: [set(kit.paint(kit.place(disc, { rotate: [90, 0, 0] }), { tone: -0.15, wear: 0.2 }))], messing: [set(kit.paint(kit.merge(brass), { wear: 0.45, dirt: 0.2 }))] };
}

/** Zwei hohe Schiefertafeln nebeneinander, Mitte bei x: je Zeile ein Messingstreifen für eine Person, unten rechts leere Zeilen */
export function roll(kit: Kit, x: number): Goods {
  const random = kit.rng("namen"), slate: BufferGeometry[] = [], brass: BufferGeometry[] = [], frame: BufferGeometry[] = [], w = 0.62, low = 1.42, high = 3.1, rows = 34;
  for (const [column, cx] of [x - 0.35, x + 0.35].entries()) {
    slate.push(kit.paint(kit.place(kit.refine(kit.bevelBox(w, high - low, 0.03, { bevel: 0.006, rim: 0 }), 0.2), { at: [cx, (low + high) / 2, 0.02] }), { tone: -0.95 }));
    for (let i = 0; i < rows; i++) {
      const y = high - 0.12 - i * ((high - low - 0.2) / rows);
      if (column && i > 24) { brass.push(...[-0.24, 0.24].map((dx) => kit.place(kit.bevelBox(0.008, 0.008, 0.006, { bevel: 0, rim: 0 }), { at: [cx + dx, y, 0.037] }))); continue; }
      const long = 0.36 + random() * 0.15;
      brass.push(kit.paint(kit.place(kit.bevelBox(long, 0.019, 0.004, { bevel: 0.001, segments: 1, rim: 0 }), { at: [cx - 0.255 + long / 2, y, 0.037] }), { dirt: 0.75 - (column * rows + i) / (rows * 2.6), wear: 0.2 }));
    }
  }
  for (const [y, h] of [[low - 0.05, 0.1], [high + 0.05, 0.12]]) frame.push(kit.paint(kit.place(kit.bevelBox(1.5, h, 0.09, { bevel: 0.02, rim: 0 }), { at: [x, y, 0.035] }), { tone: -0.1, wear: 0.15 }));
  return { stein: [...slate, ...frame], messing: brass };
}
