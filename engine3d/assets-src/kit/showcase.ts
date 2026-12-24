// Museumsvitrine aus Nussbaum und Messing: gedrechselte Füße, Korpus aus Rahmen und Füllung, Gesims, Glaskasten mit
// Säulchen, schräger Deckel auf Gehrung, Samtpolster, Leuchtleisten, Schloss und Schild. Kein Teil von `kit`, wird direkt
// importiert. Drei Bauarten einer Familie: gleiche Profile und Beschläge, aber eigener Grundriss, eigene Ecken, Füße und Front.
// Den Inhalt sieht man durch die hohe Vorderscheibe: Flach von der Seite spiegelt Glas fast ganz.
import { Matrix4, type BufferGeometry, type Object3D } from "three";
import type { MaterialName } from "../../src/materials/names.ts";
import { studs } from "./fittings.ts";
import type { Kit, V2, V3 } from "./index.ts";
import { border, fluted, moulding, onSide, panel, plank, sides, walnut, type Plan, type Side } from "./joinery.ts";
import { apron, corners, cup, FOOT, foot, hinge, lock, oblong, plate, post, sheet, star, strip, type FootStyle, type LockStyle } from "./showcaseParts.ts";

export type ShowcaseStyle = "saeulen" | "achteck" | "kartenschrank";
export type ShowcaseSpec = {
  /** Breite, Höhe hinten, Tiefe in Metern. */ size: V3;
  /** Höhe des Glases vorn. */ front: number;
  label: readonly string[]; style: ShowcaseStyle;
  /** Schrift und Schlüssellöcher. Ein Material, das der Inhalt ohnehin hat, spart einen Aufruf. */ ink: MaterialName;
  /** Samtpolster für den Grundriss, etwa `cushion` oder `sunburst`. */ velvet: (plan: Plan, top: number, low: number) => BufferGeometry;
  /** Leuchtleiste: Name des Markers `light:<name>` in ihrer Mitte, Länge und Ort der Unterkante [y, z]. Vorgabe: hinten auf dem Polster. */ light: { name: string; length: number; at?: V2 };
  /** Grundton des Samts, −1 fast schwarz. */ tone?: number;
};
/** Oberkante des Samtbodens. */
export const FLOOR = 0.568;
const SILL = 0.54, WALL = 0.052, GLASS = 0.03, PANE = 0.008, LOW = 0.196, HIGH = 0.45, RAIL = 0.024, MID = (LOW + HIGH) / 2;
const STYLES: Record<ShowcaseStyle, { cut: number; feet: FootStyle; lock: LockStyle; margin: number; apron: V2[] }> = {
  saeulen: { cut: 0, feet: "kugel", lock: "vorhang", margin: 0.094, apron: [[0, 0.036], [0.07, 0.034], [0.13, 0.022], [0.2, 0.014], [0.72, 0.014], [0.82, 0.024], [0.9, 0.04]] },
  achteck: { cut: 0.17, feet: "kreisel", lock: "dose", margin: 0.03, apron: [[0, 0.012], [0.4, 0.014], [0.66, 0.02], [0.84, 0.034], [1, 0.04]] },
  kartenschrank: { cut: 0, feet: "sabot", lock: "kasten", margin: 0.075, apron: [[0, 0.03], [0.05, 0.02], [0.12, 0.014], [0.44, 0.014], [0.5, 0.024], [0.58, 0.014], [0.78, 0.014], [0.92, 0.032]] },
};
const BASE: V2[] = [[0.062, FOOT - 0.002], [0.022, FOOT - 0.002], [0.018, 0.144], [0.018, 0.159], [0.023, 0.163], [0.029, 0.165], [0.031, 0.172], [0.04, 0.182], [0.05, 0.188], [0.05, 0.2], [0.06, 0.2]];
const CORNICE: V2[] = [[0.06, 0.447], [0.046, 0.447], [0.046, 0.46], [0.041, 0.468], [0.026, 0.478], [0.016, 0.487], [0.013, 0.498], [0.006, 0.498], [0, 0.504], [0, 0.527], [0.004, 0.534], [0.024, SILL], [0.06, SILL]];
const LID: V2[] = [[0.046, -0.012], [0.009, -0.012], [0.005, -0.009], [0.005, -0.003], [0.001, 0], [0.001, 0.006], [0.007, 0.0115], [0.015, 0.0125], [0.0375, 0.0125], [0.0375, 0]];

/**
 * Dunkler Samt. Flach gesehen leuchtet der Flor rosa und wäre in der Standardansicht die hellste Fläche. Deshalb liegt er im
 * Schatten des Kastens (Verdeckung im Grundwert, in den Kehlen mehr) und der Flor ist abgetreten. Halb abgetreten wäre er fleckig.
 */
export function shade(kit: Kit, g: BufferGeometry, tone: number): BufferGeometry {
  kit.paint(g, { tone, wear: 1 });
  return sink(g, 0.16, 0.3);
}

/** Setzt die Verdeckung auf einen festen Grundwert, senkrechte Flächen um `side` heller. Für dunkle Flächen, die im starken Licht nicht aufhellen sollen. */
function sink(g: BufferGeometry, open: number, side = 0): BufferGeometry {
  const color = g.attributes.color, n = g.attributes.normal;
  for (let i = 0; i < color.count; i++) color.setX(i, open + side * (1 - Math.abs(n.getY(i))));
  g.userData.painted = true;
  return g;
}

export function showcase(kit: Kit, { size: [w, h, d], front, label, style, ink, velvet, light, tone = -1 }: ShowcaseSpec): Object3D[] {
  const form = STYLES[style], plan: Plan = { w, d, cut: form.cut }, wood: BufferGeometry[] = [], brass: BufferGeometry[] = [], dark: BufferGeometry[] = [], /* geputztes Messing ohne Anlauf: das Schild */ calm: BufferGeometry[] = [];
  const timber = (g: BufferGeometry | BufferGeometry[], tone = -0.95, wear = 0.3) => { for (const one of [g].flat()) wood.push(walnut(kit, one, tone, { wear })); };
  let planks = 0;
  const board = (x: number, y: number, z: number, bevel?: number) => plank(kit, x, y, z, `${planks++}`, bevel), walls = sides(plan, WALL), isFront = (s: Side) => s.out[1] > 0.99, isBack = (s: Side) => s.out[1] < -0.99;

  // Unterbau: Kern gegen Licht, Füße, Schürzen, Fußleiste, Gesims
  const core = sides(plan, 0.09).map(({ a }): V2 => [a[0], -a[1]]);
  wood.push(kit.paint(kit.place(kit.extrude(core.reverse(), { depth: SILL - FOOT - 0.01, bevel: 0, rim: 0 }), { rotate: [-90, 0, 0], at: [0, FOOT, 0] }), { tone: -0.9 }));
  const stand = sides(plan, form.cut ? 0.075 : 0.078), feet = form.cut ? stand.filter((_, i) => i % (form.cut ? 2 : 4) === 1).map((s): V2 => [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2]) : stand.map((s) => s.a);
  if (style === "kartenschrank") feet.push(...[1, -1].map((z): V2 => [0, z * (d / 2 - 0.078)]));
  for (const at of feet) { const f = foot(kit, form.feet, at); timber(f.wood, -0.8, 0.4); brass.push(f.brass); }
  for (const s of sides(plan, 0.026)) if (!form.cut || s.length > 0.4) timber(apron(kit, s, form.apron), -0.95);
  timber(moulding(kit, plan, BASE, { seed: "fuss" }), -0.9); timber(moulding(kit, plan, CORNICE, { seed: "gesims" }), -0.88);
  brass.push(...moulding(kit, plan, [[0.052, 0.4345], [0.0465, 0.4365], [0.0465, 0.4435], [0.052, 0.4455]], { step: 0.5 }));

  // Wände: Rahmenhölzer, dazwischen Füllungen oder Schubladen
  const bays = (s: Side, widths: readonly number[], margin: number, make: (width: number, i: number, center: number) => void) => {
    const free = s.length - margin * 2, stile = 0.042, sum = widths.reduce((a, b) => a + b, 0), room = free - stile * (widths.length + 1);
    for (const y of [LOW + RAIL / 2, HIGH - RAIL / 2]) timber(onSide(kit, s, board(free, RAIL, 0.03), 0, y, -0.015));
    let x = -free / 2;
    widths.forEach((share, i) => { timber(onSide(kit, s, board(stile, HIGH - LOW - RAIL * 2 + 0.002, 0.03), x + stile / 2, MID, -0.0152)); const width = (room * share) / sum; make(width, i, x + stile + width / 2); x += stile + width; });
    timber(onSide(kit, s, board(stile, HIGH - LOW - RAIL * 2 + 0.002, 0.03), x + stile / 2, MID, -0.0152));
  };
  const open = HIGH - LOW - RAIL * 2, sign = plate(kit, label);
  const fill = (s: Side, width: number, x: number, grain: "x" | "y" = "x", tone = -0.5) => { const p = panel(kit, width, open, { grain, seed: `${s.turn}/${x.toFixed(2)}` }); timber(onSide(kit, s, p.frame, x, MID), -1); timber(onSide(kit, s, p.field, x, MID), tone, 0.3); };
  const put = (s: Side, list: BufferGeometry[], x: number, y: number, out: number, into = brass) => into.push(...list.map((g) => onSide(kit, s, g, x, y, out)));
  walls.forEach((s, i) => {
    const center = isFront(s), long = s.length > 0.4;
    if (!long) return bays(s, [1], 0.004, (width, _, x) => { fill(s, width, x, "y"); put(s, [star(4, 0.036, 0.022, 0.0085, 0.006), border(0.082, 0.082, 0.003, 0.0012)].map((g, k) => (k ? kit.place(g, { rotate: [0, 0, 45] }) : g)), x, MID, -0.0024); });
    if (style === "kartenschrank" && center) return bays(s, [1, 1.12, 1], form.margin, (width, k, x) => {
      if (k === 1) { fill(s, width, x); put(s, sign.brass, x, MID, 0.0002, calm); put(s, sign.ink, x, MID, 0.0002, dark); return; }
      // Zwei flache Schubladen übereinander, wie im Kartenschrank
      for (const up of [-1, 1]) {
        const y = MID + up * (open / 4 + 0.001), tall = open / 2 - 0.004, face = onSide(kit, s, board(width - 0.005, tall, 0.02, 0.002), x, y, -0.0125);
        timber(face, -0.5); timber(onSide(kit, s, border(width - 0.004, tall, 0.007, 0.003), x, y, -0.0025), -0.95);
        put(s, [-0.115, 0.115].flatMap((o) => [kit.place(cup(), { at: [o, -0.012, 0] })]), x, y, -0.0024); put(s, [kit.lathe([[0, 0], [0.0095, 0], [0.0085, 0.0018], [0, 0.0018]], { segments: 8, bevel: 0 })].map((g) => kit.place(g, { rotate: [90, 0, 0] })), x, y + 0.012, -0.0024); put(s, [sheet(kit, oblong(0.0034, 0.011), 0.0006, 0)], x, y + 0.011, -0.0006, dark);
      }
    });
    bays(s, center || isBack(s) ? (style === "achteck" ? [1, 1.75, 1] : [1, 2.1, 1]) : style === "kartenschrank" ? [1] : [1, 1], form.margin, (width, k, x) => {
      fill(s, width, x);
      const middle = k === 1 && (center || isBack(s));
      if (center && middle) { put(s, sign.brass, x, MID, 0.0002, calm); put(s, sign.ink, x, MID, 0.0002, dark); }
      else if (!middle && style !== "kartenschrank") put(s, [style === "achteck" ? kit.place(border(0.086, 0.086, 0.0042, 0.0014), { rotate: [0, 0, 45] }) : border(width - 0.115, open - 0.098, 0.0042, 0.0014)], x, MID, -0.0024);
      // Klappgriff zum Tragen
      if (style === "kartenschrank" && !isBack(s)) put(s, [...[-1, 1].map((e) => kit.place(kit.lathe([[0, 0], [0.013, 0], [0.012, 0.004], [0.006, 0.006], [0.0055, 0.016], [0, 0.018]], { segments: 10, bevel: 0 }), { rotate: [90, 0, 0], at: [e * 0.058, 0.02, 0] })), kit.tube([[-0.058, 0.02, 0.013], [-0.06, -0.012, 0.015], [-0.03, -0.024, 0.016], [0.03, -0.024, 0.016], [0.06, -0.012, 0.015], [0.058, 0.02, 0.013]], 0.0042, { bend: 0.012, bendSegments: 2, radial: 5 })], x, MID, -0.0025);
    });
    // Ecken: kannelierte Säule in der Nische oder Pfosten mit Messingwinkeln
    const next = walls[(i + 1) % walls.length], at = (inset: number): V2 => sides(plan, inset)[(i + 1) % walls.length].a;
    if (style === "saeulen") {
      const [x, z] = at(0.056), rest = [0.0, 0.226].flatMap((y) => kit.lathe([[0.02, y], [0.034, y], [0.034, y + 0.009], [0.0295, y + 0.014], [0.0325, y + 0.022], [0.02, y + 0.026]], { segments: 8, bevel: 0, crease: 50 }));
      timber(kit.place(fluted(0.028, HIGH - LOW - 0.05), { at: [x, LOW + 0.025, z] }), -0.6, 0.35); brass.push(...rest.map((g) => kit.place(g, { at: [x, LOW, z] })));
    } else if (style === "kartenschrank") {
      const [x, z] = at(0.0825); timber(kit.place(kit.board(0.065, HIGH - LOW, 0.065, { bevel: 0.004, rim: 0, tone: 0 }), { at: [x, MID, z] }), -0.4, 0.6);
      for (const [side, e] of [[s, 1], [next, -1]] as const) for (const y of [-1, 1]) {
        if (y > 0 && !isFront(side)) continue;
        const arm: V2[] = [[0, 0], [-0.052, 0], [-0.06, 0.009], [-0.052, 0.018], [-0.024, 0.02], [-0.02, 0.04], [-0.0105, 0.048], [0, 0.04]], turned = arm.map(([a, b]): V2 => [a * e, b * -y]);
        put(side, [sheet(kit, turned, 0.0025, 0.0008), studs([[[-0.047 * e, 0.0095 * -y, 0.0025], [0, 0, 1]]], 0.0036)], e * (side.length / 2 + 0.002), MID + y * (HIGH - LOW - 0.02) / 2, 0.0022);
      }
    }
  });

  // Glaskasten: Fußleiste, Säulchen, Scheiben, Kopfleiste
  const z0 = d / 2 - GLASS, back = h - SILL - 0.024, slope = (front - back) / (2 * z0), top = (z: number) => SILL + (front + back) / 2 + slope * z, lift = (_: number, z: number) => top(z), shear = new Matrix4().set(1, 0, 0, 0, 0, 1, slope, top(0), 0, 0, 1, 0, 0, 0, 0, 1);
  brass.push(...moulding(kit, plan, [[0.024, SILL], [0.018, 0.5425], [0.018, 0.5495], [0.0205, 0.552], [0.0205, 0.556], [0.0215, 0.5588], [0.0245, 0.5605], [0.038, 0.5575], [0.038, SILL]], { step: 0.3 }).map((g) => kit.paint(g, { dirt: 0.8, where: ([, y], n) => (y > 0.55 && n[1] > 0.1 ? 1 : 0) })), ...moulding(kit, plan, [[0.038, -0.0115], [0.038, -0.024], [0.021, -0.026], [0.018, -0.0235], [0.018, -0.0115]], { step: 0.5, lift }));
  const box = sides(plan, GLASS), glass = box.map((s) => onSide(kit, s, kit.extrude([[-s.length / 2, 0], [s.length / 2, 0], [s.length / 2, top(s.b[1]) - SILL - 0.004], [-s.length / 2, top(s.a[1]) - SILL - 0.004]], { depth: PANE, bevel: 0.0012, rim: 0, segments: 1, center: true }), 0, SILL));
  for (const { a } of box) brass.push(kit.place(post(kit, top(a[1]) - 0.0565 - SILL + 0.0185), { at: [a[0], 0.558, a[1]] }));

  // Deckel: Rahmen auf Gehrung, Glasleiste, Scheibe, Eckwinkel, Scharniere, Schloss
  timber(moulding(kit, plan, LID, { lift, seed: "deckel" }), -0.88, 0.35);
  brass.push(...moulding(kit, plan, [[0.0365, 0.0115], [0.0385, 0.0145], [0.043, 0.0145], [0.0465, 0.009], [0.0465, -0.008], [0.0365, -0.008]], { step: 0.5, lift }));
  glass.push(kit.place(kit.place(kit.extrude(sides(plan, 0.04).map(({ a }): V2 => [a[0], -a[1]]).reverse(), { depth: PANE, bevel: 0.0012, rim: 0, segments: 1 }), { rotate: [-90, 0, 0], at: [0, -0.002, 0] }), shear));
  const angle = corners(kit, plan, form.cut ? 0.036 : 0.062), sheared = (g: BufferGeometry) => kit.place(kit.place(g, { at: [0, 0.0122, 0] }), shear);
  brass.push(...angle.plates.map(sheared), sheared(studs(angle.screws.filter((_, i) => i % 2).map((p): readonly [V3, V3] => [p, [0, 1, 0]]), 0.0042)));
  for (const x of [-1, 1]) brass.push(...hinge(kit).map((g) => kit.place(g, { at: [x * (w / 2 - Math.max(0.24, form.cut + 0.14)), top(-d / 2) - 0.012, -d / 2 - 0.001] })));
  const bolt = lock(kit, form.lock), face = sides(plan, 0.0165)[0];
  put(face, bolt.brass, 0, top(d / 2) - 0.004, 0); put(face, bolt.ink, 0, top(d / 2) - 0.004, 0, dark);

  // Leuchtleiste, das Kabel läuft in der Ecke hinunter und unter dem Boden zur Dose
  const [ly, lz] = light.at ?? [FLOOR - 0.003, -(d / 2 - 0.082)], bar = strip(kit, light.length), glow = kit.place(bar.glow, { at: [0, ly, lz] });
  brass.push(...bar.brass.map((g) => kit.place(g, { at: [0, ly, lz] })));
  const [cx, cz]: V2 = [w / 2 - Math.max(0.062, form.cut * 0.62), -(d / 2 - 0.062)], floor: V3 = [cx - 0.16, 0.012, cz + 0.1];
  const cable = [kit.tube([[light.length / 2 - 0.01, ly + 0.008, lz], [light.length / 2 + 0.03, ly + 0.006, lz], ...(ly > 0.7 ? [[light.length / 2 + 0.04, FLOOR + 0.004, lz] as V3] : []), [cx - 0.02, FLOOR + 0.003, cz]], 0.0035, { radial: 5, bend: 0.03, bendSegments: 2 }), kit.tube([[cx - 0.06, FOOT + 0.02, cz + 0.05], [cx - 0.06, 0.03, cz + 0.05], [cx - 0.08, 0.006, cz + 0.07], floor], 0.004, { radial: 5, bend: 0.03, bendSegments: 2 })];
  brass.push(kit.place(kit.lathe([[0, 0], [0.034, 0], [0.032, 0.006], [0.014, 0.009], [0.012, 0.02], [0, 0.021]], { segments: 14, bevel: 0 }), { at: [floor[0], 0, floor[2]] }));

  const soft = velvet({ w: w - 0.078, d: d - 0.078, cut: Math.max(0, form.cut - 0.078 * 0.293) }, FLOOR, SILL + 0.004), blank = (g: BufferGeometry) => kit.paintWear(g, { amount: 0.55, dirt: 0.25 });
  soft.userData.painted = true;
  shade(kit, soft, tone);
  const lamp = kit.mesh(glow, "leuchten-gold", { castShadow: false });
  lamp.userData.glow = 1;
  return [
    ...wood.map((g) => kit.mesh(g, "holz-dunkel")), ...brass.map((g) => kit.mesh(blank(g), "messing")), ...calm.map((g) => kit.mesh(kit.paint(kit.paintWear(g, { amount: 0.15, dirt: 0 }), { wear: 1 }), "messing")), ...dark.map((g) => kit.mesh(sink(kit.paint(g, { tone: -1 }), 0.04), ink)),
    kit.mesh(soft, "samt"), ...cable.map((g) => kit.mesh(kit.paint(g, { tone: -1 }), "samt")), ...glass.map((g) => kit.mesh(g, "glas", { castShadow: false })), lamp,
    kit.marker("light", light.name, [0, ly + 0.012, lz], [0, 1, 0]),
  ];
}

/** Klickkörper um die ganze Vitrine, ringsum 4 cm größer. */
export const showcaseHotspot = (kit: Kit, id: string, [w, h, d]: V3): Object3D => kit.hotspot(id, kit.place(kit.bevelBox(w + 0.08, h + 0.04, d + 0.08, { bevel: 0 }), { at: [0, (h + 0.04) / 2, 0] }));
