// Schieber zwischen Zeichnung und 3D. `settings.compare` ist der Anteil der Zeichnung, 0 heißt geschlossen. Offen
// steht die Uhr des Kerns. Die Kamera führt solange die Regie auf die Standardansicht (features/director/compareCamera.ts).
import type { Feature } from "../../world/context.ts";
import { loadOriginal, showDrawing } from "./drawing.ts";
import { createSlider, type Slider } from "./slider.ts";

const GLIDE_SEC = 0.12;

const compare: Feature = (ctx) => {
  const { settings, host, stage, renderer, events } = ctx;
  let slider: Slider | undefined, close = () => {}, share = 0;
  const shut = () => settings.set({ compare: 0 });
  const open = async () => {
    const parent = renderer.domElement.parentElement;
    // Türfahrt, Gespräch und Szene führen die Kamera selbst.
    if (!parent || host.held || host.runtime.busy || host.runtime.state.ended) return shut();
    const release = host.hold("vergleich"), made = createSlider(parent, { share: () => settings.values.compare, onMove: (to) => { share = to; settings.set({ compare: to }); }, onClose: shut });
    let hide = () => {}, gone = false;
    slider = made;
    close = () => { gone = true; hide(); made.remove(); release(); slider = undefined; };
    try {
      const original = await loadOriginal(stage.active.id);
      if (!gone) hide = showDrawing(ctx, original, made.drawing);
    } catch (e) { console.error(`compare.failed: Der Vergleich öffnet sich nicht: ${String(e)}`); shut(); }
  };
  const offs = [
    settings.subscribe(() => { if (settings.values.compare > 0 && !slider) void open(); }),
    events.on("transit", shut),
  ];
  return {
    update({ dt }) {
      if (!slider) return;
      const wanted = settings.values.compare;
      share += (wanted - share) * (1 - Math.exp(-dt / GLIDE_SEC));
      if (wanted === 0 && share < 0.004) { share = 0; close(); } else slider.show(share);
    },
    dispose() { close(); for (const off of offs) off(); },
  };
};
export default compare;
