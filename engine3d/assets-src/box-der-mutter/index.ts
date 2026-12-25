// Box der Mutter: Cura Lana gibt sie Vita beim Abschied, abends versteckt Vita sie in ihrer Schublade. Handarbeit, liebevoll, nicht
// kostbar: gezinkter Kasten, Bänder aus Wolle, eine Rosette im Kerbschnitt. Vorlage: `Temp - Box der Mutter.svg` im Storyboard.
// Sie ist zu und bleibt es vorerst: Wie sie aufgeht und was darin liegt, legt dieses Modell nicht fest. `pivot:deckel` dreht um
// seine Hinterkante (X), der Kasten ist innen leer. `part:box` ist das Ganze, damit ein Raum
// sie zeigen und verstecken kann. Ursprung: Mitte der Standfläche, vorn ist +Z.
import type { BufferGeometry, Object3D } from "three";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { BODY, body, flared } from "./body.ts";
import { boxClip } from "../nachttisch/ablegen.ts";
import { LID, lid, seamLine, SHOULDER } from "./lid.ts";

const own = (g: BufferGeometry) => { g.userData.painted = true; return g; };
const BANDS = [-0.0725, 0.0725] as const, WIDE = 0.0125, THICK = 0.0011;
const HINGE: V3 = [0, BODY.seam, -LID.d / 2 + 0.006];

const PROFILE: V2[] = [[-WIDE / 2, -THICK], [WIDE / 2, -THICK], [WIDE / 2, THICK * 0.6], [WIDE / 2 - 0.0008, THICK], [-WIDE / 2 + 0.0008, THICK], [-WIDE / 2, THICK * 0.6]];
const band = (kit: Kit, x: number, path: V2[]): BufferGeometry => kit.tube(path.map(([z, y]): V3 => [x, y, z]), 0.004, { profile: PROFILE, normal: [0, 0, 1] });

type Bands = { cloth: BufferGeometry[]; thread: BufferGeometry[] };
/** Stiche mit hellem Garn an beiden Kanten eines Bands entlang seiner Linie [z, y], keiner ganz wie der andere */
function stitches(kit: Kit, x: number, path: V2[], random: () => number): BufferGeometry[] {
  const out: BufferGeometry[] = [];
  let rest = 0.006;
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1]!, path[i]!], long = Math.hypot(b[0] - a[0], b[1] - a[1]), dir: V2 = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
    for (; rest < long; rest += 0.0053) for (const s of [-1, 1]) {
      const z = a[0] + dir[0] * rest, y = a[1] + dir[1] * rest, skew = (random() - 0.5) * 0.0005, lift = THICK + 0.0001, side = OUTWARD(dir, z);
      out.push(kit.paint(kit.tube([-1, 0, 1].map((t): V3 => [x + s * (WIDE / 2 - 0.0021) + t * skew, y + dir[1] * t * 0.0014 + side[1] * (lift + (t ? -0.0002 : 0.0003)), z + dir[0] * t * 0.0014 + side[0] * (lift + (t ? -0.0002 : 0.0003))]), 0.00042, { radial: 5 }), { tone: 0.35 + random() * 0.4 }));
    }
    rest -= long;
  }
  return out;
}
/** Vom Holz weg: quer zur Linie, nach außen oder oben */
const OUTWARD = (dir: V2, z: number): V2 => { const n: V2 = [dir[1], -dir[0]]; return n[0] * z + n[1] * 0.02 < 0 ? [-n[0], -n[1]] : n; };

function wool(kit: Kit, lines: { x: number; path: V2[] }[], seed: string): Bands {
  const random = kit.rng(seed);
  return { cloth: lines.map(({ x, path }) => kit.paint(kit.refine(band(kit, x, path), 0.006), { tone: -0.3 })), thread: lines.flatMap(({ x, path }) => stitches(kit, x, path, random)) };
}

/** Bänder am Kasten: vorn und hinten */
const bodyBands = (kit: Kit): Bands => wool(kit, BANDS.flatMap((x) => [1, -1].map((s) => ({ x, path: [0.0015, BODY.seam - 0.0015].map((y): V2 => [s * (flared(BODY.d / 2, y) + 0.0007), y]) }))), "wolle-kasten");

/** Bänder über den Deckel, von Naht zu Naht */
function lidBands(kit: Kit): Bands {
  const half = [[LID.d / 2 + 0.0006, LID.line + 0.001] as V2, ...SHOULDER.slice(2, -1).map(([inset, y]): V2 => [LID.d / 2 - inset + 0.0006, y + 0.0008]), [LID.d / 2 - LID.inset - 0.004, LID.h + 0.0008] as V2];
  const path = [...half, ...[...half].reverse().map(([z, y]): V2 => [-z, y])];
  return wool(kit, BANDS.map((x) => ({ x, path })), "wolle-deckel");
}

/** Nägel an den Enden der Bänder, von Hand gesetzt und deshalb nie ganz gerade */
function nails(kit: Kit, spots: (x: number) => V3[], seed: string): BufferGeometry[] {
  const random = kit.rng(seed);
  return BANDS.flatMap((x) => spots(x)).map(([x, y, z]) => kit.rivets([[x + (random() - 0.5) * 0.0016, y + (random() - 0.5) * 0.0016, z]], { radius: 0.0021, height: 0.0012, segments: 12, up: [0, 0, Math.sign(z)] }));
}

/** Überwurf auf der Naht: dunkles Eisen, Rand und Knopf aus Messing */
function hasp(kit: Kit): { iron: BufferGeometry; brass: BufferGeometry } {
  const w = 0.0145, low = -0.0205, high = 0.016, z = LID.d / 2, shape = kit.roundCorners([[-w, low], [w, low], [w, high], [-w, high]], 0.0045, { segments: 7 });
  const iron = kit.paintWear(kit.place(kit.extrude(shape, { depth: 0.0026, bevel: 0.0006, segments: 1, rim: 0.002 }), { at: [0, 0, z] }), { amount: 0.5, dirt: 0.5, radius: 0.01 });
  const rim = kit.tube(shape.map(([x, y]): V3 => [x, y, z + 0.0026]), 0.0012, { closed: true, radial: 8 });
  const knob = kit.place(kit.lathe([[0, 0], [0.0062, 0], [0.0064, 0.0008], [0.0052, 0.0014], [0.0048, 0.0022], [0.0038, 0.0038], [0.002, 0.0047], [0, 0.005]], { segments: 26, bevel: 0 }), { at: [0, -0.0015, z + 0.0026], up: [0, 0, 1] });
  return { iron: own(iron), brass: kit.merge(rim, knob, kit.rivets([[-0.0095, 0.0115, z + 0.0026], [0.0095, 0.0113, z + 0.0026]], { radius: 0.0016, segments: 10 })) };
}

/** Zwei Scharniere hinten, sie unterbrechen die Naht: Lappen am Kasten, Lappen und Rolle am Deckel */
function hinges(kit: Kit): { low: BufferGeometry[]; high: BufferGeometry[] } {
  const leaf = (x: number, y: number, z: number) => kit.place(kit.extrude(kit.roundCorners([[-0.012, -0.0065], [0.012, -0.0065], [0.012, 0.0065], [-0.012, 0.0065]], 0.003, { segments: 5 }), { depth: 0.0012, bevel: 0.0004, segments: 1, rim: 0 }), { rotate: [0, 180, 0], at: [x, y, z] });
  const pins = (x: number, y: number, z: number) => kit.rivets([-0.0075, 0.0075].map((o): V3 => [x + o, y, z]), { radius: 0.0014, height: 0.0008, segments: 10, up: [0, 0, -1] });
  const roll = (x: number) => kit.tube([[x - 0.0122, 0.0002, -LID.d / 2 - 0.001], [x + 0.0122, 0.0002, -LID.d / 2 - 0.001]], 0.0021, { radial: 14 }), wall = -flared(BODY.d / 2, BODY.seam - 0.009);
  return { low: [-0.036, 0.036].flatMap((x) => [leaf(x, BODY.seam - 0.0085, wall), pins(x, BODY.seam - 0.0095, wall - 0.0012)]), high: [-0.036, 0.036].flatMap((x) => [leaf(x, 0.0095, -LID.d / 2 + 0.0004), pins(x, 0.0105, -LID.d / 2 - 0.0008), roll(x)]) };
}

const glow = <T extends Object3D>(o: T, value: number): T => { o.userData.glow = value; return o; };

export default defineAsset({
  id: "box-der-mutter",
  budget: { triangles: 110000, size: [0.221, 0.141, 0.167], tolerance: 0.006 },
  build(kit) {
    kit.ambient({ distance: 0.05, growth: 0.05, detail: 0.06, ground: true, wall: false });
    // Der Deckel liegt mit der Fuge auf y = 0 seines Knotens, der Drehpunkt an der Hinterkante
    const up = (g: BufferGeometry) => { const painted = g.userData.painted as boolean | undefined, moved = kit.place(g, { at: [0, 0, -HINGE[2]] }); if (painted) moved.userData.painted = true; return moved; };
    const { iron, brass } = hasp(kit), hinge = hinges(kit), below = bodyBands(kit), above = lidBands(kit), small = { castShadow: false }, front = BODY.d / 2 + 0.0018, back = -LID.d / 2 - 0.0016;
    const low = nails(kit, (x) => [1, -1].flatMap((s): V3[] => [[x, 0.008, s * (flared(front, 0.008))], [x, BODY.seam - 0.008, s * flared(front, BODY.seam - 0.008)]]), "naegel-kasten");
    const high = nails(kit, (x) => [[x, 0.0095, -back], [x, 0.0095, back]], "naegel-deckel");
    const whole = kit.group(kit.part("box",
      kit.mesh(own(body(kit)), "holz-dunkel"),
      kit.pivot("beschlag", [0, 0, 0], kit.mesh(own(kit.merge(below.cloth)), "samt", small), kit.mesh(own(kit.merge(below.thread)), "papier", small), kit.mesh(kit.merge(low, ...hinge.low), "messing", small)),
      kit.pivot("deckel", HINGE,
        kit.mesh(own(up(lid(kit))), "holz-dunkel"),
        kit.pivot("deckel-beschlag", [0, 0, 0], kit.mesh(own(up(kit.merge(above.cloth))), "samt", small), kit.mesh(own(up(kit.merge(above.thread))), "papier", small), kit.mesh(up(iron), "gusseisen", small), kit.mesh(up(kit.merge(brass, ...high, ...hinge.high)), "messing", small)),
        kit.pivot("naht", [0, 0, 0], glow(kit.mesh(up(seamLine(kit)), "leuchten-gold", small), 1)),
      ),
      kit.marker("anchor", "box-griff-l", [-0.104, 0.036, 0.012], [-1, 0, 0]), kit.marker("anchor", "box-griff-r", [0.104, 0.036, 0.012], [1, 0, 0]), kit.marker("anchor", "box-blick", [0, BODY.seam, LID.d / 2]),
    ));
    whole.name = "kasten"; // ohne Präfix: Ihn bewegt der Clip
    return kit.group(whole);
  },
  clips: () => [boxClip()],
});
