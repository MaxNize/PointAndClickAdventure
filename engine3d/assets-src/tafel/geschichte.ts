// Geschichte der Alchemie bei Memoria Pulvis: eine Zeitleiste mit dem Lineal, im Maßstab, in enger steiler Schrift, und viel zu viel davon.
// Das einzige Fremde ist der Rest von „Trends“. Er ging nicht ab, also hat er einen Rahmen bekommen, und alles andere weicht ihm aus.
// Leserlich ist nur, was sie in der Stunde selbst sagt (leihzettel.json, room.json). Alles Weitere bleibt Gekritzel: Was in diesen
// Jahren geschah, ist im Kanon offen.
import type { Chalk, StrokeOptions, WriteOptions } from "../kit/chalk.ts";
import type { V2 } from "../kit/solid.ts";

/** Überschrift von Novitas Fumus. Muss in beiden Bildern der erste Strich sein, sonst sieht die Schrift anders aus. */
export const headline = (c: Chalk, how: StrokeOptions): number => c.write("TRENDS!", [-1.1, 0.42], { size: 0.135, w: 0.02, slant: 0.22, ...how });

/** Achse der Zeitleiste: Jahr 0 links, das Jahr der Handlung rechts, dazwischen gleich viel Platz für jedes Jahr */
export const AXIS = { y: -0.06, from: -1.12, to: 1.12, last: 511 } as const;
export const yearX = (year: number): number => AXIS.from + ((AXIS.to - AXIS.from) * year) / AXIS.last;

const RULED = { shake: 0, dry: 0.02 } as const;
const neat = (size: number): WriteOptions => ({ size, w: Math.max(0.0042, size * 0.15), slant: 0, hand: 0.008, narrow: 0.8, dry: 0, shake: 0, step: size * 0.22 });
const TINY = 0.0135, LEADING = 0.0315;

/** Senkrechte von der Achse zu einer Spalte. Oben oder unten hängt der Text rechts daran, Zeile unter Zeile gleich lang. */
type Column = readonly [year: number, end: number, width: number, title?: string];
function column(c: Chalk, [year, end, width, title]: Column): void {
  const x = yearX(year), up = end > AXIS.y, start = AXIS.y + (up ? 0.03 : -0.085);
  c.line([[x, up ? AXIS.y : AXIS.y - 0.075], [x, end]], { ...RULED, w: 0.0042 });
  let y = (up ? end : start) - 0.02;
  if (title !== undefined) {
    c.write(String(year), [x + 0.014, y - 0.016], neat(0.03)); c.write(title, [x + 0.014, y - 0.056], neat(0.0235)); y -= 0.094;
  } else { c.scrawl([x + 0.014, y], width * 0.55, TINY * 1.25, { w: 0.0034 }); c.line([[x + 0.014, y - 0.01], [x + 0.014 + width * 0.55, y - 0.01]], { ...RULED, w: 0.0028, lanes: 1 }); y -= 0.037; }
  for (const floor = up ? start : end; y > floor; y -= LEADING) c.scrawl([x + 0.014, y], width, TINY);
}

/** Vier Züge mit dem Schwamm, immer waagerecht, dann aufgegeben. Liegt als Staub auf dem Schiefer, unter der Schrift. */
export function wiped(c: Chalk): void {
  for (const [y, from, to, faint] of [[0.612, -1.0, -0.16, 0.45], [0.55, -1.1, -0.04, 0.3], [0.487, -1.12, -0.08, 0.35], [0.425, -1.04, -0.2, 0.5]] as const) c.curve([[from, y - 0.012], [(from + to) / 2, y + 0.01], [to, y - 0.004]], { w: 0.066, lanes: 15, dry: 0.4, faint, step: 0.024, shake: 0 });
}

/** Was von der Stunde davor übrig ist: Der Staub ist verteilt, das Wort steht noch, die rote Kreide ist am hartnäckigsten */
function leftover(c: Chalk): void {
  headline(c, { dry: 0.45, faint: 0.42 });
  c.curve([[-1.12, 0.35], [-0.7, 0.372], [-0.22, 0.362]], { red: true, w: 0.017, dry: 0.4 }); c.curve([[-1.04, 0.315], [-0.66, 0.332], [-0.3, 0.325]], { red: true, w: 0.012, dry: 0.5 });
  const box = (gap: number, w: number): void => { const [l, b, r, t] = [-1.15 - gap, 0.287 - gap, 0.005 + gap, 0.672 + gap]; const corners: V2[] = [[l, b], [r, b], [r, t], [l, t]]; corners.forEach((p, i) => c.line([p, corners[(i + 1) % 4]!], { ...RULED, w })); };
  box(0, 0.0075); box(0.014, 0.004);
  c.write("511", [-0.195, 0.348], neat(0.0205)); c.write("Nicht von mir", [-0.195, 0.306], neat(0.0175));
}

/** Bis hierhin reichen die Spalten: links deckt der Rahmen, rechts die Überschrift */
const COLUMNS: readonly Column[] = [
  [122, 0.25, 0.17], [168, 0.25, 0.16], [212, 0.25, 0.185, "Bibliothek"], [263, 0.44, 0.185], [313, 0.44, 0.185], [361, 0.44, 0.185], [409, 0.44, 0.185, "Das Buch"], [457, 0.36, 0.19],
  [92, -0.69, 0.185], [141, -0.69, 0.185], [190, -0.69, 0.185], [239, -0.69, 0.185], [288, -0.69, 0.185], [337, -0.69, 0.185], [386, -0.55, 0.185], [435, -0.55, 0.185],
];

/** Alle fünf Jahre ein Strich, alle fünfzig ein langer mit Zahl. Die Achse endet genau heute, ohne Pfeil. */
function axis(c: Chalk): void {
  const long = { up: 0.04, w: 0.006, lanes: 2 }, middle = { up: 0.021, w: 0.0036, lanes: 1 }, short = { ...middle, up: 0.012 };
  c.line([[AXIS.from, AXIS.y], [AXIS.to, AXIS.y]], { ...RULED, w: 0.0115 });
  for (let year = 0; year <= AXIS.last; year += 5) {
    const x = yearX(year), { up, ...o } = year % 50 === 0 ? long : year % 10 === 0 ? middle : short;
    c.line([[x, AXIS.y], [x, AXIS.y - up]], { ...RULED, ...o });
  }
  for (let year = 50; year <= AXIS.last; year += 50) c.write(String(year), [yearX(year), AXIS.y - 0.068], { ...neat(0.0165), align: "center" });
}

/** Jahr 0, und danach zwei Zeilen und sehr viel vorbereiteter Platz */
function beginning(c: Chalk): void {
  const left = AXIS.from + 0.012;
  c.line([[AXIS.from, AXIS.y - 0.04], [AXIS.from, 0.25]], { ...RULED, w: 0.0115 });
  c.write("0", [AXIS.from + 0.028, 0.18], neat(0.046)); c.write("Der Einschlag", [AXIS.from + 0.028, 0.105], neat(0.034));
  c.line([[yearX(1), AXIS.y], [yearX(1), -0.55]], { ...RULED, w: 0.0042 });
  for (let i = 0; i < 9; i++) {
    const y = -0.19 - i * 0.046;
    if (i < 2) c.write(`${i + 1}  nichts überliefert`, [left + 0.012, y], neat(0.0215));
    c.line([[left, y - 0.011], [left + 0.36, y - 0.011]], { ...RULED, w: 0.0028, lanes: 1 });
  }
  c.write("Fragen: nicht im Lehrplan", [left + 0.004, -0.64], neat(0.0195));
}

/** Rechts außen ist kein Platz mehr, hier steht der Text links der Linie */
function today(c: Chalk): void {
  const x = yearX(489) - 0.014;
  c.line([[yearX(489), AXIS.y - 0.04], [yearX(489), -0.69]], { ...RULED, w: 0.0042 });
  c.write("489", [x, -0.625], { ...neat(0.03), align: "right" }); c.write("Mein erster Tag", [x, -0.675], { ...neat(0.0235), align: "right" });
  c.line([[AXIS.to, AXIS.y - 0.04], [AXIS.to, 0.47]], { ...RULED, w: 0.0085 });
  c.write("511  heute", [AXIS.to - 0.016, 0.415], { ...neat(0.03), align: "right" });
}

export function history(c: Chalk): void {
  leftover(c);
  c.write("Geschichte der Alchemie", [0.06, 0.605], neat(0.054));
  for (const [y, w] of [[0.572, 0.0065], [0.56, 0.004]] as const) c.line([[0.06, y], [AXIS.to, y]], { ...RULED, w });
  c.write("0 bis 511 n. Ip", [0.06, 0.5], neat(0.03));
  axis(c);
  for (const col of COLUMNS) column(c, col);
  beginning(c); today(c);
}
