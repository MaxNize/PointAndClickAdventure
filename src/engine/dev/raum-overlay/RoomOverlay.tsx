// Raum-Overlay im Entwicklungs-Build (FA-DEV-10): eigenes SVG mit der viewBox des Raums über dem Raum. Die Punkte von
// `walkable.outer` und `holes` lassen sich ziehen, „Speichern“ schreibt sie über den Schreibweg in room.json.
// render/DevRoomOverlay.tsx lädt dieses Modul nur im Entwicklungs-Build nach (FA-DEV-06). Nach dem Speichern lädt
// Vites Hot Reload die neuen Inhalte, das Overlay übernimmt dann die Fläche aus dem neuen Raum.
import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { RoomEntry } from "../../core/content/load.ts";
import type { Point } from "../../core/schema/common.ts";
import { readContentJson, writeContentJson } from "../schreibweg/devContent.ts";
import { applyWalkable, movePoint, rings, snap, type PointRef, type Walkable } from "./walkableEdit.ts";
import "./roomOverlay.css";

const VIEWBOX = "0 0 1920 1080";
type Status = { kind: "idle" | "saving" | "saved" | "error"; text: string };
const IDLE: Status = { kind: "idle", text: "Punkte ziehen, dann speichern." };

/** Bildschirmpunkt → viewBox-Einheiten des Overlays, berücksichtigt Skalierung und Letterbox. */
function toRoom(svg: SVGSVGElement, e: PointerEvent): Point {
  const m = svg.getScreenCTM();
  if (!m) return [0, 0];
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
  return snap(p.x, p.y);
}

export default function RoomOverlay({ room }: { room: RoomEntry }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Walkable | null>(null);
  const [status, setStatus] = useState<Status>(IDLE);
  const drag = useRef<PointRef | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const source = room.def.walkable;

  // Eine neue Fläche in room.json (Hot Reload nach dem Speichern oder Änderung von außen) ersetzt den Entwurf.
  // Verglichen wird der Inhalt: Hot Reload anderer Dateien liefert neue Objekte, soll den Entwurf aber nicht verwerfen.
  const sourceKey = `${room.file} ${JSON.stringify(source)}`;
  useEffect(() => setDraft(null), [sourceKey]);

  const walkable = draft ?? source;

  const onMove = (e: PointerEvent) => {
    if (!drag.current || !svg.current) return;
    setDraft(movePoint(walkable, drag.current, toRoom(svg.current, e)));
    setStatus(IDLE);
  };
  const onDown = (ref: PointRef) => (e: PointerEvent<SVGCircleElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = ref;
  };

  async function save() {
    if (!draft) return;
    setStatus({ kind: "saving", text: "Speichert …" });
    try {
      // Frisch lesen, damit nur die Fläche ersetzt wird und Änderungen von außen erhalten bleiben.
      await writeContentJson(room.file, applyWalkable(await readContentJson(room.file), draft));
      setStatus({ kind: "saved", text: `Gespeichert: ${room.file}` });
    } catch (e) {
      setStatus({ kind: "error", text: e instanceof Error ? e.message : String(e) });
    }
  }

  return (
    <>
      <div className="room-overlay-panel" data-testid="room-overlay-panel">
        <button type="button" onClick={() => setOpen(!open)} data-testid="room-overlay-toggle" aria-pressed={open}>
          Raum-Overlay
        </button>
        {open && (
          <>
            <button type="button" onClick={save} disabled={!draft || status.kind === "saving"}>Speichern</button>
            <button type="button" onClick={() => setDraft(null)} disabled={!draft}>Verwerfen</button>
            <p className={`room-overlay-status ${status.kind}`} data-testid="room-overlay-status" role="status">
              {status.text}
            </p>
          </>
        )}
      </div>
      {open && (
        <svg ref={svg} className="room-overlay" data-testid="room-overlay" viewBox={VIEWBOX}
          onPointerMove={onMove} onPointerUp={() => (drag.current = null)}>
          {rings(walkable).map((ring, r) => (
            <g key={r} className={r === 0 ? "outer" : "hole"}>
              <polygon points={ring.map((p) => p.join(",")).join(" ")} />
              {ring.map(([x, y], i) => (
                <circle key={i} cx={x} cy={y} r={14} data-ring={r} data-index={i} onPointerDown={onDown({ ring: r, index: i })}>
                  <title>{`${r === 0 ? "outer" : `holes[${r - 1}]`}[${i}]: ${x}, ${y}`}</title>
                </circle>
              ))}
            </g>
          ))}
        </svg>
      )}
    </>
  );
}
