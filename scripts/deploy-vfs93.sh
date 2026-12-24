#!/usr/bin/env bash
# Gleicht den gebauten Server-Ordner site/groupie/ exakt mit der Website-Kopie ab:
# neue und inhaltlich geänderte Dateien werden kopiert (Vergleich per Prüfsumme, unveränderte behalten
# ihr Datum, damit make vfs93 sie nicht erneut hochlädt), veraltete entfernt. Andere Teile von vfs93ev
# bleiben unberührt. Danach in ~/Documents/StratoRoot hochladen mit:  make vfs93
#
# Aufruf:  npm run deploy:vfs93      (vorher: npm run build:website)
set -euo pipefail
cd "$(dirname "$0")/.."

QUELLE="site/groupie/"
ZIEL="${VFS93_ZIEL:-$HOME/Documents/StratoRoot/vfs93ev/groupie/}"

[ -f "${QUELLE}index.html" ] || { echo "Fehler: site/groupie/ fehlt – erst npm run build:website"; exit 1; }
[ -d "$(dirname "${ZIEL%/}")" ] || { echo "Fehler: Website-Ordner nicht gefunden: $(dirname "${ZIEL%/}")"; exit 1; }

rsync -rlc --delete --exclude '.DS_Store' --itemize-changes "$QUELLE" "$ZIEL" | grep -v '^\.' || true
echo "Abgeglichen: $ZIEL"
echo "Hochladen: in ~/Documents/StratoRoot  make vfs93"
