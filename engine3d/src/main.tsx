// Einstieg: Welt bauen, Oberfläche darüberlegen, Kapitel starten.
import extras from "@game";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App3D } from "./App3D.tsx";
import { loadGameContent, playerIds } from "./app/content.ts";
import { readGameOptions } from "./app/options.ts";
import { exposeGame } from "./app/pageHandle.ts";
import { browserStorage } from "./app/graphicsStore.ts";
import { createPlayerStore } from "./app/playerStore.ts";
import { installPlayArea } from "./app/playArea.ts";
import { startGame } from "./app/startGame.ts";
import { deviceLoss } from "./render/deviceLoss.ts";
import { installIcons } from "./ui/icons.ts";
import { DeviceLost } from "./ui/loss/DeviceLost.tsx";
import { titleGate } from "./ui/title/gate.ts";
import { Title } from "./ui/title/Title.tsx";
import "./ui/game3d.css";
import "./ui/sceneText.css";

installPlayArea(document.documentElement);
const root = document.getElementById("root");
if (!root) throw new Error("app.root-missing: Element #root fehlt in index.html");

const canvas = document.createElement("canvas");
canvas.dataset.testid = "szene";
canvas.style.cssText = "display:block;width:100%;height:100%";
const options = readGameOptions(location.search), player = createPlayerStore({ players: playerIds(), storage: browserStorage(), address: options.player });
// Ungültiger Inhalt erreicht unten dieselbe Meldung wie jeder andere Fehler beim Start.
const loading = Promise.try(loadGameContent);
installIcons(document.documentElement);

// Vor allem anderen: Die Grafikkarte kann schon beim Laden verloren gehen, dann wird das Spiel nie fertig.
const notice = document.createElement("div");
document.body.append(notice);
createRoot(notice).render(<StrictMode><DeviceLost loss={deviceLoss} /></StrictMode>);

// Der Titel steht vor der Welt, damit beim Laden sofort etwas zu sehen ist.
const { title } = __GAME__, Front = extras.Title ?? Title;
if (options.title) {
  const front = document.createElement("div");
  document.body.append(front);
  createRoot(front).render(<StrictMode><Front gate={titleGate} title={title} tagline={extras.tagline} player={player} faces={extras.players?.faces} /></StrictMode>);
}
const NO_WEBGPU = "Dieser Browser bietet kein WebGPU, deshalb läuft das Spiel mit WebGL2.";

// Schon im Dokument, damit die Welt gleich in der richtigen Größe entsteht. App3D übernimmt das Element.
const game = loading.then(async (content) => { root.append(canvas); await new Promise(requestAnimationFrame); return startGame(canvas, content, options, player, titleGate.progress); });
exposeGame(game);

/** So lange braucht die Oberfläche, bis sie hängt und ihre Schichten in der Bildkette stehen. Das Bild steht dabei, „Eintreten“ gibt es erst danach. */
const MOUNT_FRAMES = 3;

game.then(
  async (g) => {
    const { drawings } = await loading;
    const host = document.createElement("div"), note = g.info.backend === "webgl" ? NO_WEBGPU : undefined;
    host.style.height = "100%";
    root.replaceChildren(host);
    createRoot(host).render(<StrictMode><App3D game={g} canvas={canvas} showUi={options.ui} note={note} drawings={drawings} entered={options.title ? titleGate.entered : Promise.resolve()} /></StrictMode>);
    for (let i = 0; i < MOUNT_FRAMES; i++) await new Promise(requestAnimationFrame);
    titleGate.ready(note);
  },
  (e: unknown) => {
    const reason = e instanceof Error ? e.message : String(e);
    if (options.title) titleGate.fail(reason); else root.textContent = `Das Spiel startet nicht: ${reason}`;
    throw e;
  },
);
