// Der Scheinwerfer selbst: Bügel (dreht), Kopf (kippt), Stufenlinse, Torblenden. Der Lichtstrahl läuft im Kopf entlang +Z.
import { CatmullRomCurve3, Vector3, type BufferGeometry, type Object3D } from "three";
import type { Kit, V2, V3 } from "../kit/index.ts";

/** Drehpunkt des Bügels unter der Traverse und Kippachse des Kopfs, im Asset. */
export const PAN: V3 = [0, 4.79, 0], TILT = 0.33;
/** Anschlussdose am Haken, steht still. */
export const BOX: V3 = [0.058, 4.822, -0.012];
/** Ziel in Ruhe: Brusthöhe von Kolbens Platz im Stück (Raum 760, 420, Podest 0,95 m), im Asset. */
export const TARGET: V3 = [3.8 - 7.45, 1.8, 2.1 - 3.2];
const flat = Math.hypot(TARGET[0], TARGET[2]);
export const AIM = { yaw: Math.atan2(TARGET[0], TARGET[2]), pitch: Math.atan2(PAN[1] - TILT - TARGET[1], flat) } as const;
const HALF = { w: 0.15, h: 0.165 }, FRONT = 0.2, FRAME = 0.17;

/** Lackiertes Blech: Fläche ruhig, nur die gebrochenen Kanten sind blank gestoßen. Vor dem Platzieren malen. */
export function sheet(kit: Kit, g: BufferGeometry, edge = 0.55): BufferGeometry {
  const painted = kit.paint(kit.paint(g, { wear: 0.08 }), { wear: edge, where: (_, n) => (Math.max(Math.abs(n[0]), Math.abs(n[1]), Math.abs(n[2])) < 0.96 ? 1 : 0) });
  painted.userData.painted = true;
  return painted;
}

/** Geschweißtes Blech mit gerundeten Kanten, oben fünf Kühlrippen, durch deren Schlitze bei Betrieb Licht dringt. */
function housing(kit: Kit, tag: string): Object3D[] {
  const shell = kit.extrude(kit.rect(HALF.w * 2, HALF.h * 2, 0.045, 3), { depth: 0.3, bevel: 0.008, segments: 2, rim: 0 }), z0 = -0.2;
  const fins: BufferGeometry[] = [], leaks: BufferGeometry[] = [], slits: BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    const z = z0 + 0.052 + i * 0.05;
    fins.push(kit.place(sheet(kit, kit.extrude([[-0.118, 0], [0.118, 0], [0.118, 0.018], [0.09, 0.052], [-0.09, 0.052], [-0.118, 0.018]], { depth: 0.006, bevel: 0.0015, segments: 1, rim: 0 })), { at: [0, HALF.h - 0.004, z] }));
    if (i < 4) leaks.push(kit.place(kit.bevelBox(0.17, 0.004, 0.02, { bevel: 0 }), { at: [0, HALF.h + 0.003, z + 0.028] }));
  }
  for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
    const at: V3 = [side * (HALF.w + 0.001), 0.085 - i * 0.032, -0.115];
    leaks.push(kit.place(kit.bevelBox(0.003, 0.006, 0.075, { bevel: 0 }), { at: [at[0] - side * 0.0005, at[1] - 0.004, at[2]] }));
    // Kiemen über den Schlitzen
    slits.push(kit.place(sheet(kit, kit.extrude([[0, 0], [0.016, -0.014], [0.0145, -0.0165], [-0.002, -0.003]], { depth: 0.086, bevel: 0, rim: 0, center: true }), 0), { at: [at[0] - side * 0.001, at[1] + 0.011, at[2]], rotate: [0, side > 0 ? 0 : 180, 0] }));
  }
  const cap = kit.place(sheet(kit, kit.extrude(kit.rect(0.25, 0.28, 0.05, 3), { depth: 0.024, bevel: 0.006, segments: 1, rim: 0 })), { at: [0, 0, z0 - 0.02] });
  const seam: V3[] = [-0.11, 0, 0.11].flatMap((y): V3[] => [[HALF.w + 0.001, y, z0 + 0.018], [HALF.w + 0.001, y, z0 + 0.283]]);
  return [
    kit.mesh(kit.place(shell, { at: [0, 0, z0] }), "gusseisen"), kit.mesh(cap, "gusseisen"), kit.mesh(kit.merge(...fins, ...slits), "gusseisen"),
    kit.mesh(kit.merge(kit.rivets(seam, { radius: 0.006, up: [1, 0, 0] }), kit.rivets(seam.map(([x, y, z]): V3 => [-x, y, z]), { radius: 0.006, up: [-1, 0, 0] })), "kupfer"),
    kit.part(`${tag}linse-streulicht`, kit.mesh(kit.merge(...leaks), "leuchten-gold", { castShadow: false })),
    // Griff hinten, damit man ihn einrichten kann, ohne sich zu verbrennen
    kit.mesh(kit.tube([[-0.07, 0.02, z0 - 0.018], [-0.07, 0.02, z0 - 0.07], [0.07, 0.02, z0 - 0.07], [0.07, 0.02, z0 - 0.018]], 0.0085, { bend: 0.022, bendSegments: 4, radial: 8 }), "holz-dunkel"),
    kit.mesh(kit.place(kit.lathe([[0, 0], [0.026, 0], [0.028, 0.012], [0.02, 0.022], [0, 0.023]], { segments: 14 }), { at: [0, -0.085, z0 - 0.02], up: [0, 0, -1] }), "messing"),
  ];
}

/** Tubus mit Kupferring, Glühscheibe und Stufenlinse. */
function lens(kit: Kit, tag: string): Object3D[] {
  const barrel = kit.lathe([[0.128, 0], [0.142, 0], [0.142, 0.09], [0.15, 0.094], [0.15, 0.112], [0.128, 0.112]], { segments: 26, bevel: 0 });
  const steps: V2[] = [[0, -0.004], [0.127, -0.004], [0.127, 0.004]];
  for (let i = 5; i >= 1; i--) { const r = 0.024 * i; steps.push([r + 0.0035, 0.014], [r, 0.005 + 0.0008 * i]); }
  steps.push([0.012, 0.016], [0, 0.018]);
  return [
    kit.mesh(kit.place(barrel, { at: [0, 0, FRONT - 0.105], up: [0, 0, 1] }), "gusseisen"),
    kit.mesh(kit.place(kit.lathe([[0.124, 0], [0.153, 0], [0.153, 0.01], [0.124, 0.01]], { segments: 28, bevel: 0.0025 }), { at: [0, 0, FRONT + 0.006], up: [0, 0, 1] }), "kupfer"),
    kit.part(`${tag}linse`, kit.mesh(kit.place(kit.lathe([[0, 0], [0.126, 0], [0.126, 0.004], [0, 0.012]], { segments: 28, bevel: 0 }), { at: [0, 0, FRONT - 0.04], up: [0, 0, 1] }), "leuchten-mond", { castShadow: false })),
    kit.mesh(kit.place(kit.lathe(steps, { segments: 28, bevel: 0 }), { at: [0, 0, FRONT - 0.016], up: [0, 0, 1] }), "glas", { castShadow: false }),
  ];
}

/** Rahmen für Farbfilter mit vier Torblenden, oben und unten breit, seitlich schmal und weit offen. */
function barnDoors(kit: Kit): Object3D[] {
  const frame = sheet(kit, kit.extrude({ outline: kit.rect(FRAME * 2, FRAME * 2, 0.012, 2), holes: [kit.circle(0.13, 28)] }, { depth: 0.012, bevel: 0.0015, segments: 1, rim: 0 })), sheets: BufferGeometry[] = [], pins: BufferGeometry[] = [];
  const leaves: [turn: number, open: number, wide: number, tip: number, long: number][] = [[0, 34, 0.3, 0.38, 0.17], [180, 30, 0.3, 0.38, 0.17], [90, 40, 0.27, 0.2, 0.15], [270, 44, 0.27, 0.2, 0.15]];
  for (const [turn, open, wide, tip, long] of leaves) {
    const leaf = sheet(kit, kit.extrude([[-wide / 2, 0], [wide / 2, 0], [tip / 2, long], [0, long + 0.004], [-tip / 2, long]], { depth: 0.003, bevel: 0.0008, segments: 1, rim: 0, center: true }));
    // Erst nach vorn klappen, dann an die Kante drehen
    const folded = kit.place(leaf, { rotate: [90 - open, 0, 0] }), edge = kit.place(folded, { at: [0, FRAME - 0.004, FRONT + 0.03] }), hinge = kit.place(kit.tube([[-wide / 2 + 0.02, 0, 0], [wide / 2 - 0.02, 0, 0]], 0.0055, { radial: 6 }), { at: [0, FRAME - 0.004, FRONT + 0.03] });
    sheets.push(kit.place(edge, { rotate: [0, 0, turn] })); pins.push(kit.place(hinge, { rotate: [0, 0, turn] }));
  }
  return [kit.mesh(kit.place(frame, { at: [0, 0, FRONT + 0.016] }), "gusseisen"), kit.mesh(kit.merge(...sheets), "gusseisen"), kit.mesh(kit.merge(...pins), "messing")];
}

/** Kopf ohne Bügel, Strahl entlang +Z. `tag` steht vor den Namen der leuchtenden Teile, für den Strahler im Saal. */
export const headParts = (kit: Kit, tag = ""): Object3D[] => [...housing(kit, tag), ...lens(kit, tag), ...barnDoors(kit)];

/** Bügel aus Flacheisen mit zwei Knebeln, ohne Kopf. Oben sitzt der Drehzapfen. */
export function yoke(kit: Kit): Object3D[] {
  const arm = 0.187, side = 0.017, strap: V3[] = [[-arm, -TILT - 0.035, 0], [-arm, -0.03, 0], [arm, -0.03, 0], [arm, -TILT - 0.035, 0]];
  const wing: V2[] = [[-0.036, -0.009], [0.036, -0.009], [0.041, 0.004], [0.034, 0.011], [0.013, 0.006], [-0.013, 0.006], [-0.034, 0.011], [-0.041, 0.004]];
  const knob = (s: number) => [
    kit.mesh(kit.place(kit.lathe([[0, 0], [0.024, 0], [0.024, 0.005], [0.013, 0.008], [0.013, 0.026], [0, 0.028]], { segments: 14, bevel: 0.001 }), { at: [s * (arm + 0.004), -TILT, 0], up: [s, 0, 0] }), "messing"),
    kit.mesh(kit.place(kit.extrude(wing, { depth: 0.01, bevel: 0.002, segments: 1, rim: 0, center: true }), { at: [s * (arm + 0.024), -TILT, 0], rotate: [0, s * 90, s * 28] }), "messing"),
    kit.mesh(kit.place(kit.lathe([[0, 0], [0.03, 0], [0.03, 0.034], [0, 0.034]], { segments: 14 }), { at: [s * (HALF.w - 0.002), -TILT, 0], up: [s, 0, 0] }), "gusseisen"),
  ];
  return [
    kit.mesh(kit.tube(strap, side, { bend: 0.03, bendSegments: 4, profile: kit.rect(0.034, 0.007), normal: [-1, 0, 0] }), "gusseisen"),
    kit.mesh(kit.place(kit.lathe([[0, -0.052], [0.013, -0.052], [0.013, -0.036], [0.028, -0.034], [0.028, -0.026], [0.012, -0.024], [0.012, 0.03], [0, 0.03]], { segments: 14, bevel: 0.001 }), {}), "stahl-blank"),
    ...knob(-1), ...knob(1),
  ];
}

/** Der drehbare Scheinwerfer an der Traverse. */
export function lamp(kit: Kit): Object3D {
  const head = kit.pivot("scheinwerfer-kopf", [0, -TILT, 0], ...headParts(kit), kit.marker("light", "spot", [0, 0, FRONT + 0.03], [0, 0, 1]), kit.marker("emit", "spot", [0, 0, FRONT + 0.2], [0, 0, 1]));
  head.rotation.x = AIM.pitch;
  const from = new Vector3(BOX[0] - PAN[0], BOX[1] - PAN[1] - 0.02, BOX[2] - PAN[2]).applyAxisAngle(new Vector3(0, 1, 0), -AIM.yaw);
  const tail = new CatmullRomCurve3([from, new Vector3(from.x * 1.6 + 0.05, -0.05, from.z * 1.5), new Vector3(0.245, -0.09, -0.06), new Vector3(0.262, -0.18, -0.066), new Vector3(0.226, -0.262, -0.055), new Vector3(0.146, -0.275, -0.05)]).getPoints(16).map((v): V3 => [v.x, v.y, v.z]);
  const pan = kit.pivot("scheinwerfer-buegel", PAN,
    ...yoke(kit),
    // Kurze Schlaufe aus der stehenden Dose in den Kopf, beide Enden nah an den Achsen
    kit.mesh(kit.tube(tail, 0.0075, { radial: 7 }), "gummi"),
    head,
  );
  pan.rotation.y = AIM.yaw;
  return pan;
}
