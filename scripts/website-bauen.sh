#!/usr/bin/env bash
# Baut den kompletten Server-Ordner groupie/ nach site/groupie/:
#   Infoseite (website/)          – aus Zweig main
#   groupie/  + tour/             – aus Zweig main        (Produktion)
#   test/     + tourtest/         – aus Zweig test        (Qualitätskontrolle)
#   test2/    + tourtest2/        – aus Zweig entwicklung (Entwicklung)
# und dazu site/groupie-und-tour.zip (Produktion aus main, zum Selbsthosten / für zenmeister.de)
#
# Gebaut wird immer der zuletzt COMMITTETE Stand jedes Zweigs (nicht ungespeicherte
# Änderungen im Arbeitsordner). Dazu wird jeder Zweig kurz in .tmp/ ausgecheckt
# (git worktree); der eigene Arbeitsordner bleibt unberührt.
#
# Aufruf:  npm run build:website

set -euo pipefail

ROOT="$(git rev-parse --show-toplevel)"
cd "$ROOT"

ZIEL="$ROOT/site/groupie"
TMP="$ROOT/.tmp"

if ! git diff --quiet || ! git diff --cached --quiet; then
  echo "Hinweis: Es gibt nicht committete Änderungen – sie sind im Ergebnis NICHT enthalten."
fi

rm -rf "$ROOT/site"
mkdir -p "$ZIEL" "$TMP"
git worktree prune

# ZIP zum Selbsthosten (Groupie + GroupieTour, Produktion) aus einem fertig gebauten Worktree.
# Ergebnis: site/groupie-und-tour.zip (für den zenmeister-Chat, siehe StratoRoot/ZUSTAENDIGKEIT.txt)
zipPacken() {
  local wt="$1" pack
  pack="$(mktemp -d)"
  cp -R "$wt/dist" "$pack/groupie"
  cp -R "$wt/dist-tour" "$pack/tour"
  cp "$wt/LICENSE" "$wt/THIRD_PARTY_LICENSES.txt" "$pack/"
  cp "$wt/scripts/LIESMICH-selbst-hosten.txt" "$pack/LIESMICH.txt"
  find "$pack" \( -name '*.map' -o -name '.DS_Store' \) -delete
  ( cd "$pack" && zip -qr -X "$ROOT/site/groupie-und-tour.zip" LIESMICH.txt LICENSE THIRD_PARTY_LICENSES.txt groupie tour )
  rm -rf "$pack"
  echo "   ZIP  ->  site/groupie-und-tour.zip"
}

# stufe <zweig> <npm-script|ausgabe|serverordner> ...
stufe() {
  local zweig="$1"; shift
  local wt="$TMP/bau-$zweig"
  git rev-parse --verify --quiet "refs/heads/$zweig" >/dev/null \
    || { echo "Fehler: Zweig '$zweig' gibt es nicht."; exit 1; }
  git worktree remove --force "$wt" 2>/dev/null || rm -rf "$wt"
  git worktree add --quiet --detach "$wt" "$zweig"
  ln -s "$ROOT/node_modules" "$wt/node_modules"
  echo "== $zweig ($(git -C "$wt" log -1 --format='%h %s' | cut -c1-70))"
  local spec skript aus ordner
  for spec in "$@"; do
    IFS='|' read -r skript aus ordner <<<"$spec"
    if [ "$skript" = "-" ]; then
      [ -d "$wt/$aus" ] && cp -R "$wt/$aus/." "$ZIEL/"
      continue
    fi
    if [ "$skript" = "zip" ]; then
      zipPacken "$wt"
      continue
    fi
    echo "   npm run $skript  ->  groupie/$ordner/"
    ( cd "$wt" && npm run --silent "$skript" >"$TMP/log-$skript.txt" 2>&1 ) \
      || { echo "Fehler beim Bauen ($skript), siehe .tmp/log-$skript.txt"; exit 1; }
    mkdir -p "$ZIEL/$ordner"
    cp -R "$wt/$aus/." "$ZIEL/$ordner/"
  done
  git worktree remove --force "$wt"
}

stufe main        '-|website|-'  'build|dist|groupie'  'build:tour|dist-tour|tour'  'zip|-|-'
stufe test        'build:test|dist-test|test'  'build:tourtest|dist-tourtest|tourtest'
stufe entwicklung 'build:test2|dist-test2|test2'  'build:tourtest2|dist-tourtest2|tourtest2'

# Quellkarten gehören nicht auf den Server
find "$ZIEL" -name '*.map' -delete
find "$ZIEL" -name '.DS_Store' -delete

echo
echo "Fertig: site/groupie/  ($(du -sh "$ZIEL" | cut -f1))"
echo "Weiter: npm run deploy:vfs93 (gleicht mit StratoRoot/vfs93ev/groupie ab), dann in StratoRoot: make vfs93"
