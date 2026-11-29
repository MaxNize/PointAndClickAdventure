// Zeigt einen Raum (FA-E-01). Das SVG wird außerhalb von React gebaut und eingehängt, damit spätere Bewegungen
// Transforms direkt setzen können, ohne React-Re-Render pro Frame (Engine-Konzept: Zeitmodell).
import { useLayoutEffect, useRef } from "react";
import type { Runtime } from "../core/runtime/runtime.ts";
import { bindRoom } from "./bindRoom.ts";
import type { BuiltRoom } from "./roomSvg.ts";

/** Mit `runtime` läuft die Spielfigur zum Klickpunkt und folgt dem Kern je Frame (FA-E-07). */
export function RoomView({ room, runtime }: { room: BuiltRoom; runtime?: Runtime }) {
  const host = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    host.current?.replaceChildren(room.element);
    room.layout();
    return runtime && bindRoom(room, runtime);
  }, [room, runtime]);
  return <div ref={host} className="room" />;
}
