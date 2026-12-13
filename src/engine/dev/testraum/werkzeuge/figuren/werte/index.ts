// Werkzeug „Werte“ (FA-DEV-22): `height`, `speed` und `duration` der gewählten Figur abstimmen, ohne Speichern sofort
// auf der Bühne (Einstellung `w.werte`, derive-Schritt), mit „Speichern“ in character.json bzw. animations.json.
import type { TestraumTool } from "../../../shell/tool.ts";
import { createDerive, TOOL_ID } from "./logik/werte.ts";
import { WertePanel } from "./WertePanel.tsx";

const werte: TestraumTool = { id: TOOL_ID, title: "Werte", order: 40, Panel: WertePanel, derive: createDerive() };

export default werte;
