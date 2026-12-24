// Probe zum Stoff-Baukasten: Bühnenvorhang aus zwei Hälften mit Clip `auf`, daneben stiller Stoff mit Raffhalter und
// Bogenbehang. Kein Asset des Spiels, sondern Vorlage und Prüfstein. Anleitung: docs/assets-stoff.md, „Stoff“.
import { defineAsset, type Kit } from "../kit/index.ts";
import type { CurtainSpec } from "../kit/curtain.ts";
import type { DrapeSpec } from "../kit/drape.ts";

/** Maße der Bühne: zusammen 4,2 m breit, Schiene auf 3 m. `tone: 1` ist das Vorhangrot der Bühne, ohne bleibt der Samt weinrot. */
const FABRIC = { cloth: "samt", trim: "gold", ring: "gold" } as const;
const HALF = { tone: 1, lead: 0, top: 3, folds: 14, puddle: 0.1, tie: { y: 1.32, width: 0.4, below: 0.56 }, materials: FABRIC };
const LEFT: CurtainSpec = { ...HALF, name: "vorhang-links", fixed: -2.1, seed: "links" };
const RIGHT: CurtainSpec = { ...HALF, name: "vorhang-rechts", fixed: 2.1, seed: "rechts", delay: 0.05 };

const rail = (kit: Kit) => kit.group(
  kit.mesh(kit.tube([[-2.16, 3, 0], [2.16, 3, 0]], 0.012, { radial: 10 }), "messing"),
  ...[-2.17, 2.17].map((x) => kit.mesh(kit.place(kit.lathe([[0, -0.02], [0.022, -0.012], [0.024, 0.008], [0.01, 0.02], [0, 0.022]], { segments: 12 }), { at: [x, 3, 0], up: [Math.sign(x), 0, 0] }), "messing")),
);

/** Raffhalter der Bühne. Er bewegt sich nicht mit, das Spiel blendet ihn ein, wenn der Vorhang offen ist. */
const holder = (kit: Kit, spec: DrapeSpec) => { const { cord, tassel } = kit.tieback(spec); return [kit.mesh(cord, FABRIC.trim), kit.mesh(kit.place(kit.tassel({ length: 0.2 }), { at: tassel }), FABRIC.trim)]; };

/** Halber Durchgang mit gebundenem Stoff: oben ausgebreitet, in der Taille von einer Kordel zur Wand gezogen. */
const PORTIERE: DrapeSpec = { fixed: 4.1, lead: 3, top: 2.6, folds: 8, puddle: 0.08, rows: 12, segments: 10, tie: { y: 1.15, width: 0.36, below: 0.7 }, seed: "portiere", materials: FABRIC };
function portiere(kit: Kit) {
  const swags = [0, 1].map((i) => ({ ...kit.swag({ width: 0.55, height: 0.16, drop: 0.34, seed: `bogen-${i}` }), at: [3.28 + i * 0.54, 2.68, 0.045] as const }));
  return kit.group(
    ...kit.drape(PORTIERE).map(([g, m]) => kit.mesh(g, m)),
    ...holder(kit, PORTIERE),
    ...swags.flatMap(({ cloth, trim, at }) => [kit.mesh(kit.place(cloth, { at }), FABRIC.cloth), kit.mesh(kit.place(trim, { at }), FABRIC.trim)]),
    kit.mesh(kit.place(kit.tassel({ length: 0.13, radius: 0.018, seed: "mitte" }), { at: [3.55, 2.53, 0.07] }), FABRIC.trim),
    kit.mesh(kit.place(kit.bevelBox(1.16, 0.05, 0.05), { at: [3.55, 2.7, 0.02] }), "holz-dunkel"),
  );
}

export default defineAsset({
  id: "stoffprobe",
  budget: { triangles: 36000, size: [6.3, 3.03, 0.3], tolerance: 0.06 },
  build(kit) {
    kit.ambient({ growth: 0, distance: 0.22, wall: false });
    return kit.group(kit.part("vorhang", kit.curtain(LEFT), kit.curtain(RIGHT), rail(kit)), kit.part("raffhalter", ...holder(kit, LEFT), ...holder(kit, RIGHT)), kit.part("portiere", portiere(kit)));
  },
  clips: (_, kit) => [kit.curtainClip("auf", 1.8, [LEFT, RIGHT])],
});
