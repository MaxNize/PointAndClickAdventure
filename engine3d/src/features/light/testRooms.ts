// Nur für Tests in Node: die Lichtwerte der Demoräume.
import "../../world/testWorld.ts"; // setzt die Räume mit Licht
import { litRooms } from "./rooms.ts";

export const ROOMS = litRooms();
export const WERKSTATT = ROOMS.find((r) => r.room === "werkstatt")!;
