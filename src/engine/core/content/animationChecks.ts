// Animationen ohne SVG (Asset-Vertrag: Figur, animations.json; Raum, Raumanimation): Pflicht-Animationen, Keyframes,
// Drehpunkte und `origin` (NF-V-01). Ob die Teile im SVG existieren, prüft svg/character.ts bzw. svg/roomParts.ts.
import type { ContentError, Keyframe } from "../schema/index.ts";
import { VIEWS, type View } from "../svg/character.ts";
import type { CharacterEntry, ContentIndex, RoomEntry } from "./load.ts";

type Add = (code: string, message: string) => void;

/** Pflicht-Animationen und die Ansichten, in denen sie stehen müssen. `talk` darf in `back` fehlen. */
const REQUIRED: Record<string, readonly View[]> = { idle: VIEWS, walk: VIEWS, talk: ["side", "front"] };

/** Keyframe dreht oder skaliert und braucht deshalb einen Drehpunkt. */
const transforms = (k: Keyframe) => [k.rotate, k.scale, k.scaleX, k.scaleY].some((v) => v !== undefined);

/** `t` streng aufsteigend, letztes `t` ≤ `duration`. */
export function keyframeErrors(keyframes: readonly Keyframe[], duration: number, where: string, add: Add) {
  const backwards = keyframes.findIndex((k, i) => i > 0 && k.t <= keyframes[i - 1]!.t);
  if (backwards > 0) add("animation.keyframes-invalid", `${where}.keyframes.${backwards}: t=${keyframes[backwards]!.t} nicht größer als der Keyframe davor`);
  const last = keyframes.at(-1)!.t;
  if (last > duration) add("animation.keyframes-invalid", `${where}: letztes t=${last} ist größer als duration=${duration}`);
}

function roomErrors(r: RoomEntry, add: Add) {
  r.def.animations?.forEach((a, i) => {
    if (a.origin === undefined && a.keyframes.some(transforms))
      add("room.animation-origin-missing", `animations.${i}: Teil „${a.part}“ dreht oder skaliert ohne origin`);
    keyframeErrors(a.keyframes, a.duration, `animations.${i}`, add);
  });
}

function requiredErrors(c: CharacterEntry, add: Add) {
  for (const [name, views] of Object.entries(REQUIRED)) {
    const anim = c.animations![name];
    if (!anim) add("animation.required-missing", `Pflicht-Animation „${name}“ fehlt`);
    else for (const v of views) if (!anim.views[v]) add("animation.required-missing", `„${name}“ fehlt in der Ansicht ${v}`);
  }
}

function trackErrors(c: CharacterEntry, add: Add, addPivot: Add) {
  for (const [name, anim] of Object.entries(c.animations!))
    for (const view of VIEWS)
      anim.views[view]?.tracks.forEach((t, i) => {
        const where = `${name}.views.${view}.tracks.${i}`;
        keyframeErrors(t.keyframes, anim.duration, where, add);
        if (t.keyframes.some(transforms) && !c.def.pivots[view][t.part])
          addPivot("character.pivot-missing", `pivots.${view}.${t.part} fehlt (gebraucht von ${where} in animations.json)`);
      });
}

export function animationErrors(content: ContentIndex): ContentError[] {
  const errors: ContentError[] = [];
  const addTo = (file: string): Add => (code, message) => errors.push({ code, file, message });
  for (const r of content.rooms.values()) roomErrors(r, addTo(r.file));
  for (const c of content.characters.values()) {
    if (!c.animations) continue;
    const add = addTo(c.file.replace(/[^/]+$/, "animations.json"));
    requiredErrors(c, add);
    trackErrors(c, add, addTo(c.file));
  }
  return errors;
}
