// Namen und Tempo der Figuren: aus dem Spiel, sonst aus den Angaben, die mit der Lieferung kamen (assets-src/<id>/inhalt).
import type { GameContent } from "../app/content.ts";
import { stockEntries, type Entry } from "./roster.ts";

const DELIVERED = import.meta.glob<{ id: string; name: string; speed: number }>("/assets-src/*/inhalt/character.json", { eager: true, import: "default" });

export function stock({ content, figures }: GameContent, built: readonly string[]): Entry[] {
  const known = new Map(Object.values(DELIVERED).map((c) => [c.id, c] as const));
  for (const [id, { def }] of content.characters) if (!known.has(id)) known.set(id, { id, name: def.name, speed: def.speed });
  return stockEntries(figures, known, built);
}
