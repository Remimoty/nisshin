import {
  allerVoir,
  APPRIS,
  ATLAS,
  BIBLIOTHEQUE,
  CALENDRIER,
  CERCLE,
  GOUTS,
  HABITUDES,
  LIVRE,
  MES_PROCHES,
  MES_TITRES,
  ouvrirCourbe,
  ouvrirReglage,
  PLANNER,
  RACONTE,
} from "../outils/navigation";
import { grandEcran } from "../outils/ecran";
import { etatDeLIa } from "../outils/ia";
import { journal, type Journal } from "../outils/journal";
import { garder } from "../outils/magasin";
import { saitParler } from "../outils/lecture";
import { montre, niveau, tuilesDe, type PartieDuPlanner } from "../outils/panneaux";
import { pastillesPossibles } from "../outils/pastilles";
import { rythmeDesQuetes } from "../outils/quetes";
import { peutSecouer } from "../outils/secouer";
import { allerVoirLaPartie } from "../outils/planner";
import { etatDeLaSante, etatDeLEcran } from "../outils/sante";
import { telephone } from "../outils/telephone";
import { universChoisi } from "../outils/univers";

/* Les textes qui apprennent l'app. Une fonction nouvelle demande son sujet ici ; l'essai « guide » touche chaque « Montre-moi », et échoue
   si l'un d'eux ne mène plus nulle part. Court, et seulement ce que l'écran ne dit pas déjà. */

export interface Bulle {
  nom: string;
  texte: string;
  /** Ce qu'elle entoure (voir « trouver », outils/guide.ts). Absent de l'écran, la bulle est sautée. */
  cible: (j: Journal) => string;
}
/** La visite : pas plus de cinq bulles, sur la page des tuiles. */
export const VISITE: Bulle[] = [
  {
    nom: "Une tuile, un sujet",
    texte: "Touche-la et réponds à ce que tu veux. Rien n'est obligatoire, et tout se corrige plus tard.",
    cible: j => "=" + tuilesDe(j)[0]?.titre,
  },
  {
    nom: "Pas le courage de remplir ?",
    texte: "Raconte ta journée à voix haute. L'app range ce que tu dis au bon endroit, et tu vérifies.",
    cible: () => "@" + RACONTE,
  },
  {
    nom: "Un jour oublié ?",
    texte: "Le calendrier te ramène à n'importe quel jour, pour le relire ou le remplir.",
    cible: () => "@" + CALENDRIER,
  },
  {
    nom: "Le reste de l'app",
    texte: "Chaque dessin ouvre une grande page. Celles qui ne te servent pas se cachent dans les réglages.",
    cible: () => "nav",
  },
  {
    nom: "Perdu ? Il y a un guide",
    texte: "Dans les réglages, tout en haut : ce que l'app sait faire, et un bouton qui t'y emmène.",
    cible: () => "@Réglages",
  },
];

/** Le mot de première fois des grandes pages. Ailleurs, l'écran s'explique seul. */
export const MOTS: Record<string, [string, string]> = {
  [RACONTE]: [
    "Comment ça marche ?",
    "Parle comme à quelqu'un : ce que tu as fait, avec qui, comment tu te sens. Touche « Ranger », vérifie, et c'est noté dans tes tuiles.",
  ],
  [CERCLE]: [
    "C'est quoi, le Cercle ?",
    "Les gens qui comptent, rangés autour de toi. Touche quelqu'un pour noter une rencontre, un anniversaire, ou ce que tu veux retenir.",
  ],
  [BIBLIOTHEQUE]: [
    "C'est quoi, la Bibliothèque ?",
    "Tout ce que tu as lu, vu, joué ou écouté, et ce qui t'attend. Le tiroir, en haut, remplit un rayon d'un coup.",
  ],
  [PLANNER]: [
    "C'est quoi, le Planner ?",
    "Ce qui regarde devant : objectifs, budget, santé, voyages. Prends une partie, ignore les autres.",
  ],
  [CALENDRIER]: [
    "À quoi sert le calendrier ?",
    "Touche un jour pour le relire ou le compléter. « Tendances » montre ce qui revient, une fois quelques jours remplis.",
  ],
  [HABITUDES]: [
    "Comment marchent les habitudes ?",
    "Choisis-en une ou deux. Chaque fois que tu en fais une, un coup de pinceau s'ajoute au tableau du mois. Un jour manqué n'efface rien.",
  ],
};

export interface Sujet {
  nom: string;
  texte: string;
  aller: () => void;
  cible: string;
  /** Cette fonction n'existe pas sur cet appareil : on n'en parle pas. */
  absent?: () => boolean;
  /** Cachée dans les réglages : on propose de l'y rallumer. */
  cache?: (j: Journal) => boolean;
  /** Où, dans l'onglet Contenu ; « Mes pages » sans rien dire. */
  ou?: string;
}
export interface Rubrique {
  nom: string;
  couleur: string;
  sujets: Sujet[];
}

const surAndroid = () => !telephone,
  cachee =
    (...morceaux: Parameters<typeof montre>[1][]) =>
    (j: Journal) =>
      morceaux.some(m => !montre(j, m)),
  /** La tuile d'un thème, si elle est montrée. */
  tuile = (theme: string, nom: string) => ({
    aller: () => allerVoir(nom),
    cache: (j: Journal) => niveau(j, theme) == "0",
    ou: "Mes thèmes",
  }),
  rayon = (type: string) => () => {
    garder("onglet", type);
    allerVoir(BIBLIOTHEQUE);
  },
  calendrier = (partie: string) => () => {
    garder("partie du calendrier", partie);
    allerVoir(CALENDRIER);
  },
  partie = (cle: PartieDuPlanner) => ({
    aller: () => allerVoirLaPartie(cle),
    cache: cachee("planner", cle),
    ou: "Planner",
  }),
  reglage = (nom: string, onglet: string) => ({
    aller: () => ouvrirReglage(nom, onglet),
    cible: `[data-nom="${nom}"]`,
  });

export const GUIDE: Rubrique[] = [
  {
    nom: "Chaque jour",
    couleur: "#f2a541",
    sujets: [
      {
        nom: "Remplir une tuile",
        texte:
          "Chaque tuile est un sujet. Réponds à ce que tu veux : tout s'enregistre seul. « Détails » montre les autres questions, et glisser le doigt de côté passe à la tuile voisine.",
        ...tuile("men", "Mental"),
        cible: ".lab",
      },
      {
        nom: "Raconter à la voix",
        texte:
          "Parle normalement, puis touche « Ranger ». Tes activités, tes émotions et les gens que tu cites vont au bon endroit, et tu vérifies avant d'enregistrer.",
        aller: () => allerVoir(RACONTE),
        cible: ".orb, .orb-d-univers",
        cache: cachee("raconte"),
      },
      {
        nom: "Écouter ma journée qui commence",
        texte:
          "Le haut-parleur, en haut de l'accueil, raconte la page : météo, agenda, œuvre et mot du jour. Dans les réglages, tu choisis la voix et ce dont elle parle.",
        ...reglage("La voix qui raconte", "Sons"),
        absent: () => !saitParler(),
      },
      {
        nom: "Écouter ma journée qui finit",
        texte:
          "À partir de 18 h, le même haut-parleur la résume en une demi-minute, s'il y a au moins trois choses à en dire. Un jour passé se réécoute depuis le calendrier.",
        ...reglage("La voix qui raconte", "Sons"),
        absent: () => !saitParler(),
      },
      {
        nom: "Garder une photo, ou une seconde",
        texte:
          "Une image par jour, ou une seconde filmée sans le son. Elle revient dans le calendrier et le livre, et une saison de secondes devient un film.",
        aller: () => allerVoir(null),
        cible: ".photo-du-jour, .cases-du-jour",
        cache: cachee("photo"),
        ou: "Chaque jour, me proposer",
      },
      {
        nom: "Relever la quête du jour",
        texte:
          "Une petite chose à faire, cachée jusqu'à ce que tu la touches. Acceptée, tu as jusqu'au lendemain soir. Laissée, elle reviendra un autre jour.",
        aller: () => allerVoir(null),
        cible: ".cases-du-jour, .quete-rangee",
        cache: j => rythmeDesQuetes(j) == "0",
        ou: "Chaque jour, me proposer",
      },
      {
        nom: "Suivre mes habitudes",
        texte:
          "Touche un rond quand c'est fait. Chaque habitude faite ajoute un coup de pinceau au tableau du mois, et un jour manqué n'efface rien.",
        aller: () => allerVoir(HABITUDES),
        cible: ".panel",
        cache: cachee("habitudes"),
      },
      {
        nom: "Mettre une habitude en pause",
        texte: "Touche son nom, puis « En pause ». Elle attend en bas de la page, avec tout ce que tu as déjà fait.",
        aller: () => allerVoir(HABITUDES),
        cible: ".panel",
        cache: cachee("habitudes"),
      },
      {
        nom: "Revenir sur un jour passé",
        texte: "Touche un jour dans le calendrier : tu peux le relire, et rouvrir ses tuiles pour les compléter.",
        aller: calendrier("mois"),
        cible: "=Remplir ou corriger cette journée",
      },
      {
        nom: "Séparer matin et après-midi",
        texte:
          "L'humeur change dans la journée. Sous les émotions, un toucher sépare les deux moitiés, et la courbe montre les deux.",
        ...tuile("men", "Mental"),
        cible: ".lien-discret",
      },
      {
        nom: "Alléger les jours de travail",
        texte:
          "Ces jours-là, trois questions suffisent. La mallette ou la montagne, en haut de la page des tuiles, passe de l'un à l'autre. Un trait les marque dans le calendrier.",
        ...reglage("Jours de travail", "Contenu"),
      },
      {
        nom: "Semer une idée",
        texte:
          "La petite plante, en haut de « Raconte », garde les idées qui te traversent, même en trois mots. Touche-en une pour la faire grandir.",
        aller: () => allerVoir(RACONTE),
        cible: "@Mes graines",
        cache: cachee("raconte"),
      },
    ],
  },
  {
    nom: "Se souvenir",
    couleur: "#3fa9c9",
    sujets: [
      {
        nom: "Voir mes courbes",
        texte: "En haut d'une tuile, le dessin de courbe montre comment ses réponses évoluent.",
        aller: () => ouvrirCourbe("Mental"),
        cache: j => niveau(j, "men") == "0",
        ou: "Mes thèmes",
        cible: "@Saisie",
      },
      {
        nom: "Lire mes tendances",
        texte:
          "Tous les thèmes d'un coup d'œil, et ce qui va ensemble dans tes journées. Il faut au moins quatre jours remplis.",
        aller: calendrier("tendances"),
        cible: "=Tendances",
      },
      {
        nom: "Relire mon livre",
        texte:
          "Une saison ou une année de tes journées, mise en page toute seule, à garder en PDF. Une saison finie avec au moins six photos devient aussi un film.",
        aller: () => allerVoir(LIVRE),
        cible: "h1",
      },
      {
        nom: "Chercher dans mon carnet",
        texte: "Un prénom, un lieu, un mot : sous « Raconte », la recherche retrouve les jours où tu l'as noté.",
        aller: () => allerVoir(RACONTE),
        cible: "@Chercher dans ton carnet",
        cache: cachee("raconte"),
      },
      {
        nom: "Atlas des rêves",
        texte:
          "Ce qui revient dans tes rêves, relié par ce qui se rêve ensemble. Il se dessine au fil des rêves que tu décris.",
        aller: () => allerVoir(ATLAS),
        cache: j => niveau(j, "som") == "0",
        ou: "Mes thèmes",
        cible: "h1",
      },
      {
        nom: "Secouer pour un souvenir",
        texte:
          "L'app ouverte, secoue le téléphone : un bon souvenir tombe au hasard, photo, phrase ou voix. Il en faut dix, vieux de trois semaines au moins.",
        ...reglage("Secouer pour un souvenir", "Contenu"),
        absent: () => !peutSecouer,
      },
      {
        nom: "Garder ma voix",
        texte:
          "Deux minutes au plus, gardées telles quelles, sans être écrites. L'accueil fait réentendre celles des bons jours, un mois puis un an après.",
        aller: () => allerVoir(RACONTE),
        cible: "=Garder ma voix",
        absent: () => typeof MediaRecorder == "undefined",
        cache: cachee("raconte", "voix"),
      },
      {
        nom: "Écrire à mon moi de plus tard",
        texte:
          "Écris quelque chose dans « Raconte », puis touche « Sceller ». Tu ne pourras le relire que le jour choisi.",
        aller: () => allerVoir(RACONTE),
        cible: "=Sceller",
        cache: cachee("raconte", "capsule"),
      },
    ],
  },
  {
    nom: "Mes proches",
    couleur: "#d0607e",
    sujets: [
      {
        nom: "Présenter mes proches",
        texte:
          "Dis leurs prénoms et qui ils sont pour toi, d'une traite. L'app propose de les ajouter, et tu vérifies.",
        aller: () => allerVoir(MES_PROCHES),
        cible: ".orb, .orb-d-univers",
        cache: cachee("cercle"),
      },
      {
        nom: "Ouvrir la fiche de quelqu'un",
        texte:
          "Touche une personne dans le Cercle : rencontres, anniversaire, souvenirs, ce dont vous avez parlé. Toucher un lien, sous la carte, ne montre que ces gens-là.",
        aller: () => allerVoir(CERCLE),
        cible: "h1",
        cache: cachee("cercle"),
      },
      {
        nom: "Voir mon arbre généalogique",
        texte:
          "« Arbre », dans le Cercle. Dis qui sont tes parents et les leurs : les oncles, les cousins et les beaux-parents se trouvent tout seuls. Ceux qui attendent en bas se glissent dans l'arbre.",
        aller() {
          garder("vue du cercle", "arbre");
          allerVoir(CERCLE);
        },
        cible: ".hud",
        cache: cachee("cercle"),
      },
      {
        nom: "Relier deux personnes",
        texte:
          "Appuie longtemps sur une bulle, puis lâche-la sur une autre : sa fille, son frère, sa moitié… Lâchée entre deux parents, elle devient leur enfant. En zoomant sur la carte, chacun se range à son étage.",
        aller() {
          garder("vue du cercle", "carte");
          allerVoir(CERCLE);
        },
        cible: ".hud",
        cache: cachee("cercle"),
      },
      {
        nom: "Cacher quelqu'un de la carte",
        texte:
          "« Choisir », au bout des groupes : touche des bulles ou un groupe entier. Cacher garde la fiche et l'anniversaire ; tu les retrouves en bas de « Âges ».",
        aller() {
          garder("vue du cercle", "carte");
          allerVoir(CERCLE);
        },
        cible: ".hud",
        cache: cachee("cercle"),
      },
      {
        nom: "Noter qui j'ai vu",
        texte: "Dans « Relations et sorties », ou en racontant ta journée : « j'ai mangé avec Théo » suffit.",
        ...tuile("soc", "Relations et sorties"),
        cible: ".lab",
      },
    ],
  },
  {
    nom: "Ma bibliothèque",
    couleur: "#c25b9c",
    sujets: [
      {
        nom: "Remplir un rayon d'un coup",
        texte:
          "Le tiroir, en haut : raconter ou coller une liste, toucher les plus connus, ou lire un fichier de Netflix, Letterboxd ou ailleurs.",
        aller: rayon("Film"),
        cible: "header .outil",
        cache: cachee("biblio"),
      },
      {
        nom: "Envoyer mes titres ailleurs",
        texte:
          "Le tiroir, en haut, fait aussi le chemin inverse : un fichier prêt pour Letterboxd, Goodreads, Lexu, Babelio et d'autres, avec tes notes et tes dates.",
        aller: rayon("Film"),
        cible: "header .outil",
        cache: cachee("biblio"),
      },
      {
        nom: "Raconter ce que j'ai vu",
        texte:
          "« J'ai vu Dark, j'ai arrêté Lost » : l'app reconnaît les titres et où tu en es. « Toutes les séries Marvel » ou « tous les albums de Metallica » marchent aussi.",
        aller() {
          garder("onglet", "Série");
          garder("titres trouvés", null);
          allerVoir(MES_TITRES);
        },
        cible: ".orb, .orb-d-univers",
        cache: cachee("biblio"),
      },
      {
        nom: "Ajouter un seul titre",
        texte:
          "La loupe, puis son nom, et tu le choisis. Ce que le panneau montre s'ouvre aussi : « À lire » ou « À voir », c'est ce qui t'attend encore.",
        aller: rayon("Livre"),
        cible: "@Chercher ou ajouter",
        cache: cachee("biblio"),
      },
      {
        nom: "Mes morceaux",
        texte:
          "« Musique » a quatre vues, derrière le dessin doré : touche-le, ou reste appuyé, glisse et lâche. « Titres » garde ceux que tu adores et tes ambiances : la loupe propose d'abord ceux de tes albums. « Je joue » garde ceux que tu travailles, avec tes instruments et leurs accordages. L'app te rappelle ceux que tu as laissés de côté.",
        aller: rayon("Morceau"),
        cible: ".dessin.dore",
        cache: cachee("biblio"),
      },
      {
        nom: "Noter une envie en racontant",
        texte:
          "« Il faut que j'écoute l'album de Gojira », « je veux voir Dune » : dis-le dans « Raconte », et l'app propose de le ranger dans ce qui t'attend.",
        aller: () => allerVoir(RACONTE),
        cible: "textarea",
        cache: cachee("biblio", "raconte"),
      },
      {
        nom: "Ajouter les morceaux que je joue",
        texte:
          "Dans « Musique », « Je joue » te laisse piocher dans une playlist, chez un artiste ou dans un album : touche les titres que tu joues. Rien à taper.",
        aller() {
          garder("côté des morceaux", "joue");
          rayon("Morceau")();
        },
        cible: ".dessin.dore",
        cache: cachee("biblio"),
      },
      {
        nom: "Importer mes playlists Tidal",
        texte:
          "Le tiroir, en haut de « Musique » : un fichier tiré de Tidal apporte tes playlists, tes albums et tes artistes. L'app demande où va chaque chose. Recommence quand tu veux : seul ce qui est nouveau s'ajoute.",
        aller: rayon("Album"),
        cible: ".outil",
        cache: cachee("biblio"),
      },
      {
        nom: "Supprimer plusieurs titres",
        texte:
          "Appuie longtemps sur un titre, puis « En choisir plusieurs ». Toucher un artiste prend tous ses albums. Après, tu as quelques secondes pour annuler.",
        aller: rayon("Film"),
        cible: ".vu, .grille, .tete-de-liste",
        cache: cachee("biblio"),
      },
      {
        nom: "Ranger par artiste, réalisateur ou auteur",
        texte:
          "Les albums sont réunis par artiste : touche un nom pour voir les siens. « Filtrer et trier » change ce rangement, et par année, chaque titre reparaît seul.",
        aller: rayon("Album"),
        cible: ".tete-de-liste",
        cache: cachee("biblio"),
      },
      {
        nom: "Voir ce qu'il me reste de quelqu'un",
        texte:
          "Ouvre un album, un film ou un livre : « Ses autres albums », à déplier, montre ce que la même personne a fait. Un toucher, et c'est vu ou à voir.",
        aller: rayon("Film"),
        cible: ".vu, .grille, .tete-de-liste",
        cache: cachee("biblio"),
      },
      {
        nom: "Choisir à l'aveugle",
        texte:
          "Trop de titres qui attendent ? Dans « À voir », le dé en tire un : trois indices, et tu dis oui avant de savoir lequel. Il en faut trois au moins.",
        aller() {
          garder("rayon", "envie");
          rayon("Film")();
        },
        cible: ".au-hasard, .tete-de-liste",
        cache: cachee("biblio"),
      },
      {
        nom: "Mon Hall of Fame",
        texte:
          "La coupe, en haut : tes cinq préférés de chaque rayon. En haut, le marque-page ouvre ton portrait de goûts ; l'autre dessin change la taille des étagères, et celles que tu montres.",
        aller: rayon("Film"),
        cible: ".trophee",
        cache: cachee("biblio"),
      },
      {
        nom: "Retrouver les tableaux du jour",
        texte: "Ceux qui sont passés à l'accueil sont accrochés dans le rayon « Art », à revoir en grand.",
        aller: rayon("Tableau"),
        cible: "=Art",
        cache: cachee("biblio"),
      },
      {
        nom: "Revoir ce que j'ai appris",
        texte:
          "L'ampoule, en haut de la bibliothèque. Ce que tu rates revient une semaine plus tard, et chaque jour du calendrier garde ce que tu y as appris.",
        aller: () => allerVoir(APPRIS),
        cible: "h1",
      },
      {
        nom: "Mon portrait de goûts",
        texte: "Ce que ta bibliothèque dit de toi, et une affiche à garder en image.",
        aller: () => allerVoir(GOUTS),
        cible: "h1",
        cache: cachee("biblio"),
      },
    ],
  },
  {
    nom: "Devant moi",
    couleur: "#2a9d8f",
    sujets: [
      {
        nom: "Suivre un objectif",
        texte: "Une envie, une raison, et de petites étapes à cocher. Trois à la fois au plus.",
        ...partie("plObj"),
        cible: "h1",
      },
      {
        nom: "Tenir mon budget",
        texte:
          "Ce que tu as, tes charges fixes, puis une enveloppe par sorte de dépense. Glisse le rond à la louche, ou note chaque dépense.",
        ...partie("plBudget"),
        cible: "=Ce que j'ai",
      },
      {
        nom: "Lire mon relevé de banque",
        texte:
          "Un fichier CSV donné par ta banque : l'app réunit les achats par commerçant, tu les ranges, et elle s'en souvient.",
        ...partie("plBudget"),
        cible: "@Mon relevé de banque",
      },
      {
        nom: "Tenir mon carnet de santé",
        texte: "Tes rendez-vous, ce qu'ils ont coûté, et ce qui est à refaire, avec un rappel si tu veux.",
        ...partie("plSante"),
        cible: "h1",
      },
      {
        nom: "Faire mon bingo de l'année",
        texte:
          "Vingt-cinq envies à cocher quand elles arrivent. Les lignes pleines s'allument, et des cases peuvent rester vides.",
        ...partie("plBingo"),
        cible: ".bingo",
      },
      {
        nom: "Faire ma roue de la vie",
        texte: "Huit domaines à noter au début du mois. Elle se rouvre le 28, pour montrer ce qui a bougé.",
        ...partie("plRoue"),
        cible: "h1",
      },
      {
        nom: "Découvrir des pays",
        texte: "Les pays que tu suis, à feuilleter, et la carte du monde avec tes voyages rêvés et faits.",
        ...partie("plMonde"),
        cible: "h1",
      },
      {
        nom: "Choisir ma phrase du matin",
        texte: "Un adage japonais, ou une affirmation que tu choisis ou écris toi-même.",
        ...partie("plMots"),
        cible: "h1",
      },
      {
        nom: "Lire mon ciel",
        texte: "La lune de ce soir, ta carte du ciel et tes nombres, d'après ta naissance. Pour le plaisir.",
        ...partie("plCiel"),
        cible: "h1",
      },
    ],
  },
  {
    nom: "À ma façon",
    couleur: "#8b6fc0",
    sujets: [
      {
        nom: "Choisir ce que je note",
        texte:
          "L'essentiel en trente secondes, tout, ou thème par thème. Cacher n'efface rien : tes réponses reviennent avec le thème.",
        ...reglage("Mon Nisshin", "Contenu"),
      },
      {
        nom: "Laisser l'app s'alléger",
        texte:
          "Ce que tu ne touches plus depuis des semaines, elle propose de le mettre en pause ou de le cacher. Une question par semaine au plus.",
        ...reglage("Alléger ce qui ne sert plus", "Contenu"),
      },
      {
        nom: "Changer les couleurs et le style",
        texte: "Sombre ou clair, palette, écriture, formes, et la façon dont l'app bouge.",
        ...reglage("Couleurs", "Style"),
        // Un univers a les siennes.
        absent: () => !!universChoisi(journal()),
      },
      {
        nom: "Changer d'univers",
        texte: "Cinq façons de redessiner toute l'app, avec les mêmes données. Éteins, et tu retrouves la tienne.",
        ...reglage("Univers", "Style"),
      },
      {
        nom: "Régler la musique et les sons",
        texte: "L'ambiance, ta playlist, et le son au toucher.",
        ...reglage("Musique", "Sons"),
      },
      {
        nom: "Recevoir un rappel",
        texte: "Trois par jour au plus. Journée déjà remplie : rien, sauf un anniversaire ou le bilan du dimanche.",
        ...reglage("Rappels", "Moi"),
      },
      {
        nom: "Apprendre par notification",
        texte:
          "Un mot, un tableau, un morceau : une petite question par notification, et trois boutons. Le résultat t'attend le soir, et dans la bibliothèque sous l'ampoule.",
        ...reglage("Notifications ludiques", "Moi"),
        absent: surAndroid,
      },
      {
        nom: "Filmer l'instant",
        texte:
          "Une notification à une heure que tu ne connais pas : « Maintenant ». Tu touches, tu filmes une seconde, c'est tout. Éteinte tant que tu ne la demandes pas.",
        ...reglage("Notifications ludiques", "Moi"),
        absent: surAndroid,
      },
      {
        nom: "Coller des pastilles NFC",
        texte:
          "De petites étiquettes à poser près de la guitare ou du lit : un contact coche l'habitude, lance un chrono ou note ton coucher.",
        ...reglage("Mes pastilles NFC", "Moi"),
        absent: () => !pastillesPossibles(),
      },
      {
        nom: "Poser un widget",
        texte: "Une forme, ce que tu veux dedans et un fond. Tu peux en poser plusieurs, tous différents.",
        ...reglage("Mes widgets", "Moi"),
        absent: () => !telephone?.widgetPoserMien,
      },
      {
        nom: "Relier mon agenda",
        texte: "Tes rendez-vous du jour à l'accueil, et ceux de santé dans ton carnet.",
        ...reglage("Google Agenda", "Moi"),
        absent: surAndroid,
      },
      {
        nom: "Relier ma montre",
        texte: "Ton sommeil et tes pas se remplissent tout seuls. Ce que tu écris toi-même n'est jamais remplacé.",
        ...reglage("Montre et santé", "Moi"),
        absent: () => etatDeLaSante() == "absent",
      },
      {
        nom: "Compter mon temps d'écran",
        texte: "Android compte, l'app ne garde que les minutes, jamais le nom des applis.",
        ...reglage("Temps d'écran", "Moi"),
        absent: () => etatDeLEcran() == "absent",
      },
      {
        nom: "Me faire aider par Shin",
        texte:
          "L'IA de ton téléphone range tes récits et tes relevés. Rien n'en sort, et elle ne parle que si tu l'appelles.",
        ...reglage("Shin, l'IA de ton téléphone", "Contenu"),
        absent: () => etatDeLIa() == "absente",
      },
    ],
  },
  {
    nom: "Mes données",
    couleur: "#8a9bb0",
    sujets: [
      {
        nom: "Garder une copie",
        texte: "Sans elle, ton journal n'existe que sur ce téléphone. Une minute suffit, et elle se met à jour seule.",
        ...reglage("Google Drive", "Données"),
        absent: surAndroid,
      },
      {
        nom: "Garder une copie",
        texte:
          "Ton journal n'existe que sur cet appareil. Enregistre un fichier de temps en temps, et range-le ailleurs.",
        ...reglage("Copie dans un fichier", "Données"),
        absent: () => !!telephone,
      },
      {
        nom: "Écrire sur l'ordinateur",
        texte:
          "Ouvre l'adresse web de Nisshin sur ton ordinateur : la même app, à la taille de l'écran. « Mon ordinateur » relie les deux par ta copie Google Drive, et ce que tu écris d'un côté arrive de l'autre.",
        ...reglage("Mon ordinateur", "Données"),
        absent: () => !telephone?.copieRelire && !grandEcran(),
      },
      {
        nom: "Verrouiller l'app",
        texte: "Empreinte, visage ou code du téléphone, à l'ouverture et à l'entrée du Cercle.",
        ...reglage("Verrou de l'app", "Données"),
        absent: surAndroid,
      },
      {
        nom: "Emporter mes textes",
        texte: "Tout ton journal en clair, à lire sans l'app.",
        ...reglage("Export en texte", "Données"),
      },
      {
        nom: "Voir l'app déjà remplie",
        texte: "Des journées inventées : au début, à six mois ou à un an. Ton vrai journal ne bouge pas.",
        ...reglage("Données fictives", "Données"),
      },
    ],
  },
];
