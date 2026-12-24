// Kamera vor der Figur: reine Rechnung aus Nähe, Höhe und Kreisen. Die Figur steht im Ursprung, die Kamera blickt zu ihr.
import { clamp } from "./address.ts";

export const FOV = 28;
/** Abstand (m), in dem das Gesicht das Bild füllt */
const FACE = 1.05;
/** Luft über und unter der Figur */
const ROOM = 1.24;
const RAD = Math.PI / 180;

export type Stand = { /** Ort der Kamera relativ zu den Füßen der Figur */ offset: [number, number, number]; /** Blickpunkt über den Füßen */ target: [number, number, number] };

/** `height`: Höhe der größten Figur im Bild, `face`: Höhe des Gesichts der gewählten. `front`: Drehung um y, unter der die Kamera „vorn“ steht. */
export function cameraStand({ zoom, pitch, circle }: { zoom: number; pitch: number; circle: number }, { height, face, front }: { height: number; face: number; front: number }): Stand {
  const full = (height * ROOM) / 2 / Math.tan((FOV * RAD) / 2), near = clamp(zoom, 0, 1);
  const distance = zoom < 0 ? full * 2 ** -zoom : full * (FACE / full) ** near;
  const y = height * 0.5 + (face - height * 0.5) * Math.sin((near * Math.PI) / 2), yaw = front + circle * RAD, p = pitch * RAD;
  // Nie unter den Boden
  return { target: [0, y, 0], offset: [Math.sin(yaw) * Math.cos(p) * distance, Math.max(0.12, y + Math.sin(p) * distance), Math.cos(yaw) * Math.cos(p) * distance] };
}
