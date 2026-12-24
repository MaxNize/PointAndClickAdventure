// Lichtwerte eines Raums, wie sie Spiel, Betrachter und Rechenschritt (tools/licht) lesen. Sie stehen in
// `world3d/<raum>/lights.json`: `look` für den ganzen Raum, `lights` für die Lampen, mit `figures: true` nur für Figuren.
// Lagen raumlokal in Metern, Farben sRGB, Stärken in den Einheiten von three (Candela, Richtungslicht: Lux).
import type { Light, Look } from "../../world/schema.ts";

export type V3 = readonly [number, number, number];
export type LightSpec = {
  name: string; type: "sun" | "spot" | "point";
  position: V3; target?: V3;
  color: number; intensity: number;
  /** Reichweite (m) und Abfall. Unter 2 trägt das Licht weiter als in echt, so bleibt der Verlauf an der Wand weich. */
  range?: number; decay?: number;
  /** Halber Öffnungswinkel in Grad und weicher Rand 0 bis 1. */
  angle?: number; soft?: number;
  shadow?: boolean;
  /** Gilt nur für Möbel und Wände. Figuren haben an seiner Stelle eigenes Licht, sonst wären es mehr als acht Lampen. */
  roomOnly?: true;
  /**
   * Was der Rechenschritt (tools/licht) übernimmt. `bounce` (Vorgabe): direkt in Echtzeit, Abpraller gebacken. `full`: beides
   * gebacken, mit weichem Schatten. `none`: nichts.
   */
  bake?: "bounce" | "full" | "none";
  /** Größe der Lampe (m) für den gebackenen weichen Schatten, Vorgabe 0,15 */
  radius?: number;
  /** Stärke beim Backen gegen `intensity`, Vorgabe 1. Figuren behalten die Lampe in Echtzeit mit `intensity`. */
  bakeGain?: number;
  /** Ahmt einen Abpraller nach. Wo gebackenes Licht liegt, entfällt sie. */
  standIn?: true;
  /** Steht nur in der Lichtdatei, als direktes Licht ohne Abpraller, auch für Figuren. Kostet im Spiel nichts. */
  bakedOnly?: true;
  /**
   * Eigene schaltbare Schicht der Lichtdatei, für Lampen, die an- und ausgehen oder flackern. Lampen mit demselben Namen
   * schalten zusammen. Figuren bekommen sie über die Messpunkte, sie belegt keinen ihrer drei Plätze.
   */
  layer?: string;
  /** Bewegung (`spin` oder `geared`), mit der sich das Ziel um die Senkrechte durch die Lampe dreht (turning.ts) */
  rotate?: string;
  /** Knoten `light:…` in einer GLB des Raums, an dem die Lampe hängt. Bis `placeLamps` steht sie im Ursprung. */
  node?: string;
};
export type RoomLight = {
  room: string;
  /** Himmel und Boden des Grundlichts: Schatten sind violett, nie schwarz oder braun. */
  ambient: { sky: number; ground: number; intensity: number };
  /** Licht, das im Raum steht. Gilt für Möbel und Wände. */
  lights: LightSpec[];
  /** Zusätzlich nur für Figuren: Streiflicht von hinten. Sie bekommen außerdem alles aus `lights` ohne `roomOnly`. */
  figures: LightSpec[];
  /**
   * Gebackenes Licht. Vom Grundlicht bleibt der Anteil `open` auch in Winkeln, Flächen näher als `reach` (m) nehmen vom Rest
   * weg. Abpraller: `bounceTint` 0 bis 1 nimmt Farbe heraus, `bounceGain` macht die sehr dunklen Oberflächen heller.
   * `ambient` ersetzt beim Backen das Grundlicht des Raums.
   */
  baked?: { ambient?: RoomLight["ambient"]; open?: number; reach?: number; bounceTint?: number; bounceGain?: number };
  /** Solange die Lampe `by` an ist, gehen die ruhenden Lampen und das gebackene Ruhende auf den Anteil `to` zurück (levels.ts). */
  dim?: { by: string; to: number };
  /** Wo die Spiegelungen aufgenommen werden (Mitte des Raums, Augenhöhe) und wie stark sie sind. */
  environment: { from: V3; intensity: number };
  /** Fenster, durch das eine Lichtbahn fällt. Heller und gelber als die Wand, sonst fällt sie nicht auf. */
  shaft?: { at: V3; width: number; panes: number; gap: number; thick: number; strength: number; color: number };
  /** Bildkette, siehe pipeline.controls. */
  picture: { exposure: number; bloom: number; godrays: number; haze: number; vignette: number; occlusion: number };
};

const rgb = (hex: string) => parseInt(hex.slice(1), 16);
const ambient = ({ sky, ground, intensity }: Look["ambient"]): RoomLight["ambient"] => ({ sky: rgb(sky), ground: rgb(ground), intensity });

/** `lights.json` eines Raums → Werte. Die Prüfung des Formats macht world/schema.ts. */
export function roomLight(room: string, { look, lights = {} }: { look?: Look; lights?: Readonly<Record<string, Light>> }): RoomLight {
  if (!look) throw new Error(`light.look-missing: world3d/${room}/lights.json hat keinen Abschnitt „look“`);
  const specs = Object.entries(lights).map(([name, { color, position, shadow, figures, ...rest }]) => {
    if (!position && !rest.node) throw new Error(`light.position-missing: Lampe „${name}“ in „${room}“ braucht „position“ oder „node“`);
    return { figures: figures === true, spec: { name, ...rest, position: position ?? [0, 0, 0], color: rgb(color), ...(shadow ? { shadow: true } : {}) } as LightSpec };
  }), { baked, picture, environment, shaft, dim } = look;
  if (dim && !(dim.by in lights)) throw new Error(`light.dim-unknown: „look.dim“ in „${room}“ nennt „${dim.by}“, diese Lampe gibt es nicht`);
  return {
    room, ambient: ambient(look.ambient), lights: specs.filter((s) => !s.figures).map((s) => s.spec), figures: specs.filter((s) => s.figures).map((s) => s.spec), environment, picture: { ...picture, haze: rgb(picture.haze) },
    ...(dim ? { dim } : {}),
    ...(shaft ? { shaft: { ...shaft, color: rgb(shaft.color) } } : {}),
    ...(baked ? { baked: { ...baked, ...(baked.ambient ? { ambient: ambient(baked.ambient) } : {}) } as NonNullable<RoomLight["baked"]> } : {}),
  };
}

/**
 * Stellt Lampen mit `node` an ihren Ort (raumlokal). Ohne eigenes Ziel zeigen sie nach unten. Fehlt der Knoten, weil es das
 * Asset noch nicht gibt, fällt die Lampe weg und steht in `missing`.
 */
export function placeLamps(values: RoomLight, at: (node: string) => V3 | undefined): { values: RoomLight; missing: string[] } {
  const missing: string[] = [], place = (specs: LightSpec[]) => specs.flatMap((s): LightSpec[] => {
    if (s.node === undefined) return [s];
    const position = at(s.node);
    if (!position) { missing.push(`${s.name} (${s.node})`); return []; }
    return [{ ...s, position, target: s.target ?? [position[0], position[1] - 1, position[2]] }];
  });
  return { values: { ...values, lights: place(values.lights), figures: place(values.figures) }, missing };
}
