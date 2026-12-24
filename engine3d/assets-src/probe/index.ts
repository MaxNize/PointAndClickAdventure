// Probe-Asset: ein Absperrventil mit Manometer auf einem Holzsockel. Zeigt jede Fähigkeit des Kits einmal und dient als
// Vorlage. Kein Teil des Spiels.
import { AnimationClip, Group, QuaternionKeyframeTrack, Quaternion, Vector3 } from "three";
import { defineAsset, type Kit, type V2, type V3 } from "../kit/index.ts";

/** Handrad in der XY-Ebene, Achse Z. */
function handwheel(kit: Kit) {
  const rim = kit.place(kit.lathe([[0.098, -0.011], [0.122, -0.011], [0.122, 0.011], [0.098, 0.011]], { segments: 56, bevel: 0.008, bevelSegments: 4 }), { rotate: [90, 0, 0] });
  const spokes = Array.from({ length: 5 }, (_, i) => {
    const a = (i / 5) * Math.PI * 2, d: V2 = [Math.cos(a), Math.sin(a)];
    return kit.tube([[d[0] * 0.012, d[1] * 0.012, 0.012], [d[0] * 0.055, d[1] * 0.055, 0.006], [d[0] * 0.105, d[1] * 0.105, 0]], 0.0085, { bend: 0.04, radial: 10, taper: (t) => 1.15 - 0.3 * t });
  });
  const hub = kit.place(kit.lathe([[0, -0.012], [0.024, -0.012], [0.024, 0.016], [0.015, 0.024], [0, 0.024]], { segments: 28 }), { rotate: [90, 0, 0] });
  // Griffstellen blank: der ganze Kranz außen
  return kit.paint(kit.paintWear(kit.merge(rim, ...spokes, hub), { amount: 0.8 }), { wear: 0.75, where: (p) => (Math.hypot(p[0], p[1]) > 0.117 ? kit.noise(p[0] * 30, p[1] * 30, 0) : 0) });
}

export default defineAsset({
  id: "probe",
  budget: { triangles: 26000, size: [0.6, 0.67, 0.32] },
  build(kit) {
    const body: V2[] = [[0, 0.1], [0.115, 0.1], [0.115, 0.122], [0.062, 0.13], [0.05, 0.17], [0.072, 0.205], [0.092, 0.25], [0.088, 0.3], [0.06, 0.335], [0.05, 0.36], [0.075, 0.37], [0.075, 0.39], [0.036, 0.4], [0.03, 0.44], [0, 0.44]];
    const flangeBolts: V3[] = kit.ring(0.094, 8, { axis: "y", center: [0, 0.122, 0] });
    const plate = kit.csg.cut(kit.bevelBox(0.34, 0.03, 0.3, { bevel: 0.005 }), kit.row([-0.14, 0, 0], [0.14, 0, 0], { count: 2 }).map((p) => kit.place(kit.extrude(kit.rect(0.022, 0.16, 0.01), { depth: 0.1, bevel: 0, center: true }), { at: p, rotate: [90, 0, 0] })));
    const sign = kit.place(kit.text7("PROBE 7", { height: 0.024, depth: 0.004 }), { at: [0, 0.043, 0.161] });

    const pointer = new Group();
    pointer.name = "zeiger";
    pointer.position.set(0, 0.6, 0.032);
    pointer.add(kit.mesh(kit.extrude([[-0.0035, -0.014], [0.0035, -0.014], [0.0012, 0.04], [-0.0012, 0.04]], { depth: 0.0016, bevel: 0.0004, rim: 0 }), "lack-rot"));
    const { link, places } = kit.chainLinks({ path: [[-0.235, 0.43, 0.05], [-0.22, 0.3, 0.07], [-0.17, 0.22, 0.09], [-0.1, 0.2, 0.09]], length: 0.028 });
    const gauge = kit.place(kit.lathe([[0, -0.026], [0.062, -0.026], [0.066, 0.02], [0.058, 0.028], [0.054, 0.028], [0.054, 0.006], [0, 0.006]], { segments: 48 }), { at: [0, 0.6, 0.02], rotate: [90, 0, 0] });

    return kit.group(
      ...[-0.1, 0, 0.1].map((z) => kit.mesh(kit.place(kit.board(0.6, 0.045, 0.098, { bevel: 0.004 }), { at: [0, 0.0225, z] }), "holz")),
      kit.mesh(kit.place(plate, { at: [0, 0.06, 0] }), "nietenstahl"),
      kit.mesh(kit.merge(kit.place(kit.lathe(body, { segments: 56, bevel: 0.006, bevelSegments: 3 }), { at: [0, -0.025, 0] })), "gusseisen"),
      kit.mesh(kit.rivets(flangeBolts.map((p) => [p[0], 0.098, p[2]]), { radius: 0.009, style: "hex", up: [0, 1, 0] }), "stahl-blank"),
      kit.mesh(kit.rivets([[-0.155, 0.075, 0.13], [0.155, 0.075, 0.13], [-0.155, 0.075, -0.13], [0.155, 0.075, -0.13]], { radius: 0.01, up: [0, 1, 0] }), "messing"),
      kit.mesh(sign, "messing"),
      kit.mesh(kit.tube([[0.06, 0.24, 0], [0.24, 0.24, 0], [0.24, 0.048, 0]], 0.021, { bend: 0.05, radial: 20 }), "kupfer"),
      kit.mesh(kit.merge(...[[0.095, 0.24, 90], [0.24, 0.06, 0]].map(([x, y, turn]) => kit.place(kit.lathe([[0, -0.012], [0.036, -0.012], [0.036, 0.012], [0, 0.012]], { segments: 32 }), { at: [x, y, 0], rotate: [0, 0, turn] }))), "messing"),
      kit.mesh(kit.tube([[-0.05, 0.24, 0], [-0.235, 0.24, 0], [-0.235, 0.44, 0.045]], 0.013, { bend: 0.05 }), "eisen-matt"),
      kit.mesh(kit.tube([[0, 0.4, 0], [0, 0.55, 0]], 0.012, { radial: 16 }), "messing"),
      kit.mesh(gauge, "messing"),
      kit.mesh(kit.place(kit.lathe([[0, 0], [0.054, 0], [0.054, 0.002], [0, 0.002]], { segments: 40, bevel: 0.0005 }), { at: [0, 0.6, 0.025], rotate: [90, 0, 0] }), "papier"),
      kit.mesh(kit.place(kit.lathe([[0, 0], [0.056, 0], [0.05, 0.007], [0, 0.011]], { segments: 40 }), { at: [0, 0.6, 0.041], rotate: [90, 0, 0] }), "glas", { castShadow: false }),
      kit.instances(link, "stahl-blank", places),
      kit.pivot("handrad", [0, 0.33, 0.13], kit.mesh(handwheel(kit), "lack-rot")),
      kit.mesh(kit.tube([[0, 0.33, 0.05], [0, 0.33, 0.15]], 0.01), "stahl-blank"),
      kit.part("lampe", kit.mesh(kit.place(kit.lathe([[0, 0], [0.016, 0], [0.018, 0.02], [0.01, 0.036], [0, 0.04]], { segments: 24 }), { at: [0.13, 0.075, 0.09] }), "leuchten-gruen", { castShadow: false })),
      pointer,
      kit.marker("emit", "dampf", [0.24, 0.27, 0], [0, 1, 0]), kit.marker("light", "lampe", [0.13, 0.12, 0.09]), kit.marker("anchor", "griff", [0.11, 0.33, 0.14]),
      kit.hotspot("probe", kit.place(kit.bevelBox(0.68, 0.74, 0.46, { bevel: 0 }), { at: [0, 0.37, 0] })),
    );
  },
  clips: () => {
    const turn = (deg: number) => new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), (deg * Math.PI) / 180).toArray();
    return [new AnimationClip("zittern", 1.2, [new QuaternionKeyframeTrack("zeiger.quaternion", [0, 0.3, 0.6, 0.9, 1.2], [...turn(60), ...turn(-20), ...turn(-8), ...turn(-24), ...turn(60)])])];
  },
});
