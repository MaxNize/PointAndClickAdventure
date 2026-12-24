# Nur Geändertes neu rechnen

Was Bau und Prüfung auf deinem Rechner überspringen, und warum nichts Veraltetes durchkommt.

**Fingerabdruck:** Jedes Asset hat einen Fingerabdruck (`hashOf` in `tools/assets/build.mjs`): alle Dateien, die `index.ts` direkt oder über andere einbindet, jede Datei im eigenen Ordner außer Tests, die Fassungen der Pakete und das Bauprogramm. Er steht im Bericht neben der GLB. Passt er nicht mehr, wird neu gebaut. Eine Änderung an `kit/stores.ts` trifft so 2 Assets, an `kit/fittings.ts` 17. Was hinter `kit` selbst steckt (Formen, Malen, Verdeckung, Erweiterungen), trifft weiter alle.

**Dateien zur Laufzeit lesen:** Nenne die Datei als Text neben dem Code, `new URL("./daten.json", import.meta.url)`, oder leg sie in den Ordner des Assets. Setzt der Code den Namen zusammen, kennt ihn der Fingerabdruck nicht. Der Bau sieht deshalb zu, was er wirklich liest, und bricht ab, wenn etwas fehlt. Code, der überhaupt Dateien liest, steht außerdem in der Liste `READERS` in `tools/assets/build.test.mjs`.

**Gemeinsamer Vorrat:** Fertige GLB liegen zusätzlich im Cache-Ordner des Nutzers unter `engine3d-vorrat`. Baut ein Worktree einen Stand, holen ihn die anderen von dort („aus dem Vorrat“). `--force` baut trotzdem. Was 14 Tage niemand benutzt, löscht der Bau. In denselben Vorrat legt der Schritt `figuren` seine grünen Ergebnisse, samt Warnungen. Rote merkt er nie. ESLint und tsc haben ihren eigenen Zwischenspeicher je Worktree unter `node_modules/.cache/engine3d-check`.

| Umgebungsvariable | |
|---|---|
| `ENGINE3D_STORE=<ordner>` | Vorrat in einem anderen Ordner |
| `ENGINE3D_STORE=aus` | nichts merken: kein Vorrat, `figuren`, ESLint und tsc rechnen alles |
| `CI` gesetzt | wie `aus` |

**Grenze:** Pakete zählen mit Namen und Fassung. Wer in `node_modules` von Hand etwas ändert oder nur ein mittelbares Paket tauscht, schaltet den Vorrat so lange ab, sonst bekommen alle Worktrees diese GLB.

Zweifelst du an einem Ergebnis, ist `ENGINE3D_STORE=aus npm run check -- figuren` die Gegenprobe, für Assets `npm run assets -- <id> --force`.
