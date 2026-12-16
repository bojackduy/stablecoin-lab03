#!/usr/bin/env bash
# Rebuild a PDF from a Markdown file: pandoc -> standalone HTML -> headless Edge/Chrome print-to-pdf
# usage: tools/build-pdf.sh Report.md [Report.pdf]
set -euo pipefail
cd "$(dirname "$0")/.."
IN="$1"; OUT="${2:-${IN%.md}.pdf}"
TMP="$(mktemp -d)/doc.html"
pandoc "$IN" -s --math-method=mathml --embed-resources --resource-path=. -c tools/report.css -o "$TMP" --metadata lang=vi
BROWSER="${BROWSER:-/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge}"
[ -x "$BROWSER" ] || BROWSER="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
"$BROWSER" --headless=new --disable-gpu --no-pdf-header-footer --print-to-pdf="$PWD/$OUT" "file://$TMP" >/dev/null 2>&1
echo "wrote $OUT"
