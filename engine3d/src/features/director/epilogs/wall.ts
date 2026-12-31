// Fläche an der Wand, auf der die Schattenbilder liegen (FA-E-79). Sie steht mit ihrem Raum schon da, unsichtbar: So sind ihre Programme
// fertig, bevor das erste Bild kommt. Gezeichnet wird nur, wenn sich ein Bild ändert, in Stücken und möglichst vorab (ahead.ts).
// Ist das Licht aus, gibt sie ihre Zeichenflächen frei.
import { CanvasTexture, Mesh, PlaneGeometry, type Texture } from "three/webgpu";
import type { EpilogLook } from "../../../world/epilogSchema.ts";
import { createJob, PACE } from "./ahead.ts";
import { createBlend, type Slot } from "./blend.ts";
import { spread } from "./ground.ts";
import type { Want } from "./layout.ts";
import { flatSkin } from "./flatSkin.ts";
import { litSkin } from "./litSkin.ts";

type View = Parameters<typeof spread>[1];
/** `sharp`: Anteil der vollen Schärfe, kleinere Bilder brauchen weniger. `calm`: „Bewegung verringern“ */
export type WallOptions = { sharp?: () => number; calm?: () => boolean; /** Bringt eine Zeichnung gleich auf die Grafikeinheit, nicht erst mit dem Wechsel */ upload?: (t: Texture) => void };

export function createWall(look: EpilogLook, view: View, { sharp = () => 1, calm = () => false, upload = () => {} }: WallOptions = {}) {
  const skin = look.light ? litSkin(look, sharp, calm) : flatSkin(look), { maps } = skin, canvases = new Map<Slot, CanvasTexture<HTMLCanvasElement>>();
  const mesh = new Mesh(new PlaneGeometry(...spread(look, view)), skin.material);
  mesh.name = "schattenbild";
  mesh.position.set(...look.position);
  mesh.rotation.y = ((look.rotationY ?? 0) * Math.PI) / 180;
  mesh.raycast = () => {}; // kein Klickziel
  const canvasOf = (slot: Slot) => {
    const known = canvases.get(slot);
    if (known) return known;
    const made = new CanvasTexture(Object.assign(document.createElement("canvas"), skin.canvas(slot)));
    skin.prepare(made, slot);
    canvases.set(slot, made);
    return made;
  };
  /** Zeichnung in Stücken, das letzte bringt sie auf die Grafikeinheit. Erst dann ersetzt sie den Platzhalter, sonst ginge die leere Fläche mit hinauf. */
  function* steps(slot: Slot, want: Want, last?: Want): Generator<void> {
    const t = canvasOf(slot);
    yield* skin.paint(slot, t.image.getContext("2d")!, want, last);
    const old = maps[slot].value;
    maps[slot].value = t;
    if (old !== t) old.dispose();
    t.needsUpdate = true;
    upload(t);
  }
  const picture = createJob(), own = createJob(), keyOf = (want: Want, last?: Want) => JSON.stringify([want, last]);
  /** Das nächste Bild entsteht auf der Fläche des alten: Nach dem Überblenden ist es nicht mehr zu sehen. */
  const prepare = (want: Want, last?: Want) => picture.start(keyOf(want, last), () => steps("before", want, last));
  let awaited = false;
  const ready = (want: Want, last?: Want) => { prepare(want, last); return !(awaited = !picture.done(keyOf(want, last))); };
  /** Das neue Bild ist fertig, die beiden Flächen tauschen den Platz. */
  const swap = () => {
    const { now, before } = maps, old = canvases.get("now");
    [now.value, before.value] = [before.value, now.value];
    canvases.set("now", canvases.get("before")!);
    if (old) canvases.set("before", old); else canvases.delete("before");
    picture.drop();
  };
  const flow = createBlend((slot, want, last) => {
    if (slot === "before") return skin.keep();
    if (slot === "now") { swap(); return skin.begin(want, last); }
    own.drop();
    own.start("own", () => steps("own", want, last));
  }, { ...skin.rules, ready });
  const looks = skin.rules?.keyOf ?? ((want: Want) => JSON.stringify(want.figures));
  /** Zeichnet ein Stück weiter: zuerst, worauf jemand wartet, dann die eigenen Farben, in Ruhe das nächste Bild */
  const draw = (want: Want, next?: () => Want | undefined) => {
    if (flow.own > 0) own.work(Infinity); // Sie kommen erst Sekunden nach dem Bild. Nur sehr langsame Rechner sind dann noch nicht fertig.
    if (awaited) return picture.work(PACE.wanted);
    if (own.busy) return own.work(PACE.calm);
    const { shown } = flow;
    if (!shown || flow.blend < 1) return;
    const soon = looks(want) === looks(shown) ? next?.() : want;
    if (soon && looks(soon) !== looks(shown)) prepare(soon, shown);
    picture.work(PACE.calm);
  };
  /** Erst die Platzhalter einsetzen, dann wegwerfen: Sonst läse das nächste Bild eine Fläche, die es nicht mehr gibt. */
  const release = () => {
    picture.drop(); own.drop();
    const old = new Set<Texture>(canvases.values());
    for (const slot of canvases.keys()) { old.add(maps[slot].value); maps[slot].value = skin.blank(slot); }
    for (const t of old) t.dispose();
    canvases.clear();
  };
  return {
    mesh, maps,
    /** Belegte Zeichenflächen */
    get held() { return canvases.size; },
    /** `next`: Was voraussichtlich als Nächstes kommt. Trifft es nicht zu, entsteht das richtige Bild, sobald es dran ist. */
    update(dt: number, want: Want | undefined, next?: () => Want | undefined) {
      awaited = false;
      flow.update(dt, want);
      if (want) draw(want, next);
      skin.follow(flow, dt);
      if (!want && flow.light === 0 && canvases.size > 0) release();
    },
    /** Die Kamera schneidet weg: Licht sofort aus. Aus einer anderen Ansicht sähe man sonst die Ränder der Fläche. */
    cut() { flow.cut(); },
    dispose() { picture.drop(); own.drop(); mesh.removeFromParent(); mesh.geometry.dispose(); skin.material.dispose(); for (const n of Object.values(maps)) n.value.dispose(); },
  };
}
export type Wall = ReturnType<typeof createWall>;
