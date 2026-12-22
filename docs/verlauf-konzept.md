# GroupieTour – Konzept (in Arbeit)

Auswertung vieler Groupie-Ergebnisbilder über die Zeit. Stand: 21.12.2026, Konzeptphase – noch keine Umsetzung.

## Festgelegt

- **Name: GroupieTour** – „eine Reise durch die Groupie-Daten“, Platz für viele Aspekte.
- **Logo:** gleiche Wortmarke, Farben und Schrift wie Groupie; eigenes Symbol: **drei O-Ringe, von groß nach klein**
  (der Fleck wird über die Zeit kleiner). **Entschieden: Variante „Reihe“** – drei Ringe nebeneinander auf einer
  Grundlinie, groß → klein, Gruppe darin jeweils enger (Entwurf „Tour1“ im Design „Groupie Logo-Entwürfe“).
  Bewusst gegen „Treppe“: eine fallende Linie wirkt psychologisch wie „geht bergab“. Dass das App-Symbol quadratisch
  dadurch klein wirkt, wird in Kauf genommen. Verworfen: Route (Striche undeutlich), Kette (wirkt nicht wie Kette),
  Stapel (überdeckt zu viel), Dreieck (wirkt hingeworfen).

- **Eigene Seite/App im selben Repository** (z. B. vfs93.de/groupie/tour/), nutzt `ergebnisformat.ts` und `stats.ts`
  gemeinsam mit Groupie. Spätere Integration möglich, Groupie selbst bleibt schlank.
- **Jeder für sich:** keine Personenverwaltung, keine Vereinsauswertung.
- **Computer und Handy**, Schwerpunkt Computer (ca. 70 %).
- **Keine dauerhafte Speicherung im Browser.** Die geteilten Bilder sind das Archiv und werden bei Bedarf neu geladen.
- Alles lokal im Browser, nichts wird hochgeladen.
- **Laden aus einem Ordner** muss möglich sein (alle Bilder eines Ordners auf einmal, auch Unterordner); daneben
  Mehrfachauswahl einzelner Bilder. Die Ordnung (eigene/fremde Serien, Waffen, Zeiträume …) macht der Nutzer selbst
  über seine Ordner.
- **Keine Personenzuordnung** in den Bildern (kein Name/Kürzel): würde Probleme machen, wenn jemand die Bilder für
  andere Mitglieder erzeugt. Fremde Bilder lassen sich ohnehin nicht zuverlässig erkennen.
- **Wie die Bilder auf den Rechner kommen, ist nicht Aufgabe der App** (Fotos, WhatsApp-Archiv, Mail … – jeder, wie er will).
  Die App nimmt einfach Bilddateien entgegen; keine Anleitung dazu, keine Hinweise in Groupie.
- **Zeitverlauf ist die wichtigste Auswertung** (Fleck über die Zeit).
- **Vergleiche nach Merkmalen** (Waffe, Munition, Anschlag, Tagesform …) **wählt der Nutzer selbst aus**, keine
  automatische Rangliste („bestes Merkmal“), keine Signifikanzaussagen. Begründung: Ein Fleck schwankt schon rein
  statistisch um ca. 1/(2√(n−1)) (5 Schuss ±25 %, 10 Schuss ±17 %), dazu Tagesschwankung; bei vielen Vergleichen
  findet man immer einen Zufallssieger; Merkmale hängen zusammen (z. B. neue Munition meist aufgelegt getestet).
  Darstellung als Vorschlag: jede Serie ein Punkt, Median je Ausprägung, Anzahl Serien, Unsicherheit sichtbar,
  bei wenigen Serien Hinweis „zu wenig Daten“. Sinnvoll auch: Lage je Waffe/Munition (Treffpunktverschiebung).
  Hinweis für Schützen: Tagesform vor der Serie eintragen, sonst beschreibt sie nur das Ergebnis.
- **Lage über die Zeit (Visier):** Seite und Höhe getrennt (nicht der Abstand), je Serie mit ±σ/√n, dazu die
  nach Trefferzahl gewichtete mittlere Lage mit Unsicherheit. **Rot nur, wenn sicher UND relevant:** |Mittel| ≥ 2
  Unsicherheiten und ≥ max(5 mm, 10 % des Flecks). Keine Klickumrechnung (zu viele Visiervarianten). Visierverstellung
  festhalten über die Notiz („Visier …“ → gestrichelte Linie); danach mit „von“ filtern. Gemessen ab Scheibenmitte.

## Aufbau im Repository (Vorschlag, noch nicht umgesetzt)

Gemeinsames Repository, aber klar getrennt:

- `src/kern/` – gemeinsamer Kern ohne Bedienoberfläche: `stats.ts`, `ergebnisformat.ts`, `scheiben.ts`,
  QR-Teil von `angaben.ts`. Regel: Kern importiert nichts aus den Apps; jede Änderung nur mit Tests.
- `src/groupie/` und `src/tour/` – die beiden Apps, die nur den Kern nutzen, nie einander.
- Getrennte Builds (`dist/groupie`, `dist/tour`), getrennte Versionsnummern, getrennte Ordner auf dem Server.
- Ein Testlauf prüft beide: insbesondere den Rundweg „Groupie schreibt Bild/QR → GroupieTour liest“.
- Umbau erst, wenn `phase2` in `main` zusammengeführt ist (vermeidet Konflikte).

## Ausbaustufen (Vorschlag)

1. Bilder laden (Mehrfachauswahl, am PC Ziehen ins Fenster), Daten lesen (PNG-Daten, sonst QR), Duplikate erkennen,
   Tabelle aller Serien, Verlauf des Flecks mit Unsicherheitsbalken.
2. Mehrere Serien zusammenfassen (genauerer Fleck, belastbare Lage), Vergleich nach Angaben (Waffe, Munition,
   Anschlag, Tagesform, Entfernung), Export CSV.

## Offene Fragen

- **Startansicht (später):** Vorschlag Gesamtbild (alle Treffer auf einer Scheibe, gemeinsamer Fleck/Lage) → Verlauf → Tabelle.
- **Verschiedene Entfernungen/Scheiben (später):** Vorschlag mm nur bei gleicher Entfernung, sonst mrad; Serien ohne Entfernung
  gesondert; Gesamtbild auf der häufigsten Scheibe.
