// Trockenleine: zwei Wandarme aus Eisen, dazwischen eine Schnur mit sieben Druckbögen, an Holzklammern aufgehängt.
// Ursprung: Berührung mit der Rückwand am Boden, +Z in den Raum. Die Arme setzen unter dem Ansatz eines Gewölbes an und tragen die Schnur frei davor.
import type { BufferGeometry } from "three";
import { cast, studs } from "../kit/fittings.ts";
import { defineAsset } from "../kit/index.ts";
import { paper } from "../kit/paper.ts";
import { finish, type V2, type V3 } from "../kit/solid.ts";
import { type Goods, put, shelve, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";

const LINE = { half: 1.69, high: 2.345, sag: 0.05, out: 0.7 } as const, SHEETS = 7, SHEET = { wide: 0.4, high: 0.385 } as const;
/** Höhe der Schnur an der Stelle x */
const cordAt = (x: number): number => LINE.high - LINE.sag * (1 - (x / LINE.half) ** 2);
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };

/** Buchstaben aus Balken in einem Feld von 1 × 1: links, rechts, oben, Mitte, unten, Stamm. Von weitem liest man eine Zeile, keine Schrift */
const BARS: Record<string, readonly [number, number, number, number]> = { l: [0, 0, 0.26, 1], r: [0.74, 0, 1, 1], t: [0, 0.86, 1, 1], m: [0, 0.44, 1, 0.58], b: [0, 0, 1, 0.14], s: [0.37, 0, 0.63, 1], c: [0.43, 0.36, 0.57, 0.86], u: [0.74, 0.5, 1, 1], d: [0.74, 0, 1, 0.42] };
const LETTERS: Record<string, string> = { D: "lrtb", I: "s", E: "ltmb", N: "lrt", T: "ts", R: "ltmud", A: "lrtm", G: "ltbd", K: "lmud", O: "lrtb", M: "lrtc", S: "tmbd", U: "lrb", B: "lrtmb" };
const PRINT = ["DIE EINEN TRAGEN KRONEN", "DIE ANDERN KNIEN IM STAUB"], TYPE = { long: 0.32, high: 0.044, rows: [0.2, 0.105] } as const;

function print(): BufferGeometry {
  const points: number[] = [], index: number[] = [];
  PRINT.forEach((text, j) => {
    const step = TYPE.long / text.length, wide = step * 0.76;
    [...text].forEach((char, i) => {
      for (const key of LETTERS[char] ?? "") {
        const [x0, y0, x1, y1] = BARS[key]!, x = -TYPE.long / 2 + i * step, y = TYPE.rows[j]!, n = points.length / 3;
        for (const [u, v] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] as const) points.push(x + u * wide, y + v * TYPE.high, 0);
        index.push(n, n + 1, n + 2, n, n + 2, n + 3);
      }
    });
  });
  // Die Maschen des Bogens sind gröber als die Schrift, sie liegt deshalb einen guten Millimeter darüber
  return finish({ points, index }, { crease: 60 }).translate(0, 0, 0.0014);
}

function sheet(kit: Kit, i: number): Goods {
  const random = kit.rng(`bogen/${i}`), { wide, high } = SHEET, roll = 0.012 + random() * 0.03, lean = (random() - 0.5) * 0.05;
  // Oben glatt an den Klammern, unten rollt sich der trocknende Bogen nach vorn
  const curl = (x: number, y: number) => { const t = 1 - y / high; return roll * t * t * (1 + 0.8 * Math.cos((x / wide) * Math.PI * 2 + i)) + lean * t * (x / wide); };
  const page = paper(kit, { wide, high, seed: `druck/${i}`, tone: 0.75 + random() * 0.2, worn: 0, step: 0.042, curl }), ink = own(kit.paint(page.lay([print()]), { tone: -0.5 }));
  const x = -LINE.half + 0.24 + (i * (LINE.half * 2 - 0.48)) / (SHEETS - 1), slope = (2 * LINE.sag * x) / LINE.half ** 2, pegs = [-1, 1].map((s) => peg(kit, [s * (wide / 2 - 0.045), high - 0.002, 0.002], (random() - 0.5) * 14));
  return put(kit, stack({ papier: [page.page], tafel: [ink] }, ...pegs), { at: [x, cordAt(x) - high + 0.006, LINE.out], rotate: [0, (random() - 0.5) * 7, (slope * 180) / Math.PI + (random() - 0.5) * 1.6] });
}
/** Holzklammer mit Schlitz, sitzt auf Schnur und Papier */
function peg(kit: Kit, at: V3, turn: number): Goods {
  const legs = [-1, 1].map((s) => kit.place(kit.bevelBox(0.013, 0.062, 0.0055, { bevel: 0 }), { at: [0, -0.004, s * 0.0055] })), top = kit.place(kit.bevelBox(0.014, 0.014, 0.017, { bevel: 0.002, rim: 0, segments: 1 }), { at: [0, 0.031, 0] });
  return { holz: [...legs, top].map((g) => own(kit.paint(kit.place(g, { at, rotate: [0, 0, turn] }), { tone: 0.5, dirt: 0.15 }))) };
}

/** Wandarm: Platte unter 1,8 m, daraus ein Bogen nach vorn oben, eine Strebe und die Öse für die Schnur */
function bracket(kit: Kit, side: number): Goods {
  const x = side * LINE.half, plate = kit.place(kit.bevelBox(0.05, 0.34, 0.012, { bevel: 0.003, rim: 0, segments: 1 }), { at: [x, 1.6, 0.006] });
  const main = kit.curve([[0.008, 1.7], [0.3, 1.76], [0.56, 1.99], [LINE.out, LINE.high - 0.012]], 5).map(([z, y]: V2): V3 => [x, y, z]);
  const strut = kit.curve([[0.008, 1.47], [0.16, 1.55], [0.3, 1.72], [0.365, 1.8]], 4).map(([z, y]: V2): V3 => [x, y, z]);
  const eye = kit.place(kit.tube(kit.ring(0.014, 10, { axis: "x" }), 0.004, { radial: 5, closed: true, bend: 0 }), { at: [x, LINE.high, LINE.out] });
  return { gusseisen: [cast(plate), cast(kit.tube(main, 0.0105, { radial: 7, bend: 0 }), { wear: 0.3 }), cast(kit.tube(strut, 0.008, { radial: 6, bend: 0 }), { wear: 0.3 }), cast(eye)], nietenstahl: [studs([1.47, 1.73].map((y): [V3, V3] => [[x, y, 0.012], [0, 0, 1]]), 0.009)] };
}
function cord(kit: Kit): BufferGeometry[] {
  const path = Array.from({ length: 15 }, (_, i): V3 => { const x = -LINE.half + (i * LINE.half * 2) / 14; return [x, cordAt(x), LINE.out]; });
  // Das freie Ende hängt links vom Knoten herab
  const tail: V3[] = [[-LINE.half, LINE.high - 0.01, LINE.out], [-LINE.half + 0.012, LINE.high - 0.09, LINE.out + 0.008], [-LINE.half - 0.004, LINE.high - 0.2, LINE.out + 0.004]];
  return [kit.tube(path, 0.0032, { radial: 5, bend: 0 }), kit.tube(tail, 0.003, { radial: 5, bend: 0.03 }), ...[-1, 1].map((s) => kit.place(kit.lathe([[0, -0.012], [0.009, -0.006], [0.009, 0.006], [0, 0.012]], { segments: 7, bevel: 0 }), { at: [s * (LINE.half - 0.016), LINE.high, LINE.out], rotate: [0, 0, 90] }))].map((g) => own(kit.paint(g, { tone: 0.3, dirt: 0.2 })));
}

export default defineAsset({
  id: "druckerei-leine",
  budget: { triangles: 9000, size: [3.44, 0.93, 0.75] },
  build(kit) {
    // Die Schrift liegt so dicht auf dem Papier, dass die gerechnete Verdeckung Flecken um jede Zeile malte
    kit.ambient(false);
    return kit.group(...shelve(kit, stack({ stoff: cord(kit) }, bracket(kit, -1), bracket(kit, 1), ...Array.from({ length: SHEETS }, (_, i) => sheet(kit, i)))));
  },
});
