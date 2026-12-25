// Nebenziele mit denselben Texturen wie der Hauptpass. Nur dann findet three dessen Programme wieder (RenderContexts.js).
import { DepthTexture, RenderTarget } from "three/webgpu";

/** Woran three erkennt, ob ein Programm zu einem Ziel passt */
export const shapeOf = ({ textures, depthTexture }: RenderTarget): string => [...textures.flatMap((t) => [t.name, t.type, t.format, t.colorSpace]), depthTexture!.type, depthTexture!.format].join();

export function targetLike(main: RenderTarget, width: number, height: number): RenderTarget {
  const side = new RenderTarget(width, height, { count: main.textures.length, type: main.texture.type, depthTexture: new DepthTexture(width, height) });
  main.textures.forEach(({ name, type, format, colorSpace }, i) => Object.assign(side.textures[i]!, { name, type, format, colorSpace }));
  Object.assign(side.depthTexture!, { type: main.depthTexture!.type, format: main.depthTexture!.format });
  return side;
}
