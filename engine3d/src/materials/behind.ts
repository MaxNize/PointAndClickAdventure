// Kopie des Hauptpasses für alles, was das Bild dahinter verschiebt: Glas und Wasser (glass.ts), heiße Luft (features/effects/heat.ts), Figuren im Schatten (shade.ts).
// Alle lesen dieselbe, sie entsteht einmal je Bild vor dem ersten, der sie braucht. Steht keiner im Bild oder sind die Schalter aus, entfällt sie.
// Darin stehen Farbe und Tiefe alles Undurchsichtigen, auch der Figuren. Durchsichtiges fehlt, dazu die Teilchen: Sie liegen über dem fertigen Bild.
import { DepthTexture, FramebufferTexture, LinearFilter, ViewportTextureNode, type NodeFrame } from "three/webgpu";
import { screenUV } from "three/tsl";
import type { V2, V4 } from "./surface.ts";
import { heat, refraction, shadow } from "./switches.ts";

class SharedCopy extends ViewportTextureNode {
  static get type() { return "SharedCopy"; }
  override updateBefore(frame: NodeFrame) { return refraction.value > 0 || heat.shown || shadow.shown ? super.updateBefore(frame) : undefined; }
}
const colorCopy = () => { const t = new FramebufferTexture(1, 1); t.minFilter = t.magFilter = LinearFilter; return t; };
export const behind = new SharedCopy(screenUV as never, null, colorCopy()), depthBehind = new SharedCopy(screenUV as never, null, new DepthTexture(1, 1) as never);
export const read = (from: SharedCopy, at: V2) => (from as unknown as { sample(uv: V2): { level(n: number): V4 } }).sample(at).level(0);
