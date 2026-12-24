// Fenster, Rohr, Pfeiler, Kisten: was die Ecke zur Werkstatt macht. Maße aus dem Grundriss, Lagen raumfest in Metern.
import type { Object3D } from "three";
import type { Kit } from "../kit/types.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { archway } from "./bricks.ts";

type Arch = ReturnType<typeof archway>;
const shrink = (o: V2[], [cx, cy]: V2, by: number, size: V2): V2[] => o.map(([x, y]) => [cx + ((x - cx) * (size[0] - by)) / size[0], cy + ((y - cy) * (size[1] - by)) / size[1]]);

/** Eisensprossen mit T-Profil, gekittete Scheiben, Holzbank mit Kram im Gegenlicht. */
export function windowUnit(kit: Kit, arch: Arch, sill: number, width: number, crown: number): Object3D {
  const middle: V2 = [arch.center[0], (sill + crown) / 2], half: V2 = [width / 2, (crown - sill) / 2], deep = -0.24, x0 = arch.center[0];
  const top = (x: number) => arch.center[1] + Math.sqrt(arch.radius ** 2 - (x - x0) ** 2), inner = shrink(arch.outline, middle, 0.055, half);
  const bar = (w: number, h: number, at: V3) => [kit.place(kit.bevelBox(w, h, 0.018, { rim: 0 }), { at }), kit.place(kit.bevelBox(w > h ? w : 0.014, w > h ? 0.014 : h, 0.05, { rim: 0 }), { at: [at[0], at[1], at[2] - 0.03] })];
  const bars = [-0.65, 0, 0.65].flatMap((d) => { const t = top(x0 + d) - 0.03; return bar(0.038, t - sill - 0.03, [x0 + d, (t + sill + 0.03) / 2, deep]); });
  const cross = bar(width - 0.08, 0.038, [x0, sill + 0.62, deep + 0.002]);
  const pot = kit.lathe([[0, 0], [0.045, 0], [0.06, 0.1], [0.066, 0.1], [0.066, 0.122], [0, 0.122]], { segments: 20 }), cactus = kit.lathe([[0, 0], [0.03, 0.01], [0.037, 0.09], [0.032, 0.17], [0, 0.2]], { segments: 14 });
  const jar = kit.lathe([[0, 0], [0.052, 0], [0.056, 0.13], [0.05, 0.13], [0.047, 0.012], [0, 0.012]], { segments: 22 });
  const brush = (x: number, lean: number, long: number) => kit.place(kit.lathe([[0, 0], [0.005, 0], [0.006, long], [0.013, long + 0.01], [0.004, long + 0.055], [0, long + 0.055]], { segments: 8 }), { at: [x, 0.01, 0.02], rotate: [lean * 0.4, 0, lean] });
  const glassHalf: V2[] = [[0, 0.012], [0.045, 0.02], [0.042, 0.07], [0.007, 0.103], [0.042, 0.136], [0.045, 0.186], [0, 0.194]];
  const y = sill + 0.005;
  const leaf = (rotate: V3, at: V3) => kit.place(kit.lathe([[0, 0], [0.016, 0.01], [0.019, 0.05], [0, 0.075]], { segments: 10 }), { at, rotate });
  return kit.group(
    kit.mesh(kit.place(kit.extrude({ outline: arch.outline, holes: [inner] }, { depth: 0.07, bevel: 0.006 }), { at: [0, 0, deep - 0.05] }), "gusseisen"),
    kit.mesh(kit.merge([...bars, ...cross]), "gusseisen"),
    kit.mesh(kit.place(kit.extrude(shrink(arch.outline, middle, 0.03, half), { depth: 0.004, bevel: 0, rim: 0 }), { at: [0, 0, deep - 0.026] }), "glas"),
    kit.mesh(kit.place(kit.board(width + 0.2, 0.075, 0.46), { at: [x0, sill - 0.037, 0.03] }), "holz-dunkel"),
    kit.mesh(kit.place(kit.board(width + 0.1, 0.05, 0.05), { at: [x0, sill - 0.1, 0.028] }), "holz-dunkel"),
    kit.mesh(kit.merge(kit.place(pot, { at: [x0 - 1.04, y, 0.02] }), kit.place(cactus, { at: [x0 - 1.04, y + 0.115, 0.02] }), leaf([0, 0, 52], [x0 - 1.065, y + 0.19, 0.02]), leaf([0, 0, -48], [x0 - 1.015, y + 0.22, 0.02]), kit.place(jar, { at: [x0 - 0.76, y, 0.04] }), kit.place(kit.merge(brush(0, 14, 0.2), brush(0.012, -4, 0.24), brush(-0.01, -17, 0.19)), { at: [x0 - 0.76, y, 0.04] })), "gummi"),
    kit.mesh(kit.merge([0, 0.2].map((h) => kit.place(kit.lathe([[0, 0], [0.056, 0], [0.056, 0.013], [0, 0.013]], { segments: 20 }), { at: [x0 + 0.79, y + h, 0.03] })), kit.ring(0.045, 3, { axis: "y", center: [x0 + 0.79, y, 0.03] }).map((p) => kit.tube([p, [p[0], p[1] + 0.2, p[2]]], 0.004, { radial: 8 }))), "messing"),
    kit.mesh(kit.place(kit.lathe(glassHalf, { segments: 20 }), { at: [x0 + 0.79, y, 0.03] }), "glas"),
  );
}

/** Kupferrohr unter dem Balken, knickt über der Presse nach vorn und unten, Flansch und Manometer. */
export function pipe(kit: Kit, height: number, [px, pz]: V2, flange: number): Object3D {
  const back = 0.13, r = 0.05, clamps = [0.75, 2.35, 5.6, 6.55], seats = kit.ring(0.068, 6, { axis: "y", center: [px, flange + 0.028, pz], start: 30 });
  const collar = (at: V3, rotate: V3) => kit.place(kit.lathe([[r + 0.001, -0.03], [r + 0.012, -0.03], [r + 0.012, 0.03], [r + 0.001, 0.03]], { segments: 28 }), { at, rotate });
  const dial: V3 = [px + 0.17, 3.08, pz + 0.03];
  return kit.group(
    kit.mesh(kit.tube([[0.08, height, back], [px, height, back], [px, height, pz], [px, flange, pz]], r, { bend: 0.15, bendSegments: 10, radial: 22 }), "kupfer"),
    kit.mesh(kit.merge([...clamps, 4.1].map((x) => collar([x, height, back], [0, 0, 90])), collar([px, 3.45, pz], [0, 0, 0]), collar([px, 2.75, pz], [0, 0, 0])), "messing"),
    kit.mesh(kit.merge(clamps.flatMap((x) => [kit.place(kit.bevelBox(0.045, 0.2, 0.014), { at: [x + 0.06, height, 0.01] }), kit.tube([[x + 0.06, height + 0.075, 0.015], [x + 0.06, height + 0.062, back], [x + 0.06, height - 0.062, back], [x + 0.06, height - 0.075, 0.015]], 0.008, { bend: 0.03, radial: 8 })])), "gusseisen"),
    kit.mesh(kit.place(kit.lathe([[r + 0.001, 0], [0.095, 0], [0.095, 0.022], [r + 0.02, 0.024], [r + 0.012, 0.06], [r + 0.001, 0.06]], { segments: 36 }), { at: [px, flange, pz] }), "gusseisen"),
    kit.mesh(kit.rivets(seats, { radius: 0.011, height: 0.012, style: "hex", up: [0, 1, 0] }), "messing"),
    // Manometer
    kit.mesh(kit.merge(kit.tube([[px + r, 3.0, pz], [dial[0], 3.0, pz]], 0.011, { radial: 10 }), kit.tube([[dial[0], 2.995, pz], [dial[0], 3.02, pz]], 0.013, { radial: 10 }), kit.place(kit.lathe([[0, -0.03], [0.078, -0.03], [0.082, -0.02], [0.082, 0.02], [0.074, 0.026], [0.07, 0.018], [0, 0.018]], { segments: 36 }), { at: dial, rotate: [90, 0, 0] })), "messing"),
    kit.mesh(kit.place(kit.lathe([[0, 0], [0.069, 0], [0.069, 0.002], [0, 0.002]], { segments: 28 }), { at: [dial[0], dial[1], dial[2] + 0.019], rotate: [90, 0, 0] }), "papier"),
    kit.mesh(kit.merge(Array.from({ length: 9 }, (_, i) => { const a = ((-130 + i * 32.5) * Math.PI) / 180; return kit.place(kit.bevelBox(0.003, i % 2 ? 0.009 : 0.015, 0.001, { bevel: 0 }), { at: [dial[0] + Math.sin(a) * 0.055, dial[1] + Math.cos(a) * 0.055, dial[2] + 0.0225], rotate: [0, 0, (-a * 180) / Math.PI] }); }),
      kit.place(kit.bevelBox(0.004, 0.058, 0.002, { bevel: 0.0006, rim: 0 }), { at: [dial[0] - 0.015, dial[1] + 0.015, dial[2] + 0.025], rotate: [0, 0, 47] }), kit.place(kit.head({ radius: 0.007 }), { at: [dial[0], dial[1], dial[2] + 0.023] })), "gusseisen"),
  );
}

/** Pfeiler mit Fuß und geschwungener Konsole unter dem Balken. */
export function post(kit: Kit, x: number, beam: number): Object3D {
  const arm = (side: number): V2[] => { const o: V2[] = [[0.1, 0], [0.42, 0], [0.42, -0.05]]; for (let i = 0; i <= 8; i++) { const a = (i / 8) * (Math.PI / 2); o.push([0.42 - 0.3 * Math.sin(a), -0.35 + 0.3 * Math.cos(a)]); } o.push([0.1, -0.42]); return o.map(([px, py]) => [px * side, py] as V2); };
  return kit.group(
    kit.mesh(kit.place(kit.board(0.2, beam - 0.16, 0.2, { bevel: 0.012 }), { at: [x, beam / 2 + 0.08, 0.1] }), "holz-dunkel"),
    kit.mesh(kit.merge(kit.place(kit.bevelBox(0.28, 0.16, 0.26, { bevel: 0.01 }), { at: [x, 0.08, 0.13] }), kit.place(kit.bevelBox(0.24, 0.09, 0.24, { bevel: 0.008 }), { at: [x, beam - 0.045, 0.12] }), ...[-1, 1].map((s) => kit.place(kit.extrude(arm(s), { depth: 0.09, bevel: 0.006 }), { at: [x, beam - 0.002, 0.055] }))), "gusseisen"),
    kit.mesh(kit.rivets([[x - 0.07, 0.115, 0.26], [x + 0.07, 0.115, 0.26], [x - 0.07, 0.045, 0.26], [x + 0.07, 0.045, 0.26], [x - 0.06, beam - 0.045, 0.24], [x + 0.06, beam - 0.045, 0.24]], { radius: 0.012, style: "round" }), "messing"),
  );
}

/** Kiste aus Brettern mit Leisten und Eckblechen, Ursprung unten in der Mitte. */
export function crate(kit: Kit, w: number, h: number, d: number): Object3D {
  const rows = Math.max(2, Math.round(h / 0.15)), each = h / rows, slats = Array.from({ length: rows }, (_, i) => [0.5, -0.5].map((s) => kit.place(kit.board(w - 0.02, each - 0.006, 0.018), { at: [0, (i + 0.5) * each, s * (d - 0.03)] }))).flat();
  const ends = Array.from({ length: rows }, (_, i) => [0.5, -0.5].map((s) => kit.place(kit.board(0.018, each - 0.006, d - 0.06, { along: "z" }), { at: [s * (w - 0.05), (i + 0.5) * each, 0] }))).flat(), frame = [-1, 1].flatMap((s) => [-1, 1].map((t) => kit.place(kit.board(0.06, h, 0.022), { at: [s * (w / 2 - 0.035), h / 2, t * (d / 2)] })));
  const lid = [-1, 0, 1].map((k) => kit.place(kit.board(w + 0.02, 0.022, d / 3 - 0.004), { at: [0, h + 0.012, (k * d) / 3] }));
  return kit.group(kit.mesh(kit.merge([...slats, ...ends, ...lid]), "holz"), kit.mesh(kit.merge(frame), "holz-dunkel"),
    kit.mesh(kit.rivets([-1, 1].flatMap((s) => Array.from({ length: rows }, (_, i) => [s * (w / 2 - 0.035), (i + 0.5) * each, d / 2 + 0.011] as V3)), { radius: 0.006, style: "flat", segments: 8 }), "eisen-matt"));
}
