# Licht an den Toren

Ergänzt [Licht und Bild](licht-und-bild.md) um den Hof am Ende von Semester 1 (Kapitel 1).

**Das Tor geht auf wie der Mond:** Das Rad (`tore-rad`) rollt nach links vor ein blindes Rund. Tor und Rad sind beide rund, deshalb wächst das Licht rechts von selbst als Sichel bis zum vollen Kreis. Als Umriss, ganz ohne Texturen, liest man zwei Kreise, eine Sichel und einen kleinen Menschen.

- **Die Mitte nicht verschieben:** Tor, Ring und Stein liegen nur von der Achse aus ineinander. Die Ferne (`tore-ferne`) ist für das Auge der Standardkamera gemalt (`onto` in `assets-src/tore-huelle/plan.ts`). Fahrten gehen deshalb gerade voraus, höchstens bis z 15,5. Weiter vorn fällt das offene Rad links aus dem Bild.
- **Eine Rechnung für alles:** `assets-src/tore-rad/roll.ts` nennt Weg, Drehung, Anschlag (`HIT`) und Zähne (`teethAt`), dazu `openShare`, den freien Anteil des Runds. Clip und Tests lesen dort.

| Lampe | Aufgabe | Schaltet |
|---|---|---|
| `morgen` | Hauptlicht durchs Tor, wirft das Rund und das Fenster des Rads auf den Boden | immer an, das Rad sperrt es |
| `hofschein`, `mauerschein` | Abpraller vom hellen Boden an Mauer und Kranz. Sie stehen im Hof, denn gebacken wird mit geschlossenem Tor | `tor-offen`, wächst in 7,5 s |
| `himmel` | Saum in der Laibung | `tor-offen` |
| `daemmerung` | Nachthimmel über dem Hof, hält Mauer und blindes Rund lesbar | immer an |
| `laterne`, `laternenschein` | einzige warme Insel. `laterne` streift am Rad entlang und wirft Schatten, `laternenschein` ist ihr gebackener Schein an der Mauer | `laterne-an` |
| `saum` | silberne Lichtkante der Figuren | immer an |

- **Das Rad bekommt kein gebackenes Licht,** weil es sich bewegt. Plastisch machen es die Laterne im Streiflicht und seine Tiefe: Bohlen, Speichen und Ringe liegen bis zu 10 cm auseinander. Zieh die Laterne nicht näher an die Mauer.
- **Hinter den Bohlen liegt ein dunkler Ring.** Ohne ihn fiel Licht durch jede Fuge, und das Tor war vor dem Öffnen schon hell.
- **`morgen` nicht heller machen:** Der Boden ist poliert (`effekte.json`). Schon mit doppelter Stärke überstrahlte ihr Glanz das Spiegelbild der Sichel.
- **Quader ohne Seitenflächen:** In den Fugen glühten sonst helle Striche, denn `edgeGlow` legt den Saum auf jede Fläche, die vom Auge wegkippt.
- **Aller Stein trägt dunklen `putz`,** wie im [Lehrgang](licht-lehrgang.md). Er ist rötlich. Silber wird er erst durch bläulicheres Licht (`#9cc4ff`).
- **Die Lampen stehen in Endfarbe,** ohne Rolle.
