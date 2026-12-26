// Prüfungen der Gegenstände (FA-G-11, Asset-Vertrag: Gegenstand): Typ und Höchstmenge, Typ gegen Typordner (FA-G-13),
// höchstens ein Splitter und keiner in `combine` (FA-G-16), icon.svg vorhanden, doppelte Kombinationen und world.svg für platzierte Gegenstände. Verweise in `combine` prüft references.ts, Anker und
// viewBox der SVGs svgChecks.ts.
import type { ContentError } from "../schema/index.ts";
import type { ContentIndex, ItemEntry } from "./load.ts";
import { classifyPath } from "./paths.ts";

type Add = (code: string, file: string, message: string) => void;

function countErrors(i: ItemEntry, add: Add) {
  const { type, maxCount } = i.def;
  if (type !== "alchemie" && maxCount === undefined) add("item.quest-max-missing", i.file, `${type === "quest" ? "Questgegenstand" : "Splitter"} braucht maxCount`);
  if (type === "alchemie" && maxCount !== undefined) add("item.alchemie-max-forbidden", i.file, "Alchemiegegenstand darf kein maxCount haben");
}

/** Im Typordner `quest/` oder `alchemie/` muss `type` zum Ordner passen. Flache Gegenstände prüft das nicht (FA-G-13). */
function folderErrors(i: ItemEntry, add: Add) {
  const c = classifyPath(i.file);
  const folder = "folder" in c ? c.folder : undefined;
  if (folder !== undefined && folder !== i.def.type)
    add("item.type-folder-mismatch", i.file, `type „${i.def.type}“ passt nicht zum Typordner „${folder}“`);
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

/** „Kombinieren mit …“ gibt es für den Splitter nie, weder an ihm noch als Ziel (FA-G-16, itemMenu.ts). Gemeldet je Eintrag. */
function splitterCombineErrors(id: string, i: ItemEntry, content: ContentIndex, add: Add) {
  for (const other of Object.keys(i.def.combine ?? {})) {
    const splitter = [id, other].find((x) => content.items.get(x)?.def.type === "splitter");
    if (splitter !== undefined)
      add("item.splitter-combine", i.file, `combine.${other}: Den Splitter „${splitter}“ bietet das Menü nie zum Kombinieren an. Entferne den Eintrag oder nutze \`useItem\` oder \`give\` am Ziel`);
  }
}

/** Die Anzeige hat ein Feld für den Splitter, also gibt es höchstens eine Art davon (FA-G-16). Gemeldet je weiterem. */
function splitterErrors(content: ContentIndex, add: Add) {
  const [first, ...more] = [...content.items].filter(([, i]) => i.def.type === "splitter");
  for (const [, i] of more) add("item.splitter-duplicate", i.file, `Es gibt schon den Splitter „${first![0]}“, je Spiel ist nur einer erlaubt`);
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
    folderErrors(i, add);
    iconErrors(i, add);
    combineErrors(id, i, content, add);
    splitterCombineErrors(id, i, content, add);
  }
  splitterErrors(content, add);
  worldErrors(content, add);
  return errors;
}
