// Wo steht eine Figur in diesem Bild wirklich? Für occlusion.mjs, unabhängig von der Tiefe, gegen die die Effekte prüfen: Die Figur
// wird allein noch einmal gezeichnet, in ein eigenes Ziel mit eigener Tiefe. Liest der Effekt eine falsche Tiefe, fällt es deshalb auf.
import {
  Color, Matrix4, MeshBasicNodeMaterial, PerspectiveCamera, RenderTarget, Scene,
  type Object3D, type WebGPURenderer,
} from "three/webgpu";

/** Blick des Hauptpasses, festgehalten, während er zeichnet: Nur dann steckt der Versatz der Kantenglättung in der Projektion. */
export function keepView(camera: PerspectiveCamera): PerspectiveCamera {
  const kept = new PerspectiveCamera().copy(camera, false);
  kept.view = null;
  kept.matrixAutoUpdate = kept.matrixWorldAutoUpdate = false;
  kept.matrixWorld.copy(camera.matrixWorld);
  kept.matrixWorldInverse.copy(camera.matrixWorld).invert();
  kept.projectionMatrix.copy(camera.projectionMatrix);
  kept.projectionMatrixInverse.copy(new Matrix4().copy(camera.projectionMatrix).invert());
  return kept;
}

export type FigureMask = {
  /** Deckt die Figur den Bildpunkt, in dem dieser Ort liegt? Ort je Achse 0 bis 1, von links oben. */
  covers(u: number, v: number): boolean;
};

/** `width` und `height`: Innenauflösung des Hauptpasses. Nach dem Bild aufrufen, nie darin. */
export async function figureMask(
  renderer: WebGPURenderer, figure: Object3D, view: PerspectiveCamera, width: number, height: number,
): Promise<FigureMask> {
  const alone = new Scene(), target = new RenderTarget(width, height), white = new MeshBasicNodeMaterial({ color: 0xffffff });
  const before = renderer.getRenderTarget();
  alone.background = new Color(0);
  alone.overrideMaterial = white;
  alone.children.push(figure); // ohne `add`: Die Figur bleibt an ihrem Platz in der Szene des Spiels
  try {
    renderer.setRenderTarget(target);
    renderer.render(alone, view);
    renderer.setRenderTarget(before);
    const pixels = await renderer.readRenderTargetPixelsAsync(target, 0, 0, width, height) as Uint8Array;
    // WebGL liefert die unterste Zeile zuerst.
    const upsideDown = !(renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend;
    return {
      covers(u, v) {
        const x = Math.floor(u * width), y = Math.floor(v * height);
        return pixels[4 * ((upsideDown ? height - 1 - y : y) * width + x)]! > 127;
      },
    };
  } finally {
    renderer.setRenderTarget(before);
    alone.children.length = 0;
    target.dispose();
    white.dispose();
  }
}
