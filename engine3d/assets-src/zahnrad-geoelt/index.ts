// Gegenstand „Geöltes Zahnrad“: dieselbe Form wie das trockene, poliert, mit goldenem Öl in Feld, Nasen und Tropfen.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import type { Kit, V2, V3 } from "../kit/index.ts";
import { FACE, HUB, run, TIP, WEB, wheel } from "../zahnrad/wheel.ts";

const polar = (deg: number, r: number, z: number): V3 => [Math.cos((deg * Math.PI) / 180) * r, TIP + Math.sin((deg * Math.PI) / 180) * r, z];

/** Ölsee unten im Feld zwischen Nabe und Kranz: waagerechter Spiegel, gewölbter Rand. */
function pool(kit: Kit, z: number, level: number) {
  const r = WEB.outer + 0.003, half = (Math.acos(level / r) * 180) / Math.PI, arc = (radius: number, from: number, to: number, n: number): V2[] => Array.from({ length: n + 1 }, (_, i): V2 => { const a = ((from + ((to - from) * i) / n) * Math.PI) / 180; return [Math.cos(a) * radius, Math.sin(a) * radius]; });
  const inner = HUB.radius - 0.001, open = level < inner ? (Math.acos(level / inner) * 180) / Math.PI : 0;
  return kit.place(kit.extrude([...arc(r, 270 - half, 270 + half, 10), ...(open ? arc(inner, 270 + open, 270 - open, 5) : [])], { depth: 0.0035, bevel: 0.0016, segments: 1, rim: 0 }), { at: [0, TIP, z] });
}

const drop = (kit: Kit, at: V3, r: number) => kit.place(kit.lathe([[0, -r], [r * 0.7, -r * 0.72], [r, 0], [r * 0.72, r * 0.75], [r * 0.3, r * 1.6], [0, r * 2.3]], { segments: 10, bevel: 0, crease: 180 }), { at });

export default defineAsset({
  id: "zahnrad-geoelt",
  budget: { triangles: 3000, size: [0.281, 0.284, 0.053], tolerance: 0.015 },
  build(kit) {
    kit.ambient({ growth: 0, distance: 0.05, wall: false });
    const g = wheel(kit);
    g.userData.painted = true;
    kit.paint(g, { wear: 1 });
    // Altes Fett bleibt in den Zahnlücken und im Feld, das hebt die blanken Flächen heraus
    kit.paint(g, { dirt: 0.42, where: ([x, y, z]) => { const r = Math.hypot(x, y - TIP); return Math.abs(z) < WEB.face + 0.002 && r > HUB.radius + 0.002 && r < WEB.outer ? 1 : r > 0.09 && r < 0.112 && Math.abs(z) < FACE - 0.002 ? 0.8 : 0; } });
    // Öl leuchtet schwach golden, der Tropfen kräftig: gleiche Farbe wie an Huberts Kanne
    const f = FACE + 0.0004, shine = (geometry: BufferGeometry, glow: number) => { const m = kit.mesh(geometry, "leuchten-gold", { castShadow: false }); m.userData.glow = glow; return m; };
    return kit.group(
      kit.mesh(g, "stahl-blank"),
      kit.part("oel", shine(kit.merge(pool(kit, WEB.face - 0.0005, 0.055), run(kit, [polar(-38, 0.087, f), polar(-40, 0.1, f), polar(-46, 0.114, f), polar(-48, 0.13, f)], 0.0125), run(kit, [polar(150, 0.11, f), polar(157, 0.1, f), polar(163, 0.094, f)], 0.0095)), 0.13)),
      kit.part("tropfen", shine(kit.merge(drop(kit, [0.0905, 0.0225, 0.0165], 0.0105), drop(kit, [0.104, 0.0445, -0.006], 0.0055)), 0.27)),
      kit.marker("anchor", "griff", [0, TIP, 0]),
    );
  },
});
