// Sagt der Bildkette, welches Licht gerade im Dunst steht: das Hauptlicht des aktiven Raums, im Kasten dieses Raums. Räume
// ohne eigenes Hauptlicht haben keine Lichtbahnen. An der Tür blenden sie um.
import { Color, Vector3 } from "three/webgpu";
import { mainLight } from "../features/light/index.ts";
import { lampLevel, sharedLight } from "../features/light/levels.ts";
import { ink } from "../features/light/palette.ts";
import { litRooms } from "../features/light/rooms.ts";
import { partnerOf, seatOf, shaftOf } from "../features/light/shared.ts";
import type { RoomLight } from "../features/light/values.ts";
import type { Pipeline } from "../render/pipeline.ts";
import type { ShaftSource } from "../render/shafts.ts";
import { METERS_PER_UNIT } from "../world/roomFrame.ts";
import { DEFAULT_OUTLINE } from "../world/roomShape.ts";
import type { Stage, StageRoom } from "../world/stage.ts";

const FADE_SEC = 0.5;
/** Räume mit Lichtbahnen: Hauptlicht, Sonne oder Kegel, und `godrays` über 0 */
const hazy = () => new Map(litRooms().filter(({ lights, picture }) => picture.godrays > 0 && lights.some((l) => l.shadow)).map((r) => [r.room, r]));

/** Kasten um den Grundriss, vom Boden bis zur Decke. Nach vorn endet er an der offenen Seite, dort steht die Kamera. */
export function dustBox({ frame }: StageRoom["world"]): { min: Vector3; max: Vector3 } {
  const ring = frame.outline ?? DEFAULT_OUTLINE, xs = ring.map((p) => p[0] * METERS_PER_UNIT), zs = ring.map((p) => p[1] * METERS_PER_UNIT);
  return { min: new Vector3(Math.min(...xs), -0.1, Math.min(...zs)), max: new Vector3(Math.max(...xs), frame.height, Math.max(...zs)) };
}

const sourceOf = ({ id, group, world }: StageRoom, shaft: RoomLight["shaft"]): ShaftSource =>
  ({ lamp: mainLight(id), toWorld: group.matrixWorld, ...dustBox(world), opening: shaft && { ...shaft, at: new Vector3(...shaft.at) } });

export function createLightShafts(stage: Stage, pipeline: Pick<Pipeline, "controls" | "setShafts">): (dtSec: number) => void {
  const lit = hazy(), { godrayStrength, godrayColor } = pipeline.controls;
  const tint = new Color(), dust = ({ shaft, picture }: RoomLight) => ink(godrayColor.value, shaft?.color ?? picture.haze, shaft ?? picture);
  let shown: string | undefined, level = 0, full = 0;
  /** Die Bahn hat Farbe und Stärke der Lampe: abends golden, nachts wie der Mond, der durch dieselbe Öffnung scheint. */
  const follow = (values: RoomLight): number => {
    const lamp = values.lights.find((l) => l.shadow)!, { drives } = stage.active;
    const next = values.lights.find((l) => seatOf(l) === lamp.name);
    if (next) {
      // Es scheint immer nur eine von beiden, am Wechsel keine (levels.ts).
      const power = lampLevel(values, drives, next);
      if (power > 0) { ink(godrayColor.value, next.color, next); return power * shaftOf(next); }
      ink(godrayColor.value, values.picture.haze, values.picture);
      return lampLevel(values, drives, lamp);
    }
    const others = values.lights.filter((l) => partnerOf(l) === lamp.name);
    if (!others.length) { dust(values); return lampLevel(values, drives, lamp); }
    sharedLight(values, drives, lamp, tint);
    const power = lampLevel(values, drives, lamp) + others.reduce((sum, l) => sum + (lampLevel(values, drives, l) * l.intensity * shaftOf(l)) / lamp.intensity, 0);
    dust(values).lerp(tint, 1 - Math.min(1, drives.lightLevel(lamp.name)));
    return power;
  };
  return (dt) => {
    const wanted = stage.active.id;
    if (shown !== wanted) {
      // Erst aus, dann mit dem neuen Raum an. Beim Start (nichts zu sehen) sofort.
      level = shown && lit.has(shown) ? Math.max(0, level - dt / FADE_SEC) : 0;
      if (level === 0) {
        const first = shown === undefined, room = stage.active;
        shown = wanted;
        const values = lit.get(wanted), shaft = values?.shaft;
        pipeline.setShafts(values && sourceOf(room, shaft));
        if (values) dust(values);
        full = shaft?.strength ?? values?.picture.godrays ?? 0;
        if (first || dt >= FADE_SEC) level = 1;
      }
    } else level = Math.min(1, level + dt / FADE_SEC);
    const values = shown === undefined ? undefined : lit.get(shown);
    godrayStrength.value = level * full * (values && shown === wanted ? follow(values) : 1);
  };
}
