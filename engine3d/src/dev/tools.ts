// Was das Fenster für Tester kann, ohne React und ohne Seite prüfbar: Szenen, Stand sichern, laden und kopieren (FA-DEV-30, FA-DEV-31).
import type { ContentIndex } from "@engine/core/content/load.ts";
import type { RuntimeError } from "@engine/core/runtime/events.ts";
import type { Game } from "../app/game.ts";
import type { GameOptions } from "../app/options.ts";
import type { Session } from "../app/saving/session.ts";
import type { TitleGate } from "../ui/title/gate.ts";
import { checkFile, currentRecord, fileName, textOf } from "./file.ts";
import { passFile, searchFor } from "./given.ts";
import type { Mark } from "./marks.ts";

type Deps = {
  game: { id: string }; players: readonly string[]; saves: Pick<Session, "wrap" | "latest">;
  marks(): Promise<readonly Mark[]>; contentOf(figure: string): ContentIndex | undefined;
  tab: Parameters<typeof passFile>[0];
  /** Das Spiel, sobald es steht, und ob es begonnen hat */ running(): { game: Game | undefined; begun: boolean };
  page: { readonly search: string; /** Lädt die Seite unter dieser Adresse neu. */ open(search: string): void; download(name: string, text: string): void; copy(text: string): Promise<void> };
};
export type Tools = ReturnType<typeof createTools>;

/**
 * Das Spiel, sobald es steht, und ob es begonnen hat. Ohne Titel (`room`, `title=0`, `ui=0`) öffnet niemand den Eingang, dort beginnt es
 * sofort, wie in `main.tsx`.
 */
export function watchGame({ title }: Pick<GameOptions, "title">, gate: Pick<TitleGate, "entered">, starting: Promise<Game>): Deps["running"] {
  let game: Game | undefined, begun = false;
  starting.then((g) => { game = g; }, () => { /* Den Grund nennt der Titel. */ });
  void (title ? gate.entered : Promise.resolve()).then(() => { begun = true; });
  return () => ({ game, begun });
}

export function createTools({ game, players, saves, marks, contentOf, tab, running, page }: Deps) {
  const current = () => { const { game, begun } = running(); return currentRecord(saves, game, begun); };
  return {
    marks, current,
    /** Hält die Uhr an, solange das Fenster offen ist. */
    hold: (): (() => void) => running().game?.ctx.host.hold("testerhilfen") ?? (() => {}),
    jump(scene: string) {
      const figure = running().game?.player.value;
      page.open(searchFor(page.search, { szene: scene, ...(players.length > 1 && figure && { figur: figure }) }));
    },
    save() { const found = current(); if (found) page.download(fileName(found.record), textOf(found.record)); },
    async copy(): Promise<boolean> {
      const found = current();
      if (!found) return false;
      try { await page.copy(textOf(found.record)); return true; } catch { return false; }
    },
    /** Nur ein Stand, der lädt, lädt die Seite neu. Sonst bleibt alles, wie es ist. */
    load(text: string): RuntimeError | undefined {
      const error = checkFile(text, game.id, contentOf) ?? passFile(tab, game.id, text);
      if (!error) page.open(searchFor(page.search));
      return error;
    },
  };
}
