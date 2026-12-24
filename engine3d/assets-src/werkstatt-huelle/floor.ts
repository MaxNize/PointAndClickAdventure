// Dielen, Deckenbretter und Nägel. Jedes Brett liegt einzeln, leicht verschieden hoch und geneigt, erst das bricht das
// Streiflicht. Unten offen und nur so fein geteilt, wie gemalt wird.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit/types.ts";
import { finish, type V2, type V3 } from "../kit/solid.ts";
import { APRON, FRONT, ROOM } from "./measures.ts";

const GAP = 0.0026, BREAK = 0.0026, DEEP = 0.0075;
/** Brett mit gebrochenen Kanten, Oberseite bei y = 0, entlang Z. `cuts`: Querteilungen zum Malen, `fine`: auch in der Breite geteilt. */
function plank(kit: Kit, w: number, length: number, cuts: number[], fine: boolean, offset: V2): BufferGeometry {
  const a = w / 2, b = length / 2, side: V2[] = [[-a, -DEEP], [-a + BREAK, 0], ...(fine ? [[-a / 3, 0], [a / 3, 0]] as V2[] : []), [a - BREAK, 0], [a, -DEEP]], n = side.length;
  const rows: V2[] = [[-b, -DEEP], [-b + BREAK, 0], ...cuts.filter((z) => Math.abs(z) < b - 0.03).map((z): V2 => [z, 0]), [b - BREAK, 0], [b, -DEEP]];
  const points = rows.flatMap(([z, drop]) => side.flatMap(([x, y]): V3 => [x, Math.min(y, drop), z])), index: number[] = [];
  for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < n - 1; i++) { const k = r * n + i; index.push(k, k + n, k + n + 1, k, k + n + 1, k + 1); }
  return kit.uv(finish({ points, index }, { along: "z", crease: 25 }), "grain", { along: "z", offset });
}

type Field = { width: number; length: number; board: number; seed: string; pieces: V2; tone: number; rough: number; step: (x: number, z: number) => number; /** So weit laufen die letzten Bretter über `length` hinaus. */ beyond?: number };
export type Laid = { geometry: BufferGeometry; x: number; from: number; to: number; y: number };
/** Verlegt Bretter entlang Z auf x 0…`width`, z 0…`length`. Stöße benachbarter Bretter liegen mindestens 30 cm auseinander. */
export function lay(kit: Kit, f: Field): Laid[] {
  const random = kit.rng(f.seed), out: Laid[] = [];
  let before: number[] = [];
  for (let x = 0; x < f.width - 0.02;) {
    const wide = f.board * (0.84 + random() * 0.32), rest = f.width - x, w = rest - wide < 0.06 ? rest : wide, joints: number[] = [];
    let z = -random() * f.pieces[1] * 0.8;
    while (z < f.length) {
      let next = z + f.pieces[0] + random() * (f.pieces[1] - f.pieces[0]);
      for (let i = 0; i < 6 && before.some((j) => Math.abs(j - next) < 0.3); i++) next += 0.17;
      const from = Math.max(0, z), last = f.length - next < 0.25, to = last ? f.length + (f.beyond ?? 0) : next;
      z = last ? f.length : next;
      if (to - from < 0.08) continue;
      joints.push(last ? f.length : to);
      const middle = (from + to) / 2, cuts: number[] = [];
      let fine = false;
      for (let at = from; at < to;) {
        const s = f.step(x + w / 2, at), stop = at + s;
        cuts.push(at - middle);
        fine ||= s < 0.1;
        // Nicht über den Anfang einer fein geteilten Stelle springen, sonst zieht die Ölfarbe einen Zacken
        for (at += 0.05; at < stop && f.step(x + w / 2, at) >= s; at += 0.05);
        at = Math.min(at, stop);
      }
      const y = (random() - 0.75) * f.rough, g = kit.paint(plank(kit, w - GAP, to - from - GAP, cuts, fine, [random() * 9, random() * 9]), { tone: (random() * 2 - 1) * f.tone });
      out.push({ geometry: kit.place(g, { at: [x + w / 2, y, middle], rotate: [0, 0, (random() - 0.5) * f.rough * 60] }), x: x + w / 2, from, to, y });
    }
    before = joints;
    x += w;
  }
  return out;
}

const near = (a: number, b: number, r: number) => Math.max(0, 1 - Math.abs(a - b) / r);
const blob = (x: number, z: number, [cx, cz, rx, rz]: readonly number[]) => Math.max(0, 1 - Math.hypot((x - cx) / rx, (z - cz) / rz));
/** Laufspuren: Tür → Presse → Gang hinter der Bank → Spender, dazu vor der Bank entlang. */
const trodden = (x: number, z: number) => Math.max(near(z, 1.45, 0.6) * (x > 6 ? 1 : 0), near(z, 0.95, 0.35) * (x > 2 && x < 6.3 ? 0.8 : 0), near(z, 2.95, 0.6) * (x > 2.2 && x < 8.6 ? 0.75 : 0), near(x, 6.3, 0.5) * near(z, 2, 1.4), near(x, 2.2, 0.45) * near(z, 1.6, 1.7) * 0.8, near(x, 8.9, 0.5) * near(z, 1.7, 0.9));
/** Öllachen aus dem Grundriss: unter der Ölkanne und vor der Presse, dazu je ein Spritzer daneben. */
export const OIL = [[2.75, 3, 0.35, 0.29], [3.06, 3.2, 0.13, 0.09], [6.95, 1.25, 0.58, 0.27], [7.44, 1.44, 0.22, 0.13]] as const;
const oily = (x: number, z: number) => Math.max(...OIL.map((o) => blob(x, z, o)));

export function floorBoards(kit: Kit): Laid[] {
  const boards = lay(kit, { width: ROOM.w, length: ROOM.d, beyond: APRON, board: 0.155, seed: "boden-werkstatt", pieces: [1.5, 3.1], tone: 0.4, rough: 0.0024, step: (x, z) => (OIL.some(([cx, cz, rx, rz]) => Math.abs(x - cx) < rx + 0.1 && Math.abs(z - cz) < rz + 0.08) ? 0.055 : 0.6) });
  for (const { geometry: g } of boards) {
    kit.paint(g, { wear: 0.1 });
    kit.paint(g, { wear: 0.85, where: ([x, , z]) => trodden(x, z) * (0.5 + 0.5 * kit.noise(x * 3, 0, z * 1.6)) });
    // Staub und Ruß in den Ecken, wo niemand läuft. Zur Kamera hin nur dunkler, nicht schmutziger: Schmutz glänzt flach
    // gesehen wie Öl und zeichnet dort helle Streifen.
    kit.paint(g, { dirt: 0.42, tone: -0.35, where: ([x, , z]) => Math.max(1 - z / 0.55, 1 - x / 0.8, 1 - (ROOM.w - x) / 0.35, 0) * (z > ROOM.d - 0.5 ? 0.3 : 0.8) });
    kit.paint(g, { tone: -0.5, where: ([, , z]) => Math.max(0, Math.min(1, 1 - (ROOM.d - z) / 0.5)) });
    // Eingezogenes Öl ist matt und dunkel. Nass glänzt nur die Mitte vor der Presse: Eine spiegelnde Lache unter der Kanne
    // zeigte aus der Standardkamera das Fenster und stünde heller im Boden als das Holz.
    kit.paint(g, { dirt: 0.14, wear: 0, tone: -1, where: ([x, , z]) => Math.min(1, 2.4 * oily(x, z)) });
    kit.paint(g, { dirt: 1, where: ([x, , z]) => Math.min(1, 3.2 * Math.max(blob(x, z, OIL[2]), blob(x, z, OIL[3])) - 0.9) });
    g.userData.painted = true;
  }
  return boards;
}

/** Zwei Nägel je Brettende, als flache Köpfe aus fünf Dreiecken. */
export function nails(kit: Kit, boards: Laid[]): BufferGeometry {
  const head = finish({ points: [0, 0.0016, 0, ...Array.from({ length: 5 }, (_, i) => [Math.cos(i * 1.2566) * 0.0068, 0.0002, -Math.sin(i * 1.2566) * 0.0068]).flat()], index: Array.from({ length: 5 }, (_, i) => [0, 1 + i, 1 + ((i + 1) % 5)]).flat() });
  head.userData.painted = true;
  const at = boards.flatMap((b) => [b.from + 0.04, b.to - 0.04].filter((z) => z > 0.06 && z < 4.9).flatMap((z) => [-0.045, 0.045].map((o): V3 => [b.x + o, b.y + 0.0012, z])));
  return kit.merge(at.map((p) => kit.place(head, { at: p })));
}

/** Deckenbretter quer zu den Balken, Unterseite sichtbar. */
export const ceilingBoards = (kit: Kit): BufferGeometry[] =>
  lay(kit, { width: FRONT, length: ROOM.w, board: 0.205, seed: "decke-werkstatt", pieces: [2.6, 3.6], tone: 0.3, rough: 0.005, step: () => 0.8 }).map((b) => {
    const g = kit.paint(kit.place(b.geometry, { at: [0, ROOM.h, 0], rotate: [180, 90, 0] }), { tone: -0.75, where: () => 0.7 });
    g.userData.painted = true;
    return g;
  });
