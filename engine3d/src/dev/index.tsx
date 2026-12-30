// Hilfen für Tester, nur im Entwicklungsserver (FA-DEV-30, FA-DEV-31). `main.tsx` lädt diesen Ordner hinter `import.meta.env.DEV`, die
// gebaute Seite enthält nichts davon (tools/auslieferung/auslieferung.test.mjs).
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import type { GameContent } from "../app/content.ts";
import type { Game } from "../app/game.ts";
import type { GameOptions } from "../app/options.ts";
import type { Session } from "../app/saving/session.ts";
import { titleGate } from "../ui/title/gate.ts";
import { afterLoss, takeGiven } from "./given.ts";
import { marksOf, type Mark } from "./marks.ts";
import { Testers } from "./Testers.tsx";
import { createTools, watchGame } from "./tools.ts";
import { readWays } from "./wayFiles.ts";

type Deps = { players: readonly string[]; options: Pick<GameOptions, "player" | "title">; tab: Storage | undefined; /** `undefined`, wenn der Inhalt nicht lädt */ content: GameContent | undefined };

function download(name: string, text: string): void {
  const link = document.createElement("a"), url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  Object.assign(link, { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
const page = {
  get search() { return location.search; },
  replace(search: string) { history.replaceState(null, "", `${location.pathname}${search}`); },
  open(search: string) { page.replace(search); location.reload(); },
  download, copy: (text: string) => navigator.clipboard.writeText(text),
};

/** `given`: der Anfang aus Adresse oder Datei. `install` hängt das Fenster ein, zu sehen ist es erst nach Taste T. */
export async function testerTools({ players, options, tab, content }: Deps) {
  const contentOf = (figure: string) => content?.variants.get(players.includes(figure) ? figure : players[0] ?? "");
  let found: Promise<readonly Mark[]> | undefined;
  const marks = () => (found ??= readWays().then((ways) => (content ? marksOf(content.content, ways, content.chapters) : [])));
  // Scheitern die Hilfen selbst, beginnt das Spiel trotzdem.
  const given = await takeGiven({ game: __GAME__, build: __BUILD__, figure: options.player ?? "", tab, search: page.search, replace: page.replace, marks }).catch((e: unknown) => void console.warn(`Die Hilfen für Tester fallen aus: ${String(e)}`));
  return {
    given, afterLoss: afterLoss(page.search, given),
    install(saves: Session, starting: Promise<Game>) {
      const tools = createTools({ game: __GAME__, players, saves, marks, contentOf, tab, running: watchGame(options, titleGate, starting), page }), host = document.createElement("div");
      document.body.append(host);
      createRoot(host).render(<StrictMode><Testers tools={tools} /></StrictMode>);
    },
  };
}
