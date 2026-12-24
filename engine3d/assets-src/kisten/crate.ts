// Kiste aus einzelnen Brettern: vier Wände, Leisten an den Ecken, Boden, wahlweise Deckel. Jedes Brett hat eigene
// Maserung, Helligkeit und Lage, Nägel sitzen, wo Brett auf Leiste trifft.
import type { BufferGeometry } from "three";
import { finish, orient } from "../kit/solid.ts";
import type { Kit, V2, V3 } from "../kit/index.ts";

export type Crate = {
  /** Außenmaße in Metern, Fuß bei y = 0. */
  size: V3;
  /** Bretter je Wand übereinander. */
  boards: number;
  lid?: boolean;
  seed: string;
  /** Grundhelligkeit, −1 bis 1. */
  tone?: number;
  /** Seiten, auf denen Nägel sichtbar sind. Vorgabe vorn und rechts. */
  nails?: readonly ("vorn" | "rechts" | "links" | "hinten")[];
};
export type CrateParts = { wood: BufferGeometry; nails: BufferGeometry };

/**
 * Brett entlang X, Sichtseite +Z, 32 Dreiecke: nur die zwei vorderen Kanten sind gebrochen. Ein Schnitt in der Mitte,
 * sonst zöge sich die Verdeckung aus den Ecken über das ganze Brett.
 */
export function plank(kit: Kit, length: number, height: number, thick: number, tone: number, random: () => number): BufferGeometry {
  const c = Math.min(0.0045, thick * 0.3), h = height / 2, t = thick / 2, l = length / 2, points: number[] = [], index: number[] = [];
  const profile: V2[] = [[-t, -h], [t - c, -h], [t, -h + c], [t, h - c], [t - c, h], [-t, h]], n = profile.length;
  for (const x of [-l, 0, l]) for (const [z, y] of profile) points.push(x, y, z);
  for (let k = 0; k < 2; k++) for (let j = 0; j < n; j++) { const a = k * n + j, b = k * n + ((j + 1) % n); index.push(a, b, b + n, a, b + n, a + n); }
  for (let j = 1; j < n - 1; j++) index.push(0, j + 1, j, 2 * n, 2 * n + j, 2 * n + j + 1);
  const g = kit.uv(finish(orient({ points, index })), "grain", { along: "x", offset: [random() * 9, random() * 9] });
  kit.paint(g, { tone: Math.max(-1, Math.min(1, tone + (random() - 0.5) * 0.45)) });
  // Blank nur auf den Fasen, unterbrochen
  kit.paint(g, { wear: 0.8, where: ([x, y, z], n) => (Math.abs(n[1]) > 0.3 && Math.abs(n[2]) > 0.3 ? 0.25 + 0.7 * kit.noise(x * 7 + random() * 0.2, y * 9, z * 9) : 0) });
  g.userData.painted = true;
  return g;
}

/** Nagelkopf aus zehn Dreiecken, mehr sieht man aus dem Raum nicht. */
const nailHeads = (kit: Kit, at: readonly V3[], up: V3): BufferGeometry => {
  const one = kit.lathe([[0, -0.001], [0.0068, -0.001], [0, 0.0034]], { segments: 5, bevel: 0, crease: 70 });
  return kit.merge(at.map((p, i) => kit.place(kit.place(one, { rotate: [0, i * 31, 0] }), { at: p, up })));
};

export function crate(kit: Kit, { size: [w, h, d], boards, lid = false, seed, tone = 0, nails = ["vorn", "rechts"] }: Crate): CrateParts {
  const random = kit.rng(seed), T = 0.018, B = 0.02, gap = 0.003, parts: BufferGeometry[] = [], heads: BufferGeometry[] = [], top = lid ? h - T : h, high = (top - 0.012) / boards, rail = Math.min(0.075, w * 0.12);
  const at = (g: BufferGeometry, p: V3, turn: number, tilt = 0) => parts.push(kit.place(kit.place(g, { rotate: [0, 0, tilt] }), { at: p, rotate: [0, turn, 0] }));
  // Wände: Länge läuft auf der eigenen X-Achse, `turn` dreht sie an ihre Seite
  const walls: [name: "vorn" | "rechts" | "links" | "hinten", turn: number, length: number, off: number][] = [["vorn", 0, w, d / 2], ["hinten", 180, w, d / 2], ["rechts", 90, d, w / 2], ["links", -90, d, w / 2]];
  for (const [name, turn, length, off] of walls) {
    const s = Math.sin((turn * Math.PI) / 180), c = Math.cos((turn * Math.PI) / 180), put = (x: number, y: number, z: number): V3 => [c * x + s * z, y, -s * x + c * z], side = turn % 180 !== 0;
    // In geschlossenen Kisten sieht man von den abgewandten Wänden nichts
    if (lid && !nails.includes(name)) {
      const back = kit.bevelBox(length - (side ? 2 * B : 0), top, T, { bevel: 0 });
      back.userData.painted = true;
      at(kit.paint(back, { tone }), put(0, top / 2, off - B - T / 2), turn);
      continue;
    }
    for (let i = 0; i < boards; i++) {
      const y = 0.012 + high * (i + 0.5), z = off - B - T / 2 + (random() - 0.5) * 0.0025;
      at(plank(kit, length - 2 * rail - (side ? 2 * B : 0) + 0.002, high - gap, T, tone, random), put((random() - 0.5) * 0.004, y, z), turn, (random() - 0.5) * 0.35);
    }
    for (const x of [-1, 1]) {
      const bx = x * (length / 2 - rail / 2 - (side ? B : 0));
      at(kit.place(plank(kit, top, rail, B, tone - 0.12, random), { rotate: [0, 0, 90] }), put(bx, top / 2, off - B / 2), turn);
      if (nails.includes(name)) heads.push(nailHeads(kit, Array.from({ length: boards }, (_, i) => put(bx + (i % 2 ? 0.2 : -0.2) * rail, 0.012 + high * (i + 0.5 + (random() - 0.5) * 0.3), off)), [s, 0, c]));
    }
  }
  if (lid) {
    const n = Math.max(3, Math.round(d / 0.16)), deep = d / n;
    for (let i = 0; i < n; i++) at(kit.place(plank(kit, w + 0.012, deep - gap, T, tone + 0.08, random), { rotate: [-90, 0, 0] }), [(random() - 0.5) * 0.006, h - T / 2 + (random() - 0.5) * 0.002, -d / 2 + deep * (i + 0.5)], 0);
    heads.push(nailHeads(kit, Array.from({ length: n }, (_, i) => [-1, 1].map((x): V3 => [x * (w / 2 - rail / 2), h - 0.0006, -d / 2 + deep * (i + 0.5)])).flat(), [0, 1, 0]));
  }
  const floor = kit.place(kit.bevelBox(w - 2 * B - T, 0.02, d - 2 * B - T, { bevel: 0 }), { at: [0, 0.02, 0] });
  floor.userData.painted = true;
  return { wood: kit.merge(...parts, floor), nails: kit.merge(...heads) };
}
