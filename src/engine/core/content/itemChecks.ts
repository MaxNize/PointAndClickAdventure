// Prüfungen der Gegenstände (FA-G-11, Asset-Vertrag: Gegenstand): Typ und Höchstmenge, icon.svg vorhanden, doppelte
// Kombinationen und world.svg für platzierte Gegenstände. Verweise in `combine` prüft references.ts, Anker und
// viewBox der SVGs svgChecks.ts.
import type { ContentError } from "../schema/index.ts";
import type { ContentIndex, ItemEntry } from "./load.ts";

type Add = (code: string, file: string, message: string) => void;

function countErrors(i: ItemEntry, add: Add) {
  const { type, maxCount } = i.def;
  if (type === "quest" && maxCount === undefined) add("item.quest-max-missing", i.file, "Questgegenstand braucht maxCount");
  if (type === "alchemie" && maxCount !== undefined) add("item.alchemie-max-forbidden", i.file, "Alchemiegegenstand darf kein maxCount haben");
}

/** Jeder Gegenstand braucht ein Inventar-Icon, auch wenn er nie im Raum liegt. */
function iconErrors(i: ItemEntry, add: Add) {
  if (i.iconSvg === undefined) add("item.icon-missing", i.file, "icon.svg fehlt neben item.json");
}

/** Dasselbe Paar bei beiden Gegenständen. Gemeldet einmal je Paar, beim Gegenstand mit der kleineren ID. */
function combineErrors(id: string, i: ItemEntry, content: ContentIndex, add: Add) {
  for (const other of Object.keys(i.def.combine ?? {}))
    if (id < other && content.items.get(other)?.def.combine?.[id])
      add("item.combine-duplicate", i.file, `combine.${other}: Kombination steht auch bei „${other}“ (combine.${id}), sie gehört nur zu einem`);
}

/** Platzierter Gegenstand ohne world.svg. Unbekannte Gegenstände meldet references.ts als content.ref-missing. */
function worldErrors(content: ContentIndex, add: Add) {
  for (const r of content.rooms.values())
    r.def.items?.forEach((p, n) => {
      const entry = content.items.get(p.item);
      if (entry && entry.worldSvg === undefined) add("item.world-missing", r.file, `items.${n}: Gegenstand „${p.item}“ hat kein world.svg`);
    });
}

export function itemErrors(content: ContentIndex): ContentError[] {
  const errors: ContentError[] = [];
  const add: Add = (code, file, message) => errors.push({ code, file, message });
  for (const [id, i] of content.items) {
    countErrors(i, add);
    iconErrors(i, add);
    combineErrors(id, i, content, add);
  }
  worldErrors(content, add);
  return errors;
}
