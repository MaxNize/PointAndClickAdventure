// Überlagerung, die ihr Bild selbst zeichnet. In der Bildkette steht sie hinter allem, was darunter liegt: three ruft
// `updateBefore` in dieser Reihenfolge auf, der Hauptpass ist dann schon fertig.
import { NodeUpdateType, TempNode, type Node } from "three/webgpu";
import { nodeObject } from "three/tsl";

class DrawnOverlay extends TempNode<"vec4"> {
  static get type() { return "DrawnOverlay"; }
  private readonly layer: Node<"vec4">;
  private readonly draw: () => void;
  constructor(layer: Node<"vec4">, draw: () => void) {
    super("vec4");
    this.layer = layer;
    this.draw = draw;
    this.updateBeforeType = NodeUpdateType.FRAME; // wie der Hauptpass, auch wenn zwei Ketten sie im selben Bild benutzen
  }
  override updateBefore(): undefined { this.draw(); }
  override setup() { return this.layer; }
}

export const drawnOverlay = (layer: Node<"vec4">, draw: () => void): Node<"vec4"> => nodeObject(new DrawnOverlay(layer, draw)) as unknown as Node<"vec4">;
