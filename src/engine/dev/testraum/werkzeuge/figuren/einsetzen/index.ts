// Werkzeug „Assets einsetzen“ (FA-DEV-18, Architektur: Testraum): Figuren und Gegenstände mit world.svg auf die Bühne
// setzen, ziehen, entfernen, alle zum Größenvergleich aufstellen und eine gesetzte Figur als Spielfigur übernehmen.
import type { TestraumTool } from "../../../shell/tool.ts";
import { EinsetzenOverlay, EinsetzenPanel } from "./EinsetzenPanel.tsx";
import { createDragHandler } from "./ziehen/ziehen.ts";

const einsetzen: TestraumTool = {
  id: "einsetzen",
  title: "Assets einsetzen",
  order: 20,
  Panel: EinsetzenPanel,
  Overlay: EinsetzenOverlay,
  onStagePointer: createDragHandler(),
};

export default einsetzen;
