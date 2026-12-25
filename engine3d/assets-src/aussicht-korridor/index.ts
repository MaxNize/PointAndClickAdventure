// Eine Landschaft hinter allen vier Fenstern des Korridors, je Tageszeit eine Fassung. Ursprung: Raummitte am Fuß der Rückwand.
import type { Object3D } from "three";
import { defineAsset } from "../kit/index.ts";
import type { Hour } from "./brush.ts";
import { view } from "./land.ts";
import { disc } from "./sky.ts";

const glow = <T extends Object3D>(o: T, value: number): T => { o.userData.glow = value; return o; };

export default defineAsset({
  id: "aussicht-korridor",
  budget: { triangles: 90000, size: [88, 76, 41], tolerance: 14 },
  build(kit) {
    kit.ambient(false);
    const far = { castShadow: false }, scene = (hour: Hour) => {
      const { painting, cracks } = view(kit, hour), day = hour === "tag";
      return kit.part(`aussicht-${hour}`, kit.mesh(painting, "bild", far), glow(kit.mesh(disc(kit, hour), day ? "leuchten-kristall" : "leuchten-mond", far), day ? 6 : 0.95), glow(kit.mesh(kit.merge(cracks), "leuchten-glut", far), day ? 0.75 : 1.1));
    };
    return kit.group(scene("tag"), scene("abend"));
  },
});
