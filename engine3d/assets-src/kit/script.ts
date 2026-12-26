// Handschrift aus einzelnen Strichen, wie mit Kreide oder Feder geschrieben. Jeder Buchstabe ist hier gezeichnet, keine Schriftdatei.
// Maß: Die Höhe von „x“ ist 1, Großbuchstaben 1,6, Unterlängen bis −0,65. Für Schilder und Gravuren ist `text7.ts` da.
import type { V2 } from "./solid.ts";

/** Striche durch „|“ getrennt, Punkte „x,y“. Dazwischen laufen Kurven, „!“ macht eine Ecke. */
const LETTERS: Record<string, string> = {
  a: ".74,.84 .42,1 .08,.55 .3,.02 .72,.5|.77,1 .74,.3 .94,.02", b: ".12,1.65 .1,.06|.1,.55 .48,1 .82,.55 .5,0 .12,.1", c: ".74,.82 .42,1 .07,.5 .4,0 .78,.2",
  d: ".74,.84 .4,1 .07,.5 .34,0 .74,.45|.8,1.65 .75,.3 .93,.02", e: ".1,.48 .72,.6 .46,1 .08,.5 .38,0 .78,.2", f: ".72,1.5 .46,1.65 .3,1.2 .27,-.1|0,.88 .62,.95",
  g: ".74,.84 .4,1 .07,.55 .34,.06 .74,.5|.78,1 .74,-.3 .4,-.62 .04,-.4", h: ".12,1.65 .1,0|.1,.55 .46,1 .7,.7 .74,0", i: ".14,1 .1,.25 .28,.02|.15,1.42 .18,1.36",
  j: ".32,1 .28,-.35 -.02,-.55|.34,1.42 .37,1.36", k: ".12,1.65 .1,0|.66,.95 .12,.44!  .7,0", l: ".14,1.65 .1,.25 .3,.02", m: ".1,1 .1,0|.1,.6 .36,1 .5,.7 .5,0|.5,.6 .78,1 .93,.7 .96,0",
  n: ".1,1 .1,0|.1,.55 .46,1 .68,.7 .72,0", o: ".46,1 .08,.55 .4,0 .8,.5 .44,1 .3,.95", p: ".1,1 .08,-.62|.1,.6 .48,1 .82,.55 .48,0 .12,.18", q: ".74,.84 .4,1 .07,.5 .36,0 .74,.45|.78,1 .76,-.62",
  r: ".1,1 .1,0|.1,.55 .34,.96 .6,.9", s: ".64,.84 .36,1 .14,.76 .6,.32 .36,0 .04,.14", t: ".32,1.4 .28,.3 .46,0 .66,.1|.02,.96 .62,1", u: ".1,1 .1,.35 .38,0 .7,.45|.74,1 .72,.25 .9,.02",
  v: ".04,1 .36,0! .7,1", w: ".04,1 .28,0! .5,.75! .74,0! .98,1", x: ".06,1 .7,0|.68,1 .04,0", y: ".08,1 .14,.45 .4,.12 .7,.55|.76,1 .7,-.3 .38,-.62 .06,-.42", z: ".08,.96 .68,.98! .06,.02! .72,.02",
  A: ".02,0 .56,1.6! 1.08,0|.22,.55 .9,.58", B: ".12,1.58 .1,0|.12,1.55 .74,1.5 .72,.98 .14,.86!  .88,.72 .8,.06 .1,0", C: ".98,1.32 .6,1.6 .08,.85 .5,0 1.02,.26", D: ".12,1.58 .1,0|.02,1.55 .7,1.5 1.06,.8 .6,.04 .02,0",
  E: ".86,1.55 .12,1.55! .1,.02! .9,.04|.12,.84 .72,.86", F: ".88,1.56 .12,1.55! .1,0|.12,.82 .7,.85", G: ".98,1.32 .6,1.6 .08,.85 .5,0 1,.3 1,.72! .6,.72", H: ".12,1.6 .1,0|.98,1.6 .96,0|.1,.8 .97,.84",
  I: ".14,1.6 .12,0", J: ".62,1.6 .6,.3 .3,0 0,.26", K: ".12,1.6 .1,0|.94,1.6 .14,.74! .98,0", L: ".12,1.6 .1,.02! .82,.04", M: ".08,0 .16,1.6! .66,.5! 1.16,1.6! 1.24,0", N: ".1,0 .12,1.6! .94,.02! .98,1.6",
  O: ".62,1.6 .08,.85 .56,0 1.12,.75 .6,1.6 .42,1.5", P: ".12,1.58 .1,0|.12,1.56 .84,1.45 .78,.86 .12,.74", Q: ".62,1.6 .08,.85 .56,0 1.12,.75 .6,1.6 .42,1.5|.68,.4 1.16,-.1", R: ".12,1.58 .1,0|.12,1.56 .84,1.45 .78,.9 .16,.78! .96,0",
  S: ".86,1.36 .5,1.6 .14,1.24 .84,.5 .46,0 .04,.22", T: "0,1.56 1.02,1.6|.52,1.58 .5,0", U: ".1,1.6 .12,.4 .5,0 .92,.5 .96,1.6", V: ".02,1.6 .52,0! 1.02,1.6", W: ".02,1.6 .36,0! .7,1.2! 1.04,0! 1.4,1.6", X: ".06,1.6 .98,0|.96,1.6 .02,0",
  Y: ".02,1.6 .5,.8! 1,1.6|.5,.8 .48,0", Z: ".06,1.56 .94,1.58! .04,.02! 1,.04", ß: ".1,-.1 .14,1.2 .46,1.65 .72,1.3 .42,.95!  .82,.5 .58,0 .3,.08",
  "0": ".46,1.5 .08,.75 .44,0 .82,.75 .46,1.5", "1": ".04,1.1 .42,1.5! .4,0", "2": ".08,1.15 .42,1.5 .74,1.12 .06,.02! .84,.04", "3": ".08,1.35 .46,1.5 .7,1.15 .34,.84!  .8,.45 .42,0 .04,.2", "4": ".56,1.5 .04,.5! .9,.52|.66,.9 .62,0",
  "5": ".76,1.5 .2,1.48! .14,.86! .72,.74 .62,.06 .04,.1", "6": ".68,1.5 .16,.75 .4,0 .78,.45 .42,.84 .14,.5", "7": ".04,1.46 .8,1.5! .3,0|.24,.76 .72,.8", "8": ".46,.82 .1,1.2 .46,1.5 .76,1.2 .1,.4 .44,0 .82,.4 .46,.82", "9": ".74,1.1 .42,1.5 .1,1.1 .42,.74 .74,1.1 .6,0",
  ".": ".08,.06 .14,.02", ",": ".12,.1 .02,-.24", ":": ".1,.1 .15,.06|.1,.8 .15,.76", "!": ".16,1.6 .12,.42|.1,.06 .16,.02", "?": ".06,1.3 .4,1.6 .7,1.2 .34,.78 .34,.42|.32,.06 .38,.02", "-": ".04,.52 .5,.56", "–": ".04,.52 .8,.56",
  "+": ".04,.55 .72,.58|.38,.9 .36,.22", "=": ".04,.4 .72,.42|.04,.74 .72,.76", "→": ".02,.55 1.3,.58|.98,.86 1.32,.58! .98,.28", "'": ".12,1.65 .08,1.3", "(": ".34,1.7 .06,.75 .34,-.15", ")": ".04,1.7 .32,.75 .04,-.15", "/": ".04,-.1 .6,1.65", "×": ".04,.9 .6,.2|.6,.9 .04,.2",
};
const DOTS: Record<string, string> = { ä: "a", ö: "o", ü: "u", Ä: "A", Ö: "O", Ü: "U" };
const SPACE = 0.62, GAP = 0.26;

const parse = (source: string): { at: V2; hard: boolean }[] => source.trim().split(/\s+/).map((p) => { const [x, y] = p.replace("!", "").split(",").map(Number); return { at: [x!, y!], hard: p.endsWith("!") }; });
/** Kurve durch alle Punkte (Catmull-Rom), an harten Punkten geknickt */
export function through(points: readonly V2[], hard: (i: number) => boolean = () => false, steps = 5): V2[] {
  const out: V2[] = [points[0]!];
  for (let i = 0; i + 1 < points.length; i++) {
    const b = points[i]!, c = points[i + 1]!, a = i === 0 || hard(i) ? b : points[i - 1]!, d = i + 2 >= points.length || hard(i + 1) ? c : points[i + 2]!;
    for (let k = 1; k <= steps; k++) {
      const t = k / steps, u = t * t, v = u * t;
      out.push([0, 1].map((n) => 0.5 * (2 * b[n]! + (c[n]! - a[n]!) * t + (2 * a[n]! - 5 * b[n]! + 4 * c[n]! - d[n]!) * u + (3 * b[n]! - a[n]! - 3 * c[n]! + d[n]!) * v)) as unknown as V2);
    }
  }
  return out;
}

function letter(char: string): V2[][] {
  const base = DOTS[char] ?? char, source = LETTERS[base];
  if (!source) throw new Error(`Die Handschrift kennt das Zeichen „${char}“ nicht`);
  const strokes = source.split("|").map((part) => { const p = parse(part); return through(p.map(({ at }) => at), (i) => p[i]!.hard, p.length === 2 ? 1 : 5); });
  const top = base === base.toUpperCase() ? 1.95 : 1.4;
  return DOTS[char] ? [...strokes, [[0.24, top], [0.28, top - 0.07]], [[0.6, top], [0.64, top - 0.07]]] : strokes;
}

/** Wie viel der Zeile links vom Ansatz steht */
const PULL = { left: 0, center: 0.5, right: 1 } as const;
export type ScriptOptions = { /** Höhe von „x“ in Metern */ size: number; align?: "left" | "center" | "right"; /** Neigung nach rechts */ slant?: number; /** Wie unruhig die Zeile läuft, 0 ist wie gestochen */ hand?: number; /** Breite der Buchstaben und Lücken, 1 ist normal */ narrow?: number; random?: () => number };
/** Eine Zeile als Striche, beginnend bei `at` auf der Grundlinie. `width` ist ihre Länge. */
export function script(text: string, at: V2, { size, align = "left", slant = 0.12, hand = 0.05, narrow = 1, random = () => 0.5 }: ScriptOptions): { strokes: V2[][]; width: number } {
  let pen = 0;
  const strokes: V2[][] = [];
  for (const char of text) {
    if (char === " ") { pen += SPACE; continue; }
    const shape = letter(char), right = Math.max(...shape.flat().map(([x]) => x)), lift = (random() - 0.5) * 2 * hand, grow = 1 + (random() - 0.5) * 2 * hand, lean = slant + (random() - 0.5) * hand;
    for (const s of shape) strokes.push(s.map(([x, y]) => [pen + (x + y * lean) * grow, y * grow + lift]));
    pen += right * grow + GAP * (0.85 + 0.3 * random());
  }
  const width = (pen - GAP) * size * narrow, x0 = at[0] - PULL[align] * width;
  return { strokes: strokes.map((s) => s.map(([x, y]): V2 => [x0 + x * size * narrow, at[1] + y * size])), width };
}
