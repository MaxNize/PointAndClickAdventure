// Bastelpläne mit Kreide direkt auf dem Putz: ein Fluggerät, ein Vogelflügel mit seinen Knochen, eine Tasse in fünf Schritten. Beschriftet,
// aber unleserlich. Ohne Pfeile, ohne Schlüssel, ohne Landkarten (docs/licht-professorenzimmer.md, Regeln 3 und 4).
// Jede Zeichnung liegt um ihren Ursprung, X nach rechts, Y nach oben, in Metern.
import type { BufferGeometry } from "three";
import { chalk, type Chalk } from "../kit/chalk.ts";
import type { V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

const THICK = { w: 0.0115, dry: 0.22 }, THIN = { w: 0.006, dry: 0.42, faint: 0.12 }, PALE = { w: 0.008, dry: 0.6, faint: 0.4 };
const mix = (a: V2, b: V2, t: number): V2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
/** Notizen in Zeilen, die letzte kürzer */
const notes = (c: Chalk, [x, y]: V2, wide: number, rows: number, size = 0.021): void => { for (let i = 0; i < rows; i++) c.scrawl([x + (i % 2) * 0.012, y - i * size * 2.3], wide * (i === rows - 1 ? 0.55 : 0.88 + 0.12 * ((i * 7) % 3) / 2), size, { dry: 0.3, faint: 0.05 }); };
/** Maßlinie mit Strichen an den Enden statt Pfeilen */
const measure = (c: Chalk, a: V2, b: V2): void => { const len = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (-(b[1] - a[1]) / len) * 0.022, ny = ((b[0] - a[0]) / len) * 0.022; c.line([a, b], THIN); for (const p of [a, b]) c.line([[p[0] - nx, p[1] - ny], [p[0] + nx, p[1] + ny]], THIN); };

/** Schwinge aus Holm, Rippen und Tuch. `s` ist die Seite, die ferne ist kürzer */
function wing(c: Chalk, s: number, k: number): void {
  const spar: V2[] = [[0.05 * s, 0.06], [0.24 * s * k, 0.25], [0.5 * s * k, 0.3], [0.78 * s * k, 0.16]], tips: V2[] = [[0.74, -0.02], [0.6, -0.08], [0.45, -0.1], [0.3, -0.09], [0.16, -0.06]].map(([x, y]): V2 => [x! * s * k, y!]);
  c.curve(spar, THICK); c.curve(spar.map(([x, y]): V2 => [x, y - 0.018]), THIN);
  const roots = [0.94, 0.76, 0.56, 0.36, 0.16].map((t) => { const i = Math.min(2, Math.floor(t * 3)); return mix(spar[i]!, spar[i + 1]!, t * 3 - i); });
  tips.forEach((tip, i) => { const r = roots[i]!, mid = mix(r, tip, 0.5); c.curve([r, [mid[0] + 0.02 * s, mid[1]], tip], { ...THICK, w: 0.008 }); if (i) { const last = tips[i - 1]!, sag = mix(last, tip, 0.5); c.curve([last, [sag[0], sag[1] + 0.034], tip], THIN); } });
  c.curve([spar[3]!, [0.79 * s * k, 0.05], tips[0]!], THIN); c.curve([tips[4]!, [0.1 * s, -0.05], [0.05 * s, -0.04]], THIN);
}
/** Das Fluggerät: Vogelschwingen, darunter ein Korb, in dem ein Mensch säße. 1,6 breit, 1,25 hoch */
export function flyer(kit: Kit): BufferGeometry {
  const c = chalk(kit, "fluggeraet"); wing(c, 1, 1); wing(c, -1, 0.94);
  c.curve([[-0.05, 0.1], [0, 0.13], [0.05, 0.1], [0.055, -0.02], [0, -0.2], [-0.055, -0.02], [-0.05, 0.1]], THICK);
  c.curve([[-0.02, -0.16], [-0.12, -0.34], [0, -0.3], [0.12, -0.34], [0.02, -0.16]], THICK); for (const x of [-0.06, 0, 0.06]) c.line([[x * 0.3, -0.18], [x, -0.31]], THIN);
  // Kopf mit Schnabel, daran die Kurbel
  c.curve([[-0.032, 0.115], [-0.03, 0.18], [0.02, 0.196], [0.036, 0.165], [0.1, 0.15], [0.036, 0.142], [0.034, 0.118]], THICK); c.circle(0.006, 0.166, 0.006, THIN);
  for (const s of [-1, 1]) c.line([[s * 0.05, -0.02], [s * 0.11, -0.46]], THIN);
  c.line([[-0.13, -0.46], [0.13, -0.46]], THICK); c.curve([[-0.13, -0.46], [-0.11, -0.59], [0, -0.62], [0.11, -0.59], [0.13, -0.46]], THICK);
  for (const y of [-0.5, -0.54, -0.58]) c.curve([[-0.115, y], [0, y - 0.016], [0.115, y]], THIN); for (const x of [-0.07, -0.02, 0.03, 0.08]) c.line([[x, -0.465], [x * 0.85, -0.605]], THIN);
  c.hatch([0.1, 0.02], [0.3, 0.12], 0.024, PALE); c.hatch([-0.62, 0], [-0.42, 0.1], 0.026, PALE);
  measure(c, [-0.74, 0.42], [0.78, 0.42]); c.scrawl([-0.08, 0.445], 0.17, 0.02, THIN);
  notes(c, [0.28, -0.24], 0.44, 5); notes(c, [-0.74, -0.24], 0.36, 3);
  // Verworfen und durchgestrichen
  c.curve([[-0.66, -0.5], [-0.52, -0.42], [-0.4, -0.5]], THICK); c.curve([[-0.6, -0.55], [-0.52, -0.5], [-0.44, -0.55]], THIN); c.line([[-0.7, -0.6], [-0.36, -0.41]], { ...THICK, red: true }); c.line([[-0.69, -0.42], [-0.37, -0.59]], { ...THICK, red: true });
  return c.done();
}
/** Ein Vogelflügel: Knochen, dann Federn. 0,95 breit, 0,55 hoch */
export function anatomy(kit: Kit): BufferGeometry {
  const c = chalk(kit, "vogelfluegel"), arm: V2[] = [[-0.42, -0.02], [-0.24, 0.12], [-0.02, 0.06], [0.2, 0.17], [0.4, 0.13]];
  arm.slice(1).forEach((b, i) => { const a = arm[i]!, len = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (-(b[1] - a[1]) / len) * 0.011, ny = ((b[0] - a[0]) / len) * 0.011; for (const s of [-1, 1]) c.curve([[a[0] + nx * s * 1.7, a[1] + ny * s * 1.7], [(a[0] + b[0]) / 2 + nx * s * 0.6, (a[1] + b[1]) / 2 + ny * s * 0.6], [b[0] + nx * s * 1.7, b[1] + ny * s * 1.7]], { ...THICK, w: 0.007 }); });
  arm.forEach(([x, y], i) => c.circle(x, y, i % 4 ? 0.021 : 0.015, { ...THICK, w: 0.007 }));
  for (let i = 0; i < 11; i++) {
    const t = i / 10, k = Math.min(3, Math.floor(t * 3.99)), root = mix(arm[k]!, arm[k + 1]!, t * 3.99 - k), deg = -98 + t * 74, long = 0.2 + 0.12 * Math.sin(t * 2.6), a = (deg * Math.PI) / 180, end: V2 = [root[0] + Math.cos(a) * long, root[1] - 0.02 + Math.sin(a) * long], side: V2 = [-Math.sin(a) * 0.021, Math.cos(a) * 0.021], mid = mix(root, end, 0.62);
    c.line([[root[0], root[1] - 0.02], end], THIN); c.curve([mix(root, end, 0.2), [mid[0] + side[0], mid[1] + side[1]], end, [mid[0] - side[0], mid[1] - side[1]], mix(root, end, 0.2)], { ...THIN, w: 0.0065 });
  }
  notes(c, [-0.4, 0.25], 0.42, 2, 0.02); measure(c, [-0.44, -0.33], [0.36, -0.33]); c.scrawl([-0.1, -0.31], 0.14, 0.018, THIN);
  return c.done();
}
const cupLine = (x: number, y: number, k = 1): V2[] => [[-0.075, 0.075], [-0.07, 0], [-0.045, -0.06], [0.045, -0.06], [0.07, 0], [0.075, 0.075]].map(([u, v]): V2 => [x + u! * k, y + v! * k]);
/** Kann man kleben: ganz, gesprungen, in Scherben, mit Leim bestrichen, wieder ganz. 1,4 breit, 0,42 hoch */
export function repair(kit: Kit): BufferGeometry {
  const c = chalk(kit, "tasse"), xs = [-0.6, -0.31, 0, 0.32, 0.61], breaks: V2[][] = [[[-0.03, 0.072], [0.004, 0.02], [-0.02, -0.012], [0.02, -0.058]], [[0.004, 0.02], [0.068, 0.03]], [[-0.02, -0.012], [-0.066, -0.02]]];
  const whole = (x: number, y = 0) => { c.curve(cupLine(x, y), THICK); c.arc(x, y + 0.075, [0.075, 0.016], 0, 360, { ...THICK, w: 0.008 }); c.curve([[x + 0.072, y + 0.045], [x + 0.115, y + 0.04], [x + 0.11, y - 0.015], [x + 0.064, y - 0.02]], THICK); };
  const cracked = (x: number, o: Parameters<Chalk["line"]>[1]) => breaks.forEach((b) => c.line(b.map(([u, v]): V2 => [x + u, v]), o));
  whole(xs[0]!); whole(xs[1]!); cracked(xs[1]!, THIN);
  const bits: V2[][] = [[[-0.09, 0.06], [-0.035, 0.075], [-0.02, 0.02], [-0.085, 0.005]], [[0.02, 0.085], [0.09, 0.07], [0.085, 0.03], [0.03, 0.028]], [[-0.075, -0.03], [-0.02, -0.02], [0, -0.075], [-0.05, -0.085]], [[0.03, 0], [0.08, 0.005], [0.06, -0.07], [0.022, -0.06]], [[0.1, -0.02], [0.13, -0.03], [0.125, -0.075], [0.1, -0.07]]];
  for (const b of bits) c.line([...b, b[0]!].map(([u, v]): V2 => [xs[2]! + u, v]), { ...THICK, w: 0.009 });
  for (const b of bits.slice(0, 4)) c.line([...b, b[0]!].map(([u, v]): V2 => [xs[3]! + u * 0.88, v * 0.92]), { ...THICK, w: 0.009 });
  cracked(xs[3]!, { w: 0.013, dry: 0.2, red: true }); whole(xs[4]!); cracked(xs[4]!, { w: 0.009, dry: 0.25, red: true });
  // Schritte durch Striche gezählt, Grundlinie, Notizen
  xs.forEach((x, i) => { for (let k = 0; k <= i; k++) c.line([[x - i * 0.009 + k * 0.018, 0.125], [x - i * 0.009 + k * 0.018 + 0.004, 0.165]], { ...THICK, w: 0.007 }); c.scrawl([x - 0.075, -0.135], 0.15, 0.017, THIN); });
  c.line([[-0.72, -0.09], [0.76, -0.092]], PALE); c.scrawl([-0.4, -0.185], 0.78, 0.021, { dry: 0.25 });
  return c.done();
}
/** Kleiner Vogel im Gleitflug, daneben sein Gestell. 1,2 breit, 0,5 hoch */
export function glider(kit: Kit): BufferGeometry {
  const c = chalk(kit, "gleiter");
  c.curve([[-0.5, 0.07], [-0.4, 0.16], [-0.26, 0.07], [-0.12, 0.17], [0.02, 0.06]], THICK); c.curve([[-0.5, 0.07], [-0.38, 0.07], [-0.29, 0.02], [-0.25, -0.05], [-0.2, 0.02], [-0.1, 0.07], [0.02, 0.06]], THICK);
  c.curve([[-0.29, 0.03], [-0.245, 0.09], [-0.2, 0.03]], THIN); c.curve([[-0.26, -0.04], [-0.3, -0.13], [-0.245, -0.11], [-0.19, -0.13], [-0.235, -0.04]], THICK);
  for (const [a, b] of [[[-0.46, 0.09], [-0.4, 0.075]], [[-0.38, 0.15], [-0.35, 0.05]], [[-0.13, 0.16], [-0.14, 0.055]], [[-0.05, 0.12], [-0.06, 0.065]]] as [V2, V2][]) c.line([a, b], THIN);
  const ribs = [0.16, 0.26, 0.36, 0.46, 0.55]; c.curve([[0.1, 0], [0.3, 0.11], [0.6, 0.06]], THICK); c.curve([[0.1, 0], [0.32, -0.05], [0.6, 0.06]], THICK); for (const x of ribs) c.line([[x, 0.02 + 0.09 * Math.sin((x - 0.1) * 5.2)], [x + 0.01, -0.045 + (x - 0.3) ** 2 * 1.1]], THIN);
  notes(c, [0.14, -0.13], 0.42, 3, 0.019); c.scrawl([-0.44, 0.215], 0.36, 0.019);
  return c.done();
}
