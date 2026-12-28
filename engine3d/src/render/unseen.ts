// Ein Bild, das niemand sieht, vor dem eigentlichen im selben Bild (app/previews.ts): Es baut Programme und hinterlässt sonst nichts.
// Dafür braucht es zweierlei. Was über mehrere Bilder mittelt, ruht so lange, sonst schiene der fremde Raum noch in den nächsten Bildern
// durch. Und danach gilt eine neue Bildnummer: three rechnet Hauptpass, Effekte und Schatten je Nummer nur einmal (NodeFrame.js), das
// eigentliche Bild zeigte sonst noch einmal das ungesehene. Greift in Interna von three 0.188 ein (`nodeFrame.frameId`), wie capture.ts.
import type { NodeFrame, WebGPURenderer } from "three/webgpu";

let unseen = false;
/** Zeichnet gerade `drawUnseen`? Dann bleibt jeder Verlauf, wie er ist. Seine Programme stehen seit dem Laden, sie hängen an keinem Raum. */
export const isUnseen = (): boolean => unseen;

/** Muss laufen, bevor sich für das eigentliche Bild etwas bewegt: three nimmt den Stand von hier als den des vorigen Bildes. */
export function drawUnseen(renderer: WebGPURenderer, draw: () => void): void {
  unseen = true;
  try { draw(); } finally {
    unseen = false;
    (renderer as unknown as { _nodes: { nodeFrame: { frameId: number } } })._nodes.nodeFrame.frameId++;
  }
}

/** Lässt einen fremden Knoten mit Verlauf ruhen, solange niemand das Bild sieht. Er zeigt dann sein letztes. */
export function restUnseen<T extends object>(node: T): T {
  const inner = node as T & { updateBefore(frame: NodeFrame): unknown }, run = inner.updateBefore.bind(node);
  inner.updateBefore = (frame) => (unseen ? undefined : run(frame));
  return node;
}
