// Wer schon in der Rotunde steht, als Papierfigur: ein Ausschnitt aus content3d/characters/<figur>/character.svg, der an den Füßen
// aufklappt und sich zur Kamera dreht. Ist das Papier hinter ihm fort, wird er von den Füßen an zur echten Figur.
import { MathUtils } from "three";
import type { Facing } from "@engine/core/schema/index.ts";
import { raster, type Plate } from "./drawing.ts";
import type { Pose, V3 } from "./timeline.ts";

/** Seitenansicht der Vorlagen: blickt nach rechts */
const VIEW: Record<Facing, { id: string; mirror: boolean }> = { back: { id: "view-back", mirror: false }, front: { id: "view-front", mirror: false }, right: { id: "view-side", mirror: false }, left: { id: "view-side", mirror: true } };
/** Drehpunkt der Vorlagen und die Bodenlinie unter den Sohlen */
const MIDDLE = 200, SOLE = 797, BOX = [0, 0, 400, 800] as const;

export type Cutout = { id: string; plate: Plate; /** Scheitel in Einheiten der Vorlage */ crown: number; mirror: boolean };
export type Person = Cutout & { /** Füße, raumlokal */ at: V3; /** Größe der echten Figur (m) */ height: number; /** Nur zu sehen, wenn man diese Figur spielt */ playable?: boolean };

/** Oberste Zeile mit Deckung, damit Papier und Figur gleich groß sind */
function crownOf(image: ImageBitmap): number {
  const canvas = new OffscreenCanvas(100, 200), g = canvas.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(image, 0, 0, 100, 200);
  // Das Bild steht für WebGL auf dem Kopf, die oberste Zeile ist also die letzte.
  const { data } = g.getImageData(0, 0, 100, 200);
  for (let row = 199; row >= 0; row--) for (let x = 0; x < 100; x++) if (data[(row * 100 + x) * 4 + 3]! > 200) return (199 - row) * 4;
  throw new Error("unfold.figure-empty: Die Vorlage der Figur zeigt nichts");
}

export async function loadCutout(id: string, facing: Facing): Promise<Cutout> {
  const files = import.meta.glob<string>("/content3d/characters/*/character.svg", { query: "?raw", import: "default" });
  const file = files[`/content3d/characters/${id}/character.svg`];
  if (!file) throw new Error(`unfold.figure-missing: „${id}“ hat keine character.svg`);
  const svg = new DOMParser().parseFromString(await file(), "image/svg+xml").documentElement, { id: wanted, mirror } = VIEW[facing];
  for (const view of [...svg.children]) if (view.id.startsWith("view-") && view.id !== wanted) view.remove();
  const image = await raster(new XMLSerializer().serializeToString(svg), 800, 1600);
  return { id, mirror, crown: crownOf(image), plate: { image, box: BOX } };
}

/** Ecken des Ausschnitts, unten links beginnend, `u` nach rechts und `v` nach oben: Einheiten der Vorlage */
export const CORNERS = [[0, 800], [400, 800], [400, 0], [0, 0]] as const;
/**
 * Ecken in der Rotunde. Liegend zeigt der Kopf von der Kamera weg, aufgerichtet steht das Blatt quer zum Blick.
 * `eye` ist die Kamera, raumlokal.
 */
export function standing({ at, height, crown, mirror }: Pick<Person, "at" | "height" | "crown" | "mirror">, pose: Pose, eye: V3): V3[] {
  const size = height / (SOLE - crown), dx = eye[0] - at[0], dz = eye[2] - at[2], far = Math.hypot(dx, dz), nx = dx / far, nz = dz / far, a = (1 - pose.people) * (Math.PI / 2);
  return CORNERS.map(([x, y]): V3 => {
    const across = (x - MIDDLE) * size * (mirror ? -1 : 1), up = (SOLE - y) * size, back = Math.sin(a) * up;
    return [at[0] + nz * across - nx * back, at[1] + 0.01 + Math.cos(a) * up, at[2] - nx * across - nz * back];
  });
}

/** Waagerechter Schnitt durch den Ausschnitt, unter dem die echte Figur schon zu sehen ist (m über den Füßen) */
export const riseOf = (pose: Pose, height: number) => MathUtils.lerp(-0.35, height + 0.35, pose.alive);
