// Zeigt einen Raum (FA-E-01). Das SVG wird außerhalb von React gebaut und eingehängt, damit spätere Bewegungen
// Transforms direkt setzen können, ohne React-Re-Render pro Frame (Engine-Konzept: Zeitmodell).
import { useLayoutEffect, useRef } from "react";
import type { Runtime } from "../core/runtime/runtime.ts";
import { bindRoom } from "./bindRoom.ts";
import { ContextMenu, useContextMenu } from "./ContextMenu/index.ts";
import type { BuiltRoom } from "./roomSvg.ts";

/**
 * Mit `runtime` läuft die Spielfigur zum Klickpunkt und folgt dem Kern je Frame (FA-E-07). Ein Rechtsklick auf ein
 * Interaktionsziel öffnet dessen Kontextmenü (FA-E-05, FA-E-06).
 */
export function RoomView({ room, runtime }: { room: BuiltRoom; runtime?: Runtime }) {
  const host = useRef<HTMLDivElement>(null);
  const menu = useContextMenu(runtime);
  const { close } = menu;
  useLayoutEffect(() => {
    host.current?.replaceChildren(room.element);
    room.layout();
    close(); // neuer Raum: altes Menü zu
    return runtime && bindRoom(room, runtime);
  }, [room, runtime, close]);
  return (
    <>
      <div ref={host} className="room" onContextMenu={menu.open} />
      {menu.menu && <ContextMenu menu={menu.menu} onSelect={menu.select} onClose={close} />}
    </>
  );
}
