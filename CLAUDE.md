# Carnet de bord de Nisshin

Pour Claude : ce que des dizaines de versions ont appris. `LISEZMOI.md` dit où se trouve quoi ; ici, comment travailler.
**Ce dépôt est parfois public** : jamais d'adresse mail, d'adresse secrète de l'app, de clé, ni de détail sur la vie de la
personne, ici comme dans les messages d'enregistrement.

## Travailler avec la personne

- Elle ne code pas. Répondre en français, en la tutoyant, court et franc. Commencer par le résultat, sans annoncer qu'on va vérifier plutôt que deviner. Dire ce qui n'a pas été vérifié.
- Correction ou petit réglage : coder directement. Nouvel écran ou nouvelle fonction : donner son avis, montrer une maquette en
  image, et attendre l'accord.
- Pendant le travail, une phrase quand une étape importante est franchie, pas plus. À la fin : les deux liens, ce qui change, quoi vérifier.
- « Ne code rien pour l'instant » se respecte à la lettre : répondre, proposer, attendre.
- Regrouper toutes les demandes d'un message dans une seule publication. `publier.sh` choisit seul : une dizaine de minutes si seuls des écrans ont
  changé (`[rapide]`), un quart d'heure ou plus si Android ou les données sont touchés. Un fichier qui garde ou envoie des données s'ajoute à `sensible`.
- Un essai complet se demande avant de le lancer. Il vaut la peine quand on touche à la copie, au chiffrement, au verrou ou
  au Java ; une fois par mois au plus si le dépôt est privé.
- Une idée paraît mauvaise ou de trop : le dire en deux phrases et attendre qu'elle tranche, sans coder cette partie. Le but
  est que l'app serve chaque jour, pas qu'elle grossisse.
- Elle veut une version dès qu'elle a une idée. Si le dépôt est privé, prévenir quand le quota de GitHub s'épuise.

## Goûts et ergonomie

- Peu de pictogrammes et de cadres : ranger dans les filtres ou les réglages plutôt qu'ajouter un bouton.
- Rien ne doit bouger, scintiller, déborder ni se coller. Laisser respirer entre un champ et ce qui le suit.
- Retour enlève une seule couche à la fois et ramène là d'où l'on vient (`id="back"`, que le geste d'Android touche ;
  le dernier de la page gagne, donc une fenêtre ouverte passe avant l'en-tête). Toute fenêtre nouvelle s'essaie avec ce geste.
- Toute nouveauté importante se coupe dans les réglages. Sérieux et sobre, jamais mignon.
- Les rappels ne citent que du positif.

## À ne jamais casser

- Clé `nisshin2.journal`, identifiant `fr.nisshin.app2`, adresse de la page dans `MainActivity.java`, intitulés français des
  questions, noms des dessins de `pictos.ts`, nom de `.github/workflows/v2.yml` (il donne le numéro de version).
- Un champ nouveau du journal entre aussi dans `src/outils/nettoyage.ts`, sinon une copie restaurée le perd.
- Le journal s'écrit deux fois : dans la mémoire de la page, et dans la base par `filet.ts`. Android écrit la première sur le disque quand il
  veut, parfois une minute après : tuée d'un coup, l'app perdait la dernière saisie.
- Ce qui pèse (photos, archives) va dans `src/outils/base.ts`, pas dans le journal : sa mémoire est petite.
- L'APK a sa propre règle de sécurité (`CSP` de `MainActivity.java`), plus stricte que celle d'`index.html` : la carte et le pinceau y ont été
  bloqués une version entière. `essais/navigateur.cjs` applique maintenant les deux ; ne pas l'enlever.
- Une adresse nouvelle s'ajoute à trois endroits : CSP d'`index.html`, puis `REACHABLE` et `CSP` de `MainActivity.java`.
- Aucun texte sans sa ligne dans `src/donnees/anglais.txt` (`français|anglais`, sans doublon).
- Les polices Fontshare ne se déposent pas ici. Les images de films et de pochettes non plus : elles se cherchent en ligne.

## Faire et vérifier

1. Coder : TypeScript et React, noms et commentaires en français, petits fichiers. Pas de dépendance de plus sans raison.
2. Mettre en forme : `prettier --print-width 120 --arrow-parens avoid --write src essais`.
3. `essais/outils/essayer.sh` avec les essais touchés. Ajouter un essai pour tout bug corrigé.
4. `node essais/outils/regarder.cjs` : **regarder vraiment les images**, en sombre, en clair, et en 360x640.
   `entetes.cjs` si le haut des pages a changé ; `parcourir.cjs` quand beaucoup a bougé : il touche chaque bouton et fait Retour (un univers se
   donne en dernier : `360x640 fr 100 sumi`).
5. Changement qui se juge à l'œil : `essais/outils/apercevoir.sh "Ce qui change"` d'abord, donner l'adresse `apercu.…`, attendre « c'est bon », et corriger là.
   Retouche minime et évidente : publier directement. Un doute : demander en une phrase si elle veut l'aperçu.
   Puis `essais/outils/publier.sh "Ce qui change"` en tâche de fond. `[skip ci]` évite un passage inutile sur la branche.
6. Vérifier que la version publiée est la nouvelle avant de donner les liens. L'adresse n'est pas ici : elle est dans la
   conversation, ou à demander.

## Pièges déjà rencontrés

- Le quota de GitHub Actions d'un dépôt privé part vite (2 000 minutes par mois). Un dépôt public n'en a pas.
- Un sélecteur `main > .panel` cesse de marcher dès qu'on emballe le panneau dans autre chose.
- `position: fixed` accroché en bas remonte avec le clavier : placer depuis le haut avec `--H`.
- Le minificateur retire `backdrop-filter` si l'on écrit aussi la version `-webkit-` : n'écrire que la normale.
- Les unités `cqw` et `cqh` se lisent sur l'ancêtre, jamais sur le conteneur lui-même.
- Un volet s'affiche hors de `#racine` ; deux volets à la fois se voient l'un à travers l'autre.
- Safari ne laisse pas créer de vrais touchers dans un essai, et finit ses textes par un retour à la ligne.
- Dans les essais Android, `adb` est administrateur : pour prouver qu'un accès est refusé, passer par `su 2000`.
- La montre (`sante.ts`) ne remplit que les cases vides et les siennes. Un jour qu'elle seule a rempli n'est pas « écrit » :
  passer par `themesEcrits`. Elle ne coche jamais « Marche ».
- Repartir de zéro (`remise.ts`) lâche Drive **avant** d'effacer : sinon la première saisie écraserait la bonne copie. Un réglage
  nouveau s'ajoute à sa liste `REGLAGES`, sinon il se perd. Ce qui ne se rattrape pas passe par `MotCle.tsx`.
- L'IA du téléphone s'appelle « Shin » à l'écran (新, la moitié de 日新) ; le mot « IA » ne reste que dans les réglages. Elle (`ia.ts`, `Ia.java`) range bien et résume platement : elle recopie, elle n'écrit pas, et ne parle que si on
  l'appelle. Une réponse qui invente ou oublie est jetée pour le tri par mots-clés. Ses statistiques vers Google sont coupées
  dans `AndroidManifest.xml` ; la fabrication échoue si elles reviennent. Aucun émulateur ne l'a.
- `useJournal` rend le même objet, mais un résultat calculé (`decouverte()`…) est neuf à chaque dessin : dans un `useEffect`, dépendre
  de sa clé, sinon la page se redessine sans fin.
- La phrase du matin (`phrases.ts`) couvre l'app environ cinq secondes et rend `#racine` inerte. Les essais du navigateur la notent comme
  déjà dite (`PHRASE_DITE`, avec `phraseRare`), sauf avec `phrase: true`. La même revient à chaque ouverture : c'est voulu, pour la retenir. Le Planner la
  ramène à une fois par jour ; elle ne se coupe pas.
- La vague entre les pages (`animations/vague.ts`) : trois rangs dessinés une fois, puis seulement déplacés. Ne rien y recalculer en route.
- Le Planner (`src/pages/planner`) écrit tout dans un seul champ du journal, `plan`, trié par `PLANNER` dans `nettoyage.ts`. Coupé, il ne
  doit rien laisser derrière lui. Un adage nouveau demande ses tracés : `essais/outils/pinceau.mjs`, et une vérification au dictionnaire.
- Retour remonte `chemin` (`navigation.ts`) : `allerVoir` ajoute un pas, `ouvrir` (barre du bas) repart de zéro. Seul l'accueil n'a pas
  de `#back` : c'est de là qu'Android quitte l'app. Une page qui plante est remplacée par `Secours.tsx`, le menu reste.
- « Ses autres albums, films, livres » (`SesAutres.tsx`) : le dessin est commun ; `AutresOeuvres.tsx` range aussitôt, `MesTitres.tsx` attend « Ranger » (`joint`).
  Rien ne se cherche avant d'avoir déplié. Ce qui porte une note, une date ou un avis ne s'enlève ni ne recule d'un toucher. Ni séries ni jeux.
- « Artiste », « Réalisateur » et « Auteur » sont des tris (`ParPersonne.tsx`), pas un réglage : trier par autre chose remontre chaque titre seul. Par année, un
  titre par année. Chaque rayon retient son tri (`tris`) ; celui des albums part sur « Artiste ». Tant que trop de noms manquent, rien ne se regroupe.
- Après « tous les albums de X », un nom qui suit est un autre artiste (`avant`, dans `titres.ts`), ou un titre si on ne lui trouve rien (`peutEtre`). MusicBrainz muette
  et un seul album chez Wikipédia : c'est une panne, pas une discographie.
- Le calendrier marque d'un trait les jours travaillés (`jourConnu`) ; un jour jamais dit reste sans rien. `retenirLeTravail` garde ceux que l'agenda a devinés, sur
  sept jours, sauf s'ils sont écrits. Un univers reçoit `travail` dans sa case du mois.
- Mes artistes (`artistes.ts`, `j.artistes`) : une note à eux, et cinq places. Un rang touché est fixe ; les places libres vont aux mieux notés, sans rien écrire.
  Le Hall of Fame a trois tailles (`tailleVitrine`) et des étagères qu'on cache (`j.vitrine`), réglées là seulement.
- Choisir plusieurs (`BarreDeChoix.tsx`) : la barre prend la place du menu, Retour la quitte d'abord, « Annuler » reste huit secondes. Ce qui porte une note, une date
  ou un avis se demande avant. Dans le Cercle, « Choisir » est au bout des groupes : l'appui long y décroche déjà une bulle.
- « Musique » est un seul rayon à quatre vues (`pages/musique`) : Artistes, Albums, Titres, Je joue. Dans le code, `onglet` garde `ARTISTE`, `Album` ou `MORCEAU`,
  et `cote` dit Titres ou Je joue. L'artiste est au centre, pas la playlist : l'app ne joue pas la musique, elle n'imite pas un service d'écoute.
- Le haut de chaque rayon (`EnTeteDeListe.tsx`, `vues` pour le dessin doré de la musique) tient sur une ligne, **dans le panneau**, jamais en haut de la page : le titre, qui s'ouvre quand il y a le choix, la
  loupe, le dessin doré qui mène aux autres vues, et les outils. En 360 px, un dessin de plus couperait le titre.
- Les pochettes des titres (`pochettes.ts`) se demandent à MusicBrainz par codes ISRC, soixante d'un coup ; par leur nom seulement ce qu'on regarde. La clé est
  l'album, pas le titre. Elles sont dans la base du téléphone (`pochettes`), jamais dans la copie. Tidal ne donne pas ses images sans clé.
- La version ordinateur est la même page web, au-delà de 1 000 px (`src/ordinateur`), chargée à part, jamais dans l'APK. Elle doit ressembler à une application de bureau, pas à un
  téléphone étiré : toute la largeur, barre de gauche (`Lateral.tsx`), tableau de bord à la place de l'accueil et des tuiles (`TableauDeBord.tsx`), fiches dans un volet à droite. `usePC()`
  donne ces pièces à `App.tsx` et vaut `null` ailleurs. `data-large` sur la page, `data-page` sur `main` ; `colonnes.ts` range les panneaux, et un panneau ne change pas de colonne quand on
  en ouvre un autre. Un univers garde sa colonne unique. Une page nouvelle se regarde aussi en 2560x1080 et 1366x768.
- Une question qui n'a de sens qu'après une réponse s'inscrit dans `SEULEMENT_SI` ; une qu'on ne pose plus, dans `RETIREES` (`themes.ts`), pour que les jours écrits se relisent. Une réponse
  retirée d'une liste reste visible les jours où elle a été donnée. Une question de plus parmi les principales empêche une tuile d'être finie, sauf dans `A_LA_CARTE` (`avancement.ts`).
- La marche comptée par la montre n'a pas de fiche à elle : toucher la bulle ou la ligne ouvre la même, déjà remplie ; refermée sans rien changer, elle ne laisse rien.
- Un dessin de grille ou de liste montre où l'on est ; son nom dit où il mène.
- L'échange téléphone-ordinateur : le fichier de la copie, rien d'autre. Android le relit (`copieRelire`, sans le télécharger s'il n'a pas bougé) ; l'ordinateur l'ouvre dans le dossier
  de Google Drive (`ordinateur/fichier.ts`, Chrome et Edge seulement). `echange.ts` lit, réunit, puis écrit ; `synchro.ts` retrouve le dernier point commun (`synchro` dans le fichier : qui a
  écrit, son numéro, ce qu'il avait lu) ; `fusion.ts` réunit à trois. **Dans le doute, on garde.** Une liste nouvelle du journal s'y réunit par `id`, `name` ou `title` ; si c'est la place qui
  compte, l'inscrire dans `PAR_PLACE`, et ce qui ne se coupe pas dans `ENTIER`. Rien ne s'ajoute sous une fenêtre ouverte : elle désigne un titre par sa place.
- Ce qui passe du téléphone à l'ordinateur et pas : voix, secondes filmées, grandes photos et prises restent sur leur appareil, comme pour la copie.
- R8 élague le Java (`proguard.pro`), dans la version d'essai aussi : ce qui passe les essais est ce qui se publie. Une bibliothèque appelée par son nom ou par du C++ s'y ajoute.
- Découper la page en morceaux chargés plus tard a été mesuré : l'ouverture en devient plus lente, pas plus rapide. Ne pas recommencer.
- Les tracés au pinceau (`public/pinceau/*.bin`) sont rangés par `essais/outils/traits.mjs`, relus par `outils/traits.ts`.
- Ma réserve (`reserve.ts`, lue par `tidal.ts`) : titres et playlists d'un fichier de TuneMyMusic, dans la base et dans la copie (`maReserve`) ; ce que la personne en a
  décidé est dans le journal (`j.reserve`). Un nouvel import suit le service (ajouts et départs), sans ramener ce qu'elle a ôté (`ote`, `faits`) ni redemander ce qui a
  sa réponse (`dest`, `vus`). Une playlist d'un seul artiste va sur sa page ; dans le doute, on demande. Les favoris s'appellent « Likes » (`LIKES`).
- Les morceaux (`morceaux.ts`, `pages/morceaux`) ont leur liste, pas la bibliothèque. Une seule fiche, qu'il soit écouté (`e`) ou joué (`j`, une fois par instrument).
  Supprimé d'un côté, il reste de l'autre. Les prises et la photo de la tablature (`prises.ts`) sont dans la base du téléphone, jamais dans la copie.
- **Ce qui vient d'ailleurs (images, titres, listes) va toujours au plus vite**, c'est une demande ferme : une question groupée plutôt qu'une par œuvre, prendre de l'avance app ouverte, garder ce
  qu'on a reçu, montrer ce qui est sûr sans attendre le reste. Seule limite : si quelque chose d'autre en pâtit (batterie, données, autre écran, politesse due à une base), poser la question avant.
  Une source nouvelle donne son `lot` dans `SOURCES` (`sources.ts`) : seize œuvres par question ; une case vide se cherche ensuite seule. L'essai `vitesse` compte les questions. Une base qui refuse ne met en pause que son rayon (`reprises`, `affiches.ts`).
- Réimporter un fichier ne double rien : un titre garde son ancien numéro même si le service l'a changé (`reprendreLesNumeros`), deux fois le même dans une playlist n'en font qu'un (`sansDoubles`), et un
  morceau porte le numéro du fichier (`lu-…`), pour que le téléphone et l'ordinateur ne le rangent pas chacun de leur côté.
- Un titre se cherche dans cet ordre : mes albums (`DansMesAlbums.tsx`), mes playlists, puis en ligne. Les titres d'un album (`pistes.ts`) ne se demandent qu'une fois, et
  d'avance : douze secondes après l'ouverture, et dès qu'un album entre, derrière les images.
- Un accordage s'écrit « D A D G B E », de la grave à l'aiguë ; `pareils` compare dièses et bémols. Les listes sont dans `donnees/accordages.ts`.
- L'arbre (`famille.ts` pour les liens, `arbre.ts` pour les places) : on n'écrit que `parents` et `couples`, tout le reste se déduit ; `freres` ne sert que
  tant qu'aucun parent n'est connu (une « souche » sans nom les tient, jamais montrée). Ce qui est sûr s'affiche, ce qui est probable se demande (`suppositions`), et un « non » se retient (`pas`). Un couple est noté chez un seul des deux.
  Chacun est désigné par son nom du Cercle, moi par `MOI` ; renommer passe par `renommerDansLArbre`, ôter par `oterDuCercle`. Deux parents du même prénom : le
  second s'écrit avec son nom. Un mort n'a plus ni anniversaire ni rappel. `cache` ôte quelqu'un de la carte, pas de l'arbre.
- La carte du Cercle a deux formes (`etages.ts`) dès que deux proches sont reliés, à moi ou entre eux : bulles de loin, générations de près ; `approche` mêle les deux places, et la
  bulle sous les doigts ne bouge pas (`glissement`, dans `zoom.ts`). Sans lien de famille, ou un seul groupe montré, c'est l'ancien plan.
- Sous moi, les amis par niveaux (`NIVEAUX`), en foyers : un enfant va sous ses parents, pas à son étage. Une bulle est petite pour un enfant ou une
  connaissance, sauf si `prio` est écrit.
- MusicBrainz répond « 503 » plus d'une fois sur deux, parfois déguisé en coupure : toujours passer par `musicbrainz()` (`sources.ts`), qui insiste et sert d'abord
  ce qu'on attend devant l'écran. Ce qu'elle a donné se garde (`listesGardees.ts`). D'ici, elle répond à un vrai navigateur, pas à `curl`.
- Glisser quelqu'un sur quelqu'un : `prise.ts` sur la carte, `useGlisser` (`Glisser.tsx`) ailleurs ; ce qui reçoit porte `data-cible`. Le clic qui suit un
  glissement est avalé, mais 60 ms seulement : au-delà, c'était le toucher suivant qui se perdait.
- Un cadre à l'encre ou en grains est un calque dans le panneau : un panneau qui défile l'emporte avec lui. Faire défiler une liste à l'intérieur.
- Les envies d'un récit (`envies.ts`) : il faut une envie et une œuvre ; dans le doute, rien. « Dune 3 » se cherche dans la saga. Une phrase qui n'est qu'une envie
  va dans la bibliothèque, pas dans la journée, et rien de ce qu'elle dit n'est noté comme fait.
- Dans le top 5, un titre déjà classé échange sa place ; seul un nouveau pousse les autres.
- « Photo ou film » ouvre la caméra de l'app aussitôt (`Seconde.tsx`, `lesDeux`) ; la galerie est derrière « Mes photos ». Un jour passé n'a que la galerie. Une image tenue en
  mémoire (`blob:`) ne s'affiche pas avec la règle de sécurité : l'écrire en entier (`enGrand`).
- Un `backdrop-filter` en plein écran sous une animation se recalcule à chaque image : c'est lui qui faisait ramer le pinceau. Les traits,
  eux, s'écrivent sur une toile (`Pinceau.tsx`).
- Un bouton qui disparaît dès qu'on le touche laisse l'appui tomber sur ce qui est derrière : agir au clic, pas au `pointerdown`.
- Une couleur posée par `var(--k)` sur un parent qui n'a pas `--k` ne s'hérite pas : l'écrire sur l'élément qui la porte.
- Les signes du zodiaque sont dessinés (`signes.ts`) : en texte, Samsung en ferait des emojis.
- Une dépense qui revient (`fixes`) n'est jamais recopiée de mois en mois : `operationsDu` (`budget.ts`) la calcule.
- Un curseur se règle par `useCurseur` (`Curseur.tsx`) : rien ne s'enregistre tant que le doigt est posé, et un défilement annule tout. Dans
  le budget, seul le rond se saisit (`CurseurRond`).
- Budget : les charges fixes sont retirées dès le premier jour et ne sont pas dans la liste ; « À la louche » (`l`) complète les dépenses
  notées, et un relevé la réduit d'autant, comme « Ce que j'ai » (`avoirs`).
- Les curiosités de `pays.txt` se vérifient sur Wikipédia une par une (`index.php?action=raw`, lentement), l'API bloque vite.
- « Surprends-moi » (`surprise.ts`) cherche sur Wikipédia en anglais, garde ce qui nomme le pays, et montre le résumé français. `NON` écarte
  sportifs, politiques et drames. `fr.wikipedia.org` ne s'atteint pas d'ici : l'essai le simule.
- Le film (`src/film`) ne dépend que de l'instant t : l'aperçu et l'enregistrement donnent le même. Il s'enregistre en se jouant, et passe à
  Android par morceaux (`Video.java`). Une saison finie et six photos au moins, sinon il n'apparaît nulle part.
- Les widgets composés (`widget/mien.ts`) sont peints par la page, une image par jour ; Android n'écrit que l'heure (`Mien.java`). Chaque
  widget posé retient lequel il montre (préférences « miens »). Le micro est peint dans l'image ; `mien.xml` pose par-dessus une zone qui répond au doigt.
- `demi.ts` coupe une réponse en matin et après-midi ; la réponse du jour reste la réunion des deux, seule lue par le reste de l'app.
- Un relevé (`ReleveDeBanque.tsx`) réunit les opérations par `commercant` (`releve.ts`) et retient la catégorie donnée (`plan.regles`). Il note ce qu'il
  prend à la louche et à « Ce que j'ai » (`plan.releves`), pour se retirer sans trace. « Entre mes comptes » n'entre pas dans le budget.
  L'IA du téléphone propose une catégorie aux seuls inconnus, d'après leur nom ; c'est à relire, jamais appris tel quel dans `regles`.
  Une ligne traitée reste en bas de sa colonne, cochée, et se reprend d'un toucher : la faire disparaître empêchait de rattraper une erreur.
- Une catégorie est une enveloppe sans montant. Au-delà de six, celles-là se replient en une ligne dans le budget.
- Choisir une affirmation allume `plan.reveil` ; la phrase du jour se relit à chaque fois (`phraseDuJour`), jamais figée. Son japonais est dans `plan.ja`,
  « haut/bas ». Le traducteur (`Traducteur.java`) pèse par processeur : l'APK publié ne sert que l'arm64, l'essai Android `traduction` le prouve.
  Il se trompe parfois de sens (« au bout » devient « en dernier ») : montrer toujours ce que le japonais redit en français.
- Un geste à la souris vise une place relevée par `placeDe` (`navigateur.cjs`), qui attend que la cible ne bouge plus : sinon il part à côté sur une machine lente.
- `uiautomator` lit parfois un arbre périmé dans une longue page : passer par `ask_page` (`android.py`), et `picture` pour voir l'écran d'un échec.
- La relecture (`francais.ts`) ne signale que ce qui est sûr et laisse toujours garder : une règle de plus s'essaie d'abord sur de vraies phrases.
- « Finances » et le budget disent la même chose (`noterLArgent` et `changer`, dans `budget.ts`) : toute écriture de `plan.ops` passe par `changer`.
- `jamaisRemplies` (`panneaux.ts`) cacherait une question toute neuve : l'inscrire dans `NEUVES` avec une date.
- Une question qui change de nom à l'écran s'ajoute à `RENOMMEES` (`langue.ts`) ; dans le journal, elle garde l'ancien.
- Les régions des pays (3 Mo) ne se gardent pas hors ligne sur le web : elles se demandent pays par pays. Faites par `essais/outils/regions.mjs`.
- L'accès au temps d'écran est un « paramètre restreint » d'Android pour une app installée hors du Play Store : l'écran l'explique.
- « Loisirs » (`OeuvresDuJour.tsx`) : chercher, remplir, valider, et il n'en reste qu'une ligne. Une seule fiche ouverte à la fois.
  Refermer une fiche corrige le défilement, pour que la bulle touchée ne fuie pas. La date où une œuvre a été vue se lit par `dateDe` : `quand`
  (année, mois ou jour), sinon le dernier jour « Terminé » ; jamais `le`, qui est aussi le jour où elle est entrée.
- Ce qui peut arriver plusieurs fois par jour (`donnees/fois.ts`) a des fiches et des lignes (`PlusieursFois.tsx`). Chaque fois est dans `fois` ; la
  réponse du jour (`d`) en est la somme, refaite par `rangerLesFois` : ne jamais l'écrire à la main pour ces questions. Un jour d'avant se lit comme
  une seule fois. Une question nouvelle de ce genre s'ajoute à `SORTES`, rien d'autre. Une seule fiche ouverte dans la page (`useOuverte`).
- Le son de l'ouverture (`sons/ouverture.ts`) suit les instants des dessins : changer une animation demande de changer sa scène. Sur le web, il faut
  un premier toucher ; dans l'app, `setMediaPlaybackRequiresUserGesture(false)`.
- La barre du bas se glisse au doigt (`TraitDuMenu.tsx`) : tout se dessine hors de React, une image à la fois, et s'arrête quand le trait est posé.
- Une voix gardée (`souvenirs.ts`, `enregistreur.ts`) vit dans la base de ce téléphone, jamais dans la copie : trop lourde. Elle s'emporte par un fichier.
- Ce qui est tapé ne s'enregistre qu'à la pause (`remplacer`, dans `journal.ts`) ; tout le reste, aussitôt. Un essai lit le journal par `garde`,
  qui force l'écriture.
- Une fenêtre (`Volet`) prend la main et la rend 150 ms après : plus tôt, la touche qui la ferme la rouvrait.
- Lecteur d'écran : une question à choix est un titre (`EN_TITRE`, `Champs.tsx`), pour sauter de l'une à l'autre ; un champ seul dit déjà son nom.
  Jamais `title` en plus d'`aria-label` : tout se lirait deux fois. Allumé (`lecteurDEcran`), il ôte l'ouverture et le voile de la phrase.
- La dictée (`Dictee.java`) tient le micro elle-même (`Micro.java`) et donne le son au service vocal : sinon il sonne à chaque phrase. Quatre façons
  se succèdent, celle qui a marché est retenue. L'émulateur n'a pas de voix : seul un vrai téléphone la prouve.
- Une question d'un panneau a sa teinte (`couleurDeQuestion`) : elle glisse vers le bleu, et pas avec « Une seule couleur ».
- Un panneau de page (`main .panel`) n'a pas de flou : plus haut que l'écran, le téléphone le redessinait par bandes, avec des barres en plein milieu. Aucun navigateur
  d'essai ne le montre.
- « Loisirs » n'écrit que les réponses cochées : titre, état, note et avis vont dans la bibliothèque (`outils/bibliotheque.ts`), avec le jour dans
  `log`. De même, « Avancée sur un objectif » écrit dans les objectifs du Planner (`log`, et `le` sur chaque étape). Un panneau qui a un
  équivalent ailleurs l'utilise, il ne fait jamais saisir deux fois.
- Une question se replie dès que deux autres sont remplies : celles où il reste un titre ou un prénom à donner s'inscrivent dans
  `JAMAIS_REPLIEES` (`journal.ts`). Un champ avec « Ajouter » appelle `useEnPartant`, pour que ce qui est tapé survive au changement de tuile.
- Choisir quelqu'un passe par `Personnes.tsx`, partout. Une œuvre vue avec quelqu'un (`vu`) crée la rencontre du jour, marquée `o`.
- Tout accès donné au téléphone (montre, repas, agenda, écran) garde un interrupteur visible une fois accordé.
- Le mot de l'année (`annee.ts`) ne se montre qu'entre le 26 décembre et le 31 janvier. Entre les deux, rien ne le trahit : c'est voulu.
- Un petit dessin important et neuf passe par `DessinNeuf` et `nouveautes.ts` : il fait signe jusqu'au premier toucher, sa tuile aussi.
- Une page qui plante fait nettoyer le journal une fois (`reparer.ts`), comme une sauvegarde ; l'original va dans `journalAbime`. L'essai `abime` le vérifie.
- Le moteur de Safari passe toute l'app sur GitHub (`safari1` à `safari4`, dans `GROUPES`) : un essai nouveau s'ajoute à un groupe, sinon il n'y passe pas.
- L'accueil lit la bibliothèque : une donnée abîmée ne doit pas l'emporter (`Array.isArray`), l'essai `retours` le vérifie.
- Un essai avec une seule habitude ne montre rien : en mettre cinq, le rang va jusqu'au bord.
- Lire des prénoms (`proches.ts`, liste dans `donnees/prenoms.txt`) : la liste, la majuscule et les mots d'à côté. Un motif de plus s'essaie sur de vraies
  phrases dictées, souvent sans ponctuation. « Mes proches » n'écrit rien dans la journée ; `dicterDans` dit à la dictée où écrire. Dans un récit, quelqu'un
  est « Juste évoqué » dans le doute : mieux vaut une rencontre à ajouter qu'une rencontre inventée. Ignoré, un prénom va dans `pasProches`.
- Remplir la bibliothèque (`MesTitres.tsx`) : raconter (`titres.ts`), cocher, ou lire un fichier (`listes.ts`, colonnes trouvées seules) passent tous par une
  liste à vérifier. Aucune note n'est devinée : « j'ai adoré » n'en donne pas. Un titre raconté et inconnu se cherche en ligne, seulement avec l'accord.
  Un ensemble (« toutes les séries Marvel », « tout Metallica ») s'ouvre par `ensembles.ts` : TMDB, Open Library (auteur, titre et saga cherchés à part, le plus
  lu l'emporte ; jamais de question libre triée par éditions) et MusicBrainz. Ce qui
  entre d'un coup n'a pas de `le`, sinon le mois compterait cent nouveautés. Une plateforme de plus : un faux fichier dans l'essai `titres` d'abord.
- Apprendre l'app : la visite (`Visite.tsx`, cinq bulles au plus, pour qui n'a rien écrit), un mot à la première ouverture d'une grande page, et le guide
  (`Guide.tsx`). Tous les textes sont dans `donnees/guide.ts` : **une fonction nouvelle y ajoute son sujet**, une fonction retirée l'enlève. L'essai `guide` touche
  chaque « Montre-moi » ; il ne voit pas un texte dépassé. Passer la visite éteint aussi les mots. Le mot de l'année n'y est pas : c'est voulu.
- Les notifications ludiques (`ludique.ts`, `questions.ts`, `Ludique.java`) : la page prépare quatorze jours de questions, Android les montre et garde ce qui est
  touché ; la page le range dans `appris`, par clé (« mot:Laconique »). Ne jamais changer une clé ni l'énoncé d'un vrai ou faux : ce qui est appris s'y retrouve.
  Un bouton tient dix-huit lettres. Un fait nouveau se vérifie : les morceaux viennent des listes de pistes de Wikipédia, les vrai ou faux de ce qui l'était déjà.
  Trois par jour au plus, et le résultat du soir prend la place du rappel de la même heure (`Ludique.takes`).
- Le carnet de santé (`carnet.ts`, `plan.soins`) : sa dépense (`soin:` + identifiant) se pose par `garderLeSoin`, le jour venu, pour ce qui reste à charge ;
  le relevé la reconnaît (`dejaAuCarnet`) et demande. L'agenda se lit un an d'un coup (`agendaEntre`) ; un rendez-vous suivi garde son numéro (`a`), et l'app
  n'y écrit jamais : `agendaAjouter` ouvre l'appli d'agenda. Son rappel (`sante` dans `rappels.ts`) marche sans les autres (`seul`, lu par `Rappel.java`).
- La page des tuiles : la photo, la quête et l'idée du jour sont de grandes cases tant que c'est à faire (`CasesDuJour.tsx`), puis se rangent en petit dans
  le coin d'Habitudes. Leur place se décide en arrivant sur la page (`places.ts`), jamais sous le doigt. Un jour de travail, tout reste petit et rien ne se demande.
- « On garde ? » (`alleger.ts`) : ce qui ne sert plus se propose à la pause ou au placard, une question par semaine, muette trois mois après « Garder ». Seuls
  comptent les jours où l'app a été ouverte (`ouvertures.ts`). Ce dont elle parle s'éclaire (`.vise`), sans cadre autour : il dépassait.
- Les quêtes (`donnees/quetes.txt`) gardent leur numéro : le journal ne retient que lui. Idem pour `quetes`, `nfc` et `plan.bingo`, triés dans `nettoyage.ts`.
- Une seconde filmée (`secondes.ts`) vit dans la base de ce téléphone, jamais dans la copie ; son image devient la photo du jour. Le film de saison n'ouvre
  que deux ou trois vidéos à la fois (`projeter`, `film/lecteur.ts`).
- L'instant au hasard et la quête passent par les notifications ludiques : trois par jour en tout (`AU_PLUS`), et leur clé n'a pas de deux-points. Huit questions
  sans réponse : Android demande lui-même s'il continue (`lasse`), et la page l'apprend par `ludiqueLasse`.
- Deux notifications sans groupe s'empilent d'elles-mêmes, et toucher la pile ouvre l'accueil : chaque sorte a son `setGroup`. L'essai `ludique` ne le voyait que lancé le soir.
- Au changement de jour, la page se recharge : ce qu'on lui demande entre-temps attend dans `askedPage`, et rien ne doit l'effacer avant qu'elle soit ouverte.
- Les pastilles NFC (`Pastille.java`, `pastilles.ts`) ne portent qu'un numéro. Android répond et retient, la page range. Un coucher du soir va à la nuit du lendemain.
- Secouer (`secouer.ts`) n'existe pas sur iPhone : Safari redemanderait la permission à chaque ouverture.
- La voix qui raconte : `raconter.ts` écrit les phrases (l'accueil, et la journée du soir), `lecture.ts` les joue, `Parole.java` les prononce. Les voix (Piper, par
  sherpa-onnx) se téléchargent de Hugging Face, figées par révision et empreinte ; le moteur n'est pas dans le dépôt, `essais/outils/parole.sh` le prend.
  Aucune IA n'écrit ces phrases. Un jour dur se dit court ; ce qui manque ne se dit jamais. Ce dont elle parle se règle (`lire…` dans `pan`).
- Un tableau nouveau demande ses détails dans `donnees/tableaux-dits.txt` : la place en pour cent, le grossissement, et seulement ce qu'on voit. `*` : l'anecdote.
- L'accueil a trois boutons en haut : un univers qui pose le salut au même endroit lui laisse 152 pixels (`univers/base.css`).
- Envoyer sa bibliothèque ailleurs (`envoyer.ts`) : une destination par appli, avec ses colonnes. Goodreads sert aussi de format à Lexu, Babelio et StoryGraph.
  Ce qui est donné laisse une empreinte (`envois`, hors du journal) : la fois d'après, seul ce qui a changé repart. Les commentaires sont coupés d'origine.
- Cloudflare refuse un fichier de plus de 25 Mo : l'APK part coupé (`essais/outils/morceler.sh`), recollé à la même adresse par `.github/cloudflare-apk.js`.
- Les univers (`src/univers`, réglages dans `outils/univers.ts`) : cinq façons de redessiner l'app, coupées d'un seul interrupteur (`univOn`). Éteint,
  rien ne se charge et la page est identique au caractère près : l'essai `univers` le prouve. Allumé, `habiller` remplace les réglages de style sans
  toucher au journal, et `accorder` ramène chaque couleur à la palette. Un univers dessine ce que `contrat.ts` lui donne, jamais plus ; `<Piece>`
  retombe sur l'écran habituel si la pièce manque ou plante. Une fonction nouvelle se code dans l'écran habituel : les cinq la reçoivent par les
  variables de `base.css`. Les pages gardent leurs noms : c'est le dessin qui change, pas les mots.
- Le CSS d'un univers tient dans `body[data-u="…"] { … }`. Une classe déjà prise par l'app (`src/style`) y déteint : chercher le nom avant de le donner.
  Un menu plus long que l'écran : dans un essai, `dispatchEvent("click")`. Tout regarder d'un coup : `essais/outils/univers.cjs sumi image.png`.
- Le numéro de version ne se choisit pas : c'est `4.` puis le numéro du passage de GitHub moins 131, échecs compris.
- Un émulateur se fige parfois. Relancer la seule partie en échec, après avoir lu le journal. Une page qui s'allonge peut
  aussi perdre l'essai : ses gestes sont lents exprès, et cherchent dans les deux sens. Une seule partie se relance sur la branche :
  `gh api -X POST …/dispatches -f ref=<branche> -f 'inputs[partie]=protection' -F 'inputs[complet]=true'`, sans rien publier.
- Wikipédia et MusicBrainz bloquent vite cette machine (429, 503). Ne pas insister : simuler avec une vraie réponse gardée.
- `TMDB_CLE` n'existe que sur GitHub : ici, fabriquer avec `VITE_TMDB_CLE=essai` et simuler les réponses.

## Idées en attente

Aucune ne se code sans accord ; en retirer une quand elle est faite ou refusée. Une ou deux par version, pas plus.

**Acceptées, sans ordre** : lecteur d'écran à faire essayer par quelqu'un qui s'en sert.

**Mises de côté** : prévenir la personne quand son journal a été réparé ou mis de côté (`journalAbime`) ; verrouiller l'adresse de l'app ; page à imprimer.

**Écartées** : IA qui commente d'elle-même ou IA payante en ligne ; séries à ne pas casser ; fil social, et carte postale à envoyer (pas l'envie pour l'instant) ; mise en vente pour l'instant (données intimes, cadre légal lourd).

**Jamais vérifié** : l'échange avec un vrai Google Drive, des deux côtés (essayé avec un faux téléphone et un vrai fichier) ; l'IA du téléphone après l'élagage R8 ; le « Dune 3 » de TMDB (essayé avec une fausse réponse) ; glisser une bulle avec un vrai doigt ; ce que Wikipédia donne comme photo d'un artiste, et MusicBrainz comme titres (essayés sans réponse) ; la netteté d'une photo prise par l'app ; la recherche d'un nom de groupe mal entendu chez MusicBrainz (`dismax`, essayée avec une fausse réponse) ; les pochettes par codes affichées pour de bon (les codes, oui ; l'hôte des images est bloqué d'ici) ; rester appuyé sur le dessin doré avec un vrai doigt ; un vrai import chez Letterboxd, Trakt, Goodreads, Lexu, Babelio, StoryGraph ou Record Club (colonnes prises dans leurs guides, ou chez des tiers) ; la vitesse des voix sur un vrai téléphone ; une vraie pastille NFC (l'essai Android `instant` envoie ce qu'elle dirait) ; secouer un vrai téléphone, et la force qu'il faut (`FORCE`) ; la caméra d'un vrai
téléphone (celle de l'émulateur marche) ; ce que TMDB et MusicBrainz répondent vraiment pour un ensemble (essayé avec de fausses réponses ; Open Library, pour de vrai) ; un vrai fichier de Netflix, Disney+, Prime Video ou Trakt (écrits d'après leur description), et l'adresse de leurs pages ; le rappel du carnet de santé sur un vrai téléphone ; Yazio lui-même (l'essai Android invente un repas) ; l'enregistrement du film sur un vrai téléphone ; un relevé d'une autre banque que le Crédit Agricole, le seul lu pour de vrai ; la lecture de Health Connect avec une vraie montre (l'essai Android `sante` en simule une) ;
les anecdotes de films et d'albums, écrites de mémoire ; le mail et le PDF sur Android 14 ; un vrai lecteur
d'écran. **À rappeler à la personne** : garder une copie de la clé qui signe l'app, GitHub ne la remontre jamais.

**Le cap** : le vrai risque est l'abandon, pas le manque de fonctions. Baisser l'effort des soirs chargés passe avant toute
nouveauté. Ce qui distingue l'app : elle est privée, et transforme les journées en œuvres (livre, film, tableau).
