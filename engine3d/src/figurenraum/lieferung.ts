// Prüft eine gelieferte Figur (Ordner oder ZIP). Platzhalter: Die Prüfung selbst kommt mit FA-DEV-28, bis dahin gibt es keine.
import type { FigureSpec } from "../world/characterRig.ts";

export type Delivery = {
  id: string;
  name: string;
  verdict: "gruen" | "gelb" | "rot";
  messages: { code: string; text: string }[];
  /** Fehlt bei Rot, wenn nichts zu zeigen ist. */
  figure?: { glb: string; spec: FigureSpec };
};

export async function checkDelivery(_files: readonly File[]): Promise<Delivery[]> {
  return [];
}

/** Dateien aus einem `drop`-Ereignis, samt Ordnern. Sofort im Ereignis aufrufen, danach ist die Liste leer. */
export async function droppedFiles(_data: DataTransfer): Promise<File[]> {
  return [];
}

/** Holt eine schon geprüfte Lieferung nach dem Neuladen zurück. Leer: Sie liegt nicht mehr da. */
export async function recallDelivery(_glb: string): Promise<Delivery[]> {
  return [];
}
