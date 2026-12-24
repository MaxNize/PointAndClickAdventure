// Schlüsselbund an einer kurzen Kette: hängt links am Gürtel und schwingt nach. Drei Schlüssel klappern einzeln am Ring.
import type { Kit } from "../kit/index.ts";
import type { Rig, SkinnedPart } from "../kit/rig.ts";
import type { V3 } from "../kit/solid.ts";
import { onSkirt } from "./coat.ts";

const ANGLE = -74, LENGTH = { chain: 0.066, ring: 0.034, key: 0.1 };
/** Der Ring steht schräg: So liest man ihn von vorn und von der Seite. */
const FACE = 42;

const hook = (kit: Kit): V3 => { const p = onSkirt(kit)(ANGLE, 526, 11); return [p[0], p[1], p[2]]; };

export function addKeyChains(kit: Kit, rig: Rig): void {
  const [x, y, z] = hook(kit), ring = y - LENGTH.chain, low = ring - LENGTH.ring * 2;
  rig.chain("keys_0", "hips", [[x, y, z], [x, y - LENGTH.chain / 2, z], [x, ring, z], [x, low, z]]);
  for (let i = 0; i < 3; i++) rig.chain(`key_${i}`, "keys_0_2", [[x + (i - 1) * 0.01, low + 0.006, z + (i - 1) * 0.01], [x + (i - 1) * 0.02, low - LENGTH.key, z + (i - 1) * 0.02]]);
}

export function keys(kit: Kit, rig: Rig): SkinnedPart[] {
  const parts: SkinnedPart[] = [], [x, y, z] = hook(kit), ring = y - LENGTH.chain, low = ring - LENGTH.ring * 2;
  // Karabiner am Gürtel und sechs Glieder, abwechselnd um 90° gedreht
  parts.push([rig.attach(kit.place(kit.tube(kit.ring(0.015, 12, { axis: "x" }), 0.0042, { closed: true, radial: 6 }), { at: [x, y + 0.012, z], scale: [1, 1.5, 1] }), "hips"), "figur-hell"]);
  const link = kit.tube([[0, 0.0055, 0.0055], [0, 0.0075, 0], [0, 0.0055, -0.0055], [0, -0.0055, -0.0055], [0, -0.0075, 0], [0, -0.0055, 0.0055]], 0.0024, { closed: true, radial: 5 });
  for (let i = 0; i < 6; i++) { const t = (i + 0.5) / 6; parts.push([rig.attach(kit.place(link, { at: [x, y - t * LENGTH.chain, z], rotate: [0, i % 2 ? 90 : 0, 0] }), t < 0.5 ? "keys_0_0" : "keys_0_1"), "figur-hell"]); }
  parts.push([rig.attach(kit.place(kit.tube(kit.ring(LENGTH.ring, 20, { axis: "x" }), 0.0062, { closed: true, radial: 6 }), { at: [x, ring - LENGTH.ring, z], rotate: [0, FACE, 0] }), "keys_0_2"), "leuchten-hubert"]);
  // Alte Bartschlüssel, jeder anders. Gebaut hängend, mit der flachen Seite nach außen
  for (let i = 0; i < 3; i++) {
    const length = LENGTH.key * [0.88, 1, 0.8][i], bow = [0.0145, 0.0165, 0.0135][i], top = low + 0.006, tilt = [9, 0, -9][i];
    const shape = kit.merge([
      kit.place(kit.tube(kit.ring(bow, 12, { axis: "x" }), 0.0052, { closed: true, radial: 5 }), { at: [0, -bow + 0.003, 0] }),
      kit.tube([[0, -bow * 2 + 0.002, 0], [0, -length, 0]], 0.0054, { radial: 6 }),
      kit.place(kit.bevelBox(0.0068, [0.022, 0.027, 0.019][i], 0.021, { bevel: 0.0012, segments: 1, rim: 0 }), { at: [0, -length + 0.014, 0.012] }),
      kit.place(kit.bevelBox(0.0062, 0.006, 0.0075, { bevel: 0.0012, segments: 1, rim: 0 }), { at: [0, -length + 0.034, 0.008] }),
    ]);
    parts.push([rig.attach(kit.place(shape, { at: [x + (i - 1) * 0.01, top, z + (i - 1) * 0.01], rotate: [tilt, FACE + (i - 1) * 22, 0] }), `key_${i}_0`), "leuchten-hubert"]);
  }
  return parts;
}
