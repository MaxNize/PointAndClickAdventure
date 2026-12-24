// Aufnahme eines Raums in sechs Seiten, für Spiegelungen. Gezeichnet wird mit den Programmen des Hauptpasses: gleiche Ziele,
// derselbe `mrt()`-Knoten und eine Ruftiefe tiefer, dann findet three sie wieder (RenderContexts.js). `PMREMGenerator.fromScene`
// zeichnet dagegen in ein einzelnes Ziel und übersetzt jedes Material ein zweites Mal, sofort und für ein einziges Bild.
// Greift in Interna von three 0.188 ein (`_callDepth`, `nodeFrame.frameId`), wie world/warmPass.ts.
import { CubeCamera, CubeRenderTarget, DepthTexture, HalfFloatType, LinearMipmapLinearFilter, LinearSRGBColorSpace, NodeMaterial, PMREMGenerator, Quaternion, QuadMesh, RenderTarget, type Camera, type PassNode, type Scene, type TextureNode, type Vector3, type WebGPURenderer } from "three/webgpu";
import { texture, vec4 } from "three/tsl";
import { createGlowPaint, type Glow } from "./captureGlow.ts";

/** Kantenlänge einer Seite. Kleiner nimmt PMREMGenerator nicht. */
export const CAPTURE_SIZE = 256;
const UPRIGHT = new Quaternion();

export type Capture = {
  /** Leere, schwarze Spiegelung. Danach steht ihr Knoten in den Materialien, und eine Aufnahme füllt nur noch die Textur. */
  empty(): CubeRenderTarget;
  /**
   * Nimmt `scene` von `from` (Weltachsen) in `into` auf. `next` zeichnet genau eine Seite und gibt `false`, sobald die Spiegelung
   * fertig ist. Vorher bleibt `into`, wie es war. Was nicht aufs Bild soll, blendet der Aufrufer für die Dauer von `next` aus.
   * `turn` dreht die Seiten mit, etwa in die Achsen eines Raums. Dann gilt auch die Richtung beim Nachsehen in diesen Achsen.
   * `glows` malt leuchtende Punkte dazu, die nicht in der Szene stehen (captureGlow.ts).
   */
  begin(scene: Scene, from: Vector3, into: CubeRenderTarget, turn?: Quaternion, glows?: readonly Glow[]): { next(): boolean };
  /** Die Würfel aus `empty` gehören dem Aufrufer und bleiben. */
  dispose(): void;
};

/** Woran three erkennt, ob ein Programm zu einem Ziel passt */
const shapeOf = ({ textures, depthTexture }: RenderTarget) => [...textures.flatMap((t) => [t.name, t.type, t.format, t.colorSpace]), depthTexture!.type, depthTexture!.format].join();
/** Ziel mit denselben Texturen wie der Hauptpass */
function targetLike(main: RenderTarget): RenderTarget {
  const side = new RenderTarget(CAPTURE_SIZE, CAPTURE_SIZE, { count: main.textures.length, type: main.texture.type, depthTexture: new DepthTexture(CAPTURE_SIZE, CAPTURE_SIZE) });
  main.textures.forEach(({ name, type, format, colorSpace }, i) => Object.assign(side.textures[i]!, { name, type, format, colorSpace }));
  Object.assign(side.depthTexture!, { type: main.depthTexture!.type, format: main.depthTexture!.format });
  return side;
}

/** `scenePass`: der Hauptpass, je Seite neu gefragt. Nach einem Umbau der Bildkette hat er vielleicht andere Ziele. */
export function createCapture(renderer: WebGPURenderer, scenePass: () => PassNode): Capture {
  const inner = renderer as unknown as { _callDepth: number; _nodes: { nodeFrame: { frameId: number } } };
  const generator = new PMREMGenerator(renderer);
  const cube = new CubeRenderTarget(CAPTURE_SIZE, { type: HalfFloatType, colorSpace: LinearSRGBColorSpace, minFilter: LinearMipmapLinearFilter, generateMipmaps: false, depthBuffer: false });
  const eyes = new CubeCamera(0.05, 40, cube), material = new NodeMaterial(), copy = new QuadMesh(material), paint = createGlowPaint(CAPTURE_SIZE);
  let side: RenderTarget | undefined, picture: TextureNode | undefined, depth: TextureNode | undefined;

  const target = (): RenderTarget => {
    const { renderTarget: main } = scenePass();
    if (side && shapeOf(side) === shapeOf(main)) return side;
    side?.dispose();
    side = targetLike(main);
    if (picture && depth) { picture.value = side.texture; depth.value = side.depthTexture!; }
    else {
      picture = texture(side.texture) as TextureNode; depth = texture(side.depthTexture!) as TextureNode;
      material.name = "Spiegelung / Seite";
      material.fragmentNode = vec4(picture.rgb.add(paint.node(depth)), 1);
      material.depthTest = material.depthWrite = false;
    }
    return side;
  };
  /** Zeichnet mit eigenen Zielen und stellt danach alles zurück. */
  const apart = (run: () => void) => {
    const { autoClear, autoClearColor, autoClearDepth } = renderer, mrt = renderer.getMRT(), before = renderer.getRenderTarget(), face = renderer.getActiveCubeFace(), level = renderer.getActiveMipmapLevel();
    renderer.autoClear = renderer.autoClearColor = renderer.autoClearDepth = true;
    try { run(); } finally { renderer.setRenderTarget(before, face, level); renderer.setMRT(mrt); Object.assign(renderer, { autoClear, autoClearColor, autoClearDepth }); }
  };
  const draw = (scene: Scene, face: number, glows: readonly Glow[]) => apart(() => {
    renderer.setRenderTarget(target());
    renderer.setMRT(scenePass().getMRT());
    // Schatten zeichnet three je Kamera nur einmal pro Bild, siehe warmPass.ts.
    inner._nodes.nodeFrame.frameId++;
    inner._callDepth++;
    try { renderer.render(scene, eyes.children[face] as Camera); } finally { inner._callDepth--; }
    paint.aim(glows, eyes.children[face] as Camera);
    renderer.setMRT(null);
    renderer.setRenderTarget(cube, face);
    copy.render(renderer);
  });

  return {
    empty() { let made: CubeRenderTarget | undefined; apart(() => { renderer.setMRT(null); renderer.initRenderTarget(cube); made = generator.fromCubemap(cube.texture); }); return made!; },
    begin(scene, from, into, turn = UPRIGHT, glows = []) {
      let face = 0;
      return {
        next() {
          if (face > 5) return false;
          if (eyes.coordinateSystem !== renderer.coordinateSystem) { eyes.coordinateSystem = renderer.coordinateSystem; eyes.updateCoordinateSystem(); }
          eyes.position.copy(from);
          eyes.quaternion.copy(turn);
          eyes.updateMatrixWorld(true);
          draw(scene, face, glows);
          if (++face < 6) return true;
          apart(() => { renderer.setMRT(null); generator.fromCubemap(cube.texture, into); });
          return false;
        },
      };
    },
    dispose() { generator.dispose(); cube.dispose(); side?.dispose(); material.dispose(); },
  };
}
