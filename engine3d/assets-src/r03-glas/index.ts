// Der geliehene Splitterkrümel, so groß wie ein Reiskorn, unter einer Glasglocke auf gedrehtem Fuß. Am Knauf hängt ein Zettel: „Geliehen“.
// Ursprung: Mitte der Standfläche.
import { cast } from "../kit/fittings.ts";
import { defineAsset } from "../kit/index.ts";
import { scrawl } from "../kit/scrawl.ts";

export default defineAsset({
  id: "r03-glas",
  budget: { triangles: 8000, size: [0.12, 0.17, 0.12], tolerance: 0.03 },
  build(kit) {
    kit.ambient({ distance: 0.03, wall: false, ground: true });
    const foot = kit.lathe([[0, 0], [0.056, 0], [0.058, 0.004], [0.054, 0.012], [0.058, 0.018], [0.054, 0.022], [0.0485, 0.022], [0.0485, 0.019], [0, 0.019]], { segments: 40, bevel: 0.0006 }), pad = kit.lathe([[0, 0.027], [0.022, 0.026], [0.036, 0.0215], [0.037, 0.019], [0, 0.019]], { segments: 26, bevel: 0 });
    const bell = kit.lathe([[0, 0.128], [0.026, 0.121], [0.041, 0.1], [0.0465, 0.07], [0.0465, 0.0205], [0.044, 0.0205], [0.044, 0.07], [0.0388, 0.099], [0.0245, 0.1185], [0, 0.1255]], { segments: 36, bevel: 0 }), knob = kit.lathe([[0, 0.127], [0.007, 0.128], [0.0055, 0.134], [0.0105, 0.141], [0.009, 0.15], [0, 0.153]], { segments: 18, bevel: 0 });
    // Reiskorn: ein Oktaeder, gestreckt. Vier Halter aus Messing
    const grain = kit.place(kit.lathe([[0, -0.009], [0.0045, 0], [0, 0.009]], { segments: 6, bevel: 0, crease: 5 }), { at: [0, 0.038, 0], rotate: [12, 20, 28] }), claws = [45, 135, 225, 315].map((a) => kit.place(kit.tube([[0.012, 0.024, 0], [0.0085, 0.031, 0], [0.0045, 0.0345, 0]], 0.0007, { radial: 5 }), { rotate: [0, a, 0] }));
    const gem = kit.mesh(grain, "glas-splitter"); gem.userData.glow = 1.6;
    const tag = kit.place(kit.bevelBox(0.036, 0.021, 0.0008, { bevel: 0 }), { at: [0.03, 0.112, 0.043], rotate: [-24, 24, -14] }), words = scrawl(kit, "geliehen", 0.026, 0.0042).map((g) => kit.place(kit.place(g, { at: [-0.012, -0.002, 0.0008] }), { at: [0.03, 0.112, 0.043], rotate: [-24, 24, -14] })), string = kit.tube([[0.006, 0.133, 0.004], [0.017, 0.134, 0.027], [0.02, 0.121, 0.0385]], 0.0006, { radial: 4 });
    return kit.group(
      kit.part("r03-kruemel", kit.mesh(kit.paint(kit.uv(foot, "grain", { along: "x" }), { tone: -0.2, wear: 0.4 }), "holz-dunkel"), kit.mesh(kit.paint(pad, { tone: -0.4 }), "samt"), gem, kit.mesh(kit.merge(claws.map((g) => cast(g, { wear: 0.6 }))), "messing"), kit.mesh(kit.merge([bell, knob]), "glas", { castShadow: false }), kit.mesh(kit.paint(tag, { tone: 0.8 }), "papier"), kit.mesh(kit.merge([...words, string]), "tafel", { castShadow: false })),
      kit.hotspot("hotspot-kruemel", kit.place(kit.bevelBox(0.13, 0.16, 0.13, { bevel: 0 }), { at: [0, 0.08, 0] })),
    );
  },
});
