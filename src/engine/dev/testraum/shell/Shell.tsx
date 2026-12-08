// Rahmen des Testraums (FA-DEV-17, Architektur: Testraum): Seitenleiste mit den Feldern der Werkzeuge (`Panel`),
// Hauptansicht mit Reitern (Bühne und jedes Werkzeug mit `Main`), Statuszeile mit dem letzten Fehler-Ereignis und die
// Inhaltsfehler zum Aufklappen.
import { useState } from "react";
import type { RuntimeError } from "../../../core/runtime/events.ts";
import type { ContentError } from "../../../core/schema/index.ts";
import { ErrorList } from "../../../render/ErrorList.tsx";
import { Stage } from "./Stage.tsx";
import { mainTabs, STAGE_TAB, type TestraumContext, type TestraumTool } from "./tool.ts";

type Props = { ctx: TestraumContext; tools: readonly TestraumTool[] };

export function Sidebar({ ctx, tools }: Props) {
  return (
    <aside className="tr-sidebar">
      {tools.map(({ id, title, Panel }) =>
        Panel ? (
          <section key={id} className="tr-panel" data-tool={id}>
            <h2>{title}</h2>
            <Panel ctx={ctx} />
          </section>
        ) : null,
      )}
    </aside>
  );
}

export function MainArea({ ctx, tools }: Props) {
  const tabs = mainTabs(tools);
  const [chosen, choose] = useState(STAGE_TAB);
  const active = tabs.some((t) => t.id === chosen) ? chosen : STAGE_TAB;
  const Main = tools.find((t) => t.id === active)?.Main;
  return (
    <div className="tr-main">
      {tabs.length > 1 && (
        <nav className="tr-tabs" role="tablist">
          {tabs.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={t.id === active} onClick={() => choose(t.id)}>
              {t.title}
            </button>
          ))}
        </nav>
      )}
      {Main ? <Main ctx={ctx} /> : <Stage ctx={ctx} tools={tools} />}
    </div>
  );
}

export function StatusLine({ error }: { error: RuntimeError | undefined }) {
  return (
    <p className="tr-status" data-testid="testraum-status" data-code={error?.code}>
      {error ? (
        <>
          <code>{error.code}</code> {error.message}
        </>
      ) : (
        "Keine Fehler seit dem Laden."
      )}
    </p>
  );
}

/** Fehler des Inhalts, des Bühnenaufbaus und der URL. Zugeklappt, damit die Bühne frei bleibt. */
export function ContentErrors({ errors }: { errors: readonly ContentError[] }) {
  if (errors.length === 0) return null;
  return (
    <details className="tr-errors" data-testid="testraum-errors">
      <summary>{errors.length === 1 ? "1 Fehler im Inhalt" : `${errors.length} Fehler im Inhalt`}</summary>
      <ErrorList errors={errors} />
    </details>
  );
}
