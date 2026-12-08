// Werkzeug „Bühne wählen“ (FA-DEV-24): Studio oder ein gültiger Raum des Inhalts als Bühne, ohne Ausgänge, Hotspot-
// Aktionen, `onEnter` und Platzierungen des Raums (buehne/stageRoom.ts). Gruppe `ansicht/`, order 80.
import type { TestraumTool } from "../../../shell/tool.ts";
import { BuehnenwahlPanel } from "./BuehnenwahlPanel.tsx";
import { TOOL_ID } from "./buehnenwahl.ts";

const buehnenwahl: TestraumTool = { id: TOOL_ID, title: "Bühne", order: 80, Panel: BuehnenwahlPanel };

export default buehnenwahl;
