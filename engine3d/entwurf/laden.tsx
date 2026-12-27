// Laden und Titel ansehen, ohne die Welt zu laden. Gehört nicht zum Spiel: /entwurf/laden.html, Adresse siehe docs/ladebildschirm.md
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createPlayerStore } from "../src/app/playerStore.ts";
import { installPlayArea } from "../src/app/playArea.ts";
import { START } from "../src/hauptspiel/loading/start.ts";
import { titleFor } from "../src/hauptspiel/title/Title.tsx";
import { CHAPTER_1 } from "../src/kapitel1/loading.ts";
import { createTitleGate } from "../src/ui/title/gate.ts";
import "../src/ui/game3d.css";

installPlayArea(document.documentElement);
const ask = new URLSearchParams(location.search), gate = createTitleGate(), Title = titleFor(ask.get("anlass") === "kapitel1" ? CHAPTER_1 : START);
const seconds = Number(ask.get("dauer") ?? 12), fixed = ask.get("stand"), broken = ask.has("stoerung"), note = ask.has("hinweis") ? "Dieser Browser bietet kein WebGPU, deshalb läuft das Spiel mit WebGL2." : undefined;

/** Ein echtes Laden kommt in Schüben: erst die Dateien, dann Raum für Raum. */
const STEPS = 23, uneven = (k: number) => k + 0.035 * Math.sin(k * 29) * Math.sin(k * Math.PI);
function tick(i: number) {
  const share = uneven(i / STEPS);
  if (broken && share > 0.6) gate.fail("Der Browser hat die Grafik nicht freigegeben.");
  else if (i >= STEPS) gate.ready(note);
  else { gate.progress(share, "Räume werden vorbereitet"); setTimeout(() => tick(i + 1), (seconds * 1000) / STEPS); }
}
if (fixed === null) tick(0); else if (Number(fixed) >= 1) gate.ready(note); else gate.progress(Number(fixed), "Räume werden vorbereitet");
createRoot(document.getElementById("laden")!).render(<StrictMode><Title gate={gate} title="Memento Auri" player={createPlayerStore({ players: ["vita"], storage: undefined, address: undefined })} /></StrictMode>);
