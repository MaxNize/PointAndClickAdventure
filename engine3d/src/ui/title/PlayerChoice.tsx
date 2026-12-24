// „Wer tritt ein?“: die Bildnisse als Kameen auf dem Titelschild. Die Köpfe kommen aus den gezeichneten Figuren, hinter dem
// gewählten geht das Licht an, wie in der Vitrine dahinter. Wählbar, während noch geladen wird, mit Maus und Pfeiltasten.
import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import type { PlayerStore } from "../../app/playerStore.ts";
import type { PlayerFace, TitleProps } from "../../world/gameExtras.ts";
import { nextIndex } from "../useKeys.ts";
import type { TitlePhase } from "./gate.ts";

/** Eine Ansicht der Figur als Bild. Als `img`, damit sich die Namen der Verläufe nicht in die Quere kommen. */
function portrait({ svg, view, box }: PlayerFace): string {
  const root = new DOMParser().parseFromString(svg, "image/svg+xml").documentElement;
  for (const e of [...root.children]) if (e.id.startsWith("view-") && e.id !== view) e.remove();
  root.setAttribute("viewBox", box);
  return `data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(root))}`;
}
const STEPS: Record<string, 1 | -1> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/** Mit einer Figur oder nach einer Störung gibt es nichts zu wählen, beim Öffnen steht die Wahl fest. */
export function PlayerChoice({ faces = [], player, phase }: Pick<TitleProps, "faces" | "player"> & { phase: TitlePhase }) {
  return phase === "failed" || faces.length < 2 ? null : <Choice faces={faces} player={player} locked={phase === "opening"} />;
}

function Choice({ faces, player, locked }: { faces: readonly PlayerFace[]; player: PlayerStore; locked: boolean }) {
  const portraits = useMemo(() => new Map(faces.map((f) => [f.id, portrait(f)])), [faces]);
  const chosen = useSyncExternalStore(player.subscribe, () => player.value), box = useRef<HTMLFieldSetElement>(null);
  // Die Pfeile gelten auf dem ganzen Titel, auch wenn „Eintreten“ den Fokus hat: Dann bleibt er dort, und Eingabe tritt ein.
  useEffect(() => {
    if (locked) return;
    const onKey = (e: KeyboardEvent) => {
      const step = STEPS[e.key];
      if (!step || e.ctrlKey || e.altKey || e.metaKey || document.querySelector("dialog[open]")) return;
      e.preventDefault();
      const next = faces[nextIndex(faces.findIndex((f) => f.id === player.value), step, faces.length)]!.id, inside = box.current?.contains(document.activeElement);
      player.choose(next);
      if (inside) box.current!.querySelector<HTMLInputElement>(`[value=${next}]`)?.focus();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [faces, player, locked]);
  return (
    <fieldset ref={box} className="title__who" disabled={locked}>
      <legend>Wer tritt ein?</legend>
      {faces.map(({ id, name, role }) => (
        <label key={id} data-testid={`title-player-${id}`} data-chosen={id === chosen}>
          <input type="radio" name="spielfigur" value={id} checked={id === chosen} onChange={() => player.choose(id)} />
          <span className="title__cameo"><img src={portraits.get(id)} alt="" draggable={false} /></span>
          <span><strong>{name}</strong>, {role}</span>
        </label>
      ))}
    </fieldset>
  );
}
