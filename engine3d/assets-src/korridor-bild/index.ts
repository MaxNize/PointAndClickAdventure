// Kleines Bild zwischen Pfeiler und Fenster (Kapitel 3): ein Kupferstich vom Uhrturm im Mondschein, hinter einer schmalen Goldleiste, an einer Kordel.
// Die Wand ist dort nur eine Handbreit frei, deshalb lehnt es rechts auf dem Steinring. Ursprung: unten in der Mitte, die Wand berührt es bei z = 0.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import { paper, ribbons } from "../kit/paper.ts";
import type { V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

const W = 0.19, H = 0.27, BAR = 0.02, IN = { w: W - 2 * BAR, h: H - 2 * BAR } as const;
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
const frame = (w: number, h: number): V2[] => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];

/** Umriss von links nach rechts: Hügel, Turm mit Spitze, Dächer. Höhen über der Unterkante des Blatts. */
const TOWN: V2[] = [[-0.075, 0.062], [-0.056, 0.07], [-0.038, 0.066], [-0.0375, 0.082], [-0.029, 0.093], [-0.0205, 0.082], [-0.02, 0.072], [0.004, 0.074], [0.0045, 0.146], [0.001, 0.148], [0.013, 0.188], [0.025, 0.148], [0.0215, 0.146], [0.022, 0.07], [0.04, 0.067], [0.0405, 0.078], [0.0525, 0.078], [0.053, 0.064], [0.075, 0.06]];
const heightAt = (x: number): number => { const i = TOWN.findIndex(([a]) => a >= x), [x1, y1] = TOWN[Math.max(1, i)]!, [x0, y0] = TOWN[Math.max(0, i - 1)]!; return x1 === x0 ? y1 : y0 + ((y1 - y0) * (x - x0)) / (x1 - x0); };

/** Stich: Himmel in langen Strichen, die um den Mond aussparen */
function engraving(kit: Kit): V2[][] {
  const lines: V2[][] = [], moon: V2 = [-0.036, 0.172], half = IN.w / 2 - 0.006, wave = (x: number, y: number) => (kit.noise(x * 40, y * 40, 2) - 0.5) * 0.0024;
  for (let y = 0.088; y < IN.h - 0.008; y += 0.0074) {
    let run: V2[] = [];
    for (let x = -half; x <= half; x += 0.004) { if (Math.hypot(x - moon[0], y - moon[1]) > 0.0165 && y > heightAt(x) + 0.003) run.push([x, y + wave(x, y)]); else { if (run.length > 2) lines.push(run); run = []; } }
    if (run.length > 2) lines.push(run);
  }
  return lines;
}

/** Die Stadt als dunkle Fläche: Aus der Spielkamera zählt nur ihr Umriss */
const town = (kit: Kit): BufferGeometry => kit.refine(kit.extrude([[-0.073, 0.008], [0.073, 0.008], ...[...TOWN].reverse()], { depth: 0.0002, bevel: 0, rim: 0 }), 0.012);

export default defineAsset({
  id: "korridor-bild",
  budget: { triangles: 14000, size: [0.19, 0.35, 0.035], tolerance: 0.03 },
  build(kit) {
    kit.ambient({ distance: 0.03, dirt: 0.2, ground: false, wall: false });
    const mid = H / 2, bar = (d: number, z0: number, depth: number, wide: number) => kit.place(kit.extrude({ outline: frame(W - 2 * d, H - 2 * d), holes: [frame(W - 2 * (d + wide), H - 2 * (d + wide)).reverse()] }, { depth, bevel: 0.0022, segments: 2, rim: 0 }), { at: [0, mid, z0] });
    const sheet = paper(kit, { wide: IN.w + 0.004, high: IN.h + 0.004, seed: "stich", tone: -0.35, worn: 0.4, step: 0.012, stains: [[0.05, 0.03, 0.03]] }), lift = { at: [0, BAR - 0.002, 0.007] } as const;
    const back = kit.place(kit.bevelBox(W - 0.012, H - 0.012, 0.005, { bevel: 0.001, segments: 1, rim: 0 }), { at: [0, mid, 0.0025] }), nail = kit.place(kit.lathe([[0, 0], [0.002, 0], [0.002, 0.012], [0.0055, 0.0125], [0.005, 0.015], [0, 0.016]], { segments: 12, bevel: 0 }), { at: [0, H + 0.066, 0], rotate: [86, 0, 0] });
    const cord = kit.tube([[-W / 2 + 0.03, H - 0.008, 0.005], [-0.004, H + 0.065, 0.006], [0.004, H + 0.065, 0.006], [W / 2 - 0.03, H - 0.008, 0.005]], 0.0016, { radial: 6, bend: 0.004 });
    return kit.group(
      kit.part("korridor-bild",
        kit.mesh(kit.paint(back, { tone: -0.6 }), "holz-dunkel"), kit.mesh(kit.paint(kit.merge(bar(0, 0.004, 0.013, 0.011), bar(0.009, 0.004, 0.0185, 0.0055), bar(0.0145, 0.004, 0.009, 0.0065)), { dirt: 0.55, tone: -0.35 }), "gold"),
        kit.mesh(own(kit.place(sheet.page, lift)), "papier"), kit.pivot("stich-linien", [0, 0, 0], kit.mesh(own(kit.place(sheet.lay([ribbons(engraving(kit), 0.0011), town(kit)]), lift)), "tafel", { castShadow: false })),
        kit.mesh(kit.merge(cord), "samt"), kit.mesh(nail, "gusseisen")),
      kit.hotspot("hotspot-bild", kit.place(kit.bevelBox(0.26, 0.42, 0.06, { bevel: 0 }), { at: [0, 0.17, 0.02] })),
    );
  },
});
