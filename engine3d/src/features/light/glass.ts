// Hängt das Farbbild einer bunten Scheibe an das Hauptlicht eines Raums (`glass` in lights.json, render/glassLight.ts). Das Bild steht
// als Angabe an einem Knoten der GLB, geschrieben von assets-src/kit/stained.ts.
import type { Object3D } from "three/webgpu";
import { glassMap, wearGlass } from "../../render/glassLight.ts";
import { mainLight } from "./mainLight.ts";
import { glassNodeOf } from "./shared.ts";
import type { RoomLight } from "./values.ts";

type Written = { size: [number, number]; width: number; height: number; rgb: string };

/** Gibt zurück, was beim Verlassen des Raums aufräumt. */
export function putGlass({ room, lights }: RoomLight, node: (name: string) => Object3D | undefined): () => void {
  const main = lights.find((l) => l.shadow), name = main?.type === "spot" ? glassNodeOf(main) : undefined;
  if (name === undefined) return () => {};
  const corner = node(name), glass = corner?.userData.glass as Written | undefined;
  if (!corner || !glass) { console.warn(`light.glass-missing: In „${room}“ fehlt der Knoten „${name}“ oder sein Bild der Scheibe, das Licht bleibt ungefärbt`); return () => {}; }
  const { size, width, height, rgb } = glass, bytes = atob(rgb), rgba = new Uint8Array(width * height * 4).fill(255), lamp = mainLight(room);
  for (let i = 0; i < width * height; i++) for (let k = 0; k < 3; k++) rgba[i * 4 + k] = bytes.charCodeAt(i * 3 + k);
  const map = glassMap(rgba, width, height);
  wearGlass(lamp, { map, corner, size });
  return () => { wearGlass(lamp, undefined); map.dispose(); };
}
