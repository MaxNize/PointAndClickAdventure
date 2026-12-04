// Eine Ansicht einer Figur mit ziehbaren Drehpunkten (FA-DEV-10). Die Figur hängt als eigene Kopie in einem SVG mit
// der viewBox der Figur. Jeder Griff liegt in einer Gruppe mit der Matrix Elternelement des Teils → Bühne, sein
// Mittelpunkt ist also direkt der Drehpunkt in den Koordinaten aus character.json.
import { useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import type { View } from "../../core/scene/view.ts";
import type { Point } from "../../core/schema/common.ts";
import { buildView } from "../figuren-vorschau/viewSvg.ts";
import { centerInParent, clientToParent, matrixAttr, partsOf, relMatrix, type PartInfo } from "./pivotGeometry.ts";

type Props = {
  characterId: string;
  svg: string;
  view: View;
  pivots: Readonly<Record<string, Point>>;
  draft: Readonly<Record<string, Point>> | undefined;
  onMove: (part: string, p: Point) => void;
};
type Handle = { info: PartInfo; transform?: string; center: Point };

function Grip({ handle, point, state, onDown }: { handle: Handle; point: Point; state: string; onDown: (e: PointerEvent<SVGCircleElement>) => void }) {
  const [x, y] = point;
  return (
    <g transform={handle.transform}>
      <circle cx={x} cy={y} r={4} className={state} data-pivot-part={handle.info.part} data-pivot-state={state} onPointerDown={onDown}>
        <title>{`${handle.info.part}: ${x}, ${y}${state === "unset" ? " (noch nicht gesetzt)" : ""}`}</title>
      </circle>
    </g>
  );
}

export function PivotStage({ characterId, svg, view, pivots, draft, onMove }: Props) {
  const built = useMemo(() => buildView(svg, view, `drehpunkte-${characterId}-${view}`), [svg, view, characterId]);
  const ok = "group" in built ? built : undefined;
  const stage = useRef<SVGSVGElement>(null);
  const figure = useRef<SVGGElement>(null);
  const drag = useRef<PartInfo | null>(null);
  const [handles, setHandles] = useState<Handle[]>([]);

  useLayoutEffect(() => {
    if (!ok || !figure.current) return;
    figure.current.append(ok.group);
    return () => ok.group.remove();
  }, [ok]);
  // Matrizen nach jeder Änderung neu aus dem DOM, damit sie zu den Transforms in der Figur passen.
  useLayoutEffect(() => {
    const host = stage.current;
    if (!ok || !host) return;
    setHandles(partsOf(ok.view).map((info) => {
      const m = relMatrix(host, info.parent);
      return { info, transform: m && matrixAttr(m), center: centerInParent(info) };
    }));
  }, [ok, draft, pivots]);

  if (!ok) {
    const { code, message } = built as { code: string; message: string };
    return <p className="fv-problem" data-code={code}><code>{code}</code> {message}</p>;
  }
  const onDown = (info: PartInfo) => (e: PointerEvent<SVGCircleElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = info;
  };
  const move = (e: PointerEvent) => {
    const p = drag.current && clientToParent(drag.current, e.clientX, e.clientY);
    if (drag.current && p) onMove(drag.current.part, p);
  };
  return (
    <svg ref={stage} className="pv-stage" viewBox={ok.viewBox} onPointerMove={move} onPointerUp={() => (drag.current = null)}>
      <g ref={figure} />
      <g className="pv-grips">
        {handles.map((h) => {
          const changed = draft?.[h.info.part];
          const saved = pivots[h.info.part];
          const state = changed ? "changed" : saved ? "set" : "unset";
          return <Grip key={h.info.part} handle={h} point={changed ?? saved ?? h.center} state={state} onDown={onDown(h.info)} />;
        })}
      </g>
    </svg>
  );
}
