// Endbildschirm (FA-E-22): erscheint nach `gameEnded` über dem Raum und fängt alle Klicks ab. Zeigt den Titel aus
// game.json und „Ende“. Einen eigenen Text sieht der Asset-Vertrag bisher nicht vor.
import type { ContentIndex } from "../../core/content/load.ts";
import type { Runtime } from "../../core/runtime/runtime.ts";
import { useGameEnded } from "./useGameEnded.ts";
import "./endScreen.css";

type Props = {
  /** Ohne Laufzeit (Startraum nie betretbar, NF-V-04) zeigt der Endbildschirm nichts. */
  runtime?: Runtime | undefined;
  /** Aktueller Inhalt für den Titel aus game.json, nach Hot Reload der neue (FA-DEV-08). */
  content: ContentIndex;
};

export function EndScreen({ runtime, content }: Props) {
  if (!useGameEnded(runtime)) return null;
  const title = content.game?.title;
  return (
    <section className="end-screen" data-end-screen aria-label="Spielende">
      {title && <h1>{title}</h1>}
      <p>Ende</p>
    </section>
  );
}
