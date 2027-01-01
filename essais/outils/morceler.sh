#!/bin/bash
# Coupe l'APK d'un dossier prêt à partir chez Cloudflare, et pose de quoi le recoller. Usage : morceler.sh dossier
set -e
ici=$(cd "$(dirname "$0")/../.." && pwd)
cd "$1"
split -b 20M -d -a 1 nisshin.apk morceau-apk-
rm nisshin.apk
liste=$(for m in morceau-apk-*; do printf '["%s", %s], ' "$m" "$(stat -c %s "$m")"; done)
sed "s/^const MORCEAUX = \[\];/const MORCEAUX = [${liste%, }];/" "$ici/.github/cloudflare-apk.js" > _worker.js
echo '{ "version": 1, "include": ["/nisshin.apk"], "exclude": [] }' > _routes.json
grep "^const MORCEAUX" _worker.js
