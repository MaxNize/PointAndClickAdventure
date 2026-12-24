// Ein Bein: Hüfte mit Gabel, Schenkel aus Holz mit Eisenbeschlag, Schiene mit gefedertem Stab, Fuß wie eine Käferklaue.
// Zwei Zylinder bewegen es sichtbar, einer hebt den Schenkel, einer streckt das Knie. Jedes Bein liegt in der Ebene x/y,
// +x zeigt nach außen, die Bolzen laufen entlang z. Namen und Lage der Knoten: docs/vertrag/laufwerk.md.
import type { BufferGeometry, Object3D } from "three";
import { cast, studs, turned } from "../kit/fittings.ts";
import type { Kit, V2, V3 } from "../kit/index.ts";
import { LEG, LEGS, standing, STRUTS, type LegName } from "./masse.ts";

/** Bolzen durch ein Gelenk mit Köpfen auf beiden Seiten */
const pin = (at: V2, r: number, wide: number): BufferGeometry => turned([[0, -wide], [r * 0.75, -wide], [r, -wide + 0.006], [r, wide - 0.006], [r * 0.75, wide], [0, wide]], { segments: 18 }).translate(at[0], at[1], 0);
/** Lasche in der Beinebene: Scheibe um jedes Ende, dazwischen gerade */
const cheek = (kit: Kit, a: V2, ra: number, b: V2, rb: number, z: number, thick = 0.012): BufferGeometry => {
  const turn = Math.atan2(b[1] - a[1], b[0] - a[0]), arc = ([x, y]: V2, r: number, from: number): V2[] => Array.from({ length: 9 }, (_, i) => { const w = turn + from + (i * Math.PI) / 8; return [x + r * Math.cos(w), y + r * Math.sin(w)]; });
  return kit.place(kit.extrude([...arc(b, rb, -Math.PI / 2), ...arc(a, ra, Math.PI / 2)], { depth: thick, bevel: 0.002, segments: 1, center: true }), { at: [0, 0, z] });
};
const both = (make: (z: number) => BufferGeometry, z: number): BufferGeometry[] => [make(z), make(-z)];
/** Schiene, Stab und Feder kräftiger, als ihre Profile gezeichnet sind: Aus der Ferne muss das Bein als Strich lesbar bleiben. */
const STOUT = 1.5, stout = (kit: Kit, ...parts: BufferGeometry[]) => parts.map((g) => kit.place(g, { scale: [STOUT, 1, STOUT] }));
const iron = (kit: Kit, ...parts: BufferGeometry[]) => kit.mesh(cast(kit.merge(...parts), { wear: 0.75 }), "gusseisen");
const brass = (kit: Kit, ...parts: BufferGeometry[]) => kit.mesh(kit.merge(...parts), "messing");
const steel = (kit: Kit, ...parts: BufferGeometry[]) => kit.mesh(kit.merge(...parts), "stahl-blank");

function strut(kit: Kit, leg: string, n: 1 | 2): { tube: Object3D; rod: Object3D } {
  const s = STRUTS[n - 1]!, lie = (g: BufferGeometry) => kit.place(g, { rotate: [0, 0, -90] }), r = n === 1 ? 0.021 : 0.018, long = s.tubeLong;
  const barrel = lie(kit.lathe([[0, 0.012], [r * 0.7, 0.014], [r, 0.03], [r, long * 0.52], [r * 1.12, long * 0.53], [r * 1.12, long * 0.57], [r, long * 0.58], [r, long - 0.022], [r * 1.22, long - 0.02], [r * 1.22, long], [r * 0.6, long + 0.006], [0, long + 0.006]], { segments: 20 }));
  const eye = turned([[0, -0.016], [0.017, -0.016], [0.017, 0.016], [0, 0.016]], { segments: 14 });
  const pipe = kit.tube([[0.045, r, 0], [0.045, r + 0.018, 0], [long - 0.04, r + 0.018, 0], [long - 0.04, r, 0]], 0.0045, { radial: 7, bend: 0.01 });
  return {
    tube: kit.pivot(`${leg}-kolben-${n}`, [s.tube[0], s.tube[1], 0], brass(kit, barrel, eye, pipe)),
    rod: kit.pivot(`${leg}-stange-${n}`, [s.rod[0], s.rod[1], 0], steel(kit, lie(kit.lathe([[0, 0], [0.0095, 0], [0.0095, s.rodLong], [0, s.rodLong]], { segments: 12 })), eye.clone())),
  };
}

function huefte(kit: Kit): Object3D[] {
  const post = kit.lathe([[0, -0.15], [0.034, -0.15], [0.05, -0.135], [0.05, -0.085], [0.042, -0.075], [0.042, 0.055], [0.052, 0.065], [0.052, 0.085], [0.03, 0.1], [0, 0.1]], { segments: 26 });
  const lug = both((z) => cheek(kit, [0, -0.11], 0.03, STRUTS[0].tube as unknown as V2, 0.022, z, 0.01), 0.025);
  const cover = kit.lathe([[0, 0.1], [0.03, 0.102], [0.026, 0.118], [0.01, 0.13], [0, 0.131]], { segments: 18 });
  return [iron(kit, post, ...both((z) => cheek(kit, [0, 0], 0.048, [LEG.arm, 0], 0.043, z, 0.014), 0.05), ...lug), brass(kit, pin([LEG.arm, 0], 0.024, 0.066), pin(STRUTS[0].tube as unknown as V2, 0.01, 0.036), cover)];
}

/** Schenkel: Eschenholz, vorn und hinten in Eisen gefasst, oben und unten eine Lasche für die Zylinder */
function schenkel(kit: Kit): Object3D[] {
  const long = LEG.thigh, rows = [[0.05, 0.04], [0.12, 0.058], [0.25, 0.06], [0.4, 0.05], [long - 0.06, 0.036]] as const;
  const beam = kit.extrude([...rows.map(([x, h]): V2 => [x, -h]), ...rows.map(([x, h]): V2 => [x, h]).reverse()], { depth: 0.052, bevel: 0.009, segments: 2, center: true });
  const straps = [0.16, 0.36].map((x) => kit.place(kit.bevelBox(0.028, x < 0.3 ? 0.13 : 0.115, 0.062, { bevel: 0.004, rim: 0 }), { at: [x, 0, 0] }));
  const near = both((z) => cheek(kit, [0, 0], 0.036, [0.13, 0], 0.03, z, 0.009), 0.031), far = both((z) => cheek(kit, [long - 0.14, 0], 0.026, [long, 0], 0.04, z, 0.011), 0.034);
  const lugs = [...both((z) => cheek(kit, [0.3, -0.02], 0.028, STRUTS[0].rod as unknown as V2, 0.019, z, 0.008), 0.031), ...both((z) => cheek(kit, [0.12, 0.02], 0.03, STRUTS[1].tube as unknown as V2, 0.019, z, 0.008), 0.031)];
  const heads = studs([0.05, 0.1, long - 0.12, long - 0.07].flatMap((x) => [1, -1].map((s) => [[x, 0, s * (x < 0.3 ? 0.0365 : 0.0405)], [0, 0, s]] as const)) as never, 0.007);
  return [
    kit.mesh(kit.paintWear(beam, { amount: 0.55, dirt: 0.6 }), "holz-dunkel"), iron(kit, ...straps, ...near, ...far, ...lugs),
    brass(kit, heads, pin([long, 0], 0.026, 0.05), pin(STRUTS[0].rod as unknown as V2, 0.009, 0.042), pin(STRUTS[1].tube as unknown as V2, 0.009, 0.042)),
  ];
}

/** Schiene: Kniehebel oben, darunter eine Hülse mit Holzschalen und Lederwicklung, in der der Stab läuft */
function schiene(kit: Kit): Object3D[] {
  const lever = STRUTS[1].rod as unknown as V2, bottom = -LEG.sleeve;
  const knee = turned([[0, -0.028], [0.044, -0.028], [0.047, -0.022], [0.047, 0.022], [0.044, 0.028], [0, 0.028]], { segments: 26 });
  const arm = both((z) => cheek(kit, [0, 0], 0.03, lever, 0.017, z, 0.009), 0.014);
  const sleeve = kit.lathe(([[0, -0.03], [0.034, -0.045], [0.036, -0.085], [0.028, -0.1], [0.024, bottom + 0.05], [0.031, bottom + 0.045], [0.034, bottom + 0.012], [0.038, bottom + 0.01], [0.038, bottom], [0.022, bottom], [0, bottom + 0.002]] satisfies V2[]).reverse(), { segments: 24 });
  const shells = both((z) => kit.place(kit.deform(kit.refine(kit.bevelBox(0.05, 0.28, 0.018, { bevel: 0.007, rim: 0 }), 0.05), (p) => { p.x *= 1 - 0.5 * (0.14 - p.y) * 1.2; }), { at: [0, -0.255, z] }), 0.026);
  const wrapCuff = kit.tube(Array.from({ length: 61 }, (_, i): V3 => { const a = (i / 60) * 2 * Math.PI * 5; return [0.0345 * Math.cos(a), -0.135 - 0.058 * (i / 60), 0.041 * Math.sin(a)]; }), 0.0066, { radial: 6 });
  const strap = [-0.215, -0.345].map((y) => kit.place(kit.bevelBox(0.052 - (y < -0.3 ? 0.007 : 0), 0.014, 0.077, { bevel: 0.003, rim: 0 }), { at: [0, y, 0] }));
  const line = kit.tube([[0.03, -0.02, 0.03], [0.046, -0.1, 0.03], [0.044, -0.38, 0.026], [0.03, bottom + 0.03, 0.012]], 0.005, { radial: 7, bend: 0.03 });
  return [
    iron(kit, knee, ...arm, ...stout(kit, sleeve)), kit.mesh(kit.paintWear(kit.merge(...stout(kit, ...shells)), { amount: 0.6 }), "holz-dunkel"), kit.mesh(stout(kit, wrapCuff)[0]!, "leder"),
    brass(kit, ...stout(kit, ...strap, line), pin(lever, 0.009, 0.024)),
  ];
}

/** Fuß: Kugelgelenk, gegossener Schuh, ledergefasste Sohle, vorn zwei Krallen, hinten ein Sporn */
function fuss(kit: Kit): Object3D[] {
  const flat = (g: BufferGeometry) => kit.place(g, { scale: [0.8, 1, 1.12] });
  const shoe = flat(kit.lathe(([[0, -0.012], [0.03, -0.016], [0.037, -0.03], [0.04, -0.048], [0.062, -0.07], [0.082, -0.088], [0.084, -0.097], [0, -0.097]] satisfies V2[]).reverse(), { segments: 32 }));
  const sole = flat(kit.lathe([[0, -0.11], [0.082, -0.11], [0.088, -0.106], [0.088, -0.098], [0.08, -0.094], [0, -0.094]], { segments: 32 }));
  const claw = (x: number, z: number, long: number) => kit.tube([[x * 0.55, -0.068, z * 0.6], [x * 0.9, -0.062, z], [x * 1.1, -0.084, z + Math.sign(z) * long * 0.6], [x * 1.15, -0.107, z + Math.sign(z) * long]], 0.016, { radial: 9, bend: 0.02, taper: (t: number) => 1 - 0.72 * t });
  const ball = kit.lathe([[0, -0.03], [0.022, -0.024], [0.032, 0], [0.022, 0.024], [0, 0.03]], { segments: 20 }), collar = kit.lathe([[0.03, -0.022], [0.043, -0.026], [0.045, -0.034], [0.041, -0.042], [0.03, -0.04]], { segments: 24 });
  return [iron(kit, shoe, claw(0.045, 0.075, 0.062), claw(-0.045, 0.075, 0.062), claw(0, -0.07, 0.045)), kit.mesh(sole, "leder"), brass(kit, ball, collar)];
}

const degrees = (r: number) => (r * 180) / Math.PI;
export function bein(kit: Kit, leg: LegName): Object3D {
  const build = LEGS[leg], name = `gefaehrt-${leg}`, rest = standing(build), lift = strut(kit, name, 1), knee = strut(kit, name, 2);
  const rodTop = LEG.sleeve + LEG.coil, rod = kit.lathe([[0, -LEG.rod], [0.013, -LEG.rod], [0.0165, -LEG.rod + 0.03], [0.0165, -0.03], [0.034, -0.022], [0.034, -0.004], [0.0165, 0], [0.0165, 0.3], [0, 0.3]], { segments: 18 });
  const foot = kit.pivot(`${name}-fuss`, [0, -LEG.rod, 0], ...fuss(kit), kit.marker("anchor", `${name}-sohle`, [0, -LEG.ankle, 0]));
  const shin = kit.pivot(`${name}-schiene`, [LEG.thigh, 0, 0], ...schiene(kit), knee.rod,
    kit.pivot(`${name}-feder`, [0, -LEG.sleeve, 0], steel(kit, kit.place(kit.spring({ radius: 0.039, height: LEG.coil, turns: 5, wire: 0.0078 }), { at: [0, -LEG.coil, 0] }))),
    kit.pivot(`${name}-stab`, [0, -rodTop, 0], steel(kit, ...stout(kit, rod)), foot));
  const thigh = kit.pivot(`${name}-schenkel`, [LEG.arm, 0, 0], ...schenkel(kit), lift.rod, knee.tube, shin);
  const hip = kit.pivot(`${name}-huefte`, [build.hip[0], build.hip[1] + 1.2, build.hip[2]], ...huefte(kit), lift.tube, thigh);
  hip.rotation.y = rest.hip; thigh.rotation.z = rest.thigh; shin.rotation.z = rest.shin;
  foot.rotation.set(0, 0, 0);
  // Im Stand steht der Fuß waagerecht und blickt nach vorn: die Drehungen darüber rückwärts
  foot.quaternion.copy(hip.quaternion).multiply(thigh.quaternion).multiply(shin.quaternion).invert();
  for (const [a, b] of [[lift.tube, lift.rod], [knee.tube, knee.rod]] as const) { a.rotation.z = angleTo(a, b, hip); b.rotation.z = angleTo(b, a, hip); }
  hip.userData.restDegrees = [degrees(rest.hip), degrees(rest.thigh), degrees(rest.shin)].map((v) => Math.round(v * 10) / 10);
  return hip;
}
function angleTo(a: Object3D, b: Object3D, top: Object3D): number {
  top.updateWorldMatrix(true, true);
  const to = a.parent!.worldToLocal(b.getWorldPosition(b.position.clone()));
  return Math.atan2(to.y - a.position.y, to.x - a.position.x);
}
