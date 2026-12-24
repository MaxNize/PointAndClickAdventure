# Herkunft von `vita-v4.glb`

- **Vita, Fassung V4**, von Benedict, dem Autor der Figur. Unveränderte Datei, nur umbenannt.
- SHA-256 `71047fbb84774ec1629c29a1d2bc2a31a206413bc5b1579ca33ec923186a046b`, 9.857.372 Bytes. `source.ts` prüft die Summe, eine andere Datei bricht den Bau ab (`vita.source-changed`).
- 264.970 Dreiecke, 31 Teile, 87 Gelenke, Clips `kolben`, `idle`, `walk`, `talk`, `jubeln`, `winken`, `reach`. Skelett und Grundform stammen aus unserem Figurenbaukasten, Gesicht, Hände, Hüfte und Bewegungen von Benedict.
- Die Datei bleibt, wie sie ist. Anpassungen für die Demo stehen im Code daneben.
- **Neue Fassung einspielen:** Datei ersetzen, Summe in `source.ts` ändern, `node tools/vita/hidden.mjs` (rund zwei Minuten), `npm run assets -- vita`, dann die Tests in `vita.test.ts` und `clips.test.ts`.
- **Danach die Bewegungen ansehen:** `clips.ts` und `gait.ts` bauen auf den Clips dieser Fassung auf. `gait.ts` rechnet den Gang neu, stimmt aber nur, solange der Fuß zu denselben Zeiten steht (`TIMING`). Rutscht der Gang der neuen Datei schon unter 1 cm, entfällt `gait.ts`. Bringt sie ein eigenes `klatschen`, ein `reach` mit `hand_l` oder einen waagerechten Trank im Stand mit, entfallen unsere. Zum Schluss `npm run check -- figuren` und je Clip ein Blatt mit acht Augenblicken (`docs/figuren-bauen.md`, „Clips“).
