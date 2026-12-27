// Schatten auf Figuren und Türen, geliehen von einer Lampe des Raums, bei festen Plätzen von dessen Schattenplatz (slotShadow.ts): Beide lesen dieselbe Schattenkarte. Eine eigene müsste den
// ganzen Raum jedes Bild ein zweites Mal zeichnen. Beim Raumwechsel tauscht nur die Textur am festen Knoten, das Programm
// bleibt dasselbe. Greift in Interna von three 0.188 ein (nodes/lighting/ShadowNode.js).
import { ShadowNode, type DirectionalLight, type SpotLight, type TextureNode } from "three/webgpu";
import { shadow, texture } from "three/tsl";
import type { GlassTint } from "../../render/glassLight.ts";

/** Lampe eines Raums, die Schatten wirft: Sonne oder Scheinwerfer */
export type ShadowLamp = DirectionalLight | SpotLight;
type Frame = Parameters<ShadowNode["updateShadow"]>[0];
type Target = { shadowMap: unknown; depthTexture: Parameters<typeof texture>[0] };
type Internals = ShadowNode & {
  shadowMap: { depthTexture: TextureNode["value"] } | null;
  updateBefore(frame: Frame): boolean | undefined;
  setupRenderTarget(shadow: unknown, builder: unknown): Target;
  setupShadowFilter(builder: unknown, inputs: Target): unknown;
};
type WithNode = { shadowNode: ShadowNode | null };
const base = ShadowNode.prototype as Internals;

/** Macht den Schatten einer Raumlampe verleihbar. Vor dem ersten Bild aufrufen. */
export function lendShadow(lamp: ShadowLamp): void { (lamp.shadow as unknown as WithNode).shadowNode ??= shadow(lamp); }

export class BorrowedShadowNode extends ShadowNode {
  lender: ShadowLamp | undefined;
  /** Farbe des Glases vor der Lampe, nur auf dem Platz `haupt` */
  tint: GlassTint | undefined;
  private lent: TextureNode | undefined;

  setupRenderTarget(size: unknown, builder: unknown): Target {
    const target = base.setupRenderTarget.call(this, size, builder);
    this.lent = texture(target.depthTexture) as TextureNode;
    return target;
  }
  setupShadowFilter(builder: unknown, inputs: Target): unknown {
    // Alle Abtastungen verweisen auf diesen einen Knoten, sein Wert ist die Karte des Raums.
    return base.setupShadowFilter.call(this, builder, { ...inputs, depthTexture: this.lent as unknown as Target["depthTexture"] });
  }
  override updateBefore(frame: Frame): undefined {
    const from = this.lender?.shadow, node = (from as WithNode | undefined)?.shadowNode as Internals | null | undefined;
    // Ohne Karte hat noch nichts im Raum dieses Licht benutzt, das gibt es nur im allerersten Bild.
    if (!from || !this.lent || !node?.shadowMap || this.light.intensity <= 0) return;
    node.updateBefore(frame); // zeichnet die Karte höchstens einmal je Bild, egal wer zuerst fragt
    this.lent.value = node.shadowMap.depthTexture;
    // Der Platz des Raums führt die echte Lampe, an ihr hängt das Glas.
    this.tint?.take((node as { lender?: ShadowLamp }).lender ?? this.lender!);
    this.shadow.matrix.copy(from.matrix);
    this.shadow.mapSize.copy(from.mapSize);
    const { bias, normalBias, radius } = from;
    Object.assign(this.shadow, { bias, normalBias, radius });
  }
}
