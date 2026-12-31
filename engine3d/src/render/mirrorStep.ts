// Spiegelung in der Bildkette: Strahlen durch das Bild (mirror.ts) und das Spiegelbild des Bodens (floorMirror.ts), je nachdem, was
// die Stufe hat. Steht vor dem Dunst, denn der liegt vor den Flächen und nicht in ihnen.
import type { Node, TextureNode } from "three/webgpu";
import { vec4 } from "three/tsl";
import type { ChainOptions } from "./chain.ts";
import { FloorMirrorNode } from "./floorMirror.ts";
import { FloorMotionNode } from "./floorMotion.ts";
import { createMirror } from "./mirror.ts";
import { FLOOR, type Quality } from "./quality.ts";

/** Was die Kette sich merkt: Knoten zum Aufräumen und Werte, die mit der Stufe wechseln */
type Keep = { own<T extends object>(node: T): T; tuners: ((q: Quality) => void)[] };

export type MirrorStep = {
  /** Legt die Spiegelung über das Bild. Spiegelt die Stufe nichts, kommt es zurück, wie es war. */
  over(below: Node<"vec4">): Node<"vec4">;
  /** Bewegung für den Kantenfilter, im Boden die des Spiegelbilds. Nur mit zeitlicher Glättung fragen, sonst hat der Hauptpass keine. */
  velocity(): TextureNode;
  /** `on`: Dieses Bild soll jedes Programm übersetzen, auch wenn der Boden nicht zu sehen ist. */
  warm(on: boolean): void;
  /** Nach einem Schnitt: Was sich davor im Spiegelbild bewegt hat, gilt nicht mehr. */
  forget(): void;
};

/** Spiegelt die Stufe überhaupt etwas? */
export const mirrors = (q: Quality): boolean => q.ssr !== null || q.floor !== null;

export function createMirrorStep({ scenePass, camera, quality, floor: ask, floorEffects, later, noTemporal }: ChainOptions, { own, tuners }: Keep): MirrorStep {
  const plain = () => scenePass.getTextureNode("velocity");
  if (!mirrors(quality)) return { over: (below) => below, velocity: plain, warm() {}, forget() {} };
  const color = scenePass.getTextureNode("output"), depth = scenePass.getTextureNode("depth"), packed = scenePass.getTextureNode("normal");
  const floor = quality.floor ? own(new FloorMirrorNode(scenePass, { ask, effects: floorEffects, later })) : undefined;
  // Braucht den Anteil aus `createMirror`, und das liest umgekehrt aus ihm. Ohne zeitliche Glättung gibt es keine Bewegung.
  let moves: FloorMotionNode | undefined;
  const { node, over: blend, floorShare } = createMirror({ color, depth, packed, camera, rays: quality.ssr !== null, floor, ...(noTemporal ? {} : { stirred: () => moves!.stirred }) });
  const over: MirrorStep["over"] = (below) => vec4(blend(below.rgb), below.a);
  if (node) {
    own(node);
    tuners.push((q) => { if (q.ssr) { node.resolutionScale = q.renderScale * q.ssr.scale; node.quality.value = q.ssr.quality; } });
  }
  if (!floor) return { over, velocity: plain, warm() {}, forget() {} };
  const motion = moves = own(new FloorMotionNode(scenePass, floor, floorShare()));
  tuners.push((q) => { if (q.floor) { floor.scale = q.floor.scale; floor.least = q.floor.least; floor.fine.value = q.floor.scale / FLOOR.hoch.scale; } });
  return { over, velocity: () => motion.getTextureNode(), warm(on) { floor.warm = motion.warm = on; }, forget: () => { motion.forget(); floor.calm.forget(); } };
}
