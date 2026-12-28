// Der Sand: gemalt (`bild`), damit seine Kante im dunklen Saal klar bleibt und das kühle Fenster ihn nicht grau spiegelt.
import type { BufferGeometry, Mesh } from "three";
import type { V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { DEEP, FLOOR, HOLE, NECK, PEAK, R, sandAt } from "./form.ts";

const ROWS = 26, SEGMENTS = 72;
type Tones = { dark: string; mid: string; light: string };
const BODY: Tones = { dark: "#8a5a26", mid: "#f0c678", light: "#fff3cf" };

/** Kühles Fenster hinten links, Raum vorn: links und oben hell, rechts dunkel. Dazu Körner und feine Schichten. */
function grains(kit: Kit, g: BufferGeometry, { dark, mid, light }: Tones): BufferGeometry {
  kit.paintColor(g, dark, { occlusion: 0.4 });
  kit.paintColor(g, mid, { occlusion: 0.4, where: (_, [a, b, c]) => 0.6 + 0.3 * b + 0.2 * c - 0.52 * a });
  kit.paintColor(g, light, { occlusion: 0.4, where: (_, [a, b, c]) => Math.max(0, 0.75 * b - 0.6 * a + 0.12 * c - 0.1) });
  kit.paintColor(g, dark, { occlusion: 0.4, where: ([x, y, z]) => 0.6 * Math.max(0, kit.noise(x * 260, y * 420, z * 260) - 0.5) });
  g.userData.painted = true;
  return g;
}

/** Oben: das volle Paraboloid, Ursprung im Hals. Die Oberfläche hat eine Mulde, dort rinnt er ab. */
export function above(kit: Kit): Mesh {
  const side = Array.from({ length: ROWS }, (_, i): V2 => { const h = DEEP * ((i + 1) / ROWS) ** 1.5; return [sandAt(h) * 0.992, h]; });
  const dip: V2[] = [[R * 0.9, DEEP - 0.002], [R * 0.7, DEEP - 0.007], [R * 0.45, DEEP - 0.0145], [R * 0.2, DEEP - 0.022], [0, DEEP - 0.025]];
  return kit.mesh(grains(kit, kit.lathe([[0, 0], ...side, ...dip], { segments: SEGMENTS, bevel: 0, crease: 40 }), BODY), "bild", { castShadow: false });
}

/** Unten: der volle Kegel, Ursprung am Boden. Die Flanken hängen etwas durch, die Spitze ist rund. */
export function heap(kit: Kit): Mesh {
  const flank = kit.curve([[R * 0.985, 0.003], [R * 0.78, 0.024], [R * 0.52, 0.056], [R * 0.27, 0.091], [R * 0.1, 0.115], [0, PEAK]], 5);
  const cone = kit.deform(kit.lathe([[0, 0], [R * 0.97, 0], ...flank], { segments: SEGMENTS, bevel: 0, crease: 50 }), (p) => { const k = 1 - 0.045 * Math.max(0, kit.noise(p.x * 45, p.y * 45, p.z * 45) - 0.35) * Math.min(1, p.y / 0.02); p.x *= k; p.z *= k; });
  return kit.mesh(grains(kit, cone, BODY), "bild", { castShadow: false });
}

/** Der Strahl reicht bis zum Boden, der wachsende Kegel verdeckt sein Ende. */
export function stream(kit: Kit): Mesh {
  const top = NECK + 0.004, n = 40, thread = kit.lathe([[0, FLOOR + 0.001], ...Array.from({ length: n }, (_, i): V2 => { const t = i / (n - 1), y = FLOOR + 0.001 + (top - FLOOR - 0.001) * t; return [HOLE * (0.72 - 0.16 * t) * (0.93 + 0.14 * kit.noise(3, y * 420, 7)), y]; }), [0, top]], { segments: 10, bevel: 0, crease: 80 });
  thread.userData.painted = true;
  return kit.mesh(kit.paintColor(kit.paintColor(thread, "#f2cf8c", { occlusion: 0 }), "#fff8e2", { occlusion: 0, where: ([, y], [a]) => 0.55 - 0.6 * a + 0.5 * (kit.noise(1, y * 240, 2) - 0.5) }), "bild", { castShadow: false });
}
