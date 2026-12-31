#!/bin/bash
# Montre un changement sans publier l'app : la page seule, sur l'adresse d'aperçu, avec des données fictives. Une à deux minutes.
# Usage : essais/outils/apercevoir.sh "Ce qui change"
cd "$(dirname "$0")/../.." || exit 1
message=$1; branche=$(git branch --show-current); depot=repos/remimoty/nisshin
[ -n "$message" ] && [ "$branche" != main ] || { echo "Il faut un message, et une branche autre que main"; exit 1; }
npx tsc --noEmit -p . || exit 1
signature=${SIGNATURE:-}
git add -A
git diff --cached --quiet || git commit -qm "$message [skip ci]${signature:+

$signature}" || exit 1
git push -q -u origin "$branche" || exit 1
commit=$(git rev-parse HEAD)
gh api -X POST "$depot/actions/workflows/apercu.yml/dispatches" -f ref="$branche" || exit 1
until id=$(gh api "$depot/actions/workflows/apercu.yml/runs?head_sha=$commit" --jq '.workflow_runs[0].id // empty') && [ -n "$id" ]; do sleep 3; done
until [ "$(gh api $depot/actions/runs/$id --jq .status)" = completed ]; do sleep 5; done
gh api $depot/actions/runs/$id --jq '"Aperçu : " + .conclusion'
