// Was sich im Messing spiegelt (FA-E-62): ein dunkles Zimmer mit wenigen schmalen Lichtbahnen. Davon bekommt altes Metall klare Glanzkanten
// neben tiefen Schatten. Die Umgebung der Oberfläche (ui/items/environment.ts) ist rundum hell, darin sähe es aus wie Wachs.
import { BackSide, BoxGeometry, Color, Mesh, MeshBasicNodeMaterial, PMREMGenerator, Scene, type WebGPURenderer } from "three/webgpu";

type Three = [number, number, number];
/** Größe, Ort um den Tisch (y nach oben, z zum Betrachter), Farbe, Stärke */
const BANDS: readonly { size: Three; at: Three; tint: string; power: number }[] = [
  // Links oben längs: die Glanzkante am aufrechten Schaft. Hinten quer: dieselbe an quer liegenden Stücken.
  { size: [0.9, 0.1, 9], at: [-3.6, 3, 0], tint: "#ffd9a0", power: 9 }, { size: [9, 0.1, 0.9], at: [0, 2.8, -4], tint: "#ffcf94", power: 6 },
  { size: [0.1, 0.5, 9], at: [4.7, 1.1, 0], tint: "#a9bcf0", power: 2.4 }, { size: [2.6, 0.1, 2.6], at: [0.6, 4.6, 1.6], tint: "#c98f58", power: 0.7 },
];

export function mirrorOf(renderer: WebGPURenderer) {
  const scene = new Scene(), made = [new Mesh(new BoxGeometry(10, 10, 10), new MeshBasicNodeMaterial({ color: new Color("#5a4030").multiplyScalar(0.5), side: BackSide }))];
  for (const { size, at, tint, power } of BANDS) { const m = new Mesh(new BoxGeometry(...size), new MeshBasicNodeMaterial({ color: new Color(tint).multiplyScalar(power) })); m.position.set(...at); made.push(m); }
  scene.add(...made);
  const generator = new PMREMGenerator(renderer), target = generator.fromScene(scene, 0.015);
  generator.dispose();
  for (const m of made) { m.geometry.dispose(); m.material.dispose(); }
  return target;
}
