// Entwurfsseite zum Hauptmenü, gehört nicht zum Spiel und braucht keine 3D-Welt: /entwurf/menue.html
// `stand=1`: mit Spielstand. `zustand=failed|note`. `laden=<ms>`: Dauer des gespielten Ladens, 0 sofort fertig.
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { installPlayArea } from "../src/app/playArea.ts";
import { MainMenu } from "../src/hauptspiel/menu/MainMenu.tsx";
import type { Sound, SoundStore } from "../src/hauptspiel/menu/types.ts";
import { createCard } from "../src/hauptspiel/opening/card.ts";
import { RIDE } from "../src/hauptspiel/opening/ride.ts";
import { createTitleGate } from "../src/ui/title/gate.ts";
import "../src/hauptspiel/title/title.css";
import "../src/ui/game3d.css";

const ask = new URLSearchParams(location.search), state = ask.get("zustand"), loadMs = Number(ask.get("laden") ?? 2600);
const gate = createTitleGate();
installPlayArea(document.documentElement);

function soundStore(): SoundStore {
  const listeners = new Set<() => void>();
  let values: Sound = { volume: 0.65, music: true, muted: false };
  return { get values() { return values; }, subscribe(l) { listeners.add(l); return () => void listeners.delete(l); }, set(change) { values = { ...values, ...change }; for (const l of listeners) l(); } };
}
/** Die ersten Sekunden der echten Eröffnung ohne 3D: Nacht, Linie, Zitat */
gate.openWith(async (title) => {
  const night = document.createElement("div"), card = createCard(RIDE.marks), start = performance.now();
  night.className = "dusk"; night.style.zIndex = "20";
  document.body.append(night, card.root);
  title.clear();
  await new Promise<void>((done) => { const tick = () => { const t = (performance.now() - start) / 1000; card.update(t, 0); if (t < 12) requestAnimationFrame(tick); else done(); }; tick(); });
});
const load = async () => {
  if (state === "failed") { gate.progress(0.4, "Räume werden gebaut"); gate.fail("Eine Datei fehlt (world.asset-missing)."); return; }
  for (let i = 1; i <= 12 && loadMs > 0; i++) { await new Promise((r) => setTimeout(r, loadMs / 12)); gate.progress(i / 12, "Wird geladen"); }
  gate.ready(state === "note" ? "Dieser Browser bietet kein WebGPU, deshalb läuft das Spiel mit WebGL2." : undefined);
};
createRoot(document.getElementById("menue")!).render(<StrictMode><MainMenu gate={gate} sound={soundStore()} saved={ask.has("stand") ? { chapter: "Prolog", place: "Zimmer", resume: () => console.info("Es geht mit dem Stand weiter") } : undefined} /></StrictMode>);
void load();
