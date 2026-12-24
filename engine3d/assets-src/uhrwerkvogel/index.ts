// Uhrwerkvogel auf der Werkbank: halb fertig, die rechte Flanke offen, der rechte Flügel liegt daneben. Im Finale fliegt eine
// zweite Kopie durch die Rotunde. Knoten: `pivot:flug` (alles, was fliegt, Mitte des Rumpfs), darin `part:fluegel-sitzend`;
// auf der Bank bleiben `part:staender` und `part:fluegel-liegend`. Schalter und Clips: world3d/werkstatt/vogel.json.
import type { Object3D } from "three";
import { defineAsset } from "../kit/index.ts";
import type { Kit } from "../kit/index.ts";
import { body, joint, stand } from "./body.ts";
import { flight, twitch, wings } from "./clips.ts";
import { wing } from "./feathers.ts";
import { ARM, BODY_Y, JOINT, PERCHED } from "./layout.ts";

const RAD = Math.PI / 180, SIDES = { l: -1, r: 1 } as const;

function mounted(kit: Kit, side: "l" | "r"): Object3D {
  const s = SIDES[side], { arm, hand } = wing(kit, s), [x, y, z] = JOINT.wing;
  return joint(`fluegel-${side}`, [x, y, z * s], ...arm, joint(`hand-${side}`, [0, 0, ARM * s], ...hand));
}

/** Der zweite Flügel, fast ausgestreckt auf der Bank, Unterseite nach oben gekippt. Dazu der Achsstift und eine Schraube. */
function spare(kit: Kit): Object3D {
  const { arm, hand } = wing(kit, 1), tip = kit.group(...hand), whole = kit.group(...arm, tip);
  tip.position.set(0, 0, ARM);
  tip.rotation.set(3 * RAD, -16 * RAD, 0);
  whole.position.set(-0.03, 0.0125, 0.086);
  whole.rotation.set(-1.5 * RAD, 97 * RAD, 3 * RAD, "YXZ");
  const screw = kit.merge(kit.place(kit.head({ radius: 0.0048, style: "flat", segments: 8 }), { at: [0, 0.0085, 0] }), kit.lathe([[0, 0], [0.0014, 0], [0.0021, 0.002], [0.0021, 0.009], [0, 0.009]], { segments: 8, bevel: 0 }));
  return kit.part("fluegel-liegend", whole,
    kit.mesh(kit.paint(kit.merge(kit.place(screw, { at: [-0.039, 0.0046, 0.137], rotate: [96, 0, -50] }), kit.place(kit.lathe([[0, 0], [0.0029, 0], [0.0029, 0.031], [0.0045, 0.0315], [0.0045, 0.034], [0, 0.034]], { segments: 10, bevel: 0 }), { at: [-0.082, 0.0046, 0.104], rotate: [90, 0, 62] })), { wear: 0.9 }), "stahl-blank"));
}

export default defineAsset({
  id: "uhrwerkvogel",
  budget: { triangles: 18000, size: [0.48, 0.4, 0.34], tolerance: 0.03 },
  build(kit) {
    kit.ambient({ growth: 0, distance: 0.06 });
    const bird = joint("vogel", [0, 0, 0], ...body(kit), mounted(kit, "l"), kit.part("fluegel-sitzend", mounted(kit, "r")));
    for (const [name, [x, y, z]] of Object.entries(wings(PERCHED.lift, PERCHED.sweep, PERCHED.hand))) bird.getObjectByName(name)!.rotation.set(x * RAD, y * RAD, z * RAD);
    return kit.group(
      kit.pivot("flug", [0, BODY_Y, 0], bird, kit.marker("anchor", "vogel-blick", [0.1, 0.08, 0])),
      kit.part("staender", ...stand(kit)), spare(kit),
    );
  },
  clips: (root) => [twitch(root), flight(root)],
});
