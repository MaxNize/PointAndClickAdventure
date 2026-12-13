// Werkzeug „Animation auslösen“ (FA-DEV-19, Architektur: Testraum): jede Animation der gewählten Figur einmal oder in
// Schleife, Blickrichtung und Sprechen. Einstellung `w.animation={"actor":…,"name":…}`: die laufende Schleife.
import type { TestraumTool } from "../../../shell/tool.ts";
import { TOOL_ID } from "./animation.ts";
import { AnimationPanel } from "./AnimationPanel.tsx";

const animation: TestraumTool = { id: TOOL_ID, title: "Animation", order: 30, Panel: AnimationPanel };

export default animation;
