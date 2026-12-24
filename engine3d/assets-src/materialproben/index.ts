// Proben der Säle: jedes neue Material an der Form, für die es gedacht ist, daneben sein nächster Verwandter. Kein Teil
// des Spiels. Einzeln ansehen: npm run sheet -- materialproben --cells "vorn@part:samt;hide=…"
import { defineAsset, type Kit } from "../kit/index.ts";

/** Säulenstumpf mit Kanneluren auf einer Basis, unten mit Kalkrand wie am Brunnen. */
function column(kit: Kit, x: number, z: number) {
  const base = kit.lathe([[0, 0], [0.2, 0], [0.2, 0.05], [0.185, 0.07], [0.19, 0.1], [0.165, 0.13], [0.15, 0.14], [0, 0.14]], { segments: 48, bevel: 0.006 });
  const shaft = kit.deform(kit.refine(kit.lathe([[0, 0.14], [0.135, 0.14], [0.128, 0.78], [0, 0.78]], { segments: 128, bevel: 0.004 }), 0.05), (p) => {
    const a = Math.atan2(p.z, p.x), r = Math.hypot(p.x, p.z), k = 1 - 0.075 * Math.pow(Math.abs(Math.cos(a * 8)), 0.7) * Math.min(1, r / 0.1);
    p.x *= k; p.z *= k;
  });
  const top = kit.lathe([[0, 0.78], [0.14, 0.78], [0.17, 0.81], [0.17, 0.84], [0.19, 0.85], [0.19, 0.89], [0, 0.89]], { segments: 48, bevel: 0.006 });
  const lime = (g: ReturnType<typeof kit.lathe>, amount: number, tone: number) => kit.place(kit.paint(kit.paint(kit.paintWear(g, { amount: 0.7 }), { tone }), { dirt: amount, where: (p) => 1 - (p[1] - 0.03) * 7 }), { at: [x, 0, z] });
  return [base, shaft, top].map((g, i) => kit.mesh(lime(i === 1 ? g : kit.refine(g, 0.04), 0.9, i === 1 ? 0.45 : -0.1), "stein"));
}

/** Wandstück mit dem Verlauf aus dem Artstyle: heller Kern, dunkler Rand, unten bestoßen und schmutzig. */
function wall(kit: Kit, x: number, width: number, height: number) {
  const g = kit.paint(kit.paintWear(kit.refine(kit.bevelBox(width, height, 0.05), 0.08), { amount: 0.7 }), { tone: -1 });
  kit.paint(g, { tone: 1, where: (p) => 1 - Math.hypot(p[0] + 0.2, p[1] - 0.2) / 0.95 });
  return kit.mesh(kit.place(kit.paint(g, { dirt: 0.8, where: (p) => 1 - (p[1] + height / 2) * 6 }), { at: [x, height / 2, 0.025] }), "putz");
}

/** Bodenplatte im Schachbrett, 15 cm. */
function checker(kit: Kit, x: number, z: number, width: number, depth: number) {
  const plate = kit.refine(kit.uv(kit.bevelBox(width, 0.03, depth), "wall", { offset: [width / 2, 0] }), 0.1), mesh = kit.mesh(kit.place(kit.paint(plate, { dirt: 0.7, where: (p) => (Math.abs(p[2]) - depth / 2 + 0.15) * 5 }), { at: [x, 0.015, z] }), "fliese");
  mesh.userData.tile = 0.15;
  return mesh;
}

/** Mosaikscheibe: Die UV läuft um die Mitte, jeder Ring hat seine Tönung. 2,5 cm große Steine. */
function mosaic(kit: Kit, x: number, z: number) {
  const tile = 0.025, rings = [[0, 2, 1], [2, 5, -0.7], [5, 7, 0.55], [7, 10, 0], [10, 11, 0.9], [11, 14, -0.45]] as const;
  return rings.map(([from, to, tone]) => {
    // Die UV des Drehkörpers läuft schon rundum. Umfang auf eine gerade Zahl Steine strecken, dann schließt der Ring ohne Naht.
    const inner = from * tile, outer = to * tile, count = Math.max(6, Math.round((Math.PI * (inner + outer)) / tile / 2) * 2), g = kit.lathe([[inner, 0], [outer, 0], [outer, 0.03], [inner, 0.03]], { segments: 72, bevel: 0 }), p = g.attributes.position, uv = g.attributes.uv;
    const around = Math.max(...Array.from({ length: p.count }, (_, k) => uv.getX(k)));
    for (let k = 0; k < p.count; k++) uv.setXY(k, (uv.getX(k) / around) * count * tile, Math.hypot(p.getX(k), p.getZ(k)));
    g.userData.uv = "wall";
    const mesh = kit.mesh(kit.place(kit.paint(g, { tone }), { at: [x, 0, z] }), "fliese");
    mesh.userData.tile = tile;
    return mesh;
  });
}

/** Bilderrahmen mit gekehltem Profil, dazu ein Medaillon. Derselbe Körper einmal in Gold, einmal in Messing. */
function frame(kit: Kit, x: number, material: "gold" | "messing") {
  const w = 0.17, h = 0.22, sweep = kit.tube([[-w, -h, 0], [w, -h, 0], [w, h, 0], [-w, h, 0]], 0.03, { closed: true, normal: [0, 0, 1], profile: [[-0.045, 0], [0.045, 0], [0.045, 0.014], [0.034, 0.02], [0.03, 0.034], [0.018, 0.04], [0.006, 0.026], [-0.016, 0.018], [-0.03, 0.026], [-0.045, 0.012]] });
  const boss = kit.lathe([[0, 0], [0.055, 0], [0.055, 0.01], [0.045, 0.018], [0.035, 0.012], [0.028, 0.026], [0.012, 0.034], [0, 0.036]], { segments: 40, bevel: 0.001 });
  const beads = kit.merge(...kit.ring(0.0505, 20, { axis: "z" }).map((at) => kit.place(kit.lathe([[0, -0.005], [0.0045, -0.003], [0.0055, 0], [0.0045, 0.003], [0, 0.005]], { segments: 10, bevel: 0 }), { at: [at[0], at[1], 0.014] })));
  const place = (g: ReturnType<typeof kit.lathe>) => kit.mesh(kit.place(kit.paintWear(g, { amount: 0.85, dirt: 0.8 }), { at: [x, 0.42, 0.02] }), material);
  return [place(sweep), place(kit.place(boss, { rotate: [90, 0, 0] })), place(beads)];
}

/** Pappburg der Kulisse, Fahnen inklusive. Rückseite mit Leiste. */
function castle(kit: Kit, x: number, z: number) {
  const o = [[-0.26, 0], [0.26, 0], [0.26, 0.42], [0.2, 0.42], [0.2, 0.37], [0.15, 0.37], [0.15, 0.42], [0.09, 0.42], [0.09, 0.34], [0.05, 0.34], [0.05, 0.56], [0.0, 0.66], [-0.05, 0.56], [-0.05, 0.34], [-0.09, 0.34], [-0.09, 0.42], [-0.15, 0.42], [-0.15, 0.37], [-0.2, 0.37], [-0.2, 0.42], [-0.26, 0.42]] as [number, number][];
  const gate = [[-0.06, 0.0], [0.06, 0.0], [0.06, 0.12], [0.03, 0.17], [-0.03, 0.17], [-0.06, 0.12]].map(([a, b]) => [a, b + 0.03]) as [number, number][];
  const sheet = kit.refine(kit.extrude({ outline: o, holes: [gate] }, { depth: 0.014, bevel: 0.0008, segments: 1 }), 0.05);
  const hill = kit.refine(kit.extrude({ outline: [[-0.4, 0], [0.4, 0], [0.4, 0.06], ...kit.curve([[0.4, 0.06], [0.2, 0.13], [0, 0.09], [-0.2, 0.15], [-0.4, 0.07]], 8)] }, { depth: 0.012, bevel: 0.0008, segments: 1 }), 0.06);
  const star = kit.extrude({ outline: Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.032 : 0.075; return [Math.cos(a) * r, Math.sin(a) * r] as [number, number]; }) }, { depth: 0.01, bevel: 0.0008, segments: 1 });
  const card = (g: ReturnType<typeof kit.lathe>, tone: number, fade: number, p: [number, number, number]) => { const c = kit.place(kit.paint(kit.paint(kit.paintWear(g, { amount: 0.6 }), { tone }), { tone: tone + fade, where: (q) => q[1] * 1.8 }), { at: p }); const m = kit.mesh(c, "pappe"); return m; };
  const group = kit.group(card(sheet, -0.1, 0.55, [0, 0, 0]), card(hill, -0.45, 0.2, [0.02, 0, 0.05]), card(star, 0.8, 0, [0.3, 0.6, 0.02]), kit.mesh(kit.place(kit.board(0.03, 0.5, 0.02), { at: [0.0, 0.25, -0.012] }), "holz"));
  group.position.set(x, 0.002, z);
  return group;
}

/** Brunnen im Kleinen: Steinbecken, Wasserspiegel, vier Bögen in Wurfbahn mit Schaum am Aufschlag. */
function fountain(kit: Kit, x: number, z: number) {
  const bowl = kit.paint(kit.paintWear(kit.refine(kit.lathe([[0, 0], [0.3, 0], [0.32, 0.04], [0.36, 0.12], [0.4, 0.14], [0.4, 0.18], [0.36, 0.18], [0.33, 0.1], [0, 0.07]], { segments: 56, bevel: 0.008 }), 0.05), { amount: 0.6 }), { dirt: 0.8, where: (p) => (p[1] > 0.05 && Math.hypot(p[0], p[2]) < 0.37 ? 1 - Math.abs(p[1] - 0.145) * 18 : 0) });
  const stem = kit.lathe([[0, 0.06], [0.06, 0.06], [0.045, 0.12], [0.03, 0.3], [0.05, 0.36], [0.02, 0.4], [0, 0.4]], { segments: 32, bevel: 0.003 }), angles = [35, 125, 215, 305], reach = 0.25;
  const arcs = angles.map((degrees) => {
    const a = (degrees * Math.PI) / 180, path = Array.from({ length: 15 }, (_, i) => { const t = i / 14, r = 0.015 + t * (reach - 0.015); return [Math.cos(a) * r, 0.39 + 0.42 * t - 0.67 * t * t, Math.sin(a) * r] as [number, number, number]; });
    const g = kit.tube(path, 0.012, { radial: 10, profile: kit.circle(1, 10).map(([p, q]) => [p * 0.006, q * 0.016] as [number, number]), taper: (t: number) => 0.7 + t * 0.9 });
    return kit.paint(g, { dirt: 1, where: (p) => 1 - (p[1] - 0.14) * 12 });
  });
  const pool = kit.paint(kit.refine(kit.lathe([[0, 0.142], [0.352, 0.142], [0.352, 0.145], [0, 0.145]], { segments: 48, bevel: 0 }), 0.025), {
    dirt: 1, where: (p) => Math.max(...angles.map((d) => 1.15 - Math.hypot(p[0] - Math.cos((d * Math.PI) / 180) * reach, p[2] - Math.sin((d * Math.PI) / 180) * reach) * 14), (Math.hypot(p[0], p[2]) - 0.33) * 14),
  });
  const surface = kit.mesh(pool, "wasser"), group = kit.group(kit.mesh(bowl, "stein"), kit.mesh(stem, "stein"), kit.mesh(kit.merge(...arcs), "wasser"), surface);
  surface.userData.flow = 0.16;
  group.position.set(x, 0, z);
  return group;
}

/** Himmelstafel: unten Horizont, oben Zenit. Davor ein Hügel. */
function sky(kit: Kit, x: number, night: number) {
  const plate = kit.refine(kit.bevelBox(0.9, 1.1, 0.02), 0.08);
  const mesh = kit.mesh(kit.place(kit.paint(kit.paint(plate, { tone: -1 }), { tone: 1, where: (p) => p[1] / 1.1 + 0.5 }), { at: [x, 0.55, 0.01] }), "himmel");
  mesh.userData.night = night;
  const hill = kit.extrude({ outline: [[-0.45, 0], [0.45, 0], ...kit.curve([[0.45, 0.2], [0.2, 0.12], [-0.1, 0.24], [-0.45, 0.1]], 8)] }, { depth: 0.01, bevel: 0.001 });
  return [mesh, kit.mesh(kit.place(hill, { at: [x, 0, 0.04] }), "schnitt")];
}

/** Goldstreifen über Wand, Schräge und Boden: links `bild`, rechts dieselben Streifen in `gold`. Links muss jede Fläche gleich aussehen. */
function stripes(kit: Kit, x: number) {
  const planes = [{ at: [0, 0.8, 0.02], tilt: 0, length: 0.6 }, { at: [0, 0.26, 0.24], tilt: -45, length: 0.62 }, { at: [0, 0.02, 0.72], tilt: -90, length: 0.52 }] as const;
  const on = (g: ReturnType<typeof kit.bevelBox>, plane: (typeof planes)[number], dx: number, dz = 0.012) => kit.place(kit.place(g, { at: [dx, 0, dz] }), { at: [x + plane.at[0], plane.at[1], plane.at[2]], rotate: [plane.tilt, 0, 0] });
  const colors = ["#7a4a22", "#e0a84f", "#ffcf6b", "#b87436", "#ffe9b0"];
  return planes.flatMap((plane) => [
    kit.mesh(on(kit.bevelBox(0.9, plane.length, 0.02), plane, 0, 0), "putz"),
    ...colors.map((color, i) => kit.mesh(on(kit.paintColor(kit.bevelBox(0.07, plane.length, 0.004, { bevel: 0 }), color), plane, -0.38 + i * 0.07), "bild")),
    kit.mesh(on(kit.bevelBox(0.35, plane.length, 0.004), plane, 0.22), "gold"),
  ]);
}

/** Bahn mit unregelmäßigen Falten, oben gerafft, unten weiter. */
function drape(kit: Kit, x: number, width: number, height: number, phase: number, tone: (u: number) => number) {
  const { outer, inner } = kit.cloth({
    u: 150, v: 16, thick: 0.006, skin: () => ({}), tone: (u) => tone(u),
    at: (u, v) => {
      const a = u * Math.PI * 11 + phase + Math.sin(u * 9 + phase) * 0.9, deep = 0.03 + v * 0.016;
      return [x + (u - 0.5) * width * (0.94 + v * 0.06) - Math.sin(a * 2) * 0.007, height * (1 - v), 0.07 + Math.sin(a + v * 0.35 * Math.sin(u * 7)) * deep];
    },
  });
  return [outer, inner];
}

export default defineAsset({
  id: "materialproben",
  budget: { triangles: 220_000, size: [6.8, 1.1, 1.25], tolerance: 0.3 },
  build(kit) {
    kit.ambient({ wall: true, ground: true, distance: 0.12, growth: 0.1 });
    return kit.group(
      kit.part("putz", wall(kit, -1.45, 1.1, 1.1)), kit.part("stein", ...column(kit, -1.2, 0.35)),
      kit.part("schachbrett", checker(kit, -1.45, 0.65, 1.2, 1.2)), kit.part("mosaik", ...mosaic(kit, -0.35, 0.75)),
      kit.part("samt", ...drape(kit, -0.52, 0.5, 1, 0, () => 1).map((g) => kit.mesh(g, "samt")), ...drape(kit, 0, 0.5, 1, 2, () => 0).map((g) => kit.mesh(g, "samt"))),
      kit.part("gold", ...frame(kit, 1.05, "gold")), kit.part("messing", ...frame(kit, 1.52, "messing")),
      kit.part("pappe", castle(kit, 0.6, 0.7)),
      kit.part("wasser", fountain(kit, 1.45, 0.75)),
      kit.part("abend", ...sky(kit, 2.35, 0)), kit.part("nacht", ...sky(kit, 3.3, 1)),
      kit.part("bild", ...stripes(kit, 4.35)),
      kit.part("stoff", ...drape(kit, 0.52, 0.5, 1, 4, () => 0).map((g) => kit.mesh(g, "stoff"))),
    );
  },
});
