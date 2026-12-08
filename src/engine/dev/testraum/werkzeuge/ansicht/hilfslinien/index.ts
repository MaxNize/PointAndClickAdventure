// Werkzeug „Hilfslinien“ (FA-DEV-21, Architektur: Testraum): begehbare Fläche, Weg, Fußpunkt, Drehpunkte, Rahmen und
// Tiefenlinien über der Bühne, dazu Pose, Tiefenskalierung und effektives Tempo des gewählten Akteurs. `order` 60, siehe
// werkzeuge/figuren/figur/index.ts. Eine ungültige Einstellung aus der URL meldet `onRuntime` einmal und nimmt sie aus dem Setup.
import { setTool } from "../../../setup/setup.ts";
import { toolSetting, type TestraumTool } from "../../../shell/tool.ts";
import { readGuides, TOOL_ID } from "./einstellung.ts";
import { HilfslinienOverlay } from "./ui/HilfslinienOverlay.tsx";
import { afterClockFrames } from "./ui/live.ts";
import { HilfslinienPanel } from "./ui/HilfslinienPanel.tsx";

const hilfslinien: TestraumTool = {
  id: TOOL_ID,
  title: "Hilfslinien",
  order: 60,
  Panel: HilfslinienPanel,
  Overlay: HilfslinienOverlay,
  // Außen um die Uhr (auch um die Zeitsteuerung, order 50): nach jedem Frame ein Abgleich, wenn GSAP schon vorgerückt ist.
  wrapClock: afterClockFrames,
  onRuntime(ctx) {
    const { error } = readGuides(toolSetting(ctx.setup, TOOL_ID));
    if (!error) return;
    ctx.report(error);
    ctx.update(setTool(TOOL_ID, undefined));
  },
};

export default hilfslinien;
