# GroupieTour (Vorabversion)

Eine Reise durch die eigenen Groupie-Ergebnisse: geteilte Groupie-Bilder laden (Ordner, Bilder oder per Ziehen),
Treffer aus dem PNG-Datenblock oder dem QR-Code lesen (GR1 = Groupie V1, GR2 = mit Entfernung/Angaben),
doppelte Bilder erkennen, filtern und darstellen (Verlauf, Vergleich, Gesamtbild, Serien). Nichts wird hochgeladen
oder im Browser gespeichert.

- Entwickeln: `npm run dev:tour` · Bauen: `npm run build:tour` → `dist-tour/`
- Online stellen: Inhalt von `dist-tour/` nach `vfs93.de/groupie/tour/` (mit `.htaccess` für den WASM-Typ)
- Nutzt den Kern aus `src/` (ergebnisformat, stats, auswertung, scheiben, angaben).
- QR-Erkennung: `zxing-wasm` (ZXing-C++); die WASM-Datei wird mitgeliefert, nichts wird aus dem Netz nachgeladen.
- Konzept: `docs/verlauf-konzept.md`
