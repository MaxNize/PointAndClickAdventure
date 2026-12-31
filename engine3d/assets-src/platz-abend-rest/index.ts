// Kleine Dinge auf dem Pflaster am Abendplatz: `part:rest-1` zwei Handschuhe, `part:rest-2` ein Brief, beide auf demselben Fleck, also nie zugleich
// zu sehen. `part:rest-3` ein Halm links daneben, dahinter `part:rest-4` ein geschlossenes Notizbuch. Gebaut für tiefes Gegenlicht und einen flachen Blick aus 2,4 m: Umriss und Schatten zählen.
// Ursprung: Mitte auf dem Boden, +Z zur Kamera.
import { defineAsset } from "../kit/index.ts";
import { book, DEEP, HIGH } from "../notizbuch-gutta/form.ts";
import { gloves } from "./gloves.ts";
import { letter } from "./letter.ts";
import { stalk } from "./stalk.ts";

/** Fuß des Halms */
export const STALK = [-0.2, 0, 0.08] as const;
/** Mitte des Notizbuchs auf dem Boden und seine Drehung. Der Riemen trägt es, deshalb liegt der Deckel hinten nicht ganz auf. */
const BOOK = { at: [-0.178, DEEP / 2 + 0.0022, -0.104], turn: 14 } as const;

export default defineAsset({
  id: "platz-abend-rest",
  budget: { triangles: 11000, size: [0.45, 0.18, 0.33], tolerance: 0.05 },
  build(kit) {
    kit.ambient({ distance: 0.05, growth: 0, detail: 0, dirt: 0, wall: false });
    const { under, over } = gloves(kit), { pages, ink } = letter(kit), notes = book(kit);
    const lying = (g: typeof pages) => { const out = kit.place(kit.place(g, { at: [0, -HIGH / 2, 0] }), { rotate: [-90, 0, 0] }), set = kit.place(out, { at: [...BOOK.at], rotate: [0, BOOK.turn, 0] }); if (g.userData.painted) set.userData.painted = true; return set; };
    return kit.group(
      kit.part("rest-1", kit.mesh(kit.merge(under.wool, over.wool), "samt"), kit.mesh(kit.merge(under.rib, over.rib), "papier")),
      kit.part("rest-2", kit.mesh(pages, "papier"), kit.mesh(ink, "tafel", { castShadow: false })),
      kit.part("rest-3", kit.mesh(kit.place(stalk(kit), { at: [...STALK] }), "bild")),
      kit.part("rest-4", kit.mesh(lying(notes.leather), "leder"), kit.mesh(lying(notes.paper), "papier"), kit.mesh(lying(notes.brass), "messing")),
    );
  },
});
