// Was immer auf dem Tisch steht: links die flache Zinnschale mit Kupfer und Zinn, rechts die Eisenschale auf dem Dreibein über einem kleinen
// Brenner, dazwischen der Zettel. Beide Schalen stehen auf dunklem Grund: Eine Beigabe wirft kaum weichen Schatten, sonst schwebten sie.
import type { BufferGeometry, Object3D } from "three";
import { cast } from "../kit/fittings.ts";
import { script } from "../kit/script.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { DISH, LEFT_Z, OVAL, RIGHT, RIM, WICK } from "./masse.ts";

const right = (kit: Kit, g: BufferGeometry): BufferGeometry => kit.place(g, { at: [RIGHT, 0, 0] });

function pewter(kit: Kit): Object3D[] {
  const dish = kit.lathe([[0, 0], [0.07, 0], [0.074, 0.004], [0.097, 0.022], [0.11, 0.038], [0.126, 0.044], [0.128, 0.047], [0.125, 0.049], [0.107, 0.044], [0.093, 0.026], [0.068, 0.0085], [0, 0.0075]], { segments: 56, bevel: 0.0008 });
  const shadow = kit.lathe([[0, 0.0012], [0.079, 0.0012], [0.081, 0], [0, 0]], { segments: 40, bevel: 0 }), put = (g: BufferGeometry) => kit.place(g, { at: [0, 0, LEFT_Z], scale: [1, 1, 0.78] });
  return [kit.mesh(cast(put(dish), { wear: 0.6, dirt: 0.35, tone: -0.35 }), "eisen-matt"), kit.mesh(put(shadow), "schnitt", { castShadow: false })];
}
/** Schieferplatte, Dreibein, Eisenschale mit zwei Griffen */
function iron(kit: Kit): Object3D[] {
  const slate = kit.paint(kit.uv(kit.place(kit.bevelBox(0.25, 0.01, 0.215, { bevel: 0.002, rim: 0 }), { at: [RIGHT, 0.0062, 0] }), "grain", { along: "x" }), { tone: -0.2, dirt: 0.15 }), shadow = kit.place(kit.bevelBox(0.258, 0.0012, 0.223, { bevel: 0 }), { at: [RIGHT, 0.0006, 0] });
  const bowl = kit.place(kit.lathe([[0, 0.055], [0.058, 0.055], [0.068, 0.058], [0.104, 0.077], [0.124, 0.096], [0.138, 0.0985], [0.142, 0.1015], [RIM.r - 0.001, RIM.y], [0.121, 0.102], [0.1, 0.083], [0.064, 0.0645], [0, 0.0635]], { segments: 64, bevel: 0.0008 }), { scale: [1, 1, OVAL] });
  const legs = [30, 150, 270].map((a) => { const c = Math.cos((a * Math.PI) / 180), s = Math.sin((a * Math.PI) / 180), at = (r: number, y: number): V3 => [c * r, y, s * r * OVAL]; return kit.tube([at(0.07, 0.054), at(0.078, 0.035), at(0.088, 0.0165), at(0.1, 0.0145)], 0.0042, { radial: 8, bend: 0.01 }); });
  const ring = kit.tube(kit.circle(0.07, 36).map(([x, z]): V3 => [x, 0.0515, z * OVAL]), 0.0038, { closed: true, radial: 7 });
  return [kit.mesh(kit.merge(...[bowl, ...legs, ring].map((g) => cast(right(kit, g), { wear: 0.75, dirt: 0.3 }))), "gusseisen"), kit.mesh(slate, "tafel"), kit.mesh(shadow, "schnitt", { castShadow: false })];
}
function burner(kit: Kit): Object3D[] {
  const cup = kit.lathe([[0, 0.0115], [0.021, 0.0115], [0.0235, 0.014], [0.022, 0.024], [0.0125, 0.0285], [0.007, 0.031], [0.004, 0.031], [0, 0.0305]], { segments: 26 }), wick = kit.tube([[0, 0.03, 0], [0.0006, WICK, 0]], 0.0016, { radial: 6 });
  return [kit.mesh(kit.paintWear(right(kit, cup), { amount: 0.6, dirt: 0.5 }), "messing"), kit.mesh(right(kit, wick), "schnitt", { castShadow: false })];
}

/** Aufgestellte Karte mit dem Auftrag, in der Hand des Prüfers */
function card(kit: Kit): Object3D[] {
  const w = 0.106, h = 0.066, lean = 17, put = (g: BufferGeometry) => kit.place(g, { at: [0.247, 0, 0.052], rotate: [0, 7, 0] }), front = (g: BufferGeometry) => kit.place(g, { rotate: [-lean, 0, 0], at: [0, 0.0008, 0.0195] }), back = (g: BufferGeometry) => kit.place(g, { rotate: [lean, 0, 0], at: [0, 0.0008, -0.0195] });
  const leaf = () => kit.place(kit.refine(kit.bevelBox(w, h, 0.0012, { bevel: 0 }), 0.02), { at: [0, h / 2, 0] });
  const words = [["Trennen", 0.0415], ["und verbinden.", 0.0195]].flatMap(([text, y], i) => script(text as string, [0, y as number], { size: 0.0071, align: "center", hand: 0.06, slant: 0.18, random: kit.rng(`zettel-${i}`) }).strokes.map((s) => kit.tube(s.map(([x, y]): V3 => [x, y, 0.0012]), 0.0008, { radial: 4, bend: 0 })));
  // Gemalt in kühlem Grau: Als Papier wäre die Karte im Licht des Tranks kräftiger gelb als der Schwefel
  const paper = kit.paintColor(kit.paintColor(put(kit.merge(front(leaf()), back(leaf()))), "#4b4654"), "#a7a09c", { where: ([x, y], [, , c]) => Math.max(0, c) * (0.86 + 0.14 * kit.noise(x * 40, y * 40, 3)) });
  paper.userData.painted = true;
  return [kit.mesh(paper, "bild"), kit.mesh(put(front(kit.merge(...words))), "schnitt", { castShadow: false })];
}
export const bowls = (kit: Kit): Object3D[] => [...pewter(kit), ...iron(kit), ...burner(kit), ...card(kit)];

/** Kupfer ist eine Wendel aus dickem Draht, Zinn ein gegossener Barren. Zusammen steckt der Barren in der Wendel. */
export function copper(kit: Kit): Object3D {
  const turns = 4.5, r = 0.0225, wire = 0.0058, n = 90, at = (i: number): V3 => { const t = i / n, a = t * turns * 2 * Math.PI; return [(t - 0.5) * 0.058, r + wire + 0.0002 + Math.cos(a) * r, Math.sin(a) * r]; };
  const coil = kit.tube(Array.from({ length: n + 1 }, (_, i) => at(i)), wire, { radial: 9, bend: 0 });
  // Gemalt: Neben dem grünen Trank spiegelte blankes Kupfer grün und wäre vom Zinn kaum zu unterscheiden
  kit.paintColor(coil, "#4a2014");
  kit.paintColor(coil, "#b0552b", { where: ([, y], [, b, c]) => 0.25 + 8 * y + 0.35 * b + 0.25 * c });
  kit.paintColor(coil, "#f0a274", { where: (_, [a, b, c]) => Math.max(0, 0.95 * b - 0.3 * a + 0.2 * c - 0.42) });
  coil.userData.painted = true;
  return kit.mesh(coil, "bild");
}
export function tin(kit: Kit): Object3D {
  const bar = kit.extrude([[-0.0145, -0.012], [0.0145, -0.012], [0.0105, 0.0125], [-0.0105, 0.0125]], { depth: 0.084, bevel: 0.003, segments: 2, rim: 0, center: true });
  return kit.mesh(kit.paint(cast(kit.place(bar, { rotate: [0, 90, 0], at: [0, 0.028, 0] }), { wear: 0.8, dirt: 0 }), { wear: 0.85, tone: 0.7 }), "eisen-matt");
}
/** Verwachsen: graue Lötstellen zwischen Draht und Barren, weg, sobald beide getrennt sind */
export function solder(kit: Kit): Object3D {
  const drop = (x: number, y: number, z: number, r: number) => kit.place(kit.deform(kit.lathe(kit.curve([[0, -r], [r, 0], [0, r]], 5), { segments: 12, bevel: 0 }), (p) => { p.multiplyScalar(0.8 + 0.5 * kit.noise(p.x * 90 + x * 99, p.y * 90, p.z * 90)); }), { at: [x, y, z], scale: [1.5, 0.8, 1] });
  return kit.mesh(kit.paint(kit.merge(drop(-0.018, 0.043, 0.009, 0.0105), drop(0.012, 0.044, 0.008, 0.0125), drop(0.024, 0.033, 0.018, 0.0095), drop(-0.004, 0.032, 0.0195, 0.0085)), { tone: 0.1, wear: 0.3, dirt: 0.25 }), "eisen-matt");
}
export const IN_DISH: V3 = [0, DISH, LEFT_Z];
