// Gestell des Prüfungstischs: vier gedrechselte Kugelbeine mit geschnitzten Rippen, Zarge mit zwei Schubladen, unten ein
// Steg, den Generationen von Schuhen ausgetreten haben. Alles vom Boden bis unter die Platte.
import type { BufferGeometry } from "three";
import { moulding, panel, walnut } from "../kit/joinery.ts";
import type { Kit, V2 } from "../kit/index.ts";
import { TABLE, TOP } from "./platte.ts";
import { sliced } from "./scheiben.ts";

const LEG = { x: 1.04, z: 0.235, block: 0.135 } as const, UNDER = TOP - 0.068, APRON = 0.15;
const RIBS = 14;

function leg(kit: Kit): BufferGeometry[] {
  const block = (h: number, y: number) => kit.place(kit.bevelBox(LEG.block, h, LEG.block, { bevel: 0.006, segments: 2 }), { at: [0, y, 0] });
  const line: V2[] = [[0, 0.222], [0.05, 0.222], [0.052, 0.236], [0.036, 0.25], [0.034, 0.268], [0.048, 0.282], [0.066, 0.31], [0.0795, 0.35], [0.083, 0.392], [0.077, 0.43], [0.062, 0.462], [0.046, 0.484], [0.04, 0.496], [0.056, 0.504], [0.057, 0.514], [0.04, 0.524], [0.034, 0.548], [0.036, 0.584], [0.045, 0.606], [0.058, 0.612], [0.058, 0.626], [0, 0.626]];
  const turned = kit.deform(kit.lathe(kit.curve(line, 2), { segments: RIBS * 5, bevel: 0, crease: 38 }), ([x, y, z]) => {
    // Rippen nur auf der Kugel, oben und unten laufen sie aus
    const r = Math.hypot(x, z), k = Math.max(0, Math.sin((Math.PI * (y - 0.292)) / 0.182)), a = Math.atan2(z, x), cutIn = y > 0.292 && y < 0.474 ? 1 - 0.13 * k * (1 - Math.abs(Math.cos((a * RIBS) / 2))) ** 1.4 : 1;
    return r < 0.002 ? [x, y, z] : [x * cutIn, y, z * cutIn];
  });
  const foot = kit.lathe(kit.curve([[0, 0], [0.05, 0], [0.066, 0.016], [0.07, 0.036], [0.062, 0.056], [0.046, 0.07], [0.05, 0.078], [0, 0.078]], 3), { segments: 36, bevel: 0, crease: 38 });
  const dust = (g: BufferGeometry) => kit.paint(walnut(kit, g, -0.05, { wear: 0.6 }), { dirt: 0.8, where: ([, y]) => 1 - y / 0.09 });
  return [dust(kit.uv(foot, "grain", { along: "y" })), dust(kit.uv(block(0.15, 0.15), "grain", { along: "y" })), walnut(kit, kit.paint(kit.uv(turned, "grain", { along: "y" }), { dirt: 0.5, where: ([x, , z]) => 1 - Math.hypot(x, z) / 0.07 }), 0.05, { wear: 0.7 }), walnut(kit, kit.uv(block(UNDER - 0.62, (UNDER + 0.62) / 2), "grain", { along: "y" }), -0.05)];
}

/** Steg: zwei kurze Riegel und ein langes Trittbrett, in der Mitte ausgetreten. */
function stretcher(kit: Kit): BufferGeometry[] {
  const side = (x: number) => walnut(kit, kit.place(kit.board(LEG.z * 2 - 0.1, 0.075, 0.06), { at: [x, 0.152, 0], rotate: [0, 90, 0] }), -0.1);
  const step = kit.deform(sliced(kit.board(LEG.x * 2, 0.045, 0.15, { bevel: 0.006 }), 0.03), ([x, y, z]) => {
    const worn = Math.exp(-(((x + 0.1) / 0.26) ** 2)) + 0.55 * Math.exp(-(((x - 0.6) / 0.15) ** 2));
    return [x, y > 0 ? y - 0.011 * worn * (0.6 + 0.4 * Math.max(0, z / 0.075)) : y, z];
  });
  kit.paint(walnut(kit, step, -0.05), { wear: 0.85, dirt: 0.15, tone: 0.25, where: ([x, , z]) => (Math.exp(-(((x + 0.1) / 0.3) ** 2)) + 0.6 * Math.exp(-(((x - 0.6) / 0.18) ** 2))) * (0.6 + z * 5) });
  return [side(-LEG.x), side(LEG.x), kit.place(step, { at: [0, 0.2, 0] })];
}

/** Zarge mit zwei Schubladen vorn und Füllungen an den Seiten. */
function apron(kit: Kit): { wood: BufferGeometry[]; iron: BufferGeometry[] } {
  const y = UNDER - APRON / 2, inner = LEG.x * 2 - LEG.block, wood: BufferGeometry[] = [], iron: BufferGeometry[] = [];
  const rail = (w: number, at: [number, number, number], turn = 0) => wood.push(walnut(kit, kit.place(kit.board(w, APRON, 0.026), { at, rotate: [0, turn, 0] }), -0.12));
  rail(inner, [0, y, -LEG.z - 0.03]); rail(LEG.z * 2 - LEG.block, [-LEG.x, y, 0], 90); rail(LEG.z * 2 - LEG.block, [LEG.x, y, 0], 90); rail(inner, [0, y, LEG.z + 0.02]);
  for (const side of [-1, 1]) {
    const x = side * inner * 0.25, w = inner * 0.5 - 0.05, front = LEG.z + 0.034, { frame, field } = panel(kit, w, APRON - 0.03, { seed: `lade${side}` });
    for (const g of [frame, field]) wood.push(walnut(kit, kit.place(g, { at: [x, y, front] }), 0.02, { wear: 0.6 }));
    // Zugring an einer Rosette, daneben ein Schlüsselschild
    const rose = kit.place(kit.lathe([[0, 0], [0.024, 0], [0.022, 0.005], [0.013, 0.008], [0.009, 0.014], [0, 0.016]], { segments: 24, bevel: 0 }), { at: [x, y + 0.012, front + 0.004], rotate: [90, 0, 0] });
    const pull = kit.tube(kit.circle(0.026, 28).map(([a, b]) => [x + a, y - 0.014 + b, front + 0.02 + (0.026 - b) * 0.12] as const), 0.004, { radial: 8, closed: true });
    iron.push(rose, pull);
  }
  const plan = { w: LEG.x * 2 + LEG.block + 0.012, d: LEG.z * 2 + LEG.block + 0.012 };
  wood.push(...moulding(kit, plan, [[0, 0], [0.004, -0.004], [0.01, 0.002], [0.016, 0.014], [0.026, 0.02], [0.03, 0.03], [0, 0.03]]).map((g) => walnut(kit, kit.place(g, { at: [0, UNDER - 0.03, 0] }), 0)));
  return { wood, iron };
}

/** Eiserne Winkel an den vier Ecken der Platte, mit Nägeln. */
function corners(kit: Kit): BufferGeometry[] {
  return [-1, 1].flatMap((sx) => [-1, 1].flatMap((sz) => {
    const x = sx * (TABLE[0] / 2 + 0.0015), z = sz * (TABLE[1] / 2 + 0.0015), y = TOP - 0.042;
    const long = kit.place(kit.bevelBox(0.115, 0.044, 0.003, { bevel: 0.001, segments: 1, rim: 0 }), { at: [x - sx * 0.0575, y, z] }), short = kit.place(kit.bevelBox(0.003, 0.044, 0.095, { bevel: 0.001, segments: 1, rim: 0 }), { at: [x, y, z - sz * 0.0475] });
    return [long, short, kit.rivets([0.022, 0.092].map((d) => [x - sx * d, y, z + sz * 0.0015] as const), { radius: 0.0065, up: [0, 0, sz] }), kit.rivets([[x + sx * 0.0015, y, z - sz * 0.072]], { radius: 0.0065, up: [sx, 0, 0] })];
  }));
}

export function frame(kit: Kit): { "holz-dunkel": BufferGeometry[]; gusseisen: BufferGeometry[] } {
  const legs = [-1, 1].flatMap((sx) => [-1, 1].flatMap((sz) => leg(kit).map((g) => { const out = kit.place(g, { at: [sx * LEG.x, 0, sz * LEG.z] }); out.userData.painted = true; return out; })));
  const { wood, iron } = apron(kit);
  return { "holz-dunkel": [...legs, ...stretcher(kit), ...wood], gusseisen: [...iron, ...corners(kit)].map((g) => kit.paintWear(g, { amount: 0.6, radius: 0.01, dirt: 0.4 })) };
}
