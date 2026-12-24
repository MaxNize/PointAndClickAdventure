// Das Werk. Oben: Scheibe am Riemen → Kegelräder → Königswelle. Unten: Kurbel → Schnecke → Teller mit fünf Taschen →
// Loch im Boden → Rutsche → Klappe → Schale.
import { AnimationClip, Group, Quaternion, QuaternionKeyframeTrack, Vector3, VectorKeyframeTrack, type BufferGeometry, type KeyframeTrack, type Object3D } from "three";
import type { Kit, V2, V3 } from "../kit/index.ts";
import { axle, cast, turned } from "../siegelpresse/parts.ts";
import { bolts, pulley } from "../wandzahnrad/mount.ts";
import { looseGear } from "./gears.ts";
import { AXIS_Z, BEVEL, CHUTE, DISC, GLOBE, halfAt, LOOSE, POCKETS, PULLEY, WHEEL_TEETH, WORM } from "./layout.ts";

/** Knoten ohne Präfix: Den bewegt der Clip. Sein `pivot:` darüber steht für world3d bereit. */
const turning = (name: string, ...children: Object3D[]) => { const g = new Group(); g.name = name; if (children.length) g.add(...children); return g; };
const steel = (kit: Kit, g: BufferGeometry) => kit.mesh(kit.paint(g, { wear: 1 }), "stahl-blank");
const brass = (kit: Kit, g: BufferGeometry, wear = 0.8) => { g.userData.painted = true; return kit.mesh(kit.paint(kit.paintWear(g, { amount: wear }), { tone: 0.15 }), "messing"); };

function upper(kit: Kit): Object3D[] {
  const { rotateA, rotateB } = kit.bevelPair(BEVEL, { axisA: [0, 0, -1], axisB: [0, -1, 0] }), [, y, z] = PULLEY.at, apex = AXIS_Z - z;
  const disc = pulley(kit, PULLEY.r, 0.058, 0.009, [[0.02, -0.029], [0.02, -0.006], [PULLEY.r * 0.82, -0.006]]);
  return [
    kit.pivot("riemenscheibe", PULLEY.at,
      kit.mesh(cast(kit, disc, { wear: 0.8, axis: 2, rubbed: ([a, b], n) => (Math.abs(n[2]) < 0.4 && Math.hypot(a, b) > PULLEY.r - 0.006 ? 0.5 : 0) }), "gusseisen"),
      kit.mesh(bolts(kit, kit.ring(0.03, 4, { center: [0, 0, 0.006] }), 0.0062, [0, 0, 1], 0.004), "messing"),
      steel(kit, turned(kit, [[0, 0.014 - z], [0.0085, 0.014 - z], [0.0085, apex - 0.034], [0, apex - 0.034]], 12)),
      brass(kit, kit.place(kit.bevelGear({ ...BEVEL, bore: 0.0085, face: 0.018, flank: 1, hub: [0.018, 0.008] }), { at: [0, 0, apex], rotate: rotateA })),
    ),
    axle(kit, "koenigsrad", [0, y, AXIS_Z], rotateB,
      brass(kit, kit.bevelGear({ teeth: BEVEL.mate, mate: BEVEL.teeth, module: BEVEL.module, pressure: BEVEL.pressure, bore: 0.0125, face: 0.018, flank: 1, hub: [0.026, 0.01] })),
      steel(kit, turned(kit, [[0, 0.018], [GLOBE.rod, 0.018], [GLOBE.rod, y - 1.34], [0, y - 1.34]], 14)),
      kit.mesh(kit.paintWear(turned(kit, [[0, 0.006], [0.015, 0.01], [0.019, 0.018], [0.019, 0.024], [0, 0.024]], 12)), "messing"),
    ),
  ];
}

const pocket = (i: number): V2 => { const a = Math.PI + (i / POCKETS) * 2 * Math.PI; return [Math.cos(a) * DISC.at, Math.sin(a) * DISC.at]; };
/** Taschen gegen den Lauf des Tellers gezählt: 4 kommt als Nächste über das Loch, 0 ist dort und deshalb leer. */
function lower(kit: Kit): Object3D[] {
  const pair = kit.wormPair(WORM, WHEEL_TEETH), wy = DISC.wheelY, lift = wy - DISC.y, wormAt: V3 = [0, wy, AXIS_Z + pair.distance], out = halfAt(wy);
  const plate = kit.place(kit.extrude({ outline: kit.circle(DISC.r, 32), holes: Array.from({ length: POCKETS }, (_, i) => kit.circle(DISC.pocketR, 13, pocket(i))) }, { depth: DISC.thick, bevel: 0.002, segments: 1, rim: 0, center: true }), { at: [0, 0, lift] });
  const gear = looseGear(kit), rest = lift + DISC.thick / 2 - LOOSE.width / 2;
  const filled = (i: number) => { const g = turning(i ? `tasche-${i}` : "tasche-leer", kit.mesh(kit.place(gear, { rotate: [0, 0, i * 23] }), "messing")); g.position.set(...pocket(i), rest); if (!i) g.scale.setScalar(0.001); return g; };
  const crank = 34, L = 0.132, at = (r: number): V2 => [Math.cos((crank * Math.PI) / 180) * r, Math.sin((crank * Math.PI) / 180) * r];
  const arm = kit.csg.hull([kit.place(kit.extrude(kit.circle(0.025, 20), { depth: 0.016, bevel: 0 }), { at: [0, 0, out + 0.046] }), kit.place(kit.extrude(kit.circle(0.0155, 16), { depth: 0.012, bevel: 0 }), { at: [...at(L), out + 0.05] })]);
  const grip = kit.place(turned(kit, [[0, 0], [0.0125, 0], [0.0125, 0.007], [0.0105, 0.01], [0.0155, 0.026], [0.0185, 0.046], [0.0175, 0.062], [0.011, 0.074], [0, 0.076]], 13), { at: [...at(L), out + 0.062] });
  const hold = kit.marker("anchor", "spender-kurbel", [...at(L), out + 0.1], [0, 0, 1]);
  const flapPlate = kit.extrude(kit.rect(0.124, 0.066, 0.01, 3), { depth: 0.0035, bevel: 0.001, segments: 1, rim: 0, center: true });
  const trough = kit.tube(CHUTE, 0, { bend: 0.05, bendSegments: 3, normal: [0, 1, 0], profile: [[-0.068, 0], [0.068, 0], [0.068, 0.024], [0.0655, 0.024], [0.0655, 0.0025], [-0.0655, 0.0025], [-0.0655, 0.024], [-0.068, 0.024]] });
  const boss = kit.place(turned(kit, [[0.0125, -0.012], [0.05, -0.012], [0.05, 0.006], [0.036, 0.011], [0.032, 0.036], [0.0125, 0.036]], 18), { at: [out, wy, wormAt[2]], rotate: [0, 90, 0] });
  return [
    axle(kit, "teller", [0, wy, AXIS_Z], [90, 0, 0], turning("teller-dreh",
      brass(kit, kit.place(kit.gear({ ...pair.wheel, width: 0.024, bore: 0.016, bevel: 0, flank: 2 }), { rotate: [0, 0, pair.turn] })),
      brass(kit, plate),
      kit.mesh(cast(kit, turned(kit, [[0.013, lift - 0.024], [0.03, lift - 0.024], [0.044, lift - 0.008], [0.044, lift], [0.024, lift + 0.012], [0.024, -0.016], [0.013, -0.016]], 24), { axis: 2, wear: 0.6 }), "gusseisen"),
      ...Array.from({ length: POCKETS }, (_, i) => filled(i)),
    )),
    axle(kit, "kurbel", wormAt, [90, 90, 0], turning("kurbel-dreh",
      steel(kit, kit.worm(WORM)),
      steel(kit, turned(kit, [[0, -0.075], [0.0125, -0.075], [0.0125, out + 0.066], [0, out + 0.066]], 14)),
      kit.mesh(kit.paint(cast(kit, arm, { wear: 0.9, axis: 2 }), { tone: 0.2 }), "messing"),
      kit.mesh(bolts(kit, [[0, 0, out + 0.061]], 0.013), "nietenstahl"),
      kit.mesh(kit.paint(grip, { wear: 0.7, where: ([, , q]) => (q > out + 0.075 ? 1 : 0.4) }), "kupfer"), hold,
    )),
    // Feststehender Boden unter dem Teller, unter der linken Tasche fehlt er
    kit.mesh(kit.paint(kit.place(kit.csg.cut(kit.extrude(kit.circle(0.187, 36), { depth: 0.005, bevel: 0 }), kit.place(kit.extrude(kit.circle(DISC.pocketR + 0.003, 22), { depth: 0.03, bevel: 0, center: true }), { at: [-DISC.at, 0, 0] })), { at: [0, DISC.y - DISC.thick / 2 - 0.007, AXIS_Z], rotate: [-90, 0, 0] }), { wear: 0.5 }), "stahl-blank"),
    kit.mesh(kit.paint(trough, { wear: 0.9, where: (_, n) => (n[1] > 0.6 ? 0.9 : 0.4) }), "messing"),
    kit.mesh(cast(kit, boss, { wear: 0.8, axis: 0 }), "gusseisen"),
    kit.mesh(bolts(kit, kit.ring(0.042, 3, { center: [out + 0.005, wy, wormAt[2]], axis: "x", start: 90 }), 0.0065, [1, 0, 0]), "nietenstahl"),
    // Lagerbock am freien Ende der Schnecke
    kit.mesh(cast(kit, kit.place(kit.bevelBox(0.018, 0.05, 0.036, { bevel: 0.003, rim: 0 }), { at: [-0.066, wy - 0.006, wormAt[2]] }), { wear: 0.5 }), "gusseisen"),
    kit.pivot("klappe", [0, 0.966, 0.4665], turning("klappe-dreh",
      brass(kit, kit.place(flapPlate, { at: [0, -0.034, 0.0075] }), 0.9),
      kit.mesh(kit.paint(kit.merge(...[-0.04, 0.04].map((x) => kit.place(kit.lathe([[0.0058, -0.013], [0.0085, -0.013], [0.0085, 0.013], [0.0058, 0.013]], { segments: 10, bevel: 0 }), { at: [x, 0, 0], rotate: [0, 0, 90] }))), { wear: 0.6 }), "messing"),
    )),
  ];
}
export const works = (kit: Kit): Object3D[] => [...upper(kit), ...lower(kit)];

export const DROP = 0.56, SECONDS = 1.7;
const ease = (t: number) => t * t * (3 - 2 * t), clamp = (v: number) => Math.min(1, Math.max(0, v));
/** Kurbelwinkel in Grad: acht Rasten bis zum Klonk bei 0,56 s, dann steht sie. Passt zum Klang `kurbel`. */
export const crankAt = (t: number): number => { const u = clamp(t / DROP) * 8, i = Math.floor(u); return ((i + ease(u - i) * 0.55 + (u - i) * 0.45) / 8) * 360; };
/** Volle Tasche: Die Sperre greift, die Kurbel schlägt an und federt zurück. */
export const jamAt = (t: number): number => 26 * (t < 0.12 ? ease(t / 0.12) : Math.exp(-(t - 0.12) * 7) * Math.cos((t - 0.12) * 26));

/** `kurbeln`: ein Umlauf, ein Rad fällt bei 0,56 s durch das Loch und ist im Clip dann weg. `klonk`: die Sperre greift. */
export function clips(): AnimationClip[] {
  const spin = (name: string, axis: V3, times: number[], deg: (t: number) => number): KeyframeTrack => new QuaternionKeyframeTrack(`${name}.quaternion`, times, times.flatMap((t) => new Quaternion().setFromAxisAngle(new Vector3(...axis), (deg(t) * Math.PI) / 180).toArray()));
  const steps = (to: number, n: number) => Array.from({ length: n + 1 }, (_, i) => (to * i) / n), wheel = WORM.starts / WHEEL_TEETH, z: V3 = [0, 0, 1];
  const run = [...steps(DROP, 32), SECONDS], flap = (t: number) => (t < 0.7 ? 0 : t < 0.84 ? -38 * ease((t - 0.7) / 0.14) : -38 * Math.exp(-(t - 0.84) * 6) * Math.cos((t - 0.84) * 17));
  const at = pocket(POCKETS - 1), depth = DISC.wheelY - DISC.y + DISC.thick / 2 - LOOSE.width / 2, scale = (name: string, times: number[], values: number[]) => new VectorKeyframeTrack(`${name}.scale`, times, values.flatMap((v) => [v, v, v]));
  const jam = [...steps(1, 40), 1.1];
  return [
    new AnimationClip("kurbeln", SECONDS, [
      spin("kurbel-dreh", z, run, crankAt), spin("teller-dreh", z, run, (t) => crankAt(t) * wheel),
      spin("klappe-dreh", [1, 0, 0], [0, 0.7, ...steps(SECONDS - 0.72, 30).map((t) => t + 0.72)], (t) => (t >= SECONDS ? 0 : flap(t))),
      new VectorKeyframeTrack(`tasche-${POCKETS - 1}.position`, [0, 0.47, 0.53, 0.56], [...at, depth, ...at, depth, ...at, depth + 0.02, ...at, depth + 0.06]),
      scale(`tasche-${POCKETS - 1}`, [0, 0.559, 0.5595, SECONDS], [1, 1, 0.001, 0.001]), scale("tasche-leer", [0, 0.3, 0.301, SECONDS], [0.001, 0.001, 1, 1]),
    ]),
    new AnimationClip("klonk", 1.1, [spin("kurbel-dreh", z, jam, (t) => (t > 1 ? 0 : jamAt(t))), spin("teller-dreh", z, jam, (t) => (t > 1 ? 0 : jamAt(t) * wheel))]),
  ];
}
