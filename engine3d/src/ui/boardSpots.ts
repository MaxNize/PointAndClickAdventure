// Klickziele eines Bretts in der 3D-Szene (FA-E-68): Mitte des Klickkörpers im Fenster. Die Kamera bewegt sich, deshalb je Bild neu.
import { Box3, Vector3 } from "three";
import type { Spots } from "@engine/render/Board/index.ts";
import type { Game } from "../app/startGame.ts";

export function boardSpots({ ctx: { stage }, toScreen, onFrame }: Pick<Game, "ctx" | "toScreen" | "onFrame">): Spots {
  const box = new Box3(), middle = new Vector3();
  return {
    at(hotspot) {
      const target = stage.active.targets.find((o) => o.userData.target === hotspot);
      return target && toScreen(box.setFromObject(target).getCenter(middle));
    },
    follow: onFrame,
  };
}
