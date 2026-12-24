// Was sich nie bewegt: Konsole, Sockel mit Schaufenster, Schild, Schale, Glaskugel, Deckel und die Halter zur Wand.
import type { BufferGeometry, Object3D } from "three";
import type { Kit, V2, V3 } from "../kit/index.ts";
import { across, cast, turned } from "../siegelpresse/parts.ts";
import { bolts } from "../wandzahnrad/mount.ts";
import { AXIS_Z, BASE, BOWL, GLOBE, halfAt, LOOSE, PULLEY } from "./layout.ts";

/** Platte mit runden Ecken von `y0` bis `y1`, Breite `w`, Tiefe von `z0` bis `z1`. */
const slab = (kit: Kit, w: number, z0: number, z1: number, y0: number, y1: number, round: number, bevel = 0) =>
  kit.place(kit.extrude(kit.rect(w, z1 - z0, round, 3), { depth: y1 - y0, bevel, segments: 1, rim: 0 }), { at: [0, y0, (z0 + z1) / 2], rotate: [-90, 0, 0] });
/** Fläche mit runden Ecken nach +Z. */
const face = (kit: Kit, w: number, h: number, round: number, x: number, y: number, z: number, depth: number, bevel = 0) => kit.place(kit.extrude(kit.rect(w, h, round, 3), { depth, bevel, segments: 1, rim: 0 }), { at: [x, y, z] });

function bracket(kit: Kit): Object3D[] {
  const arm = kit.extrude([[0.004, 0.722], [0.36, 0.722], [0.352, 0.7], ...kit.curve([[0.2, 0.694], [0.09, 0.672], [0.05, 0.63], [0.036, 0.575]], 2), [0.004, 0.575]], { depth: 0.03, bevel: 0.005, segments: 1, rim: 0, center: true });
  return [
    kit.mesh(cast(kit, kit.merge(slab(kit, 0.768, 0.004, 0.492, 0.722, 0.762, 0.02, 0.009), ...[-0.25, 0.25].map((x) => kit.place(arm, { at: [x, 0, 0], rotate: [0, -90, 0] })), ...[-0.25, 0.25].map((x) => face(kit, 0.075, 0.2, 0.012, x, 0.63, 0, 0.012, 0.003))), { wear: 0.8 }), "gusseisen"),
    kit.mesh(bolts(kit, [-0.25, 0.25].flatMap((x): V3[] => [[x - 0.024, 0.7, 0.011], [x + 0.024, 0.7, 0.011], [x, 0.548, 0.011]]), 0.009), "nietenstahl"),
    kit.mesh(bolts(kit, [-0.35, 0.35].map((x): V3 => [x, 0.742, 0.491]), 0.0105), "messing"),
  ];
}

const WINDOW = { w: 0.348, h: 0.124, y: 1.056 }, MOUTH = { w: 0.176, y: [0.84, 0.972] as V2 };
function base(kit: Kit): Object3D[] {
  const { y, half, back, front } = BASE, wall = 0.018;
  const shell = (less: number, y0: number, y1: number) => kit.csg.hull([slab(kit, 2 * (halfAt(y0) - less), back + less, front - less, y0, y0 + 0.002, 0.03 - less / 2), slab(kit, 2 * (halfAt(y1) - less), back + less, front - less, y1 - 0.002, y1, 0.03 - less / 2)]);
  const mouth = kit.extrude([[-MOUTH.w / 2, MOUTH.y[0]], [MOUTH.w / 2, MOUTH.y[0]], ...kit.curve([[MOUTH.w / 2, 0.93], [MOUTH.w / 2 - 0.012, 0.96], [MOUTH.w / 2 - 0.04, 0.972], [-MOUTH.w / 2 + 0.04, 0.972], [-MOUTH.w / 2 + 0.012, 0.96], [-MOUTH.w / 2, 0.93]], 2)], { depth: 0.08, bevel: 0 });
  const side = kit.place(kit.extrude(kit.rect(0.19, 0.13, 0.03, 3), { depth: 0.8, bevel: 0, center: true }), { at: [0, 1.05, 0.232], rotate: [0, 90, 0] });
  const body = kit.csg.cut(shell(0, ...y), [shell(wall, y[0] + 0.02, y[1] - 0.02), face(kit, WINDOW.w, WINDOW.h, 0.024, 0, WINDOW.y, front - 0.04, 0.08), kit.place(mouth, { at: [0, 0, front - 0.04] }), side]);
  const edge = (y0: number, y1: number, more: number) => slab(kit, 2 * (halfAt((y0 + y1) / 2) + more), back - more * 0.4, front + more, y0, y1, 0.032, 0.006);
  const frame = (w: number, h: number, round: number, border: number, depth: number, bevel: number): BufferGeometry => kit.extrude({ outline: kit.rect(w + 2 * border, h + 2 * border, round + border, 3), holes: [kit.rect(w, h, round, 3)] }, { depth, bevel, segments: 1, rim: 0 });
  const sideFrame = (s: number) => kit.place(frame(0.186, 0.126, 0.03, 0.013, 0.007, 0), { at: [s * (halfAt(1.05) - 0.002), 1.05, 0.232], rotate: [0, s * 90, 0] });
  // Seitenwand steht schräg, der Rahmen folgt ihr
  const lean = (Math.atan2(half[0] - half[1], y[1] - y[0]) * 180) / Math.PI, tilted = (s: number) => kit.place(kit.place(sideFrame(s), { at: [-s * halfAt(1.05), -1.05, 0] }), { at: [s * halfAt(1.05), 1.05, 0], rotate: [0, 0, s * lean] });
  return [
    kit.mesh(cast(kit, body, { wear: 0, tone: 0.05 }), "gusseisen"),
    kit.mesh(cast(kit, kit.merge(edge(0.762, 0.796, 0.012), edge(1.222, 1.25, 0.008)), { wear: 0.9 }), "gusseisen"),
    kit.mesh(kit.paint(kit.merge(kit.place(frame(WINDOW.w - 0.004, WINDOW.h - 0.004, 0.024, 0.014, 0.01, 0.002), { at: [0, WINDOW.y, front - 0.002] })), { wear: 0.7, dirt: 0.1 }), "messing"),
    kit.mesh(cast(kit, kit.merge(tilted(-1), tilted(1)), { wear: 0.8 }), "gusseisen"),
    kit.mesh(bolts(kit, [[-0.198, 1.056], [0.198, 1.056], [-0.255, 0.835], [0.255, 0.835], [-0.215, 1.19], [0.215, 1.19]].map(([a, b]): V3 => [a, b, front - 0.001]), 0.0085), "nietenstahl"),
    // Steg vor der Klappe: trennt Schaufenster und Auswurf
    kit.mesh(kit.paint(kit.place(across(kit, [[0, -0.074], [0.0055, -0.074], [0.0055, 0.074], [0, 0.074]], 10), { at: [0, 0.966, 0.4665] }), { wear: 1 }), "stahl-blank"),
  ];
}

/** Schildchen: ein Zahnrad und drei Punkte. „Höchstens drei“, wie sich zeigt. */
function sign(kit: Kit): Object3D[] {
  const at: V3 = [0, 1.178, BASE.front], teeth = 10, icon = Array.from({ length: teeth }, (_, i) => [[-0.31, 0.0235], [-0.17, 0.033], [0.17, 0.033], [0.31, 0.0235]].map(([a, r]): V2 => { const w = ((i + a + 0.5) / teeth) * 2 * Math.PI; return [Math.cos(w) * r, Math.sin(w) * r]; })).flat();
  const relief = kit.merge(kit.place(kit.extrude({ outline: icon, holes: [kit.circle(0.0095, 12)] }, { depth: 0.006, bevel: 0 }), { at: [-0.092, 0, 0.005] }), ...[-0.012, 0.04, 0.092].map((x) => kit.place(turned(kit, [[0, 0], [0.0125, 0], [0.0125, 0.004], [0.0105, 0.006], [0, 0.0068]], 12), { at: [x, 0, 0.005] })));
  // Der einzige Hinweis auf die Höchstmenge, deshalb glimmt er: schwach, damit er nicht wie eine Lampe wirkt
  const glow = kit.part("spender-zeichen", kit.mesh(kit.place(relief, { at }), "leuchten-gold"));
  glow.children[0].userData.glow = 0.16;
  return [
    kit.mesh(kit.place(kit.extrude(kit.rect(0.29, 0.082, 0.012, 3), { depth: 0.007, bevel: 0.0015, segments: 1, rim: 0 }), { at: [at[0], at[1], at[2] - 0.001] }), "tafel"),
    kit.mesh(kit.paint(kit.place(kit.extrude({ outline: kit.rect(0.294, 0.086, 0.014, 3), holes: [kit.rect(0.28, 0.072, 0.009, 3)] }, { depth: 0.01, bevel: 0.0015, segments: 1, rim: 0 }), { at: [at[0], at[1], at[2] - 0.001] }), { wear: 0.6 }), "messing"),
    glow,
  ];
}

function bowl(kit: Kit): Object3D[] {
  const { half: h, y, z } = BOWL, plan = (r: number): V2[] => [[-h + r, 0], [-h + r, -(z[1] - z[0]) * 0.42], ...kit.curve([[-h + r, -(z[1] - z[0]) * 0.42], [-h * 0.72 + r * 0.6, -(z[1] - z[0]) * 0.88 + r * 0.8], [0, -(z[1] - z[0]) + r], [h * 0.72 - r * 0.6, -(z[1] - z[0]) * 0.88 + r * 0.8], [h - r, -(z[1] - z[0]) * 0.42]], 4), [h - r, -(z[1] - z[0]) * 0.42], [h - r, 0]].filter((p, i, all) => !i || Math.hypot(p[0] - all[i - 1][0], p[1] - all[i - 1][1]) > 1e-6) as V2[];
  const solid = (r: number, y0: number, y1: number) => kit.place(kit.extrude(plan(r), { depth: y1 - y0, bevel: 0 }), { at: [0, y0, z[0]], rotate: [-90, 0, 0] });
  const pan = kit.csg.cut(solid(0, y - 0.012, 0.886), solid(0.007, y, 0.9));
  const lip = plan(0.0035).map(([a, b]): V3 => [a, 0.887, z[0] - b]);
  return [
    kit.mesh(cast(kit, pan, { wear: 0, rubbed: ([, q], n) => (n[1] > 0.9 && q < y + 0.01 ? 0.5 : 0) }), "gusseisen"),
    kit.mesh(kit.paint(kit.tube(lip, 0.0068, { radial: 7 }), { wear: 0.75, dirt: 0.1 }), "messing"),
  ];
}

function globe(kit: Kit): Object3D[] {
  const [cx, cy, cz] = GLOBE.center, { outer, neck, top } = GLOBE, from = -Math.acos(neck / outer), to = Math.acos(top / outer), steps = 20;
  const arc = (r: number) => Array.from({ length: steps + 1 }, (_, i): V2 => { const a = from + ((to - from) * i) / steps; return [Math.cos(a) * r, Math.sin(a) * r]; });
  // Nur die Außenwand, dafür fein: Der Umriss folgt den Stufen des Profils. Die Dicke des Glases zeigt das Material (glass.ts).
  const glass = kit.lathe(arc(outer), { segments: 36, bevel: 0 });
  // Fingerabdrücke und Staub: unten am Kragen und dort, wo man hineinschaut
  kit.paint(kit.uv(glass, "wall"), { dirt: 0.22, where: ([x, y, z]) => Math.max(0, 0.7 - (y + 0.21) * 9) + (z > 0 ? 0.45 * kit.noise(x * 13, y * 13, z * 13, 4) ** 3 : 0) });
  const ring = (profile: V2[], segments = 40) => kit.place(kit.lathe(profile, { segments, bevel: 0, crease: 32 }), { at: [cx, 0, cz] });
  const lugs = kit.ring(0.152, 6, { center: [cx, 1.79, cz], axis: "y", start: 30 });
  return [
    kit.mesh(kit.place(glass, { at: GLOBE.center }), "glas", { castShadow: false }),
    kit.mesh(kit.paintWear(ring([[0.124, 1.246], [0.186, 1.246], [0.186, 1.26], [0.158, 1.276], [0.148, 1.3], [0.15, 1.322], [0.166, 1.336], [0.166, 1.347], [0.158, 1.354], [0.145, 1.34]], 30), { amount: 0.8 }), "messing"),
    // Boden der Kugel
    kit.mesh(kit.paint(ring([[0, 1.338], [0.134, 1.338], [0.134, cy + GLOBE.floor], [0, cy + GLOBE.floor]], 28), { wear: 0.5 }), "messing"),
    kit.mesh(cast(kit, ring([[0, 1.77], [0.14, 1.766], [0.153, 1.772], [0.153, 1.784], [0.142, 1.796], [0.118, 1.808], [0.098, 1.836], [0.055, 1.858], [0.028, 1.866], [0, 1.866]], 30), { wear: 0, tone: 0.1, rubbed: ([x, q, z]) => { const r = Math.hypot(x, z - cz); return Math.abs(r - 0.152) < 0.003 || Math.abs(r - 0.098) < 0.002 ? 0.2 + 0.7 * kit.noise(x * 20, q * 20, z * 20, 8) : 0; } }), "gusseisen"),
    kit.mesh(kit.paint(ring([[0.146, 1.7645], [0.1575, 1.764], [0.1585, 1.772], [0.146, 1.773]], 32), { wear: 0.8 }), "messing"),
    kit.mesh(bolts(kit, lugs.map(([x, , z]): V3 => [x * 0.86, 1.8, (z - cz) * 0.86 + cz]), 0.008, [0, 1, 0]), "messing"),
  ];
}

/** Halter: zwei Arme fassen den Deckel, ein Bock an der Wand und einer auf dem Deckel tragen die Welle der Scheibe. */
function stays(kit: Kit): Object3D[] {
  const [, y] = PULLEY.at, plate = kit.merge(face(kit, 0.2, 0.05, 0.012, 0, 1.79, 0, 0.012, 0.003), face(kit, 0.07, 0.2, 0.014, 0, 1.885, 0, 0.012, 0.003));
  const arm = (s: number) => kit.tube([[s * 0.07, 1.79, 0.004], [s * 0.07, 1.79, 0.07], [s * 0.078, 1.782, 0.15]], 0, { profile: kit.rect(0.026, 0.013), normal: [0, 1, 0], bend: 0.03, bendSegments: 2 });
  const boss = kit.place(turned(kit, [[0.0085, 0.004], [0.03, 0.004], [0.026, 0.05], [0.021, 0.056], [0.021, 0.078], [0.0085, 0.078]], 18), { at: [0, y, 0] });
  const post = kit.csg.hull([kit.place(kit.extrude(kit.circle(0.021, 16), { depth: 0.026, bevel: 0 }), { at: [0, y, 0.156] }), kit.place(kit.bevelBox(0.062, 0.02, 0.04, { bevel: 0 }), { at: [0, 1.838, 0.172] })]);
  return [
    kit.mesh(cast(kit, kit.merge(plate, arm(-1), arm(1)), { wear: 0.6 }), "gusseisen"),
    kit.mesh(cast(kit, kit.merge(boss, post), { wear: 0.5 }), "gusseisen"),
    kit.mesh(bolts(kit, [[-0.086, 1.79, 0.011], [0.086, 1.79, 0.011], [0, 1.968, 0.011]], 0.009), "nietenstahl"),
    kit.mesh(kit.paintWear(kit.place(kit.lathe([[0, 0], [0.004, 0], [0.004, 0.012], [0.009, 0.015], [0.009, 0.026], [0, 0.029]], { segments: 8, bevel: 0 }), { at: [0, y + 0.02, 0.169] })), "messing"),
  ];
}

export const housing = (kit: Kit): Object3D[] => [...bracket(kit), ...base(kit), ...sign(kit), ...bowl(kit), ...globe(kit), ...stays(kit)];
/** Ein Rad liegt schon in der Schale, an die Rutsche gelehnt. */
export const bowlRest: V3 = [0.022, BOWL.y + LOOSE.outer * 0.9, 0.5];
export { AXIS_Z };
