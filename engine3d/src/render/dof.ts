// Tiefenschärfe, die sich über `blur` selbst abschaltet. Die von three zeichnet immer sieben Durchgänge und mischt auch bei
// Stärke 0 die halbe Auflösung ein. Hier laufen bei `blur` 0 keine, und der Ausgabeknoten zeigt auf das Eingangsbild. Es
// wechselt nur eine Bindung (beide RGBA16F), kein Programm. Greift in Interna von three 0.188 ein (DepthOfFieldNode.js).
import type { Node, NodeFrame, PassNode, RenderTarget, Texture, TextureNode } from "three/webgpu";
import { passTexture, uniform } from "three/tsl";
import DepthOfFieldNode from "three/addons/tsl/display/DepthOfFieldNode.js";

type Value = Node<"float"> & { value: number };
type Internals = { _textureNode: TextureNode; _compositeRT: RenderTarget; textureNode: TextureNode; setSize(width: number, height: number): void; updateBefore(frame: NodeFrame): void };
const base = DepthOfFieldNode.prototype as unknown as Internals;

/** Darunter ist nichts mehr zu sehen */
const OFF = 0.01;
/** Bei voller Stärke ist alles, was so weit (m) vor oder hinter der Schärfe liegt, ganz unscharf. */
const DEPTH = 6;
/** Schwächer heißt auch: Der scharfe Bereich wird tiefer. So geht der Unschärfekreis stetig gegen 0, und beim Abschalten springt nichts. */
export const focalLength = (blur: number): number => DEPTH / Math.min(1, Math.max(0.02, blur));

export class SwitchableDof extends DepthOfFieldNode {
  private readonly strength: Value;
  private readonly reach: Value;

  constructor(image: TextureNode, viewZ: Node<"float">, focusDistance: Value, blur: Value) {
    const focal = uniform(DEPTH) as unknown as Value;
    super(image, viewZ as never, focusDistance as never, focal as never, blur as never);
    this.strength = blur;
    this.reach = focal;
    // Ein Knoten, der diesen Durchgang auslöst. Der von three ist eine lose Textur, dahinter liefe die Tiefenschärfe nie.
    this.inner._textureNode = passTexture(this as unknown as PassNode, this.inner._compositeRT.texture) as unknown as TextureNode;
  }
  private get inner(): Internals { return this as unknown as Internals; }
  /** Hieran liest TRAA die Innenauflösung ab. */
  get renderTarget(): RenderTarget { return this.inner._compositeRT; }

  getTextureNode(): TextureNode { return this.inner._textureNode; }

  override updateBefore(frame: NodeFrame): undefined {
    const { inner } = this, input = inner.textureNode.value as Texture & { image: { width: number; height: number } };
    if (this.strength.value < OFF) {
      inner.setSize(input.image.width, input.image.height);
      inner._textureNode.value = input;
      return;
    }
    this.reach.value = focalLength(this.strength.value);
    base.updateBefore.call(this, frame);
    inner._textureNode.value = inner._compositeRT.texture;
  }
}
