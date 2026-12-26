// Zweiteilige Klappläden: Offen liegen die beiden Flügel aufeinander in der Laibung und verdecken nichts. Beim Verdunkeln klappt der
// innere Flügel auf, dann schlägt der ganze Laden zu. Den Rundbogen schließt ein Fächer aus Brettchen, je vier von links und rechts.
// In das Holz sind Sterne gesägt: Ist alles zu, steht das Sternbild im dunklen Saal, und die Sonne wirft es auf den Boden.
// Dahinter sitzt der Fensterrahmen: Er deckt die Fuge ringsum und den Stoß in der Mitte.
import { Group, type BufferGeometry, type Object3D } from "three";
import { edges } from "../kit/doorway.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { type Goods, shelve } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { WINDOW } from "../lehrsaal-huelle/measures.ts";

/** Abstand vom Band und Höhe über der Bank. Was über dem Kämpfer liegt, sägt der Fächer. */
export type Star = readonly [x: number, y: number, size: number];
/** Flügel, `w` breit. Das Band sitzt `inset` vom Gewände, sonst stieße der offene Laden in den Stein, `heel` reicht zurück hinter den Rahmen. */
export const LEAF = { w: 0.294, inset: 0.048, heel: 0.03, thick: 0.024, low: 0.006, high: WINDOW.spring - 0.029, z: -0.232, gap: 0.014 } as const;
export const FAN = { slats: 4, r: WINDOW.half - 0.008, thick: 0.009, lap: 2.2, z: -0.212, pitch: 0.0135, step: 90 / 4 } as const;

/** Vierzackig, unten etwas länger, wie mit der Laubsäge geschnitten. Im Uhrzeigersinn, denn es ist ein Loch. */
const starHole = (cx: number, cy: number, r: number, turn = 0): V2[] => Array.from({ length: 8 }, (_, i): V2 => {
  const a = Math.PI / 2 - (i * Math.PI) / 4 + turn, q = i % 2 ? r * 0.42 : i === 4 ? r * 1.25 : r;
  return [cx + Math.cos(a) * q, cy + Math.sin(a) * q];
});
const node = (name: string, at: V3, turn: V3, ...children: Object3D[]): Object3D => {
  const o = new Group(), RAD = Math.PI / 180; o.name = name; o.position.set(...at); o.rotation.set(turn[0] * RAD, turn[1] * RAD, turn[2] * RAD); o.add(...children); return o;
};

/** Ein Flügel, Band bei x = 0, er reicht nach +x (links, `side` −1) oder −x. `from`: Abstand seines Bandes vom Band am Gewände. */
function wing(kit: Kit, side: -1 | 1, from: number, stars: readonly Star[], seed: string): Goods {
  const random = kit.rng(`fluegel-${seed}`), at = (d: number) => -side * d, start = from > 0 ? 0 : -LEAF.heel, w = (LEAF.w - start) / 2, wood: BufferGeometry[] = [], iron: BufferGeometry[] = [];
  for (let i = 0; i < 2; i++) {
    const a = start + i * w + 0.0012, b = start + (i + 1) * w - 0.0012, outline: V2[] = [[a, LEAF.low], [b, LEAF.low], [b, LEAF.high], [a, LEAF.high]].map(([d, y]) => [at(d), y]);
    const holes = stars.filter(([x, y]) => y < LEAF.high - 0.06 && x - BAND - from > a && x - BAND - from < b).map(([x, y, r]) => { const d = Math.min(b - r * 1.36 - 0.006, Math.max(a + r * 1.36 + 0.006, x - BAND - from)); return starHole(at(d), y, r * 1.35); });
    const g = kit.extrude({ outline: side < 0 ? outline : outline.reverse(), holes }, { depth: LEAF.thick, bevel: 0.003, segments: 1, rim: 0 });
    // Jedes Brett ist anders nachgedunkelt. Unten, wo Generationen dagegenstießen, ist es blank.
    kit.paint(g, { tone: -0.1 + random() * 0.6, dirt: 0.12 });
    kit.paint(g, { wear: 0.6, where: ([, y]) => Math.max(0, 1 - y / 0.7) * 0.7 });
    wood.push(kit.uv(edges(kit, g, 0.7), "grain", { along: "y" }));
  }
  const rail = (y: number, h: number) => kit.place(kit.board(LEAF.w - 0.03, h, 0.016, { bevel: 0.004, rim: 0, tone: 0.1 }), { at: [at(LEAF.w / 2), y, LEAF.thick + 0.008] });
  wood.push(...RAILS.map((y) => edges(kit, rail(y, 0.085), 0.7)));
  for (const y of RAILS) {
    iron.push(kit.place(strap(kit, side), { at: [0, y, LEAF.thick + 0.016] }));
    iron.push(kit.place(kit.lathe([[0, -0.045], [0.011, -0.045], [0.011, 0.045], [0, 0.045]], { segments: 8, bevel: 0.002 }), { at: [0, y, LEAF.thick] }));
    iron.push(kit.rivets([0.06, 0.15, 0.23].map((d): V3 => [at(d), y, LEAF.thick + 0.021]), { radius: 0.007, segments: 6 }));
  }
  const brass = from > 0 ? [kit.paint(kit.tube(kit.circle(0.03, 14).map(([x, y]): V3 => [at(LEAF.w - 0.055) + x, 1.02 + y, LEAF.thick + 0.012]), 0.0045, { radial: 5, closed: true }), { wear: 0.7 })] : [];
  return { "holz-dunkel": wood, gusseisen: iron.map((g) => kit.paint(g, { tone: -0.2 })), ...(brass.length ? { messing: brass } : {}) };
}
/** Die Abstände der Sterne zählen von der Kante des Gewändes, das Band sitzt weiter innen */
const BAND = 0.08;
const RAILS = [0.3, 1.3, 2.34] as const;
const STRAP: readonly V2[] = [[0, -0.016], [0.22, -0.01], [0.25, -0.02], [0.28, 0], [0.25, 0.02], [0.22, 0.01], [0, 0.016]];
/** Langband mit Lilienspitze */
const strap = (kit: Kit, side: -1 | 1) => kit.extrude(side < 0 ? [...STRAP] : [...STRAP].reverse().map(([d, v]): V2 => [-d, v]), { depth: 0.005, bevel: 0.0015, segments: 1, rim: 0 });

/** Beschläge liegen flach auf dem Holz: Ihr Schatten fällt nirgends auf, kostet aber je Teil einen Zeichenaufruf. */
const flush = (kit: Kit, goods: Goods): Object3D[] => shelve(kit, goods).map((mesh, i) => { if (Object.keys(goods)[i] !== "holz-dunkel") mesh.userData.castShadow = false; return mesh; });
/** Laden einer Seite: `laden-<seite>` am Gewände, darin `fluegel-<seite>`. Gebaut wird er offen, so liegt er auch im gebackenen Licht. */
export function shutter(kit: Kit, side: -1 | 1, stars: readonly Star[], seed: string): Object3D {
  const name = side < 0 ? "links" : "rechts", outer = flush(kit, wing(kit, side, 0, stars, `${seed}a`)), inner = flush(kit, wing(kit, side, LEAF.w + 0.002, stars, `${seed}b`));
  return node(`laden-${name}`, [side * (WINDOW.half - LEAF.inset), 0, LEAF.z], [0, side * OPEN.leaf, 0], ...outer, node(`fluegel-${name}`, [-side * (LEAF.w + 0.001), 0, -LEAF.gap / 2], [0, -side * OPEN.wing, 0], node(`brett-${name}`, [0, 0, LEAF.gap / 2], [0, 0, 0], ...inner)));
}
/** Offen: Der Laden steht senkrecht zur Wand, der innere Flügel liegt auf ihm. */
export const OPEN = { leaf: 90, wing: 180 } as const;

/** Ein Brettchen des Fächers von 0° bis `step`, für die linke Seite gespiegelt */
function slat(kit: Kit, side: -1 | 1, k: number, stars: readonly Star[], seed: string): Goods {
  const random = kit.rng(`faecher-${seed}`), rad = Math.PI / 180, lo = -FAN.lap * rad * (k ? 1 : 0), hi = (FAN.step + (k === FAN.slats - 1 ? 0 : FAN.lap * 0.2)) * rad, out = (a: number, r: number): V2 => [side * Math.cos(a) * r, Math.sin(a) * r];
  const steps = [0, 1, 2, 3, 4].map((i) => lo + ((hi - lo) * i) / 4), outline: V2[] = [out(lo, 0.045), ...steps.map((a) => out(a, FAN.r)), out(hi, 0.045)];
  // Sterne des Bogens: von „Abstand vom Band, Höhe“ in Winkel und Abstand vom Mittelpunkt
  const holes = stars.filter(([, y]) => y >= LEAF.high - 0.06).map(([x, y, r]) => { const u = WINDOW.half - x, v = Math.max(0.09, y - WINDOW.spring); return { a: Math.atan2(v, u) / rad, q: Math.min(FAN.r - 0.07, Math.max(0.26, Math.hypot(u, v))), r }; })
    .filter(({ a }) => Math.min(FAN.slats - 1, Math.floor(a / FAN.step)) === k).map(({ q, r }) => { const a = (FAN.step / 2) * rad; return starHole(...out(a, q), Math.min(r * 1.35, q * 0.16), side < 0 ? Math.PI / 2 - a : a - Math.PI / 2); });
  const g = kit.extrude({ outline: side > 0 ? outline : outline.reverse(), holes }, { depth: FAN.thick, bevel: 0.002, segments: 1, rim: 0 });
  kit.paint(g, { tone: 0.05 + (k % 2) * 0.35 + random() * 0.3, dirt: 0.1 });
  const rib = kit.tube([[...out(hi - 0.03, 0.05), FAN.thick], [...out(hi - 0.03, FAN.r - 0.03), FAN.thick]], 0.0035, { radial: 5 });
  return { "holz-dunkel": [kit.uv(edges(kit, g, 0.7), "grain", { along: "x" })], messing: [kit.paint(rib, { wear: 0.4, dirt: 0.2 })] };
}
/** Winkel, auf dem Brettchen `k` geschlossen steht. Offen liegen alle auf 0°. */
export const slatTurn = (side: -1 | 1, k: number): number => side * k * FAN.step;
/** Der Fächer einer Seite. Das unterste Brettchen bewegt sich nie, ohne Namen verschmilzt es mit dem Rest. */
export const fan = (kit: Kit, side: -1 | 1, stars: readonly Star[], seed: string): Object3D[] => Array.from({ length: FAN.slats }, (_, k) => node(k ? `faecher-${side < 0 ? "links" : "rechts"}-${k + 1}` : "", [0, WINDOW.spring, FAN.z - k * FAN.pitch + (side < 0 ? 0 : FAN.pitch * 0.45)], [0, 0, 0], ...flush(kit, slat(kit, side, k, stars, `${seed}${k}`))));
/** Nabe des Fächers mit Sonnenscheibe */
export const hub = (kit: Kit): Goods => ({ messing: [kit.paint(kit.place(kit.lathe([[0, 0], [0.062, 0], [0.066, 0.006], [0.05, 0.012], [0.03, 0.013], [0.022, 0.022], [0, 0.025]], { segments: 24 }), { at: [0, WINDOW.spring, FAN.z + FAN.thick + 0.006], rotate: [90, 0, 0] }), { wear: 0.4, dirt: 0.2 })] });
