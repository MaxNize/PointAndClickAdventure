// Schraubstock: Drehteller, fester Backen mit Amboss und Horn, beweglicher Backen auf einer Vierkantführung, Spindel mit
// echtem Gewinde. Eingespannt ist eine Welle für den Uhrwerkvogel. Ursprung: Mitte des Tellers auf der Platte.
import { Group, type Object3D } from "three";
import type { Kit, V2, V3 } from "../kit/index.ts";
import { across, cast, nuts } from "../siegelpresse/parts.ts";
import { cog } from "./clutter.ts";

export function vise(kit: Kit): Object3D {
  const block = (outline: V2[], depth: number, round = 0.006) => kit.extrude(outline, { depth, bevel: 0.004, segments: 1, rim: 0, center: true, round });
  const plate = kit.lathe([[0, 0], [0.15, 0], [0.15, 0.018], [0.142, 0.026], [0.118, 0.028], [0.114, 0.044], [0.106, 0.048], [0, 0.048]], { segments: 26, bevel: 0, crease: 40 });
  const lugs = [0, 90, 180, 270].map((a) => kit.place(kit.lathe([[0, 0], [0.03, 0], [0.03, 0.014], [0.026, 0.018], [0, 0.018]], { segments: 10, bevel: 0 }), { at: [Math.cos(((a + 45) * Math.PI) / 180) * 0.15, 0, Math.sin(((a + 45) * Math.PI) / 180) * 0.15] }));
  // Fester Backen: links das Horn, oben die Ambossfläche, vorn die Backe
  const body = block([[-0.115, 0.044], [0.0, 0.044], [0.0, 0.155], [-0.006, 0.19], [-0.05, 0.196], [-0.128, 0.196], [-0.128, 0.13], [-0.122, 0.075]], 0.104);
  const anvil = block([[-0.128, 0.19], [-0.055, 0.19], [-0.055, 0.236], [-0.15, 0.236], [-0.158, 0.216]], 0.092, 0.004);
  const horn = kit.place(kit.lathe([[0, 0], [0.03, 0], [0.026, 0.03], [0.017, 0.07], [0.0085, 0.104], [0, 0.112]], { segments: 14, bevel: 0, crease: 60 }), { at: [-0.148, 0.212, 0], rotate: [0, 0, 84] });
  const jaw = (x0: number, x1: number, lean: number) => block([[x0 - lean, 0.15], [x1 + lean, 0.15], [x1, 0.2], [x1, 0.25], [x0, 0.25], [x0, 0.2]], 0.15, 0.005);
  const slide = kit.place(kit.bevelBox(0.29, 0.066, 0.07, { bevel: 0.005, rim: 0 }), { at: [0.06, 0.118, 0] });
  const moving = block([[0.022, 0.076], [0.1, 0.076], [0.118, 0.1], [0.118, 0.15], [0.092, 0.176], [0.062, 0.2], [0.022, 0.2]], 0.112);
  const collar = across(kit, [[0, 0.112], [0.04, 0.112], [0.04, 0.132], [0.034, 0.142], [0.034, 0.182], [0.028, 0.19], [0, 0.19]], 16);
  const shine = (y: number) => (p: V3, n: V3) => (n[1] > 0.6 && p[1] > y ? 0.55 + kit.noise(p[0] * 22, 0, p[2] * 22) * 0.6 : 0);
  const iron = kit.merge(
    cast(kit, plate, { axis: 1, wear: 0.7 }), cast(kit, kit.merge(lugs), { axis: 1 }), cast(kit, body, { tone: 0.06 }), cast(kit, anvil, { wear: 1, rubbed: shine(0.232) }), cast(kit, horn, { axis: 1, wear: 0.6, rubbed: (_, n) => (n[1] > 0.7 ? 0.7 : 0) }),
    cast(kit, jaw(-0.05, -0.012, 0.012), { rubbed: shine(0.246) }), cast(kit, jaw(0.02, 0.058, 0.01), { rubbed: shine(0.246) }), cast(kit, slide, { wear: 0.9 }), cast(kit, moving, { tone: 0.06 }), kit.place(cast(kit, collar, { wear: 0.8 }), { at: [0, 0.118, 0] }),
  );
  // Gehärtete Backen mit Riffelung, blank
  const face = (x: number) => kit.place(kit.bevelBox(0.008, 0.044, 0.142, { bevel: 0.001, segments: 1, rim: 0 }), { at: [x, 0.226, 0] });
  const steel = kit.merge(kit.paint(kit.merge(face(-0.0085), face(0.0165)), { wear: 0.8 }), nuts(kit, [45, 135, 225, 315].map((a): V3 => [Math.cos((a * Math.PI) / 180) * 0.15, 0.017, Math.sin((a * Math.PI) / 180) * 0.15]), 0.0125, [0, 1, 0], 0.01));
  const spindle = kit.place(kit.screw({ radius: 0.0165, depth: 0.0028, lead: 0.009, length: 0.05, segments: 8, step: 90, fade: 0.004 }), { at: [0.188, 0.118, 0], rotate: [0, 90, 0] });
  const knob = across(kit, [[0, 0.232], [0.021, 0.232], [0.025, 0.238], [0.025, 0.262], [0.02, 0.27], [0, 0.272]], 14);
  // Knebel steht schräg, so wie man ihn zuletzt losgelassen hat
  const bar = new Group(), ball = (y: number) => kit.place(kit.lathe([[0, -0.0135], [0.009, -0.0105], [0.0135, 0], [0.009, 0.0105], [0, 0.0135]], { segments: 12, bevel: 0.0035, bevelSegments: 2, crease: 80 }), { at: [0, y, 0] });
  bar.add(kit.mesh(kit.paint(kit.tube([[0, -0.085, 0], [0, 0.1, 0]], 0.0062, { radial: 8 }), { wear: 0.8 }), "nietenstahl"), kit.mesh(kit.paint(kit.merge(ball(-0.09), ball(0.105)), { wear: 0.6 }), "messing"));
  bar.position.set(0.25, 0.118, 0); bar.rotation.set(0.38, 0, 0);
  // Welle mit Ritzel, eingespannt zum Feilen
  const pinion = kit.merge(kit.place(cog(kit, 14, 0.041, 0.012), { at: [0.004, 0.298, 0], rotate: [90, 0, 0] }), kit.place(kit.lathe([[0, 0.17], [0.0065, 0.17], [0.0065, 0.285], [0.012, 0.286], [0.012, 0.31], [0.0045, 0.311], [0.0045, 0.325], [0, 0.327]], { segments: 10, bevel: 0 }), { at: [0.004, 0, 0] }));
  const g = kit.group(kit.mesh(iron, "gusseisen"), kit.mesh(steel, "stahl-blank"), kit.mesh(kit.merge(kit.paint(spindle, { wear: 0.5, dirt: 0.5 }), cast(kit, kit.place(knob, { at: [0, 0.118, 0] }), { wear: 1 })), "nietenstahl"), kit.mesh(kit.paint(pinion, { wear: 0.5 }), "messing"), bar);
  return g;
}
