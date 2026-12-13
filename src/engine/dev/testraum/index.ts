// Testraum (FA-DEV-17): Einstieg für main.tsx (`/?dev=testraum`, nur im Entwicklungs-Build, FA-DEV-06) und Typen für
// die Werkzeuge unter werkzeuge/.
export { default } from "./Testraum.tsx";
// Werkzeuge importieren Werte (z. B. `actorRef`, `STAGE_TAB`) aus shell/tool.ts, nicht von hier: sonst Zyklus über Testraum.tsx.
export type { ActorRef, StagePointer, TestraumContext, TestraumTool } from "./shell/tool.ts";
