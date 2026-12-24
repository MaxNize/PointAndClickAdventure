// Licht der Werkstatt als festes Atelierlicht für Betrachter und Stilproben, egal welches Spiel gewählt ist.
import { readLight } from "../features/light/shared.ts";
import werkstatt from "../../world3d/werkstatt/lights.json" with { type: "json" };

export const WERKSTATT = readLight("werkstatt", werkstatt as unknown as Parameters<typeof readLight>[1]);
