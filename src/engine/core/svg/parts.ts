// Teile (`data-part`) und oberste Gruppen eines SVG-Baums, gemeinsam für Raum, Figur und Gegenstand (NF-V-01).
import { walk, type SvgNode } from "./tree.ts";

export const ANCHOR = "anchor";

/** Element mit `data-part`, dazu seine Vorfahren (Wurzel zuerst). */
export type Part = { name: string; line: number; ancestors: readonly SvgNode[] };

export function dataParts(root: SvgNode): Part[] {
  const parts: Part[] = [];
  walk(root, (n, ancestors) => {
    const name = n.attrs["data-part"];
    if (name !== undefined) parts.push({ name, line: n.line, ancestors });
  });
  return parts;
}

/** Oberste Gruppe `<g id="…">` direkt unter der Wurzel. */
export const topGroup = (root: SvgNode, id: string) => root.children.find((c) => c.name === "g" && c.attrs.id === id);

/** Liegt das Teil in der obersten Gruppe `group`? `ancestors[0]` ist die Wurzel, `ancestors[1]` die oberste Gruppe. */
export const inTopGroup = (part: Part, group: SvgNode) => part.ancestors[1] === group;

/** Namen, die in der Liste mehrfach vorkommen, je einmal. */
export function duplicates(names: readonly string[]): string[] {
  const seen = new Set<string>();
  const twice = new Set<string>();
  for (const n of names) (seen.has(n) ? twice : seen).add(n);
  return [...twice];
}
