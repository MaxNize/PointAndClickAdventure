// Vorhang der Bühne: roter Samt in zwei Hälften auf einer Messingschiene, Goldfransen, Raffhalter, Zugkordel bei Lio.
// Clip `auf` öffnet in 1,8 s, rückwärts schließt er. `part:raffhalter` zeigt das Spiel nur bei offenem Vorhang.
import { defineAsset } from "../kit/index.ts";
import { half, holder, hook, openClip, SIDES } from "./stoff.ts";
import { GRIP, pullBox, pullCords, pulleys, rail, withPull } from "./zug.ts";

export default defineAsset({
  id: "vorhang",
  budget: { triangles: 30000, size: [5.14, 5.3, 2.1], tolerance: 0.06 },
  build(kit) {
    kit.ambient({ growth: 0, distance: 0.22, wall: false, ground: false });
    return kit.group(
      ...SIDES.map((spec) => half(kit, spec)), ...SIDES.map((spec) => hook(kit, spec)),
      ...rail(kit), ...pulleys(kit), pullCords(kit),
      kit.part("raffhalter", ...SIDES.map((spec) => holder(kit, spec))),
      kit.hotspot("hotspot-vorhang", kit.merge(kit.place(kit.bevelBox(4.2, 3.05, 0.12, { bevel: 0 }), { at: [0, 2.475, 0] }), pullBox(kit))),
      kit.marker("anchor", "kordel", GRIP), kit.marker("anchor", "vorhang-mitte", [0, 2.4, 0.1]),
    );
  },
  clips: (_, kit) => [withPull(openClip(kit))],
});
