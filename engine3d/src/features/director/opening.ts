// Eröffnung des gewählten Spiels (`@game`, world/gameExtras.ts). Ohne Titel (Bilder, Tests, fester Startraum) tritt niemand
// ein, dann entfällt sie. Bringt ein Spiel keine eigene mit, schwingen nur die Türen des Titels auf.
import { readGameOptions } from "../../app/options.ts";
import { titleGate } from "../../ui/title/gate.ts";
import type { CreateOpening, Opening } from "../../world/gameExtras.ts";
import { ownSeats } from "./desk.ts";
import { guardOpening } from "./openingGuard.ts";

const NONE: Opening = { update() {}, dispose() {} }, DOORS: Opening = { ...NONE, keepsUi: true, moving: false };
const titled = () => typeof document !== "undefined" && readGameOptions(location.search).title;

export function startOpening(create: CreateOpening | undefined, ...[ctx, desk, home]: Parameters<CreateOpening>): Opening {
  if (!titled()) return NONE;
  const seats = ownSeats(desk, home);
  return guardOpening(create?.(ctx, seats.desk, home) ?? DOORS, { gate: titleGate, host: ctx.host, seats });
}
