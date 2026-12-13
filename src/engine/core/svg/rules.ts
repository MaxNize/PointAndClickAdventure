// SVG-Regeln für alle Dateien (Asset-Vertrag: README, „SVG-Regeln für alle Dateien“). Eine Funktion je Regel.
import type { ContentError } from "../schema/index.ts";
import { walk, type SvgNode } from "./tree.ts";

/** `item` ist world.svg (Gegenstand im Raum), `icon` ist icon.svg (Inventar), `prop` ist prop.svg (FA-E-25). */
export type SvgKind = "room" | "character" | "item" | "icon" | "prop";

export const ROOM_VIEWBOX = "0 0 1920 1080";
export const ICON_VIEWBOX = "0 0 128 128";
const FORBIDDEN = new Set(["image", "text", "script", "foreignObject", "style"]);
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const HREF = new Set(["href", "xlink:href"]);

type Finding = { code: string; message: string };
type NodeRule = (node: SvgNode, kind: SvgKind) => Finding[];

const at = (node: SvgNode, message: string) => `Zeile ${node.line}: ${message}`;

const NODE_RULES: NodeRule[] = [
  (n) => (FORBIDDEN.has(n.name) ? [{ code: "svg.forbidden-element", message: at(n, `verbotenes Element <${n.name}>`) }] : []),
  (n) =>
    Object.keys(n.attrs)
      .filter((a) => /^on/i.test(a))
      .map((a) => ({ code: "svg.forbidden-attribute", message: at(n, `Event-Attribut ${a} an <${n.name}>`) })),
  (n) =>
    Object.entries(n.attrs)
      .filter(([a, v]) => HREF.has(a) && !v.startsWith("#"))
      .map(([a, v]) => ({ code: "svg.external-ref", message: at(n, `${a}="${v}" zeigt nicht auf ein Ziel in der Datei`) })),
  (n, kind) =>
    kind === "character" && n.name === "filter" ? [{ code: "svg.filter-in-character", message: at(n, "<filter> in einer Figur") }] : [],
];

/** Räume und Inventar-Icons haben eine feste viewBox, Figuren und Gegenstände im Raum eine beliebige gültige. */
const FIXED_VIEWBOX: Partial<Record<SvgKind, string>> = { room: ROOM_VIEWBOX, icon: ICON_VIEWBOX };

function viewBoxFinding(root: SvgNode, kind: SvgKind): Finding[] {
  const raw = root.attrs.viewBox;
  const fixed = FIXED_VIEWBOX[kind];
  if (fixed !== undefined)
    return raw?.trim().split(/[\s,]+/).join(" ") === fixed ? [] : [{ code: "svg.viewbox", message: `viewBox muss „${fixed}“ sein` }];
  const v = (raw ?? "").trim().split(/[\s,]+/).map(Number);
  const ok = v.length === 4 && v.every(Number.isFinite) && v[2]! > 0 && v[3]! > 0;
  return ok ? [] : [{ code: "svg.viewbox", message: raw === undefined ? "viewBox fehlt" : `viewBox „${raw}“ ist ungültig` }];
}

function idFindings(root: SvgNode): Finding[] {
  const seen = new Set<string>();
  const out: Finding[] = [];
  walk(root, (n) => {
    const id = n.attrs.id;
    if (id === undefined) return;
    if (seen.has(id)) out.push({ code: "svg.duplicate-id", message: at(n, `ID „${id}“ ist doppelt`) });
    if (!ID.test(id)) out.push({ code: "svg.id-format", message: at(n, `ID „${id}“ verletzt das ID-Format`) });
    seen.add(id);
  });
  return out;
}

export function svgRuleErrors(root: SvgNode, file: string, kind: SvgKind): ContentError[] {
  const findings = [...viewBoxFinding(root, kind), ...idFindings(root)];
  walk(root, (n) => NODE_RULES.forEach((rule) => findings.push(...rule(n, kind))));
  return findings.map((f) => ({ ...f, file }));
}
