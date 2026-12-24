#!/usr/bin/env bash
# Baut Groupie und GroupieTour (Produktion) aus dem aktuellen Stand und packt beide
# zum Selbsthosten nach site/groupie-und-tour.zip. Aufruf: bash scripts/zip-bauen.sh
# Hinweis: npm run build:website baut dasselbe ZIP automatisch aus dem Stand von main.
# Dieses Skript nimmt dagegen den gerade ausgecheckten Zweig (zum Ausprobieren).
set -euo pipefail
cd "$(dirname "$0")/.."

npm run build:produktion

PACK="$(mktemp -d)"
trap 'rm -rf "$PACK"' EXIT
mkdir -p site
cp -R dist "$PACK/groupie"
cp -R dist-tour "$PACK/tour"
cp LICENSE THIRD_PARTY_LICENSES.txt "$PACK/"
cp scripts/LIESMICH-selbst-hosten.txt "$PACK/LIESMICH.txt"
find "$PACK" \( -name '*.map' -o -name '.DS_Store' \) -delete

ZIEL="$PWD/site/groupie-und-tour.zip"
rm -f "$ZIEL"
( cd "$PACK" && zip -qr -X "$ZIEL" LIESMICH.txt LICENSE THIRD_PARTY_LICENSES.txt groupie tour )
echo "Fertig: $ZIEL"
