// Kessel auf dem Dreibein, neben dem Ofen das zweite Licht im Saal: unten Kohlenglut auf den Steinplatten, oben der blaue Sud.
// Er brodelt in dem Takt, den Vita beim Rühren hört (raetsel-r03-ruehren), in jeder der drei Runden in einem anderen.
// Knoten: `pivot:kesselinhalt` das Innere für `liquids`, `part:kesseltakt-1` bis `-3` die Blasen, `emit:kessel-feuer`, `emit:kessel-dampf`.
// Ursprung: Mitte der Standfläche.
import type { BufferGeometry, Object3D } from "three";
import { visible } from "../kit/hidden.ts";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { skin } from "./haut.ts";
import { LEVEL, paddle, pot, sign, tripod } from "./pot.ts";

const glow = <T extends Object3D>(o: T, value: number): T => { o.userData.glow = value; return o; };
/** Kohlenhaufen in einer flachen Eisenschale: innen glühend, außen verloschen */
function hearth(kit: Kit): Object3D[] {
  const random = kit.rng("kesselglut"), hot: BufferGeometry[] = [], cold: BufferGeometry[] = [], heap = (r: number) => 0.055 + 0.075 * Math.max(0, 1 - (r / 0.27) ** 2);
  const lump = (x: number, z: number, s: number, lift: number) => kit.place(kit.deform(kit.bevelBox(s * 2, s * 1.4, s * 1.7, { bevel: s * 0.4, segments: 1, rim: 0 }), (p) => { p.multiplyScalar(0.75 + 0.6 * kit.noise(p.x * 40 + x * 90, p.y * 40, p.z * 40 + z * 90)); }), { at: [x, heap(Math.hypot(x, z)) + lift, z], rotate: [random() * 90, random() * 180, random() * 90] });
  // Was im Haufen steckt, sieht niemand
  const sunk = (g: BufferGeometry) => visible(g, ([x, y, z]) => y > heap(Math.hypot(x, z)) - 0.012);
  for (let i = 0; i < 96; i++) {
    const a = random() * 2 * Math.PI, r = 0.285 * Math.sqrt(random()), dead = random() < 0.12 + (r / 0.285) ** 2 * 0.75;
    (dead ? cold : hot).push(sunk(lump(Math.cos(a) * r, Math.sin(a) * r, 0.018 + random() * 0.018, dead ? 0.006 : -0.004)));
  }
  const bed = kit.lathe([[0, 0.118], [0.1, 0.108], [0.2, 0.076], [0.27, 0.045], [0, 0.044]], { segments: 26, bevel: 0 });
  const tray = kit.lathe([[0, 0.012], [0.26, 0.012], [0.315, 0.05], [0.33, 0.052], [0.332, 0.062], [0.31, 0.062], [0.255, 0.026], [0, 0.024]], { segments: 40, bevel: 0.001 }), feet = [60, 180, 300].map((a) => kit.place(kit.lathe([[0, 0], [0.016, 0], [0.012, 0.016], [0, 0.016]], { segments: 8, bevel: 0 }), { at: [0.2 * Math.cos((a * Math.PI) / 180), 0, 0.2 * Math.sin((a * Math.PI) / 180)] }));
  const logs = [[-0.03, 24, 0.052], [0.07, -48, 0.045]].map(([x, turn, r], i) => { const g = kit.uv(kit.deform(kit.lathe([[0, -0.21], [r!, -0.21], [r! * 1.06, 0], [r! * 0.94, 0.2], [0, 0.21]], { segments: 11, bevel: 0 }), (p) => { const k = 1 + 0.22 * (kit.noise(p.x * 30, p.y * 9, p.z * 30) - 0.5); p.x *= k; p.z *= k; }), "grain", { along: "y" }); const p = kit.paint(kit.place(g, { at: [x!, 0.155 + i * 0.03, 0.02], rotate: [84, turn!, 0] }), { tone: -1, dirt: 0.5, wear: 0 }); p.userData.painted = true; return p; });
  const crust = kit.paint(kit.merge(cold), { tone: -1, dirt: 0.35 }); crust.userData.painted = true;
  return [kit.pivot("kesselglutbett", [0, 0, 0], glow(kit.mesh(bed, "leuchten-glut", { castShadow: false }), 1.1)), kit.pivot("kesselglut", [0, 0, 0], glow(kit.mesh(kit.merge(hot), "leuchten-glut", { castShadow: false }), 0.6)),
    kit.pivot("kesselkohle", [0, 0, 0], kit.mesh(crust, "stein", { castShadow: false })), kit.mesh(kit.merge([tray, ...feet].map((g) => kit.paint(g, { tone: -0.5, dirt: 0.6 }))), "gusseisen"), kit.mesh(kit.merge(logs), "holz-dunkel")];
}
/** Blasen je Runde des Rührens (K1-R03), jede an ihrem Ort, damit man sie zählen kann. Eine Blase ist eine Kuppel auf der Oberfläche:
 *  Der Raum hebt sie aus dem Sud, das Platzen ist der schnelle Weg zurück. Zu sehen ist immer nur `part:kesseltakt-<Runde>`. */
export const BUBBLES: readonly (readonly (readonly [x: number, z: number, r: number])[])[] = [
  [[-0.1, 0.09, 0.066], [0.09, -0.07, 0.075]], [[0, 0.02, 0.085]], [[-0.13, 0.05, 0.064], [0.03, -0.12, 0.072], [0.13, 0.06, 0.058]],
];
/** So tief reicht die Wand der Blase in den Sud. Ohne sie sah man beim Steigen unter die Kuppel */
export const SKIRT = 0.03;
const bubble = (kit: Kit, [x, z, r]: readonly [number, number, number], name: string): Object3D => {
  const dome = (s: number): V2[] => Array.from({ length: 9 }, (_, k): V2 => { const a = (Math.PI * k) / 16; return [Math.cos(a) * s, Math.sin(a) * s * 0.86]; }), small = kit.place(kit.lathe([[r * 0.38, -SKIRT], ...dome(r * 0.4)], { segments: 14, bevel: 0 }), { at: [r * 1.2, 0, r * 0.5] });
  return kit.pivot(`kesselblase-${name}`, [x, LEVEL, z], glow(kit.mesh(kit.merge(kit.lathe([[r * 0.95, -SKIRT], ...dome(r)], { segments: 22, bevel: 0 }), small), "leuchten-wasser", { castShadow: false }), 0.3));
};
/** Saum aus kleinen Blasen an der Wand, dichter auf der Seite, zu der der Sud beim Rühren drängt */
function fringe(kit: Kit): Object3D {
  const random = kit.rng("saum"), foam = Array.from({ length: 74 }, () => {
    const a = random() * 2 * Math.PI, thick = 0.4 + 0.6 * Math.max(0, Math.sin(a * 2 + 0.6)), r = 0.005 + 0.013 * random() ** 2 * (0.5 + thick), q = 0.296 - r - random() ** 2 * 0.07 * thick;
    return kit.place(kit.lathe([[0, -r * 0.3], [r, -r * 0.3], [r * 0.75, r * 0.55], [0, r * 0.9]], { segments: 9, bevel: 0, crease: 80 }), { at: [Math.cos(a) * q, LEVEL, Math.sin(a) * q] });
  });
  return kit.pivot("kesselsaum", [0, 0, 0], glow(kit.mesh(kit.merge(foam), "leuchten-eis", { castShadow: false }), 0.13));
}
/** Das ganze Innere bis unter den Rand. Wie hoch der Sud steht, sagt `fill` im Raum. */
function brew(kit: Kit): Object3D {
  const line = [[0.181, 0.494], [0.33, 0.633], [0.35, 0.8], [0.333, 0.88], [0.305, 0.945], [0.295, 0.99]] as const, pool = kit.lathe([[0, 0.466], ...line, [0, 0.99]], { segments: 56, bevel: 0, crease: 45 });
  pool.userData.painted = true;
  return kit.pivot("kesselinhalt", [0, 0, 0], glow(kit.mesh(pool, "leuchten-wasser", { castShadow: false }), 0.2));
}
/** Was man vom Sud sieht. Liegt fest knapp über der Flüssigkeit, der Füllstand ändert sich im Spiel nie. */
function surface(kit: Kit): Object3D[] {
  const { brew: blue, streaks } = skin(kit);
  return [kit.pivot("kesselhaut", [0, 0, 0], glow(kit.mesh(blue, "leuchten-wasser", { castShadow: false }), 0.25)), kit.pivot("kesselschlieren", [0, 0, 0], glow(kit.mesh(streaks, "leuchten-eis", { castShadow: false }), 0.2))];
}
const emit = (kit: Kit, name: string, at: V3) => kit.marker("emit", name, at, [0, 1, 0]);

export default defineAsset({
  id: "kessel-dreibein",
  budget: { triangles: 39000, size: [0.93, 1.33, 0.94], tolerance: 0.06 },
  build(kit) {
    kit.ambient({ distance: 0.24, growth: 0.04, ground: true, wall: false });
    return kit.group(
      ...pot(kit), kit.mesh(kit.merge(tripod(kit)), "gusseisen"), kit.mesh(paddle(kit), "holz"), ...hearth(kit), brew(kit), ...surface(kit), fringe(kit), ...BUBBLES.map((round, r) => kit.part(`kesseltakt-${r + 1}`, ...round.map((b, i) => bubble(kit, b, `${r + 1}-${i + 1}`)))),
      kit.part("schild-nicht", ...sign(kit, "schild-nicht", ["NICHT", "ANFASSEN"], -4)), kit.part("schild-schon", ...sign(kit, "schild-schon", ["HEUTE", "SCHON"], 5)), emit(kit, "kessel-feuer-2", [-0.09, 0.13, -0.05]),
      emit(kit, "kessel-feuer", [0.05, 0.15, 0.09]), emit(kit, "kessel-dampf", [0, LEVEL + 0.02, 0]),
      kit.hotspot("hotspot-kessel", kit.merge(kit.place(kit.bevelBox(0.8, 0.6, 0.8, { bevel: 0 }), { at: [0, 0.73, 0] }), kit.place(kit.bevelBox(0.7, 0.4, 0.7, { bevel: 0 }), { at: [0, 0.22, 0] }))),
    );
  },
});
