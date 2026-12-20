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

Den Inhalt von `dist/` auf einen beliebigen Webspace kopieren (HTTPS nötig) – fertig.

## Lizenz

Frei nutzbar.
