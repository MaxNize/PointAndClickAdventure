// Was das Spiel der Bildkette in jedem Bild sagt: welches Licht im Dunst steht, welches Kontaktschatten wirft, welcher Boden spiegelt.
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
export function createSources(sun: DirectionalLight | undefined, depth: () => TextureNode): { set: SourceSetters; ask: Pick<ChainOptions, "shafts" | "contact" | "floor" | "floorEffects"> } {
  let shafts: ShaftSource | undefined = sun && shadowBox(sun), contact: ContactSource | undefined = shafts && { ...shafts, glow: shafts.lamp };
  let floor: FloorSource | undefined, effects: Effects | undefined;
  return {
    set: {
      setShafts(source) { shafts = source; },
      setContact(source) { contact = source; },
      setFloor(source) { floor = source; },
      setFloorEffects(next) { effects = next; },
    },
    ask: { shafts: () => shafts, contact: () => contact, floor: () => floor, floorEffects: () => effects && { ...effects(), depth: depth() } },
  };
}
