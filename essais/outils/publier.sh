#!/bin/bash
# Publie : enregistre, pousse sur la branche de travail, fusionne dans main, puis attend la fin des essais de GitHub.
# Usage : essais/outils/publier.sh "Ce qui change" [complet]
# À lancer en tâche de fond : de 15 minutes à plus d'une heure avec « complet ».
cd "$(dirname "$0")/../.." || exit 1
message=$1; branche=$(git branch --show-current); depot=repos/remimoty/nisshin
[ -n "$message" ] && [ "$branche" != main ] || { echo "Il faut un message, et une branche autre que main"; exit 1; }
echo "Dépôt privé : $(gh api $depot --jq .private) (si oui, attention aux minutes gratuites)"
signature=${SIGNATURE:-}
git add -A
git diff --cached --quiet || git commit -qm "$message [skip ci]${signature:+

$signature}" || exit 1
git push -q -u origin "$branche" || exit 1
git fetch -q origin main && git checkout -q main && git merge -q --ff-only origin/main \
  && git merge -q --no-ff "$branche" -m "$message${2:+ [essai complet]}${signature:+

$signature}" && git push -q origin main || { git checkout -q "$branche"; exit 1; }
git checkout -q "$branche"
commit=$(git rev-parse origin/main)
until id=$(gh api "$depot/actions/workflows/v2.yml/runs?head_sha=$commit" --jq '.workflow_runs[0].id // empty') && [ -n "$id" ]; do sleep 5; done
until [ "$(gh api $depot/actions/runs/$id --jq .status)" = completed ]; do sleep 15; done
gh api $depot/actions/runs/$id/jobs --jq '.jobs[] | "\(.conclusion) \(.name) \(.id)"'
for tache in $(gh api $depot/actions/runs/$id/jobs --jq '.jobs[] | select(.conclusion == "failure") | .id'); do
  echo "== $tache"; gh api $depot/actions/jobs/$tache/logs | sed 's/^[^ ]* //' | grep -B12 "##\[error" | cut -c1-300
done
gh api $depot/releases/tags/nisshin --jq '.name + ", " + .assets[0].updated_at'
