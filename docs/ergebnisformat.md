# Groupie-Ergebnisformat

Ergebnisbilder, die Groupie über „Ergebnis teilen“ erzeugt, enthalten neben dem sichtbaren Bild
die Rohdaten der Auswertung in maschinenlesbarer Form. Damit können spätere Programme
(eine eigenständige App, eine Vereinsauswertung, ein Verlauf) Bilder wieder einlesen.

## Ablage im Bild

- Dateiformat: PNG
- Ablage: ein `iTXt`-Block (unkomprimiert, UTF-8) mit dem Schlüsselwort **`groupie`**
- Inhalt: ein JSON-Objekt (siehe unten)

Hinweis: Messenger wie WhatsApp wandeln Bilder oft in JPEG um und entfernen dabei solche Blöcke.
AirDrop, Mail, „In Dateien sichern“ und die Fotos-App erhalten sie in der Regel.

## Versionierung

- `format` ist immer `"groupie-ergebnis"`.
- `version` ist eine ganze Zahl. Sie wird erhöht, sobald sich Bedeutung oder Pflichtfelder ändern.
- Neue, optionale Felder dürfen ohne Versionssprung ergänzt werden; Leser müssen unbekannte Felder ignorieren.
- Leser müssen eine ihnen unbekannte `version` erkennen und melden, statt sie falsch zu deuten.

## Version 1

| Feld | Typ | Bedeutung |
|---|---|---|
| `format` | Text | immer `"groupie-ergebnis"` |
| `version` | Zahl | `1` |
| `app` | Text | Version der Groupie-App, die das Bild erzeugt hat |
| `zeit` | Text | Zeitpunkt der Erzeugung, ISO 8601 mit Zeitzone, z. B. `2026-12-20T23:30:00+01:00` |
| `scheibe.id` | Text | Kennung der Scheibe, z. B. `bds-9`, `frei` |
| `scheibe.name` | Text | Anzeigename |
| `scheibe.ringRadienMm` | Zahlen | Außenradien der Wertungszonen von innen nach außen in mm; leer bei freier Scheibe |
| `scheibe.ringWerte` | Zahlen, optional | Wert jeder Zone in derselben Reihenfolge (z. B. `[10, 7]` bei BDS Nr. 10); fehlt das Feld, gilt 10, 9, 8, … |
| `kaliberMm` | Zahl | Geschossdurchmesser in mm (für die Ringwertung) |
| `entfernungM` | Zahl, optional | Schussentfernung in m; nur vorhanden, wenn sie in der Expertenansicht angegeben wurde. Fehlt das Feld, ist die Entfernung **unbekannt** (nicht 25 m annehmen). |
| `angaben` | Objekt, optional | Angaben zur Serie aus der Expertenansicht: `waffe`, `munition`, `notiz` (Text, wie eingegeben), `anschlag` (`aufgelegt` / `beidhaendig` / `einhaendig`), `tagesform` (`gut` / `mittel` / `schlecht`). Nur eingetragene Felder sind vorhanden. |
| `treffer` | Liste von `[x, y]` | Trefferpositionen in mm, auf 0,1 mm gerundet |
| `auswertung.anzahl` | Zahl | Anzahl Treffer |
| `auswertung.fleckMm` | Zahl/null | Durchmesser des Flecks (2 × CEP50) in mm |
| `auswertung.ringe` | Zahl/null | Ringsumme |
| `auswertung.mittelpunktMm` | `[x, y]`/null | Mittelpunkt der Gruppe in mm |

**Koordinaten:** Ursprung ist die Scheibenmitte; `x` positiv nach rechts, `y` positiv nach oben
(12 Uhr), jeweils so, wie der Schütze auf die Scheibe blickt. Perspektive und Drehung des Fotos
sind bereits herausgerechnet.

**Maßgeblich** sind `scheibe`, `kaliberMm` und `treffer`. Die Werte unter `auswertung` sind zur
Information beigefügt und lassen sich aus den Treffern jederzeit neu berechnen.

### Beispiel

```json
{
  "format": "groupie-ergebnis",
  "version": 1,
  "app": "0.9.0",
  "zeit": "2026-12-20T23:30:00+01:00",
  "scheibe": { "id": "bds-9", "name": "BDS Nr. 9", "ringRadienMm": [25, 50, 75, 100, 125, 150, 175, 200, 225, 250] },
  "kaliberMm": 9,
  "treffer": [[12.3, -4.1], [20.5, -11.0]],
  "auswertung": { "anzahl": 2, "fleckMm": 21.3, "ringe": 20, "mittelpunktMm": [16.4, -7.6] }
}
```

## QR-Code (Kurzform)

Zusätzlich enthält das Ergebnisbild einen QR-Code mit einer Kurzform der Daten.
Er übersteht anders als der PNG-Block auch Messenger (JPEG-Umwandlung), Screenshots und Ausdrucke.

- Fehlerkorrektur: Stufe **Q** (ca. 25 %)
- Kodierung: QR-Alphanumerik (`0-9 A-Z $%*+-./:` und Leerzeichen)
- Bis **30 Treffer**: Bild 1080 × 1350 px, QR-Feld 260 × 260 px unten rechts im Ergebnisfeld
- **31 bis 120 Treffer**: Bild wird auf 1080 × 1920 px verlängert; unter einer gestrichelten Abrisslinie
  folgt ein eigener Abschnitt „Daten für die Auswertung“ mit QR-Feld 500 × 500 px
- Jeweils inklusive 4 Module Ruhezone und mindestens 4 px je Modul
- Über 120 Treffer entfällt der QR-Code (der PNG-Block bleibt)
- Ein Leseprogramm sucht den QR-Code im ganzen Bild und darf sich nicht auf Lage oder Bildgröße verlassen

Aufbau, Teile durch `/` getrennt:

```
GR1/<SCHEIBE>/<KALIBER>/<JJMMTTHHMM>/<TREFFER>
```

| Teil | Bedeutung |
|---|---|
| `GR1` | Kennung und Version 1 der Kurzform |
| `SCHEIBE` | Scheiben-ID in Großbuchstaben, z. B. `BDS-9`, `FREI` |
| `KALIBER` | Geschossdurchmesser in 0,1 mm, z. B. `90` = 9,0 mm |
| `JJMMTTHHMM` | lokale Zeit des Erzeugers |
| `TREFFER` | je Treffer 6 Zeichen: x und y jeweils als 3-stellige Basis-36-Zahl von (Wert in 0,1 mm + 3000); Bereich ±300 mm |

Beispiel: `GR1/BDS-9/90/2612202330/2BX2DR…` – der erste Treffer `2BX2DR` ist
x = (36²·2 + 36·11 + 33 − 3000)/10 und y entsprechend.

### Kurzform GR2 (mit Zusatzangaben)

Sind Zusatzangaben vorhanden (Entfernung, Angaben zur Serie), lautet die Kurzform:

```
GR2/<SCHEIBE>/<KALIBER>/<JJMMTTHHMM>/<ZUSATZ>/<TREFFER>
```

`ZUSATZ` besteht aus Einträgen `<Buchstabe><Wert>`, verbunden mit `+`:

| Eintrag | Bedeutung |
|---|---|
| `E<n>` | Entfernung in m, z. B. `E25` |
| `W<text>` | Waffe (Text in QR-Schreibweise, höchstens 25 Zeichen) |
| `M<text>` | Munition (höchstens 25 Zeichen) |
| `A<n>` | Anschlag: 1 aufgelegt, 2 beidhändig, 3 einhändig |
| `T<n>` | Tagesform: 1 gut, 2 mittel, 3 schlecht |
| `N<text>` | Notiz (höchstens 40 Zeichen) |

QR-Schreibweise für Texte: Großbuchstaben, Ä/Ö/Ü/ß als AE/OE/UE/SS, nur `0-9 A-Z`, Leerzeichen und `$ % * - . :`
(kein `/` und kein `+`, weil das Trennzeichen sind). Die PNG-Daten enthalten die Texte unverändert.

Leser ignorieren unbekannte Einträge. Ohne Zusatzangaben wird weiterhin GR1 erzeugt.
Beispiel: `GR2/BDS-9/90/2612211700/E25+WGLOCK 17+A2+T1/2BX2DR…`
