# Nisshin 日新

Un journal quotidien : des tuiles à remplir, un récit à dicter, le cercle des proches et des courbes. L'app tourne sur
Android (APK), sur iPhone et sur ordinateur (page web à installer). Tout reste chez soi : il n'y a ni compte ni serveur.

L'app n'est pas publique : elle se donne par une adresse secrète, hébergée par Cloudflare Pages.

- **iPhone :** l'adresse elle-même, à ouvrir dans Safari.
- **Android :** `https://apk.` + le secret + `.pages.dev/nisshin.apk`. Cette adresse ne contient que l'APK : le lien télécharge
  toujours. L'APK reste aussi joint à la page.

L'adresse n'est écrite nulle part ici : c'est `https://` + le secret GitHub `NISSHIN_ADRESSE` + `.pages.dev`.

## Où se trouve quoi

La page est écrite en TypeScript avec React ; Motion fait les animations. Un fichier par page ou par sujet, en français.

| Dossier | Contenu |
| --- | --- |
| `src/App.tsx` | le point de départ : quelle page afficher |
| `src/pages` | une page de l'app par fichier ; `reglages` pour les menus des réglages |
| `src/composants` | les morceaux communs : boutons, menus, champs, curseurs |
| `src/donnees` | les questions, œuvres, mots, traductions, et les choix des réglages |
| `src/outils` | le journal, les dates, la météo, la copie, la langue, le lien avec Android |
| `src/animations` | l'ouverture, l'orbe, la carte du Cercle, les cadres et les éclats de chaque mouvement |
| `src/sons` | la musique Nisshin (calculée, sans fichier audio) et les sons au toucher |
| `src/widget` | les images du widget Android |
| `src/ordinateur` | l'application de bureau : barre de gauche, tableau de bord, colonnes, clavier, et le fichier partagé avec le téléphone |
| `src/univers` | les cinq univers graphiques, un dossier chacun, et ce qu'ils partagent |
| `src/style` | les couleurs et les styles |
| `android/app` | l'enveloppe Android en Java : micro, agenda, rappels, verrou, Google Drive |
| `android/widget` | le widget de l'écran d'accueil |
| `essais` | les essais automatiques, sur navigateur et sur Android simulé |

Pour changer…

| … quoi | c'est ici |
| --- | --- |
| une question ou ses réponses | `src/donnees/themes.ts` (attention : les intitulés servent de noms de rangement) |
| un mot du jour ou sa phrase | `src/donnees/mots-francais.txt`, une ligne par mot |
| une traduction | `src/donnees/anglais.txt` |
| ce qu'une courbe montre | `src/donnees/statistiques.ts` |
| les questions de la version rapide | `src/outils/panneaux.ts` |
| les trois questions d'un jour de travail, et ce que l'agenda fait deviner | `src/outils/journee.ts` |
| ce que la montre remplit, par Health Connect | `src/outils/sante.ts`, et `Sante.java` pour la lecture |
| la capsule, les expériences, les voyages, la remise à zéro | `capsule.ts`, `essai.ts`, `voyages.ts` et `remise.ts`, dans `src/outils` |
| ce que l'IA du téléphone range, et sa consigne | `src/outils/ia.ts`, et `Ia.java` pour lui parler |
| une découverte gagnée avec les habitudes | `src/donnees/decouvertes.txt` (ne pas changer les numéros) |
| les sortes de graines et leurs étapes | `src/outils/graines.ts` (ne pas changer les clés) |
| les adages du matin, et quand chacun se dit | `src/donnees/adages.txt` et `src/outils/phrases.ts` ; leurs traits de pinceau dans `public/pinceau` |
| reconnaître les prénoms et les liens | `src/outils/proches.ts`, la liste `src/donnees/prenoms.txt` ; l'écran, `src/pages/MesProches.tsx` |
| remplir la bibliothèque d'un coup | `src/pages/MesTitres.tsx` et `Remplir.tsx` ; lire un récit, `src/outils/titres.ts` ; lire un fichier, `src/outils/listes.ts` ; une saga ou un artiste, `src/outils/ensembles.ts` |
| « Ses autres albums, films, livres » | `src/composants/SesAutres.tsx`, `src/pages/AutresOeuvres.tsx`, et `autresDe` dans `src/outils/ensembles.ts` |
| le rangement par artiste ou par année | `src/pages/ParPersonne.tsx` ; les tris, `src/pages/Finies.tsx` |
| mes artistes et le Hall of Fame | `src/outils/artistes.ts`, `src/composants/MonArtiste.tsx`, `src/pages/HallOfFame.tsx` |
| le rayon « Musique », et l'import des playlists (Tidal) | `src/pages/musique` ; `src/outils/reserve.ts` (ce qu'on garde), `src/outils/tidal.ts` (lire, deviner, comparer), `src/outils/pochettes.ts` (les images) |
| l'échange entre le téléphone et l'ordinateur | `src/outils/echange.ts` (quand), `synchro.ts` (depuis où), `fusion.ts` (réunir), `src/ordinateur/fichier.ts`, et `Copie.java` |
| le haut d'un rayon de la bibliothèque | `src/composants/EnTeteDeListe.tsx` |
| les morceaux, les instruments, les accordages | `src/outils/morceaux.ts`, `src/pages/morceaux`, `src/donnees/accordages.ts` ; les prises, `src/outils/prises.ts` |
| l'arbre et les âges du Cercle | `src/outils/famille.ts` (les liens), `src/outils/arbre.ts` (les places), `src/animations/etages.ts` (la carte par générations), `src/pages/cercle` |
| les envies lues dans un récit | `src/outils/envies.ts`, `src/pages/EnviesDuRecit.tsx` |
| choisir plusieurs choses à la fois | `src/composants/BarreDeChoix.tsx` |
| la visite du début et le guide | les textes, `src/donnees/guide.ts` ; les écrans, `src/composants/Visite.tsx` et `src/pages/Guide.tsx` |
| les notifications ludiques | les réglages et le choix des questions, `src/outils/ludique.ts` ; les questions, `src/outils/questions.ts` et les listes « à trouver » de `src/donnees` ; Android, `Ludique.java` |
| les trois cases sous les habitudes | `src/composants/CasesDuJour.tsx`, et `places.ts` pour ce qui est en grand ou en petit |
| les quêtes | `src/donnees/quetes.txt` (numéro, « f » si elle se filme, puis les textes) et `src/outils/quetes.ts` |
| ce que l'app propose d'enlever | `src/outils/alleger.ts` |
| la seconde filmée | `src/composants/Seconde.tsx` et `src/outils/secondes.ts` |
| le bingo | `src/pages/planner/Bingo.tsx`, `src/outils/bingo.ts` et les idées de `src/donnees/bingo.txt` |
| le tirage à l'aveugle, secouer | `src/outils/aveugle.ts`, `src/outils/secouer.ts` |
| les pastilles NFC | `src/outils/pastilles.ts`, `src/pages/reglages/Pastilles.tsx` ; Android, `Pastille.java` |
| la voix qui raconte | ce qu'elle dit, `src/outils/raconter.ts` et `src/donnees/tableaux-dits.txt` ; la lecture, `src/outils/lecture.ts` et `src/composants/Lecture.tsx` ; le soir, `src/pages/MaJournee.tsx` ; Android, `Parole.java` |
| envoyer ses titres ailleurs | `src/outils/envoyer.ts` (une destination par appli) et `src/pages/Envoyer.tsx` |
| le carnet de santé | `src/outils/carnet.ts` (domaines, agenda, à refaire) et `src/pages/planner/Carnet.tsx` |
| un univers, ou en ajouter un | `src/outils/univers.ts` (nom, couleurs) et son dossier dans `src/univers` ; ce qu'il reçoit, `contrat.ts` ; ses polices, `public/univers` |
| l'onglet Planner | une page par partie dans `src/pages/planner` ; `src/outils/planner.ts`, `astres.ts` (ciel), `budget.ts` et `releve.ts` (banque) |
| les catégories d'un relevé, et ce qui s'y range seul | `src/donnees/categories.ts` ; l'écran, `src/pages/planner/ReleveDeBanque.tsx` |
| mes phrases en japonais | `src/outils/japonais.ts` et `Traducteur.java` ; leurs traits, `public/pinceau/tous` |
| la relecture d'une phrase | `src/outils/francais.ts` ; les mots, `public/francais.bin`, fait par `essais/outils/mots.mjs` |
| les affirmations toutes prêtes | `src/donnees/affirmations.ts` (le texte français sert de nom de rangement) |
| la carte du monde | `public/monde/pays.json`, fait par `essais/outils/carte.mjs` |
| les régions et les villes | `public/monde/regions`, faites par `essais/outils/regions.mjs` (Natural Earth, domaine public) |
| l'atlas des rêves | `src/outils/reves.ts` (motifs, mise en place) et `src/pages/Atlas.tsx` |
| le film de saison | `src/film` (scénario, dessin, lecteur) et `src/pages/Film.tsx` |
| les widgets composés | `src/widget/mien.ts`, `src/pages/reglages/MesWidgets.tsx` et `Mien.java` |
| le temps d'écran, les repas | `Ecran.java`, `Sante.java` et `src/outils/sante.ts` |
| le mot de l'année, le portrait de goûts | `src/outils/annee.ts` et `gouts.ts`, `src/composants/MotDeLAnnee.tsx`, `src/pages/Gouts.tsx` |
| ce que « Loisirs » range dans la bibliothèque | `src/outils/bibliotheque.ts` et `src/composants/OeuvresDuJour.tsx` |
| l'export en texte | `src/outils/emporter.ts` |
| les curiosités des pays | `src/donnees/pays.txt` et `src/outils/pays.ts` ; l'Écosse a son tracé à part, `src/donnees/ecosse.ts` |
| les tableaux à l'encre | `src/animations/tableau.ts` |
| les films et les albums de l'accueil | `src/donnees/plans.txt` et `pochettes.txt` ; le dernier mot est la page Wikipédia en anglais |
| les emblèmes et leur ouverture | `src/animations/logos` ; les couleurs du daruma dans `src/donnees/darumas.ts` |
| les données fictives | `src/donnees/fictif.ts` |
| les choix d'un réglage | `src/donnees/reglages.ts` |
| la façon de trier un récit | `src/donnees/regles.ts` |

## Fabriquer et essayer

- `npm install` puis `npm run dev` : voir l'app pendant qu'on la modifie.
- `npm run build` : la version finale, dans `dist`. Quatre polices sont alors téléchargées, car leur licence interdit de
  les redistribuer dans ce dépôt.
- `npm run build && npm run essai` : tout essayer (demande Playwright).
- `essais/outils` : essayer un morceau, regarder l'app en images, ajouter un dessin, publier. Le mode d'emploi est en haut de
  chaque fichier.
- Chaque envoi sur `main` publie l'APK et la page sur Cloudflare, après un essai court. Écrire `[essai complet]` dans le message
  de l'envoi fait aussi vérifier le verrou, la copie chiffrée, la dictée et l'agenda.

## Sécurité

- La page ne peut joindre que la météo (Open-Meteo), qui reçoit la position arrondie de la ville choisie, et des
  bibliothèques d'affiches (TMDB, TVmaze, Open Library, MusicBrainz, Wikipédia), qui reçoivent les titres seulement si on a demandé les
  affiches, ou des films et des albums à l’accueil. Android et la règle de sécurité de la page (CSP) le vérifient chacun de leur côté.
- La dictée passe par le service vocal du téléphone, souvent celui de Google.
- Le sommeil et les pas se lisent dans Health Connect (Android 14 et plus), si la personne connecte sa montre. L'app n'y écrit
  rien ; ils entrent dans le journal, donc dans la copie.
- L'IA est celle du téléphone (Gemini Nano) : le récit n'en sort pas. La bibliothèque de Google qui y mène voudrait envoyer des
  statistiques d'usage ; le service qui les envoie est retiré de l'app.
- Mes phrases se traduisent sur le téléphone : il télécharge ses langues chez Google une fois, quand on le demande, et rien ne lui est envoyé.
- Le relevé de banque se lit sur le téléphone, et seules les dépenses gardées entrent dans le journal, donc dans la copie.
- La copie sur Google Drive peut être chiffrée par un mot de passe ; il n'est gardé nulle part.
- L'ordinateur lit et écrit cette même copie, dans le dossier que Google Drive tient à jour. Chiffrée, il en redemande le mot de passe une fois et n'en garde qu'une clé, que la page ne peut pas ressortir.
- Les photos du jour et les états passés du journal vivent dans la base du navigateur (`src/outils/base.ts`), à côté du
  journal. Ils partent avec la copie, sur Drive ou par mail. Des photos, seule la vignette part : la version de 800 pixels reste sur le
  téléphone.
- La pièce jointe du mail passe par `PieceJointe.java` : un seul fichier, en lecture, pour la seule appli choisie.
- Le widget ne contient que l'avancement de la journée et le mot du jour.
- Un rappel ne montre qu'une phrase toute faite, sauf si on active les rappels personnels (`src/outils/messages.ts`). C'est `Rappel.java` qui le pose.
- Les données fictives ont leur propre place : le vrai journal n'est alors ni lu, ni changé, ni copié.
- Une sauvegarde relue est triée champ par champ (`src/outils/nettoyage.ts`) avant d'entrer dans l'app.
- `TMDB_CLE`, secret GitHub facultatif, sert aux affiches et aux genres des films et des séries. Elle finit dans la page : c'est une clé de lecture seule.
- La clé qui signe l'APK n'est pas dans ce dépôt : c'est le secret GitHub `NISSHIN_CLE`.

## À ne jamais changer

Sinon le journal des téléphones serait perdu : la clé `nisshin2.journal`, l'identifiant Android `fr.nisshin.app2`,
l'adresse de la page dans `MainActivity.java`, les intitulés français des questions, et le nom du fichier
`.github/workflows/v2.yml`, dont le compteur donne le numéro de version.

## Les voix

Le moteur est sherpa-onnx (Apache 2.0), qui contient eSpeak NG (GPL 3) pour la prononciation. Les voix viennent du projet Piper : Jessica et Pierre (UPMC), Claire
(SIWIS), Tom, Amy et Ryan. Elles se téléchargent sur le téléphone, à la demande, et rien de ce qui est dit n'en sort.
