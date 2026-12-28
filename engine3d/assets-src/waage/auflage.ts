// Was auf den Schalen liegt. Links die Schuld: Gewichte, mit Schnur um einen Schuldschein gebunden. Rechts, was Vita auflegt, und was daraus wird.
import type { BufferGeometry, Object3D } from "three";
import { alchemiebuch } from "../alchemiebuch/form.ts";
import { haarspange } from "../haarspange/form.ts";
import { rng } from "../kit/paint.ts";
import type { V3 } from "../kit/solid.ts";
import type { MaterialName } from "../../src/materials/names.ts";
import type { Kit } from "../kit/types.ts";
import preis from "../pruefungspreis/index.ts";
import { wolltuch } from "../wolltuch/form.ts";
import { AXIS, HANG, SEAT } from "./masse.ts";

/** Drei gestempelte Gewichte übereinander, davor der Schein mit Siegel, zweimal umschnürt */
export function schuld(kit: Kit): Object3D[] {
  const weight = (r: number, h: number, y: number) => kit.merge(kit.place(kit.lathe([[0, 0], [r - 0.002, 0], [r, 0.003], [r, h - 0.006], [r - 0.005, h - 0.003], [r - 0.005, h], [0, h]], { segments: 30 }), { at: [0, y, 0] }), ...[0.012, h - 0.012].map((d) => kit.tube(kit.circle(r, 30).map(([x, z]): V3 => [x, y + d, z]), 0.0013, { closed: true, radial: 5 })));
  const knob = kit.place(kit.lathe([[0, 0], [0.008, 0], [0.0065, 0.006], [0.0125, 0.013], [0.012, 0.02], [0, 0.023]], { segments: 20 }), { at: [0, 0.114, 0] });
  const stack = kit.merge(weight(0.057, 0.046, 0), weight(0.048, 0.038, 0.046), weight(0.036, 0.03, 0.084), knob);
  // Stempel: Ring mit Kreuz, das Zeichen für gezählt und geeicht
  const stamp = kit.place(kit.merge(kit.tube(kit.circle(0.0105, 20).map(([x, y]): V3 => [x, y, 0]), 0.0013, { closed: true, radial: 5 }), kit.tube([[-0.0075, 0, 0], [0.0075, 0, 0]], 0.0012, { radial: 5 }), kit.tube([[0, -0.0075, 0], [0, 0.0075, 0]], 0.0012, { radial: 5 })), { at: [-0.035, 0.0235, 0.0455], rotate: [0, -38, 0] });
  const tilt: V3 = [-10, 12, 0], front: V3 = [0.012, 0.004, 0.0655];
  const note = kit.place(kit.deform(kit.refine(kit.merge(...[0, 1, 2].map((i) => kit.place(kit.bevelBox(0.066 - i * 0.002, 0.108 - i * 0.004, 0.0014, { bevel: 0, rim: 0 }), { at: [i * 0.0012, 0.054, i * 0.0021] }))), 0.012), (p) => { p.z += 3.2 * p.x * p.x * Math.sign(p.y - 0.05) * 0.8 + 0.5 * Math.max(0, p.y - 0.08) ** 1.4; }), { at: front, rotate: tilt });
  const seal = kit.place(kit.lathe([[0, 0], [0.0125, 0], [0.0135, 0.002], [0.0115, 0.0045], [0.008, 0.0038], [0, 0.0034]], { segments: 18, bevel: 0 }), { at: [0.0155, 0.052, 0.0725], rotate: [80, 12, 0] });
  const loop = (y: number, rx: number, rz: number, shift: number) => kit.cord(Array.from({ length: 16 }, (_, i): V3 => { const a = (i / 16) * 2 * Math.PI; return [Math.cos(a) * rx + 0.004, y + 0.004 * Math.sin(a + shift), Math.sin(a) * rz + 0.0075]; }), { radius: 0.0023, closed: true, lay: 8, steps: 5 });
  const upright = kit.cord([[0.004, 0.137, 0], [0.01, 0.128, 0.022], [0.011, 0.107, 0.055], [0.014, 0.06, 0.0745], [0.018, 0.004, 0.079]], { radius: 0.0023, lay: 8, steps: 5 });
  const bow = [1, -1].map((s) => kit.cord([[0.011, 0.075, 0.074], [0.011 + s * 0.018, 0.088, 0.081], [0.011 + s * 0.03, 0.073, 0.083], [0.011 + s * 0.013, 0.069, 0.079], [0.011, 0.074, 0.076]], { radius: 0.0019, lay: 8, steps: 5 }));
  return [kit.mesh(kit.merge(stack, stamp), "gusseisen"), kit.mesh(kit.paint(note, { tone: 0.75 }), "papier"), kit.mesh(seal, "wachs", { castShadow: false }), kit.mesh(kit.paint(kit.merge(loop(0.072, 0.054, 0.0625, 0), loop(0.028, 0.0625, 0.068, 2), upright, ...bow), { tone: 0.2 }), "holz")];
}

type Heap = { seed: string; count: number; r: number; h: number; spill?: number };
/** Münzen auf einem Kegel: Sie liegen dachziegelartig auf seinem Mantel, oben fast flach. Darunter gehört ein Kern (`core`), sonst sieht man hindurch */
function heap(kit: Kit, { seed, count, r, h, spill = 0 }: Heap, only: (i: number) => boolean = () => true): BufferGeometry {
  const random = rng(`waage/${seed}`), coin = kit.lathe([[0, 0], [0.0125, 0], [0.013, 0.0008], [0.013, 0.0021], [0.0115, 0.0029], [0.0102, 0.0021], [0, 0.0021]], { segments: 14, bevel: 0 }), slope = (Math.atan2(h, r) * 180) / Math.PI;
  const coins = Array.from({ length: count }, (_, i) => {
    const k = Math.sqrt((i + 0.5) / count), a = i * 2.39996 + random() * 0.5, d = k * r, over = spill * Math.max(0, k - 0.8) * 5, y = h * (1 - k) + 0.002 + random() * 0.004 - over * 0.01, lean = slope * (0.4 + 0.6 * k) + (random() - 0.5) * 34;
    return kit.place(kit.place(coin, { rotate: [(random() - 0.5) * 20, 0, -lean] }), { at: [Math.cos(a) * d, y, Math.sin(a) * d], rotate: [0, (-a * 180) / Math.PI, 0] });
  });
  return kit.merge(...coins.filter((_, i) => only(i)));
}
const core = (kit: Kit, { r, h }: Pick<Heap, "r" | "h">): BufferGeometry => kit.lathe([[0, 0], [r * 0.97, 0], [r * 0.5, h * 0.44], [0, h * 0.92]], { segments: 20, bevel: 0 });
/**
 * Gold in kaltem Licht: Kapitel 1 leuchtet blau, und Blau auf dem gelben `gold` gibt Grün. Seinen Ton hält nur, was selbst leuchtet. Deshalb
 * glimmt der Haufen in Stufen, der Kern dunkel wie Kupfer, wenige Münzen hell. `tone: -1` nimmt ihnen das weiße Sonnenlicht, sonst wird es
 * blass. Dazwischen liegt rötliches `messing` und spiegelt den
 * Raum, ohne blanke Kanten, denn die wären wieder gelb.
 */
const glowing = (kit: Kit, g: BufferGeometry, material: MaterialName, glow: number): Object3D => { const mesh = kit.mesh(kit.paint(g, { tone: -1 }), material, { castShadow: false }); mesh.userData.glow = glow; return mesh; };
const warm = (kit: Kit, g: BufferGeometry): Object3D => { kit.paint(g, { tone: 0.6, wear: 0, dirt: 0 }).userData.painted = true; return kit.mesh(g, "messing"); };
const PILE: Heap = { seed: "gold", count: 120, r: 0.083, h: 0.1, spill: 0.2 };
/** Wohin eine Münze gehört, reihum: 0 Messing, 1 tief, 2 satt, 3 hell. Kupferfarbenes Leuchten gibt mit dem weißen Glanz der Sonne tiefes Gold. */
const SHARE = [1, 2, 0, 1, 2, 1, 1, 2, 1, 2, 0, 1, 3], LEVELS: [MaterialName, number][] = [["messing", 0], ["leuchten-kupfer", 0.5], ["leuchten-gold", 0.32], ["leuchten-gold", 0.8]];
const pile = (kit: Kit): Object3D[] => LEVELS.map(([material, glow], level) => { const some = heap(kit, PILE, (i) => SHARE[i % SHARE.length] === level); return glow ? glowing(kit, some, material, glow) : warm(kit, some); });
const metal = (kit: Kit, g: BufferGeometry, material: MaterialName) => kit.mesh(kit.paint(g, { tone: 0.6, wear: 0.4, dirt: 0.05 }), material);
/** Gold, das über den Rand fiel, liegt auf dem Hocker und am Fuß der Waage */
const fallen = (kit: Kit): BufferGeometry => { const random = rng("waage/gefallen"), one = heap(kit, { seed: "eins", count: 1, r: 0.001, h: 0.0001 }); return kit.merge(...Array.from({ length: 9 }, (_, i) => kit.place(one, { at: [0.095 + 0.05 * random() - (i > 5 ? 0.03 : 0), SEAT + 0.001 + (i % 3) * 0.0012, 0.03 + (i / 9) * 0.075 - (i % 2) * 0.05], rotate: [(random() - 0.5) * 14, random() * 360, (random() - 0.5) * 14] }))); };

/** Ein Ding auf der rechten Schale: `part:` schaltet es, der `pivot:` lässt es kommen und gehen */
const thing = (kit: Kit, name: string, form: Object3D): Object3D => kit.part(`waage-${name}`, kit.pivot(`waage-${name}`, [0, 0, 0], form));
const set = (form: Object3D, at: V3, [x, y, z]: V3, scale: V3): Object3D => { form.position.set(...at); form.rotation.set((x * Math.PI) / 180, (y * Math.PI) / 180, (z * Math.PI) / 180); form.scale.set(...scale); return form; };

export function dinge(kit: Kit): Object3D[] {
  const book = kit.group(set(alchemiebuch(kit), [0, 0.021, 0.118], [-90, 0, 0], [0.72, 0.8, 0.8]));
  const medal = kit.group(set(preis.build(kit) as Object3D, [0, 0.052, -0.012], [62, 180, 0], [1.1, 1.1, 1.1]));
  return [
    thing(kit, "medaille", medal),
    thing(kit, "tuch", kit.group(set(wolltuch(kit, 18), [0, 0.004, 0.012], [0, 0, 0], [0.42, 1.05, 0.66]))),
    thing(kit, "buch", book),
    // Allein liegt die Spange auf der Schale, zusammen mit dem Buch obenauf (beigabe.json hebt sie)
    thing(kit, "spange", kit.group(set(haarspange(kit), [0, 0.003, 0.015], [8, -14, 0], [1, 1, 1]))),
    thing(kit, "silber", metal(kit, kit.merge(core(kit, { r: 0.066, h: 0.05 }), heap(kit, { seed: "silber", count: 62, r: 0.066, h: 0.05 })), "stahl-blank")),
    thing(kit, "gold", kit.group(...pile(kit), glowing(kit, core(kit, PILE), "leuchten-kupfer", 0.3))),
  ];
}
/** Steht nicht auf der Schale, sondern am Boden des Modells */
export const danebengefallen = (kit: Kit): Object3D => kit.part("waage-gold-daneben", warm(kit, fallen(kit)));
/** Höhe der rechten Schalenfläche in der Waage */
export const LEVEL = AXIS - HANG;
