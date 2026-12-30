// Reginas Steppdecke: helle Rauten, jede für sich gepolstert, mit dunklem Samt eingefasst. Glatt gezogen, nur an der Kante
// eine Mulde, wo sie abends sitzt und liest. Dazu die gefaltete Decke am Fußende und der Schal über dem Fußhaupt.
import type { BufferGeometry } from "three";
import { across, cloth, FRONT, TOP } from "../bett-links/bedding.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

/** Kantenlänge einer Raute und Höhe ihres Polsters (m) */
const CELL = 0.105, PUFF = 0.017;
/** Teilung quer zum Bett, für Decke und Samt dieselbe: So liegen ihre Ecken aufeinander. */
const ALONG = 112;
const HANG = 0.25, LONG = 0.85 + 0.11 + HANG;
const gauss = (d: number) => Math.exp(-(d * d));
/** Mulde an der Kante, wo sie abends sitzt (m). Decke und Matratze sinken gleich weit ein, sonst stößt die Matratze durch den Stoff. */
export const seat = (x: number, z: number): number => 0.03 * gauss((x - 0.12) / 0.24) * gauss((z - 0.4) / 0.2);

/** 0 in der Naht, 1 mitten im Polster */
const padAt = (x: number, s: number): number => { const k = Math.PI / CELL / 1.414; return Math.abs(Math.sin((x + s) * k) * Math.sin((x - s) * k)); };
/** Strecke von der Wandseite zu einem Punkt der fertigen Decke, für das Malen der Nähte */
const alongAt = ([, y, z]: V3): number => (y < TOP - 0.05 ? 0.96 + TOP - 0.056 - y : z > FRONT - 0.056 ? 0.85 + 0.07 * Math.atan2(z - FRONT + 0.056, y - TOP + 0.056) : z - FRONT + 0.906);
/** Naht: hier sammelt sich Schatten, auch dort, wo das Polster selbst keinen wirft */
export const seam = (p: V3): number => Math.max(0, 1 - padAt(p[0], alongAt(p)) * 5);

/** Punkt der Decke: `x` längs, `s` von der Wand über die Kante bis zum Saum. */
function on(kit: Kit, x: number, s: number, lift: number, puff: number): V3 {
  const [y, z, over] = across(s, HANG);
  const own = 0.75 + 0.5 * kit.noise(x * 4, s * 4, 3), up = padAt(x, s) ** 0.6 * puff * own + 0.004 * (kit.noise(x * 16, s * 15, 8) - 0.5), sit = seat(x, z) * (1 - over);
  const fold = over * (0.02 * Math.sin(x * 15 + 1.4 * kit.noise(x * 2, 4, 5)) + 0.008), down = Math.min(1, Math.max(0, (s - 0.85) / 0.11));
  return [x, y + lift + up * (1 - down) - sit, z + lift + fold + up * down];
}

/** Neigung der Decke an der Stelle `s`: 0 liegt sie, ein rechter Winkel hängt sie */
const turned = (s: number): number => Math.min(1, Math.max(0, (s - 0.85) / 0.11)) * Math.PI * 0.5;

/** Bezogene Knöpfe, wo sich die Nähte kreuzen: Sie halten das Polster und fangen Licht, wo sonst nur ein Loch wäre */
export function buttons(kit: Kit, x0: number, x1: number): BufferGeometry[] {
  const step = CELL * 1.414, half = step / 2, dome = kit.lathe([[0, -0.003], [0.0125, -0.002], [0.0115, 0.0035], [0.007, 0.0065], [0, 0.0075]], { segments: 12, bevel: 0 }), out: BufferGeometry[] = [];
  for (let j = 1; j * half < LONG - 0.03; j++) for (let i = Math.ceil(x0 / half); i * half < x1 - 0.02; i++) {
    const x = i * half, s = j * half, tilt = (turned(s) * 180) / Math.PI;
    if ((i + j) % 2 === 0 && x > x0 + 0.02) out.push(kit.place(dome, { at: on(kit, x, s, 0.014, puffAt(x, x1)), rotate: [tilt, 0, 0] }));
  }
  return out;
}

/** Höhe des Polsters unter dem Samt */
const FLAT = PUFF * 0.4;
/** Zum Samt am Fußende läuft das Polster flach aus, sonst stoßen die Rauten durch ihn hindurch. */
const puffAt = (x: number, x1: number) => { const t = Math.min(1, Math.max(0, (x1 - 0.02 - x) / 0.05)); return FLAT + (PUFF - FLAT) * t * t * (3 - 2 * t); };
export const quilt = (kit: Kit, x0: number, x1: number): BufferGeometry => cloth(ALONG, 124, (v, u) => { const x = x0 + (x1 - x0) * u; return on(kit, x, v * LONG, 0.014, puffAt(x, x1)); }, 0.012);
/** Wulst aus Samt an Saum und Fußende, umlaufend */
export function binding(kit: Kit, x0: number, x1: number): BufferGeometry[] {
  const roll = (t: number): [number, number] => [0.019 * Math.cos(t * Math.PI * 2), 0.0125 * Math.sin(t * Math.PI * 2)];
  const hem = cloth(10, 120, (v, u) => { const [a, b] = roll(v), p = on(kit, x0 + (x1 - x0) * u, LONG - 0.006, 0.016, FLAT); return [p[0], p[1] + a, p[2] + b]; }, 0);
  // Der Wulst steht senkrecht auf der Decke: oben nach oben, an der hängenden Seite nach vorn.
  const end = cloth(ALONG, 10, (u, v) => { const [a, b] = roll(v), s = u * LONG, tilt = turned(s), p = on(kit, x1, s, 0.016, FLAT); return [p[0] - a * 0.8, p[1] + b * Math.cos(tilt), p[2] + b * Math.sin(tilt)]; }, 0);
  return [hem, end];
}

/** Zweite Decke, dreimal gefaltet: vorn die runden Falze, an der Seite die Lagen */
export function folded(kit: Kit, at: V3, w: number, d: number): BufferGeometry[] {
  return [0, 1, 2].map((i) => {
    const h = 0.03, inset = i * 0.006, g = kit.refine(kit.bevelBox(w - inset, h, d - inset * 2, { bevel: 0.0145, segments: 4, rim: 0 }), 0.028);
    return kit.place(kit.deform(g, (p) => { const n = kit.noise(p.x * 7 + i * 3, p.z * 6, i); p.y += 0.02 * (n - 0.5) * (i + 1) * 0.5 - 0.02 * Math.max(0, Math.abs(p.z) / (d / 2) - 0.75) * (i + 1) + 0.007 * Math.sin(p.z * 9 + i); p.x += 0.016 * (kit.noise(p.z * 6, i * 5, 4) - 0.5); p.z += 0.02 * (kit.noise(p.x * 11, i, 4) - 0.5); }), { at: [at[0], at[1] + 0.016 + i * 0.0275, at[2]], rotate: [0, i * 1.1 - 1, 0] });
  });
}

/** Schal über dem Fußhaupt, die längere Seite hängt zum Bett hin. `x`: Mitte des Hauptes, `y`: seine Oberkante */
export function scarf(kit: Kit, x: number, y: number, z: number): BufferGeometry {
  const wide = 0.17, near = 0.3, far = 0.2, r = 0.03, arc = Math.PI * r;
  return cloth(26, 70, (u, v) => {
    const s = v * (near + arc + far) - near, across = (u - 0.5) * wide * (1 + 0.25 * Math.max(0, -s)), wave = 0.012 * Math.sin(u * 13 + s * 3) + 0.006 * (kit.noise(u * 5, s * 9, 6) - 0.5), out = r + 0.002 + Math.abs(wave) * 0.8;
    const drop = s < 0 ? -s : s > arc ? s - arc : 0, turn = Math.min(1, Math.max(0, s / arc)) * Math.PI;
    return [x - Math.cos(turn) * (out + drop * 0.04), y + Math.sin(turn) * out - drop - r * 0.35, z + across + drop * 0.05 + 0.012 * Math.sin(s * 8)];
  }, 0.004);
}

export { FRONT, TOP };
