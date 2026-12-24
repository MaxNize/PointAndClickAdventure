/**
 * Läuft in der Seite. Meldet ein einfarbiges Bild: Das passiert bei verlorenem Gerät oder leerer Szene ohne jede
 * Konsolenmeldung. Verkleinert auf 64 × 36 und vergleicht die Helligkeiten.
 */
export async function blankReason(base64) {
  const image = new Image();
  image.src = `data:image/png;base64,${base64}`;
  await image.decode();
  const canvas = Object.assign(document.createElement("canvas"), { width: 64, height: 36 });
  const context = canvas.getContext("2d");
  context.drawImage(image, 0, 0, 64, 36);
  const { data } = context.getImageData(0, 0, 64, 36);
  let min = 255, max = 0;
  for (let i = 0; i < data.length; i += 4) {
    const value = (data[i] + data[i + 1] + data[i + 2]) / 3;
    min = Math.min(min, value);
    max = Math.max(max, value);
  }
  return max - min < 6 ? `Bild ist einfarbig (Helligkeit ${min.toFixed(0)} bis ${max.toFixed(0)})` : null;
}
