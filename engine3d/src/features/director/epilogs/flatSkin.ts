// Aussehen ohne `light` (FA-E-79): ein heller Fleck mit flachen Figuren, wie er gezeichnet ist.
import { DataTexture, LinearFilter, MeshBasicNodeMaterial, SRGBColorSpace, type CanvasTexture, type ColorSpace, type Texture, type TextureNode } from "three/webgpu";
import { mix, texture, uniform } from "three/tsl";
import type { EpilogLook } from "../../../world/epilogSchema.ts";
import type { Blend, createBlend, Slot } from "./blend.ts";
import { pictureSteps, sizeOf } from "./draw.ts";
import type { Want } from "./layout.ts";

export type Skin = {
  material: MeshBasicNodeMaterial; maps: Record<Slot, TextureNode>;
  /** Regeln für den Ablauf */ rules: Parameters<typeof createBlend>[1];
  /** Größe einer Zeichenfläche in Bildpunkten */ canvas(slot: Slot): { width: number; height: number };
  /** Farbraum und Bildstufen */ prepare(t: CanvasTexture, slot: Slot): void;
  /** Platzhalter im selben Format */ blank(slot: Slot): Texture;
  /** Zeichnung in Stücken (ahead.ts) */ paint(slot: Slot, c: CanvasRenderingContext2D, want: Want, last?: Want): Iterable<void>;
  /** Die fertige Zeichnung kommt an die Wand. */ begin(want: Want, last?: Want): void;
  /** Das neue Bild wird zum alten. */ keep(): void;
  follow(flow: Blend, dt: number): void;
};

export const smooth = (x: number) => x * x * (3 - 2 * x);

export function blankIn(space: ColorSpace): Texture {
  const t = new DataTexture(new Uint8Array(4), 1, 1);
  t.colorSpace = space;
  t.needsUpdate = true;
  return t;
}

/** Helligkeit des Lichtflecks. Er leuchtet nicht, er liegt im dunklen Raum. */
const POWER = 0.62;

export function flatSkin(look: EpilogLook): Skin {
  const blank = () => blankIn(SRGBColorSpace), maps = { before: texture(blank()), now: texture(blank()), own: texture(blank()) };
  const light = uniform(0), blend = uniform(1), own = uniform(0);
  const shown = mix(maps.before, mix(maps.now, maps.own, own), blend), material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  material.colorNode = shown.rgb.mul(POWER);
  material.opacityNode = shown.a.mul(light);
  return {
    material, maps, rules: {}, blank, canvas: () => sizeOf(look), keep() {}, begin() {},
    prepare(t) { t.colorSpace = SRGBColorSpace; t.minFilter = LinearFilter; t.generateMipmaps = false; },
    paint: (slot, c, want) => pictureSteps(c, look, want, slot === "own"),
    follow(flow) { light.value = smooth(flow.light); blend.value = smooth(flow.blend); own.value = smooth(flow.own); },
  };
}
