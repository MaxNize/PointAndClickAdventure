// Was von der Außenhaut des Incendiums übrig ist: sechs erkaltete Schalenstücke, die im leeren Krater stecken. Lagen in plan.ts, Form in shell.ts.
import { defineAsset } from "../kit/index.ts";
import { PIECES } from "./plan.ts";
import { shard } from "./shell.ts";

export default defineAsset({
  id: "platz-abend-scherben",
  budget: { triangles: 50000, size: [28, 10, 17], tolerance: 2 },
  build(kit) {
    kit.ambient({ growth: 0.1, distance: 0.8 });
    return kit.group(kit.part("heute-scherben", ...PIECES.map((piece, i) => kit.mesh(kit.uv(shard(kit, piece, i).done(), "wall"), "putz"))));
  },
});
