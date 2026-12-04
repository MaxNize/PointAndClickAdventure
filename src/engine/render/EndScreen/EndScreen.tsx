// Endbildschirm (FA-E-22): erscheint nach `gameEnded` über dem Raum und fängt alle Klicks ab. Zeigt den Titel aus
// game.json und „Ende“. Einen eigenen Text sieht der Asset-Vertrag bisher nicht vor.
import type { Runtime } from "../../core/runtime/runtime.ts";
import { useGameEnded } from "./useGameEnded.ts";
import "./endScreen.css";

export function EndScreen({ runtime, title }: { runtime: Runtime | undefined; title: string }) {
  if (!useGameEnded(runtime)) return null;
  return (
    <section className="end-screen" data-end-screen aria-label="Spielende">
      {title && <h1>{title}</h1>}
      <p>Ende</p>
    </section>
  );
}
