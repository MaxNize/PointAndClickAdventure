// Was an der Wand bleibt: Konsole, Lagerbock mit Öler, Riemen mit Nähten, Spannrolle und die Ehrenrosette.
import type { BufferGeometry, Object3D } from "three";
import type { Kit, V2, V3 } from "../kit/index.ts";
import { cast, drip, turned } from "../siegelpresse/parts.ts";
import { AXIS, BELT, DRIVER, IDLER, MARKS, PATH } from "./layout.ts";

const at = (g: BufferGeometry, kit: Kit, p: V3) => kit.place(g, { at: p });
/** Sechskantköpfe aus der Ferne: nur Körper, je 24 Dreiecke. `up` zeigt vom Bauteil weg. */
export function bolts(kit: Kit, places: readonly V3[], r: number, up: V3 = [0, 0, 1], height = r * 0.9): BufferGeometry {
  const one = kit.lathe([[0, -r * 0.1], [r, -r * 0.1], [r * 0.92, height], [0, height]], { segments: 6, bevel: 0 });
  return kit.merge(places.map((p, i) => kit.place(kit.place(one, { rotate: [0, i * 47, 0] }), { at: p, up })));
}
/** Riemenscheibe um Z, ballig, damit der Riemen in der Mitte bleibt. `z` ist die Riemenmitte. */
export function pulley(kit: Kit, r: number, width: number, bore: number, web: V2[] = []): BufferGeometry {
  const w = width / 2, inner = r * 0.82;
  return turned(kit, web.length ? [[bore, -w], ...web, [inner, -w], [r - 0.004, -w], [r - 0.0015, -w + 0.004], [r, 0], [r - 0.0015, w - 0.004], [r - 0.004, w], [inner, w], [inner, 0.007], [bore, 0.007]] : [[bore, -w], [r - 0.003, -w], [r - 0.001, -w + 0.004], [r, 0], [r - 0.001, w - 0.004], [r - 0.003, w], [bore, w]], Math.round(16 + r * 100));
}
const polished = (kit: Kit, g: BufferGeometry, r: number) => cast(kit, g, { wear: 0.8, axis: 2, rubbed: ([x, y], n) => (Math.abs(n[2]) < 0.4 && Math.hypot(x, y) > r - 0.006 ? 0.35 + 0.35 * kit.noise(x * 30, y * 30, 0) : 0) });

function console(kit: Kit): Object3D[] {
  const shelf = kit.place(kit.bevelBox(0.66, 0.034, 0.222, { bevel: 0.009, rim: 0 }), { at: [0, 2.503, 0.112] }), back = kit.place(kit.extrude(kit.rect(0.6, 0.118, 0.022), { depth: 0.02, bevel: 0.005, segments: 1, rim: 0 }), { at: [0, 2.442, 0] });
  // Knaggen: geschwungene Dreiecke unter der Platte
  const rib = kit.extrude([[0.016, 2.49], [0.196, 2.49], ...kit.curve([[0.19, 2.47], [0.1, 2.452], [0.05, 2.42], [0.034, 2.392]], 2), [0.016, 2.392]], { depth: 0.026, bevel: 0.005, segments: 1, rim: 0, center: true });
  const ribs = [-0.235, 0, 0.235].map((x) => kit.place(rib, { at: [x, 0, 0], rotate: [0, -90, 0] }));
  // Bock: gegossene Wange mit Fenster, oben das Auge für das Lager
  const cheek = kit.csg.cut(kit.csg.hull([kit.place(kit.extrude(kit.rect(0.3, 0.05, 0.012), { depth: 0.036, bevel: 0 }), { at: [0, 2.545, 0.024] }), kit.place(kit.extrude(kit.circle(0.078, 28), { depth: 0.036, bevel: 0 }), { at: [0, AXIS[1], 0.024] })]),
    kit.csg.hull([kit.place(kit.extrude(kit.circle(0.066, 20), { depth: 0.1, bevel: 0 }), { at: [0, 2.665, 0] }), kit.place(kit.extrude(kit.circle(0.034, 20), { depth: 0.1, bevel: 0 }), { at: [0, 2.9, 0] })]));
  const flange = (s: number) => kit.place(kit.bevelBox(0.02, 0.53, 0.062, { bevel: 0.005, rim: 0 }), { at: [s * 0.107, 2.783, 0.044], rotate: [0, 0, s * 8.7] });
  const boss = at(turned(kit, [[0.027, 0.006], [0.082, 0.006], [0.082, 0.05], [0.06, 0.06], [0.06, 0.088], [0.027, 0.088]], 22), kit, [AXIS[0], AXIS[1], 0]);
  const foot = kit.place(kit.bevelBox(0.36, 0.026, 0.092, { bevel: 0.006, rim: 0 }), { at: [0, 2.532, 0.056] });
  return [
    kit.mesh(cast(kit, kit.merge(shelf, back, ...ribs), { wear: 0.75 }), "gusseisen"),
    kit.mesh(cast(kit, cheek, { wear: 0, tone: 0.04 }), "gusseisen"),
    kit.mesh(cast(kit, kit.merge(flange(-1), flange(1), foot), { wear: 0.6 }), "gusseisen"),
    kit.mesh(cast(kit, boss, { wear: 0.7, axis: 2 }), "gusseisen"),
    kit.mesh(kit.rivets([[-0.28, 2.503, 0.222], [0.28, 2.503, 0.222]], { radius: 0.0125 }), "messing"),
    kit.mesh(kit.merge(bolts(kit, [[-0.268, 2.442, 0.02], [0.268, 2.442, 0.02], [-0.118, 2.442, 0.02], [0.118, 2.442, 0.02]], 0.013, [0, 0, 1]), bolts(kit, [[-0.15, 2.545, 0.07], [0.15, 2.545, 0.07]], 0.014, [0, 1, 0])), "nietenstahl"),
    // Tropföler auf dem Lager: Rohr, Becher, Deckel. Was er zu viel gibt, läuft den Bock hinab.
    kit.mesh(kit.paintWear(kit.place(kit.lathe([[0, 0], [0.007, 0], [0.007, 0.022], [0.019, 0.028], [0.021, 0.058], [0.023, 0.06], [0.023, 0.066], [0.005, 0.08], [0, 0.081]], { segments: 10, bevel: 0 }), { at: [0, AXIS[1] + 0.077, 0.032] })), "messing"),
    kit.mesh(kit.paint(kit.merge(drip(kit, [0.03, AXIS[1] - 0.072, 0.061], 0.16, 0.012), drip(kit, [-0.052, AXIS[1] - 0.06, 0.061], 0.07, 0.009)), { wear: 0.35, dirt: 0.6, tone: -0.25 }), "messing", { castShadow: false }),
  ];
}

/** Dreht mit dem Rad, sitzt hinter ihm auf derselben Welle. */
export function shaft(kit: Kit): Object3D[] {
  return [
    kit.mesh(polished(kit, at(pulley(kit, DRIVER.r, 0.056, 0.027, [[0.045, -0.028], [0.045, -0.007], [DRIVER.r * 0.82, -0.007]]), kit, [0, 0, BELT.z]), DRIVER.r), "gusseisen"),
    kit.mesh(kit.paint(turned(kit, [[0, 0.004], [0.0275, 0.004], [0.0275, 0.2], [0, 0.2]], 22), { wear: 1 }), "stahl-blank"),
    kit.mesh(bolts(kit, kit.ring(0.105, 6, { center: [0, 0, BELT.z + 0.006], start: 15 }), 0.016, [0, 0, 1], 0.005), "nietenstahl"),
  ];
}

function belt(kit: Kit): Object3D[] {
  const { width: w, thickness: t, z } = BELT, stops = PATH.stops(15), line: V3[] = [];
  // Lange Geraden teilen, damit die abgegriffenen Stellen nicht über den ganzen Riemen verlaufen
  stops.forEach((s, i) => { const next = stops[i + 1] ?? PATH.length, n = Math.max(1, Math.round((next - s) / 0.12)); for (let k = 0; k < n; k++) { const p = PATH.at(s + ((next - s) * k) / n).at; line.push([p[0], p[1], z]); } });
  const leather = kit.tube(line, 0, { closed: true, profile: [[-w / 2, -t / 2], [w / 2, -t / 2], [w / 2, t / 2], [-w / 2, t / 2]], normal: [PATH.at(0).at[0] < 0 ? -1 : 1, -1, 0] });
  // Gleichmäßig: Flecken an der schmalen Kante sähen aus dem Raum wie Kettenglieder aus
  kit.paint(leather, { wear: 0.08, tone: 0.45 });
  leather.userData.painted = true;
  // Auf dem Riemen: +X in Laufrichtung, +Y nach innen oder außen, je nach Trum. Deshalb beidseitig gleich gebaut.
  const clip = kit.merge(...[-1, 1].flatMap((s) => [kit.place(kit.bevelBox(0.013, t + 0.005, w + 0.003, { bevel: 0.0012, rim: 0 }), { at: [s * 0.0082, 0, 0] })]), kit.place(kit.lathe([[0, -w / 2 - 0.004], [0.0045, -w / 2 - 0.004], [0.0045, w / 2 + 0.004], [0, w / 2 + 0.004]], { segments: 8, bevel: 0 }), { rotate: [90, 0, 0] }));
  const patch = kit.bevelBox(0.034, t + 0.0055, w - 0.004, { bevel: 0.0015, rim: 0 });
  const studs = (dx: number, rows: number) => kit.merge(...[1, -1].map((up) => bolts(kit, [-dx, dx].flatMap((x) => kit.row([x, up * (t / 2 + 0.0026), -w * 0.34], [x, up * (t / 2 + 0.0026), w * 0.34], { count: rows })), 0.0032, [0, up, 0], 0.0018)));
  const mark = (name: keyof typeof MARKS, ...children: Object3D[]) => { const p = PATH.at(MARKS[name] * PATH.length), g = kit.pivot(name, [p.at[0], p.at[1], z], ...children); g.rotation.z = (p.turn * Math.PI) / 180; return g; };
  return [
    kit.mesh(leather, "leder"),
    ...(["naht-1", "naht-2"] as const).map((n) => mark(n, kit.mesh(kit.paint(clip.clone(), { wear: 0.8 }), "messing"), kit.mesh(studs(0.0082, 2), "nietenstahl"))),
    mark("flicken", kit.mesh(kit.paint(patch, { wear: 0.75, tone: 0.8 }), "leder"), kit.mesh(studs(0.012, 2), "messing")),
  ];
}

/** Spannrolle am Hebel mit Schenkelfeder. Drückt das lose Trum nach innen. */
function idler(kit: Kit): Object3D[] {
  const [x, y] = IDLER.at, px = x - 0.075, py = y - 0.205, along = (Math.atan2(y - py, x - px) * 180) / Math.PI, reach = Math.hypot(x - px, y - py), z = 0.052;
  const lever = kit.csg.hull([kit.place(kit.extrude(kit.circle(0.026, 18), { depth: 0.014, bevel: 0 }), { at: [0, 0, 0] }), kit.place(kit.extrude(kit.circle(0.017, 18), { depth: 0.014, bevel: 0 }), { at: [reach, 0, 0] })]);
  const plate = kit.extrude(kit.rect(0.088, 0.13, 0.02), { depth: 0.016, bevel: 0.004, segments: 1, rim: 0 });
  const coil = kit.place(kit.spring({ radius: 0.021, height: 0.032, turns: 2, wire: 0.0038, radial: 4 }), { at: [px, py, 0.016], rotate: [90, 0, 0] });
  const leg = kit.tube([[px + 0.021, py, 0.044], [px + 0.036, py + 0.055, 0.05], [px + 0.052, py + 0.09, 0.05]], 0.0032, { radial: 5 });
  return [
    kit.mesh(cast(kit, kit.merge(at(plate, kit, [px, py - 0.004, 0])), { wear: 0.7 }), "gusseisen"),
    kit.mesh(cast(kit, kit.place(lever, { at: [px, py, z], rotate: [0, 0, along] }), { wear: 0.8, axis: 2 }), "gusseisen"),
    kit.mesh(kit.paint(kit.merge(coil, leg), { wear: 0.6 }), "stahl-blank"),
    kit.mesh(kit.merge(bolts(kit, [[px, py, z + 0.012]], 0.014, [0, 0, 1]), bolts(kit, [[px - 0.028, py - 0.05, 0.014], [px + 0.028, py - 0.05, 0.014], [px - 0.028, py + 0.042, 0.014], [px + 0.028, py + 0.042, 0.014]], 0.0085, [0, 0, 1])), "nietenstahl"),
    kit.mesh(kit.paint(at(turned(kit, [[0, 0.05], [0.011, 0.05], [0.011, BELT.z + 0.034], [0, BELT.z + 0.034]], 14), kit, [x, y, 0]), { wear: 1 }), "stahl-blank"),
    kit.mesh(kit.merge(bolts(kit, [[x, y, BELT.z + 0.028]], 0.013, [0, 0, 1])), "messing"),
    kit.pivot("spannrolle", [x, y, BELT.z],
      kit.mesh(polished(kit, pulley(kit, IDLER.r, 0.052, 0.0115), IDLER.r), "gusseisen"),
      // Drei Bohrungen: An ihnen sieht man die Rolle laufen
      kit.mesh(kit.paint(bolts(kit, kit.ring(0.027, 3, { center: [0, 0, 0.026] }), 0.0068, [0, 0, 1], 0.003), { wear: 0.9 }), "messing"),
    ),
  ];
}

/** Ehrenrosette am Rand der Konsole: zwei Lagen Falten, Medaillon mit Stern, zwei Bänder. */
function rosette(kit: Kit): Object3D[] {
  const center: V3 = [0.226, 2.452, 0.232];
  const pleats = (inner: number, outer: number, count: number, depth: number, z: number) => kit.deform(kit.place(kit.lathe([[inner, 0.0014], [outer, 0.0014], [outer, 0], [inner, 0]], { segments: count * 3, bevel: 0 }), { rotate: [90, 0, 0] }), (p) => {
    const r = Math.hypot(p.x, p.y), a = Math.atan2(p.y, p.x); p.z += z + depth * Math.cos(a * count) * ((r - inner) / (outer - inner)) - (r - inner) * 0.12;
  });
  const ribbon = (s: number) => kit.deform(kit.refine(kit.extrude([[-0.017, 0], [0.017, 0], [0.019, -0.15], [0.001, -0.128], [-0.019, -0.15]], { depth: 0.0016, bevel: 0 }), 0.04), (p) => {
    const t = -p.y / 0.15; p.z += 0.004 + 0.009 * Math.sin(t * 5 + s) * t; p.x += s * t * 0.034;
  });
  const star = kit.extrude(Array.from({ length: 10 }, (_, i): V2 => { const a = (90 + i * 36) * (Math.PI / 180), r = i % 2 ? 0.0062 : 0.0145; return [Math.cos(a) * r, Math.sin(a) * r]; }), { depth: 0.004, bevel: 0.001, segments: 1, rim: 0 });
  const put = (g: BufferGeometry, material: "samt" | "gold" | "messing", tone: number) => { g.userData.painted = true; return kit.mesh(at(kit.paint(g, { tone, wear: 0 }), kit, center), material); };
  return [
    put(kit.merge(pleats(0.03, 0.074, 18, 0.005, 0.012), kit.place(ribbon(1), { at: [0.012, -0.03, 0] }), kit.place(ribbon(-1), { at: [-0.012, -0.03, 0.003] })), "samt", 1),
    put(pleats(0.02, 0.052, 14, 0.004, 0.021), "gold", 0),
    put(turned(kit, [[0, 0.012], [0.031, 0.012], [0.031, 0.026], [0.028, 0.029], [0.025, 0.0262], [0, 0.0262]], 26), "samt", -0.2),
    put(kit.place(star, { at: [0, 0, 0.0255] }), "gold", 0.4),
  ];
}

export const mount = (kit: Kit): Object3D[] => [...console(kit), ...belt(kit), ...idler(kit), ...rosette(kit)];
