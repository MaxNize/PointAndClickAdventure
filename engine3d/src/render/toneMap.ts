// Farbabbildung des Spiels. Bis 0,62 (linear) bleibt jede Farbe, wie sie ist, darüber wird sanft gestaucht. So kommen die
// Töne der Palette auf den Schirm. AgX (vorher) bleichte Leuchtfarben und Fenster zu Grau, Khronos Neutral zieht in
// dunklen Tönen einen Sockel ab und machte die Ziegel blutrot.
import { CustomToneMapping, type Node, type WebGPURenderer } from "three/webgpu";
import { Fn, float, max, mix, select, vec3 } from "three/tsl";

const START = 0.62, DESATURATE = 0.12;

const kabinett = Fn(([input, exposure]: [Node<"vec3">, Node<"float">]) => {
  const c = max(input.mul(exposure), vec3(0)).toVar(), peak = max(c.r, max(c.g, c.b)).toVar(), room = float(1 - START);
  const next = float(1).sub(room.mul(room).div(peak.add(room).sub(START))), pale = float(1).sub(float(1).div(peak.sub(next).mul(DESATURATE).add(1)));
  return select(peak.lessThan(START), c, mix(c.mul(next.div(peak.max(1e-4))), vec3(next), pale));
});

/** Einmal je Renderer. Gilt für alles, was durch die Bildkette läuft. */
export function applyKabinettTones(renderer: WebGPURenderer): void {
  (renderer.library as unknown as { addToneMapping(fn: unknown, type: number): void }).addToneMapping(kabinett, CustomToneMapping);
  renderer.toneMapping = CustomToneMapping;
}
