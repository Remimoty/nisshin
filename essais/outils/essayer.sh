#!/bin/bash
# Fabrique la page, puis lance les essais demandés en même temps. Environ une minute.
# Usage : essais/outils/essayer.sh [carnet bibliotheque monNisshin cercle empreinte usage styles1 styles2 …]
cd "$(dirname "$0")/../.." || exit 1
npx tsc --noEmit -p . || exit 1
NODE_USE_ENV_PROXY=1 npx vite build 2>&1 | grep -iE "error|built"
sorties=$(mktemp -d); port=8130
for essai in ${@:-carnet bibliotheque monNisshin usage}; do
  port=$((port + 1))
  PORT=$port timeout 110 node essais/navigateur.cjs dist chromium "$sorties/$essai" "$essai" > "$sorties/$essai.txt" 2>&1 &
done
wait
for f in "$sorties"/*.txt; do echo "== $(basename "$f" .txt)"; tail -9 "$f" | cut -c1-300; done
