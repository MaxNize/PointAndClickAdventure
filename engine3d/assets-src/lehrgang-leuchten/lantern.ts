// Laterne des Lehrgangs: eiserner Käfig mit vier alten Scheiben und einem Wachsstumpf. Hängt an den Balken (`lehrgang-leuchten`) und steht auf
// dem Treppenpfosten (`treppe`). Ursprung: Mitte der Unterkante.
import type { Mesh } from "three";
import { cast } from "../kit/fittings.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

/** Höhe bis zur Öse, halbe Breite unten und oben */
export const LANTERN = { h: 0.36, low: 0.075, top: 0.098 } as const;
const { low, top } = LANTERN, CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;

/** `body` brennt nicht, `flame` gehört in ein `part:`, das nur am Abend zu sehen ist */
export function lantern(kit: Kit, at: V3, turn = 0): { body: Mesh[]; flame: Mesh } {
  const put = { at, rotate: [0, turn, 0] as V3 };
  const square = (r: number, y: number, h: number) => kit.place(kit.bevelBox(r * 2, h, r * 2, { bevel: 0.003, segments: 1, rim: 0 }), { at: [0, y + h / 2, 0] });
  const roof = kit.place(kit.lathe([[0, 0], [0.158, 0], [0.162, 0.008], [0.09, 0.05], [0.05, 0.058], [0.05, 0.078], [0.062, 0.082], [0.02, 0.104], [0, 0.106]], { segments: 4, bevel: 0, crease: 20 }), { at: [0, 0.238, 0], rotate: [0, 45, 0] });
  const bars = CORNERS.flatMap(([x, z], i) => {
    const [u, w] = CORNERS[(i + 1) % 4], rod = (a: V3, b: V3, r: number) => kit.tube([a, b], r, { radial: 5 });
    return [rod([x * low, 0.02, z * low], [x * top, 0.242, z * top], 0.0065), rod([x * 0.09, 0.15, z * 0.09], [u * 0.09, 0.15, w * 0.09], 0.004)];
  });
  const eye = kit.tube(Array.from({ length: 9 }, (_, i): V3 => { const a = (i / 8) * Math.PI * 2; return [Math.sin(a) * 0.02, 0.352 + Math.cos(a) * 0.02, 0]; }), 0.004, { radial: 5 });
  const iron = cast(kit.merge([square(low + 0.012, 0, 0.02), square(top + 0.01, 0.228, 0.014), roof, eye, ...bars]), { wear: 0.6, dirt: 0.3 });
  const panes = [0, 90, 180, 270].map((a) => {
    const lean = (Math.atan2(top - low, 0.21) * 180) / Math.PI, pane = kit.extrude([[-low, -0.104], [low, -0.104], [top, 0.104], [-top, 0.104]], { depth: 0.002, bevel: 0, rim: 0 });
    return kit.place(kit.place(pane, { rotate: [lean, 0, 0], at: [0, 0.126, (low + top) / 2] }), { rotate: [0, a, 0] });
  });
  const candle = kit.lathe([[0, 0.02], [0.03, 0.02], [0.028, 0.026], [0.021, 0.03], [0.02, 0.092], [0.015, 0.096], [0, 0.09]], { segments: 10, bevel: 0 });
  const flame = kit.mesh(kit.place(kit.lathe([[0, 0], [0.009, 0.012], [0.0105, 0.022], [0.006, 0.042], [0, 0.062]], { segments: 8, bevel: 0 }), { at: [at[0], at[1] + 0.1, at[2]] }), "leuchten-flamme", { castShadow: false });
  flame.userData.glow = 1.5;
  return {
    // Der Käfig wirft gebacken keinen Schatten auf sich selbst: Die Lampe dazu steht darunter (`moebel.json`).
    body: [kit.mesh(kit.place(iron, put), "gusseisen"), kit.mesh(kit.place(kit.merge(panes), put), "glas-alt", { castShadow: false }), kit.mesh(kit.paint(kit.place(candle, put), { tone: 0.5 }), "papier")],
    flame,
  };
}
