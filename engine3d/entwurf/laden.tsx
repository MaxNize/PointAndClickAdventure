// Laden, Hauptmenü und den Beginn der Eröffnung ansehen, ohne die Welt zu laden. Gehört nicht zum Spiel: /entwurf/laden.html, Adresse siehe docs/ladebildschirm.md
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createPlayerStore } from "../src/app/playerStore.ts";
import { installPlayArea } from "../src/app/playArea.ts";
import { START } from "../src/hauptspiel/loading/start.ts";
import { createCard } from "../src/hauptspiel/opening/card.ts";
import { RIDE } from "../src/hauptspiel/opening/ride.ts";
import { titleFor } from "../src/hauptspiel/title/Title.tsx";
import { CHAPTER_1 } from "../src/kapitel1/loading.ts";
import { createTitleGate } from "../src/ui/title/gate.ts";
import "../src/ui/game3d.css";
import { createSettings } from "../src/app/settings.ts";
import type { SavedOffer } from "../src/world/gameExtras.ts";

installPlayArea(document.documentElement);
const ask = new URLSearchParams(location.search), gate = createTitleGate(), Title = titleFor(ask.get("anlass") === "kapitel1" ? CHAPTER_1 : START);
const seconds = Number(ask.get("dauer") ?? 12), fixed = ask.get("stand"), broken = ask.has("stoerung"), note = ask.has("hinweis") ? "Dieser Browser bietet kein WebGPU, deshalb läuft das Spiel mit WebGL2." : undefined;

/** `spielstand=da`, `alt` (es fehlt etwas), `kaputt` (lädt nicht) oder `tab` (ein anderer Tab hat weitergespielt, die Seite lädt neu) */
const kind = ask.get("spielstand"), fresh = () => location.reload();
const saved: SavedOffer | undefined = kind === null ? undefined : kind === "kaputt" ? { problem: "Der Spielstand ist beschädigt und lässt sich nicht laden.", fresh }
  : { chapter: "Prolog", place: "Zimmer", fresh, resume: () => { if (kind === "tab") location.reload(); }, ...(kind === "alt" && { note: "Der Stand ist älter als das Spiel. Es fehlt: Kupferlöffel, Leuchtstein" }) };
// Wie features/director/opening.ts: Mit einem Stand blendet nur der Titel aus.
if (saved && "resume" in saved) gate.openWith(async (title) => { title.clear(); await new Promise((done) => setTimeout(done, 400)); });
/** Die ersten Sekunden der echten Eröffnung ohne 3D: Nacht, Linie, Zitat */
else if (ask.get("anlass") !== "kapitel1") gate.openWith(async (title) => {
  const night = document.createElement("div"), card = createCard(RIDE.marks), start = performance.now();
  night.className = "dusk"; night.style.zIndex = "20";
  document.body.append(night, card.root);
  title.clear();
  await new Promise<void>((done) => { const tick = () => { const t = (performance.now() - start) / 1000; card.update(t, 0); if (t < 12) requestAnimationFrame(tick); else done(); }; tick(); });
});

/** Ein echtes Laden kommt in Schüben: erst die Dateien, dann Raum für Raum. */
const STEPS = 23, uneven = (k: number) => k + 0.035 * Math.sin(k * 29) * Math.sin(k * Math.PI);
function tick(i: number) {
  const share = uneven(i / STEPS);
  if (broken && share > 0.6) gate.fail("Der Browser hat die Grafik nicht freigegeben.");
  else if (i >= STEPS) gate.ready(note);
  else { gate.progress(share, "Räume werden vorbereitet"); setTimeout(() => tick(i + 1), (seconds * 1000) / STEPS); }
}
if (fixed === null) tick(0); else if (Number(fixed) >= 1) gate.ready(note); else gate.progress(Number(fixed), "Räume werden vorbereitet");
createRoot(document.getElementById("laden")!).render(<StrictMode><Title gate={gate} title="Memento Auri" sound={createSettings()} chosen={ask.has("bestaetigt")} player={createPlayerStore({ players: ["vita"], storage: undefined, address: undefined })} saved={saved} /></StrictMode>);
