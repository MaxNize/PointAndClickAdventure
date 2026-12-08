// Werkzeug „Zeit“ (FA-DEV-20, Architektur: Testraum): Bewegung und Animation anhalten, um einen Frame weiterschalten
// und mit Tempo 0,1 bis 2 abspielen. Die Uhr der Laufzeit (`wrapClock`) und GSAP (gsapZeit.ts) bekommen je Frame
// dieselbe Spielzeit aus zeit.ts. `order` 50, siehe werkzeuge/figuren/figur/index.ts.
import { toolSetting, type TestraumTool } from "../../../shell/tool.ts";
import { acquireGsap } from "./gsapZeit.ts";
import { readTimeSetting, timeControl, TOOL_ID } from "./zeit.ts";
import { ZeitPanel } from "./ZeitPanel.tsx";

const zeit: TestraumTool = {
  id: TOOL_ID,
  title: "Zeit",
  order: 50,
  Panel: ZeitPanel,
  wrapClock: (clock, ctx) =>
    timeControl.wrap(clock, () => readTimeSetting(toolSetting(ctx().setup, TOOL_ID)).setting, () => acquireGsap(ctx().report)),
};

export default zeit;
