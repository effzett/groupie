Groupie – Hinweise zum Hosting
==============================

Dieser Ordner (groupie/) ist vollständig und in sich geschlossen. Er wird aus dem
Repository erzeugt (npm run build:website) und kann unverändert auf jeden Webserver
kopiert werden – in jede Domain und jeden Unterordner.

Inhalt
------
  index.html, groupie-video.*   Infoseite mit Erklärvideo
  groupie/  + tour/             Produktion (Release)            – Zweig main
  test/     + tourtest/         Qualitätskontrolle (Prerelease) – Zweig test
  test2/    + tourtest2/        Entwicklung                     – Zweig entwicklung

Jede Groupie-Stufe findet ihre Tour-Stufe über einen relativen Link im Nachbarordner
(groupie/ -> ../tour/, test/ -> ../tourtest/, test2/ -> ../tourtest2/). Die Ordner
müssen deshalb immer nebeneinander liegen. Einstellungen im Browser werden je Ordner
getrennt gespeichert, der Offline-Speicher gilt nur für den eigenen Ordner. Feste
Pfade oder Domainnamen gibt es nicht.

Beim Umzug auf einen anderen Server zu beachten
-----------------------------------------------
1. .htaccess (in tour/, tourtest/, tourtest2/)
   Enthält nur:   AddType application/wasm .wasm
   GroupieTour liest die QR-Codes der Ergebnisbilder mit einer WebAssembly-Datei
   (*.wasm). Browser laden sie nur, wenn der Server sie als "application/wasm"
   ausliefert. Apache (z. B. Strato) liest die .htaccess automatisch.
   Andere Server ignorieren sie – dort einmalig den Dateityp eintragen:
     nginx:     in mime.types bzw. im server-Block:  types { application/wasm wasm; }
     Caddy:     liefert .wasm von sich aus richtig aus
     Netlify/   meist automatisch richtig; sonst Header
     GitHub P.  Content-Type: application/wasm für *.wasm setzen
     IIS:       in web.config eine mimeMap  fileExtension=".wasm" mimeType="application/wasm"
   Prüfen: GroupieTour öffnen, ein Ergebnisbild laden. Werden die Daten erkannt,
   ist alles richtig. Sonst im Browser (Entwicklerwerkzeuge, Netzwerk) nachsehen,
   ob die .wasm-Datei mit Content-Type application/wasm kommt.
   Hinweis: Ergebnisbilder mit eingebetteten Daten (PNG-Textblock) liest Tour auch
   ohne WASM; nur der QR-Code-Weg braucht sie.

2. HTTPS
   Offline-Betrieb (Service Worker), Teilen und Kamera funktionieren nur über https
   (oder lokal über localhost).

3. Link "zurück zur Startseite" in index.html
   Zeigt auf ../ (die Startseite von vfs93.de). Bei anderer Domain anpassen.

4. Home-Bildschirm-Symbole
   Wer Groupie als Symbol auf dem Handy abgelegt hat, muss es nach einem Umzug auf
   eine andere Adresse neu anlegen.
