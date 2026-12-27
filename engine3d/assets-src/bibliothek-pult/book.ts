// Das aufgeschlagene Buch auf Fabulas Pult. Es macht das Licht im Raum: Die Lampe `abglanz` sitzt davor, und was sich hier hebt,
// wirft seinen Schatten über die ganze Bücherwand. Eine Seite blättert um, der Ablauf steht in world3d/bibliothek/pult.json.
// Ursprung: Rücken des Buchs auf der Platte, der Rücken läuft entlang z.
import { type BufferGeometry, type Object3D, PlaneGeometry } from "three";
import type { V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

export const PAGE = { wide: 0.26, long: 0.36, strips: 4 } as const;
/** Oberkante der liegenden Seiten, vom Rücken nach außen: steil aus dem Falz, dann flach */
export const LIE: readonly V2[] = [[0, 0.024], [0.057, 0.05], [0.122, 0.053], [0.187, 0.046], [0.251, 0.036]];
/** Neigung der Streifen einer liegenden Seite in Grad, von innen nach außen */
export const TILT = LIE.slice(1).map(([x, y], i) => (Math.atan2(y - LIE[i]![1], x - LIE[i]![0]) * 180) / Math.PI);

/** Blasse Tinte, und so viele Zeilen trägt eine Seite */
export const INK = "#7f84a0", LINES = 24;

const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
/** Papier in seiner eigenen Farbe (`bild`): Im Strahl ist es weiß, und so bleibt es auch auf der Seite, die sich gerade hebt. Im Falz dunkler. */
const white = (kit: Kit, g: BufferGeometry, from = 0): BufferGeometry => own(kit.paintColor(kit.paintColor(g, "#dfe2ec"), "#8a90ac", { where: ([x, y], n) => Math.max(Math.min(1, Math.max(0, 1 - (Math.abs(x) + from) / 0.05)) * 0.85, n[1] < 0.3 && from === 0 && y < 0.05 ? 0.7 : 0) }));
/** Zeilen auf einem Streifen, je Streifen ein Stück davon: Jede Seite trägt dieselben, sonst sähe man das Zurückspringen.
 *  Wörter statt durchgehender Balken, in blasser Tinte und ohne Raumlicht wie das Papier. */
function lines(kit: Kit, i: number, y: number, side: 1 | -1): BufferGeometry[] {
  const random = kit.rng("zeilen"), out: BufferGeometry[] = [], step = PAGE.wide / PAGE.strips, inner = i * step, outer = inner + step;
  const dash = (a: number, b: number, z: number, thick: number, color = INK) => {
    const from = Math.max(a, inner), to = Math.min(b, outer);
    if (to - from > 0.0008) out.push(own(kit.paintColor(kit.place(new PlaneGeometry(to - from, thick), { at: [(from + to) / 2 - inner, y * side, z], rotate: [-90 * side, 0, 0] }), color)));
  };
  dash(0.085, 0.175, -0.152, 0.005);
  for (let r = 0; r < LINES; r++) {
    const z = -0.134 + r * 0.0118, end = r % 7 === 6 ? 0.12 : 0.229;
    // Die ersten drei Zeilen rücken neben das farbige Feld des Anfangsbuchstabens
    for (let x = r < 3 ? 0.066 : 0.032; x < end - 0.004;) { const long = 0.007 + random() * 0.021; dash(x, Math.min(x + long, end), z, 0.0024); x += long + 0.0042; }
  }
  dash(0.034, 0.058, -0.122, 0.027, "#8c5468");
  return out;
}
/** Die Seite, die umblättert: vier Streifen, jeder hängt am vorigen. So wölbt sie sich, statt wie ein Brett zu klappen. */
export function leaf(kit: Kit): Object3D {
  const w = PAGE.wide / PAGE.strips;
  let outer: Object3D | undefined;
  for (let i = PAGE.strips - 1; i >= 0; i--) {
    const flat = (thick: number, long: number) => kit.place(kit.bevelBox(w + 0.0008, thick, long, { bevel: 0, rim: 0 }), { at: [w / 2, 0, 0] });
    // `bild` wirft keinen Schatten, deshalb steckt in der Seite ein dünneres Blatt, das man nie sieht
    const sheet = kit.mesh(white(kit, flat(0.0012, PAGE.long), Math.max(0.0001, i * w)), "bild"), caster = kit.mesh(own(flat(0.0005, PAGE.long - 0.002)), "papier");
    const ink = kit.mesh(kit.merge([...lines(kit, i, 0.0009, 1), ...lines(kit, i, 0.0009, -1)]), "bild", { castShadow: false });
    outer = kit.pivot(i ? `seite-${i + 1}` : "seite", i ? [w, 0, 0] : [0, 0.028, 0], sheet, caster, ink, ...(outer ? [outer] : []));
  }
  return outer!;
}
/** Dieselben Zeilen auf dem Buchblock, rechts wie links: Springt die gewendete Seite zurück, liegt darunter genau das gleiche Bild */
const print = (kit: Kit): BufferGeometry[] => TILT.flatMap((deg, i) => {
  const [x, y] = LIE[i]!, stand = (g: BufferGeometry, side: 1 | -1) => own(kit.place(g, { at: [side * x, y + 0.0006, 0], rotate: [0, 0, side > 0 ? deg : 180 - deg] }));
  return [...lines(kit, i, 0.0004, 1).map((g) => stand(g, 1)), ...lines(kit, i, 0.0004, -1).map((g) => stand(g, -1))];
});
/** Buchblock beider Hälften und der Einband darunter */
export function block(kit: Kit): Object3D[] {
  const half = (s: number) => kit.extrude([[0, 0.006], [s * 0.254, 0.006], ...[...LIE].reverse().map(([x, y]): V2 => [s * x, y])], { depth: PAGE.long, bevel: 0, rim: 0, center: true });
  const cover = kit.bevelBox(0.544, 0.007, 0.384, { bevel: 0.002, rim: 0 });
  return [kit.mesh(white(kit, kit.refine(kit.merge(half(1), half(-1)), 0.03)), "bild"), kit.mesh(kit.merge(print(kit)), "bild", { castShadow: false }), kit.mesh(own(kit.paint(kit.place(cover, { at: [0, 0.0035, 0] }), { tone: -0.2 })), "leder")];
}
