// Kronleuchter der Rotunde: an langer Kette unter dem Kuppelscheitel, sechs geschwungene Arme aus Gusseisen, fünf Kerzen
// mit Tropfwachs. Die sechste Tülle, vorn rechts, ist leer. Vorlage: foyer/room.svg, data-part="kronleuchter".
// Alles hängt an `pivot:kronleuchter` im Haken der Kuppel (foyer-huelle, HOOK) und pendelt um ihn.
import { type BufferGeometry, CatmullRomCurve3, Vector3 } from "three";
import { defineAsset, type Kit, type V2, type V3 } from "../kit/index.ts";
import { cast } from "../siegelpresse/parts.ts";

const HOOK = 10.02, TOP = 5.985, CUP = { r: 0.8, y: 4.955 };
/** Winkel der Arme von vorn nach rechts. Von der Halle aus stehen die Kerzen so verteilt wie im SVG. Der erste Arm ist leer. */
const ARMS = [45, 105, 165, 225, 285, 345];
const RAD = Math.PI / 180;
const out = (deg: number, r: number, y: number): V3 => [Math.sin(deg * RAD) * r, y - HOOK, Math.cos(deg * RAD) * r];

/** Runder Zug durch die Punkte, in `n` gleich langen Stücken: spart gegenüber `bend` zwei Drittel der Dreiecke. */
const smooth = (points: V3[], n: number): V3[] => new CatmullRomCurve3(points.map((q) => new Vector3(...q))).getSpacedPoints(n).map((q): V3 => [q.x, q.y, q.z]);

/** Ein Arm: schwerer S-Schwung nach außen, darauf eine Schnecke, darunter ein Blatt am Tiefpunkt. */
function arm(kit: Kit, deg: number): BufferGeometry[] {
  const p = (list: V2[]) => list.map(([r, y]) => out(deg, r, y)), curl = Array.from({ length: 14 }, (_, i): V2 => { const t = i / 13, a = (200 - 470 * t) * RAD, r = 0.092 * (1 - 0.72 * t); return [0.37 + Math.cos(a) * r, 5.1 + Math.sin(a) * r]; });
  const main = kit.tube(smooth(p([[0.05, 5.085], [0.16, 5.115], [0.28, 5.06], [0.42, 4.915], [0.56, 4.845], [0.7, 4.848], [0.785, 4.895], [CUP.r, CUP.y - 0.012]]), 15), 0.0165, { bend: 0, radial: 7 });
  const scroll = kit.tube(p([[0.2, 5.105], ...curl]), 0.0105, { bend: 0, radial: 5 });
  const eye = kit.place(kit.lathe([[0, -0.016], [0.016, -0.011], [0.021, 0], [0.016, 0.011], [0, 0.016]], { segments: 8, bevel: 0 }), { at: out(deg, 0.375, 5.1), rotate: [0, deg, 0] });
  return [main, scroll, eye].map((g) => cast(kit, g, { wear: 0, tone: 0.2, rubbed: (_, n) => (n[1] > 0.6 ? 0.5 : n[1] < -0.8 ? 0.25 : 0) }));
}

/** Tropfschale und Tülle. */
const cup = (kit: Kit): BufferGeometry => kit.lathe([[0.012, -0.028], [0.02, -0.016], [0.034, -0.003], [0.068, 0.006], [0.087, 0.021], [0.083, 0.024], [0.06, 0.013], [0.024, 0.011], [0.031, 0.032], [0.031, 0.056], [0.0225, 0.056], [0.0215, 0.037], [0, 0.036]], { segments: 13, bevel: 0, crease: 40 });

/** Kerze: oben weich geschmolzen, Nasen am Schaft, in der Schale eine Lache, an ihrem Rand hängen erstarrte Tropfen. */
function candle(kit: Kit, i: number, stub: boolean): BufferGeometry[] {
  const random = kit.rng(`kerze-${i}`), h = stub ? 0.012 : 0.17 + random() * 0.045, foot = 0.036, pick = (n: number) => Math.floor(random() * n);
  const pool = kit.place(kit.lathe([[0.03, 0.012], [0.062, 0.0165], [0.046, 0.0225], [0, 0.026]], { segments: 10, bevel: 0, crease: 60 }), { rotate: [0, random() * 90, 0] });
  const hanging = [0, 1, 2].slice(stub ? 1 : 0).map((k) => { const a = (random() * 80 + k * 120 + i * 40), r = 0.084, l = 0.03 + random() * 0.035, q = (rr: number, y: number): V3 => [Math.sin(a * RAD) * rr, y, Math.cos(a * RAD) * rr]; return kit.tube([q(r - 0.012, 0.022), q(r - 0.002, 0.027), q(r + 0.005, 0.016), q(r + 0.0045, 0.016 - l)], 0.0062, { bend: 0, radial: 5, taper: (t) => 1.1 - 0.45 * Math.sin(t * Math.PI * 0.8) }); });
  if (stub) return [pool, ...hanging, kit.lathe([[0, foot], [0.02, foot], [0.02, foot + 0.018], [0.013, foot + 0.026], [0.004, foot + 0.021], [0, foot + 0.021]], { segments: 10, bevel: 0, crease: 60 })];
  const shaft = kit.lathe([[0.0205, foot], [0.0195, foot + h * 0.6], [0.0205, foot + h - 0.008], [0.018, foot + h], [0.012, foot + h - 0.002], [0, foot + h - 0.008]], { segments: 11, bevel: 0, crease: 60 });
  const runs = [0, 1, 2].map((k) => { const a = k * 118 + pick(60) + i * 25, l = h * (0.3 + random() * 0.55), q = (y: number, r = 0.0205): V3 => [Math.sin(a * RAD) * r, y, Math.cos(a * RAD) * r]; return kit.tube([q(foot + h + 0.0015, 0.013), q(foot + h - 0.006, 0.0205), q(foot + h - l * 0.6), q(foot + h - l, 0.022)], 0.0058, { bend: 0, radial: 5 }); });
  return [pool, ...hanging, shaft, ...runs];
}
const wickTop = (kit: Kit, i: number): number => 0.036 + 0.17 + kit.rng(`kerze-${i}`)() * 0.045 + 0.012;

export default defineAsset({
  id: "kronleuchter",
  budget: { triangles: 14000, size: [1.72, 5.35, 1.72], tolerance: 0.06 },
  build(kit) {
    kit.ambient({ growth: 0, distance: 0.09, ground: false, wall: false });
    const lift = (g: BufferGeometry) => kit.place(g, { at: [0, -HOOK, 0] });
    const shaft = lift(kit.lathe([[0, 5.955], [0.015, 5.95], [0.015, 5.92], [0.036, 5.905], [0.036, 5.885], [0.017, 5.865], [0.019, 5.72], [0.034, 5.6], [0.066, 5.47], [0.074, 5.42], [0.06, 5.36], [0.03, 5.315], [0.034, 5.3], [0.034, 5.27]], { segments: 16, bevel: 0, crease: 35 }));
    const hub = lift(kit.lathe([[0.03, 5.15], [0.062, 5.14], [0.086, 5.115], [0.088, 5.085], [0.064, 5.055], [0.04, 5.045], [0.043, 5.03], [0.066, 4.99], [0.07, 4.955], [0.05, 4.9], [0.022, 4.845], [0.014, 4.81], [0, 4.805]], { segments: 16, bevel: 0, crease: 35 }));
    const ball = lift(kit.lathe([[0.02, 5.285], [0.046, 5.262], [0.063, 5.215], [0.046, 5.168], [0.02, 5.145]], { segments: 16, bevel: 0, crease: 60 }));
    const trim = [lift(kit.lathe([[0.02, 4.828], [0.029, 4.822], [0.029, 4.812], [0.016, 4.804], [0.012, 4.79], [0.028, 4.772], [0.034, 4.748], [0.026, 4.722], [0.008, 4.708], [0, 4.7]], { segments: 14, bevel: 0, crease: 40 })), lift(kit.lathe([[0.07, 5.432], [0.08, 5.428], [0.08, 5.414], [0.07, 5.41]], { segments: 16, bevel: 0, crease: 40 })), lift(kit.lathe([[0.06, 4.982], [0.0745, 4.979], [0.0745, 4.965], [0.06, 4.962]], { segments: 16, bevel: 0, crease: 40 }))];
    const eye = kit.tube(Array.from({ length: 13 }, (_, i): V3 => { const a = (i / 12) * 2 * Math.PI; return [Math.cos(a) * 0.036, TOP - HOOK + Math.sin(a) * 0.036, 0]; }), 0.009, { bend: 0, radial: 6 });
    // Das oberste Glied greift in den Ring der Kuppel (Radius 4,6 cm), das unterste in die Öse
    const chain = kit.chain({ path: [[0, 0.02, 0], [0, TOP - HOOK - 0.01, 0]], length: 0.22, width: 0.115, wire: 0.02 });
    const rods = ARMS.map((d) => kit.tube(smooth([out(d, 0.03, 5.893), out(d, 0.24, 5.42), out(d, 0.47, 5.02), out(d, 0.66, 4.858)], 8), 0.006, { bend: 0, radial: 4 }));
    const drops = ARMS.map((d) => kit.place(kit.lathe([[0, -0.098], [0.0205, -0.062], [0.0125, -0.022], [0, -0.012]], { segments: 6, bevel: 0, crease: 5 }), { at: out(d, 0.56, 4.835) }));
    const loops = ARMS.map((d) => kit.tube([out(d, 0.56, 4.835), out(d, 0.56, 4.816)], 0.003, { bend: 0, radial: 4 }));
    const cups = ARMS.map((d) => kit.place(cup(kit), { at: out(d, CUP.r, CUP.y) }));
    const wax = ARMS.flatMap((d, i) => candle(kit, i, i === 0).map((g) => { const m = kit.mesh(kit.place(g, { at: out(d, CUP.r, CUP.y) }), "leuchten-mond"); return m; }));
    const wicks = ARMS.slice(1).map((d, i) => { const y = CUP.y + wickTop(kit, i + 1); return kit.tube([out(d, CUP.r, y - 0.024), out(d, CUP.r, y - 0.006), out(d, CUP.r + 0.004, y)], 0.0022, { bend: 0, radial: 4 }); });
    const dark = (g: BufferGeometry) => cast(kit, g, { wear: 0.35, axis: 1, tone: 0.15 }), shiny = (g: BufferGeometry) => kit.paint(kit.paintWear(g, { amount: 0.6 }), { dirt: 0.2 });
    return kit.group(kit.pivot("kronleuchter", [0, HOOK, 0],
      ...[shaft, hub].map((g) => kit.mesh(dark(g), "gusseisen")), ...[eye, chain, ...rods, ...wicks].map((g) => kit.mesh(kit.paint(g, { wear: 0.15 }), "gusseisen")), ...ARMS.flatMap((d) => arm(kit, d)).map((g) => kit.mesh(g, "gusseisen")),
      kit.mesh(kit.paint(ball, { wear: 0.4 }), "kupfer"), ...[...trim, ...cups, ...loops].map((g) => kit.mesh(shiny(g), "messing")), ...drops.map((g) => kit.mesh(g, "glas")),
      kit.part("kerzen", ...wax),
      // Je Kerze eine Flamme, Knoten in der Spitze des Dochts. Dazu ein gemeinsames Licht in der Mitte der Flammen
      ...ARMS.slice(1).map((d, i) => kit.marker("emit", `kerze-${i + 1}`, out(d, CUP.r + 0.003, CUP.y + wickTop(kit, i + 1) - 0.006), [0, 1, 0])),
      kit.marker("light", "kronleuchter", [0, 5.3 - HOOK, 0], [0, -1, 0]),
    ));
  },
});
