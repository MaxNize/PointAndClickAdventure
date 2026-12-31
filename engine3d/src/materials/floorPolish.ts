// Politur des Bodens (`floor` in world3d): wie glatt die Glasur ist und welche Bögen der Mopp hinterlassen hat. Steht als Zahl am
// Netz (`userData.polish`, `userData.wiped`), ein Programm genügt für alle Böden.
import type { Object3D } from "three/webgpu";
import { floor, fract, fwidth, hash, min, smoothstep, uniform, vec2 } from "three/tsl";
import { readsMesh } from "./meshValue.ts";
import { place, type F, type V2 } from "./surface.ts";

const ofMesh = (key: string): F => readsMesh(uniform(0).onObjectUpdate(({ object }: { object: Object3D | null }) => (object?.userData[key] as number | undefined) ?? 0), key) as unknown as F;

/** Schreibt die Politur des Raums an jedes Netz seiner Hülle. Andere Assets bleiben, wie sie sind. */
export function polishShell({ id, floor: finish }: { id: string; floor?: { polish: number; wiped?: number | undefined } }, asset: string, root: Object3D): void {
  if (asset === `${id}-huelle`) root.traverse((o) => Object.assign(o.userData, { polish: finish?.polish ?? 0, wiped: finish?.wiped ?? 0 }));
}

/** Netze der Hülle, an denen die Politur steht. Ein neuer Wert gilt ab dem nächsten Bild und braucht kein Programm. */
export function polishedParts(shell: Object3D): { polish: number }[] {
  const parts: { polish: number }[] = [];
  shell.traverse((o) => { if (typeof o.userData.polish === "number") parts.push(o.userData as { polish: number }); });
  return parts;
}

/**
 * Politur, 0 bis 1. Sie gilt in jeder Stufe, auch wo der Boden kein Spiegelbild hat: Auf matten Fliesen läuft der Glanz der Sonne so breit, dass
 * der Fleck am Boden weiß überstrahlt. Wie stark eine einzelne Stelle spiegelt, sagt `floorMap` in render/floorMap.ts.
 */
export const floorPolish = (): F => ofMesh("polish");

/** Wischbögen, nur im Glanz: je Feld ein Schwung um einen eigenen Mittelpunkt. Dazu die Rauheit, um die der Boden dort abweicht. */
export function wipeMarks(): F {
  const field = place.xz.div(1.3) as V2, cell = floor(field) as V2, inside = fract(field) as V2, lucky = hash(cell.x.mul(53).add(cell.y.mul(911)).add(7000)) as F;
  const swing = field.sub(cell).sub(vec2(lucky.mul(1.6).sub(0.3), -0.35)).length().mul(1.3) as F, thin = fwidth(swing) as F;
  const strand = (count: number, turn: number, from: number, to: number): F => swing.mul(count).add(lucky.mul(turn)).sin().mul(0.5).add(0.5).mul(smoothstep(from, to, thin)) as F;
  const border = smoothstep(0, 0.22, min(min(inside.x, inside.x.oneMinus()), min(inside.y, inside.y.oneMinus()))) as F;
  return strand(150, 40, 0.025, 0.006).add(strand(37, 9, 0.1, 0.03)).sub(0.8).mul(border).mul(ofMesh("wiped")).mul(0.14) as F;
}
