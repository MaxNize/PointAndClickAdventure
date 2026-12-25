// Tür des Raums (`door`, FA-E-41). Vor ihrer Marke bleibt sie, wie sie war, nach der Szene ist sie wieder zu.
import type { Stage } from "../../../../world/stage.ts";
import type { PlayOf } from "../../../../world/sceneSchema.ts";
import { curveNow, type Playing } from "./playing.ts";

export function createDoor({ door, mark, open }: PlayOf<"door">, stage: Pick<Stage, "setDoor">): Playing {
  let moved = false;
  return {
    update({ since }) {
      const value = curveNow(open, mark, since);
      if (value === undefined) return;
      moved = true;
      stage.setDoor(door, value);
    },
    end({ next }) {
      if (moved && !next?.plays?.some((p) => p.do === "door" && p.door === door)) stage.setDoor(door, 0);
      moved = false;
    },
  };
}
