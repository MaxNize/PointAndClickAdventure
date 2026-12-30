// Spur auf der Schulbank: Auch hier fehlt Staub, aber der Rand der Lücke läuft weich aus. Der Staub liegt links neben den Blättern und ein Stück darunter.
import { defineAsset } from "../kit/index.ts";
import { dust, ragged, smooth } from "../r01-spur-pult/film.ts";

const SIZE = [0.34, 0.21] as const, MID = [-0.115, -0.012] as const;

export default defineAsset({
  id: "r01-spur-bank",
  budget: { triangles: 20000, size: [0.28, 0.003, 0.175], tolerance: 0.03 },
  build(kit) {
    kit.ambient(false);
    const edge = ragged(kit, SIZE, 0.055, 21), loose = (x: number, z: number) => 3 * smooth(0.028, 0.088, Math.hypot(x + 0.008, z * 1.2)) - 0.3 - 1.9 * kit.noise(x * 115, z * 115, 23) - 0.5 * kit.noise(x * 28, z * 28, 24);
    // Die Platte fällt vorn um 2 mm ab
    const field = dust(kit, { size: SIZE, step: 0.003, high: 0.0011, ground: (_, z) => -0.0101 - 0.03 * Math.max(0, z + MID[1] - 0.065), amount: (x, z) => Math.min(edge(x, z), loose(x, z)) }, 25);
    return kit.group(
      kit.part("staub-bank", kit.mesh(kit.place(field, { at: [MID[0], 0, MID[1]] }), "stein", { castShadow: false })),
      kit.hotspot("hotspot-spur-bank", kit.place(kit.bevelBox(0.38, 0.1, 0.28, { bevel: 0 }), { at: [0, 0.03, 0] })),
    );
  },
});
