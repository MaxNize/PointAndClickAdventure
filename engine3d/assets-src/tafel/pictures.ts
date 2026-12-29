// Was auf der Tafel steht, je Unterricht ein Bild. Maße in Metern um die Mitte des Schiefers, sichtbar sind x ±1,2 und y ±0,72.
// Neues Bild: hier eine Funktion, in `index.ts` ein `part:tafel-…`, im Raum (room.json) unter `parts` die Bedingung.
import { chalk, type Chalk } from "../kit/chalk.ts";
import type { V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { headline, history, wiped } from "./geschichte.ts";
import { healing, incendium, plaques } from "./semester2.ts";

const RED = { red: true, dry: 0.2 } as const;
/** Erlenmeyerkolben: Fuß bei `y`, `fill` ist der Pegel von 0 bis 1 */
function flask(c: Chalk, x: number, y: number, h: number, fill: number): void {
  const b = h * 0.42, n = h * 0.1, s = h * 0.66, at = (t: number): number => b + (n - b) * t;
  c.line([[x - n * 1.5, y + h], [x + n * 1.5, y + h]]);
  c.line([[x - n, y + h], [x - n, y + s], [x - b, y + 0.02], [x - b + 0.02, y], [x + b - 0.02, y], [x + b, y + 0.02], [x + n, y + s], [x + n, y + h]]);
  c.curve([[x - at(fill * s / h * 1.35), y + fill * s], [x - b * 0.2, y + fill * s - 0.008], [x + b * 0.2, y + fill * s + 0.006], [x + at(fill * s / h * 1.35), y + fill * s]], { w: 0.006 });
}
/** Magister Uhu, von Schülern in die Ecke gemalt */
function owl(c: Chalk, x: number, y: number, s: number): void {
  const o = { w: 0.0065, dry: 0.25 }, at = (list: V2[]): V2[] => list.map(([u, v]) => [x + u * s, y + v * s]);
  c.curve(at([[-0.42, 0.75], [-0.5, 0.3], [-0.42, -0.4], [0, -0.68], [0.42, -0.4], [0.5, 0.3], [0.42, 0.75]]), o);
  c.line(at([[-0.42, 0.75], [-0.36, 1.02], [-0.16, 0.84], [0.16, 0.84], [0.36, 1.02], [0.42, 0.75]]), o);
  for (const k of [-1, 1]) {
    c.circle(x + k * 0.2 * s, y + 0.48 * s, 0.17 * s, o); c.circle(x + k * 0.17 * s, y + 0.47 * s, 0.04 * s, { w: 0.008, dry: 0 });
    c.curve(at([[k * 0.44, 0.15], [k * 0.3, -0.1], [k * 0.36, -0.42]]), o);
    c.line(at([[k * 0.14, -0.66], [k * 0.14, -0.78]]), o); c.line(at([[k * 0.22, -0.8], [k * 0.06, -0.78]]), o);
  }
  c.line(at([[-0.05, 0.36], [0, 0.22], [0.05, 0.36]]), o);
  for (const [v, n] of [[0.02, 3], [-0.16, 4], [-0.34, 3]] as const) for (let i = 0; i < n; i++) { const u = (i - (n - 1) / 2) * 0.15; c.line(at([[u - 0.04, v], [u, v - 0.07], [u + 0.04, v]]), { w: 0.005, dry: 0.3 }); }
  // Doktorhut
  c.line(at([[-0.4, 1.06], [0, 1.22], [0.4, 1.06], [0, 0.92], [-0.4, 1.06]]), o); c.curve(at([[0, 1.07], [0.36, 1.0], [0.42, 0.8]]), o);
}

/** Erste Vorlesung bei Iuvare Sal: drei Rezepte aus dem Buch */
function basics(c: Chalk): void {
  const w = c.write("Grundlagen der Alchemie", [-1.12, 0.52], { size: 0.088, w: 0.012, dry: 0.12 });
  c.curve([[-1.12, 0.462], [-1.12 + w * 0.5, 0.452], [-1.12 + w, 0.466]], { w: 0.01, dry: 0.2 }); c.curve([[-1.08, 0.438], [-1.1 + w * 0.6, 0.43]], { w: 0.007 });
  const columns = [["Klärwasser", "Quellwasser", "+ Holzkohle", "trennt"], ["Bindeleim", "Harz", "+ Nährschlamm", "verbindet"], ["Leuchtstein", "Schwerspat", "+ Holzkohle", "leuchtet"]] as const;
  columns.forEach(([name, one, two, does], i) => {
    const x = -1.1 + i * 0.77;
    c.write(`${i + 1}. ${name}`, [x, 0.27], { size: 0.056, w: 0.0085, dry: 0.15 });
    c.write(one, [x + 0.05, 0.165], { size: 0.041 }); c.write(two, [x + 0.02, 0.075], { size: 0.041 });
    c.arrow([[x + 0.02, -0.545], [x + 0.13, -0.545]], 0.03, { w: 0.007 }); c.write(does, [x + 0.17, -0.565], { size: 0.047, w: 0.0075, dry: 0.15 });
  });
  for (const x of [-0.375, 0.395]) c.line([[x, 0.33], [x + 0.006, -0.12], [x - 0.004, -0.6]], { w: 0.0055, dry: 0.5 });
  // 1: trübes Wasser wird klar, das Fremde sinkt
  flask(c, -0.95, -0.4, 0.34, 0.62); flask(c, -0.6, -0.4, 0.34, 0.62); c.arrow([[-0.81, -0.2], [-0.72, -0.2]], 0.028, { w: 0.007 });
  for (let i = 0; i < 9; i++) c.circle(-0.95 + 0.072 * Math.sin(i * 2.4) * (1 - i * 0.03), -0.36 + 0.014 * i, 0.005, { w: 0.005, dry: 0 });
  c.hatch([-0.72, -0.39], [-0.49, -0.365], 0.017, { w: 0.005 });
  // 2: zwei Hälften, dazwischen der Leim
  const half = (k: number, gap: number, y: number) => c.line([[0.02 + k * gap, y + 0.085], [0.02 + k * (gap + 0.17), y + 0.085], [0.02 + k * (gap + 0.17), y - 0.085], [0.02 + k * gap, y - 0.085], [0.02 + k * (gap - 0.025), y - 0.035], [0.02 + k * (gap + 0.02), y], [0.02 + k * (gap - 0.02), y + 0.045], [0.02 + k * gap, y + 0.085]]);
  half(-1, 0.055, -0.12); half(1, 0.055, -0.12); c.arrow([[0.02, -0.23], [0.02, -0.285]], 0.026, { w: 0.007 });
  half(-1, 0.022, -0.39); half(1, 0.022, -0.39); c.curve([[0.02, -0.3], [0.032, -0.35], [0.008, -0.4], [0.02, -0.48]], { ...RED, w: 0.013 });
  // 3: der Stein, Strahlen im Dunkeln
  c.hatch([0.53, -0.44], [1.09, -0.06], 0.024, { w: 0.0075, dry: 0.3 }, [0.825, -0.25, 0.205]);
  const stone: V2[] = [[0.72, -0.31], [0.75, -0.2], [0.83, -0.165], [0.91, -0.215], [0.93, -0.31], [0.72, -0.31]];
  c.line(stone, { w: 0.013, dry: 0 }); c.line([[0.75, -0.2], [0.8, -0.24], [0.79, -0.31]], { w: 0.007 }); c.line([[0.8, -0.24], [0.91, -0.215]], { w: 0.007 });
  for (let i = 0; i < 9; i++) { const a = (i * Math.PI) / 8, r = 0.15 + 0.05 * (i % 2); c.line([[0.825 + Math.cos(a) * 0.135, -0.27 + Math.sin(a) * 0.135], [0.825 + Math.cos(a) * (r + 0.05), -0.27 + Math.sin(a) * (r + 0.05)]], { w: 0.009, dry: 0.05 }); }
  owl(c, 1.04, 0.52, 0.14);
}

/** Alchemie-Techniken bei Creare Creta: Gleiches gegen Gleiches. Rechts unten bleibt Platz für Honor. */
function techniques(c: Chalk): void {
  c.write("Alchemie-Techniken", [-1.12, 0.52], { size: 0.084, w: 0.012, dry: 0.12, slant: 0.04 });
  c.line([[-1.12, 0.455], [0.02, 0.462]], { w: 0.009 });
  // Waage: Säule, Balken, zwei Schalen
  const x = -0.52, y = 0.2, arm = 0.4;
  c.line([[x, y + 0.03], [x, -0.44]], { w: 0.014, dry: 0.1 }); c.line([[x - 0.17, -0.45], [x + 0.17, -0.45]], { w: 0.014, dry: 0.1 }); c.curve([[x - 0.12, -0.44], [x - 0.05, -0.4], [x, -0.32], [x + 0.05, -0.4], [x + 0.12, -0.44]]);
  c.curve([[x - arm, y - 0.008], [x - arm / 2, y + 0.02], [x, y], [x + arm / 2, y + 0.02], [x + arm, y - 0.008]], { w: 0.013, dry: 0.1 }); c.circle(x, y + 0.055, 0.026);
  for (const [k, name, word] of [[-1, "blei", "Blei"], [1, "zinn", "Zinn"]] as const) {
    const u = x + k * arm;
    c.line([[u - 0.15, y - 0.31], [u, y - 0.01], [u + 0.15, y - 0.31]], { w: 0.006 }); c.line([[u - 0.17, y - 0.31], [u + 0.17, y - 0.31]], { w: 0.011 }); c.arc(u, y - 0.31, [0.16, 0.075], 180, 360, { w: 0.011 });
    c.sign(name, [u, y - 0.2], 0.17, { w: 0.013, dry: 0.05 }); c.write(word, [u, y - 0.48], { size: 0.05, align: "center", w: 0.0075 });
  }
  c.arrow([[x - 0.3, y + 0.1], [x - 0.12, y + 0.2], [x + 0.12, y + 0.2], [x + 0.29, y + 0.11]], 0.04, { w: 0.01, dry: 0.15 });
  c.arrow([[x + 0.24, -0.27], [x + 0.1, -0.215], [x - 0.1, -0.215], [x - 0.23, -0.27]], 0.04, { w: 0.01, dry: 0.15 });
  c.write("Gleiches gegen Gleiches", [x, -0.605], { size: 0.056, align: "center", w: 0.0085, dry: 0.12 });
  // Gold geht nicht, außer am Meteor
  c.sign("gold", [0.34, 0.2], 0.23, { w: 0.014, dry: 0.05 }); c.write("Gold", [0.34, 0.0], { size: 0.046, align: "center" });
  c.line([[0.2, 0.32], [0.49, 0.06]], { ...RED, w: 0.019 }); c.line([[0.48, 0.33], [0.21, 0.08]], { ...RED, w: 0.019 });
  c.arrow([[0.54, 0.2], [0.63, 0.225], [0.71, 0.21]], 0.034); c.write("nur am", [0.515, 0.27], { size: 0.031 }); c.write("Meteor", [0.92, 0.0], { size: 0.046, align: "center" });
  c.curve([[0.76, 0.13], [0.78, 0.25], [0.88, 0.335], [1.0, 0.31], [1.08, 0.22], [1.08, 0.13]], { w: 0.013, dry: 0.05 }); c.line([[0.73, 0.125], [1.11, 0.125]], { w: 0.011 });
  c.line([[0.86, 0.33], [0.9, 0.24], [0.84, 0.18], [0.87, 0.13]], RED); c.line([[0.9, 0.24], [1.0, 0.21], [1.04, 0.14]], RED);
  for (const [a, b] of [[35, 0.05], [65, 0.06], [95, 0.05], [125, 0.06], [150, 0.05]] as const) { const t = (a * Math.PI) / 180; c.line([[0.92 + Math.cos(t) * 0.24, 0.13 + Math.sin(t) * 0.25], [0.92 + Math.cos(t) * (0.24 + b), 0.13 + Math.sin(t) * (0.25 + b)]], { w: 0.008 }); }
}

/** Was Honor nachts dazugekritzelt hat, neben die Waage */
function honor(c: Chalk): void {
  const o = { size: 0.034, w: 0.0055, dry: 0.2, slant: 0.24, hand: 0.13 };
  c.line([[0.17, -0.09], [1.14, -0.075]], { w: 0.0055, dry: 0.5 });
  c.write("Prüfung: 10 Punkte!!", [0.2, -0.17], { ...o, size: 0.039, w: 0.0065 }); c.curve([[0.45, -0.193], [0.68, -0.2], [0.93, -0.19]], { ...RED, w: 0.007 });
  ["Blei", "Blei (heiß)", "Blei, langsam", "Blei!"].forEach((what, i) => {
    const y = -0.265 - i * 0.082, w = c.write(`${i + 1}. = ${what}`, [0.21 + 0.012 * (i % 2), y], o);
    c.line([[0.2, y + 0.014], [0.24 + w, y + 0.026]], { w: 0.0055 });
  });
  c.write("5. = ?", [0.21, -0.6], { ...o, size: 0.044, w: 0.0075 });
  for (let i = 0; i < 4; i++) c.line([[0.93 + i * 0.032, -0.33], [0.937 + i * 0.032, -0.25]], { w: 0.007 }); c.line([[0.905, -0.315], [1.06, -0.262]], { w: 0.007 });
  // Blei, immer wieder nachgezogen
  c.sign("blei", [0.98, -0.5], 0.17, { w: 0.008, shake: 0.006 }); c.sign("blei", [0.984, -0.497], 0.172, { w: 0.007, shake: 0.008, dry: 0.4 });
}

/** Trends in Alchemie bei Novitas Fumus: viel Schwung, wenig Inhalt */
function trends(c: Chalk): void {
  headline(c, { dry: 0.1 }); c.write("in Alchemie", [0.03, 0.43], { size: 0.056, w: 0.008 });
  c.curve([[-1.12, 0.35], [-0.7, 0.372], [-0.22, 0.362]], { ...RED, w: 0.017 }); c.curve([[-1.04, 0.315], [-0.66, 0.332], [-0.3, 0.325]], { ...RED, w: 0.012 });
  // Die Kurve zeigt nach oben, die Achsen haben keine Einheit
  c.arrow([[-1.06, -0.6], [-1.055, -0.2], [-1.06, 0.2]], 0.045, { w: 0.011 }); c.arrow([[-1.09, -0.565], [-0.5, -0.57], [0.02, -0.56]], 0.045, { w: 0.011 });
  c.arrow([[-1.02, -0.52], [-0.72, -0.47], [-0.46, -0.3], [-0.28, 0], [-0.17, 0.23]], 0.075, { w: 0.021, dry: 0.05 });
  c.write("früher", [-0.98, -0.42], { size: 0.036 }); c.write("heute", [-0.33, -0.5], { size: 0.04 }); c.write("Glanz", [-1.02, 0.11], { size: 0.04 });
  for (const [x, y, r] of [[-0.06, 0.26, 0.05], [0.04, 0.12, 0.03], [-0.3, 0.2, 0.028]] as const) for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 4, q = i % 2 ? r * 0.55 : r; c.line([[x - Math.cos(a) * q, y - Math.sin(a) * q], [x + Math.cos(a) * q, y + Math.sin(a) * q]], { w: 0.007, dry: 0.05 }); }
  // Zwei Gruppen, je ein Krümel
  [0.42, 0.88].forEach((x, i) => {
    c.write(`Gruppe ${i + 1}`, [x, 0.25], { size: 0.046, align: "center", w: 0.0075 }); c.circle(x, 0.08, 0.115, { w: 0.01 });
    c.line([[x - 0.028, 0.06], [x, 0.115], [x + 0.03, 0.075], [x + 0.008, 0.04], [x - 0.028, 0.06]], { ...RED, w: 0.011 });
  });
  c.write("1 Krümel, geliehen!", [0.64, -0.13], { size: 0.041, align: "center", w: 0.0065 }); c.line([[0.6, -0.158], [1.0, -0.15]], { w: 0.006 });
  // Leuchtstein, dann wertvoller
  c.write("Leuchtstein", [0.2, -0.31], { size: 0.048, w: 0.0075 }); c.arrow([[0.74, -0.285], [0.8, -0.27], [0.88, -0.285]], 0.034, { w: 0.009 }); c.write("???", [0.94, -0.32], { size: 0.062, w: 0.011, dry: 0.05 });
  c.write("wertvoller!", [0.36, -0.52], { size: 0.075, w: 0.0125, dry: 0.08, slant: 0.22 }); c.curve([[0.36, -0.575], [0.68, -0.56], [1.04, -0.572]], { ...RED, w: 0.012 });
}

export const PICTURES = { grundlagen: basics, techniken: techniques, honor, trends, geschichte: history, incendiumkunde: incendium, heilkunde: healing, plakettenkunde: plaques } as const;
/** In der Geschichtsstunde steht noch die Überschrift von „Trends“. Mit demselben Anfang schreibt die Hand sie Strich für Strich gleich. */
const HANDS: Partial<Record<keyof typeof PICTURES, string>> = { geschichte: "trends" };
export const picture = (kit: Kit, name: keyof typeof PICTURES) => { const c = chalk(kit, HANDS[name] ?? name); PICTURES[name](c); return c.done(); };
/** Staub unter der Geschichtsstunde, aus dem Stoff der Tafel */
export const dust = (kit: Kit) => { const c = chalk(kit, "wisch"); wiped(c); return c.done(); };
/** Reste von früher: fast weggewischt, sie liegen unter jedem Bild */
export function ghost(kit: Kit) {
  const c = chalk(kit, "alt"), o = { dry: 0.5, w: 0.01 };
  c.sign("kupfer", [-0.3, -0.05], 0.4, o); c.circle(0.72, -0.18, 0.26, o); c.circle(0.72, -0.18, 0.19, o); c.write("Hausaufgabe", [-1.05, -0.28], { size: 0.06, ...o }); c.write("bis Montag", [-0.96, -0.42], { size: 0.06, ...o });
  c.sign("silber", [1.0, 0.3], 0.3, o); c.write("Schwefel + Salz", [-0.15, 0.36], { size: 0.05, ...o });
  return c.done();
}
