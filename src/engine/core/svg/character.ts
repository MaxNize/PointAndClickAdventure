// Struktur von character.svg, world.svg und prop.svg (Asset-Vertrag: Figur, Gegenstand, Prop): Ansichten, Teile, Anker, dazu die
// Teile aus animations.json im Abgleich mit der Ansicht (NF-V-01).
import type { CharacterEntry } from "../content/load.ts";
import type { ContentError } from "../schema/index.ts";
import { ANCHOR, dataParts, duplicates, topGroup } from "./parts.ts";
import type { SvgNode } from "./tree.ts";

export const VIEWS = ["side", "front", "back"] as const;
export type View = (typeof VIEWS)[number];

type Add = (code: string, message: string) => void;

function anchorFinding(count: number, where: string, code: string, add: Add) {
  if (count === 0) add(code, `${where}: Anker data-part="${ANCHOR}" fehlt`);
  if (count > 1) add(code, `${where}: ${count} Anker, erlaubt ist genau einer`);
}

function viewErrors(group: SvgNode, view: View, add: Add) {
  const names = dataParts(group).map((p) => p.name);
  for (const name of duplicates(names.filter((n) => n !== ANCHOR)))
    add("character.part-duplicate", `view-${view}: Teilname „${name}“ ist doppelt`);
  anchorFinding(names.filter((n) => n === ANCHOR).length, `view-${view}`, "character.anchor-missing", add);
}

/** Teilnamen je Ansicht, für Ansichten, die es im SVG gibt. */
function partsByView(root: SvgNode): Map<View, Set<string>> {
  const byView = new Map<View, Set<string>>();
  for (const view of VIEWS) {
    const group = topGroup(root, `view-${view}`);
    if (group) byView.set(view, new Set(dataParts(group).map((p) => p.name)));
  }
  return byView;
}

function animationPartErrors(entry: CharacterEntry, byView: Map<View, Set<string>>, add: Add) {
  for (const [name, anim] of Object.entries(entry.animations ?? {}))
    for (const view of VIEWS) {
      const parts = byView.get(view);
      anim.views[view]?.tracks.forEach((t, i) => {
        if (parts && !parts.has(t.part)) add("animation.part-unknown", `${name}.views.${view}.tracks.${i}: Teil „${t.part}“ fehlt in view-${view}`);
      });
    }
}

export function characterSvgErrors(root: SvgNode, entry: CharacterEntry, file: string): ContentError[] {
  const errors: ContentError[] = [];
  const addTo = (f: string): Add => (code, message) => errors.push({ code, file: f, message });
  for (const view of VIEWS) {
    const group = topGroup(root, `view-${view}`);
    if (group) viewErrors(group, view, addTo(file));
    else addTo(file)("character.view-missing", `Ansichtsgruppe „view-${view}“ fehlt`);
  }
  animationPartErrors(entry, partsByView(root), addTo(entry.file.replace(/[^/]+$/, "animations.json")));
  return errors;
}

/** Genau ein Anker in einer Datei ohne Ansichten: world.svg eines Gegenstands oder prop.svg (FA-E-25). */
function singleAnchorErrors(root: SvgNode, file: string, where: string, code: string): ContentError[] {
  const errors: ContentError[] = [];
  const count = dataParts(root).filter((p) => p.name === ANCHOR).length;
  anchorFinding(count, where, code, (c, message) => errors.push({ code: c, file, message }));
  return errors;
}

export const itemSvgErrors = (root: SvgNode, file: string) => singleAnchorErrors(root, file, "world.svg", "item.anchor-missing");
export const propSvgErrors = (root: SvgNode, file: string) => singleAnchorErrors(root, file, "prop.svg", "prop.anchor-missing");
