// Graukasten aus grundriss.json: welcher Kasten zu welchem Asset gehört und wo das Asset seinen Ursprung hat. Solange
// eine GLB fehlt, zeichnet die Bühne ihre Kästen. Ein Test hält base.json und diese Zuordnung deckungsgleich.
import type { Point } from "@engine/core/schema/index.ts";
import { PLAN, planBox, planDoors, planFrame, type PlanBox } from "./planWorld.ts";
import { DEFAULT_OUTLINE } from "./roomShape.ts";
import { METERS_PER_UNIT } from "./roomFrame.ts";
import type { Vec3 } from "./schema.ts";

type Origin =
  /** steht oder hängt: Mitte des ersten Kastens */
  | "floor"
  /** Rückwand bzw. Seitenwand: Mitte der Wandberührung des ersten Kastens, auf Bodenhöhe */
  | "wall" | "left-wall" | "right-wall"
  /** raumfest: Raumpunkt (0, 0). Für Hüllen und für Assets aus mehreren verstreuten Teilen */
  | "room"
  /** Tür: Lage aus `tueren` im Grundriss, in der vorderen Wandfläche */
  | "door";
/** Kästen sind Namen aus `objekte` oder `hotspots`. `from` (Vorgabe: der erste) bestimmt den Ursprung. */
type AssetBoxes = { origin: Origin; boxes: string[]; from?: string; /** Der Klickkörper folgt den Kästen des Assets statt dem des Hotspots, sonst schluckte er, was dahinter liegt. */ shaped?: true };

export const ASSET_BOXES: Record<string, Record<string, AssetBoxes>> = {
  foyer: {
    "foyer-huelle": { origin: "room", boxes: ["gelaender-links", "gelaender-rechts"] },
    saeulen: { origin: "room", boxes: ["saeule-links", "saeule-rechts"] },
    "tuer-galerie": { origin: "door", boxes: ["hotspot-tuer-galerie"] },
    "tuer-werkstatt": { origin: "door", boxes: ["hotspot-tuer-werkstatt"] },
    "tuer-buehne": { origin: "door", boxes: ["hotspot-tuer-buehne"] },
    "tuer-maschinenraum": { origin: "door", boxes: ["hotspot-tuer-maschinenraum"] },
    tor: { origin: "wall", boxes: ["hotspot-tor"] },
    nachtlandschaft: { origin: "room", boxes: [] },
    // Fliegt nur im Finale herein und steht vorher nirgends.
    uhrwerkvogel: { origin: "room", boxes: [] },
    siegeltafel: { origin: "wall", boxes: ["hotspot-siegeltafel"] },
    kronleuchter: { origin: "floor", boxes: ["kronleuchter (Aufhaengung 1050 cm)"] },
    fackeln: { origin: "room", boxes: ["fackel-links", "fackel-rechts"] },
    "schild-foyer": { origin: "floor", boxes: ["hotspot-schild-foyer"] },
    brunnen: { origin: "floor", boxes: ["brunnenbecken (Mitte 1200/1060, r 100 cm)", "brunnen-schale und putto", "partyhut", "hotspot-brunnen"], shaped: true },
  },
  galerie: {
    "galerie-huelle": { origin: "room", boxes: ["oberlicht (Oeffnung in der Decke)", "gurtbogen-links", "gurtbogen-rechts", "gurtbogen-oben (Unterkante 403 cm)"] },
    "tuer-galerie": { origin: "door", boxes: ["hotspot-tuer-foyer"] },
    gemaelde: { origin: "wall", boxes: ["hotspot-gemaelde", "hotspot-rahmen-rueckseite"] },
    fluchtpunkt: { origin: "wall", from: "hotspot-gemaelde", boxes: ["hotspot-wanderer-vorn", "hotspot-wanderer-mitte"] },
    bilder: { origin: "room", boxes: ["portraet-gruenderin", "stillleben"] },
    "schild-tiefe": { origin: "floor", boxes: ["hotspot-schild-tiefe"] },
    siegelpodest: { origin: "floor", boxes: ["siegelpodest"] },
    samtvorhang: { origin: "floor", boxes: ["samtvorhang (an Messingarm, rechte Wand)"] },
    palme: { origin: "floor", boxes: ["palme"] },
    kordel: { origin: "floor", boxes: ["kordel (Pfosten 370 und 560)"] },
    "statue-perspektivist": { origin: "floor", boxes: ["statue-links Der Perspektivist"] },
    "statue-goettin": { origin: "floor", boxes: ["statue-rechts Goettin der Geometrie"] },
    bueste: { origin: "floor", boxes: ["hotspot-bueste"] },
    "vitrine-stiefel": { origin: "floor", boxes: ["hotspot-vitrine-1"] },
    "vitrine-kompass": { origin: "floor", boxes: ["hotspot-vitrine-2"] },
    "vitrine-lineal": { origin: "floor", boxes: ["hotspot-vitrine-3"] },
  },
  buehne: {
    "buehne-huelle": { origin: "room", boxes: ["podest vor dem Portal (Oberkante 95 cm)", "podest im Buehnenhaus"] },
    "tuer-buehne": { origin: "door", boxes: ["hotspot-tuer-foyer"] },
    portal: { origin: "room", boxes: ["portalpfeiler-links", "portalpfeiler-rechts", "portalbalken mit schabracke und masken", "ruestwand mit rampenlicht"] },
    souffleurkasten: { origin: "floor", boxes: ["hotspot-souffleurkasten"] },
    stuhlreihe: { origin: "floor", boxes: ["stuhlreihe (10 Stuehle, 50 cm Abstand)", "zylinder (auf Stuhl 8)"] },
    logenvorhaenge: { origin: "room", boxes: ["logenvorhang-links", "logenvorhang-rechts"] },
    notausgang: { origin: "room", boxes: [] },
    "schild-erzaehlung": { origin: "floor", boxes: ["hotspot-schild-erzaehlung"] },
    vorhang: { origin: "floor", boxes: ["hotspot-vorhang", "vorhangkordel (Zug fuer Lio)"] },
    kulisse: { origin: "room", boxes: ["kulisse-sterne (Schnuere von 420 cm)", "kulisse-mond (Drehpunkt 1250/420 cm)", "kulisse-huegel mit burg", "pappbaum"] },
    scheinwerfer: { origin: "floor", boxes: ["hotspot-scheinwerfer", "traverse", "schaltschnur zum scheinwerfer"] },
    saalstrahler: { origin: "floor", boxes: ["saalstrahler"] },
    girlande: { origin: "floor", boxes: ["girlande"] },
  },
  werkstatt: {
    "werkstatt-huelle": { origin: "room", boxes: ["wandpfeiler-links", "wandpfeiler-rechts", "deckenbalken", "balken-quer (3, x 320/960/1600)", "oelfleck-kanne", "oelfleck-presse"] },
    bogenfenster: { origin: "wall", boxes: ["bogenfenster", "fensterbank"] },
    "rohre-werkstatt": { origin: "room", boxes: ["rohrleitung", "fallrohr-zur-presse", "manometer-fallrohr"] },
    "hohes-regal": { origin: "left-wall", boxes: ["hohes-regal (linke Wand)"] },
    wandregale: { origin: "room", boxes: ["regal-links", "regal-rechts"] },
    tuerbogen: { origin: "right-wall", from: "hotspot-tuer-foyer", boxes: ["wegweiser (Ausleger)"] },
    "tuer-werkstatt": { origin: "door", boxes: ["hotspot-tuer-foyer"] },
    siegelpresse: { origin: "floor", boxes: ["hotspot-siegelpresse"] },
    spender: { origin: "wall", boxes: ["hotspot-spender"] },
    wandzahnrad: { origin: "wall", boxes: ["zahnrad-wand (Mitte 470/306 cm, r 48)", "lagerbock", "riemen"] },
    fass: { origin: "floor", boxes: ["hotspot-fass"] },
    kisten: { origin: "room", boxes: ["zahnradkiste", "kistenstapel", "vordergrundkiste", "kisten-rechts-vorn"] },
    kette: { origin: "floor", boxes: ["kette-mit-haken"] },
    werkbank: { origin: "floor", boxes: ["werkbank (Platte 90 cm)", "schraubstock"] },
    uhrwerkvogel: { origin: "floor", boxes: ["uhrwerkvogel"] },
    werkzeugwand: { origin: "wall", boxes: ["werkzeugwand"] },
    schattenbrett: { origin: "wall", boxes: ["schattenbrett"] },
    bauplan: { origin: "wall", boxes: ["bauplan"] },
    uhr: { origin: "wall", boxes: ["uhr"] },
    spind: { origin: "floor", boxes: ["spind"] },
    "schild-dinge": { origin: "wall", boxes: ["hotspot-schild-dinge"] },
  },
  maschinenraum: {
    "maschinenraum-huelle": { origin: "room", boxes: ["traeger", "wandstuetze-1", "wandstuetze-2"] },
    "tuer-maschinenraum": { origin: "door", boxes: ["hotspot-tuer-foyer"] },
    deckenlampe: { origin: "floor", boxes: ["deckenlampe (Birne 1010/300/318 cm)"] },
    "rohre-maschinenraum": { origin: "room", boxes: ["wandrohr-links", "wandrohr-rechts", "deckenrohr", "manometer-rohr"] },
    gitterroste: { origin: "room", boxes: ["gitterrost-links", "gitterrost-rechts"] },
    schautafel: { origin: "floor", boxes: ["schautafel an Ketten", "hotspot-schautafel"] },
    "schild-logik": { origin: "wall", boxes: ["hotspot-schild-logik", "gehoerschutz"] },
    kessel: { origin: "floor", boxes: ["kessel (Mitte 300/230, um 20 Grad zur Raummitte gedreht)", "abzugsrohre", "hotspot-kessel"] },
    zahnradwerk: { origin: "floor", boxes: ["zahnradstaender", "zahnrad-gross (Mitte 690/216 cm, r 64)", "zahnrad-klein (Mitte 774/294 cm, r 34)", "dampfrohr-mit-ventilrad"] },
    pult: { origin: "floor", boxes: ["pult", "lampentafel (3 Lampen x 914/1010/1106, h 195)", "hotspot-hebel-a", "hotspot-hebel-b", "hotspot-hebel-c", "hotspot-lampen"] },
    schaltsaeule: { origin: "floor", boxes: ["schaltsaeule", "hotspot-schalter"] },
    schacht: { origin: "wall", boxes: ["schacht (Klappe offen bis y 90)", "hotspot-schacht"] },
  },
};

const planOf = (room: string) => {
  const p = PLAN[room];
  if (!p) throw new Error(`Raum „${room}“ fehlt in grundriss.json`);
  return p;
};
const assetsOf = (room: string) => ASSET_BOXES[room] ?? {};
const entryOf = (room: string, asset: string) => {
  const entry = assetsOf(room)[asset];
  if (!entry) throw new Error(`asset.unknown: „${asset}“ hat keinen Kasten in „${room}“`);
  return entry;
};
const boxOf = (room: string, name: string): PlanBox => {
  const p = planOf(room), box = p.objekte[name] ?? p.hotspots[name];
  if (!box) throw new Error(`Kasten „${name}“ fehlt in grundriss.json unter „${room}“`);
  return planBox(box);
};

/** Ursprung und Drehung (Grad, wie in base.json) eines Assets im Grundriss. */
export function planPlace(room: string, asset: string): { at: Point; rotationY: number } {
  const entry = entryOf(room, asset);
  if (entry.origin === "room") return { at: [0, 0], rotationY: 0 };
  if (entry.origin === "door") { const { at, rotationY } = planDoors(room).find((d) => d.def.asset === asset)!; return { at, rotationY }; }
  const { box, drehung = 0 } = boxOf(room, entry.from ?? entry.boxes[0]!), [x0, x1, y0, y1] = box as [number, number, number, number], xs = (planFrame(planOf(room)).outline ?? DEFAULT_OUTLINE).map((p) => p[0]);
  const rotationY = drehung ? -drehung : 0;
  switch (entry.origin) {
    case "floor": return { at: [(x0 + x1) / 2, (y0 + y1) / 2], rotationY };
    case "wall": return { at: [(x0 + x1) / 2, 0], rotationY };
    case "left-wall": return { at: [Math.min(...xs), (y0 + y1) / 2], rotationY: 90 };
    case "right-wall": return { at: [Math.max(...xs), (y0 + y1) / 2], rotationY: -90 };
  }
}

/** In welchem Asset sitzt der Klickkörper eines Hotspots? */
export const hotspotAsset = (room: string, hotspot: string): string | undefined =>
  Object.entries(assetsOf(room)).find(([, a]) => a.boxes.includes(hotspot))?.[0];

export type Box = { min: Vec3; max: Vec3 };
export type GreyBox = Box & {
  /** Drehung um die eigene Mitte in Bogenmaß, wie `rotation.y` */
  turn: number;
  name: string;
  asset: string;
  /** Kästen für einen Klickkörper, der der Form folgt */
  shape?: Box[];
  /** Hotspot-ID, wenn der Kasten ein Klickziel ist */
  hotspot?: string;
  /** false: nur Klickkörper, das Objekt selbst zeichnet schon ein anderer Kasten (oder es ist eine Türöffnung) */
  solid: boolean;
};

const u = METERS_PER_UNIT;
const toBox = ([x0, x1, y0, y1, h0, h1]: number[]): Box => ({ min: [x0! * u, h0! / 100, y0! * u], max: [x1! * u, h1! / 100, y1! * u] });
const contains = (outer: Box, inner: Box) => [0, 1, 2].every((i) => outer.min[i]! <= inner.min[i]! && outer.max[i]! >= inner.max[i]!);

/** Alle Kästen eines Raums in raumlokalen Metern. */
export function greyBoxes(room: string): GreyBox[] {
  const { hotspots } = planOf(room);
  return Object.entries(assetsOf(room)).flatMap(([asset, { origin, boxes, shaped }]) => {
    const objects = boxes.filter((n) => !(n in hotspots)).map((n) => toBox(boxOf(room, n).box));
    return boxes.map((name) => {
      const { box: plan, drehung = 0 } = boxOf(room, name), box = toBox(plan), turn = drehung ? (-drehung * Math.PI) / 180 : 0;
      if (!(name in hotspots)) return { ...box, turn, name, asset, solid: true };
      return { ...box, turn, name, asset, hotspot: name, ...(shaped && { shape: objects }), solid: origin !== "door" && !objects.some((o) => contains(o, box)) };
    });
  });
}

/** Kasten eines platzierten Gegenstands in raumlokalen Metern, wenn der Grundriss den Raum kennt. */
export function itemBox(room: string, item: string): Box | undefined {
  const box = PLAN[room]?.items[item]?.box;
  return box && toBox(box);
}
