// Vertrag mit den Werkzeugen für Bilder und Browsertests (render/pageHook.ts), dazu ein Griff an die Ansicht für Tests.
import { exposePage } from "../render/pageHook.ts";
import type { View } from "./address.ts";
import { viewPart } from "./Stage.tsx";
import type { Show } from "./show.ts";

export type RoomHandle = { show: Show | undefined; view: View; change(part: Partial<View>): void; error: string | undefined };
declare global {
  interface Window { __figurenraum?: RoomHandle }
}

const { promise: ready, resolve, reject } = Promise.withResolvers<void>();
ready.catch(() => {}); // Den Fehler zeigt schon die Seite

export function exposeRoom(handle: RoomHandle): void {
  window.__figurenraum = handle;
  if (handle.show) resolve();
  if (handle.error) reject(new Error(handle.error));
  exposePage({
    ready, views: ["vorn", "seite", "hinten", "gesicht"],
    info: () => ({ ...handle.show!.info, output: [...handle.show!.output] }),
    setView: (name) => handle.change(viewPart(name) ?? {}),
    async settle(frames) { for (let i = 0; i < frames; i++) await new Promise(requestAnimationFrame); },
  });
}
