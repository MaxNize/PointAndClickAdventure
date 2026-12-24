// Werkstattuhr mit Pendelkasten. Durch das Fenster im Zifferblatt sieht man Hemmrad und Anker. Der Anker sitzt auf der
// Achse des Pendels, wie in jeder echten Pendeluhr. Bewegungen: world3d/werkstatt/uhr.json, alle an der Phase `uhr` (60 U/min,
// aus sounds.json). Ein Pendel mit einer Sekunde Hin und Her ist 24,8 cm lang, genau so lang ist dieses.
import type { BufferGeometry } from "three";
import { defineAsset, type Kit, type V2, type V3 } from "../kit/index.ts";
import { cast, turned } from "../siegelpresse/parts.ts";
import { ESCAPE, HANDS, PENDULUM } from "./layout.ts";

const Y = HANDS.y, R = 0.18;
const RAD = Math.PI / 180;

/** Ankerrad: spitze Zähne, alle gleich, damit es nach jedem ganzen Zahn wieder aussieht wie vorher. */
function escapeWheel(kit: Kit): BufferGeometry {
  const { teeth, radius: r } = ESCAPE, at = (i: number, a: number, q: number): V2 => { const w = ((i + a) / teeth) * 2 * Math.PI + Math.PI / 2; return [Math.cos(w) * q, Math.sin(w) * q]; };
  const outline = Array.from({ length: teeth }, (_, i) => [at(i, 0, r), at(i, 0.12, r * 0.99), at(i, 0.42, r * 0.76), at(i, 0.8, r * 0.76)]).flat();
  return kit.paint(kit.extrude({ outline, holes: [kit.circle(r * 0.12, 6)] }, { depth: 0.004, bevel: 0, center: true }), { wear: 0.75, where: ([x, y]) => (Math.hypot(x, y) > r * 0.7 ? 1 : 0.2) });
}

/** Pendel mit Anker, Drehpunkt im Ursprung: zwei Klauen um das Rad, Stange, Linse. */
function pendulum(kit: Kit): [BufferGeometry, BufferGeometry] {
  const drop = PENDULUM.y - ESCAPE.y, r = ESCAPE.radius, L = PENDULUM.length;
  const claw = (s: 1 | -1): V2[] => [[s * 0.004, 0.006], [s * (r * 0.72), -drop + r * 0.86], [s * (r * 0.9), -drop + r * 0.52], [s * (r * 0.7), -drop + r * 0.66], [s * (r * 0.5), -drop + r * 0.98], [s * 0.002, -0.007]];
  const anchor = kit.merge(...([1, -1] as const).map((s) => kit.extrude(s > 0 ? [...claw(1)].reverse() : claw(-1), { depth: 0.004, bevel: 0, center: true })), kit.place(turned(kit, [[0, -0.006], [0.006, -0.006], [0.006, 0.006], [0, 0.006]], 8), {}));
  const rod = kit.place(kit.bevelBox(0.0055, L - 0.02, 0.0025, { bevel: 0 }), { at: [0, -(L - 0.02) / 2, -0.012] });
  const bob = kit.place(turned(kit, [[0, -0.011], [0.02, -0.0095], [0.031, -0.003], [0.0325, 0], [0.031, 0.003], [0.02, 0.0095], [0.008, 0.0108], [0, 0.011]], 24), { at: [0, -L, -0.012] }), nut = kit.place(kit.lathe([[0, -0.006], [0.0055, -0.006], [0.0055, 0.006], [0, 0.006]], { segments: 6, bevel: 0 }), { at: [0, -L - 0.039, -0.012] });
  return [kit.paint(kit.merge(anchor, rod), { wear: 0.5 }), kit.paint(kit.merge(bob, nut), { wear: 0.45 })];
}

/** Gehäuse: gedrehter Holzring, Messingreif, darunter der Pendelkasten mit spitzem Boden. */
function housing(kit: Kit) {
  const ring = turned(kit, [[0.13, 0.0], [R - 0.008, 0], [R, 0.008], [R, 0.05], [R - 0.004, 0.058], [R - 0.013, 0.063], [R - 0.024, 0.06], [0.15, 0.072], [0.143, 0.072], [0.143, 0.045], [0.13, 0.045]], 38);
  const bezel = turned(kit, [[0.1425, 0.066], [0.1535, 0.066], [0.1535, 0.0745], [0.151, 0.0775], [0.146, 0.0775], [0.1425, 0.0745]], 38);
  const w = 0.086, top = Y - 0.14, low = PENDULUM.y - PENDULUM.length - 0.054, side = (h: number) => kit.bevelBox(0.014, h, 0.062, { bevel: 0.0025, rim: 0 });
  const back = kit.extrude([[-w, top], [-w, low + 0.03], [-w * 0.55, low], [w * 0.55, low], [w, low + 0.03], [w, top]], { depth: 0.008, bevel: 0 });
  const slope = Math.atan2(0.03, w * 0.45) / RAD, len = Math.hypot(0.03, w * 0.45);
  const box = kit.merge(
    ...[-1, 1].flatMap((s) => [kit.place(side(top - low - 0.028), { at: [s * w, (top + low + 0.028) / 2, 0.031] }), kit.place(side(len + 0.01), { at: [s * w * 0.775, low + 0.015, 0.031], rotate: [0, 0, s * (90 - slope) * -1] })]),
    kit.place(side(w * 1.1 + 0.008), { at: [0, low, 0.031], rotate: [0, 0, 90] }),
  );
  const knob = kit.place(kit.lathe([[0, -0.03], [0.007, -0.025], [0.0085, -0.018], [0.005, -0.01], [0.009, -0.006], [0.009, 0], [0, 0]], { segments: 10, bevel: 0, crease: 50 }), { at: [0, low - 0.006, 0.031] });
  return { wood: kit.merge(cast(kit, kit.place(ring, { at: [0, Y, 0] }), { wear: 0.9, axis: 2 }), cast(kit, box, { wear: 0.9 })), back, brass: kit.paint(kit.merge(kit.place(bezel, { at: [0, Y, 0] }), knob), { wear: 0.6 }) };
}

function dial(kit: Kit) {
  const window = ESCAPE.y + 0.012 - Y;
  const face = kit.place(kit.extrude({ outline: kit.circle(0.1435, 40), holes: [kit.circle(0.05, 24, [0, window])] }, { depth: 0.004, bevel: 0 }), { at: [0, Y, 0.05] });
  const marks = Array.from({ length: 12 }, (_, i) => i).filter((i) => i !== 6).map((i) => { const big = i % 3 === 0, l = big ? 0.03 : 0.016, a = (90 - i * 30) * RAD, q = 0.133 - l / 2; return kit.place(kit.bevelBox(l, big ? 0.012 : 0.007, 0.0016, { bevel: 0 }), { at: [Math.cos(a) * q, Y + Math.sin(a) * q, 0.0547], rotate: [0, 0, 90 - i * 30] }); });
  const rim = kit.place(turned(kit, [[0.0485, 0.0535], [0.054, 0.0535], [0.054, 0.0565], [0.0485, 0.0565]], 24), { at: [0, Y + window, 0] });
  // Schlüssellöcher zum Aufziehen
  const winders = kit.merge([-1, 1].map((s) => kit.place(turned(kit, [[0.0035, 0.053], [0.0085, 0.053], [0.0085, 0.056], [0.0035, 0.056]], 10), { at: [s * 0.062, Y - 0.032, 0] })));
  return { face, marks: kit.paint(kit.merge(marks), { tone: 0.35 }), brass: kit.paint(kit.merge(rim, winders), { wear: 0.5 }) };
}

/** Zeiger, zeigt in Ruhe nach oben. */
const hand = (kit: Kit, l: number, w: number, z: number) => kit.merge(kit.extrude([[-w * 0.35, -l * 0.2], [w * 0.35, -l * 0.2], [w * 0.5, l * 0.62], [w * 1.15, l * 0.68], [0, l], [-w * 1.15, l * 0.68], [-w * 0.5, l * 0.62]], { depth: 0.0022, bevel: 0 }), kit.extrude(kit.circle(w * 1.1, 12), { depth: 0.003, bevel: 0 })).translate(0, 0, z);

export default defineAsset({
  id: "uhr",
  budget: { triangles: 4000, size: [0.36, 0.562, 0.078], tolerance: 0.02 },
  build(kit) {
    kit.ambient({ growth: 0.04, distance: 0.12 });
    const { wood, back, brass } = housing(kit), d = dial(kit), [steel, bob] = pendulum(kit), turn = (deg: number, g: BufferGeometry): BufferGeometry => kit.place(kit.paint(g, { tone: 0.5 }), { rotate: [0, 0, deg] });
    const at = (y: number, z: number): V3 => [0, y, z];
    return kit.group(
      kit.mesh(wood, "holz-dunkel"), kit.mesh(kit.merge(back, kit.place(kit.extrude(kit.circle(0.14, 28), { depth: 0.008, bevel: 0 }), { at: [0, Y, 0] })), "tafel"), kit.mesh(kit.merge(brass, d.brass), "messing"),
      kit.mesh(kit.paint(d.face, { tone: 0.35 }), "tafel"), kit.mesh(d.marks, "papier"),
      kit.pivot("pendel", at(PENDULUM.y, 0.04), kit.mesh(steel, "nietenstahl"), kit.mesh(bob, "messing")),
      kit.pivot("hemmrad", at(ESCAPE.y, 0.04), kit.mesh(escapeWheel(kit), "messing")),
      kit.pivot("stunde", at(Y, 0.0575), kit.mesh(turn(HANDS.hour, hand(kit, 0.074, 0.011, 0)), "papier")),
      kit.pivot("minute", at(Y, 0.0575), kit.mesh(turn(HANDS.minute, kit.merge(hand(kit, 0.118, 0.0082, 0.0035), kit.place(turned(kit, [[0, 0], [0.0042, 0], [0.0042, 0.011], [0, 0.012]], 10), {}))), "papier")),
    );
  },
});
