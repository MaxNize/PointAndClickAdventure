// Fläche an der Wand, auf der die Schattenbilder liegen (FA-E-79). Sie steht mit ihrem Raum schon da, unsichtbar: So sind ihre Programme
// fertig, bevor das erste Bild kommt. Gezeichnet wird erst dann, und nur, wenn sich ein Bild ändert.
import { CanvasTexture, DataTexture, LinearFilter, Mesh, MeshBasicNodeMaterial, PlaneGeometry, SRGBColorSpace, type Texture } from "three/webgpu";
import { mix, texture, uniform } from "three/tsl";
import type { EpilogLook } from "../../../world/epilogSchema.ts";
import { createBlend, type Slot } from "./blend.ts";
import { drawPicture, sizeOf } from "./draw.ts";

/** Helligkeit des Lichtflecks. Er leuchtet nicht, er liegt im dunklen Raum. */
const POWER = 0.62;
const smooth = (x: number) => x * x * (3 - 2 * x);

function blank(): Texture {
  const t = new DataTexture(new Uint8Array(4), 1, 1);
  t.colorSpace = SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

export function createWall(look: EpilogLook) {
  const nodes = { before: texture(blank()), now: texture(blank()), own: texture(blank()) }, canvases = new Map<Slot, CanvasTexture<HTMLCanvasElement>>();
  const light = uniform(0), blend = uniform(1), own = uniform(0);
  const shown = mix(nodes.before, mix(nodes.now, nodes.own, own), blend), material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  material.colorNode = shown.rgb.mul(POWER);
  material.opacityNode = shown.a.mul(light);
  const mesh = new Mesh(new PlaneGeometry(...look.size), material);
  mesh.name = "schattenbild";
  mesh.position.set(...look.position);
  mesh.rotation.y = ((look.rotationY ?? 0) * Math.PI) / 180;
  mesh.raycast = () => {}; // kein Klickziel
  const canvasOf = (slot: Slot) => {
    const known = canvases.get(slot);
    if (known) return known;
    const made = new CanvasTexture(Object.assign(document.createElement("canvas"), sizeOf(look)));
    made.colorSpace = SRGBColorSpace; made.minFilter = LinearFilter; made.generateMipmaps = false;
    nodes[slot].value.dispose();
    nodes[slot].value = made;
    canvases.set(slot, made);
    return made;
  };
  const flow = createBlend((slot, figures) => {
    const t = canvasOf(slot);
    drawPicture(t.image.getContext("2d")!, look, figures, slot === "own");
    t.needsUpdate = true;
  });
  return {
    mesh,
    update(dt: number, want: Parameters<typeof flow.update>[1]) {
      flow.update(dt, want);
      light.value = smooth(flow.light); blend.value = smooth(flow.blend); own.value = smooth(flow.own);
    },
    dispose() { mesh.removeFromParent(); mesh.geometry.dispose(); material.dispose(); for (const n of Object.values(nodes)) n.value.dispose(); },
  };
}
export type Wall = ReturnType<typeof createWall>;
