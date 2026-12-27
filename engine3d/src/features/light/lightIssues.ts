// Funde an den Lampen eines Raums für `npm run check` (Schritt room3d): falsche Verweise, volle Plätze, fehlendes Hauptlicht und
// Lampen, die das Spiel nie liest. Geprüft wird genau die Auswahl, die auch das Spiel nimmt (rooms.ts). Die Texte aus values.ts,
// shared.ts und seats.ts beginnen mit ihrem Code, hier wird daraus ein Fund mit Datei.
import { suggest, type Issue } from "../../world/issues.ts";
import type { ComposedRoom } from "../../world/room3d.ts";
import type { AssetNodes } from "../../world/roomChecks.ts";
import { FLASHING, ownLamps } from "./rooms.ts";
import { checkSeats } from "./seats.ts";
import { carriedOf, glassNodeOf, readLight } from "./shared.ts";
import type { RoomLight } from "./values.ts";

/** Lampen außerhalb von `lights.json`, die auch kein Effekt als Blitz nimmt: Im Spiel fehlen sie. */
function strayLamps(own: string, { room, origins }: ComposedRoom, known: object): Issue[] {
  return Object.keys(room.lights).filter((name) => !Object.hasOwn(known, name) && !FLASHING.has(room.emitters[name]?.effect as never)).map((name) => ({
    level: "error", code: "light.file-wrong", file: origins.get(`lights.${name}`) ?? own, path: `lights.${name}`,
    message: `Lampen des Raums stehen in ${own}, diese hier bliebe im Spiel aus. In anderen Dateien nur der Blitz eines gleichnamigen Effekts (${[...FLASHING].join(", ")})`,
  }));
}

/** Eine getragene Lampe braucht ihre Übergabe. Hauptlicht kann sie nicht sein: Das gibt dem Raum Lichtbahn und Schatten, auch wenn niemand etwas trägt. */
function carriedLamps({ lights }: RoomLight, { room: { gives } }: ComposedRoom): string[] {
  const names = Object.keys(gives), lost = lights.filter((l) => carriedOf(l) !== undefined && !names.includes(carriedOf(l)!.give));
  const out = lost.map((l) => `light.carried-unknown: Lampe „${l.name}“ hängt an der Übergabe „${carriedOf(l)!.give}“, die steht nicht unter „gives“ in szenen.json. ${suggest(carriedOf(l)!.give, names)}`), main = lights.find((l) => l.shadow);
  if (main && carriedOf(main) !== undefined) out.push(`light.shadow-missing: Die erste Lampe mit „shadow“ ist das Hauptlicht, „${main.name}“ wird aber getragen. Das Hauptlicht des Raums gehört davor`);
  return out;
}

/** Buntes Glas färbt nur das Hauptlicht, und das muss ein Kegel sein: Eine Sonne steht für diese Rechnung zu nah am Raum (render/glassLight.ts). */
function misplacedGlass({ lights, figures }: RoomLight): string[] {
  const main = lights.find((l) => l.shadow);
  return [...lights, ...figures].filter((l) => glassNodeOf(l) !== undefined && !(l === main && l.type === "spot"))
    .map((l) => `light.glass-unseated: Lampe „${l.name}“ hat „glass“, das gibt es nur am Hauptlicht (der ersten Lampe mit „shadow“), und nur als „spot“`);
}
/** Der Knoten mit dem Farbbild steht in einem Asset des Raums. Fehlen noch gebaute Assets, kann er noch kommen. */
function lostGlass(file: string, { lights }: RoomLight, { room: { assets } }: ComposedRoom, nodes: AssetNodes): Issue[] {
  const ready = assets.filter(({ id }) => nodes.has(id)), built = ready.flatMap(({ id }) => nodes.get(id)!), pending = ready.length < assets.length;
  if (!ready.length) return [];
  return lights.flatMap((l) => {
    const node = glassNodeOf(l);
    return node === undefined || built.includes(node) ? [] : [{ level: pending ? "open" : "error", code: "light.glass-unknown", file, path: `lights.${l.name}.glass`,
      message: `Knoten „${node}“ mit dem Bild der Scheibe ist in keinem gebauten Asset des Raums, das Licht bliebe ungefärbt. ${suggest(node, built.filter((n) => n.startsWith("anchor:")))}` }];
  });
}

/** `nodes`: Knoten je gebautem Asset aus den Asset-Berichten */
export function lightIssues(id: string, composed: ComposedRoom, nodes: AssetNodes = new Map()): Issue[] {
  const file = `world3d/${id}/lights.json`, { look } = composed.room, lights = ownLamps(id, composed), stray = strayLamps(file, composed, lights);
  const issue = (text: string): Issue => {
    const [, code, message] = /^(light\.[a-z-]+): ([^]+)$/.exec(text) ?? [];
    if (!code || !message) throw new Error(text);
    return { level: "error", code, file, message };
  };
  try {
    const values = readLight(id, { look, lights });
    // mainLight.ts nimmt die erste Lampe mit Schatten und bricht ohne sie den Start ab.
    const main = values.lights.some((l) => l.shadow) ? [] : [issue(`light.shadow-missing: „${id}“ hat ein „look“, aber keine Lampe mit „shadow“ (ohne „figures“). Die erste solche ist das Hauptlicht, ohne es startet das Spiel nicht`)];
    return [...stray, ...main, ...[...carriedLamps(values, composed), ...misplacedGlass(values), ...checkSeats(values)].map(issue), ...lostGlass(file, values, composed, nodes)];
  } catch (e) { return [...stray, issue((e as Error).message)]; }
}
