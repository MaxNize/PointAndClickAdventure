// Testraum (FA-DEV-17, Architektur: Testraum): Entwicklungsansicht unter `/?dev=testraum`. Zeigt jede Figur des Inhalts
// als Spielfigur auf einer Bühne, sie läuft per Linksklick. Das Setup steht in der URL, die Laufzeit entsteht daraus
// (laufzeit/useStage.ts). Werkzeuge unter werkzeuge/ bringen Felder, Ebenen und Hauptansichten mit (shell/tool.ts).
// Nur im Entwicklungs-Build: main.tsx lädt die Seite dynamisch, der Produktions-Build enthält sie nicht (FA-DEV-06).
// Exportiert nur die Komponente, damit Fast Refresh die Seite bei neuem Inhalt neu ausführt, statt sie neu zu laden.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { rafClock } from "../../adapters/rafClock.ts";
import type { ContentIndex } from "../../core/content/load.ts";
import type { RuntimeError } from "../../core/runtime/events.ts";
import { PLAYER, type Runtime } from "../../core/runtime/runtime.ts";
import type { ContentError } from "../../core/schema/index.ts";
import { buildRoomScene, type RoomScene } from "../../render/current-room/currentRoom.ts";
import { STAGE_ID } from "./buehne/studio.ts";
import { stageClock } from "./laufzeit/stageClock.ts";
import { createToolHooks } from "./laufzeit/toolHooks.ts";
import { useStage } from "./laufzeit/useStage.ts";
import { decodeSetup } from "./setup/url.ts";
import { ContentErrors, MainArea, Sidebar, StatusLine } from "./shell/Shell.tsx";
import { actorRef, composeClock, deriveSteps, STAGE_TAB, type TestraumContext } from "./shell/tool.ts";
import { testraumContent } from "./testraumContent.ts";
import { TOOLS } from "./werkzeuge.ts";
import "./testraum.css";

type Built = { scene?: RoomScene; error?: RuntimeError };

/** Baut die Bühne. Wirft der Aufbau (z. B. ein rohes Asset), meldet die Statuszeile `render.room-failed`. */
function buildStage(content: ContentIndex, runtime: Runtime): Built {
  const entry = content.rooms.get(STAGE_ID);
  if (!entry) return {};
  try {
    return { scene: buildRoomScene(content, entry, runtime) };
  } catch (e) {
    return { error: { code: "render.room-failed", message: `Bühne: ${e instanceof Error ? e.message : String(e)}` } };
  }
}

const withFile = (errors: readonly RuntimeError[], file: string): ContentError[] => errors.map((e) => ({ ...e, file }));

export default function Testraum() {
  const { content: base, errors } = testraumContent;
  const [decoded] = useState(() => decodeSetup(location.search, base));
  const [status, report] = useState<RuntimeError | undefined>(() => decoded.errors.at(-1));
  // Die Uhr entsteht einmal, liest aber je Frame den aktuellen Kontext (Einstellungen der Werkzeuge, FA-DEV-20).
  const current = useRef<TestraumContext | undefined>(undefined);
  const clock = useMemo(() => composeClock(TOOLS.tools, stageClock(rafClock, report), () => current.current!), []);
  const stage = useStage(base, () => decoded.setup, { steps: deriveSteps(TOOLS.tools), clock, report });
  const [selected, select] = useState(PLAYER);
  const [tab, showTab] = useState(STAGE_TAB);
  // Neu gebaut nur, wenn sich ändert, was die Bühne zeigt: Laufzeit, Raum, Figuren, Gegenstände, Spielfigur. Eine reine
  // Werkzeug-Einstellung über `update` baut sie nicht neu, Animationen laufen weiter.
  const { characters, items, game } = stage.content;
  const entry = stage.content.rooms.get(STAGE_ID);
  const roomKey = JSON.stringify(entry?.def ?? null);
  const built = useMemo(
    () => buildStage(stage.content, stage.runtime),
    [stage.runtime, roomKey, entry?.svg, characters, items, game?.player],
  );
  useEffect(() => {
    if (built.error) report(built.error);
  }, [built]);

  const ctx: TestraumContext = {
    base: testraumContent, content: stage.content, setup: stage.setup, update: stage.update, restage: stage.restage,
    runtime: stage.runtime, scene: built.scene?.room, selected, select, tab, showTab, report,
  };
  current.current = ctx;
  // Haken der Werkzeuge: nach dem Start der Laufzeit (useStage) und dem Einhängen der Bühne, vor dem ersten Bild. Die
  // Werkzeuge je Render lesen, damit nach Fast Refresh die nächste Laufzeit bzw. Szene den neuen Code nutzt.
  const tools = useRef(TOOLS.tools);
  tools.current = TOOLS.tools;
  const [hooks] = useState(() => ({
    runtime: createToolHooks("onRuntime", () => tools.current, () => current.current!),
    scene: createToolHooks("onScene", () => tools.current, () => current.current!),
  }));
  useLayoutEffect(() => hooks.runtime(stage.runtime), [hooks, stage.runtime]);
  useLayoutEffect(() => hooks.scene(built.scene?.room), [hooks, built.scene]);
  // Verschwindet der gewählte Akteur (z. B. nach `restage`), gilt wieder die Spielfigur.
  const lost = selected !== PLAYER && !actorRef(ctx, selected);
  useEffect(() => {
    if (lost) select(PLAYER);
  }, [lost]);
  const shownErrors = [...errors, ...(built.scene?.errors ?? []), ...withFile(decoded.errors, "URL"), ...withFile(TOOLS.errors, "werkzeuge")];
  return (
    <main className="testraum" data-testid="dev-testraum" data-epoch={stage.epoch}>
      <header className="tr-header">
        <h1>Testraum</h1>
        <p>Figuren auf der Bühne beurteilen, Linksklick lässt die Spielfigur laufen. Nur im Entwicklungs-Build.</p>
        <a href="?dev=figuren">Figuren-Vorschau</a>
      </header>
      <Sidebar ctx={ctx} tools={TOOLS.tools} />
      <MainArea ctx={ctx} tools={TOOLS.tools} />
      <footer className="tr-footer">
        <StatusLine error={status} />
        <ContentErrors errors={shownErrors} />
      </footer>
    </main>
  );
}
