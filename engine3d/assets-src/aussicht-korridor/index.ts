// Eine Landschaft hinter allen vier Fenstern des Korridors, je Tageszeit und Farbwelt eine Fassung. Ursprung: Raummitte am Fuß der Rückwand.
import type { BufferGeometry, Object3D } from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { defineAsset } from "../kit/index.ts";
import type { Hour } from "./brush.ts";
import { view } from "./land.ts";
import { disc } from "./sky.ts";

/** Nachbarn mit gleicher Farbe teilen sich ihre Ecken: gleiches Bild, weniger als die halbe Datei. Nur hier, das Modell des Lehrsaals bleibt, wie es gebacken ist. */
const joined = (painting: BufferGeometry): BufferGeometry => {
  const geometry = mergeVertices(painting, 1e-6), all = Array.from(geometry.index!.array);
  // Dreiecke ohne Fläche fallen beim Zusammenfassen auf eine Kante zusammen, die Prüfung der Modelle lehnt sie ab.
  return geometry.setIndex(all.filter((_, i) => { const [a, b, c] = all.slice(i - (i % 3), i - (i % 3) + 3); return a !== b && b !== c && a !== c; }));
};
const glow = <T extends Object3D>(o: T, value: number): T => { o.userData.glow = value; return o; };
/** Risse des Incendiums: Stärke. Mond: Material und Stärke. Die Sonne der Glut ist gemalt, im Silber steht keine am Himmel */
const LIT: Record<Exclude<Hour, "tag">, { cracks: number; disc?: readonly ["leuchten-mond", number] }> = {
  glut: { cracks: 1 }, abend: { cracks: 1.1, disc: ["leuchten-mond", 0.95] },
  silber: { cracks: 0.75 }, silbernacht: { cracks: 1.1, disc: ["leuchten-mond", 0.95] },
};

export default defineAsset({
  id: "aussicht-korridor",
  budget: { triangles: 95000, size: [88, 76, 41], tolerance: 14 },
  build(kit) {
    kit.ambient(false);
    const far = { castShadow: false }, scene = (hour: keyof typeof LIT): Object3D[] => {
      const { painting, cracks } = view(kit, hour), { disc: light, cracks: heat } = LIT[hour];
      return [kit.mesh(joined(painting), "bild", far), ...(light ? [glow(kit.mesh(disc(kit, hour), light[0], far), light[1])] : []), glow(kit.mesh(kit.merge(cracks), "leuchten-glut", far), heat)];
    };
    return kit.group(
      kit.part("aussicht-tag", kit.palette("nigredo", ...scene("glut")), kit.palette("albedo", ...scene("silber"))),
      kit.part("aussicht-abend", kit.palette("nigredo", ...scene("abend")), kit.palette("albedo", ...scene("silbernacht"))),
    );
  },
});
