// Hält die laufende Vorstellung zur Seite: neue bei anderem Raum oder anderen Figuren, sonst nur neue Wünsche.
import { useEffect, useRef, useState } from "react";
import type { GameContent } from "../app/content.ts";
import type { LoadedAsset } from "../world/assets.ts";
import type { View } from "./address.ts";
import type { Entry } from "./roster.ts";
import { createShow, type Show } from "./show.ts";

export type Loading = { share: number; text: string } | undefined;
const cache = new Map<string, Promise<LoadedAsset>>();
/** Zwei Aufbauten zugleich stritten sich um Lampen und Schalter, die es nur einmal gibt. */
let line: Promise<unknown> = Promise.resolve();

export function useShow(content: GameContent, entries: readonly Entry[], view: View) {
  const frame = useRef<HTMLDivElement>(null), wanted = useRef(view);
  const [show, setShow] = useState<Show>(), [loading, setLoading] = useState<Loading>({ share: 0, text: "Einen Augenblick" }), [error, setError] = useState<string>();
  useEffect(() => { wanted.current = view; show?.set(view); }, [show, view]);
  useEffect(() => {
    let over = false, made: Show | undefined;
    const holder = frame.current!, canvas = document.createElement("canvas"), paper = document.createElement("canvas");
    setLoading({ share: 0, text: "Einen Augenblick" });
    setError(undefined);
    const build = async () => {
      if (over) return;
      holder.replaceChildren(canvas, paper);
      made = await createShow({ canvas, paper, content, entries, view: wanted.current, cache, report: (share, text) => { if (!over) setLoading({ share, text }); } });
      if (over) { made.dispose(); return; }
      setShow(made);
      setLoading(undefined);
    };
    line = line.then(build).catch((e: unknown) => { console.error(e); if (!over) setError(e instanceof Error ? e.message : String(e)); });
    return () => { over = true; made?.dispose(); setShow(undefined); };
  }, [content, entries, view.room]);
  return { frame, show, loading, error };
}
