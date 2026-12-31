// Die Grenzen des Schritts „klang“ (FA-E-52): Mit normaler Lautstärke darf die Begrenzung nicht eingreifen, mit voller darf nichts übersteuern.
/** @typedef {import("../../src/features/sound/page/measure.ts").RoomLevel} RoomLevel */

/** Je Raum und Lautstärke die Mischung mit der höchsten Spitze. `rms` ist der höchste Mittelwert aller Mengen: Fast stumm ist ein Raum
 * erst, wenn man in keiner etwas hört, denn Stille in einem Stand kann gewollt sein. @param {RoomLevel[]} levels @returns {RoomLevel[]} */
export const loudest = (levels) => [...Map.groupBy(levels, ({ room, volume }) => `${room} ${volume}`).values()]
  .map((same) => ({ ...same.reduce((a, b) => (b.peak > a.peak ? b : a)), rms: Math.max(...same.map((l) => l.rms)), limited: Math.max(...same.map((l) => l.limited)) }));

/** @param {string} game @param {RoomLevel[]} levels aus `loudest` @returns {string[]} */
export function judge(game, levels) {
  if (!levels.length) return [`${game}: kein Raum mit Klängen gefunden`];
  return levels.flatMap(({ room, volume, peak, rms, limited, sounds }) => {
    const heard = `Zusammen klingen, das Lauteste zuerst: ${sounds.join(", ")}`;
    return [
      volume < 1 && limited > 0 && `${game}, ${room}: bei Lautstärke ${volume} übersteuert, Spitze ${peak.toFixed(2)}, erlaubt 0,70. „gain“ in ${room}/sounds.json senken. ${heard}`,
      peak > 0.98 && `${game}, ${room}: bei voller Lautstärke Spitze ${peak.toFixed(2)}, erlaubt 0,98. ${heard}`,
      rms < 0.003 && `${game}, ${room}: fast stumm, Mittelwert ${rms.toFixed(4)}`,
    ].filter(Boolean);
  });
}
