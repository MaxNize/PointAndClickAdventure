// Das Rad selbst: Zahnkranz, sechs geschwungene Arme, Nabe. Es ist stolz, deshalb ist alles an ihm geputzt.
import { Vector3, type Object3D } from "three";
import type { Kit, V2, V3 } from "../kit/index.ts";
import { cast, turned } from "../siegelpresse/parts.ts";
import { AXIS, GEAR } from "./layout.ts";
import { bolts } from "./mount.ts";

const POLAR = (r: number, deg: number, z = 0): V3 => [Math.cos((deg * Math.PI) / 180) * r, Math.sin((deg * Math.PI) / 180) * r, z];

/** Arm wie im SVG: verlässt die Nabe schräg und biegt in den Kranz ein. Ovaler Querschnitt, zum Kranz hin schlanker. */
function arm(kit: Kit, deg: number) {
  const path = Array.from({ length: 6 }, (_, i): V3 => { const t = i / 5; return POLAR(0.115 + t * 0.222, deg - 11 + 20 * Math.sin(t * Math.PI * 0.62)); });
  const oval = kit.circle(1, 8).map(([x, y]): V2 => [x * 0.036, y * 0.017]);
  return kit.tube(path, 0, { profile: oval, normal: [0, 0, 1], taper: (t) => 1.12 - 0.62 * t + 0.42 * t * t });
}

export function gear(kit: Kit): Object3D {
  const w = GEAR.width / 2, toothed = kit.gear({ teeth: GEAR.teeth, module: GEAR.module, height: GEAR.height, flank: 2, width: GEAR.width, bore: GEAR.bore, bevel: 0.005 });
  const root = 0.37;
  // Kopf und Flanken blank vom Laufen, die Stirnseiten nur an den Kanten
  cast(kit, toothed, { wear: 0.85, axis: 2, rubbed: ([x, y], n) => (Math.abs(n[2]) < 0.3 && Math.hypot(x, y) > root + 0.02 ? 0.42 : 0) });
  // Kranz innen verdickt, auf ihm läuft vorn und hinten eine schmale Zierleiste
  const bead = turned(kit, [[0.318, -w - 0.003], [0.336, -w - 0.007], [0.348, -w + 0.002], [0.348, w - 0.002], [0.336, w + 0.007], [0.318, w + 0.003], [0.31, 0]], 50);
  const hub = turned(kit, [[0.03, -w - 0.006], [0.112, -w - 0.006], [0.132, -0.018], [0.132, 0.018], [0.12, w - 0.002], [0.112, w + 0.006], [0.082, w + 0.006], [0.078, w - 0.002], [0.03, w - 0.002]], 34);
  const plate = turned(kit, [[0, w - 0.004], [0.066, w - 0.004], [0.066, w + 0.007], [0.061, w + 0.012], [0.03, w + 0.014], [0.026, w + 0.022], [0.012, w + 0.023], [0, w + 0.018]], 26);
  const holes = Array.from({ length: 6 }, (_, i) => POLAR(0.3585, 30 + i * 60, w));
  const g = kit.part("zahnrad-wand",
    kit.mesh(toothed, "gusseisen"),
    kit.mesh(cast(kit, bead, { wear: 0.9, axis: 2, tone: 0.1 }), "gusseisen"),
    kit.mesh(cast(kit, kit.merge(...[0, 1, 2, 3, 4, 5].map((i) => arm(kit, i * 60 + 12))), { wear: 0.28, tone: 0.06, rubbed: (_, n) => (n[2] > 0.92 ? 0.12 : 0) }), "gusseisen"),
    kit.mesh(cast(kit, hub, { wear: 0.55, axis: 2 }), "gusseisen"),
    // Eingelegter Messingring vor den Zähnen, Kappe über dem Wellenende
    kit.mesh(kit.paint(turned(kit, [[0.3515, w - 0.003], [0.3655, w - 0.003], [0.3655, w + 0.0022], [0.3515, w + 0.0022]], 54), { wear: 0.75, dirt: 0.1 }), "messing"),
    kit.mesh(kit.paintWear(plate, { amount: 0.9 }), "messing"),
    kit.mesh(kit.rivets(holes.slice(1).map(([x, y]) => POLAR(Math.hypot(x, y) - 0.0245, (Math.atan2(y, x) * 180) / Math.PI, w + 0.0055)), { radius: 0.0095, segments: 6 }), "nietenstahl"),
    // Eine Schraube ist neu: Messing zwischen lauter alten
    kit.mesh(kit.rivets([POLAR(0.334, 30, w + 0.0055)], { radius: 0.0125, style: "flat" }), "messing"),
    kit.mesh(bolts(kit, Array.from({ length: 6 }, (_, i) => POLAR(0.0965, i * 60 + 42, w + 0.005)), 0.0095), "nietenstahl"),
  );
  g.position.copy(new Vector3(AXIS[0], AXIS[1], GEAR.z));
  return g;
}
