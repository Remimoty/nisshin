#!/bin/bash
# Publie : enregistre, pousse sur la branche de travail, fusionne dans main, puis attend la fin des essais de GitHub.
# Usage : essais/outils/publier.sh "Ce qui change" [complet]
# À lancer en tâche de fond : 10 minutes si seuls des écrans ont changé, 15 sinon, plus d'une heure avec « complet ».
# Entre accolades : bash le lit alors d'un bloc. Sinon, le modifier pendant qu'il tourne lui fait rejouer une partie, et publier deux fois.
{
cd "$(dirname "$0")/../.." || exit 1
message=$1; branche=$(git branch --show-current); depot=repos/remimoty/nisshin
[ -n "$message" ] && [ "$branche" != main ] || { echo "Il faut un message, et une branche autre que main"; exit 1; }
echo "Dépôt privé : $(gh api $depot --jq .private) (si oui, attention aux minutes gratuites)"
signature=${SIGNATURE:-}
git add -A
git diff --cached --quiet || git commit -qm "$message [skip ci]${signature:+

$signature}" || exit 1
git push -q -u origin "$branche" || exit 1
git fetch -q origin main
# Ce qui parle à Android, ou garde les données, passe toujours par tous les essais du téléphone.
sensible='^(android/|\.github/|essais/|index\.html|public/|package|vite\.config|src/main\.tsx|src/composants/(GarderMaVoix|LecteurDeVoix|Seconde|Lecture)|src/widget/|src/sons/|src/film/|src/outils/(telephone|sante|agenda|rappels|messages|copie|filet|base|journal|memoire|nettoyage|archives|photos|souvenirs|ludique|pastilles|secondes|prises|lecture|enregistreur|voix|fichiers|remise|ia|listesGardees|reserve|pochettes|fusion|synchro|echange)\.ts)'
# Par rapport à ce qui est en ligne, pas à main : une publication arrêtée en route n'a pas fini ses essais.
enligne=$(gh api "$depot/actions/workflows/v2.yml/runs?branch=main&status=success&per_page=1" --jq '.workflow_runs[0].head_sha // empty')
# Et une fois sur six, même les autres : ce qu'un navigateur ne montre pas ne doit pas s'accumuler.
suite=$(git log --first-parent -5 --format=%s origin/main | grep -c '\[rapide\]')
rapide=
if [ -z "$2" ] && [ "$suite" -lt 5 ] && ! git diff --name-only "${enligne:-origin/main}" "$branche" | grep -v '^essais/navigateur\.cjs$' | grep -qE "$sensible"; then
  rapide=" [rapide]"
fi
echo "Chemin : ${rapide:-tous les essais}"
git checkout -q main && git merge -q --ff-only origin/main \
  && git merge -q --no-ff "$branche" -m "$message$rapide${2:+ [essai complet]}${signature:+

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
exit
}
