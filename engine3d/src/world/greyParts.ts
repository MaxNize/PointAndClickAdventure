// Raumteile im Graukasten: Hebel, Lampen, Klappe, Presse und alles, was man sehen muss, um das Rätsel zu lösen. Sie
// folgen direkt der Sichtbarkeit aus dem Kern. Jedes Teil gehört zu einem Asset und verschwindet mit dessen GLB.
// Lagen in raumlokalen Metern, Maße aus grundriss.md.
import { BoxGeometry, Group, SphereGeometry, type Object3D } from "three/webgpu";
import type { WorldState } from "@engine/core/state/conditions.ts";
import type { GreyKit } from "./greyKit.ts";
import { HALL_PARTS } from "./greyPartsHalls.ts";

export type PartState = { visible: ReadonlyMap<string, boolean>; world: WorldState };
export type GreyPart = {
  asset: string;
  /** Name aus `parts` in room.json oder eine eigene Bedingung */
  when: string | ((s: PartState) => boolean);
  /** Das Teil steht immer da und fährt: `when` bewegt es in `sec` von 0 nach 1, sonst zurück. `pair`: gegenteiliges Raumteil, das damit auch gezeigt ist. */
  drives?: { sec: number; pair: string };
  build(k: GreyKit): Object3D;
  /** Bewegung, solange sichtbar. `t` in Sekunden, `level` 0 bis 1 nur mit `drives` */
  move?(o: Object3D, t: number, level: number): void;
};

const TAU = 2 * Math.PI;
const flag = (name: string, on = true) => ({ world }: PartState) => world.flags.has(name) === on;
const group = (...children: Object3D[]) => { const g = new Group(); g.add(...children); return g; };
const at = (o: Object3D, x: number, y: number, z: number) => { o.position.set(x, y, z); return o; };

const LEVER_X = { a: 4.57, b: 5.05, c: 5.53 } as const;

/** Hebel mit rotem Knauf: oben steht er aufrecht, unten zeigt er zum Betrachter hinab. */
function lever(name: keyof typeof LEVER_X, up: boolean): GreyPart {
  return {
    asset: "pult", when: `hebel-${name}-${up ? "oben" : "unten"}`,
    build(k) {
      const arm = group(k.cylinder(0.022, 0.4, [0, 0.2, 0], "metal"), k.sphere(0.062, [0, 0.42, 0], "red"));
      arm.rotation.x = up ? 0.15 : 1.95;
      return at(arm, LEVER_X[name], 0.86, 0.98);
    },
  };
}

function lamp(part: string, x: number, color: number, phase: number): GreyPart {
  return {
    asset: "pult", when: part,
    build: (k) => k.glow(new SphereGeometry(0.115, 20, 14), color, 1.15, [x, 2.06, 0.6]),
    move: (o, t) => o.scale.setScalar(1 + 0.03 * Math.sin((t / 2 + phase) * TAU)),
  };
}

function steam(part: string, x: number, delay: number): GreyPart {
  return {
    asset: "kessel", when: part,
    build: (k) => group(...[0, 1, 2].map(() => k.glow(new SphereGeometry(0.16, 12, 8), 0xe8d8cc, 0.7, [x, 2.7, 1.2], 0.35))),
    move: (o, t) => o.children.forEach((puff, i) => {
      const p = (((t + delay) / 1.8 + i / 3) % 1 + 1) % 1;
      puff.position.y = 2.75 + p * 1.5;
      puff.scale.setScalar(0.5 + p * 1.1);
      puff.visible = p < 0.92;
    }),
  };
}

const wheel = (part: string, radius: number, x: number, y: number, rpm: number): GreyPart => ({
  asset: "zahnradwerk", when: part,
  build: (k) => k.gear(radius, 0.1, radius > 0.5 ? 32 : 16, [x, y, 0.43], "metal"),
  ...(rpm ? { move: (o: Object3D, t: number) => { o.rotation.z = (t * rpm * TAU) / 60; } } : {}),
});

/** Hub der Presse als Anteil 0 bis 1, aus den Keyframes in room.json: 0,45 s ab, 0,15 s unten, 0,7 s auf, 0,3 s oben. */
export function pressStroke(t: number): number {
  const s = ((t % 1.6) + 1.6) % 1.6;
  if (s < 0.45) return (s / 0.45) ** 2;
  if (s < 0.6) return 1;
  return s < 1.3 ? (1 - (s - 0.6) / 0.7) ** 2 : 0;
}

const stamp = (k: GreyKit) => group(k.cylinder(0.07, 0.75, [0, 0.62, 0], "metal"), k.box([0.46, 0.34, 0.42], [0, 0.17, 0], "gold"));

export const GREY_PARTS: Record<string, GreyPart[]> = {
  ...HALL_PARTS,
  maschinenraum: [
    ...(["a", "b", "c"] as const).flatMap((n) => [lever(n, true), lever(n, false)]),
    lamp("lampe-und", LEVER_X.a, 0xffcf6b, 0), lamp("lampe-oder", LEVER_X.b, 0x5fe0c0, 0.15), lamp("lampe-nicht", LEVER_X.c, 0xff8a4a, 0.3),
    { asset: "schaltsaeule", when: "schalter-aus", build: (k) => group(at(tilt(k.box([0.06, 0.5, 0.06], [0, 0.25, 0], "red"), 2.3), 6.65, 1.25, 0.74), k.glow(new SphereGeometry(0.045), 0xb8453a, 0.8, [6.65, 1.78, 0.71])) },
    { asset: "schaltsaeule", when: "schalter-an", build: (k) => group(at(tilt(k.box([0.06, 0.5, 0.06], [0, 0.25, 0], "red"), 0.25), 6.65, 1.25, 0.74), k.glow(new SphereGeometry(0.06), 0x7be04a, 1.1, [6.65, 1.82, 0.71])) },
    wheel("zahnrad-gross", 0.64, 3.45, 2.16, -5), wheel("zahnrad-klein", 0.34, 3.87, 2.94, 10),
    wheel("zahnrad-gross-steht", 0.64, 3.45, 2.16, 0), wheel("zahnrad-klein-steht", 0.34, 3.87, 2.94, 0),
    steam("dampf-1", 1.1, 0), steam("dampf-2", 1.5, 0.4), steam("dampf-3", 1.95, 0.8),
    { asset: "kessel", when: "glut", build: (k) => k.glow(new BoxGeometry(0.62, 0.34, 0.03), 0xff6a1e, 1, [1.62, 0.62, 2.115]), move: (o, t) => { o.scale.y = 1 + 0.08 * Math.sin(t * 10.5); } },
    { asset: "kessel", when: "glut-stark", build: (k) => k.glow(new BoxGeometry(0.78, 0.5, 0.03), 0xffa03a, 1.7, [1.62, 0.7, 2.14]), move: (o, t) => { o.scale.y = 1 + 0.12 * Math.sin(t * 18); } },
    { asset: "kessel", when: "warnlampe", build: (k) => k.glow(new SphereGeometry(0.11), 0xff3020, 1.2, [2.25, 2.83, 1.6]), move: (o, t) => o.scale.setScalar(0.65 + 0.35 * Math.cos((t / 0.9) * TAU)) },
    // Schacht: Klappe zu vor der Öffnung, offen liegt sie waagerecht davor und gibt den Blick auf das Siegel frei.
    { asset: "schacht", when: ({ visible }) => !visible.get("schacht-offen"), build: (k) => group(k.box([0.72, 0.96, 0.05], [7.5, 0.85, 0.05], "machine"), k.box([0.2, 0.05, 0.05], [7.5, 1.16, 0.1], "dark")) },
    { asset: "schacht", when: "schacht-offen", build: (k) => group(k.box([0.72, 0.04, 0.42], [7.5, 0.37, 0.24], "machine"), k.box([0.66, 0.9, 0.02], [7.5, 0.85, 0.02], "dark")) },
    { asset: "schacht", when: "siegel-im-schacht", build: (k) => k.glow(new SphereGeometry(0.17, 24, 16).scale(1, 1, 0.3), 0xffb03a, 1.2, [7.5, 0.86, 0.16]), move: (o, t) => { o.position.y = 0.86 + 0.02 * Math.sin((t / 2.4) * TAU); o.rotation.y = Math.sin(t) * 0.5; } },
  ],
  werkstatt: [
    { asset: "wandzahnrad", when: "zahnrad-wand", build: (k) => k.gear(0.48, 0.1, 24, [2.35, 3.06, 0.17], "metal"), move: (o, t) => { o.rotation.z = (-t * TAU) / 12; } },
    { asset: "siegelpresse", when: "presse-steht", build: (k) => group(tiltZ(at(stamp(k), 7, 1.08, 0.6), 0.13), k.ring(0.13, 0.018, [7.48, 2.06, 1.03], "red"), k.label("Zahnrad fehlt", 0.075, [7.32, 1.84, 1.04], { color: "#ff9a7a", opacity: 0.85 })) },
    { asset: "siegelpresse", when: "presse-laeuft", build: (k) => group(at(stamp(k), 7, 1.08, 0.6), k.gear(0.15, 0.06, 14, [7.48, 2.06, 1.05], "gold")),
      move: (o, t) => { o.children[0]!.position.y = 1.08 - 0.36 * pressStroke(t); o.children[1]!.rotation.z = (-t * TAU) / 1.6; } },
    { asset: "siegelpresse", when: "funken", build: (k) => group(...[-1, -0.5, 0, 0.5, 1].map((x) => k.glow(new BoxGeometry(0.05, 0.05, 0.05), 0xffd27a, 4, [7 + x * 0.3, 0.8, 0.95]))),
      move: (o, t) => { const s = (((t - 0.45) % 1.6) + 1.6) % 1.6; o.children.forEach((c, i) => { c.visible = s < 0.4; c.position.set(7 + (i - 2) * (0.14 + s * 0.9), 0.78 + s * 1.4 - s * s * 4, 0.95); }); } },
    { asset: "siegelpresse", when: "quietsch-linien", build: (k) => group(...[-1, 1].flatMap((x) => [0, 1, 2].map((i) => k.glow(new BoxGeometry(0.14, 0.018, 0.018), 0xffcf6b, 1.5, [7 + x * 0.8, 2.0 + i * 0.1, 0.9])))),
      move: (o, t) => { const s = t % 1.4; o.visible = s < 0.55; o.position.x = 0.012 * Math.sin(t * 70); } },
    { asset: "tuerbogen", when: flag("hubert.erlaubnis", false), build: (k) => k.glow(new SphereGeometry(0.09), 0xff3020, 1.1, [9.46, 2.6, 1.5]) },
    { asset: "tuerbogen", when: flag("hubert.erlaubnis"), build: (k) => k.glow(new SphereGeometry(0.09), 0x7be04a, 1.1, [9.46, 2.6, 1.5]) },
    { asset: "uhrwerkvogel", when: flag("werkstatt.vogel-fliegt", false), build: (k) => bird(k, 4.42, 1.05, 1.82) },
    { asset: "uhrwerkvogel", when: flag("werkstatt.vogel-fliegt"), build: (k) => bird(k, 0, 0, 0),
      move: (o, t) => { const a = t * 1.3; o.position.set(4.8 + 2.4 * Math.cos(a), 2.75 + 0.2 * Math.sin(a * 2.1), 2.2 + 1.1 * Math.sin(a)); o.rotation.y = -a - Math.PI / 2; const [, l, r] = o.children; l!.rotation.z = 0.7 * Math.sin(t * 14); r!.rotation.z = -l!.rotation.z; } },
  ],
};

function tilt(o: Object3D, angle: number) { const g = group(o); g.rotation.x = angle; return g; }
function tiltZ(o: Object3D, angle: number) { o.rotation.z = angle; return o; }
/** Vogel, blickt nach +X. Kind 0 Rumpf, 1 und 2 Flügel. */
function bird(k: GreyKit, x: number, y: number, z: number) {
  const wing = (side: number) => group(k.box([0.16, 0.015, 0.24], [0, 0.02, side * 0.14], "gold"));
  const turned = (side: number) => { const pivot = new Group(); pivot.add(wing(side)); return pivot; };
  return at(group(group(k.box([0.3, 0.13, 0.13], [0, 0, 0], "gold"), k.sphere(0.075, [0.18, 0.09, 0], "gold"), k.box([0.07, 0.025, 0.025], [0.27, 0.08, 0], "dark")), turned(1), turned(-1)), x, y, z);
}

/** Kästen aus dem Grundriss, die ein Raumteil oben ersetzt oder die den Blick darauf versperren würden. */
export const REPLACED_BOXES: Record<string, string[]> = {
  maschinenraum: ["zahnrad-gross (Mitte 690/216 cm, r 64)", "zahnrad-klein (Mitte 774/294 cm, r 34)", "schacht (Klappe offen bis y 90)", "hotspot-hebel-a", "hotspot-hebel-b", "hotspot-hebel-c"],
  werkstatt: ["zahnrad-wand (Mitte 470/306 cm, r 48)", "uhrwerkvogel", "hotspot-siegelpresse", "bogenfenster", "kette-mit-haken"],
  foyer: ["hotspot-brunnen", "hotspot-tor", "partyhut", "kronleuchter (Aufhaengung 1050 cm)"],
  // Podeste baut die Schale aus der Bodenhöhe.
  buehne: ["hotspot-vorhang", "kulisse-sterne (Schnuere von 420 cm)", "kulisse-mond (Drehpunkt 1250/420 cm)", "girlande", "podest vor dem Portal (Oberkante 95 cm)", "podest im Buehnenhaus"],
};

/** Unbewegliche Körper, die ein einzelner Kasten nicht zeigen kann. */
export const GREY_FIXED: Record<string, { asset: string; build(k: GreyKit): Object3D }[]> = {
  werkstatt: [
    { asset: "siegelpresse", build: (k) => group(k.box([1.1, 0.72, 0.7], [7, 0.36, 0.6], "target"), k.box([0.18, 1.1, 0.4], [6.47, 1.27, 0.5], "target"), k.box([0.18, 1.1, 0.4], [7.53, 1.27, 0.5], "target"),
      k.box([1.32, 0.62, 0.62], [7, 2.09, 0.51], "target"), k.box([0.46, 0.3, 0.4], [7.45, 2.05, 0.8], "target")) },
    { asset: "kette", build: (k) => group(k.cylinder(0.018, 1.75, [8.2, 3.52, 4.3], "dark"), k.ring(0.06, 0.014, [8.2, 2.58, 4.3], "metal")) },
  ],
  maschinenraum: [
    { asset: "pult", build: (k) => group(...(["a", "b", "c"] as const).flatMap((n, i) => [
      k.sphere(0.1, [LEVER_X[n], 2.06, 0.59], "dark"), k.label(["UND", "ODER", "NICHT"][i]!, 0.11, [LEVER_X[n], 1.83, 0.57], { color: "#2a1a14", opacity: 0.9 }),
      k.box([0.2, 0.05, 0.2], [LEVER_X[n], 0.87, 0.98], "dark"), k.label(n.toUpperCase(), 0.17, [LEVER_X[n], 0.5, 1.115], { color: "#2a1a14", opacity: 0.9 })])) },
    { asset: "zahnradwerk", build: (k) => group(k.cylinder(0.05, 0.4, [3.45, 2.16, 0.3], "dark"), k.box([0.12, 1, 0.12], [3.87, 2.5, 0.3], "machine")) },
  ],
};
