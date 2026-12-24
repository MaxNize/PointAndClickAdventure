// Gestell: Fuß, Amboss mit Wachsbecken, Säulen mit Führungsnuten, Querhaupt mit Dampfkasten. Alles Unbewegte aus Guss.
import type { BufferGeometry, Object3D } from "three";
import type { Kit, V2, V3 } from "../kit/index.ts";
import { ANVIL, COLUMN, FOOT, HEAD, STEAM, WAX, WHEEL } from "./layout.ts";
import { cast, facetStar, nipples, nuts } from "./parts.ts";

const sides = [-1, 1] as const;

/** Kasten, der nach oben schmaler wird. `half`, `depth`: [unten, oben]. */
function block(kit: Kit, from: number, to: number, half: readonly number[], depth: readonly number[], bevel = 0.012): BufferGeometry {
  const box = kit.place(kit.bevelBox(half[0] * 2, to - from, depth[0] * 2, { bevel, segments: 2, rim: 0 }), { at: [0, (from + to) / 2, 0] });
  return kit.deform(box, (p) => { const t = (p.y - from) / (to - from); p.x *= 1 + (half[1] / half[0] - 1) * t; p.z *= 1 + (depth[1] / depth[0] - 1) * t; });
}
/** Schneidkörper mit runden Ecken, zieht sich entlang Z. */
const pocket = (kit: Kit, w: number, h: number, d: number, at: V3, rotate: V3 = [0, 0, 0], round = 0.02) => kit.place(kit.extrude(kit.rect(w, h, round, 3), { depth: d, bevel: 0, center: true }), { at, rotate });

function foot(kit: Kit): Object3D[] {
  const slope = (Math.atan((FOOT.depth[0] - 0.012 - FOOT.depth[1]) / (FOOT.top - 0.09)) * 180) / Math.PI, front = (y: number) => FOOT.depth[1] + ((FOOT.top - y) / (FOOT.top - 0.09)) * (FOOT.depth[0] - 0.012 - FOOT.depth[1]);
  const body = block(kit, 0.085, FOOT.top, [0.628, FOOT.half[1]], [FOOT.depth[0] - 0.012, FOOT.depth[1]]);
  const panel: V2[] = [[-0.444, -0.096], [0.444, -0.096], [0.42, 0.096], [-0.42, 0.096]];
  const hollow = kit.csg.cut(body, [
    kit.place(kit.extrude(panel, { depth: 0.06, bevel: 0, round: 0.018 }), { at: [0, 0.228, front(0.228) - 0.014], rotate: [-slope, 0, 0] }),
    // Hinten offen: drei Taschen, dazwischen bleiben die Rippen stehen
    ...[-0.385, 0, 0.385].map((x) => pocket(kit, 0.34, 0.225, 0.42, [x, 0.225, -0.32])),
    // Kernlöcher in den Seiten
    ...sides.map((s) => kit.place(kit.extrude(kit.circle(0.062, 20), { depth: 0.2, bevel: 0, center: true }), { at: [s * 0.6, 0.24, -0.11], rotate: [0, 90, 0] })),
  ]);
  const z = front(0.264) - 0.001, up: V3 = [0, Math.sin((slope * Math.PI) / 180), Math.cos((slope * Math.PI) / 180)];
  return [
    kit.mesh(cast(kit, hollow, { tone: 0.12 }), "gusseisen"),
    kit.mesh(cast(kit, kit.place(kit.extrude({ outline: panel.map(([x, y]): V2 => [x * 1.022, y * 1.1]), holes: [panel] }, { depth: 0.008, bevel: 0.0035, segments: 2, rim: 0, round: 0.012 }), { at: [0, 0.228, front(0.228) - 0.002], rotate: [-slope, 0, 0] }), { wear: 0.6 }), "gusseisen"),
    kit.mesh(cast(kit, block(kit, 0, FOOT.plinth, [FOOT.half[0], FOOT.half[0] - 0.004], [FOOT.depth[0], FOOT.depth[0] - 0.004]), { wear: 0.95 }), "gusseisen"),
    kit.mesh(kit.place(facetStar(0.066, 0.013), { at: [0, 0.228, front(0.228) - 0.0135], rotate: [-slope, 0, 0] }), "messing"),
    kit.mesh(kit.rivets([[-0.504, 0.264, z], [0.504, 0.264, z]], { radius: 0.019, segments: 12, up }), "messing"),
    kit.mesh(kit.merge(...sides.map((s) => kit.place(kit.lathe([[0.058, -0.01], [0.082, -0.01], [0.082, 0.012], [0.058, 0.012]], { segments: 18, bevel: 0 }), { at: [s * 0.607, 0.24, -0.11], rotate: [0, 0, 90 + s * 7.3] }))), "gusseisen"),
  ];
}

function anvil(kit: Kit): Object3D[] {
  const upper = block(kit, 0.462, ANVIL.top, [ANVIL.half[0] - 0.006, ANVIL.half[1]], [ANVIL.depth[0] - 0.004, ANVIL.depth[1]], 0.01), y = ANVIL.top;
  // Tisch unter dem Stempel: flacher Messingblock wie im SVG, darin die Mulde. Das Wachs liegt fast bündig.
  const { radius: r } = WAX, bowl = kit.lathe([[0, y - 0.01], [0.216, y - 0.01], [0.216, y + 0.016], [0.21, y + 0.021], [0.21, y + 0.026], [0.216, y + 0.031], [0.216, y + 0.096], [0.212, y + 0.1], [r + 0.03, y + 0.1], [r + 0.022, y + 0.111], [r + 0.019, y + 0.113], [r + 0.003, y + 0.113], [r + 0.002, y + 0.09], [0, y + 0.09]], { segments: 38, bevel: 0 });
  return [
    kit.mesh(cast(kit, block(kit, FOOT.top - 0.006, 0.468, ANVIL.half.map((v) => v + 0.006), ANVIL.depth.map((v) => v + 0.006), 0.01)), "gusseisen"),
    kit.mesh(cast(kit, upper, { wear: 1 }), "gusseisen"),
    kit.mesh(kit.paint(kit.paintWear(bowl, { amount: 0.5 }), { dirt: 0.62, tone: -0.25, where: ([x, py, z]) => (py > y + 0.09 ? 0.7 + 0.5 * kit.noise(x * 30, 0, z * 30) : 0.35) }), "messing"),
    // Heizleitung: hält das Wachs weich, damit sich das Relief nach jedem Schlag wieder glättet
    kit.mesh(kit.tube([[0.1, y + 0.03, -0.17], [0.1, y + 0.03, -0.29], [0.1, 0.3, -0.29], [0.1, 0.3, -0.2]], 0.012, { bend: 0.045, bendSegments: 4, radial: 8 }), "kupfer"),
    kit.mesh(kit.merge(...[-0.205].map((z) => kit.place(kit.lathe([[0, -0.012], [0.022, -0.012], [0.022, 0.012], [0, 0.012]], { segments: 6, bevel: 0.002, bevelSegments: 1 }), { at: [0.1, y + 0.03, z], rotate: [90, 0, 0] }))), "messing"),
  ];
}

function column(kit: Kit, s: 1 | -1): Object3D[] {
  const { x, half, depth: d, from, to, slot } = COLUMN, inner = x - half, outer = x + half, bottom = from + 0.05, top = to - 0.04;
  // Querschnitt der rechten Säule von oben gesehen, Nut nach innen offen, vorn und hinten eine flache Kehle
  const flute = (z: number, dir: number): V2[] => [[x + 0.012 * dir, z], [x + 0.008 * dir, z - Math.sign(z) * 0.007], [x - 0.008 * dir, z - Math.sign(z) * 0.007], [x - 0.012 * dir, z]];
  const shape = kit.roundCorners([[inner, -slot.half], [slot.floor, -slot.half], [slot.floor, slot.half], [inner, slot.half], [inner, d], ...flute(d, -1), [outer, d], [outer, -d], ...flute(-d, 1), [inner, -d]] as V2[], (i) => ([4, 9, 10, 15].includes(i) ? 0.012 : 0), { segments: 2 });
  const upright = (outline: V2[], h: number) => kit.place(kit.extrude(outline.map(([u, v]): V2 => [u, -v]), { depth: h, bevel: 0 }), { rotate: [-90, 0, 0], at: [0, bottom, 0] });
  const mirror = (g: BufferGeometry) => (s > 0 ? g : kit.place(g, { scale: [-1, 1, 1] }));
  // Gehärtete Leisten in der Nut: blank, wo die Gleitschuhe laufen, darunter gestautes Öl
  const lines = [bottom, 0.9, 1, 1.47, 1.57, top], wide = slot.floor - inner + 0.004;
  const rail = (z: number) => kit.tube(lines.map((y): V3 => [(slot.floor + inner - 0.004) / 2, y, z]), 0, { profile: kit.rect(0.005, wide), normal: [1, 0, 0] });
  const rails = kit.merge(rail(-slot.half + 0.002), rail(slot.half - 0.002));
  kit.paint(rails, { wear: 0.9 });
  kit.paint(rails, { wear: 0.1, dirt: 0.85, where: ([, y]) => (y > 0.95 && y < 1.52 ? 0 : 1) });
  const plate = (y: number, h: number, w: number, z: number) => kit.place(kit.bevelBox(w * 2, h, z * 2, { bevel: 0.007, segments: 2, rim: 0 }), { at: [s * x, y, 0] });
  const bolts = (y: number, w: number, z: number) => sides.flatMap((a) => sides.map((b): V3 => [s * x + a * w, y, b * z]));
  return [
    kit.mesh(mirror(cast(kit, upright(shape, top - bottom), { tone: 0.06 })), "gusseisen"),
    kit.mesh(mirror(rails), "stahl-blank"),
    kit.mesh(cast(kit, kit.merge(plate(from + 0.034, 0.072, 0.12, 0.142), plate(to - 0.03, 0.06, 0.108, 0.13))), "gusseisen"),
    // Gussnaht außen, wo die Formhälften zusammenstießen
    kit.mesh(kit.place(kit.bevelBox(0.004, top - bottom, 0.005, { bevel: 0 }), { at: [s * (outer + 0.001), (top + bottom) / 2, 0.02] }), "gusseisen"),
    kit.mesh(nuts(kit, bolts(from + 0.07, 0.097, 0.118), 0.014, [0, 1, 0]), "nietenstahl"),
    kit.mesh(nuts(kit, [[s * x, HEAD.to - 0.002, 0]], 0.036, [0, 1, 0], 0.008), "nietenstahl"),
    kit.mesh(kit.place(kit.lathe([[0, 0], [0.056, 0], [0.056, 0.007], [0, 0.007]], { segments: 18, bevel: 0 }), { at: [s * x, HEAD.to - 0.004, 0] }), "nietenstahl"),
  ];
}

function crosshead(kit: Kit): Object3D[] {
  const { from, to, half, depth: d } = HEAD, h = to - from, mid = (from + to) / 2;
  // Oben rund wie im SVG, unten schmal gebrochen
  const front = kit.roundCorners([[-half[0], from + 0.02], [half[0], from + 0.02], [half[1], to], [-half[1], to]] as V2[], (i) => (i < 2 ? 0.015 : 0.055), { segments: 5 });
  const casting = kit.csg.cut(kit.extrude(front, { depth: d * 2, bevel: 0.012, segments: 2, center: true, rim: 0 }), [
    // Hinten verrippt: je Seite zwei Taschen, innen bleibt der Dampfkasten
    ...sides.flatMap((s) => [0.24, 0.425].map((x) => pocket(kit, 0.155, h - 0.125, 0.2, [s * x, mid + 0.012, -d], [0, 0, 0], 0.018))),
    // Kehle unter der Oberkante, vorn
    kit.place(kit.bevelBox(1.4, 0.009, 0.02, { bevel: 0 }), { at: [0, 2.304, d] }),
  ]);
  const flange = kit.lathe([[0.05, -0.05], [0.062, -0.05], [0.066, -0.02], [STEAM.radius, -0.018], [STEAM.radius, 0], [0.05, 0]], { segments: 28, bevel: 0 });
  const chest = kit.csg.cut(kit.place(kit.bevelBox(0.25, 0.185, 0.1, { bevel: 0.01, rim: 0 }), { at: [0, 2.24, -d - 0.045] }), kit.place(kit.bevelBox(0.16, 0.1, 0.02, { bevel: 0 }), { at: [0, 2.24, -d - 0.095] }));
  return [
    kit.mesh(cast(kit, casting, { tone: 0.1, axis: 2 }), "gusseisen"),
    kit.mesh(cast(kit, kit.place(kit.bevelBox(half[0] * 2, 0.05, d * 2 + 0.024, { bevel: 0.012, segments: 2, rim: 0 }), { at: [0, from + 0.025, 0] })), "gusseisen"),
    kit.mesh(kit.rivets(sides.map((s): V3 => [s * COLUMN.x, 2.22, d - 0.001]), { radius: 0.021, segments: 12 }), "messing"),
    kit.mesh(kit.place(flange, { at: STEAM.at }), "messing"),
    kit.mesh(nuts(kit, kit.ring(0.0715, 4, { axis: "y", center: [STEAM.at[0], STEAM.at[1] - 0.004, STEAM.at[2]], start: 45 }), 0.0095, [0, 1, 0]), "nietenstahl"),
    // Dampfkasten hinten, verteilt auf Vorlauf und Rücklauf
    kit.mesh(cast(kit, chest), "gusseisen"),
    kit.mesh(kit.rivets(sides.flatMap((a) => sides.map((b): V3 => [a * 0.103, 2.24 + b * 0.071, -d - 0.094])), { radius: 0.01, up: [0, 0, -1], segments: 6 }), "nietenstahl"),
    // Lagerschild des Steuerrads: dunkle Scheibe wie im SVG
    kit.mesh(kit.place(kit.lathe([[0, 0], [0.122, 0], [0.122, 0.012], [0.112, 0.02], [0.104, 0.02], [0.1, 0.012], [0.03, 0.012], [0.026, 0.045], [0, 0.045]], { segments: 34, bevel: 0 }), { at: [0, WHEEL.at[1], d - 0.002], rotate: [90, 0, 0] }), "gusseisen"),
  ];
}

export function frame(kit: Kit): Object3D[] {
  return [
    ...foot(kit), ...anvil(kit), ...column(kit, -1), ...column(kit, 1), ...crosshead(kit),
    kit.mesh(nipples(kit, sides.flatMap((s) => [[[s * (COLUMN.x + COLUMN.half), 1.36, 0.045], [s, 0, 0]] as const, [[s * (COLUMN.x + COLUMN.half), 1.1, 0.045], [s, 0, 0]] as const])), "messing"),
  ];
}
