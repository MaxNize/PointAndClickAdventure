// Rumpf, Arme und Beine des Putto. Er steht auf dem linken Bein, das rechte hat er im Eifer hinten angehoben, der ganze
// Kerl lehnt sich zur Lupe vor. Eigene Achsen: Füße bei y 0, Blick nach +Z, seine linke Seite ist +X. Meter.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import { lerp3, sculpt, type Lump } from "./still.ts";

/** Gelenke der Haltung. */
export const POSE = {
  shoulderL: [0.079, 0.408, 0.028], elbowL: [0.158, 0.381, 0.052], wristL: [0.198, 0.452, 0.086],
  shoulderR: [-0.079, 0.396, 0.014], elbowR: [-0.142, 0.322, 0.006], wristR: [-0.137, 0.243, 0.004],
  hipL: [0.043, 0.212, -0.008], kneeL: [0.05, 0.112, 0.016], ankleL: [0.046, 0.03, -0.004],
  hipR: [-0.043, 0.206, -0.012], kneeR: [-0.056, 0.112, 0.012], ankleR: [-0.062, 0.062, -0.078],
  neck: [0.012, 0.432, 0.03],
} satisfies Record<string, V3>;

export function puttoBody(kit: Kit): BufferGeometry {
  const { sdf } = kit, P = POSE, lumps: Lump[] = [
    // Rumpf: Kinderbauch vorn, Hohlkreuz, Brust geht mit der Lupe nach links
    { shape: sdf.egg([0, 0.222, -0.012], [0.08, 0.05, 0.062]) },
    { shape: sdf.egg([0.002, 0.284, 0.02], [0.084, 0.066, 0.078]), k: 0.03 },
    { shape: sdf.egg([0.006, 0.366, 0.014], [0.071, 0.06, 0.054], [6, 0, -4]), k: 0.034 },
    { shape: sdf.capsule([-0.05, 0.394, 0.012], [0.054, 0.404, 0.024], 0.031, 0.031), k: 0.03 },
    { shape: sdf.capsule([0.006, 0.4, 0.014], P.neck, 0.036, 0.034), k: 0.024 },
    // Brust und Schulterblätter
    { shape: sdf.egg([-0.033, 0.368, 0.054], [0.028, 0.021, 0.0155]), k: 0.014 }, { shape: sdf.egg([0.044, 0.373, 0.058], [0.028, 0.021, 0.0155]), k: 0.014 },
    { shape: sdf.egg([-0.04, 0.372, -0.034], [0.022, 0.034, 0.016]), k: 0.018 }, { shape: sdf.egg([0.048, 0.38, -0.03], [0.022, 0.034, 0.016]), k: 0.018 },
    // Po, bewusst rund: Man sieht ihn aus der Standardkamera
    { shape: sdf.egg([-0.041, 0.203, -0.048], [0.048, 0.047, 0.047]), k: 0.012 }, { shape: sdf.egg([0.043, 0.212, -0.046], [0.049, 0.048, 0.048]), k: 0.012 },
    { shape: sdf.limb([[0.001, 0.248, -0.098], [0.001, 0.205, -0.104], [0, 0.166, -0.084]], [0.006, 0.0125, 0.011]), k: 0.012, cut: true },
    // Rückgrat, Bauchnabel, Falten unter Bauch und Brust
    { shape: sdf.limb([[0.004, 0.385, -0.053], [0.001, 0.32, -0.06], [0, 0.27, -0.068]], [0.0065, 0.0085, 0.006]), k: 0.02, cut: true },
    { shape: sdf.ball([0.001, 0.272, 0.1015], 0.0085), k: 0.01, cut: true },
    { shape: sdf.limb([[-0.078, 0.236, 0.036], [-0.04, 0.217, 0.072], [0, 0.209, 0.081], [0.04, 0.219, 0.072], [0.078, 0.24, 0.036]], [0.003, 0.0045, 0.005, 0.0045, 0.003], 0.01), k: 0.008, cut: true },
  ];
  const leg = (hip: V3, knee: V3, ankle: V3) => lumps.push(
    // Speckringe: zwei Wülste je Schenkel, eine Falte über dem Knöchel
    { shape: sdf.limb([hip, lerp3(hip, knee, 0.42)], [0.0515, 0.0525], 0.02), k: 0.009 },
    { shape: sdf.limb([lerp3(hip, knee, 0.7), lerp3(hip, knee, 0.92)], [0.0435, 0.0385], 0.02), k: 0.0035 },
    { shape: sdf.ball([knee[0], knee[1], knee[2] + 0.009], 0.0325), k: 0.01 },
    { shape: sdf.limb([lerp3(knee, ankle, 0.26), lerp3(knee, ankle, 0.5), lerp3(knee, ankle, 0.76)], [0.0335, 0.036, 0.0275], 0.02), k: 0.0045 },
    { shape: sdf.ball(ankle, 0.0235), k: 0.003 },
  );
  leg(P.hipL, P.kneeL, P.ankleL);
  leg(P.hipR, P.kneeR, P.ankleR);
  const arm = (a: V3, b: V3, c: V3) => lumps.push(
    { shape: sdf.limb([a, lerp3(a, b, 0.5)], [0.035, 0.0355], 0.015), k: 0.014 },
    { shape: sdf.limb([lerp3(a, b, 0.8), b], [0.0305, 0.0285], 0.015), k: 0.003 },
    { shape: sdf.limb([lerp3(b, c, 0.24), lerp3(b, c, 0.56)], [0.031, 0.0295], 0.015), k: 0.005 },
    { shape: sdf.limb([lerp3(b, c, 0.86), c], [0.0215, 0.019], 0.01), k: 0.003 },
  );
  arm(P.shoulderL, P.elbowL, P.wristL);
  arm(P.shoulderR, P.elbowR, P.wristR);
  return sculpt(kit, [0, 0.25, 0], lumps, { cell: 0.0078, tolerance: 0.0014, min: 0.0075, max: 0.026 });
}

/** Fuß mit Zehen. `heel` und `toe` geben Lage und Neigung, die Sohle liegt um `sole` darunter. */
function foot(kit: Kit, ankle: V3, heel: V3, ball: V3, side: 1 | -1, curl: number): BufferGeometry {
  const { sdf } = kit, dir: V3 = [ball[0] - heel[0], ball[1] - heel[1], ball[2] - heel[2]], l = Math.hypot(...dir), f = dir.map((v) => v / l) as [number, number, number];
  const right: V3 = [f[2], 0, -f[0]], lumps: Lump[] = [
    { shape: sdf.capsule(ankle, lerp3(heel, ball, 0.2), 0.021, 0.0225) },
    { shape: sdf.ball(heel, 0.0225), k: 0.012 },
    { shape: sdf.capsule(lerp3(heel, ball, 0.35), ball, 0.02, 0.0195), k: 0.016 },
    { shape: sdf.capsule([ball[0] + right[0] * 0.012, ball[1], ball[2] + right[2] * 0.012], [ball[0] - right[0] * 0.012, ball[1], ball[2] - right[2] * 0.012], 0.0165), k: 0.012 },
  ];
  // Große Zehe innen, nach außen kleiner
  [0.0095, 0.0072, 0.0068, 0.0062, 0.0056].forEach((r, i) => {
    const across = -side * (0.0205 - i * 0.0114), out = 0.0225 - i * i * 0.0011;
    const root: V3 = [ball[0] + right[0] * across + f[0] * 0.0125, ball[1] - 0.003 + f[1] * 0.0125, ball[2] + right[2] * across + f[2] * 0.0125];
    lumps.push({ shape: sdf.capsule(root, [root[0] + f[0] * out, root[1] + f[1] * out * (1 - curl) - 0.0035 + curl * 0.004, root[2] + f[2] * out], r * 0.92, r * 1.08), k: 0.0012 });
  });
  return sculpt(kit, ankle, lumps, { cell: 0.0036, tolerance: 0.0008, min: 0.0042, max: 0.014 });
}

export function puttoFeet(kit: Kit): BufferGeometry[] {
  return [
    foot(kit, POSE.ankleL, [0.044, 0.0215, -0.014], [0.054, 0.0185, 0.03], 1, 0),
    // Das hintere Bein steht nur noch auf den Zehen, die Ferse zeigt nach oben
    foot(kit, POSE.ankleR, [-0.063, 0.062, -0.096], [-0.068, 0.0225, -0.062], -1, 1),
  ];
}

/** Feigenblatt, der Anstand eines Museums. */
export function figLeaf(kit: Kit): BufferGeometry {
  const half: [number, number][] = [[0.0025, 0.021], [0.011, 0.025], [0.02, 0.018], [0.0175, 0.0095], [0.0135, 0.0055], [0.021, 0.0045], [0.028, -0.004], [0.0235, -0.0115], [0.013, -0.0115], [0.0135, -0.0185], [0.0095, -0.031], [0, -0.041]];
  const leaf = kit.deform(kit.extrude({ outline: [...half, ...half.slice(0, -1).reverse().map(([x, y]): [number, number] => [-x, y])] }, { depth: 0.006, bevel: 0.002, segments: 1, rim: 0.006, center: true }), (p) => { p.z += 0.004 - Math.abs(p.x) * 0.32 - p.y * p.y * 6; });
  return kit.place(leaf, { at: [0.001, 0.193, 0.068], rotate: [24, 0, 0] });
}
