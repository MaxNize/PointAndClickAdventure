// Das Notizbuch des Bruders, auf der letzten Seite aufgeschlagen, auf einer weichen Schreibmappe. Rechts daneben ein Stapel leerer Bögen, so hoch
// wie das Buch: Darauf liegen lose Streifen eben. Unter allen Streifen ist die Auflage flach, was tiefer liegt, bleibt am Rand.
import type { BufferGeometry } from "three";
import { finer } from "../kit/finer.ts";
import { paper, pen, ribbons, type PaperSpec } from "../kit/paper.ts";
import { script } from "../kit/script.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { FLAT, MAT, PAGE } from "./measures.ts";

const SPINE = -PAGE.wide / 2, BLOCK = 0.0112, FLOOR = FLAT - BLOCK - 0.0024, SKIN = 0.0022, SHEET = 0.0006;
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
/** Vom Stehen ins Liegen: Der Fuß des Blatts liegt zum Betrachter */
const lay = (kit: Kit, g: BufferGeometry, [x, y, z]: V3, turn = 0) => own(kit.place(kit.place(g, { rotate: [-90, 0, 0] }), { at: [x, y, z], rotate: [0, turn, 0] }));
/** So fällt eine Seite in die Falz, `d`: Abstand zu ihr */
const fold = (d: number) => -0.0085 * Math.exp(-Math.max(0, d) / 0.0027);

/** Eine Hälfte des Buchs: Lagen, die nach unten immer etwas weiter herausschauen, obenauf die Seite. `side`: 1 rechts, -1 links */
function half(kit: Kit, side: 1 | -1, top: Partial<PaperSpec>) {
  const middle = SPINE + (side * PAGE.wide) / 2, foot = PAGE.high / 2, away = (x: number) => PAGE.wide / 2 + side * x, random = kit.rng(`lagen-${side}`);
  const under = Array.from({ length: 6 }, (_, i) => {
    const out = 0.0007 + i * 0.00055 + random() * 0.0005, sheet = paper(kit, { wide: PAGE.wide + out, high: PAGE.high + (random() - 0.35) * 0.0016, seed: `lage-${side}-${i}`, tone: 0.45 - 0.75 * random(), worn: 0.8, step: 0.012, curl: (x) => fold(away(x) + out / 2) });
    return lay(kit, sheet.page, [middle + (side * out) / 2, FLAT - SHEET - 0.0011 - i * 0.0017, foot + (random() - 0.5) * 0.0012]);
  });
  const face = paper(kit, { wide: PAGE.wide, high: PAGE.high, seed: `seite-${side}`, tone: 0, worn: 0.75, step: 0.0034, torn: { [side > 0 ? "right" : "left"]: 0.0006 }, curl: (x) => fold(away(x)) - 0.0005 * (away(x) / PAGE.wide) ** 2, ...top });
  const shaded = kit.paint(face.page, { tone: -0.9, dirt: 0.75, where: ([x]) => 0.9 * Math.exp(-((Math.max(0, away(x)) / 0.0075) ** 1.3)) });
  const put = (g: BufferGeometry) => lay(kit, g, [middle, FLAT - SHEET, foot]);
  return { paper: [...under, put(shaded)], ink: (list: BufferGeometry[]) => put(face.lay(list)) };
}

/** Eine Zeile in seiner Hand, klein und schnell. Lesen lässt sie sich nicht, damit niemand hier nach einem Hinweis sucht. */
export function scribble(random: () => number, at: V2, wide: number, size: number): V2[][] {
  const some = (list: string) => list[Math.floor(random() * list.length)]!, long = Math.round(wide / (size * 0.8)), pen = { size, narrow: 0.68, slant: 0.42, hand: 0.24, random };
  let text = some("DWUIN");
  for (let left = 1 + Math.floor(random() * 6); text.length < long; left--) { if (left < 0) { text += " "; left = 2 + Math.floor(random() * 7); } text += some(random() < 0.24 ? "ltdhgb" : "nmuirvwceuns"); }
  // Jeder zweite Punkt genügt bei dieser Größe.
  return script(text.trimEnd(), at, pen).strokes.map((line) => line.filter((_, i) => i % 2 === 0 || i === line.length - 1));
}

/** Links steht es dicht und klein, wie er sonst schrieb: Papier war ihm zu schade. Rechts blieben nur die Seitenzahl und Tropfen. */
function writing(kit: Kit): BufferGeometry[] {
  const random = kit.rng("dicht"), rows = Array.from({ length: 27 }, (_, i) => i).filter((i) => ![8, 17].includes(i));
  return [
    ribbons(rows.flatMap((i) => scribble(random, [-0.051 + 0.002 * random(), 0.198 - i * 0.0069 + 0.0008 * random()], [7, 16, 26].includes(i) ? 0.05 : 0.092 - 0.008 * random(), 0.0021)), 0.00017),
    pen(kit, ["57"], [-0.05, 0.004], { size: 0.0026, seed: "57", align: "left" }),
  ];
}

/** Weiches Leder mit abgesteppter Kante, der Rand fällt auf die Decke. Dazu der Einband des Buchs, der ringsum hervorschaut. */
function hides(kit: Kit) {
  const slab = (w: number, d: number, round: number, depth: number) => kit.place(kit.refine(kit.extrude(kit.rect(w, d, round, 7), { depth, bevel: 0.0009, segments: 2, rim: 0 }), 0.012), { rotate: [-90, 0, 0] });
  const [w, d] = [MAT.wide + 0.036, MAT.deep + 0.03], folder = kit.deform(slab(w, d, 0.016, 0.0026), (p) => {
    const rim = Math.min(w / 2 - Math.abs(p.x), d / 2 - Math.abs(p.z)), fall = Math.max(0, 1 - rim / 0.022) ** 2;
    p.y += FLOOR - SKIN - 0.0028 - 0.004 * fall + 0.0014 * (kit.noise(p.x * 19, 2, p.z * 19) - 0.5) * (1 - fall);
  });
  const cover = [1, -1].map((side) => kit.deform(kit.place(slab(PAGE.wide + 0.006, PAGE.high + 0.0085, 0.01, SKIN), { at: [SPINE + side * (PAGE.wide / 2 + 0.0034), FLOOR - 0.0004, 0] }), (p) => { const out = Math.abs(p.x - SPINE) / PAGE.wide, end = Math.abs(p.z) / (PAGE.high / 2); p.y += 0.0042 * Math.max(0, out) ** 6 * end ** 4 - 0.0008 * Math.max(0, 1 - out * 9); }));
  const worn = (g: BufferGeometry, tone: number) => own(kit.paintWear(kit.paint(g, { tone, dirt: 0.2 }), { amount: 0.75, dirt: 0.35, radius: 0.006 }));
  const inset = 0.0062, seam: V2[] = [], [x, z] = [w / 2 - inset, d / 2 - inset], stitch = 0.0052;
  for (let a = -x + 0.012; a < x - 0.012; a += stitch) seam.push([a, -z], [a, z]);
  const thread = seam.map(([a, b], i) => kit.place(kit.bevelBox(0.0034, 0.0007, 0.0008, { bevel: 0 }), { at: [a, FLOOR - SKIN + 0.0003 - 0.0036, b], rotate: [0, (i % 2 ? 5 : -5), 0] }));
  for (let b = -z + 0.012; b < z - 0.012; b += stitch) for (const s of [-1, 1]) thread.push(kit.place(kit.bevelBox(0.0008, 0.0007, 0.0034, { bevel: 0 }), { at: [s * x, FLOOR - SKIN - 0.0033, b], rotate: [0, 5, 0] }));
  return { folder: worn(folder, -0.5), cover: cover.map((g) => worn(g, 0.55)), thread: own(kit.paint(kit.merge(...thread), { tone: 0.2, dirt: 0.3 })) };
}

/** Leere Bögen, ungerade gestapelt: „Papier gekauft.“ */
function pile(kit: Kit): BufferGeometry[] {
  const random = kit.rng("stapel"), count = 8, wide = 0.115, high = 0.206;
  return Array.from({ length: count }, (_, i) => {
    const last = i === 0, turn = last ? -2.4 : -1.4 + (random() - 0.5) * 6, page = paper(kit, { wide, high, seed: `bogen-${i}`, tone: last ? -0.35 : -0.2 - 0.7 * random(), worn: 0.6, step: last ? 0.005 : 0.013, ...(last && { folds: { y: [[0.103, -0.0004]] } }) }).page;
    const c = Math.cos((turn * Math.PI) / 180), s = Math.sin((turn * Math.PI) / 180);
    return lay(kit, page, [0.1275 + (last ? 0 : (random() - 0.5) * 0.003) + s * (high / 2), FLAT - SHEET - 0.0002 - i * 0.00165, c * (high / 2) + (last ? 0 : (random() - 0.5) * 0.004)], turn);
  });
}

export function book(kit: Kit) {
  const left = half(kit, -1, {}), right = half(kit, 1, { stains: [[-0.03, 0.006, 0.0035]], step: 0.0026 }), { folder, cover, thread } = hides(kit);
  const ink = kit.merge(left.ink(writing(kit)), right.ink([pen(kit, ["58"], [0.046, 0.004], { size: 0.0026, seed: "58" })]));
  // Lesebändchen: aus der Falz über den Fuß der Seite hinaus
  const ribbon = lay(kit, ribbons([Array.from({ length: 14 }, (_, i): V2 => [0.0016 * Math.sin(i * 0.8), -i * 0.0023])], 0.0021), [SPINE + 0.003, FLOOR + 0.0052, PAGE.high / 2 - 0.004]);
  // Der Riemen, der es zuhält, liegt lose daneben
  const strap = kit.tube([[SPINE - PAGE.wide - 0.001, FLOOR + 0.0012, -0.052], [SPINE - PAGE.wide - 0.012, FLOOR + 0.0002, -0.058], [SPINE - PAGE.wide - 0.0165, FLOOR - 0.0006, -0.03], [SPINE - PAGE.wide - 0.0125, FLOOR - 0.0002, 0.004], [SPINE - PAGE.wide - 0.0155, FLOOR - 0.0006, 0.036], [SPINE - PAGE.wide - 0.0115, FLOOR + 0.0002, 0.056], [SPINE - PAGE.wide - 0.001, FLOOR + 0.0012, 0.05]] as V3[], 0.0018, { bend: 0.011, radial: 8 });
  return kit.part("unterlage",
    finer(kit, "seiten", 2.6, kit.mesh(own(kit.merge(...left.paper, ...right.paper, ...pile(kit))), "papier")),
    finer(kit, "einband", 2.4, kit.mesh(own(kit.merge(folder, ...cover)), "leder")),
    kit.mesh(ink, "tafel", { castShadow: false }), kit.mesh(thread, "stoff"), kit.mesh(own(kit.paint(kit.merge(strap), { tone: 0.25 })), "samt"), kit.mesh(own(kit.paint(ribbon, { tone: 0.5 })), "samt"),
  );
}
