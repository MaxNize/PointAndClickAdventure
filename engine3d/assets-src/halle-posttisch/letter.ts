// Der Brief an Salus: gefaltet und versiegelt, unter dem Siegel steckt ein Zweig Thymian. Er steht um seinen Fuß, Blick nach +Z.
import type { BufferGeometry, Object3D } from "three";
import { sprig } from "../heilkraut/sprig.ts";
import { own } from "../kit/doorway.ts";
import { pen, ribbons } from "../kit/paper.ts";
import type { V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { laid } from "../krankenfluegel-nachttische/crockery.ts";
import { white } from "./mail.ts";

const W = 0.21, H = 0.145, TIP: V2 = [0, 0.074];
export function salusLetter(kit: Kit): Object3D[] {
  const page = kit.deform(kit.refine(kit.place(kit.bevelBox(W, H, 0.0045, { bevel: 0.0012, segments: 1, rim: 0 }), { at: [0, H / 2, 0] }), 0.03), (p) => { p.z += 0.004 * (1 - (p.x / (W / 2)) ** 2); });
  const flap = kit.place(kit.deform(kit.refine(kit.extrude(kit.roundCorners([[-W / 2 + 0.001, H - 0.001], [TIP[0], TIP[1] - 0.006], [W / 2 - 0.001, H - 0.001]], (i) => (i === 1 ? 0.012 : 0.0005), { segments: 4 }), { depth: 0.0012, bevel: 0.0003, segments: 1, rim: 0 }), 0.03), (p) => { p.z += 0.004 * (1 - (p.x / (W / 2)) ** 2); }), { at: [0, 0, 0.0025] });
  const wax = kit.deform(kit.place(kit.lathe([[0.0175, 0], [0.0182, 0.0022], [0.016, 0.0046], [0.0132, 0.005], [0.012, 0.003], [0.0045, 0.0026], [0, 0.0036]], { segments: 30, bevel: 0, crease: 50 }), { rotate: [90, 0, 0] }), (p) => { const a = Math.atan2(p.y, p.x), k = Math.hypot(p.x, p.y) > 0.0145 ? 1 + 0.1 * Math.sin(a * 3 + 1) + 0.05 * Math.sin(a * 7) : 1; p.x = p.x * k + TIP[0]; p.y = p.y * k + TIP[1]; p.z += 0.0092; });
  // Dunkle Linie unter der Klappe, sonst verschwindet sie auf dem hellen Papier
  const shade = ribbons([[[-W / 2 + 0.003, H - 0.004], [TIP[0] - 0.01, TIP[1] - 0.004]], [[TIP[0] + 0.01, TIP[1] - 0.004], [W / 2 - 0.003, H - 0.004]]], 0.0009), text = pen(kit, ["An Salus Herba"], [0, 0.023], { size: 0.0125, seed: "salus", wide: 0.0012, hand: 0.05, align: "center" });
  const { stems, green, grey, bloom } = sprig(kit, [[-0.052, 0.05, 0.0085], [-0.018, 0.069, 0.0105], [0.02, 0.083, 0.0125], [0.066, 0.092, 0.018]], { seed: "thymian", pairs: 9, leaf: 0.0125, stem: 0.0013, bare: 0.12, bloom: 5 });
  // Gemalt statt leuchtend wie das Heilkraut. `bild` nimmt kein Licht an, die Farben sind so dunkel wie die Ecke, in der der Brief steht
  const dyed = (list: BufferGeometry[], color: string) => list.map((g) => own(kit.paintColor(g, color, { occlusion: 0 })));
  return [
    ...laid(kit, { stein: [white(kit, page, 0.75), white(kit, flap, 0.45)], wachs: [own(kit.paint(kit.paintWear(wax, { amount: 0.5, radius: 0.002 }), { tone: -0.45, dirt: 0.1 }))] }),
    kit.pivot("halle-brief-schrift", [0, 0, 0], ...laid(kit, { tafel: [own(kit.place(kit.merge(shade), { at: [0, 0, 0.0062] })), own(kit.place(text, { at: [0, 0, 0.0068] }))] })), kit.pivot("halle-brief-thymian", [0, 0, 0], ...laid(kit, { bild: [...dyed(stems, "#2c2518"), ...dyed(green, "#333c20"), ...dyed(grey, "#434a34"), ...dyed(bloom, "#574a60")] })),
  ];
}
