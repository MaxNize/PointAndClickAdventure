// Gegenstand „Zahnrad“, frisch aus dem Spender: mattes Eisen, Staub, Flugrost, eine Spinnwebe im Feld. Kein Glanz.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import type { Kit, V3 } from "../kit/index.ts";
import { FACE, TIP, WEB, wheel } from "./wheel.ts";

/** Spinnwebe zwischen Nabe und Kranz: Speichen, dazwischen durchhängende Fäden. */
function cobweb(kit: Kit): BufferGeometry {
  const spokes = [20, 43, 68], at = (deg: number, r: number, z = 0): V3 => [Math.cos((deg * Math.PI) / 180) * r, TIP + Math.sin((deg * Math.PI) / 180) * r, WEB.face + 0.0035 + z];
  const thread = (points: V3[]) => kit.tube(points, 0.00055, { radial: 3 }), out = spokes.map((a) => thread([at(a, WEB.inner - 0.001, 0.004), at(a + 2, WEB.outer + 0.004, 0.003)]));
  for (const r of [0.062, 0.073]) for (let i = 0; i < spokes.length - 1; i++) out.push(thread([at(spokes[i] + 1, r), at((spokes[i] + spokes[i + 1]) / 2, r - 0.0035, -0.001), at(spokes[i + 1] + 1, r)]));
  return kit.merge(out);
}

/** Staubflocken: unregelmäßige kleine Klumpen, die auf dem Zahn oben rechts liegen. */
function fluff(kit: Kit): BufferGeometry {
  const lumps: [V3, number][] = [[[0.0735, TIP + 0.1175, 0.004], 0.0125], [[0.0855, TIP + 0.112, -0.001], 0.0085], [[0.066, TIP + 0.119, 0.0105], 0.0065], [[0.045, TIP - 0.0665, WEB.face + 0.002], 0.006], [[0.0385, TIP - 0.0705, WEB.face + 0.002], 0.0045]];
  return kit.merge(lumps.map(([at, r], i) => kit.place(kit.deform(kit.lathe([[0, -r], [r * 0.75, -r * 0.62], [r, 0.02 * r], [r * 0.72, r * 0.66], [0, r]], { segments: 8, bevel: 0, crease: 180 }), (p) => { const k = 0.72 + 0.6 * kit.noise(p.x * 160 + i * 9, p.y * 160, p.z * 160); p.set(p.x * k, p.y * k * 0.8, p.z * k); }), { at })));
}

export default defineAsset({
  id: "zahnrad",
  budget: { triangles: 3000, size: [0.281, 0.284, 0.053], tolerance: 0.01 },
  build(kit) {
    kit.ambient({ growth: 0, distance: 0.05, wall: false });
    const g = wheel(kit);
    g.userData.painted = true;
    // Trocken: keine blanken Flanken, Staub und Rost in Kehlen, nur wo Finger anfassen, kommt das Eisen durch
    kit.paint(g, { dirt: 0.5, where: ([x, y, z]) => (Math.abs(z) < FACE - 0.004 ? 0.75 : 0.25) * (0.4 + kit.noise(x * 22, y * 22, z * 22)) });
    kit.paint(g, { wear: 0.4, where: ([x, y, z]) => (Math.hypot(x, y - TIP) > 0.13 && Math.abs(z) > FACE - 0.003 ? kit.noise(x * 30, y * 30, z * 30, 4) : 0) });
    const dust = kit.paint(kit.merge(cobweb(kit), fluff(kit)), { tone: 1 });
    dust.userData.painted = true;
    return kit.group(kit.mesh(g, "eisen-matt"), kit.mesh(dust, "eisen-matt", { castShadow: false }), kit.marker("anchor", "griff", [0, TIP, 0]));
  },
});
