// Das Planetenwerk des Lehrsaals: ein Lehrgerät aus Messing unter dem Deckenbalken, der Klasse zugeneigt. Um eine goldene Sonne laufen
// sechs geteilte Ringe, fünf tragen Kugeln aus Blei, Zinn, Eisen, Kupfer und Silber, eine Halterung ist leer. Darüber liegt offen das
// Räderwerk, dessen Zahnzahlen das Tempo jedes Rings ergeben. Die Bewegung steht in kapitel1/world3d/lehrsaal/planetenwerk.json.
// Ursprung: senkrecht unter dem Balken, etwa in der Mitte der Ringe. Vorn ist +Z.
import type { BufferGeometry, Object3D } from "three";
import { Vector3 } from "three";
import type { MaterialName } from "../../src/materials/names.ts";
import { defineAsset } from "../kit/index.ts";
import type { Kit } from "../kit/types.ts";
import { BALLS, sun, thread } from "./balls.ts";
import { TURN, rod, shoe, spine } from "./hanging.ts";
import { HANG, RINGS, SCALE, SUN, type Ring } from "./measures.ts";
import { own } from "./parts.ts";
import { hoop, scale } from "./rings.ts";
import { seat, seated } from "./seats.ts";
import { fan, frame, shaft, wheel } from "./works.ts";

const mesh = (kit: Kit, parts: readonly BufferGeometry[], material: MaterialName): Object3D => kit.mesh(own(kit.merge([...parts])), material);
/** Dunkle Striche der Teilung, flach eingelegt und deshalb ohne Schatten */
const inlay = (kit: Kit, parts: readonly BufferGeometry[]): Object3D => kit.mesh(own(kit.merge([...parts])), "gusseisen", { castShadow: false });
/** Faden einer Kugel: dunkel, bis im Unterricht von ihrem Metall die Rede ist */
function glow(kit: Kit, name: string, parts: BufferGeometry[], material: MaterialName): Object3D {
  const node = mesh(kit, parts, material);
  node.userData.glow = 0;
  return kit.pivot(`planetenwerk-schein-${name}`, [0, 0, 0], node);
}
/** Ein Ring mit allem, was sich mit ihm dreht: Reif, Speichen, Hülse, Zahnrad, Halterung und Kugel */
function turning(kit: Kit, ring: Ring): Object3D {
  const { messing, dark, gold } = hoop(kit, ring), ball = BALLS[ring.name]?.(kit, ring.ball), put = (g: BufferGeometry) => seated(kit, ring, g);
  return kit.pivot(`planetenwerk-${ring.name}`, [0, 0, 0],
    mesh(kit, [...messing, ...wheel(kit, ring), ...seat(kit, ring)], "messing"), inlay(kit, dark), mesh(kit, gold, "messing"),
    ...(ball ? [mesh(kit, ball.body.map(put), ball.material)] : []), ...(ball?.glow ? [glow(kit, ring.name, [-0.09, 0.09].map((z) => put(thread(kit, ring.ball, z * ring.ball * 2))), ball.glow)] : []));
}
/** Klickkörper: eine flache Linse um alle Ringe, dazu die Sonne */
const lens = (kit: Kit): BufferGeometry => kit.place(kit.lathe([[0, -0.4], [0.5, -0.4], [SCALE.r, -0.12], [SCALE.r, 0.12], [0.7, 0.42], [0, 0.42]], { segments: 14, bevel: 0 }), { rotate: [90, 0, 0] });

function works(kit: Kit): Object3D {
  const rim = scale(kit), { brass, dark } = spine(kit), gold = [...rim.gold, ...sun(kit, SUN.r).map((g) => kit.place(g, { at: [0, 0, SUN.z] }))];
  const all = kit.group(
    mesh(kit, [...rim.messing, ...frame(kit), ...brass], "messing"), inlay(kit, [...rim.dark, ...dark]), mesh(kit, gold, "gold"),
    glow(kit, "gold", [-0.16, 0.16].map((z) => kit.place(thread(kit, SUN.r, z), { at: [0, 0, SUN.z] })), "leuchten-gold"),
    ...RINGS.map((ring) => turning(kit, ring)), shaft(kit), fan(kit), kit.hotspot("hotspot-planetenwerk", lens(kit)));
  all.quaternion.copy(TURN);
  all.position.set(0, HANG.joint, 0).sub(new Vector3(0, 0, HANG.arm).applyQuaternion(TURN));
  return all;
}

export default defineAsset({
  id: "planetenwerk",
  budget: { triangles: 90000, size: [3.05, 2.34, 2.78], tolerance: 0.05 },
  build: (kit) => {
    kit.ambient({ distance: 0.12, growth: 0.02 });
    const { brass, wood } = rod(kit), y = HANG.beam;
    // Alles Hängende dreht um den Aufhängepunkt am Balken: So kann das ganze Werk später schwanken.
    const swing = kit.pivot("planetenwerk-gehaenge", [0, y, HANG.z], kit.group(mesh(kit, brass, "messing"), mesh(kit, [wood], "holz-dunkel"), works(kit)));
    swing.children[0]!.position.y = -y;
    return kit.group(kit.group(mesh(kit, shoe(kit), "gusseisen")), swing);
  },
});
