// Die Tafel im zweiten Semester: Incendiumkunde, Heilkunde und Plakettenkunde. In den Alchemie-Techniken steht wieder das Bild aus dem
// Herbst (`pictures.ts`). Leserlich ist nur, was in der Stunde auch gesagt wird. Maße wie in `pictures.ts`.
import type { Chalk } from "../kit/chalk.ts";
import type { V2 } from "../kit/solid.ts";

const RED = { red: true, dry: 0.2 } as const;
const round = (x: number, y: number, r: number, turn: number): V2 => [x + Math.cos(turn) * r, y + Math.sin(turn) * r];

/** Incendiumkunde bei Cognitio Gutta: Der Meteor ist ein Geschenk, also bekommt er eine Schleife */
export function incendium(c: Chalk): void {
  const w = c.write("Incendiumkunde", [-1.12, 0.5], { size: 0.1, w: 0.0145, dry: 0.1, slant: 0.1 });
  c.curve([[-1.12, 0.437], [-1.12 + w * 0.5, 0.42], [-1.1 + w, 0.445]], { w: 0.012, dry: 0.15 });
  c.write("Das Geschenk", [-1.08, 0.19], { size: 0.074, w: 0.0115, dry: 0.1, slant: 0.1 });
  c.write("vor 511 Jahren", [-1.06, 0.055], { size: 0.047, slant: 0.1 });
  c.write("Bitten:", [-1.08, -0.18], { size: 0.06, w: 0.0095, dry: 0.12, slant: 0.1 });
  c.write("einmal in der Woche", [-1.03, -0.31], { size: 0.047, slant: 0.1 }); c.write("nach dem Gebet", [-1.03, -0.43], { size: 0.047, slant: 0.1 });
  c.curve([[-1.03, -0.345], [-0.88, -0.355], [-0.72, -0.34]], { ...RED, w: 0.012 });
  // Der Stein im Fall, hinter ihm der Schweif
  const x = 0.42, y = -0.18, r = 0.3, stone = [1, 0.93, 1.04, 0.96, 1.05, 0.94, 1.02, 0.92, 1.03, 0.97].map((k, i): V2 => round(x, y, r * k, (i * Math.PI) / 5));
  c.line([...stone, stone[0]!], { w: 0.015, dry: 0.05 });
  for (const [turn, from, to] of [[8, 0.36, 0.6], [22, 0.36, 0.78], [36, 0.37, 0.92], [50, 0.37, 0.84], [64, 0.36, 0.62]] as const) { const a = (turn * Math.PI) / 180; c.line([round(x, y, from, a), round(x, y, to, a)], { w: 0.011, dry: 0.25 }); }
  for (const [u, v, s] of [[0.56, 0.0, 0.035], [0.29, -0.32, 0.045], [0.6, -0.27, 0.03]] as const) c.circle(u, v, s, { w: 0.0065 });
  // Band und Schleife in Rot
  const band = { ...RED, w: 0.019 }, knot: V2 = [x - 0.105, y + 0.275];
  c.curve([knot, [x - 0.02, y], [x + 0.09, y - 0.285]], band); c.curve([[x - 0.29, y - 0.09], [x, y - 0.015], [x + 0.285, y + 0.085]], band);
  for (const k of [-1, 1]) {
    c.curve([knot, [knot[0] + k * 0.1, knot[1] + 0.1], [knot[0] + k * 0.19, knot[1] + 0.06], [knot[0] + k * 0.13, knot[1] - 0.005], knot], { ...band, w: 0.015 });
    c.curve([knot, [knot[0] + k * 0.05, knot[1] - 0.05], [knot[0] + k * 0.1, knot[1] - 0.12]], { ...band, w: 0.012 });
  }
}

/** Heilkunde bei Sanare Spina: der Trank, und in Rot das, was sie jede Stunde sagen muss */
export function healing(c: Chalk): void {
  c.write("Heilkunde", [-1.12, 0.52], { size: 0.088, w: 0.0125, dry: 0.1, slant: 0 }); c.line([[-1.12, 0.462], [-0.5, 0.464]], { w: 0.01, dry: 0.15 });
  // Ringelblume: zwei Kränze Blütenblätter, Stiel, zwei Blätter
  const [x, y] = [-0.8, 0.12], petal = (r: number, long: number, turn: number, wide: number): void => c.curve([round(x, y, r, turn - wide), round(x, y, long, turn - wide * 0.5), round(x, y, long, turn + wide * 0.5), round(x, y, r, turn + wide)], { w: 0.0075, dry: 0.15 });
  c.circle(x, y, 0.045, { w: 0.009 }); c.hatch([x - 0.03, y - 0.03], [x + 0.03, y + 0.03], 0.016, { w: 0.005 });
  for (let i = 0; i < 12; i++) petal(0.055, 0.165, (i * Math.PI) / 6, 0.2);
  c.curve([[x, y - 0.17], [x + 0.015, y - 0.32], [x - 0.005, y - 0.46]], { w: 0.011 });
  for (const k of [-1, 1]) c.curve([[x + 0.01, y - 0.38], [x + k * 0.09, y - 0.27], [x + k * 0.16, y - 0.27], [x + k * 0.1, y - 0.35], [x + 0.01, y - 0.4]], { w: 0.0075 });
  c.write("Ringelblume", [x, -0.46], { size: 0.05, align: "center", w: 0.008, slant: 0 });
  c.line([[-0.44, 0], [-0.32, 0]], { w: 0.013 }); c.line([[-0.38, 0.06], [-0.38, -0.06]], { w: 0.013 });
  // Honigtopf mit Deckel aus Stoff
  const h = -0.02;
  c.curve([[h - 0.12, 0.09], [h - 0.17, 0], [h - 0.17, -0.2], [h - 0.12, -0.29], [h, -0.3], [h + 0.12, -0.29], [h + 0.17, -0.2], [h + 0.17, 0], [h + 0.12, 0.09]], { w: 0.011 });
  c.line([[h - 0.135, 0.09], [h + 0.135, 0.09]], { w: 0.011 }); c.curve([[h - 0.16, 0.06], [h - 0.12, 0.17], [h, 0.2], [h + 0.12, 0.17], [h + 0.16, 0.06]], { w: 0.008 });
  c.curve([[h - 0.16, -0.06], [h - 0.06, -0.085], [h + 0.05, -0.05], [h + 0.16, -0.07]], { w: 0.0075 });
  c.write("Honig", [h, -0.46], { size: 0.05, align: "center", w: 0.008, slant: 0 });
  const w = c.write("Hände waschen!", [0.25, -0.03], { size: 0.062, w: 0.0125, dry: 0.05, slant: 0, red: true });
  for (const k of [0, 1, 2]) c.curve([[0.25, -0.085 - 0.04 * k], [0.6, -0.078 - 0.04 * k], [0.25 + w - 0.06 * k, -0.088 - 0.04 * k]], { ...RED, w: 0.015 - 0.002 * k });
}

/** Plakettenkunde bei Legere Aes: eine Plakette von beiden Seiten */
export function plaques(c: Chalk): void {
  c.write("Plakettenkunde", [-1.12, 0.52], { size: 0.084, w: 0.012, dry: 0.12, slant: 0.05 }); c.line([[-1.12, 0.458], [-0.18, 0.464]], { w: 0.009 });
  for (const [x, side, what] of [[-0.68, "vorn", "Wunsch"], [0.16, "hinten", "Material"]] as const) {
    const [w, t, b] = [0.27, 0.24, -0.26];
    c.line([[x - w + 0.05, t], [x + w - 0.05, t], [x + w, t - 0.05], [x + w, b + 0.05], [x + w - 0.05, b], [x - w + 0.05, b], [x - w, b + 0.05], [x - w, t - 0.05], [x - w + 0.05, t]], { w: 0.0135, dry: 0.08 });
    c.circle(x, t - 0.06, 0.022, { w: 0.008 }); c.curve([[x - 0.01, t - 0.05], [x - 0.07, t + 0.07], [x - 0.17, t + 0.12]], { w: 0.0065 }); c.curve([[x + 0.01, t - 0.05], [x + 0.06, t + 0.07], [x + 0.15, t + 0.13]], { w: 0.0065 });
    c.write(what, [x, -0.035], { size: 0.062, align: "center", w: 0.0095, dry: 0.1, slant: 0.05 }); c.line([[x - 0.18, -0.09], [x + 0.18, -0.085]], { w: 0.0055 });
    c.write(side, [x, -0.38], { size: 0.05, align: "center", slant: 0.05 });
  }
  c.arrow([[-0.36, -0.06], [-0.26, 0.0], [-0.16, -0.06]], 0.036, { w: 0.0085 });
  c.write("3x lesen", [0.6, -0.02], { size: 0.074, w: 0.0115, dry: 0.08, slant: 0.05 }); c.curve([[0.6, -0.075], [0.82, -0.066], [1.06, -0.078]], { ...RED, w: 0.012 });
}
