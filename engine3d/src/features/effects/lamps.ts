// Licht am Ort fallender Flocken, für Staub (roomDust.ts) und Splitter (shards.ts): was die Lampen eines Platzes dort geben und was ohne Richtung aus der Luft kommt.
import { Vector3, type Light } from "three/webgpu";
import { addAir } from "../../render/baked/air.ts";
import type { LightGroup, Stage, StageRoom } from "../../world/stage.ts";
import { FLASH } from "../light/slots.ts";
import { createLightSample, sampleLights, type LightSample } from "./lightSample.ts";

export type Lamps = { /** `spot` raumlokal. `air` ist nur der Anteil ohne Richtung. Beide gelten bis zum nächsten Aufruf. */ at(spot: Vector3): { readonly light: LightSample; readonly air: LightSample } };

/** `group`: Platz, dessen Licht die Flocken haben. Der gemeinsame der Figuren steht in der Welt, die der Räume stehen raumlokal. */
export function createLamps(stage: Pick<Stage, "lights">, room: Pick<StageRoom, "id" | "group">, group: LightGroup): Lamps {
  const sample = { light: createLightSample(), air: createLightSample() }, at = new Vector3();
  let from: readonly Light[] | undefined, all: readonly Light[] = [], ambient: readonly Light[] = [];
  return {
    at(spot) {
      const now = stage.lights(group);
      // Neu ausgewählt wird nur, wenn die Bühne eine andere Liste hat
      if (now !== from) { from = now; all = now.filter((l) => l.name !== FLASH); ambient = all.filter((l) => "isAmbientLight" in l || "isHemisphereLight" in l); }
      at.copy(spot); if (group === "shared") at.applyMatrix4(room.group.matrixWorld);
      sampleLights(all, at, sample.light); addAir(room.group, spot, sample.light.ambient);
      sampleLights(ambient, at, sample.air); addAir(room.group, spot, sample.air.ambient);
      return sample;
    },
  };
}
