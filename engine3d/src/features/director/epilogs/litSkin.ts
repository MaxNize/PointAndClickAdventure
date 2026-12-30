// Aussehen mit `light` (FA-E-79): Lichtkegel, Kulisse, Gold, das aufsteigt, und leise Bewegung. Verbindet den Ablauf (blend.ts) mit dem
// Material (light.ts).
import { LinearFilter, LinearMipmapLinearFilter, NoColorSpace, SRGBColorSpace } from "three/webgpu";
import type { EpilogLook } from "../../../world/epilogSchema.ts";
import type { Slot } from "./blend.ts";
import { stirAt } from "./breath.ts";
import { drawMasks, drawOwn, maskSizeOf } from "./draw.ts";
import { blankIn, smooth, type Skin } from "./flatSkin.ts";
import { entry, layoutOf, poseKeys, reachOf, rises, swaying, type Layout, type Want } from "./layout.ts";
import { copyValues, createLight } from "./light.ts";

/** Kommt schnell und läuft weich aus */
const settle = (x: number) => 1 - (1 - x) ** 3;

export function litSkin(look: EpilogLook, sharp: () => number, calm: () => boolean): Skin {
  const space = (slot: Slot) => (slot === "own" ? SRGBColorSpace : NoColorSpace);
  // Ohne weichen Filter bekäme das Programm keinen Abtaster, und der gilt danach auch für die Zeichnung.
  const blank = (slot: Slot) => { const t = blankIn(space(slot)); t.magFilter = t.minFilter = LinearFilter; return t; };
  const lit = createLight(look, blank), { now, before } = lit.slots;
  let time = 0;
  const setNow = (want: Want, last: Want | undefined): Layout => {
    const layout = layoutOf(look, want, last), pose = poseKeys(layout), old = last && poseKeys(layoutOf(look, last)), sways = swaying(layout);
    // Was genau so stehen bleibt, kommt nicht noch einmal an.
    now.moves.value.set(Number(pose.set !== old?.set), Number(pose.figures !== old?.figures));
    now.sways.value.set(1, Number(sways));
    now.reach.value.set(...reachOf(layout));
    now.color.value.set(layout.light);
    return layout;
  };
  return {
    material: lit.material, maps: lit.maps, blank,
    rules: { keyOf: (want) => JSON.stringify([want.figures, entry(look.pictures, want.picture)]), rises: (want, last) => !calm() && rises(want, last) },
    // Die eigene Farbe ist flach, ihren Rand schneidet die Maske: Halb so fein genügt.
    canvas: (slot) => maskSizeOf(look, sharp() * (slot === "own" ? 0.5 : 1)),
    prepare(t, slot) {
      t.colorSpace = space(slot); t.generateMipmaps = slot !== "own";
      t.minFilter = slot === "own" ? LinearFilter : LinearMipmapLinearFilter;
    },
    paint(slot, c, want, last) { if (slot === "own") drawOwn(c, look, layoutOf(look, want)); else drawMasks(c, look, setNow(want, last)); },
    keep() { copyValues(now, before); },
    follow(flow, dt) {
      time += dt;
      const still = calm() || look.light!.still === true, stir = stirAt(time, still);
      lit.on.value = smooth(flow.light); lit.blend.value = smooth(flow.blend); lit.own.value = smooth(flow.own); lit.breath.value = stir.light;
      now.fill.value = flow.fill; before.fill.value = flow.fillBefore;
      // Mit `still` steht das neue Bild am Ort. Es meldet aber beim Überblenden, was sich ändert, sonst zöge es Schlieren (light.ts).
      lit.travel.value = Number(!still);
      now.arrive.value = still && flow.blend === 1 ? 1 : settle(flow.arrive); before.arrive.value = still ? 1 : settle(flow.arriveBefore);
      lit.figures.value.set(...stir.figures); lit.set.value.set(...stir.set);
    },
  };
}
