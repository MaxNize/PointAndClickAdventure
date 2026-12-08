// Testraum (FA-DEV-17): Einstieg für main.tsx (`/?dev=testraum`, nur im Entwicklungs-Build, FA-DEV-06) und Typen für
// die Werkzeuge unter werkzeuge/.
export { default } from "./Testraum.tsx";
export type { StagePointer, TestraumContext, TestraumTool } from "./shell/tool.ts";
