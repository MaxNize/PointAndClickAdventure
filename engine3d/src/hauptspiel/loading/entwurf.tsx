// Entwurf ansehen, ohne die Welt zu laden: /src/hauptspiel/loading/entwurf.html?art=kante|fenster&dauer=12&anlass=start|kapitel1
// `stand=0.5` hält den Ladestand fest, `ende=stoerung` bricht bei 60 % ab, `hinweis=1` zeigt den Satz zu WebGL2.
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { installPlayArea } from "../../app/playArea.ts";
import { createTitleGate } from "../../ui/title/gate.ts";
import "../../ui/game3d.css";
import { EdgeScreen } from "./EdgeScreen.tsx";
import { CHAPTER_1, START } from "./pictures.ts";
import { WindowScreen } from "./WindowScreen.tsx";

installPlayArea(document.documentElement);
const query = new URLSearchParams(location.search), gate = createTitleGate(), Screen = query.get("art") === "fenster" ? WindowScreen : EdgeScreen;
const seconds = Number(query.get("dauer") ?? 12), fixed = query.get("stand"), broken = query.get("ende") === "stoerung", note = query.has("hinweis") ? "Dieser Browser bietet kein WebGPU, deshalb läuft das Spiel mit WebGL2." : undefined;

/** Ein echtes Laden kommt in Schüben: erst die Dateien, dann Raum für Raum. */
const STEPS = 23, uneven = (k: number) => k + 0.035 * Math.sin(k * 29) * Math.sin(k * Math.PI);
function tick(i: number) {
  const share = uneven(i / STEPS);
  if (broken && share > 0.6) gate.fail("Der Browser hat die Grafik nicht freigegeben.");
  else if (i >= STEPS) gate.ready(note);
  else { gate.progress(share, "Räume werden vorbereitet"); setTimeout(() => tick(i + 1), (seconds * 1000) / STEPS); }
}
if (fixed === null) tick(0); else if (Number(fixed) >= 1) gate.ready(note); else gate.progress(Number(fixed), "Räume werden vorbereitet");

const root = document.createElement("div");
document.body.append(root);
createRoot(root).render(<StrictMode><Screen gate={gate} occasion={query.get("anlass") === "kapitel1" ? CHAPTER_1 : START} title="Memento Auri" /></StrictMode>);
