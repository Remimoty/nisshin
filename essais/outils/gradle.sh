#!/bin/bash
# Fabrique l'app Android, sur GitHub. Le dépôt Maven refuse parfois (429) quand vingt machines lui parlent à la fois : on attend et on
# recommence. Une vraie erreur de fabrication, elle, s'arrête tout de suite.
"$(dirname "$0")/parole.sh" || exit 1
sortie=$(mktemp)
for essai in 1 2 3 4; do
  "$(dirname "$0")/../../android/gradlew" --no-daemon -p "$(dirname "$0")/../../android" "$@" 2>&1 | tee "$sortie"
  [ "${PIPESTATUS[0]}" = 0 ] && exit 0
  grep -qE "status code (429|5[0-9][0-9])|Connection reset|timed out" "$sortie" || exit 1
  echo "Maven refuse : nouvel essai dans $((essai * 30)) secondes"
  sleep $((essai * 30))
done
exit 1
