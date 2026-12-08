// Ebene des Werkzeugs „Hilfslinien“ über der Bühne (FA-DEV-21, Architektur: Testraum): begehbare Fläche mit Löchern,
// Tiefenlinien, Restweg, Rahmen, Drehpunkte der gezeigten Ansicht und Fußpunkt des gewählten Akteurs. Fläche und Tiefe
// rendert React (ändern sich nur mit dem Inhalt), alles Bewegte setzt `useLive` direkt im DOM.
import { Fragment, useRef, type ReactNode, type RefObject } from "react";
import type { Point, Room } from "../../../../../../core/schema/index.ts";
import { STAGE_ID } from "../../../../buehne/studio.ts";
import { toolSetting, type TestraumContext } from "../../../../shell/tool.ts";
import { formatNumber } from "../anzeige.ts";
import { GUIDES, readGuides, TOOL_ID, type Guide } from "../einstellung.ts";
import { readout, type Readout } from "../werte.ts";
import { actorBox, pivotPoints, setAttr, useLive } from "./live.ts";
import "./hilfslinien.css";

const SVG_NS = "http://www.w3.org/2000/svg";
type Refs = { weg: RefObject<SVGPolylineElement | null>; fuss: RefObject<SVGGElement | null>; drehpunkte: RefObject<SVGGElement | null>; rahmen: RefObject<SVGRectElement | null> };

const ring = (points: readonly Point[]) => `M${points.map(([x, y]) => `${x} ${y}`).join("L")}Z`;

function pivotMarker(part: string): SVGGElement {
  const g = document.createElementNS(SVG_NS, "g");
  g.setAttribute("data-guide", "pivot");
  g.setAttribute("data-part", part);
  const dot = document.createElementNS(SVG_NS, "circle");
  dot.setAttribute("r", "4");
  const label = document.createElementNS(SVG_NS, "text");
  label.setAttribute("x", "7");
  label.setAttribute("y", "-6");
  label.textContent = part;
  g.append(dot, label);
  return g;
}

/** Genau eine Marke je Drehpunkt der gezeigten Ansicht, an seiner Lage auf der Bühne. Nicht messbar: versteckt. */
function syncPivots(ctx: TestraumContext, group: SVGGElement, r: Readout | undefined) {
  const pivots = r?.figure?.pivots ?? [];
  const points = r?.figure ? pivotPoints(ctx, r.actor, r.figure.view, pivots) : [];
  const markers = [...group.children];
  pivots.forEach(([part], i) => {
    let marker = markers[i];
    if (marker?.getAttribute("data-part") !== part) {
      marker = pivotMarker(part);
      group.insertBefore(marker, markers[i] ?? null);
      markers.splice(i, 0, marker);
    }
    const p = points[i];
    setAttr(marker, "transform", p && `translate(${p[0]} ${p[1]})`);
    setAttr(marker, "display", p ? undefined : "none");
  });
  for (const extra of markers.slice(pivots.length)) extra.remove();
}

function syncBox(ctx: TestraumContext, rect: SVGRectElement, r: Readout | undefined) {
  const box = r && actorBox(ctx, r.actor);
  setAttr(rect, "display", box ? undefined : "none");
  if (box) for (const [name, v] of Object.entries(box)) setAttr(rect, name, String(v));
}

function syncPath(line: SVGPolylineElement, r: Readout | undefined) {
  setAttr(line, "points", r && r.path.length > 0 ? [[r.x, r.y], ...r.path].map(([x, y]) => `${x},${y}`).join(" ") : "");
}

function syncFoot(foot: SVGGElement, r: Readout | undefined) {
  setAttr(foot, "transform", r && `translate(${r.x} ${r.y})`);
  setAttr(foot, "display", r ? undefined : "none");
}

function syncOverlay(ctx: TestraumContext, refs: Refs) {
  const [weg, fuss, drehpunkte, rahmen] = [refs.weg.current, refs.fuss.current, refs.drehpunkte.current, refs.rahmen.current];
  if (!weg && !fuss && !drehpunkte && !rahmen) return;
  const r = readout({ content: ctx.content, state: ctx.runtime.state }, ctx.selected);
  if (weg) syncPath(weg, r);
  if (fuss) syncFoot(fuss, r);
  if (drehpunkte) syncPivots(ctx, drehpunkte, r);
  if (rahmen) syncBox(ctx, rahmen, r);
}

function DepthLines({ depth, width }: { depth: Room["depth"]; width: number }) {
  return (
    <g data-guide="tiefe">
      {(["far", "near"] as const).map((end) => (
        <g key={end} data-depth-end={end}>
          <line x1={0} x2={width} y1={depth[end].y} y2={depth[end].y} />
          <text x={12} y={depth[end].y - 8}>
            {end === "far" ? "fern" : "nah"} y {formatNumber(depth[end].y)}, Skala {formatNumber(depth[end].scale, 3)}
          </text>
        </g>
      ))}
    </g>
  );
}

function Walkable({ room }: { room: Room }) {
  const { outer, holes = [] } = room.walkable;
  return <path data-guide="flaeche" fillRule="evenodd" d={[outer, ...holes].map(ring).join("")} />;
}

function Foot({ refs }: { refs: Refs }) {
  return (
    <g ref={refs.fuss} data-guide="fuss">
      <line x1={-14} x2={14} y1={0} y2={0} />
      <line x1={0} x2={0} y1={-14} y2={14} />
      <circle r={5} />
    </g>
  );
}

type LayerProps = { room: Room; width: number; refs: Refs };

/** Eine Ebene je Hilfe, gezeichnet in der Reihenfolge von GUIDES. */
const LAYERS: Record<Guide, (p: LayerProps) => ReactNode> = {
  flaeche: ({ room }) => <Walkable room={room} />,
  weg: ({ refs }) => <polyline ref={refs.weg} data-guide="weg" />,
  fuss: ({ refs }) => <Foot refs={refs} />,
  drehpunkte: ({ refs }) => <g ref={refs.drehpunkte} data-guide="drehpunkte" />,
  rahmen: ({ refs }) => <rect ref={refs.rahmen} data-guide="rahmen" />,
  tiefe: ({ room, width }) => <DepthLines depth={room.depth} width={width} />,
};

export function HilfslinienOverlay({ ctx }: { ctx: TestraumContext }) {
  const { guides } = readGuides(toolSetting(ctx.setup, TOOL_ID));
  const refs: Refs = { weg: useRef(null), fuss: useRef(null), drehpunkte: useRef(null), rahmen: useRef(null) };
  useLive(ctx, (c) => syncOverlay(c, refs));
  const room = ctx.content.rooms.get(STAGE_ID)?.def;
  if (guides.size === 0 || !room) return null;
  const viewBox = ctx.scene?.element.getAttribute("viewBox") ?? "0 0 1920 1080";
  const props = { room, width: Number(viewBox.split(" ").filter(Boolean)[2] ?? 1920), refs };
  return (
    <svg className="tr-hl-overlay" data-testid="hilfslinien-ebene" viewBox={viewBox}>
      {GUIDES.filter((g) => guides.has(g)).map((g) => (
        <Fragment key={g}>{LAYERS[g](props)}</Fragment>
      ))}
    </svg>
  );
}
