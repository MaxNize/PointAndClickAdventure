// SVG-Prüfungen des Validators (NF-V-01): jede SVG-Datei unter content/ einmal parsen, dann die Regeln für alle
// Dateien und die Raumstruktur. Figuren- und Gegenstandsstruktur (Ansichten, Teile, Anker) prüft noch die Darstellung.
import type { ContentError } from "../schema/index.ts";
import { roomSvgErrors } from "../svg/room.ts";
import { svgRuleErrors, type SvgKind } from "../svg/rules.ts";
import { parseSvgTree, type SvgNode } from "../svg/tree.ts";
import type { ContentIndex } from "./load.ts";

type Source = { kind: SvgKind; text: string; file: string; then?: (root: SvgNode) => ContentError[] };

const sibling = (jsonFile: string, name: string) => jsonFile.replace(/[^/]+$/, name);

function sources(content: ContentIndex): Source[] {
  const out: Source[] = [];
  for (const r of content.rooms.values()) {
    const file = sibling(r.file, "room.svg");
    out.push({ kind: "room", text: r.svg, file, then: (root) => roomSvgErrors(root, r.def, file, r.file) });
  }
  for (const c of content.characters.values())
    if (c.svg !== undefined) out.push({ kind: "character", text: c.svg, file: sibling(c.file, "character.svg") });
  for (const i of content.items.values())
    if (i.worldSvg !== undefined) out.push({ kind: "item", text: i.worldSvg, file: sibling(i.file, "world.svg") });
  return out;
}

function check(s: Source): ContentError[] {
  const parsed = parseSvgTree(s.text);
  if (!parsed.root) return [{ code: "svg.parse", file: s.file, message: `kein gültiges SVG: ${parsed.error}` }];
  return [...svgRuleErrors(parsed.root, s.file, s.kind), ...(s.then?.(parsed.root) ?? [])];
}

export const svgErrors = (content: ContentIndex): ContentError[] => sources(content).flatMap(check);
