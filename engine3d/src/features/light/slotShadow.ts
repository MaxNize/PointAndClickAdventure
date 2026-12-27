// Schatten eines Platzes, auf dem Sonne und Kegel sitzen können. Der Platz besitzt die Karte und hat immer dasselbe Programm.
// Die echte Lampe des Raums (`lender`) steht daneben, sie leuchtet nicht selbst und gibt nur Kamera, Matrix, Größe und
// Vorspannung. Ihr `shadow.map` zeigt auf die Karte des Platzes, daraus lesen Lichtbahnen (render/shafts.ts).
// Greift in Interna von three 0.188 ein (nodes/lighting/ShadowNode.js, ShadowBaseNode.js).
import { ShadowNode, SpotLight, type Camera, type NodeFrame, type NodeMaterial, type RenderTarget, type Scene, type WebGPURenderer } from "three/webgpu";
import { isBorrowingShadows, isWarmingShadows } from "../../render/shadowCache.ts";
import type { GlassTint } from "../../render/glassLight.ts";
import type { ShadowLamp } from "./borrowedShadow.ts";

type Internals = {
  shadowMap: RenderTarget | null;
  getShadowMaterial(): NodeMaterial;
  updateBefore(frame: NodeFrame): boolean | undefined;
};
const base = ShadowNode.prototype as unknown as Internals;
/** three hebt das Schattenmaterial je Lampe auf. Alle Plätze nehmen dieses eine, sonst baute jeder die Schatten neu auf. */
const OWNER = { light: new SpotLight() };

/** `eye`: Schattenkamera der Lampe, ihre Ebenen stehen auf denen des Bildes */
export type MapJob = { renderer: WebGPURenderer; scene: Scene; eye: Camera; map: RenderTarget; frameId: number };

export class SlotShadowNode extends ShadowNode {
  /** Lampe des Raums, die auf dem Platz sitzt. Sie steht in den Achsen des Raums, ihre Weltmatrix hält die Bühne aktuell. */
  lender: ShadowLamp | undefined;
  /** Farbe des Glases vor der Lampe, nur auf dem Platz `haupt` */
  tint: GlassTint | undefined;
  private drawn = false;

  override getShadowMaterial(): NodeMaterial { return base.getShadowMaterial.call(OWNER as unknown as Internals); }
  /** Gehört allen Plätzen */
  disposeShadowMaterial(): void {}

  override updateBefore(frame: NodeFrame): undefined {
    if (isBorrowingShadows()) return;
    const { shadowMap } = this as unknown as Internals;
    // Ein dunkler Platz zeichnet nichts, nur einmal, damit es seine Karte gibt. Sitzt dort eine Lampe, zeichnet er beim
    // Aufwärmen jede Portion mit, sonst baute das erste Einschalten alle Netze für diese Karte auf und das Bild stockte.
    if (!shadowMap || (this.drawn && !(this.lender && (this.light.intensity > 0 || isWarmingShadows())))) return;
    base.updateBefore.call(this as unknown as Internals, frame);
  }

  renderShadow(frame: NodeFrame): void {
    const { shadowMap } = this as unknown as { shadowMap: RenderTarget }, { shadow } = this, lamp = this.lender ?? (this.light as SpotLight), from = lamp.shadow, { renderer, scene, frameId } = frame as unknown as { renderer: WebGPURenderer; scene: Scene; frameId: number };
    // three richtet beim Aufbau nur die Kamera des Platzes ein. Die Matrix entsteht vor dem Zeichnen, also hier. Immer neu:
    // Mit WebGL2 stimmt `coordinateSystem` von Anfang an, der Ausschnitt der Sonne aus rig.ts wäre dann nie eingerechnet.
    const eye = from.camera as typeof from.camera & { _reversedDepth: boolean };
    eye.coordinateSystem = renderer.coordinateSystem as typeof eye.coordinateSystem; eye._reversedDepth = renderer.reversedDepthBuffer;
    eye.updateProjectionMatrix();
    from.updateMatrices(lamp as never);
    if (from !== shadow) {
      shadow.matrix.copy(from.matrix); shadow.mapSize.copy(from.mapSize);
      shadow.bias = from.bias; shadow.normalBias = from.normalBias; shadow.radius = from.radius; shadow.intensity = from.intensity;
      from.map = shadowMap;
    }
    this.tint?.take(lamp);
    shadowMap.setSize(shadow.mapSize.width, shadow.mapSize.height, shadowMap.depth);
    const { mask } = eye.layers, { name } = scene;
    eye.layers.mask = shadow.camera.layers.mask;
    scene.name = `Schattenkarte / ${lamp.name}`;
    this.drawMap({ renderer, scene, eye, map: shadowMap, frameId }, lamp);
    scene.name = name; eye.layers.mask = mask;
    this.drawn = true;
  }
  /** Füllt die Karte: hier jedes Bild ganz, sparsamer in cachedShadow.ts */
  protected drawMap({ renderer, scene, eye }: MapJob, _from: ShadowLamp): void { renderer.render(scene, eye); }
}
