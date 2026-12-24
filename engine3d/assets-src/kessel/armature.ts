// Armaturen: Sicherheitsventil mit Hebelgewicht, Pfeife, Manometer, Schauglas, Warnlampe mit Drehspiegel, Rauchrohre.
import type { BufferGeometry, Mesh, Object3D } from "three";
import { across, axle, cast, flange, nuts, turned } from "../kit/fittings.ts";
import type { Kit, V2, V3 } from "../kit/index.ts";
import { BEACON, domeAt, DRUM, FLUE, GAUGE, GLASS, local, toRoom, VALVE, WHISTLE } from "./layout.ts";

const RAD = Math.PI / 180;
/** Schwaches Eigenlicht, damit Zeiger und Wasser im Schatten des Kessels lesbar bleiben. */
const lit = (mesh: Mesh, glow: number): Mesh => { mesh.userData.glow = glow; return mesh; };

function safetyValve(kit: Kit): Object3D[] {
  const [x, , z] = VALVE, y = domeAt(x, z), at = (g: BufferGeometry, p: V3 = [0, 0, 0]) => kit.place(g, { at: [x + p[0], y + p[1], z + p[2]] });
  const body = kit.lathe([[0, -0.09], [0.062, -0.09], [0.062, 0.02], [0.074, 0.024], [0.074, 0.038], [0.04, 0.046], [0.036, 0.07], [0.05, 0.09], [0.05, 0.13], [0.036, 0.142], [0.03, 0.15], [0, 0.15]], { segments: 26, bevel: 0.002, bevelSegments: 1 });
  // Ausblasrohr hinter dem Hebel, Mündung schräg nach oben. Marke 1,5 cm davor, sonst startet der Dampf im Rohr.
  const dir: V3 = [-0.35, 1, 0.1], len = Math.hypot(...dir), unit = dir.map((v) => v / len) as unknown as V3, mouth: V3 = [x - 0.075, y + 0.215, z - 0.062], bow: V3 = [mouth[0] - unit[0] * 0.09, mouth[1] - unit[1] * 0.09, mouth[2] - unit[2] * 0.09];
  const fork = kit.csg.cut(kit.bevelBox(0.03, 0.11, 0.05, { bevel: 0.004, rim: 0 }), kit.place(kit.bevelBox(0.06, 0.06, 0.018, { bevel: 0 }), { at: [0, 0.04, 0] }));
  const bar = kit.extrude(kit.roundCorners([[-0.35, -0.007], [0.02, -0.013], [0.02, 0.013], [-0.35, 0.007]], 0.006), { depth: 0.011, bevel: 0.0025, segments: 1, rim: 0, center: true });
  return [
    kit.mesh(kit.paintWear(at(body), { amount: 0.9 }), "messing"),
    kit.mesh(at(nuts(kit.ring(0.062, 6, { axis: "y", center: [0, 0.036, 0] }), 0.008, [0, 1, 0]), [0, 0, 0]), "stahl-blank"),
    kit.mesh(kit.tube([[x, y + 0.11, z - 0.02], [x, y + 0.11, z - 0.062], bow, mouth], 0.021, { bend: 0.024, bendSegments: 4, radial: 14 }), "kupfer"),
    kit.mesh(kit.place(kit.lathe([[0.017, 0.002], [0.017, -0.02], [0.028, -0.02], [0.03, -0.004], [0.026, 0.002]], { segments: 18, bevel: 0.001, bevelSegments: 1 }), { up: unit, at: mouth }), "messing"),
    kit.mesh(cast(at(fork, [0.072, 0.13, 0]), { wear: 0.6 }), "gusseisen"),
    // Hebel um die Gabel rechts vom Ventil, drückt mit dem Gewicht am langen Arm auf die Spindel
    kit.pivot("ventilhebel", [x + 0.072, y + 0.168, z],
      kit.mesh(kit.paint(bar, { wear: 0.6 }), "stahl-blank"),
      kit.mesh(kit.merge(turned([[0, -0.03], [0.008, -0.03], [0.008, 0.03], [0, 0.03]], { segments: 10 })), "messing"),
      kit.mesh(cast(kit.place(kit.lathe([[0, -0.115], [0.034, -0.115], [0.046, -0.1], [0.046, -0.048], [0.036, -0.036], [0.012, -0.03], [0.008, -0.012], [0, -0.012]], { segments: 22, bevel: 0.003, bevelSegments: 1 }), { at: [-0.325, 0, 0] }), { axis: 1 }), "gusseisen"),
      kit.mesh(kit.place(kit.merge(kit.place(kit.bevelBox(0.018, 0.034, 0.022, { bevel: 0.003 }), { at: [0, -0.004, 0] })), { at: [-0.325, 0, 0] }), "messing"),
    ),
    kit.mesh(at(kit.lathe([[0, 0.14], [0.011, 0.14], [0.011, 0.156], [0, 0.162]], { segments: 10, bevel: 0 })), "stahl-blank"),
    kit.marker("emit", "dampf-1", [mouth[0] + unit[0] * 0.015, mouth[1] + unit[1] * 0.015, mouth[2] + unit[2] * 0.015], dir),
  ];
}

function whistle(kit: Kit): Object3D[] {
  const [x, , z] = WHISTLE, y = domeAt(x, z), at = (g: BufferGeometry, p: V3 = [0, 0, 0]) => kit.place(g, { at: [x + p[0], y + p[1], z + p[2]] }), top = 2.7 - y;
  // Schale unten, Glocke mit umlaufendem Schlitz, oben weit offen: Umriss des SVG
  const cup = kit.lathe([[0, -0.05], [0.058, -0.05], [0.058, 0.014], [0.026, 0.024], [0.024, 0.075], [0.034, 0.084], [0.058, 0.094], [0.058, 0.108], [0.03, 0.112], [0, 0.112]], { segments: 26, bevel: 0.002, bevelSegments: 1 });
  const bell = kit.lathe([[0.036, 0.124], [0.049, 0.121], [0.054, 0.17], [0.062, top - 0.03], [0.07, top - 0.014], [0.07, top], [0.06, top], [0.05, top - 0.03], [0.04, 0.17]], { segments: 26, bevel: 0.0015, bevelSegments: 1 });
  return [
    kit.mesh(kit.paintWear(kit.merge(at(cup), at(bell)), { amount: 0.9 }), "messing"),
    kit.mesh(at(kit.lathe([[0, 0.1], [0.02, 0.1], [0.02, top - 0.035], [0, top - 0.03]], { segments: 12, bevel: 0 })), "gusseisen"),
    // Zughebel
    kit.mesh(kit.merge(kit.tube([[x + 0.024, y + 0.05, z], [x + 0.06, y + 0.05, z], [x + 0.075, y + 0.09, z - 0.02], [x + 0.115, y + 0.1, z - 0.03]], 0.006, { bend: 0.012, bendSegments: 2, radial: 7 })), "stahl-blank"),
    kit.marker("emit", "dampf-2", [x, 2.715, z], [0, 1, 0]),
  ];
}

function gauge(kit: Kit): Object3D[] {
  const { at: [x, y, z], radius: r } = GAUGE, put = (g: BufferGeometry, dz = 0) => kit.place(g, { at: [x, y, z + dz] });
  const tick = (deg: number, long: boolean) => { const q = r * (long ? 0.67 : 0.7), a = (90 - deg) * RAD; return kit.place(kit.bevelBox(long ? 0.024 : 0.014, long ? 0.0055 : 0.003, 0.002, { bevel: 0 }), { rotate: [0, 0, 90 - deg], at: [Math.cos(a) * q, Math.sin(a) * q, 0] }); };
  const arc = (from: number, to: number, r0: number, r1: number) => { const p = (deg: number, q: number): V2 => [Math.sin(deg * RAD) * q, Math.cos(deg * RAD) * q], n = 10, w = Array.from({ length: n + 1 }, (_, i) => to + ((from - to) * i) / n); return kit.extrude([...w.map((d) => p(d, r1)), ...[...w].reverse().map((d) => p(d, r0))], { depth: 0.002, bevel: 0 }); };
  const hand = kit.extrude([[-0.008, -0.036], [0.008, -0.036], [0.0065, 0], [0.0022, 0.1], [-0.0022, 0.1], [-0.0065, 0]], { depth: 0.003, bevel: 0.0008, segments: 1, rim: 0 });
  return [
    // Wassersackrohr: hält den heißen Dampf vom Werk fern
    kit.mesh(kit.tube([[x, y - r - 0.13, DRUM.z + DRUM.radius - 0.03], [x, y - r - 0.13, z - 0.01], [x, y - r + 0.02, z - 0.01]], 0.013, { bend: 0.03, bendSegments: 4, radial: 10 }), "kupfer"),
    kit.mesh(cast(put(turned([[0, -0.085], [0.05, -0.085], [0.05, -0.045], [r - 0.02, -0.04], [r - 0.006, -0.03], [r - 0.006, 0], [0, 0]], { segments: 32 })), { axis: 2, wear: 0.4 }), "gusseisen"),
    kit.mesh(kit.paintWear(put(turned([[r - 0.022, -0.004], [r, -0.012], [r, 0.012], [r - 0.006, 0.02], [r - 0.017, 0.02], [r - 0.022, 0.014]], { segments: 36 })), { amount: 0.9 }), "messing"),
    kit.mesh(kit.paint(put(turned([[0, 0], [r - 0.02, 0], [r - 0.02, 0.003], [0, 0.003]], { segments: 40 })), { tone: 0.9 }), "tafel"),
    kit.mesh(put(kit.merge(...Array.from({ length: 21 }, (_, i) => tick(-135 + i * 13.5, i % 5 === 0)), arc(-135, 45, r * 0.8, r * 0.82)), 0.0035), "messing"),
    kit.mesh(put(arc(47, 135, r * 0.77, r * 0.83), 0.0035), "lack-rot"),
    kit.pivot("manometer-zeiger", [x, y, z + 0.008], lit(kit.mesh(hand, "leuchten-gold", { castShadow: false }), 0.3), kit.mesh(turned([[0, -0.004], [0.011, -0.004], [0.011, 0.005], [0.006, 0.008], [0, 0.008]], { segments: 14 }), "messing")),
    kit.mesh(put(turned([[0, 0.014], [r - 0.018, 0.014], [r - 0.018, 0.0165], [0, 0.0165]], { segments: 32 })), "glas", { castShadow: false }),
  ];
}

/** Wasserstandsglas: zwei Hähne, Rohr mit Wasser, helle Rückwand mit Marken, Schutzbügel. */
function waterGlass(kit: Kit): Object3D[] {
  const { angle, y } = GLASS, half = 0.19, w = 0.021, depth = 0.085;
  const group = (g: BufferGeometry) => kit.place(kit.place(g, { at: [0, y, DRUM.radius] }), { rotate: [0, angle, 0], at: [0, 0, DRUM.z] });
  const cock = (s: number) => kit.merge(
    kit.place(turned([[0, -0.03], [0.036, -0.03], [0.036, 0.012], [0.02, 0.018], [0.018, depth - 0.02], [0, depth - 0.02]], { segments: 14 }), { at: [0, s * half, 0] }),
    kit.place(kit.lathe([[0, -0.03], [0.026, -0.03], [0.03, -0.024], [0.03, 0.022], [0.022, 0.034], [0.014, 0.036], [0.014, 0.05], [0, 0.052]], { segments: 14, bevel: 0 }), { scale: [1, s, 1], at: [0, s * half, depth] }),
    kit.place(across([[0, 0.02], [0.012, 0.02], [0.012, 0.06], [0.007, 0.064], [0, 0.064]], { segments: 12 }), { at: [0, s * half, depth] }),
  );
  const lever = (s: number) => kit.place(kit.bevelBox(0.011, 0.085, 0.011, { bevel: 0.003 }), { at: [0.06, s * half - 0.036, depth] });
  const mark = (h: number) => kit.place(kit.bevelBox(0.05, 0.005, 0.002, { bevel: 0 }), { at: [0, h, depth - 0.0335] }), level = 0.03;
  return [
    kit.mesh(kit.paintWear(group(kit.merge(cock(1), cock(-1))), { amount: 0.9 }), "messing"),
    kit.mesh(group(kit.merge(lever(1), lever(-1))), "lack-rot"),
    kit.mesh(cast(group(kit.place(kit.bevelBox(0.1, half * 2 - 0.05, 0.02, { bevel: 0.005, rim: 0 }), { at: [0, 0, depth - 0.048] })), { wear: 0.6 }), "gusseisen"),
    kit.mesh(kit.paint(group(kit.place(kit.bevelBox(0.068, half * 2 - 0.085, 0.004, { bevel: 0.001 }), { at: [0, 0, depth - 0.0365] })), { tone: 1 }), "papier"),
    kit.mesh(group(kit.merge(mark(0.095), mark(-0.07))), "lack-rot"),
    kit.mesh(group(kit.merge(...[-1, 1].map((s) => kit.tube([[s * 0.036, -half + 0.03, depth + 0.01], [s * 0.036, half - 0.03, depth + 0.01]], 0.0035, { radial: 6 })))), "stahl-blank"),
    kit.mesh(group(kit.lathe([[w * 0.8, -half + 0.03], [w, -half + 0.03], [w, half - 0.03], [w * 0.8, half - 0.03]], { segments: 16, bevel: 0 }).translate(0, 0, depth)), "glas", { castShadow: false }),
    axle(kit, "wasserstand", [Math.sin(angle * RAD) * (DRUM.radius + depth), y + level, DRUM.z + Math.cos(angle * RAD) * (DRUM.radius + depth)], [0, angle, 0],
      lit(kit.mesh(kit.lathe([[0, -half - level + 0.032], [w * 0.76, -half - level + 0.032], [w * 0.76, -0.002], [w * 0.7, 0], [0, -0.003]], { segments: 14, bevel: 0 }), "leuchten-wasser", { castShadow: false }), 0.2)),
  ];
}

/** Drehspiegelleuchte: Birne fest, der Hohlspiegel läuft um sie herum. Seine Innenseite trägt das rote Licht. */
function beacon(kit: Kit): Object3D[] {
  const [x, , z] = BEACON, y = domeAt(x, z), at = (g: BufferGeometry, h = 0) => kit.place(g, { at: [x, y + h, z] }), r = 0.082, glassFrom = 0.075, glassTo = 0.235;
  const bowl = (q0: number, q1: number, lift: number): BufferGeometry => {
    const span = 82, n = 12, p = (i: number, q: number): V2 => { const w = (-span + (2 * span * i) / n) * RAD; return [Math.sin(w) * q, Math.cos(w) * q * 1.05]; };
    return kit.place(kit.extrude([...Array.from({ length: n + 1 }, (_, i) => p(n - i, q1)), ...Array.from({ length: n + 1 }, (_, i) => p(i, q0))], { depth: 0.104 - lift * 2, bevel: 0 }), { at: [0, 0, lift] });
  };
  const cage = [0, 60, 120, 180, 240, 300].map((deg) => { const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD), q = r + 0.016; return kit.tube([[c * q, glassFrom - 0.012, s * q], [c * q, glassTo - 0.02, s * q], [c * 0.03, glassTo + 0.034, s * 0.03]], 0.0048, { bend: 0.045, bendSegments: 4, radial: 6 }); });
  const hoop = kit.tube(kit.ring(r + 0.016, 20, { axis: "y" }).map(([a, b, c]): V3 => [a, b, c]), 0.0044, { closed: true, radial: 6 });
  return [
    kit.mesh(cast(at(kit.lathe([[0, -0.12], [0.078, -0.12], [0.07, 0.005], [0.1, 0.022], [0.1, 0.05], [0.088, 0.058], [0, 0.058]], { segments: 26, bevel: 0.004, bevelSegments: 1 })), { axis: 1 }), "gusseisen"),
    kit.mesh(kit.paintWear(at(kit.lathe([[0, 0.056], [r + 0.022, 0.056], [r + 0.022, 0.07], [r + 0.006, 0.078], [0, 0.078]], { segments: 28, bevel: 0.002, bevelSegments: 1 })), { amount: 0.9 }), "messing"),
    kit.mesh(at(kit.merge(...cage, kit.place(hoop, { at: [0, 0.15, 0] }), kit.lathe([[0, glassTo + 0.022], [0.034, glassTo + 0.022], [0.034, glassTo + 0.032], [0.014, glassTo + 0.044], [0, glassTo + 0.046]], { segments: 16, bevel: 0.002, bevelSegments: 1 }))), "nietenstahl"),
    kit.mesh(at(kit.lathe([[r - 0.004, glassFrom], [r, glassFrom], [r, glassTo - 0.05], [r * 0.9, glassTo - 0.02], [r * 0.55, glassTo + 0.006], [0, glassTo + 0.014], [0, glassTo + 0.01], [r * 0.52, glassTo + 0.002], [r * 0.86, glassTo - 0.022], [r - 0.004, glassTo - 0.05]], { segments: 26, bevel: 0 })), "glas", { castShadow: false }),
    kit.part("warnlampe-birne", kit.mesh(at(kit.lathe([[0, 0.078], [0.014, 0.078], [0.014, 0.1], [0.025, 0.125], [0.025, 0.155], [0.014, 0.176], [0, 0.18]], { segments: 14, bevel: 0 })), "leuchten-rot", { castShadow: false })),
    axle(kit, "drehspiegel", [x, y + 0.092, z], [-90, 0, 0],
      kit.mesh(bowl(0.0585, 0.0625, 0), "stahl-blank"),
      kit.mesh(bowl(0.057, 0.0584, 0.004), "leuchten-rot", { castShadow: false }),
      kit.mesh(turned([[0.028, -0.006], [0.064, -0.006], [0.064, 0], [0.028, 0]], { segments: 24 }), "messing"),
      kit.marker("light", "warnlampe", [0, 0, 0.05], [0, -1, 0])),
  ];
}

/** Zwei Rauchrohre mit Kragen auf der Kuppel, Schellen und Knick wie im SVG, bis unter die Decke. */
function flues(kit: Kit): Object3D[] {
  const { radius: r, x, z } = FLUE, neck = domeAt(x, z), joint = neck + 0.085, f = flange(r, { bolts: 6, thick: 0.02, wide: r * 1.6, segments: 20 }), ceiling = 4.6;
  const pipe = (side: -1 | 1, turnAt: number, to: number) => {
    const base: V3 = [side * x, joint, z], room = toRoom(base), up = (h: number, rx: number) => local(rx, h, room[2]);
    return { base, path: [base, up(turnAt, room[0]), up(turnAt, to), up(ceiling, to)] as V3[], upper: (h: number) => up(h, to), across: (rx: number) => up(turnAt, rx) };
  };
  const left = pipe(-1, 3.41, 0.98), right = pipe(1, 3.73, 2.69), clamp = kit.lathe([[r - 0.01, -0.032], [r + 0.022, -0.032], [r + 0.022, 0.032], [r - 0.01, 0.032]], { segments: 18, bevel: 0.005, bevelSegments: 1 });
  const collar = kit.lathe([[0, -0.2], [r + 0.045, -0.2], [r + 0.045, -0.085], [r + 0.03, -0.06], [r + 0.012, -0.045], [r + 0.012, -0.02], [0, -0.02]], { segments: 20, bevel: 0 });
  const soot = (g: BufferGeometry) => { kit.paint(g, { tone: 0.1 }); kit.paint(g, { dirt: 0.45, where: ([a, b, c]) => kit.noise(a * 5, b * 1.3, c * 5, 21) * 1.2 - 0.6 }); g.userData.painted = true; return g; };
  const side: V3 = [Math.cos(-20 * RAD), 0, -Math.sin(-20 * RAD)], leak: V3 = [0.55, 0.8, 0.25];
  return [
    kit.mesh(soot(kit.merge(...[left, right].map((p) => kit.refine(kit.tube(p.path, r, { bend: 0.17, bendSegments: 4, radial: 14 }), 0.3)))), "gusseisen"),
    kit.mesh(cast(kit.merge(...[left, right].flatMap((p) => [kit.place(collar, { at: p.base }), kit.place(f.rings, { at: p.base })]),
      kit.place(clamp, { at: [left.base[0], 2.92, z] }), kit.place(clamp, { at: left.upper(3.98) }), kit.place(clamp, { at: right.upper(4.15) }), kit.place(clamp, { at: [right.base[0], 3.12, z] }),
      ...[left, right].map((p) => kit.place(kit.lathe([[r - 0.01, -0.03], [r + 0.06, -0.03], [r + 0.06, -0.002], [r - 0.01, -0.002]], { segments: 18, bevel: 0 }), { at: p.upper(ceiling) }))), { axis: 1 }), "gusseisen"),
    kit.mesh(kit.place(cast(clamp.clone(), { axis: 1 }), { up: side, at: right.across(2.2) }), "gusseisen"),
    kit.mesh(kit.merge(...[left, right].map((p) => kit.place(f.bolts, { at: p.base }))), "stahl-blank"),
    // Undichte Stelle: gequollene Dichtung am rechten Flansch, darunter weißer Kesselstein
    kit.mesh(kit.place(kit.bevelBox(0.09, 0.008, 0.012, { bevel: 0.002 }), { rotate: [0, 62, 0], at: [right.base[0] + 0.142, joint, z + 0.076] }), "lack-rot"),
    kit.marker("emit", "dampf-3", [right.base[0] + 0.158, joint + 0.012, z + 0.085], leak),
  ];
}

export const armature = (kit: Kit): Object3D[] => [...safetyValve(kit), ...whistle(kit), ...gauge(kit), ...waterGlass(kit), ...beacon(kit), ...flues(kit)];
