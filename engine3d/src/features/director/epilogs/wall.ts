// Fläche an der Wand, auf der die Schattenbilder liegen (FA-E-79). Sie steht mit ihrem Raum schon da, unsichtbar: So sind ihre Programme
// fertig, bevor das erste Bild kommt. Gezeichnet wird erst dann, und nur, wenn sich ein Bild ändert. Ist das Licht aus, gibt sie ihre
// Zeichenflächen frei.
import { CanvasTexture, Mesh, PlaneGeometry } from "three/webgpu";
import type { EpilogLook } from "../../../world/epilogSchema.ts";
import { createBlend, type Slot } from "./blend.ts";
import { spread } from "./ground.ts";
import type { Want } from "./layout.ts";
import { flatSkin } from "./flatSkin.ts";
import { litSkin } from "./litSkin.ts";

type View = Parameters<typeof spread>[1];
/** `sharp`: Anteil der vollen Schärfe, kleinere Bilder brauchen weniger. `calm`: „Bewegung verringern“ */
export type WallOptions = { sharp?: () => number; calm?: () => boolean };

export function createWall(look: EpilogLook, view: View, { sharp = () => 1, calm = () => false }: WallOptions = {}) {
  const skin = look.light ? litSkin(look, sharp, calm) : flatSkin(look), { maps } = skin, canvases = new Map<Slot, CanvasTexture<HTMLCanvasElement>>();
  const mesh = new Mesh(new PlaneGeometry(...spread(look, view)), skin.material);
  mesh.name = "schattenbild";
  mesh.position.set(...look.position);
  mesh.rotation.y = ((look.rotationY ?? 0) * Math.PI) / 180;
  mesh.raycast = () => {}; // kein Klickziel
  const canvasOf = (slot: Slot) => {
    const known = canvases.get(slot);
    if (known) return known;
    const made = new CanvasTexture(Object.assign(document.createElement("canvas"), skin.canvas(slot))), empty = maps[slot].value;
    skin.prepare(made, slot);
    maps[slot].value = made;
    empty.dispose();
    canvases.set(slot, made);
    return made;
  };
  /** Das alte Bild ist schon gezeichnet: Die beiden Flächen tauschen den Platz. */
  const swap = () => {
    const { now, before } = maps, kept = canvases.get("before");
    [now.value, before.value] = [before.value, now.value];
    canvases.set("before", canvases.get("now")!);
    if (kept) canvases.set("now", kept); else canvases.delete("now");
    skin.keep();
  };
  const flow = createBlend((slot, want, last) => {
    if (slot === "before") return swap();
    const t = canvasOf(slot);
    skin.paint(slot, t.image.getContext("2d")!, want, last);
    t.needsUpdate = true;
  }, skin.rules);
  /** Erst die Platzhalter einsetzen, dann wegwerfen: Sonst läse das nächste Bild eine Fläche, die es nicht mehr gibt. */
  const release = () => {
    const old = [...canvases];
    for (const [slot] of old) maps[slot].value = skin.blank(slot);
    for (const [, t] of old) t.dispose();
    canvases.clear();
  };
  return {
    mesh, maps,
    /** Belegte Zeichenflächen */
    get held() { return canvases.size; },
    update(dt: number, want: Want | undefined) {
      flow.update(dt, want);
      skin.follow(flow, dt);
      if (!want && flow.light === 0 && canvases.size > 0) release();
    },
    /** Die Kamera schneidet weg: Licht sofort aus. Aus einer anderen Ansicht sähe man sonst die Ränder der Fläche. */
    cut() { flow.cut(); },
    dispose() { mesh.removeFromParent(); mesh.geometry.dispose(); skin.material.dispose(); for (const n of Object.values(maps)) n.value.dispose(); },
  };
}
export type Wall = ReturnType<typeof createWall>;
