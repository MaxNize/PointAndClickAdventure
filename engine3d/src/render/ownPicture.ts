// Bilder von Hand (`game.step`) für Filme, Prüfungen und Tests. three rechnet Hauptpass und Schatten je Bildnummer nur einmal, und die
// zählt sonst nur requestAnimationFrame hoch. Zwei Schritte zwischen zwei Bildern des Browsers zeigten sonst zweimal dasselbe: Licht und
// Schatten rückten in Stufen nach. Lief davor das Aufwärmen (world/warmPass.ts), stand sogar dessen Bild da, ohne Figuren und deren
// Schatten. Im Spiel zählt der Browser. Greift in Interna von three 0.188 ein (`nodeFrame.frameId`), wie unseen.ts.
import type { WebGPURenderer } from "three/webgpu";

/** Gibt jedem Aufruf von `draw` eine eigene Bildnummer. Wer selbst schon weitergezählt hat, überspringt nur eine. */
export const ownPicture = <A extends unknown[]>(renderer: WebGPURenderer, draw: (...args: A) => void) => (...args: A): void => {
  (renderer as unknown as { _nodes: { nodeFrame: { frameId: number } } })._nodes.nodeFrame.frameId++;
  draw(...args);
};
