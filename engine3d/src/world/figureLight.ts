// Licht, das von der Figur selbst kommt und auf sie zurückfällt, je Bild: der Schein der Augen im Gesicht und der des Kolbens auf
// Hand und Rock. Gerechnet wird beides im Stoff (materials/fabricLight.ts), hier stehen nur Ort, Farbe und Stärke.
import { Color, MathUtils, Vector3, type Object3D } from "three/webgpu";
import { GLOW_COLORS } from "../materials/names.ts";
import type { FigureNight } from "../materials/night.ts";
import { createShine } from "./blink.ts";

/** Seelenlicht auf dunklem Stoff: satter als die Leuchtfarbe, blasses Gold sähe dort olivgrün aus. */
export const rich = ({ r, g, b }: Color) => { const top = Math.max(r, g, b); return new Color(...([r, g, b].map((v) => (v / top) ** 2) as [number, number, number])); };

/** So groß ist ein Knoten noch, gemessen an der Figur: Clips und das Auflösen (dissolveHand.ts) blenden über die Größe aus, was sie trägt */
function shown(o: Object3D, root: Object3D): number {
  let size = 1;
  for (let up = o.parent; up && up !== root; up = up.parent) size *= up.scale.x;
  return MathUtils.clamp(size, 0, 1);
}

/** Leuchtendes in der Hand (Kolben): Der neue Stoff legt seinen Schein auf Hand und Rock, solange es zu sehen ist. Gibt zurück, was je Bild zu tun ist. */
export function carried(root: Object3D, night: FigureNight, fresh: boolean): () => void {
  const held = fresh ? root.getObjectByName("liquid") : undefined;
  if (!held) return () => {};
  const full = rich(new Color(GLOW_COLORS.gruen)), lamp = night.carry = { at: new Vector3(), color: full.clone() };
  return () => { held.getWorldPosition(lamp.at); lamp.color.copy(full).multiplyScalar(shown(held, root)); };
}

/** So träge (Sekunden) folgt der Schein den Lidern. Ein Lidschlag (0,2 s) dämpft ihn weich, ohne zu flackern. Bleiben die Augen zu, ist er nach 0,4 s weg, beim Lächeln bleibt ein Rest (`eyeLight`). */
const LAG = 0.12;

/**
 * Der Schein der Augen folgt den Lidern, sonst läge bei geschlossenen Augen Licht ohne Quelle im Gesicht. Lächelt sie mit den Augen,
 * bleibt ein schwacher Schein. `full` ist das volle Licht in der Farbe, die gerade gilt (soulTint.ts). `own`: Anteil der eigenen Augen am Licht, 0 bis 1. Die Augenpunkte der Fremden haben keine Lider.
 */
export function eyeLight(root: Object3D, night: FigureNight, fresh: boolean, full: Color): (dtSec: number, own: number) => void {
  const light = fresh ? createShine(root) : undefined;
  if (!light) return () => { night.soul.copy(full); };
  let open: number | undefined;
  return (dtSec, own) => {
    const now = light();
    open = open === undefined ? now : MathUtils.damp(open, now, 1 / LAG, dtSec);
    // Die Welle des Wandels hat dieselbe Farbe. Solange sie läuft, bleibt das Licht, auch wenn die Figur blinzelt.
    const part = night.known % 1, shut = (1 - open) * own * (1 - 4 * part * (1 - part));
    night.soul.copy(full).multiplyScalar(1 - shut);
  };
}
