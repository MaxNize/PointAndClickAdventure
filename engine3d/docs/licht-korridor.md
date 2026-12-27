# Licht im Korridor

Der Korridor kommt im Prolog und in Kapitel 1 vor, jedes Mal in der [Farbwelt](vertrag/farbwelten.md) seines Kapitels. Er ist einmal gebacken, in den blassen Farben von `vorlage`. Im Prolog fällt die Sonne tiefrot durch die Fenster und die Schatten sind schwarzviolett, in Kapitel 1 ist beides Silber und Blauviolett. Helligkeit, Flecken und Kontrast sind in beiden dieselben.

- **Schichten nach Rolle:** Der Tag liegt in `tag-sonne`, `tag-himmel` und `tag-glas`, der Abend in `abend`, die Kerzen in `kerzen` und `kerzen-hoch`. Lampen ohne Schicht sind Grundlicht und haben die Rolle `schatten`. `tag-glas` trägt die Farbflecken des Buntglases: Sie behalten ihre Farbe und werden nur schwächer. Nur der `splitterschein` hat keine Rolle.
- **Die Aussicht ist je Farbwelt gemalt,** nicht umgefärbt (`Hour` in `aussicht-korridor/brush.ts`): `glut` und `abend` im Prolog, `silber` und `silbernacht` in Kapitel 1, `tag` gehört dem Lehrsaal. Wolken der `glut` sind dunkelviolett, nicht schwarz: Schwarz über Orange wird an den weichen Rändern braun. Aus demselben Grund ist ihr Dunst karminrot.
- **Eine Änderung an `sky.ts`, `land.ts` oder `brush.ts` trifft auch den Lehrsaal.** Bleibt dessen GLB nicht bytegleich, braucht er neues Licht. Deshalb fasst erst `aussicht-korridor/index.ts` gleiche Ecken zusammen, das spart mehr als die halbe Datei.
- **Das Zeichen im Glas** ist ebenfalls je Farbwelt gemalt (`BEHIND` in `fenster-hoch-1/panes.ts`).
