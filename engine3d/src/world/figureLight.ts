// Licht, das von der Figur selbst kommt und auf sie zurückfällt, je Bild: der Schein der Augen im Gesicht und der des Kolbens auf
// Hand und Rock. Gerechnet wird beides im Stoff (materials/fabricLight.ts), hier stehen nur Ort, Farbe und Stärke.
import { Color, MathUtils, Vector3, type Object3D } from "three/webgpu";
import { GLOW_COLORS } from "../materials/names.ts";
import type { FigureNight } from "../materials/night.ts";

/** Seelenlicht auf dunklem Stoff: satter als die Leuchtfarbe, blasses Gold sähe dort olivgrün aus. */
export const rich = ({ r, g, b }: Color) => { const top = Math.max(r, g, b); return new Color(...([r, g, b].map((v) => (v / top) ** 2) as [number, number, number])); };

/** Leuchtendes in der Hand (Kolben): Der neue Stoff legt seinen Schein auf Hand und Rock. Gibt zurück, was je Bild zu tun ist. */
export function carried(root: Object3D, night: FigureNight, fresh: boolean): () => void {
  const held = fresh ? root.getObjectByName("liquid") : undefined;
  if (!held) return () => {};
  const lamp = night.carry = { at: new Vector3(), color: rich(new Color(GLOW_COLORS.gruen)) };
  return () => { held.getWorldPosition(lamp.at); };
}

/** So träge (Sekunden) folgt der Schein den Lidern. Ein Lidschlag (0,2 s) dämpft ihn weich, ohne zu flackern. Schließt sie die Augen beim Winken, ist er nach 0,4 s weg. */
const LAG = 0.12;

/**
 * Der Schein der Augen folgt den Lidern, sonst läge bei geschlossenen Augen Licht ohne Quelle im Gesicht. Wie weit ein Auge offen ist,
 * sagt die Höhe seines Gelenks. `own`: Anteil der eigenen Augen am Licht, 0 bis 1. Die Augenpunkte der Fremden haben keine Lider.
 */
export function eyeLight(root: Object3D, night: FigureNight, fresh: boolean): (dtSec: number, own: number) => void {
  const eyes = fresh ? ["eye_l", "eye_r"].flatMap((name) => root.getObjectByName(name) ?? []) : [], full = night.soul.clone();
  if (!eyes.length) return () => {};
  let open: number | undefined;
  return (dtSec, own) => {
    const now = eyes.reduce((sum, { scale }) => sum + MathUtils.clamp(scale.y, 0, 1), 0) / eyes.length;
    open = open === undefined ? now : MathUtils.damp(open, now, 1 / LAG, dtSec);
    // Die Welle des Wandels hat dieselbe Farbe. Solange sie läuft, bleibt das Licht, auch wenn die Figur blinzelt.
    const part = night.known % 1, shut = (1 - open) * own * (1 - 4 * part * (1 - part));
    night.soul.copy(full).multiplyScalar(1 - shut);
  };
}
