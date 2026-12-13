// Bühne des Testraums (FA-DEV-17, Architektur: Testraum). Zeigt den gebauten Raum `_buehne` wie das Spiel (bindRoom:
// Linksklick → `walkTo`, Bewegung, Animation), aber ohne Kontextmenü. Darüber liegen die Ebenen der Werkzeuge
// (`Overlay`) und die Textblase. Ein Capture-Listener gibt Zeigerereignisse zuerst an die Werkzeuge (`onStagePointer`).
// Verbraucht keines das Ereignis, läuft der normale Klick.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { RuntimeError } from "../../../core/runtime/events.ts";
import type { Runtime } from "../../../core/runtime/runtime.ts";
import type { BuiltRoom } from "../../../render/roomSvg.ts";
import { bindRoom, toRoomPoint } from "../../../render/bindRoom.ts";
import { SpeechBubble } from "../../../render/SpeechBubble/index.ts";
import { STAGE_ID } from "../buehne/studio.ts";
import { STUDIO_PARAM } from "../setup/url.ts";
import { createPointerRouter, type StagePointer, type TestraumContext, type TestraumTool } from "./tool.ts";

const EVENTS = {
  pointerdown: "down", pointermove: "move", pointerup: "up", pointercancel: "cancel", lostpointercapture: "cancel", click: "click",
  dblclick: "dblclick",
} as const;

/** Wert für `data-depth`: Tiefe der gezeigten Bühne, z. B. für den E2E-Vergleich nach Neuladen. */
function depthOf(ctx: TestraumContext): string {
  const d = ctx.content.rooms.get(STAGE_ID)?.def.depth;
  return d ? `${d.far.y},${d.far.scale},${d.near.y},${d.near.scale}` : "";
}

/** DOM-Ereignis → `StagePointer`, `undefined` ohne Raumpunkt. `click`/`dblclick` sind MouseEvents, der Rest PointerEvents. */
function toStagePointer(event: Event, svg: SVGSVGElement): StagePointer | undefined {
  const e = event as MouseEvent;
  const point = toRoomPoint(svg, e.clientX, e.clientY);
  if (!point) return undefined;
  const actor = (e.target as Element | null)?.closest?.("[data-actor]")?.getAttribute("data-actor") ?? undefined;
  const at = { point, ...(actor ? { actor } : {}) };
  const type = EVENTS[event.type as keyof typeof EVENTS];
  if (type === "click" || type === "dblclick") return { ...at, type, event: e };
  return { ...at, type, event: e as PointerEvent };
}

/** Hängt die Zeiger-Listener an `host` (Capture). Ohne Spielfigur verbraucht die Bühne jeden Klick selbst. */
function bindPointers(host: HTMLElement, svg: SVGSVGElement, route: (e: StagePointer) => boolean, ctx: () => TestraumContext) {
  const listener = (event: Event) => {
    const pointer = toStagePointer(event, svg);
    if (!pointer) return;
    const consumed = route(pointer);
    if (consumed || (pointer.type === "click" && ctx().content.game?.player === "")) {
      const e = pointer.event;
      e.stopPropagation();
      e.preventDefault();
    }
  };
  for (const name of Object.keys(EVENTS)) host.addEventListener(name, listener, { capture: true });
  return () => {
    for (const name of Object.keys(EVENTS)) host.removeEventListener(name, listener, { capture: true });
  };
}

/**
 * Hängt die Szene in `host` und bindet sie an die Laufzeit. Ohne Szene bleibt der Host leer. Wirft `layout` oder
 * `bindRoom`, meldet die Statuszeile `render.room-failed`, die Seite bleibt stehen.
 */
function mount(host: HTMLElement | null, scene: BuiltRoom | undefined, runtime: Runtime, report: (e: RuntimeError) => void) {
  if (!host) return undefined;
  host.replaceChildren(...(scene ? [scene.element] : []));
  if (!scene) return undefined;
  try {
    scene.layout();
    return bindRoom(scene, runtime);
  } catch (e) {
    report({ code: "render.room-failed", message: `Bühne: ${e instanceof Error ? e.message : String(e)}` });
    return undefined;
  }
}

export function Stage({ ctx, tools }: { ctx: TestraumContext; tools: readonly TestraumTool[] }) {
  const host = useRef<HTMLDivElement>(null);
  const latest = useRef({ ctx, tools });
  latest.current = { ctx, tools };
  const { scene, runtime, content } = ctx;

  useLayoutEffect(() => mount(host.current, scene, runtime, (e) => latest.current.ctx.report(e)), [scene, runtime]);

  // Einmal je Bühne, nicht je Szene: Eine Geste übersteht ein `restage` mitten in ihr (z. B. `click` nach dem Ziehen).
  const [route] = useState(() => createPointerRouter(() => latest.current.tools, () => latest.current.ctx));
  useEffect(() => {
    if (!scene || !host.current) return;
    return bindPointers(host.current, scene.element, route, () => latest.current.ctx);
  }, [scene, route]);

  const stage = ctx.setup.stage;
  return (
    <div className="tr-stage" data-stage={stage.kind === "studio" ? STUDIO_PARAM : stage.id} data-depth={depthOf(ctx)}>
      <div ref={host} className="room tr-stage-room" />
      <div className="tr-overlays">
        {tools.map(({ id, Overlay }) => (Overlay ? <Overlay key={id} ctx={ctx} /> : null))}
      </div>
      {scene && <SpeechBubble room={scene.element} runtime={runtime} content={content} />}
    </div>
  );
}
