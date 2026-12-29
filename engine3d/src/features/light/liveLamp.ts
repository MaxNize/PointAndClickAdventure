// Eine Lampe, deren Farbe und Stärke für jeden Durchgang gelten und nicht nur einmal je Bild. three übernimmt sie sonst im ersten
// Durchgang eines Bildes (AnalyticLightNode, `updateType` FRAME). Das ist die Aufnahme der Spiegelung, wenn gerade eine läuft, und
// darin ist eine getragene Lampe aus (shoot.ts). Im Bild selbst bliebe sie dann auch aus: Sechs Bilder lang, so viele Seiten hat eine
// Aufnahme, fiel ihr Schein auf Tisch und Boden weg. Der Shader bleibt derselbe. `_lightNode` ist ein Interna von three 0.188.
import { NodeUpdateType, type Light } from "three/webgpu";

type LampNode = { updateType: string };
type LampNodeClass = new (light: Light) => LampNode;
/** Je Art von Lampe eine Klasse, sonst entstünde je Lampe eine */
const known = new Map<LampNodeClass, LampNodeClass>();

function everyPass(Base: LampNodeClass): LampNodeClass {
  const made = known.get(Base) ?? class extends Base {
    constructor(light: Light) { super(light); this.updateType = NodeUpdateType.RENDER; }
  };
  known.set(Base, made);
  return made;
}

/** Vor dem ersten Übersetzen aufrufen: Danach hält three den Knoten der Lampe schon fest. */
export function live<T extends Light>(light: T): T {
  const inner = light as unknown as { _lightNode?: LampNodeClass };
  if (inner._lightNode && !Object.hasOwn(inner, "_lightNode")) inner._lightNode = everyPass(inner._lightNode);
  return light;
}
