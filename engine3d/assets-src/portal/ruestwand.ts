// Rüstwand vor der Bühne: Handlauf, vier Füllungen mit Rauten, Sockel. In der Mitte bleibt das Loch für den Souffleurkasten.
// Auf dem Handlauf acht Rampenlichter unter Blechhauben, offen zur Bühne: Der Saal sieht nur den Schein darunter.
import type { BufferGeometry, Object3D } from "three";
import type { Kit } from "../kit/index.ts";
import { finish, type V2, type V3 } from "../kit/solid.ts";
import { strip } from "../buehne-huelle/leiste.ts";
import { MIDDLE } from "./rahmen.ts";

export const WALL = { left: 2.7, right: 6.9, front: 2.78, back: 2.606, top: 1.12 }, GAP = { left: 4.41, right: 5.19, sill: 0.3 };
/** Mitten der acht Lampen, aus den SVG-Mitten 620 bis 1300 umgerechnet. */
export const LAMPS = [3.02, 3.44, 3.86, 4.28, 5.33, 5.75, 6.17, 6.59] as const;
const LAMP_Z = 2.69, /** Luft unter der Haube, damit der Saal die Glut sieht. */ HOOD = 0.054;

export function apron(kit: Kit): { wood: BufferGeometry[]; brass: BufferGeometry[] } {
  const wood: BufferGeometry[] = [], brass: BufferGeometry[] = [], depth = WALL.front - WALL.back, mid = (WALL.front + WALL.back) / 2;
  const dress = (g: BufferGeometry, tone: number, amount = 0.9) => kit.paint(kit.paintWear(kit.uv(g, "grain", { along: "x", offset: [tone * 7, tone * 3] }), { amount, radius: 0.008 }), { tone });
  const put = (g: BufferGeometry, at: V3, tone = 0) => wood.push(kit.place(dress(g, tone), { at }));
  put(kit.bevelBox(WALL.right - WALL.left, GAP.sill, depth, { bevel: 0, rim: 0 }), [MIDDLE, GAP.sill / 2, mid], -0.2);
  // Sockel und Handlauf laufen als Profil durch, am Loch setzt der Handlauf aus
  const plinth: V2[] = [[0, -0.02], [0, 0.03], [0.115, 0.03], [0.13, 0.024], [0.142, 0.012], [0.16, 0.008], [0.165, 0]];
  wood.push(kit.paint(kit.place(dress(strip([[WALL.left, 0], [WALL.right, 0]], plinth, { step: 0.3, caps: true }), -0.15), { at: [0, 0, WALL.front] }), { dirt: 0.5, where: ([, y]) => Math.max(0, 1 - y / 0.12) }));
  const frame: V2[] = [[0, 0], [0.004, 0.014], [0.02, 0.02], [0.034, 0.012], [0.042, 0]], lozenge: V2[] = [[0, 0], [0.006, 0.013], [0.018, 0.013], [0.024, 0]], stud = kit.lathe([[0.02, 0], [0.021, 0.004], [0.012, 0.012], [0, 0.015]], { segments: 10, bevel: 0 });
  for (const [a, b] of [[WALL.left, GAP.left], [GAP.right, WALL.right]]) {
    const w = b - a, x = (a + b) / 2;
    put(kit.bevelBox(w, WALL.top - 0.05 - GAP.sill, depth, { bevel: 0.003, rim: 0 }), [x, (WALL.top - 0.05 + GAP.sill) / 2, mid]);
    put(kit.bevelBox(w, 0.034, depth + 0.05, { bevel: 0.007, rim: 0.012 }), [x, WALL.top - 0.017, mid + 0.012], 0.12);
    put(kit.bevelBox(w, 0.05, depth + 0.02, { bevel: 0.004, rim: 0 }), [x, WALL.top - 0.056, mid + 0.006], -0.1);
    for (const c of [a + w * 0.265, b - w * 0.265]) {
      const h = 0.36, field: V2[] = [[c - h, 0.24], [c + h, 0.24], [c + h, 0.98], [c - h, 0.98]], y = 0.61, tone = ((c * 13) % 1) * 0.16;
      wood.push(kit.place(dress(strip(field, frame, { closed: true, step: 0.25 }), 0.18), { at: [0, 0, WALL.front] }));
      const tile = kit.place(kit.extrude([[0, -0.29], [0.275, 0], [0, 0.29], [-0.275, 0]], { depth: 0.008, bevel: 0.003, segments: 1, rim: 0.006 }), { at: [c, y, WALL.front - 0.002] });
      wood.push(kit.paint(kit.paintWear(kit.uv(tile, "grain", { along: "y", offset: [c, 0] }), { amount: 0.5 }), { tone }), kit.place(dress(strip([[c, y - 0.31], [c + 0.294, y], [c, y + 0.31], [c - 0.294, y]], lozenge, { closed: true, step: 0.2 }), 0.25), { at: [0, 0, WALL.front] }));
      brass.push(kit.place(stud, { at: [c, y, WALL.front + 0.006], up: [0, 0, 1] }));
    }
  }
  // Drei Lüftungsschlitze unter dem Kasten, Kugeln an den Enden des Handlaufs
  for (const y of [0.17, 0.212, 0.254]) wood.push(kit.place(dress(strip([[4.5, 0], [5.1, 0]], [[0, 0], [0.003, 0.012], [0.02, 0.012], [0.024, 0]], { step: 0.3, caps: true }), 0.1), { at: [0, y, WALL.front] }));
  const ball = kit.lathe([[0, 0], [0.021, 0], [0.018, 0.008], [0.012, 0.014], [0.027, 0.03], [0.029, 0.042], [0.022, 0.06], [0, 0.068]], { segments: 14, bevel: 0 });
  for (const x of [WALL.left + 0.035, WALL.right - 0.035]) brass.push(kit.place(ball, { at: [x, WALL.top - 0.001, mid + 0.01] }));
  return { wood, brass };
}

/** Halbkugelige Haube, unten 5 cm Luft, hinten offen. Doppelte Wand, damit man auch hineinsehen kann. */
function hood(): BufferGeometry {
  const across = 10, up = 5, points: number[] = [], index: number[] = [], skin = (k: number) => { for (let i = 0; i <= across; i++) for (let j = 0; j <= up; j++) { const a = (i / across) * Math.PI, b = (j / up) * 118 * (Math.PI / 180), r = Math.cos(b), flare = 1 + 0.12 * Math.max(0, 1 - b * 3); points.push(-Math.cos(a) * 0.098 * k * (r > 0 ? r : 0) * flare - (r < 0 ? Math.cos(a) * 0.098 * k * -r : 0), Math.sin(b) * 0.082 * k, Math.sin(a) * r * (r > 0 ? flare : 1) * 0.068 * k); } };
  skin(1); skin(0.955);
  const n = up + 1, inner = (across + 1) * n;
  for (let i = 0; i < across; i++) for (let j = 0; j < up; j++) { const p = i * n + j, q = p + n; index.push(p, q, q + 1, p, q + 1, p + 1); const c = p + inner, d = q + inner; index.push(c, d + 1, d, c, c + 1, d + 1); }
  const seam = (list: number[]) => { for (let i = 0; i < list.length - 1; i++) { const [a, b] = [list[i], list[i + 1]]; index.push(a, a + inner, b, b, a + inner, b + inner); } };
  seam(Array.from({ length: across + 1 }, (_, i) => i * n));
  return finish({ points, index }, { crease: 45 });
}

export function lamps(kit: Kit): { iron: BufferGeometry[]; brass: BufferGeometry[]; glow: BufferGeometry[]; markers: Object3D[] } {
  const cap = kit.paint(kit.paintWear(hood(), { amount: 0.75 }), { dirt: 0.2 }), iron: BufferGeometry[] = [], brass: BufferGeometry[] = [], glow: BufferGeometry[] = [], markers: Object3D[] = [], y = WALL.top;
  const rim = kit.tube(Array.from({ length: 11 }, (_, i): V3 => { const a = (i / 10) * Math.PI; return [-Math.cos(a) * 0.112, 0, Math.sin(a) * 0.078]; }), 0.004, { radial: 5 });
  const foot = kit.lathe([[0, 0], [0.03, 0], [0.03, 0.006], [0.018, 0.012], [0.018, 0.02], [0, 0.02]], { segments: 12, bevel: 0 }), bulb = kit.lathe([[0, 0], [0.013, 0], [0.026, 0.016], [0.03, 0.032], [0.024, 0.05], [0, 0.06]], { segments: 10, bevel: 0 }), leg = kit.bevelBox(0.014, 0.07, 0.004, { bevel: 0 });
  const random = kit.rng("rampe");
  LAMPS.forEach((x, i) => {
    const turn = (random() - 0.5) * 9, put = (g: BufferGeometry, at: V3): BufferGeometry => kit.place(kit.place(g, { at }), { at: [x, y, LAMP_Z], rotate: [0, turn, 0] });
    iron.push(put(cap, [0, HOOD, 0]), ...[-1, 1].map((s) => put(kit.place(leg, { rotate: [0, 90, 0] }), [s * 0.103, 0.034, 0.004])));
    brass.push(put(rim, [0, HOOD, 0]), put(foot, [0, -0.001, 0.022]));
    glow.push(put(bulb, [0, 0.012, 0.022]));
    markers.push(kit.marker("light", `rampe-${i + 1}`, [x, y + 0.05, LAMP_Z - 0.02], [0, 0.7, -1]), kit.marker("emit", `rampe-${i + 1}`, [x, y + 0.08, LAMP_Z - 0.03], [0, 1, 0]));
  });
  return { iron, brass, glow, markers };
}
