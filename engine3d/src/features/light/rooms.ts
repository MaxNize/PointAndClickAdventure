// Räume mit eigenen Lichtwerten, als reine Daten: Der Rechenschritt in tools/licht liest dieselbe Liste in Node.
import type { Light, Look } from "../../world/schema.ts";
import buehne from "../../../world3d/buehne/lights.json" with { type: "json" };
import foyer from "../../../world3d/foyer/lights.json" with { type: "json" };
import galerie from "../../../world3d/galerie/lights.json" with { type: "json" };
import maschinenraum from "../../../world3d/maschinenraum/lights.json" with { type: "json" };
import werkstatt from "../../../world3d/werkstatt/lights.json" with { type: "json" };
import { readLight } from "./shared.ts";
import type { RoomLight } from "./values.ts";

/** JSON kennt keine festen Längen und Wörter, das Format prüft world/schema.ts beim Laden der Welt. */
const read = (room: string, json: unknown) => readLight(room, json as { look?: Look; lights?: Record<string, Light> });

export const WERKSTATT = read("werkstatt", werkstatt);
/** Räume ohne Eintrag haben das Graukastenlicht und noch kein Hauptlicht. */
export const ROOMS: readonly RoomLight[] = [WERKSTATT, read("foyer", foyer), read("galerie", galerie), read("buehne", buehne), read("maschinenraum", maschinenraum)];
