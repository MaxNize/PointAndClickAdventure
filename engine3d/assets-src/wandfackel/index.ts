// Eine Fackel an der Wand, wie die Wachen sie nachts aufhängen (Kapitel 3): Schild, Arm und Korb mit Glut aus `fackeln`, dazu eine Flamme aus drei
// Zungen, die ein Clip flackern lässt. Hat ein Raum eine echte Flamme (`emit:wandfackel`), schaltet er `part:wandfackel-flamme` ab.
// Ursprung: unten in der Mitte, die Wand berührt es bei z = 0.
import { AnimationClip, type BufferGeometry, QuaternionKeyframeTrack, Quaternion, Vector3, VectorKeyframeTrack } from "three";
import { torch } from "../fackeln/index.ts";
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { cast } from "../siegelpresse/parts.ts";

/** So tief liegt der Fuß des Griffs in `fackeln`, und so weit steht der Korb vor der Wand */
const FOOT = 1.868, BOWL = 0.15;
const COALS: V3 = [0, 2.3 - FOOT, BOWL];
/** Zungen: Ort im Korb, Höhe, Dicke, Drehung, Farbe. Die gelbe steht innen vorn, die beiden anderen fassen sie ein. */
const TONGUES = [
  { name: "zunge-mitte", at: [0.004, 0, 0.012], high: 0.25, wide: 0.041, turn: 20, glow: "leuchten-flamme" },
  { name: "zunge-links", at: [-0.03, -0.004, -0.012], high: 0.19, wide: 0.036, turn: 140, glow: "leuchten-glut" },
  { name: "zunge-rechts", at: [0.033, -0.006, -0.006], high: 0.15, wide: 0.033, turn: 260, glow: "leuchten-glut" },
] as const;

/** Zunge aus einem Drehkörper, nach oben immer stärker verweht */
function tongue(kit: Kit, { high, wide, turn }: (typeof TONGUES)[number]): BufferGeometry {
  const profile = [[0, 0], [0.62, 0.05], [0.95, 0.16], [1, 0.27], [0.84, 0.42], [0.58, 0.58], [0.34, 0.74], [0.14, 0.89], [0, 1]].map(([r, y]): [number, number] => [r! * wide, y! * high]);
  const bent = kit.deform(kit.lathe(profile, { segments: 14, bevel: 0, crease: 80 }), (p) => {
    const t = p.y / high, a = Math.atan2(p.z, p.x), lick = 1 + 0.16 * Math.sin(a * 3 + t * 5) * t;
    p.x = p.x * lick + wide * 0.75 * t * t * Math.sin(t * 5.2); p.z = p.z * lick * 0.82 + wide * 0.4 * t * t * Math.cos(t * 4);
  });
  return kit.place(bent, { rotate: [0, turn, 0] });
}

/** Ruhiges Flackern über vier Sekunden: Jede Zunge wächst und neigt sich in ihrem eigenen Takt, das Ende trifft den Anfang */
function flicker(): AnimationClip {
  const count = 48, seconds = 4, times = Array.from({ length: count + 1 }, (_, i) => (i / count) * seconds), wave = (t: number, k: number, shift: number) => Math.sin((t / seconds) * Math.PI * 2 * k + shift);
  return new AnimationClip("flackern", seconds, TONGUES.flatMap(({ name }, i) => [
    new VectorKeyframeTrack(`${name}.scale`, times, times.flatMap((t) => { const up = 1 + 0.09 * wave(t, 3 + i, i) + 0.06 * wave(t, 7 - i, i * 2.1); return [1 + (1 - up) * 0.35, up, 1 + (1 - up) * 0.35]; })),
    new QuaternionKeyframeTrack(`${name}.quaternion`, times, times.flatMap((t) => new Quaternion().setFromAxisAngle(new Vector3(0.3, 0, 1).normalize(), 0.06 * wave(t, 2 + i, i * 1.7) + 0.03 * wave(t, 5, i)).toArray())),
  ]));
}

export default defineAsset({
  id: "wandfackel",
  budget: { triangles: 4000, size: [0.27, 0.68, 0.3], tolerance: 0.05 },
  build(kit) {
    kit.ambient({ growth: 0, distance: 0.12, ground: false, wall: true });
    const { iron, brass, coals } = torch(kit, "wand"), down = (g: BufferGeometry) => kit.place(g, { at: [0, -FOOT, 0] });
    // Über dem Korb ist das Eisen verrußt, am Griff blank
    const soot = (g: BufferGeometry) => kit.paint(cast(kit, g, { wear: 0.5, axis: 1, tone: 0.1 }), { dirt: 0.5, where: (p) => (p[1] - 2.24) * 6 });
    return kit.group(
      kit.part("wandfackel",
        ...iron.map((g) => kit.mesh(down(soot(g)), "gusseisen")), ...brass.map((g) => kit.mesh(down(kit.paint(kit.paintWear(g, { amount: 0.6 }), { dirt: 0.25 })), "messing")),
        ...coals.map((g) => kit.mesh(down(g), "leuchten-glut", { castShadow: false }))),
      kit.part("wandfackel-flamme", ...TONGUES.map((one) => {
        const node = kit.group(kit.mesh(tongue(kit, one), one.glow, { castShadow: false })); node.name = one.name;
        node.position.set(COALS[0] + one.at[0], COALS[1] + one.at[1], COALS[2] + one.at[2]);
        return node;
      })),
      kit.marker("emit", "wandfackel", [0, 2.318 - FOOT, BOWL], [0, 1, 0]), kit.marker("light", "wandfackel", [0, 2.5 - FOOT, BOWL + 0.05], [0, 0, 1]),
      kit.hotspot("hotspot-fackel", kit.place(kit.bevelBox(0.3, 0.74, 0.3, { bevel: 0 }), { at: [0, 0.36, 0.15] })),
    );
  },
  clips: () => [flicker()],
});
