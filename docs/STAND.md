# Groupie – Arbeitsstand und Übergabe

Stand: 21.12.2026. Diese Datei ist der Einstieg für eine neue Arbeitssitzung (Mensch oder Claude).

## Wo was liegt

| Was | Wo |
|---|---|
| Quellcode (Git) | `~/WebProjects/groupie` → GitHub `effzett/groupie` |
| Website (kein Git) | `~/Documents/StratoRoot/vfs93ev` → in `~/Documents/StratoRoot` mit `make vfs93` nach Strato (`vfs93.de`). **Einzige Quelle seit 24.12.2026**, der frühere Ordner `vfs93Website` gilt nicht mehr |
| Infoseite | `vfs93ev/groupie/index.html` (mit Video `groupie-video.mp4/.jpg`) |
| Testversion Mitglieder | `vfs93ev/groupie/test/` → vfs93.de/groupie/test |
| Testversion Frank (Phase 2) | `vfs93ev/groupie/test2/` → vfs93.de/groupie/test2 (nirgends verlinkt, `noindex`) |
| Rohmaterial Video/Audio | `~/Documents/StratoRoot/_archiv/vfs93-material/Footage/` (wird nie hochgeladen) |
| Kopie auf zenmeister.de | `~/Documents/StratoRoot/zenmeister/garten/groupie/` und `tour/`, dazu das ZIP in `garten/dateien/` (nur Produktion, Hochladen mit `make hoch`) |

## Zweige

- `main` – Phase 1, Stand der Mitglieder-Testversion (0.10.2).
- `phase2` – Expertenansicht (0.14.0): Unsicherheit, σ, mittl. Radius, Ausdehnung, Breite×Höhe, p-Wert,
  Entfernung (mrad/MOA), Angaben zur Serie, Expertenabschnitt im Teilen-Bild, QR-Format GR2.
- Fehlerbehebungen für die Mitglieder auf `main`, danach per `cherry-pick` nach `phase2`.
- Geplant: nach der Testphase `phase2` in `main` zusammenführen und nach `vfs93ev/groupie/` (ersetzt die Infoseite
  bzw. ergänzt sie) ausrollen.

## Ablauf je Version

1. Lokal ändern, `npm test`, `npm run build`, Versionsnummer in `src/version.ts` erhöhen.
2. `dist/*` nach `vfs93ev/groupie/test/` (von `main`) bzw. `test2/` (von `phase2`) kopieren.
3. **Nur bei test2** danach anpassen: in `index.html` `<meta name="robots" content="noindex, nofollow" />`
   einfügen; in `manifest.webmanifest` `name` = „Groupie Test 2“, `short_name` = „Groupie T2“.
4. Commit; Frank pusht (`git push origin main` bzw. `git push`) und lädt den Ordner hoch.
5. Auf dem Handy zweimal neu laden (Service Worker), Versionsnummer unten prüfen.

## Wichtige Entscheidungen

- Web-App (PWA), offline-fähig, keine Installation, keine Server-Speicherung. Gedächtnis = geteiltes Ergebnisbild.
- QR-Code ist der robuste Datenträger (übersteht WhatsApp/JPEG); PNG-Daten (iTXt) gehen bei Messengern verloren.
  Format: `docs/ergebnisformat.md` (GR1 ohne, GR2 mit Zusatzangaben; ≤30 Treffer kleiner QR, 31–120 großer QR).
- Fleck = 2·CEP50 um die Gruppenmitte (Rayleigh, für kleine n korrigiert); nicht durch Trefferzahl teilen.
- Expertenansicht standardmäßig aus; Entfernung wird nicht gemerkt (25 m vorbelegt); Angaben zur Serie nur 6 h vorbelegt.
- Service Worker: Cache je Ordner (`groupie:<scope>:v3`), damit sich test/test2/groupie nicht gegenseitig löschen.
- Infoseite: Nr. 10 (Speed) nicht erwähnen; keine Anspielungen auf die Kimme; Video unten, nicht prominent.

## Offene Ideen (bewusst zurückgestellt)

- Phase 3 (weit nach hinten geschoben – Aufwand, Code-Umfang, Erfolg unsicher): automatische Kalibrierung (zwei konzentrische Kreise reichen für Perspektive) und Treffererkennung als
  Vorschlag – aufwendig, erst nach Rückmeldungen.
- Separate Verlauf-App (Web), die geteilte Bilder einliest (QR mit ZXing-tauglichem Leser, nicht OpenCV).
- Kalibrierhilfe Nr. 10 (Achslinie X–10) – verworfen als zu kompliziert.
- Doppelter Knopf „Ergebnis teilen“ – vorerst so lassen.

## GroupieTour (Vorabversion, nur auf phase2)

- Quellen in `tour/` (Vite-Root, nutzt den Kern aus `src/`), Bau: `npm run build:tour` → `dist-tour/`,
  online unter `vfs93.de/groupie/tour/` (Inhalt von `dist-tour/` inkl. `.htaccess` hochladen).
- Kann: Ordner/Bilder laden (auch Ziehen), PNG-Datenblock oder QR-Code lesen (GR1 und GR2, zxing-wasm, WASM liegt bei),
  Doppelte erkennen, Einlesebericht, Filter (Entfernung inkl. „ohne Entfernung/V1“, Zeitraum, Scheibe, Mindesttreffer),
  Verlauf (nach Datum oder Serie für Serie), Vergleich, Gesamtbild, Tabelle, Drucken/PDF, CSV. „Als Bild“ fehlt noch.
- Getestet mit den echten WhatsApp-/Mail-Bildern: alle QR-Codes gelesen, Werte wie in Groupie.

- Version von GroupieTour: `tour/src/version.ts` (wird oben und im Fuß angezeigt). Groupies Service Worker fängt den
  Unterordner `tour/` nicht ab (nötig, sobald Groupie selbst unter `groupie/` läuft und Tour unter `groupie/tour/`).
- Geplant: Umschaltknopf Groupie ⇄ GroupieTour in beiden Apps (relativer Link `tour/` bzw. `../`), beim Zusammenführen.

## Geplante Ordnerstruktur auf dem Server (Vorschlag Frank, 22.12.2026)

```
groupie/            Infoseite (Anleitung, Video) mit Knöpfen zu beiden Apps
groupie/groupie/    aktive Groupie-Version
groupie/tour/       aktive GroupieTour-Version
groupie/test/       Groupie Test 1      groupie/tourtest/   GroupieTour Test 1
groupie/test2/      Groupie Test 2      groupie/tourtest2/  GroupieTour Test 2
```
- Jede App in einem eigenen Geschwisterordner → Service-Worker-Bereiche überschneiden sich nicht.
- Umschaltknopf zeigt auf den Partnerordner (`../tour/` ⇄ `../groupie/`, `../tourtest2/` ⇄ `../test2/` …);
  das Ziel wird beim Bauen festgelegt (eine Einstellung je Paar), nicht im Code fest verdrahtet.
- Achtung: localStorage gilt für die ganze Domain, nicht pro Ordner – Einstellungen (Expertenansicht, Angaben)
  teilen sich alle Groupie-Versionen. Bei Bedarf Schlüssel mit Ordnerpräfix versehen.
- Beim Umzug von test/ nach groupie/groupie/ müssen Mitglieder das Home-Bildschirm-Symbol neu anlegen.
- Ablauf ab dann: Produktion in groupie/groupie/ und groupie/tour/ bleibt ungestört; neue Versionen in test/+tourtest/
  bzw. test2/+tourtest2/ testen, danach in die Produktion übernehmen.
- Beim ersten Wiederverwenden von test/: Mitglieder haben noch Home-Bildschirm-Symbole auf test/. Deshalb test/ nach dem
  Umzug einige Wochen nur als Hinweisseite („Groupie ist umgezogen → groupie/groupie/“) betreiben, erst dann neu belegen.
- Rollen danach: test2/+tourtest2/ = Entwicklerversion (nur Frank, nie öffentlich, sofort weiter nutzbar);
  test/+tourtest/ = Vorabtest für Mitglieder, erst nach der Übergangszeit mit Hinweisseite wieder belegen.

## Umbau erledigt (22.12.2026) – so wird jetzt gebaut und verteilt

- `phase2` ist in `main` übernommen (`phase2` bleibt nur als Archiv).
- **Branches:** `main` = Produktion (Stand von `groupie/groupie/` und `groupie/tour/`, dort wird nicht direkt entwickelt).
  `entwicklung` = laufende Arbeit, daraus werden `test2/` und `tourtest2/` gebaut. Freigabe: `entwicklung` in `main`
  übernehmen, dann `npm run build:produktion` und hochladen.
- Groupie 0.15.0, GroupieTour 0.6.0. Umschaltknopf oben rechts in beiden Apps; Ziel aus `.env`, `.env.test`, `.env.test2`.
- Browser-Einstellungen je Ordner getrennt (`src/speicher.ts`, Präfix = Ordner der App; alte Einträge werden übernommen).
- Bauen (Ausgabeordner → Server-Ordner unter `vfs93.de/groupie/`):

| Befehl | Ausgabe | Server-Ordner |
|---|---|---|
| `npm run build` | `dist/` | `groupie/groupie/` |
| `npm run build:tour` | `dist-tour/` | `groupie/tour/` |
| `npm run build:test2` | `dist-test2/` | `groupie/test2/` |
| `npm run build:tourtest2` | `dist-tourtest2/` | `groupie/tourtest2/` |
| `npm run build:test` | `dist-test/` | `groupie/test/` (erst nach der Übergangszeit!) |
| `npm run build:tourtest` | `dist-tourtest/` | `groupie/tourtest/` |

  Kurz: `npm run build:produktion` (beide Produktionsordner), `npm run build:entwicklung` (test2 + tourtest2).
  Teststufen bekommen automatisch `noindex` und eigene Namen im Manifest („Groupie Test 2“, „Tour T2“) – kein Nacharbeiten mehr.
  Beim Hochladen jeweils den ganzen Ordnerinhalt ersetzen (inkl. `.htaccess` bei Tour), `.map`-Dateien weglassen.
- `groupie/test/` + `groupie/tourtest/`: seit 22.12.2026 Stand 0.15.8 / 0.6.2 als „Testversion“ für die Mitglieder (vorher 0.10.2).
- Noch offen: Link auf der Infoseite `groupie/`, Hinweisseite in `test/`, Info an Mitglieder, dann Version 1.0.0.

## Staging mit drei Zweigen (ab 23.12.2026) – gilt ab jetzt

| Stufe | Zweig | Server-Ordner unter `groupie/` | Wer |
|---|---|---|---|
| Entwicklung | `entwicklung` | `test2/` + `tourtest2/` | Frank |
| Qualitätskontrolle (Prerelease) | `test` | `test/` + `tourtest/` | Testmitglieder |
| Produktion (Release) | `main` | `groupie/` + `tour/` + Infoseite | alle |

- Gearbeitet wird nur auf `entwicklung`. Weitergegeben wird nur vorwärts, als fast-forward:
  „zum Testen geben“ = `entwicklung` → `test`, „freigeben“ = `test` → `main`.
- Infoseite, Video und Hosting-Hinweise liegen in `website/` (kommen mit `main` auf den Server).
  Änderungen an der Infoseite laufen also auch durch die Stufen.
- `npm run build:website` (`scripts/website-bauen.sh`) baut jede Stufe aus dem committeten Stand ihres
  Zweigs (über `git worktree` in `.tmp/`) und legt den kompletten Server-Ordner nach `site/groupie/`
  (ohne `.map`). Danach `npm run deploy:vfs93` (`scripts/deploy-vfs93.sh`): gleicht `site/groupie/` per rsync
  exakt mit `~/Documents/StratoRoot/vfs93ev/groupie/` ab (Prüfsummenvergleich, veraltete Dateien werden lokal entfernt;
  andere Teile von `vfs93ev` bleiben unberührt). Hochladen dann in `~/Documents/StratoRoot` mit `make vfs93`
  (löscht auf dem Server nie etwas, meldet nur Dateien, die es nur dort gibt).
- `npm run build:website` baut zusätzlich `site/groupie-und-tour.zip` (Produktion aus `main`, zum Selbsthosten und
  für die Kopie auf zenmeister.de). Übergabe an den zenmeister-Chat über den Briefkasten in
  `~/Documents/StratoRoot/ZUSTAENDIGKEIT.txt` (diese Datei bei jeder Sitzung zuerst lesen).
- Zuständigkeit: `vfs93ev/groupie/` pflegt nur diese Groupie-Sitzung; der zenmeister-Chat greift dort nur lesend zu.
- `website/README.txt` liegt mit im Server-Ordner: was bei einem Umzug zu tun ist (`.htaccess`/WASM, HTTPS).
- Das Rohmaterial fürs Video liegt in `~/Documents/StratoRoot/_archiv/vfs93-material/Footage` und ist nicht Teil des Builds.
- 0.15.10 (entwicklung): Treffer antippen öffnet in jedem Modus eine Blase neben dem Treffer (rot markiert):
  „Löschen“, im Modus Setzen zusätzlich „+ Treffer hier“ (dicht benachbarte Löcher/Doppeltreffer), gesperrt
  „Zum Löschen erst bearbeiten“. Fangbereich am Finger 20 px (Maus 8 px), mindestens das Loch. Ein Tippen, das nur
  eine offene Blase schließt, setzt nichts. Mit der Lupe deutlich (≥ 12 px) nachgeschoben = bewusst setzen.
