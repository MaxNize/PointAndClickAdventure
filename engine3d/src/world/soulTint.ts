// Leuchtfarbe einer Figur zur Laufzeit (`souls` in ihren Angaben): Augenpunkte, leuchtende Netze und das Licht auf dem Gesicht laufen
// gemeinsam in die neue Farbe. Jedes Netz merkt sich seine eigene Farbe, dorthin kehrt es zurück, wenn wieder `soul` gilt.
import { Color, type Mesh } from "three/webgpu";
import { FIGURE_GLOW, GLOW_COLORS, MATERIAL_PREFIX, MATERIALS, type GlowColor } from "../materials/names.ts";
import { rich } from "./figureLight.ts";

/** So lange (s) läuft der Wechsel, wenn man ihn sieht */
export const TINT_SECONDS = 2;

/** Seelenfarbe als Farbe und als Material der Augenpunkte. Die eigene Farbe einer gelieferten Figur steht am Netz. */
export const soulLook = (soul: string): { color: Color; material: string; extras: { color?: string } } =>
  soul.startsWith("#") ? { color: new Color(soul), material: FIGURE_GLOW, extras: { color: soul } } : { color: new Color(GLOW_COLORS[soul.slice("leuchten-".length) as GlowColor]), material: soul, extras: {} };

export type SoulTint = {
  /** Licht auf dem Gesicht in der Farbe, die gerade gilt */ readonly light: Color;
  /** Farbe ihrer Sprechblase (#rrggbb), solange ein Eintrag aus `souls` gilt oder der Wechsel läuft. Sonst fehlt sie, dann gilt `textColor`. */ readonly text: string | undefined;
  /** Stellt die Farbe sofort (`snap`) oder lässt sie weich hinlaufen. Die geltende noch einmal zu nennen ändert nichts. */ to(soul: string, snap?: boolean): void;
  update(dtSec: number): void;
};

/** `now` ist die Farbe, die man sieht, `own` die eigene, `goal` die, zu der sie läuft */
type Part = { own: Color; from: Color; goal: Color; now: Color };
const partOf = (color: Color): Part => ({ own: color, from: color.clone(), goal: color.clone(), now: color.clone() });

/** Nur Netze aus `leuchten-figur` wechseln, die Farben der Palette sind eigene Materialien. Ohne Wechsel bleibt jedes Netz unberührt. `textColor`: eigene Farbe der Sprechblase */
export function createSoulTint(soul: string, meshes: readonly Mesh[], textColor = "#ffffff"): SoulTint {
  const words = partOf(new Color(textColor)), light = partOf(rich(soulLook(soul).color)), glowing = meshes.filter((m) => (m.material as { name: string }).name.replace(MATERIAL_PREFIX, "") === FIGURE_GLOW);
  const nets = glowing.map((mesh) => ({ mesh, ...partOf(new Color((mesh.userData.color as string | undefined) ?? MATERIALS[FIGURE_GLOW].color)) })), parts: readonly Part[] = [light, words, ...nets];
  let target = soul, time = TINT_SECONDS;
  const show = () => {
    const t = Math.min(1, time / TINT_SECONDS), soft = t * t * (3 - 2 * t);
    for (const { from, goal, now } of parts) now.lerpColors(from, goal, soft);
  };
  return {
    light: light.now,
    get text() { return target === soul && time >= TINT_SECONDS ? undefined : `#${words.now.getHexString()}`; },
    to(next, snap = false) {
      if (next !== target) {
        target = next; time = 0;
        const color = new Color(next), back = next === soul;
        for (const p of parts) { p.from.copy(p.now); p.goal.copy(back ? p.own : p === light ? rich(color) : color); }
        for (const { mesh, now } of nets) mesh.userData.tint = now;
      }
      if (snap && time < TINT_SECONDS) { time = TINT_SECONDS; show(); }
    },
    update(dt) { if (time < TINT_SECONDS) { time += dt; show(); } },
  };
}
