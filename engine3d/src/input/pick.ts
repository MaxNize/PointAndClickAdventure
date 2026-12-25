// Was liegt unter dem Mauszeiger? Gegenstück zu `targetAt` der Engine, mit Raycaster statt DOM.
import { Raycaster, Vector2, Vector3, type Camera, type Object3D } from "three";
import type { Point } from "@engine/core/schema/index.ts";
import { isVisible, type WorldState } from "@engine/core/state/conditions.ts";
import { TARGET_LAYER } from "../world/greyAsset.ts";
import type { RoomFrame } from "../world/roomFrame.ts";
import type { Annexes } from "../world/roomShape.ts";
import type { StageRoom } from "../world/stage.ts";
import { reachable, roomPoint } from "./roomPoint.ts";

export type Pick = {
  /** Ziel-ID wie im Kern: Hotspot, Figur oder Gegenstand */
  target?: string;
  /** Punkt auf dem Boden in Einheiten des Grundrisses */
  point: Point;
  world: Vector3;
};
export type PickAt = (clientX: number, clientY: number) => Pick | undefined;

export type PickScene = {
  camera: Camera;
  /** Fläche der Zeichnung im Fenster */
  rect(): { left: number; top: number; width: number; height: number };
  room(): { frame: RoomFrame; height: number; annex?: Annexes | undefined };
  /** Figuren und Gegenstände des aktiven Raums, gehen vor. Lio gehört nicht dazu, Klicks gehen durch ihn hindurch. */
  actors(): Object3D[];
  hotspots(): readonly Object3D[];
};

/**
 * Klickkörper der Hotspots, die es für den Spieler gerade gibt. Einer mit unerfülltem `visibleIf` zählt nicht: Er nimmt keinen
 * Befehl an und schluckte sonst den Klick auf das, was hinter ihm liegt.
 */
export const shownHotspots = ({ def, targets }: { def: StageRoom["def"]; targets: StageRoom["targets"] }, state: WorldState): Object3D[] =>
  targets.filter((o) => isVisible(def.hotspots?.[o.userData.target as string]?.visibleIf, state));

export function createPick({ camera, rect, room, actors, hotspots }: PickScene): PickAt {
  const raycaster = new Raycaster(), ndc = new Vector2();
  raycaster.layers.set(TARGET_LAYER);
  // Klickkörper sind unsichtbar, ihre Lage kann deshalb ein Bild alt sein. Der vordere gewinnt.
  // Was hinter der Wand zu einem Anbau liegt, zählt nur durch dessen Öffnung.
  const nearest = (objects: readonly Object3D[], { frame, annex }: ReturnType<PickScene["room"]>) => {
    for (const o of objects) o.updateWorldMatrix(true, true);
    const { origin } = raycaster.ray, hit = raycaster.intersectObjects(objects as Object3D[], true).find((h) => reachable(origin, h.point, frame, annex));
    return hit?.object.userData.target as string | undefined;
  };
  return (clientX, clientY) => {
    const r = rect();
    if (!r.width || !r.height) return undefined;
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, 1 - ((clientY - r.top) / r.height) * 2);
    raycaster.setFromCamera(ndc, camera);
    const active = room(), at = roomPoint(raycaster.ray, active.frame, active.height, active.annex);
    if (!at) return undefined;
    const target = nearest(actors(), active) ?? nearest(hotspots(), active);
    return target === undefined ? at : { ...at, target };
  };
}

/** Umkehrung: Punkt der Welt → Punkt im Fenster, `undefined` hinter der Kamera oder jenseits ihrer Weite */
export function createToScreen(camera: Camera, rect: PickScene["rect"]): (world: Vector3) => { x: number; y: number } | undefined {
  const point = new Vector3();
  return (world) => {
    point.copy(world).project(camera);
    if (point.z > 1 || point.z < -1) return undefined;
    const r = rect();
    return { x: r.left + ((point.x + 1) / 2) * r.width, y: r.top + ((1 - point.y) / 2) * r.height };
  };
}
