// Die Leiste selbst: Profil um Pfosten und Kopf mit Gehrung, dazu Eierstab und Perlstab. Alles, was sich wiederholt, wird für
// die rechte Hälfte gebaut und gespiegelt: Kopf von der Mitte nach außen, dann der Pfosten hinunter.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit/types.ts";
import { finish, type V2 } from "../kit/solid.ts";
import { dome } from "./schnitzwerk.ts";
import { lines } from "../galerie-huelle/relief.ts";
import { BAR, BASE, FRAME, GAP } from "./masse.ts";

/** Streifen des Profils als [Abstand von der Außenkante, Abstand von der Wand], von außen nach innen. */
export const PROFILE: Record<"back" | "outer" | "torus" | "cove" | "inner" | "velvet" | "lip", readonly V2[]> = {
  /** Blindholz in der Schattenfuge: Es liegt an der Wand an und trägt die Leiste. */
  back: [[0.055, -0.002], [0.055, GAP + 0.004]],
  /** Rücken, Bett des Eierstabs, Plättchen */
  outer: [[0.06, GAP], [0.002, GAP], [0, 0.056], [0.008, 0.064], [0.022, 0.09], [0.046, 0.106], [0.05, 0.124], [0.059, 0.128], [0.061, 0.15]],
  /** Großer glatter Wulst, die höchste Linie der Leiste */
  torus: [[0.061, 0.15], [0.071, 0.174], [0.088, 0.188], [0.106, 0.185], [0.12, 0.168], [0.125, 0.148], [0.131, 0.143]],
  cove: [[0.131, 0.143], [0.133, 0.108], [0.147, 0.074], [0.174, 0.053], [0.206, 0.05], [0.232, 0.068], [0.246, 0.1]],
  inner: [[0.246, 0.1], [0.25, 0.11], [0.26, 0.11], [0.263, 0.098], [0.287, 0.096], [0.29, 0.104], [0.299, 0.1], [0.306, 0.084], [0.308, 0.05]],
  velvet: [[0.308, 0.052], [0.33, 0.05]],
  lip: [[0.329, 0.046], [0.33, 0.062], [0.337, 0.063], [BAR, 0.055], [BAR, -0.02]],
};
/** Achsen des Laubs und des Perlstabs im Profil. */
export const COVE = { d: 0.189, z: 0.112 }, BEAD = { d: 0.275, z: 0.097 };

/** Zieht ein Profil um Pfosten und Kopf. Unten offen, dort steht es auf der Stufe. `extra`: weitere Teilungen an den Pfosten, zum Bemalen. */
export function surround(profile: readonly V2[], { step = 0.5, foot = BASE.top - 0.01, crease = 34, extra = [] as readonly number[] } = {}): BufferGeometry {
  const { half: w, top } = FRAME, n = profile.length, at: ((d: number) => V2)[] = [];
  const post = [...lines([foot, top - BAR - 0.004], step), ...extra].sort((a, b) => a - b), head = lines([-w + BAR + 0.004, w - BAR - 0.004], step);
  for (const y of post) at.push((d) => [-w + d, y]);
  at.push((d) => [-w + d, top - d]);
  for (const x of head) at.push((d) => [x, top - d]);
  at.push((d) => [w - d, top - d]);
  for (const y of [...post].reverse()) at.push((d) => [w - d, y]);
  const points = at.flatMap((f) => profile.flatMap(([d, z]) => [...f(d), z])), index: number[] = [];
  for (let i = 0; i < at.length - 1; i++) for (let k = 0; k < n - 1; k++) { const a = i * n + k, b = a + n; index.push(a, a + 1, b + 1, a, b + 1, b); }
  return finish({ points, index }, { crease });
}

export const mirrored = (kit: Kit, parts: readonly BufferGeometry[]): BufferGeometry[] => parts.flatMap((g) => [g, kit.place(g, { scale: [-1, 1, 1] })]);

/**
 * Plätze auf der rechten Hälfte im Abstand `d` von außen, höchstens `pitch` auseinander: `put(g, i)` stellt eine Form, die entlang +X
 * liegt und mit +Y nach außen zeigt. `from`, `to`: Aussparung ab Bildmitte und Abstand zur Ecke, `foot`: Ende am Pfosten.
 */
export function run(d: number, pitch: number, { from = 0, corner = 0, foot = BASE.top + 0.03 } = {}): { at: V2; turn: number; scale: number; i: number }[] {
  const x = FRAME.half - d, y = FRAME.top - d, out: { at: V2; turn: number; scale: number; i: number }[] = [];
  const side = (length: number, place: (s: number) => V2, turn: number) => { const n = Math.max(1, Math.round(length / pitch)), step = length / n; for (let i = 0; i < n; i++) out.push({ at: place((i + 0.5) * step), turn, scale: step / pitch, i }); };
  side(x - corner - from, (s) => [from + s, y], 0);
  side(y - corner - foot, (s) => [x, y - corner - s], -90);
  return out;
}

/** Eierstab auf der äußeren Viertelkehle: Eier, dazwischen Pfeilspitzen. */
export function eggs(kit: Kit, pitch = 0.07): BufferGeometry[] {
  const egg = dome([0.0255, 0.026, 0.022], 7), dart = finish({ points: [-0.006, 0.019, 0, 0.006, 0.019, 0, 0, -0.024, 0, 0, 0.012, 0.016], index: [0, 3, 1, 1, 3, 2, 2, 3, 0] }, { crease: 20 });
  // Der Stab kippt nach außen: In der Form ist +Y außen, +Z vorn.
  const tilt = (g: BufferGeometry, x: number) => kit.place(g, { at: [x, 0, 0], rotate: [-44, 0, 0] });
  const unit = kit.merge(tilt(egg, 0), tilt(dart, pitch / 2));
  return mirrored(kit, run(0.0225, pitch).map(({ at, turn, scale }) => kit.place(unit, { at: [...at, 0.0835], rotate: [0, 0, turn], scale: [scale, 1, 1] })));
}

/** Perlstab in der inneren Kehle: je drei Perlen, dann eine Olive. */
export function beads(kit: Kit, pitch = 0.128): BufferGeometry[] {
  const bead = dome([0.0122, 0.0122, 0.0145], 5, false), olive = dome([0.0235, 0.0112, 0.0145], 6, false), unit = kit.merge(...[-0.045, -0.018, 0.009].map((x) => kit.place(bead, { at: [x, 0, 0] })), kit.place(olive, { at: [0.0455, 0, 0] }));
  return mirrored(kit, run(BEAD.d, pitch).map(({ at, turn, scale }) => kit.place(unit, { at: [...at, BEAD.z], rotate: [0, 0, turn], scale: [scale, 1, 1] })));
}
