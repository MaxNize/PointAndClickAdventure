// Sorgt dafür, dass gleiche Materialien in jedem Raum denselben Shader ergeben, auch im ersten. three 0.188 legt die Uniform
// `cameraWorldMatrix` erst an, wenn ein Shader sie das erste Mal braucht (nodes/accessors/Camera.js). In allem, was dabei
// gerade übersetzt wird, steht sie an anderer Stelle als später: Der Text ist verschieden, und der zweite Raum brauchte
// alle Programme noch einmal. Einmal vorweg gezeichnet, steht sie überall gleich.
import { NodeMaterial, QuadMesh, RenderTarget, type WebGPURenderer } from "three/webgpu";
import { cameraWorldMatrix, vec4 } from "three/tsl";

/** Vor dem ersten Material eines Raums aufrufen, außerhalb eines Bildes. */
export function settleShaders(renderer: WebGPURenderer): void {
  const material = new NodeMaterial(), target = new RenderTarget(1, 1, { depthBuffer: false }), before = renderer.getRenderTarget();
  material.name = "vorweg";
  material.fragmentNode = cameraWorldMatrix.mul(vec4(1));
  renderer.setRenderTarget(target);
  new QuadMesh(material).render(renderer);
  renderer.setRenderTarget(before);
  material.dispose(); target.dispose();
}
