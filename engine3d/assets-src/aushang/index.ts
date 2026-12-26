// Aushang im Lehrgang: Korktafel mit alten Zetteln, darauf das Blatt der Woche (`part:zettel-…`). Ursprung: Wand, Boden, Mitte der Tafel.
import type { BufferGeometry, Object3D } from "three";
import { cast, studs } from "../kit/fittings.ts";
import { visible } from "../kit/hidden.ts";
import { defineAsset } from "../kit/index.ts";
import { sheet } from "../kit/ink.ts";
import { plank } from "../kit/joinery.ts";
import { script, through } from "../kit/script.ts";
import { finish, type V2, type V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { GLOVE, MITTEN, type Note, NOTES, type Row } from "./texte.ts";

const MID = 1.6, CORK = 0.032, own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
/** Tintenstrich als flaches Band, Schauseite +Z */
function ribbon(stroke: readonly V2[], wide: number): BufferGeometry {
  // Punkte sind kürzer als der Strich breit ist: strecken, sonst verschwinden sie
  const [x0, y0] = stroke[0], [x1, y1] = stroke.at(-1)!, line: readonly V2[] = stroke.length === 2 && Math.hypot(x1 - x0, y1 - y0) < wide * 1.2 ? [[x0 - wide * 0.65, y0], [x0 + wide * 0.65, y0]] : stroke;
  const points: number[] = [], index: number[] = [];
  line.forEach(([u, v], k) => {
    const a = line[Math.max(0, k - 1)], b = line[Math.min(line.length - 1, k + 1)], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (-(b[1] - a[1]) / len) * (wide / 2), ny = ((b[0] - a[0]) / len) * (wide / 2);
    points.push(u - nx, v - ny, 0, u + nx, v + ny, 0);
    if (k) { const i = k * 2; index.push(i - 2, i, i - 1, i - 1, i, i + 1); }
  });
  return finish({ points, index });
}
/** Zettel: Papier mit hochgebogener Ecke, Mitte im Ursprung. Die Rückseite fehlt, sie kostete nur Lichtwerte. */
function paper(kit: Kit, w: number, h: number, tone: number, curl = 0.02): BufferGeometry {
  const g = visible(kit.deform(sheet(w, h, 0.0012, 10, 10), (p) => { p.z += curl * Math.max(0, p.x / w - p.y / h - 0.62) ** 1.5 * 3; }), (_, n) => n[2] > -0.3);
  return own(kit.paint(kit.paint(g, { tone, dirt: 0.12 }), { dirt: 0.5, where: ([x, y]) => Math.max(0, kit.noise(x * 9 + tone * 7, y * 9, 1) - 0.55) }));
}
const WIDTH = 0.6, HEIGHT = 0.68, INNER = WIDTH - 0.07;
type Lettered = { ink: BufferGeometry[]; end: number };
/** Zeilen von oben nach unten, mittig. Zu lange werden kleiner statt breiter als das Blatt. */
function write(kit: Kit, { id, rows }: Note): Lettered {
  const random = kit.rng(`aushang-${id}`), ink: BufferGeometry[] = [], fit = ({ text, size }: Row) => Math.min(size, (INNER / script(text, [0, 0], { size: 1 }).width));
  let y = HEIGHT / 2 - 0.045;
  for (const row of rows) {
    const size = fit(row), wide = size * (row.thin ? 0.12 : row.size > 0.04 ? 0.2 : 0.17), { strokes, width } = script(row.text, [0, y - size * 1.6], { size, align: "center", random, hand: 0.05 });
    y -= size * (row.size > 0.04 ? 2.3 : 2.45);
    const line = (dy: number): V2[] => through([[-width / 2 - 0.01, y + dy], [0, y + dy + 0.004], [width / 2 + 0.012, y + dy - 0.002]]);
    ink.push(...strokes.map((s) => ribbon(s, wide)), ...Array.from({ length: row.under ?? 0 }, (_, i) => ribbon(line(size * 0.3 - i * 0.017), 0.006)), ...(row.strike ? [ribbon(line(size * 1.35), 0.006)] : []));
  }
  return { ink, end: y };
}
/** Skizze, Liste, Los und Suppenfleck. `paper` liegt über dem Blatt, `ink` darüber. */
function extra(kit: Kit, { extra: kind, extraText = "" }: Note, y: number): { ink: BufferGeometry[]; paper: BufferGeometry[]; stain: BufferGeometry[] } {
  const none = { ink: [], paper: [], stain: [] }, low = -HEIGHT / 2 + 0.03;
  if (kind === "wegskizze") {
    // Der Gang von oben, der Pfeil führt nach links zur Tür
    const s = 0.075, m = (low + y) / 2, walls: V2[][] = [[[-3, 0.5], [3, 0.5]], [[-3, -0.5], [3, -0.5]], [[3, 0.5], [3, -0.5]], [[-3, 0.5], [-3, 0.32]], [[-3, -0.32], [-3, -0.5]], [[2.2, 0], [-2.6, 0.02]], [[-2.2, 0.24], [-2.62, 0.02], [-2.2, -0.2]]];
    return { ...none, ink: walls.map((w) => ribbon(w.map(([a, b]): V2 => [a * s, m + b * s]), 0.006)) };
  }
  if (kind === "liste") {
    const random = kit.rng("honor"), size = 0.022, n = Math.floor((y - low) / 0.048);
    return { ...none, ink: Array.from({ length: n }, (_, i) => { const at = y - 0.012 - (i + 1) * 0.046; return [ribbon([[-0.25, at - 0.008], [0.25, at - 0.008]], 0.002), ...script(extraText, [-0.21 + random() * 0.012, at], { size, random, hand: 0.08 }).strokes.map((s) => ribbon(s, size * 0.17))]; }).flat() };
  }
  if (kind === "los") return { ...none, paper: [own(kit.place(paper(kit, 0.2, 0.13, 1, 0.012), { at: [0.17, low + 0.05, 0.004], rotate: [0, 0, -7] }))] };
  if (kind === "fleck") {
    const blob = (x: number, at: number, r: number, seed: number) => kit.place(finish({ points: [0, 0, 0, ...Array.from({ length: 28 }, (_, i) => { const a = (i / 28) * Math.PI * 2, q = r * (0.75 + 0.5 * kit.noise(Math.cos(a) * 1.6, Math.sin(a) * 1.6, seed)); return [Math.cos(a) * q, Math.sin(a) * q, 0]; }).flat()], index: Array.from({ length: 28 }, (_, i) => [0, i + 1, ((i + 1) % 28) + 1]).flat() }), { at: [x, at, 0] });
    return { ...none, stain: [blob(0.08, low + 0.1, 0.11, 2), blob(-0.12, low + 0.06, 0.026, 5), blob(0.24, low + 0.18, 0.016, 7), blob(-0.02, low + 0.24, 0.012, 9)].map((g) => own(kit.paint(g, { tone: -0.5, dirt: 0.7 }))) };
  }
  return none;
}
const inked = (kit: Kit, list: BufferGeometry[]) => kit.mesh(own(kit.paint(kit.merge(list), { tone: -1 })), "tafel", { castShadow: false });

/** Blatt der Woche links auf der Tafel */
function weekly(kit: Kit, note: Note, i: number): Object3D {
  const { ink, end } = write(kit, note), more = extra(kit, note, end), put = { at: [-0.2, MID, CORK + 0.012] as V3, rotate: [0, 0, [-0.8, 0.9, -0.5][i % 3]] as V3 }, lay = (list: BufferGeometry[], z: number) => list.map((g) => own(kit.place(kit.place(g, { at: [0, 0, z] }), put)));
  const pins = [[-0.25, 0.315], [0.25, 0.318]].map(([x, y]): readonly [V3, V3] => [[x, y, 0.004], [0, 0, 1]]);
  return kit.part(`zettel-${note.id}`,
    kit.mesh(kit.merge([...lay([paper(kit, WIDTH, HEIGHT, 0.95)], 0), ...lay(more.paper, 0.002)]), "papier", { castShadow: false }),
    ...(more.stain.length ? [kit.mesh(kit.merge(lay(more.stain, 0.0022)), "papier", { castShadow: false })] : []),
    inked(kit, lay([...ink, ...more.ink], 0.0026)), kit.mesh(kit.merge(lay([studs(pins, 0.009)], 0)), "messing", { castShadow: false }));
}
/** Der vermisste Handschuh, unten rechts */
function glove(kit: Kit): Object3D {
  const s = 0.062, w = 0.24, h = 0.3, line = through(MITTEN.map(([x, y]): V2 => [x * s, y * s - 0.045]), (i) => !i || i === MITTEN.length - 1, 4), random = kit.rng("handschuh"), put = { at: [0.35, 1.44, CORK + 0.008] as V3, rotate: [0, 0, -4] as V3 };
  const knit = [0.012, 0.024].map((y): V2[] => [[-0.36 * s, y - 0.045], [0.36 * s, y - 0.045]]), text = script(GLOVE, [0, -0.115], { size: 0.015, align: "center", random }).strokes;
  const lay = (list: BufferGeometry[], z: number) => list.map((g) => own(kit.place(kit.place(g, { at: [0, 0, z] }), put)));
  return kit.part("zettel-handschuh", kit.mesh(kit.merge(lay([paper(kit, w, h, 0.75, 0.016)], 0)), "papier", { castShadow: false }), inked(kit, lay([ribbon(line, 0.0045), ...knit.map((k) => ribbon(k, 0.0028)), ...text.map((t) => ribbon(t, 0.0036))], 0.002)), kit.mesh(kit.merge(lay([studs([[[0, 0.13, 0.003], [0, 0, 1]]], 0.009)], 0)), "messing", { castShadow: false }));
}
/** Unleserliche Zeile aus Zacken. `kit/scrawl.ts` baut runde Striche, das wären hier dreimal so viele Dreiecke. */
function jagged(random: () => number, [x0, y]: V2, width: number, size: number): BufferGeometry[] {
  const out: BufferGeometry[] = [];
  for (let x = 0; x < width - size * 2;) {
    const word: V2[] = [], letters = 2 + Math.floor(random() * 6);
    for (let i = 0; i < letters && x < width; i++) { word.push([x0 + x, y + 0.1 * size], [x0 + x + size * 0.32, y + size * (random() < 0.24 ? 1.8 : 0.9)]); x += size * (0.6 + 0.3 * random()); }
    word.push([x0 + x, y]); out.push(ribbon(word, size * 0.18)); x += size * 0.9;
  }
  return out;
}
/** Alte Zettel, unleserlich: Mitte, Breite, Höhe, Drehung, Tönung */
const OLD: readonly [number, number, number, number, number, number][] = [
  [-0.33, 1.72, 0.27, 0.36, 3, 0.25], [-0.06, 1.8, 0.24, 0.27, -5, 0.05], [-0.36, 1.4, 0.23, 0.26, -4, 0], [-0.06, 1.44, 0.28, 0.33, 2, 0.35], [0.25, 1.83, 0.2, 0.26, 4, 0.3], [0.43, 1.78, 0.15, 0.33, -3, -0.1], [0.23, 1.5, 0.14, 0.2, -6, 0.1], [0.41, 1.36, 0.2, 0.16, 5, 0.2], [0.36, 1.58, 0.17, 0.13, 2, 0.45],
];
function old(kit: Kit): Object3D[] {
  const papers: BufferGeometry[] = [], ink: BufferGeometry[] = [], pins: (readonly [V3, V3])[] = [];
  for (const [i, [x, y, w, h, turn, tone]] of OLD.entries()) {
    const z = CORK + 0.0015 + (i % 3) * 0.0022, put = { at: [x, y, z] as V3, rotate: [0, 0, turn] as V3 }, rows = Math.floor((h - 0.07) / 0.026);
    papers.push(own(kit.place(paper(kit, w, h, tone, 0.012), put)));
    const random = kit.rng(`alt-${i}`);
    for (let r = 0; r < rows; r++) ink.push(...jagged(random, [-w / 2 + 0.025, h / 2 - 0.055 - r * 0.026], (w - 0.05) * (r === rows - 1 ? 0.55 : 1), r ? 0.0085 : 0.013).map((g) => own(kit.place(kit.place(g, { at: [0, 0, 0.0018] }), put))));
    pins.push([[x + 0.004, y + h / 2 - 0.018, z + 0.002], [0, 0, 1]]);
  }
  return [kit.mesh(kit.merge(papers), "papier", { castShadow: false }), inked(kit, ink), kit.mesh(studs(pins, 0.0075), "messing", { castShadow: false })];
}
/** Rahmen mit Gesims, daran ein Bleistift an der Schnur */
function frame(kit: Kit): Object3D[] {
  const bar = (w: number, h: number, x: number, y: number, seed: string, t = 0.055) => kit.paint(kit.place(plank(kit, w, h, t, seed, 0.006), { at: [x, y, t / 2] }), { tone: -0.2 }), tie = 0.52;
  const wood = [bar(1.16, 0.062, 0, 2.0, "oben"), bar(1.16, 0.062, 0, 1.2, "unten"), bar(0.062, 0.74, -0.549, MID, "links", 0.048), bar(0.062, 0.74, 0.549, MID, "rechts", 0.048)];
  const cornice = [[1.2, 0.02, 0.085, 2.041], [1.17, 0.016, 0.07, 2.059], [1.12, 0.012, 0.062, 1.163]].map(([w, h, d, y], i) => kit.paint(kit.uv(kit.place(kit.bevelBox(w, h, d, { bevel: 0.004, segments: 1, rim: 0 }), { at: [0, y, d / 2] }), "grain", { along: "x", offset: [i, i * 2] }), { tone: i ? -0.1 : 0.1, wear: 0.25 }));
  const string = kit.tube([[tie, 1.2, 0.062], [tie + 0.012, 1.1, 0.075], [tie - 0.006, 1.0, 0.085], [tie, 0.965, 0.088]], 0.0018, { radial: 4 }), pencil = kit.place(kit.lathe([[0, 0], [0.0045, 0.014], [0.0045, 0.13], [0, 0.13]], { segments: 6, bevel: 0, along: "y" }), { at: [tie, 0.84, 0.09], rotate: [0, 0, 4] });
  return [kit.mesh(kit.merge([...wood, ...cornice]), "holz-dunkel"), kit.mesh(kit.merge([string]), "stoff"), kit.mesh(pencil, "holz"), kit.mesh(cast(studs([-0.549, 0.549].flatMap((x) => [1.2, 2.0].map((y): readonly [V3, V3] => [[x, y, 0.056], [0, 0, 1]])), 0.011)), "gusseisen")];
}
export default defineAsset({
  id: "aushang",
  budget: { triangles: 50000, size: [1.2, 1.23, 0.1], tolerance: 0.05 },
  build(kit) {
    // Alle Blätter der Wochen liegen übereinander: Gerechnete Verdeckung färbte sie schwarz. Der Schatten am Rahmen ist gemalt.
    kit.ambient(false);
    const cork = kit.refine(kit.place(kit.bevelBox(1.05, 0.75, CORK, { bevel: 0 }), { at: [0, MID, CORK / 2] }), 0.045);
    kit.paint(cork, { tone: -0.7, dirt: 0.45 }); kit.paint(cork, { tone: -0.25, where: ([x, y]) => (kit.noise(x * 40, y * 40, 2) - 0.45) * 2.5 });
    kit.paint(cork, { tone: -1, dirt: 0.8, where: ([x, y]) => 1 - Math.min(0.52 - Math.abs(x), 0.37 - Math.abs(y - MID)) / 0.07 });
    return kit.group(
      kit.mesh(own(cork), "papier"), kit.pivot("tafel", [0, 0, 0], ...frame(kit), ...old(kit)), ...NOTES.map((note, i) => weekly(kit, note, i)), glove(kit),
      kit.hotspot("hotspot-aushang", kit.place(kit.bevelBox(1.2, 0.96, 0.1, { bevel: 0 }), { at: [0, 1.6, 0.05] })),
    );
  },
});
