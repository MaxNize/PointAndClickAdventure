// Meteorkruste am Fuß des Splitters: beim Fallen geschmolzen, mit Mulden wie Daumenabdrücke (Regmaglypten), dazu Zungen,
// die am Kristall hinaufgeflossen und dort erstarrt sind.
import { BufferAttribute, IcosahedronGeometry, Vector3, type BufferGeometry } from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import type { Kit, V3 } from "../kit/index.ts";

/** Mitte und Halbachsen in Metern */
const AT = new Vector3(0.001, -0.1, 0), HALF = new Vector3(0.031, 0.026, 0.028);
const DENTS = 34;

/** Oberfläche der Kruste in einer Richtung. */
function surface(kit: Kit): (d: Vector3) => Vector3 {
  // Mulden gleichmäßig, aber nicht regelmäßig verteilt (goldener Winkel mit Zufall)
  const rnd = kit.rng("kruste"), dents = Array.from({ length: DENTS }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / DENTS + (rnd() - 0.5) * 0.12, a = i * 2.39996 + (rnd() - 0.5) * 0.7, r = Math.sqrt(Math.max(0, 1 - y * y));
    return { way: new Vector3(Math.cos(a) * r, y, Math.sin(a) * r).normalize(), size: 0.3 + 0.22 * rnd(), deep: 0.12 + 0.13 * rnd() };
  });
  return (d) => {
    let r = 1 + 0.2 * (kit.noise(d.x * 1.6 + 3, d.y * 1.6, d.z * 1.6) - 0.5) + 0.035 * (kit.noise(d.x * 9, d.y * 9, d.z * 9) - 0.5);
    for (const { way, size, deep } of dents) { const t = 1 - d.distanceTo(way) / size; if (t > 0) r -= deep * t * t * (3 - 2 * t); }
    const v = d.clone().multiply(HALF).multiplyScalar(r);
    // Zungen: nach oben gezogene Stellen rings um den Kristall
    const around = Math.atan2(d.x, d.z), tongue = Math.max(0, kit.noise(Math.cos(around) * 2.6 + 5, Math.sin(around) * 2.6, 2.5) - 0.42) * 2.1, rise = Math.max(0, d.y - 0.05) * Math.max(0, 1 - Math.abs(d.y - 0.5) / 0.5);
    v.y += 0.055 * rise * tongue; v.x *= 1 - 0.25 * rise; v.z *= 1 - 0.25 * rise;
    return v.add(AT);
  };
}

/** `detail`: Feinheit des Netzes, für kleine Stücke in der Ferne genügt weniger */
export function crust(kit: Kit, detail = 34): BufferGeometry {
  const g = new IcosahedronGeometry(1, detail), at = surface(kit), d = new Vector3();
  g.deleteAttribute("uv"); g.deleteAttribute("normal");
  const lumpy = mergeVertices(g, 1e-5), p = lumpy.getAttribute("position");
  for (let i = 0; i < p.count; i++) { const v = at(d.fromBufferAttribute(p, i).normalize()); p.setXYZ(i, v.x, v.y, v.z); }
  lumpy.computeVertexNormals();
  return lumpy.setAttribute("uv", new BufferAttribute(new Float32Array(p.count * 2), 2));
}

/** Risse in der Kruste, durch die das Licht des Kristalls dringt: vom Rand hinab, dabei schmaler, mit ein, zwei Ästen. */
export function cracks(kit: Kit): BufferGeometry {
  const rnd = kit.rng("risse"), at = surface(kit), all: BufferGeometry[] = [];
  const run = (around: number, up: number, steps: number, width: number, drift: number) => {
    const path: V3[] = [];
    for (let i = 0, a = around, e = up; i < steps; i++) {
      const v = at(new Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)));
      path.push([v.x, v.y, v.z]);
      if (i === Math.floor(steps * 0.45) && steps > 7) run(a, e, steps - i - 2, width * 0.7, -drift * 2);
      a += drift + (rnd() - 0.5) * 0.24; e -= 0.075 + rnd() * 0.05;
    }
    all.push(kit.tube(path, width, { radial: 5, bend: 0, taper: (t) => (1 - t) ** 0.8 + 0.12 }));
  };
  for (let i = 0; i < 9; i++) run(i * 0.698 + rnd() * 0.35, 0.72, 6 + Math.floor(rnd() * 7), 0.00036 + 0.0003 * rnd(), (rnd() - 0.5) * 0.14);
  return kit.merge(...all);
}
