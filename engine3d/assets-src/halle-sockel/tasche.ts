// Tasche mit Knäuel, daraus hängt ein Faden: über den Rock und unter dem Saum frei weiter. Alles aus demselben Gold wie die Statue.
import type { BufferGeometry } from "three";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { gild } from "./figur.ts";

/** Tasche in Metern ab den Füßen: Mitte, halbe Breite, Unterkante, Öffnung. `belly`: So weit steht sie an der Öffnung ab. */
const POCKET = { x: -0.074, half: 0.032, low: 0.79, top: 0.868, belly: 0.008 } as const;
/** Ab `hem` hängt der Faden frei, bei `end` hört er auf */
export const THREAD = { radius: 0.0021, hem: 0.668, end: 0.33 } as const;
type Front = (x: number, y: number) => number;

/** Vorderste Fläche an einer Stelle */
export function frontOf(cloth: readonly BufferGeometry[]): Front {
  const faces = cloth.flatMap((g) => { const p = g.attributes.position!, index = g.index!.array; return Array.from({ length: index.length / 3 }, (_, t) => [0, 1, 2].map((k): V3 => { const v = index[t * 3 + k]!; return [p.getX(v), p.getY(v), p.getZ(v)]; })); });
  return (x, y) => {
    let z = -Infinity;
    for (const [a, b, c] of faces as [V3, V3, V3][]) {
      const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      if (Math.abs(area) < 1e-12) continue;
      const u = ((b[0] - x) * (c[1] - y) - (b[1] - y) * (c[0] - x)) / area, v = ((c[0] - x) * (a[1] - y) - (c[1] - y) * (a[0] - x)) / area;
      if (u >= 0 && v >= 0 && u + v <= 1) z = Math.max(z, u * a[2] + v * b[2] + (1 - u - v) * c[2]);
    }
    return z;
  };
}

/** Gerade quer über die Falten, die vorderste berührt sie gerade */
function rowOf(front: Front, y: number): (x: number) => number {
  const { x: mid, half } = POCKET, [a, b] = [front(mid - half, y), front(mid + half, y)], line = (x: number) => a + ((b - a) * (x - mid + half)) / (2 * half);
  const lift = Math.max(...Array.from({ length: 17 }, (_, i) => mid - half + (i * half) / 8).map((x) => front(x, y) - line(x)));
  return (x) => line(x) + lift;
}

export function pocket(kit: Kit, front: Front): { gold: BufferGeometry; thread: BufferGeometry } {
  const { x: mid, half, low, top, belly } = POCKET, [below, above] = [rowOf(front, low), rowOf(front, top)];
  /** Lage der Tasche: unten und an den Seiten auf dem Rock, oben offen */
  const lay: Front = (x, y) => { const v = Math.min(1, Math.max(0, (y - low) / (top - low))); return below(x) * (1 - v) + above(x) * v + belly * Math.max(0, 1 - ((x - mid) / half) ** 2) * v ** 0.7; };
  const slab = (w: number, y0: number, y1: number, d: number) => kit.deform(kit.refine(kit.place(kit.bevelBox(w, y1 - y0, d, { bevel: 0.0012, segments: 1 }), { at: [mid, (y0 + y1) / 2, 0] }), 0.022), (p) => { p.x = mid + (p.x - mid) * (1 - 0.24 * Math.max(0, 1 - (p.y - low) / 0.05) ** 2); p.z += lay(p.x, p.y); });
  const r = 0.015, ball: V3 = [mid + 0.002, top + 0.002, above(mid) + 0.001], random = kit.rng("halle-sockel-knaeuel");
  const loops = Array.from({ length: 5 }, (_, i) => { const at = Array.from({ length: 10 }, (_, k): V3 => [Math.cos((k / 5) * Math.PI) * r, Math.sin((k / 5) * Math.PI) * r, 0]); return kit.place(kit.place(kit.tube(at, 0.0024, { radial: 4, closed: true, crease: 80 }), { rotate: [random() * 180, i * 36, 0] }), { at: ball }); });
  const core = kit.place(kit.lathe([[0, -r], [r * 0.7, -r * 0.7], [r, 0], [r * 0.7, r * 0.7], [0, r]], { segments: 8, bevel: 0, crease: 80 }), { at: ball });
  // Der Faden kommt aus dem Knäuel, legt sich über den Rand und fällt. Auf dem Stoff liegt er auf, darunter hängt er im Lot und kringelt sich am Ende.
  const x = mid + 0.012, wide = (at: number, y: number) => Math.max(...[-0.004, 0, 0.004].map((d) => front(at + d, y)));
  const sway = (y: number) => x + 0.003 * Math.sin(y * 38), path: V3[] = [[x - 0.006, top + 0.012, ball[2] + 0.012], [x, top + 0.007, lay(x, top) + 0.002]];
  for (let y = top - 0.004; y > low + 0.004; y -= 0.018) path.push([sway(y), y, lay(x, y) + 0.0045 + THREAD.radius]);
  let z = 0;
  for (let y = low - 0.006; y > THREAD.hem; y -= 0.014) { z = Math.max(z, wide(x, y) + THREAD.radius + 0.001); path.push([sway(y), y, z]); }
  for (let y = THREAD.hem; y > THREAD.end; y -= 0.022) path.push([sway(y), y, z]);
  const curl = Array.from({ length: 8 }, (_, i): V2 => [Math.sin(i * 0.75) * 0.009, -Math.sin(i * 0.4) * 0.016]), [ex, , ez] = path.at(-1)!;
  path.push(...curl.map(([a, b]): V3 => [ex + a, THREAD.end + b, ez]));
  return { gold: kit.merge(gild(kit, kit.merge(slab(half * 2, low, top, 0.004), slab(half * 2 + 0.002, top - 0.009, top, 0.006)), -0.4), gild(kit, kit.merge(core, ...loops), 0)), thread: gild(kit, kit.tube(path, THREAD.radius, { radial: 4, crease: 80 }), 0.35) };
}
