// Einstieg: Welt bauen, Oberfläche darüberlegen, Kapitel starten.
import extras from "@game";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App3D } from "./App3D.tsx";
import { loadGameContent, playerIds, type GameContent } from "./app/content.ts";
import { readGameOptions } from "./app/options.ts";
import { exposeGame } from "./app/pageHandle.ts";
import { browserStorage } from "./app/graphicsStore.ts";
import { createPlayerStore } from "./app/playerStore.ts";
import { installPlayArea } from "./app/playArea.ts";
import { createSession } from "./app/saving/session.ts";
import { soundAllowed } from "./app/saving/soundAllowed.ts";
import { opensItself } from "./app/saving/start.ts";
import { startGame } from "./app/startGame.ts";
import { deviceLoss } from "./render/deviceLoss.ts";
import { installIcons } from "./ui/icons.ts";
import { DeviceLost } from "./ui/loss/DeviceLost.tsx";
import { pauseMenu } from "./ui/pause/open.ts";
import { titleGate } from "./ui/title/gate.ts";
import { Title } from "./ui/title/Title.tsx";
import type { SoundStore } from "./world/gameExtras.ts";
import "./ui/game3d.css";
import "./ui/sceneText.css";

installPlayArea(document.documentElement);
const root = document.getElementById("root");
if (!root) throw new Error("app.root-missing: Element #root fehlt in index.html");

const canvas = document.createElement("canvas");
canvas.dataset.testid = "szene";
canvas.style.cssText = "display:block;width:100%;height:100%";
const options = readGameOptions(location.search), players = playerIds();
// Ungültiger Inhalt erreicht unten dieselbe Meldung wie jeder andere Fehler beim Start.
let loaded: GameContent | undefined;
const loading = Promise.try(() => (loaded = loadGameContent()));
/** Schon der Zugriff wirft, wenn der Browser den Speicher sperrt. */
const tab = () => { try { return sessionStorage; } catch { return undefined; } };
// Hilfen für Tester, der Build lässt den ganzen Ordner weg.
const testers = import.meta.env.DEV ? await (await import("./dev/index.tsx")).testerTools({ players, options, tab: tab(), content: loaded }) : undefined;
// Vor der Welt: Mit einem Spielstand entsteht sie gleich in dessen Raum.
const saves = createSession({ game: __GAME__, build: __BUILD__, players, options, contentOf: (figure) => loaded?.variants.get(figure), chapters: loaded?.chapters, storage: browserStorage(), tab: tab(), gate: titleGate, reload: () => location.reload(), given: testers?.given });
const player = createPlayerStore({ players, storage: browserStorage(), address: saves.figure ?? options.player });
installIcons(document.documentElement);

// Vor allem anderen: Die Grafikkarte kann schon beim Laden verloren gehen, dann wird das Spiel nie fertig.
const notice = document.createElement("div");
document.body.append(notice);
createRoot(notice).render(<StrictMode><DeviceLost loss={deviceLoss} saves={saves} after={testers?.afterLoss} /></StrictMode>);

// Der Titel steht vor der Welt, damit beim Laden sofort etwas zu sehen ist.
const { title } = __GAME__, Front = extras.Title ?? Title;
const front = options.title ? createRoot(document.body.appendChild(document.createElement("div"))) : undefined;
/** Gezeichnet wird zweimal: sofort und noch einmal, wenn mit der Welt auch ihr Ton da ist. */
const showTitle = (sound?: SoundStore) => front?.render(<StrictMode><Front gate={titleGate} title={title} chapter={saves.chapter} tagline={extras.tagline} player={player} faces={extras.players?.faces} saved={saves.offer} chosen={saves.start.chosen} sound={sound} load={saves.loadable ? () => pauseMenu.set("laden") : undefined} /></StrictMode>);
showTitle();
const NO_WEBGPU = "Dieser Browser bietet kein WebGPU, deshalb läuft das Spiel mit WebGL2.";

// Schon im Dokument, damit die Welt gleich in der richtigen Größe entsteht. App3D übernimmt das Element.
const game = loading.then(async (content) => { root.append(canvas); await new Promise(requestAnimationFrame); return startGame(canvas, content, { ...options, ...(saves.state && { saved: saves.state, opens: saves.opens }) }, player, titleGate.progress); });
exposeGame(game);
testers?.install(saves, game);

/** So lange braucht die Oberfläche, bis sie hängt und ihre Schichten in der Bildkette stehen. Das Bild steht dabei, „Eintreten“ gibt es erst danach. */
const MOUNT_FRAMES = 3;

game.then(
  async (g) => {
    const { drawings } = await loading;
    const host = document.createElement("div"), note = g.info.backend === "webgl" ? NO_WEBGPU : undefined, autosave = saves.attach(g), handOver = saves.handOver(g);
    host.style.height = "100%";
    root.replaceChildren(host);
    createRoot(host).render(<StrictMode><App3D game={g} canvas={canvas} showUi={options.ui} note={note} drawings={drawings} autosave={autosave} handOver={handOver} shelf={saves.shelf(g)} Word={extras.MenuWord} fresh={saves.fresh} entered={options.title ? titleGate.entered : Promise.resolve()} /></StrictMode>);
    for (let i = 0; i < MOUNT_FRAMES; i++) await new Promise(requestAnimationFrame);
    showTitle(g.ctx.settings);
    titleGate.ready([note, saves.warning].filter(Boolean).join(" ") || undefined);
    if (opensItself(saves.start, players.length) && await soundAllowed()) titleGate.enter();
  },
  (e: unknown) => {
    const reason = e instanceof Error ? e.message : String(e);
    if (options.title) titleGate.fail(reason); else root.textContent = `Das Spiel startet nicht: ${reason}`;
    throw e;
  },
);
