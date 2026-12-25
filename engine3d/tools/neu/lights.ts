// Lichtvorlage „Dämmerlicht“ für einen neuen Raum: Hauptquelle hinten, violettes Grundlicht, zwei Säume für Figuren.
// Maße in Metern. Anpassen: docs/licht-und-bild.md.

const round = (n: number) => Math.round(n * 100) / 100;

export function duskLights(width: number, depth: number, height: number): unknown {
  // Unter hohen Decken hängt die Quelle tiefer, sonst trifft sie den Boden nur noch schwach.
  const top = Math.min(height - 0.3, 4), aim = [round(width * 0.45), 0, round(depth * 0.55)], far = Math.hypot(width, depth, top), body = [round(width / 2), 1.1, round(depth * 0.45)];
  const glow = (x: number, color: string, intensity: number) => ({ type: "point", position: [round(x), round(Math.min(1.9, height - 0.6)), 0.9], color, intensity, range: round(Math.max(5, width * 0.6)), decay: 1.5, bake: "full", bakedOnly: true, radius: 0.5 });
  return {
    schemaVersion: 1,
    look: {
      ambient: { sky: "#94809c", ground: "#5e4a78", intensity: 0.9 },
      baked: { ambient: { sky: "#7a62b8", ground: "#5a48b8", intensity: 1.5 }, bounceGain: 1.5 },
      environment: { from: [round(width / 2), 1.6, round(depth / 2)], intensity: 0.5 },
      picture: { exposure: 1, bloom: 0.24, godrays: 0, haze: "#ff8c4e", vignette: 0.4, occlusion: 0.9 },
    },
    lights: {
      hauptlicht: { type: "spot", position: [round(width * 0.7), round(top), 0.5], target: aim, color: "#ffb468", intensity: Math.round(12 * top * top), range: round(far * 1.5), shadow: "static" },
      // Damit die Rückwand nicht das Licht schluckt: zwei weiche Scheine, ganz gebacken, sie kosten im Spiel nichts.
      "schein-warm": glow(width * 0.8, "#ffa860", 2.5), "schein-violett": glow(width * 0.2, "#7a68f0", 2),
      "saum-warm": { type: "sun", position: [round(width * 1.3), round(top + 1), -4], target: body, color: "#ff9a58", intensity: 6, figures: true },
      "saum-violett": { type: "sun", position: [round(-width * 0.5), round(top), -2], target: body, color: "#9a80d0", intensity: 1.8, figures: true },
    },
  };
}
