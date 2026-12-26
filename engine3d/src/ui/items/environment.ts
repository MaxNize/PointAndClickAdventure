// Umgebung für alles, was die Oberfläche groß vor die Kamera holt: Gegenstände (showcase.ts) und das Rezeptbuch (book/scene.ts).
import { BackSide, BoxGeometry, Color, Mesh, MeshBasicNodeMaterial, PMREMGenerator, Scene, type WebGPURenderer } from "three/webgpu";

/** Lichtschein für Spiegelungen: helles Feld vorn oben, glühendes Fenster links, violetter Grund */
export function environment(renderer: WebGPURenderer) {
  const scene = new Scene();
  const panel = (size: [number, number, number], at: [number, number, number], tint: number, power: number, inside = false) => {
    const mesh = new Mesh(new BoxGeometry(...size), new MeshBasicNodeMaterial({ color: new Color(tint).multiplyScalar(power), ...(inside ? { side: BackSide } : {}) }));
    mesh.position.set(...at);
    scene.add(mesh);
    return mesh;
  };
  const panels = [
    panel([10, 7, 10], [0, 0, 0], 0x5a3a40, 0.55, true),
    panel([3.4, 0.1, 2.2], [-0.8, 3, 2.4], 0xffe2b0, 5), panel([5, 2.4, 0.1], [-0.6, 1.9, 4.6], 0xffcf98, 2.4),
    // Von vorn unten: Sonst spiegeln schräge Flächen, die nach unten zeigen (Stern im Siegel), nur den dunklen Grund.
    panel([4.5, 1.2, 0.1], [0.4, -2.2, 4.6], 0xffbf80, 1.5),
    panel([0.1, 3, 2.6], [-4.7, 0.6, -0.6], 0xff9a5a, 2.6), panel([0.1, 2.4, 1], [4.7, 0.4, -2], 0x9a78c8, 1.6),
  ];
  const generator = new PMREMGenerator(renderer), target = generator.fromScene(scene, 0.02);
  generator.dispose();
  for (const p of panels) { p.geometry.dispose(); p.material.dispose(); }
  return target;
}
