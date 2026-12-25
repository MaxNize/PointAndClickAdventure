// Dreiecksgrenze je Szene (FA-E-45). Die Zahlen stehen nur in sceneLimits.json: Verlangt die Messung auf dem Referenz-Laptop weniger, ändern sie sich dort.
import LIMITS from "./sceneLimits.json" with { type: "json" };

export { LIMITS };
/** @typedef {{ room: string, state: string, view: string, total: number, figures: number, shadows: number, items: { name: string, triangles: number }[] }} Sight ein Blick */

const count = (n) => Math.round(n).toLocaleString("de-DE"), millions = (n) => `${(n / 1e6).toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Mio.`;
/** Der Blick mit den meisten Dreiecken je Raum. @param {Sight[]} sights */
export function worstPerRoom(sights) {
  const worst = new Map();
  for (const s of sights) if (s.total > (worst.get(s.room)?.total ?? -1)) worst.set(s.room, s);
  return [...worst.values()];
}

const biggest = ({ items }) => items.slice(0, 5).map(({ name, triangles }) => `${name} ${count(triangles)}`).join(", ");

/** Je Raum zählt nur der schlimmste Blick, sonst stünde derselbe Fund bei jeder Kamera. @param {Sight[]} sights */
export function judge(game, sights, limits = LIMITS) {
  const errors = [], hints = [];
  for (const s of worstPerRoom(sights)) {
    const where = `${game}, ${s.room}, ${s.view}, ${s.state}`;
    if (s.total > limits.error) errors.push(`${where}: ${count(s.total)} Dreiecke im Blickfeld, erlaubt sind ${count(limits.error)}. Am meisten: ${biggest(s)} (room3d.triangles)`);
    else if (s.total > limits.hint) hints.push(`${where}: ${count(s.total)} Dreiecke, ab ${count(limits.hint)} wird es eng. Am meisten: ${biggest(s)}`);
  }
  return { errors, hints };
}

/** Eine Zeile je Raum: gezählt, darin Figuren, dazu Schatten und die Zahl mit feinen Figuren */
export const summary = (s, fine) => `${s.room} ${millions(s.total)} (Figuren ${millions(s.figures)}, Schatten zusätzlich ${millions(s.shadows)}${fine === undefined ? "" : `, mit feinen Figuren ${millions(fine)}`})`;
