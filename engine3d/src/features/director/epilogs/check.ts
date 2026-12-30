// Prüft `epilogs` in szenen.json (FA-E-79): Passen Epilog, Figuren, Umrisse, Höhen und Ansicht zusammen? Regeln: docs/vertrag/schattenbild.md.
import type { ContentIndex } from "@engine/core/content/load.ts";
import type { Epilog } from "@engine/core/schema/index.ts";
import type { EpilogLook } from "../../../world/epilogSchema.ts";
import { suggest, type Issue } from "../../../world/issues.ts";
import type { ComposedRoom } from "../../../world/room3d.ts";
import { lookIssues, pathIssues, type Found } from "./checkPictures.ts";

function figureIssues({ pictures }: Epilog, { figures, shapes, size: [, high] }: EpilogLook): Found[] {
  const wants = [...new Set(Object.values(pictures).flatMap((p) => p.figures.map((f) => f.figure)))], has = Object.keys(figures);
  return [
    ...wants.filter((id) => !has.includes(id)).map((id) => ({ path: ".figures", message: `Figur „${id}“ fehlt` })),
    ...has.filter((id) => !wants.includes(id)).map((id) => ({ path: `.figures.${id}`, message: `diese Figur kommt in keinem Bild vor. ${suggest(id, wants)}` })),
    ...Object.entries(figures).filter(([, f]) => !Object.hasOwn(shapes, f.shape)).map(([id, f]) => ({ path: `.figures.${id}.shape`, message: `Umriss „${f.shape}“ gibt es nicht. ${suggest(f.shape, Object.keys(shapes))}` })),
    ...Object.entries(figures).filter(([, f]) => f.height >= high).map(([id, f]) => ({ path: `.figures.${id}.height`, message: `${f.height} m passt nicht auf eine Fläche von ${high} m Höhe` })),
  ];
}

export function checkEpilogs({ room, origins }: ComposedRoom, { epilogs }: Pick<ContentIndex, "epilogs">): Issue[] {
  return Object.entries(room.epilogs).flatMap(([name, look]) => {
    const def = epilogs.get(name)?.def, found: Found[] = def ? [...figureIssues(def, look), ...pathIssues(look), ...lookIssues(def, look)] : [{ path: "", message: `Epilog „${name}“ gibt es nicht. ${suggest(name, [...epilogs.keys()])}` }];
    if (!room.cameras[look.camera]) found.push({ path: ".camera", message: `Ansicht „${look.camera}“ gibt es nicht. ${suggest(look.camera, Object.keys(room.cameras))}` });
    return found.map(({ path, message }): Issue => ({ level: "error", code: "room3d.epilog-look", file: origins.get(`epilogs.${name}`) ?? `world3d/${room.id}/szenen.json`, path: `epilogs.${name}${path}`, message }));
  });
}
