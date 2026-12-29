// Was das Spiel der Bildkette in jedem Bild sagt: welches Licht im Dunst steht, welches Kontaktschatten wirft, welcher Boden spiegelt, ob Licht blendet.
// Alles nur Werte. Die Kette fragt sie je Bild neu, ein Wechsel übersetzt kein Programm.
import type { DirectionalLight, TextureNode } from "three/webgpu";
import type { ChainOptions } from "./chain.ts";
import type { ContactSource } from "./contact.ts";
import type { FloorEffects, FloorSource } from "./floorMirror.ts";
import { shadowBox, type ShaftSource } from "./shafts.ts";

type Effects = () => Omit<FloorEffects, "depth">;

export type SourceHooks = {
  /** Teilchen mit eigenem Durchgang, die auch im Spiegelbild des Bodens stehen sollen. In jedem Bild neu gefragt. */
  setFloorEffects(effects: Effects | undefined): void;
  /** Blendet gerade Licht? Dann hält die Kantenglättung im Stand nicht am alten Bild fest (`Smoothing.follow`). Gilt nur für das nächste Bild: Steht die Zeit mitten in der Blende, sagt es niemand mehr, und das Bild wird wieder scharf. Setzt features/light. */
  followLight(on: boolean): void;
};
export type SourceSetters = SourceHooks & {
  /** Welches Licht im Dunst steht. `undefined`: keine Lichtbahnen, keine Kosten. */
  setShafts(source: ShaftSource | undefined): void;
  /** Welches Licht Kontaktschatten wirft. `undefined`: keine, ohne Kosten. */
  setContact(source: ContactSource | undefined): void;
  /** Welcher Boden den Raum spiegelt. `undefined`: keiner, ohne Kosten. */
  setFloor(source: FloorSource | undefined): void;
};

/** `sun`: Licht für den Anfang, bis das Spiel eines setzt. `depth`: Tiefe der Szene, an der sich die Teilchen verdecken. */
export function createSources(sun: DirectionalLight | undefined, depth: () => TextureNode): { set: SourceSetters; ask: Pick<ChainOptions, "shafts" | "contact" | "floor" | "floorEffects" | "blending"> } {
  let shafts: ShaftSource | undefined = sun && shadowBox(sun), contact: ContactSource | undefined = shafts && { ...shafts, glow: shafts.lamp };
  let floor: FloorSource | undefined, effects: Effects | undefined, blending = false;
  return {
    set: {
      setShafts(source) { shafts = source; },
      setContact(source) { contact = source; },
      setFloor(source) { floor = source; },
      setFloorEffects(next) { effects = next; },
      followLight(on) { blending = on; },
    },
    ask: { shafts: () => shafts, contact: () => contact, floor: () => floor, blending: () => { const now = blending; blending = false; return now; }, floorEffects: () => effects && { ...effects(), depth: depth() } },
  };
}
