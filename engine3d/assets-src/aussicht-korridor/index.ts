// Eine Landschaft hinter allen vier Fenstern des Korridors, je Tageszeit und Farbwelt eine Fassung. Ursprung: Raummitte am Fuß der Rückwand.
import type { Object3D } from "three";
import { defineAsset } from "../kit/index.ts";
import { type Hour, joined } from "./brush.ts";
import { view } from "./land.ts";
import { disc } from "./sky.ts";

const glow = <T extends Object3D>(o: T, value: number): T => { o.userData.glow = value; return o; };
/** Risse des Incendiums: Stärke. Mond: Material und Stärke. Die Sonne der Glut ist gemalt, in den Kapiteln danach steht keine am Himmel */
const LIT: Record<Exclude<Hour, "tag">, { cracks: number; disc?: readonly ["leuchten-mond", number] }> = {
  glut: { cracks: 1 }, abend: { cracks: 1.1, disc: ["leuchten-mond", 0.95] },
  silber: { cracks: 0.75 }, silbernacht: { cracks: 1.1, disc: ["leuchten-mond", 0.95] },
  schwefel: { cracks: 0.75 }, schwefelnacht: { cracks: 1.1, disc: ["leuchten-mond", 0.95] },
  kupfer: { cracks: 0.8 }, kupfernacht: { cracks: 1.1, disc: ["leuchten-mond", 0.95] },
};

export default defineAsset({
  id: "aussicht-korridor",
  budget: { triangles: 190000, size: [88, 76, 41], tolerance: 14 },
  build(kit) {
    kit.ambient(false);
    const far = { castShadow: false }, scene = (hour: keyof typeof LIT): Object3D[] => {
      const { painting, cracks } = view(kit, hour), { disc: light, cracks: heat } = LIT[hour];
      return [kit.mesh(joined(painting), "bild", far), ...(light ? [glow(kit.mesh(disc(kit, hour), light[0], far), light[1])] : []), glow(kit.mesh(kit.merge(cracks), "leuchten-glut", far), heat)];
    };
    return kit.group(
      kit.part("aussicht-tag", kit.palette("nigredo", ...scene("glut")), kit.palette("albedo", ...scene("silber")), kit.palette("citrinitas", ...scene("schwefel")), kit.palette("rubedo", ...scene("kupfer"))),
      kit.part("aussicht-abend", kit.palette("nigredo", ...scene("abend")), kit.palette("albedo", ...scene("silbernacht")), kit.palette("citrinitas", ...scene("schwefelnacht")), kit.palette("rubedo", ...scene("kupfernacht"))),
    );
  },
});
