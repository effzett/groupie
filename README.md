# Groupie

**Hauptsache, die Gruppe stimmt.**

Groupie wertet Schussgruppen aus: Foto der Scheibe laden, kalibrieren, Haltepunkt und Treffer setzen – und sehen, wie groß der eigene „Fleck“ ist. Die App trennt dabei klar zwischen **Streuung** (Können des Schützen) und **Lage** (Sache der Visierung) und sagt erst dann „Kimme verstellen“, wenn die Abweichung statistisch wirklich belegt ist.

Nachfolger von [Shooty](https://github.com/effzett/shooty).

## Eigenschaften

- Läuft im Browser auf Mac, Windows, Linux, Tablet und Handy – keine Installation
- Alle Bilder und Daten bleiben auf dem eigenen Gerät
- Funktioniert nach dem ersten Aufruf auch offline

## Entwicklung

Voraussetzung: Node.js 22

```sh
npm install
npm run dev      # Entwicklungsserver
npm test         # Tests
npm run build    # fertige Dateien in dist/
```

## Selbst hosten

Fertig gebaut gibt es beide Apps als [`groupie-und-tour.zip`](https://github.com/effzett/groupie/releases/latest/download/groupie-und-tour.zip) im neuesten Release.

1. ZIP entpacken und die Ordner `groupie/` und `tour/` nebeneinander auf den Webspace legen, in beliebiger Domain und beliebigem Unterordner.
2. `…/groupie/` im Browser öffnen. Der Webspace braucht HTTPS, sonst fehlt der Offline-Betrieb. Ein Doppelklick auf `index.html` genügt nicht.

Es sind reine statische Dateien, jeder Webserver genügt. Einzelheiten stehen in der `LIESMICH.txt` im ZIP.
Selbst packen: `bash scripts/zip-bauen.sh`

## Lizenz

MIT, siehe [LICENSE](LICENSE). Fremde Bausteine: [THIRD_PARTY_LICENSES.txt](THIRD_PARTY_LICENSES.txt).
