// Haken der Werkzeuge je Laufzeit bzw. Szene (FA-DEV-17, Architektur: Testraum): `onRuntime` und `onScene` aus
// shell/tool.ts. Ohne React und DOM, in Node testbar. Testraum.tsx ruft den Läufer in einem Layout-Effekt auf.
import type { TestraumContext, TestraumTool, ToolHook } from "../shell/tool.ts";

type Active = { key: object; cleanups: { id: string; run: () => void }[] };

/**
 * Läufer für einen Haken (`onRuntime` oder `onScene`). Mit einem neuen Schlüssel (Laufzeit bzw. Szene) räumt er die
 * Haken des vorigen auf und ruft dann jeden Haken einmal, in der Reihenfolge der Werkzeuge. Derselbe Schlüssel noch
 * einmal tut nichts, deshalb läuft ein Haken auch bei StrictMode und Fast Refresh nur einmal. `undefined` räumt nur
 * auf (z. B. keine Szene). Wirft ein Haken oder eine Aufräumfunktion: `testraum.tool-failed`, die anderen laufen.
 */
export function createToolHooks(hook: "onRuntime" | "onScene", tools: () => readonly TestraumTool[], ctx: () => TestraumContext) {
  let active: Active | undefined;
  const guard = (id: string, run: () => void) => {
    try {
      run();
    } catch (error) {
      ctx().report({ code: "testraum.tool-failed", message: `${id}: ${error instanceof Error ? error.message : String(error)}` });
    }
  };
  const call = (id: string, h: ToolHook, cleanups: Active["cleanups"]) =>
    guard(id, () => {
      const cleanup = h(ctx());
      if (typeof cleanup === "function") cleanups.push({ id, run: cleanup });
    });

  return (key: object | undefined): void => {
    if (active?.key === key) return;
    for (const c of active?.cleanups ?? []) guard(c.id, c.run);
    active = undefined;
    if (key === undefined) return;
    const cleanups: Active["cleanups"] = [];
    for (const t of tools()) {
      const h = t[hook];
      if (h) call(t.id, h, cleanups);
    }
    active = { key, cleanups };
  };
}
