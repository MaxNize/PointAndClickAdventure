# Gelieferte Figur übernehmen

Der Regelfall für neue Figuren: Eine Figur kommt fertig als Ordner oder ZIP mit `<id>.glb`, `figur.json`, `materialien.json` und `steckbrief.json`. Eine [feine Fassung](#zwei-fassungen) `<id>-fein.glb` ist freiwillig.

```
npm run figur -- <ordner|zip> [id …] [--alle] [--nur-pruefen] [--bericht] [--ohne-fein]
npm run check -- assets figuren
npm run shot -- --scene viewer --query "scene=figur&figur=<id>" --view all --size 760x1280
```

Der Befehl liest die Lieferung nur und darf beliebig oft laufen. Je Figur sagt er „neu“, „gleich“ oder „geändert“, bei „geändert“ auch, was, und wie viele [Dreiecke](vertrag/figur.md#dreiecke-und-rolle) sie hat und haben darf. Der letzte Befehl zeigt die Lieferung neben unserer Fassung, farbig und dunkel in drei Stufen, im Licht der Werkstatt.

| Entsteht | |
|---|---|
| `assets-src/<id>/quelle/` | die übernommenen Dateien, dazu `HERKUNFT.md` mit Datum und Summen. Passt eine Datei nicht zur Summe, bricht der Bau ab. Was du in `HERKUNFT.md` ergänzt, etwa wer die Figur gemacht hat, bleibt bei neuen Lieferungen stehen, auch die Zeilenenden. Brach ein Lauf ab, bevor die Summen dastanden, bringt der nächste mit derselben Lieferung sie in Ordnung |
| `assets-src/<id>/index.ts` | eine Zeile. Steht schon eine da, bleibt sie, auch mit `extend` |
| `assets-src/<id>-fein/index.ts` | nur mit feiner Fassung: eine Zeile, die sie aus derselben `quelle/` baut, mit demselben `extend`. Die schreibt jeder Lauf |
| `assets-src/<id>/inhalt/` | `character.json` und `animations.json` für den Kern: Größe, Tempo aus `stride`, Länge der Clips aus der GLB. Das ist die Quelle, das Spiel bekommt eine geprüfte Kopie. Jeder Lauf schreibt sie neu und nennt, was er überschreibt. Änderungen gehören in `anpassung.json` |
| `world3d/figuren/<id>.json`, bei einer Figur nur für Kapitel 1 `kapitel1/world3d/figuren/<id>.json` | Angaben für die Laufzeit. Der Lauf nennt den Ort ([Regel](vertrag/schicht.md#figuren-nur-für-das-kapitel)). `soul` ist die Leuchtfarbe, `maxWidth` ist nachgemessen |

**Ersetzt die Lieferung einen Platzhalter in Kapitel 1:**

1. Lösch `assets-src/<id>/`, sonst gilt der Platzhalter als eigenes Asset (`figure.own-asset`). `kapitel1/world3d/figuren/<id>.json` bleibt liegen: Daran erkennt der Lauf den Ort, und `met`, `known`, `souls`, `keep` und `role` bleiben darin stehen. Maße, Ketten, Kapseln und `soul` kommen aus der Lieferung.
2. Schreib Name, Ersatznamen (`unknown`) und Textfarbe aus `kapitel1/content/characters/<id>/character.json` nach `assets-src/<id>/anpassung.json` unter `character`. Der letzte Schritt überschreibt die Datei im Inhalt.
3. `npm run figur -- <ordner|zip> <id>`, dann `npm run spiel:figuren -- kapitel1 <id>`.

**Von Hand ändern:** `world3d/figuren/<id>.json` darf man bearbeiten. Eine neue Lieferung lässt stehen, was dort anders ist als in der alten, und nennt es. Streicht sie ein Feld, entfällt es, außer du hast es geändert. Fehlt `quelle/`, ist Handarbeit nicht zu erkennen: Der Lauf überschreibt sie und nennt jede Angabe. `met` und `known` setzt der Inhalt. `reach` aus `anpassung.json` geht dort vor.

**Name, Ersatzname für Fremde (`unknown`), Textfarbe und Schleife** eines Clips stehen in `assets-src/<id>/anpassung.json` unter `character`, Felder im [Vertrag](vertrag/figur.md#anpassungen-von-hand):

```json
{ "schemaVersion": 1, "character": { "name": "Prüferin", "textColor": "#ffffff", "loop": { "benoten": true }, "why": "Begründung" } }
```

`loop` wirkt bisher nur auf die Daten des Kerns: In 3D läuft eine Geste immer einmal, egal was dort steht.

**Nach jeder Änderung an `anpassung.json`** den Import noch einmal laufen lassen, die Lieferung braucht es dafür nicht: `npm run figur -- assets-src/<id>`. Vergisst du es bei `character` oder `reach`, wird `check` rot (`figure.import-stale`). Hat ein Spiel die Figur schon, danach `npm run spiel:figuren -- <spiel> <id>`.

Rollen einzelner Teile stehen in `assets-src/<id>/anpassung.json`:

```json
{ "schemaVersion": 1, "reach": "l", "parts": { "guertel_": { "material": "figur-leder", "dark": "figur-hell", "separate": true, "why": "Begründung" } } }
```

**Andere Leuchtfarbe als in der Lieferung:** Drei Stellen gehören zusammen: `character.textColor`, `soul` in `world3d/figuren/<id>.json` und je leuchtendem Teil (`game: "leuchten"` in `materialien.json`) `dark: "leuchten-<farbe>"`. Ein Teil mit `only` braucht dieselbe Angabe auch als `material`. Bei Teilen gehen nur Farben der Palette (`GLOW_COLORS` in `src/materials/names.ts`), kein `#rrggbb`. Die farbige Fassung behält die Farben der Lieferung. Beispiel: `cognitio-gutta-professor`.

Dort stehen auch Eingriffe in die Bewegung, jeder mit `why`:

```json
{ "schemaVersion": 1, "gait": { "timing": { "release": 0.56 }, "accept": 0.02, "why": "…" }, "props": { "prop_r": { "max": 0.07, "why": "…" } } }
```

- **`gait.timing`** setzt einzelne Zeiten des Gangs von Hand (`gait.ts`), den Rest sucht der Import. **`accept`** nimmt hin, dass der Fuß so viele Meter rutscht, und macht aus dem Fehler eine Warnung, höchstens 0,05. Nur eintragen, wenn keine Korrektur gelingt.
- **`props`** schiebt einen Stiel, der im Boden steckt, je Clip entlang seiner Achse durch die Faust nach oben, höchstens `max` Meter. Domus Lignum trägt seinen Besen so 4 bis 6 cm höher.

`separate` lässt ein Teil ein Netz für sich, wie das `material` der `unbekannte-person`: Es trägt später die Farbe der Person.

**Was der Import tut** (`assets-src/kit/import/`): Punkte, Normalen, Gewichte und Clips bleiben, wie sie sind. Ausnahmen sind die Beine im Gang und Requisiten aus `anpassung.json`.

- **Rollen** (`roles.ts`): Das Material folgt aus Name und Angaben, die erste passende Zeile in `RULES` gilt. `game` wird die dunkle Fassung, ohne `game` ist ein Teil dunkel unsichtbar, mit `only` nur dunkel zu sehen. Leuchtendes trägt dunkel `leuchten-figur`, ein Programm für alle Figuren, seine Farbe steht als `extras.color` am Netz.
- **Netze:** Teile mit gleichem Material, gleicher dunkler Fassung, Leuchtfarbe und -stärke, gleichem Schatten und gleichem `eigen` (`extras.own`) werden ein Netz. Bisher sind es 5 bis 17. Am Namen des Netzes hängen die `tones` in `world3d/figurenlook/stufen.json`.
- **UV in Metern** (`uv.ts`, `hairUv.ts`), weil die Lieferung keine hat: Stoff und Leder je Dreieck aus der passenden Ebene, Haar entlang der Strähne.
- **Verdeckung** in A von `COLOR_0`, gegen das ganze Modell. Züge im Gesicht, Leuchtendes und Glas bleiben frei.
- **Gang** (`gait.ts`, `gaitSearch.ts`): In jeder Lieferung bleibt die Schuhspitze beim Abstoßen am Boden, während der Fuß schon nach vorn zieht. Der Import setzt sie fest, bis der Fuß sich löst, und sucht die Zeiten dafür: höchstens 8 mm Rutschen, höchstens 15 mm Verschiebung, davon die kleinste Änderung. Nur Oberschenkel, Unterschenkel und Fuß drehen sich anders. Findet er nichts, bleibt der gelieferte Gang.
- **Anker** für Hände, Blick und Sprechblase aus den Gelenken.
- **Feine Fassung** (`fine.ts`): Aus `<id>-fein.glb` kommen nur die Teile. Skelett, Clips, Gang und angehobene Requisiten sind die der normalen. Clips in der feinen Datei liest er nicht, sie dürfen fehlen. Die Reihenfolge der Gelenke und Materialien ist frei. Fehlt ein Gelenk oder Material oder liegt eins woanders, bricht er ab (`figure.fine-mismatch`).

| Code | Bedeutung |
|---|---|
| `figure.source-missing`, `figure.source-invalid` | Datei fehlt, darunter eine feine Fassung, die das Projekt schon hat, liegt in der ZIP-Datei zweimal, ihr Inhalt passt nicht zum Schema, oder die GLB verweist auf andere Dateien statt alles einzubetten. Auch, wenn in `HERKUNFT.md` Datum oder Summen fehlen, eine Datei dort zweimal steht oder die `id` auf `-fein` endet |
| `figure.source-changed` | Datei in `quelle/` anders als in `HERKUNFT.md`. Der Import aus dem Projekt (`npm run figur -- assets-src/<id>`) bricht dann auch ab, denn ob die Datei stimmt, weiß nur die Lieferung. Mit ihr noch einmal übernehmen |
| `figure.own-asset` | `assets-src/<id>` ist ein eigenes Asset, etwa `vita`. Der Import überschreibt es nicht, mit `--alle` übergeht er es. Dasselbe gilt für ein selbst gebautes `<id>-fein` |
| `figure.fine-mismatch` | Die feine Fassung passt nicht zur normalen. Geschrieben ist dann nichts |
| `figure.fine-missing` | Hinweis, keine Warnung: Es gibt nur die normale Fassung |
| `figure.triangles` | Eine Fassung hat mehr Dreiecke, als ihre Rolle erlaubt. Übernommen wird sie, `check` ist damit rot |
| `figure.role-unknown` | GLB und `materialien.json` nennen verschiedene Materialien, oder Leuchtendes hat keine Farbe |
| `figure.part-twice` | ein Material an zwei Netzen |
| `figure.skin-mismatch` | Gelenk fehlt, ist verschieden gebunden, oder die Ruhehaltung ist nicht die Bindehaltung |
| `figure.override-unused` | `anpassung.json` nennt ein Teil oder einen Clip, den es nicht gibt, oder nimmt Stoff oder Rutschen hin, wo nichts zu tief liegt oder rutscht |
| `figure.clip-missing`, `figure.clip-length` | Der GLB fehlt ein Clip aus dem Steckbrief, oder er ist anders lang (Warnung) |
| `figure.clip-twice` | `clips` in den Angaben nennt einen Clip, der schon in `animations.json` steht |
| `figure.clip-times` | Warnung: Die Zeiten einer Spur springen zurück. Gehört in der Lieferung behoben |
| `figure.import-stale` | `inhalt/` oder `reach` passt nicht zu Quelle und `anpassung.json`: von Hand geändert, oder der Import lief danach nicht. Auch, wenn die Zeile der feinen Fassung fehlt oder ein anderes `extend` nennt |
| `figure.cloth-accept`, `figure.gait-accept` | `cloth` nimmt mehr als 2,5 cm hin, `gait.accept` mehr als 5 cm |
| `figure.anchor-missing`, `figure.meshes` | Prüfung des Ergebnisses: Anker fehlt, mehr als 20 Netze |
| `figure.prop-sink` | Warnung der Prüfung: Ein Teil, meist eine Requisite, steckt in einem Clip über 1 cm im Boden |
| `figure.gait-slip` | Warnung beim Import: Der Fuß rutscht über 1 cm, und keine Korrektur gelang. `check` wird damit rot, bis `accept` es hinnimmt |
| `figure.extend-lost` | Eigene Clips und Teile (`extend`) haben etwas aus der Lieferung entfernt, getauscht oder ihm denselben Namen gegeben |
| `figure.gait-walk`, `figure.gait-sole` | `walk` ohne `extras.stride`, oder kein Punkt eines Fußes am Boden |
| `figure.gait-reach` | Der korrigierte Gang verlangt mehr, als das Bein lang ist |
| `figure.prop-lift` | Eine Requisite müsste höher als `max`, oder sie liegt schräg oder dreht sich in der Hand |
| `figure.cloth` | Bein, Arm oder Zopf liegt tiefer als erlaubt auf der falschen Seite des Stoffs |
| `figure.hand-busy` | Hinweis beim Import: In der Greifhand steckt eine Requisite. `reach` nur umstellen, wenn auch der Clip die andere Hand vorstreckt |

**Stoff und Zöpfe** (`tools/check/cloth.ts`): `check` spielt jeden Clip mit Schwungketten ab, `idle` und `walk` auch mit schneller Wendung, und misst, wie tief Beine durch Rock, Mantel, Schürze oder Umhang treten, Arme im Stoff stecken und Zöpfe im Rumpf. Wie eine Kette geprüft wird und wie viel erlaubt ist, steht in `clothRules.json` (1 cm, beim offenen Mantelschoß 2,5 cm für das Bein). Eine Kette ohne Eintrag bricht ab (`figure.cloth-rule`). Was zu tief liegt, stellt man zuerst in `world3d/figuren/<id>.json` ein (Kapseln, `only` gilt für eine Kette). Geht es nicht, nimmt `"cloth": [{ "chain": "rock", "what": "over", "clip": "bruder-frage", "accept": 0.02, "why": "…" }]` in `anpassung.json` es hin. Einzeln: `node --import ./tools/lib/alias.mjs tools/check/cloth.ts <id> [clip]`.

## Zwei Fassungen

**Eine genügt.** Sie steht dann im Spiel in beiden Einstellungen, und der Lauf sagt das nur (`figure.fine-missing`). Liegt `<id>-fein.glb` daneben, übernimmt er beide und vergleicht sie vorher. Passen sie nicht zusammen, schreibt er nichts und sagt, woran es liegt (`figure.fine-mismatch`). Was gleich sein muss, steht im [Vertrag](vertrag/figur.md#normale-und-feine-fassung). Bewegungen braucht nur die normale.

**Ist nur `<id>.glb` neu** und die feine dieselbe wie beim letzten Mal, übernimmt der Lauf beide, solange sie zusammenpassen, und weist darauf hin: Wer mit feinen Modellen spielt (Ultra), sieht weiter die alte Figur. Meist gehört dann auch die feine neu exportiert.

**Fehlt die feine in einer neuen Lieferung**, hält der Lauf an und ändert nichts, denn die alte feine passt vielleicht nicht mehr zur neuen normalen. Entweder kommt die Datei dazu, oder die feine Fassung soll weg:

```
npm run figur -- <ordner|zip> <id> --ohne-fein
```

Das übernimmt die Figur ohne feine Fassung, auch wenn eine dabei ist. Aus dem Projekt gehen dann zuerst GLB und Bericht in `assets-out/`, dann der Ordner `assets-src/<id>-fein/` und ihre Datei in `quelle/`. Bricht es dazwischen ab, denselben Befehl noch einmal starten. Eine feine GLB ohne Quelle nimmt das Spiel nicht. Es gilt immer nur für eine einzelne Figur. Hat jemand in `<id>-fein/` selbst gebaut, bleibt der Ordner, und der Lauf bricht ab (`figure.own-asset`).

**Der Figurenraum** zeigt beide und schaltet zwischen ihnen um. Er sagt dasselbe wie der Lauf, mit zwei Unterschieden: Liegt es an der feinen Fassung, steht die normale trotzdem da, und fehlt eine, die das Projekt hat, ist das rot, aber nichts wird entfernt. Was für beide Fassungen gleich lautet, etwa zu den gemeinsamen Bewegungen, zeigt er einmal. Hinweise (`hints` in `inspect.ts`) stehen unter den Meldungen und ändern die Ampel nicht.

## Eigene Clips und Teile

Braucht das Spiel eine Bewegung oder ein Werkzeug, das nicht geliefert wurde, kommt es im Bau dazu. `quelle/` bleibt unberührt, eine neue Lieferung läuft weiter mit `npm run figur`:

```ts
export default await importedFigure("domus-lignum-hausmeister", { extend: withMop });
```

- `extend` bekommt die Figur nach Gang und angehobenen Requisiten und gibt sie mit weiteren Gelenken, Teilen, Clips und Ankern zurück (`kit/import/extend.ts`). Neue Teile brauchen Angaben wie in `materialien.json`. Fehlt danach etwas aus der Lieferung oder ist es anders, bricht der Bau ab (`figure.extend-lost`). Darf sich eine gelieferte Spur ändern, nennt `extend` sie unter `moves`.
- **`npm run figur` und der Figurenraum** planen eine neue Lieferung mit `extend`. Fehlt ihr etwas, das die eigenen Bewegungen brauchen, fällt es vor dem Schreiben auf. Dafür braucht `index.ts` genau diese Form: `import { withMop } from "./mopp.ts";` und die Zeile oben. Alles andere gilt als eigenes Asset (`figure.own-asset`).
- **Bewegungen** rechnet `kit/import/poseStage.ts` aus Haltungen der gelieferten Clips. Die Länge kommt unter `clips` in `world3d/figuren/<id>.json`.
- Trägt der Clip die Figur durch den Raum, nennt er `extras.stride`, siehe [Vertrag](vertrag/figur.md#clips).

**Beispiel Hausmeister** (`assets-src/domus-lignum-hausmeister/`): Über dem Reisig seines Besens sitzt ein Mopp aus 60 Fransen an acht Ketten (`mopp.ts`, `kette.ts`). Wie sie fallen, schleppen und am Boden haften, rechnet `fransen.ts` beim Bau in jeden Clip, im Spiel kostet es nur die Spuren. `griff.ts` legt beide Fäuste an den Stiel, `schurz.ts` hält die Schürze vor den Knien, `wischen.ts` enthält `wischen` und `wischen-ruhig`. In den gelieferten Clips sitzt nur der Stiel höher in der Faust. `anchor:mopp` liegt, wo die Fransen den Boden berühren.

**Beispiel Regina** (`assets-src/regina-aurum-zimmerpartnerin/`): Im [neuen Stil](figuren-neuer-stil.md) hat sie ein eigenes `index.ts` und ist damit ein eigenes Asset ohne `extend`. Ihren Clip gibt sie dort selbst an `planFigure`. `lampe-loeschen` dauert 3,8 s. Sie beugt sich vor, dreht das Rad am Docht der Tischlampe herunter, verharrt einen Atemzug und richtet sich auf (`loeschen.ts`). `griff.ts` schließt Daumen, Zeige- und Mittelfinger um das Rad, `rock.ts` lässt den Rock hinten fallen und vorn auf den Schenkeln liegen. Der Clip passt nur zu diesem Platz im Zimmer: **x 3,89 m, z 0,37 m, Blick -105°**. Die Hand liegt von 1,22 bis 2,7 s am Rad, sie dreht ab 1,3 s. Beginnt die Lampe dann zu verlöschen, geht das Licht mit der Drehung aus. Rückt jemand Lampe, Nachttisch oder Bett, wird `loeschen.test.ts` rot.

## Reglose Gestalten im Raum

Wer in einem Raum nur dasteht und nie spricht, geht oder sich dreht, wird ein festes Ding ohne Gelenke. Es kostet weniger Dreiecke und keine Bewegung. `kit/import/freeze.ts` macht es aus einer gelieferten Figur:

- `stillPose` nimmt eine Haltung aus einem ihrer Clips und dreht einzelne Gelenke nach, in Grad um die Achsen der Figur: X zur Seite, Y hoch, Z nach vorn.
- `frozen` kürzt ein Teil in dieser Haltung und gibt es als Geometrie des Kits zurück. Danach ist es ein Ding wie jedes andere, mit Material, Tönung und Klickfläche.
- In `quelle/` liegen nur die GLB und `HERKUNFT.md` mit ihrer Summe. Mit `steckbrief.json` oder `figur.json` daneben gilt der Ordner als spielbare Figur und wird als solche geprüft.
- Stehen mehrere aus derselben Vorlage zusammen, unterscheiden sie sich in Haltung, Blickrichtung, Größe und Kleidung, sonst wirken sie wie Zwillinge.

**Beispiel:** `assets-src/druckerei-leute/`. Die eine Gestalt trägt Kapuze und Mantel, die andere eine Schürze (`schuerze.ts`), die Haltungen stehen in `index.ts`.

## Weitere Prüfungen

**Ganze Lieferung prüfen, ohne etwas zu übernehmen:** `npm run figur -- <ordner> --alle --nur-pruefen --bericht` baut jede Figur nach `assets-out/pruefung/` und gibt ihr dort in `bericht.md` eine Ampel: rot nähme `check` nicht an, gelb hat Warnungen. Bilder: `viewer.html?scene=bogen&figuren=<id>,<id>`. Der Ordner darf danach weg.

**Ohne Terminal prüfen:** Im Figurenraum (`npm run figurenraum`) zieht man die Lieferung in den Browser. Dahinter steht derselbe Weg: `tools/figurenraum/service.ts` nimmt die Dateien nur im Entwicklungsserver und nur von der eigenen Seite an, `inspect.ts` baut und prüft in einem eigenen Prozess mit `adopt` und `verdictOf`. Alles landet unter `assets-out/pruefung/figurenraum/<summe>/`, die letzten zehn Lieferungen bleiben, höchstens 60 Figuren gehen auf einmal. `vite build` nimmt `pruefung/` nicht mit. Eine feine Fassung unter falschem Namen oder neben dem Ordner der Figur nennt der Raum, der Befehl übersieht sie. Zwei Dinge sind anders: Passt `anpassung.json` oder `extend` nicht mehr oder ist die Figur ein eigenes Asset, zeigt der Raum sie rot ohne die Anpassungen und Ergänzungen, statt abzubrechen. Und die Kennung kommt aus dem Steckbrief, nicht vom Namen des Ordners. Bekommt eine Regel einen neuen Code, gehört ein Satz dazu in `src/figurenraum/lieferungTexte.ts`, ein Test besteht darauf.
