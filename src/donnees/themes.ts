// Tout ce que le journal peut enregistrer. Les noms français servent de clés dans les données :
// ne jamais les renommer sans convertir les journaux déjà écrits.

export type TypeDeChamp =
  "case" | "ouiNon" | "note" | "nombre" | "duree" | "heure" | "texte" | "poids" | "choix" | "choixMultiple";

export interface Champ {
  type: TypeDeChamp;
  nom: string;
  options: string[];
  /** Champs montrés seulement quand celui-ci est rempli. */
  sousChamps: Champ[];
}

export interface Theme {
  id: string;
  nom: string;
  couleur: string;
  champs: Champ[];
}

export interface Tuile {
  nom: string;
  couleur: string;
  /** Thèmes contenus, par leur id. */
  themes: string[];
}

const LETTRES: Record<string, TypeDeChamp> = {
  c: "case",
  y: "ouiNon",
  n: "note",
  k: "nombre",
  d: "duree",
  t: "heure",
  x: "texte",
  w: "poids",
  o: "choix",
  m: "choixMultiple",
};

const EMOTIONS =
  "Neutre,Joie,Bonheur,Sérénité,Reconnaissance,Fierté,Motivation,Tristesse,Déception,Nostalgie,Solitude,Ennui,Stress,Anxiété,Colère,Frustration,Autre";

/**
 * Un champ par ligne : la lettre de son type (voir LETTRES), son nom, puis ses choix éventuels après « = ».
 * Un « > » au début en fait un sous-champ de la ligne du dessus.
 */
function theme(id: string, nom: string, couleur: string, lignes: string): Theme {
  const champs: Champ[] = [],
    niveaux = [champs];
  for (const ligne of lignes.trim().split("\n")) {
    const profondeur = ligne.match(/^>*/)![0].length,
      texte = ligne.slice(profondeur),
      [nomDuChamp, options] = texte.slice(2).split("="),
      champ: Champ = { type: LETTRES[texte[0]], nom: nomDuChamp, options: options?.split(",") ?? [], sousChamps: [] };
    niveaux[profondeur].push(champ);
    niveaux[profondeur + 1] = champ.sousChamps;
  }
  return { id, nom, couleur, champs };
}

export const THEMES: Theme[] = [
  theme(
    "som",
    "Sommeil",
    "#5b7fd6",
    `
o:État au réveil=Fatigué,Normal,En forme,Énergie débordante
n:Fatigue au réveil
o:Mal de tête au réveil=Maux de tête,Migraine
>o:Force du mal de tête=Léger,Moyen,Fort
n:Énergie au réveil
t:Heure du coucher
t:Heure du réveil
n:Qualité du sommeil
y:Réveils nocturnes
>k:Nombre de réveils
y:Souvenir d'un rêve
>m:Type de rêve=Agréable,Étrange,Cauchemar,Récurrent,Lucide
>m:Émotion du rêve=${EMOTIONS}
>x:Description du rêve`,
  ),
  theme(
    "san",
    "Santé",
    "#2a9d8f",
    `
m:État physique=En forme,Normal,Fatigué,Léger,Lourd,Mou,Douleur,Maux de tête,Problème digestif,Problème de peau
>x:Localisation
>n:Intensité
>d:Durée
>x:Description
w:Poids du mois (kg)
y:Médicament pris
>x:Nom, dosage, quantité
>t:Heure de prise`,
  ),
  theme(
    "spo",
    "Sport",
    "#e0763c",
    `
c:Séance de sport
>x:Type de séance
>x:Groupes musculaires
>d:Durée séance
>n:Intensité
>k:Calories (facultatif)
>x:Exercices, progression, sensations
c:Marche
>k:Pas
>k:Distance marche (km)
>d:Durée marche
c:Cardio
>x:Activité
>d:Durée cardio
>k:Distance cardio (km)
>k:Calories cardio
c:Étirements
>d:Durée étirements
c:Mobilité
>d:Durée mobilité
c:Activité inhabituelle
>x:Quelle activité`,
  ),
  theme(
    "ali",
    "Alimentation",
    "#7a9e3f",
    `
o:Quantité mangée=Léger,Normal,Trop
m:Repas=Restaurant,Livré,Fait maison
>x:Quel restaurant
>x:Quel plat
>n:Note du repas
c:Respect de mon objectif
c:Mangé par faim
c:Mangé par ennui
c:Mangé sous stress
c:Fringales
c:Faim excessive
c:Au-delà de la satiété
c:Apports détaillés
>k:Calories (kcal)
>k:Protéines (g)
>k:Glucides (g)
>k:Sucres (g)
>k:Lipides (g)
>k:Acides gras saturés (g)
>k:Fibres (g)
>k:Sel (g)
>c:Vitamines et minéraux
>>k:Vitamine C (mg)
>>k:Vitamine D (µg)
>>k:Vitamine B12 (µg)
>>k:Fer (mg)
>>k:Calcium (mg)
>>k:Magnésium (mg)
>>k:Potassium (mg)
>>k:Zinc (mg)
x:Commentaire`,
  ),
  theme(
    "men",
    "Mental",
    "#8b6fc0",
    `
m:Émotions=${EMOTIONS}
m:Esprit=Libre,Pensif,Encombré
x:Petit bonheur du jour
m:Exercice pour le cerveau=Logique,Mémoire,Mots croisés,Échecs,Calcul,Autre
>d:Durée exercice cérébral
n:Concentration
n:Confiance en soi
n:Charge mentale
n:Anxiété
n:Solitude
m:Bien-être=Méditation,Respiration,Détente,Temps pour moi
y:Événement émotionnel
>x:Description
>x:Émotion provoquée
>n:Intensité
>x:Réaction`,
  ),
  theme(
    "tra",
    "Travail",
    "#3d8fb5",
    `
m:Ressenti au travail=Bonne journée,Normal,Envie de changer,Besoin de vacances,Horrible,Pas travaillé
m:Activités=Travail,Prospection,Réponse client,Devis,Facture,Paiement reçu,Relance,Montage,Tournage,Photo,Projet livré,Publication,Réseau,Administratif
>t:Début
>t:Fin
>d:Temps travaillé
>x:Projet, tâches, difficultés
m:Apprentissage=Apprentissage,Cours,Exercice,Programmation,IA,Cybersécurité,Anglais,Vidéo pédago,Documentation,Projet perso,CV / portfolio
>x:Domaine et sujet
>d:Durée apprentissage
>x:Appris / à revoir
>n:Difficulté
n:Concentration
n:Productivité
n:Procrastination
d:Concentration profonde`,
  ),
  theme(
    "fin",
    "Finances",
    "#b08a2e",
    `
m:Opérations=Dépense,Revenu,Virement,Facture payée,Remboursement,Épargne,Achat impulsif,Dépense évitée
k:Dépense (€)
>x:Catégorie et description
>o:Nature=Prévue,Imprévue
x:Envie d'achat
k:Revenu (€)
>x:Origine et description
k:Épargne ajoutée (€)
k:Solde bancaire (€)`,
  ),
  theme(
    "soc",
    "Relations",
    "#d0607e",
    `
m:Ressenti des relations=Normal,Joie,Colère,Amour
m:Interactions=Rencontre,Appel,Messages,Famille,Amis,Nouvelle rencontre,Conversation importante,Moment de qualité,Aide apportée,Aide reçue
>o:Temps ensemble=Moins d'une heure,Quelques heures,Matinée,Après-midi,En soirée,Journée
>n:Qualité du moment
y:Moment marquant
>x:Qui, quoi, émotion`,
  ),
  theme(
    "mai",
    "Maison",
    "#8a7a6a",
    `
o:Rangement=Aucun,Léger,Moyen,Important
>x:Rangé quoi, et pourquoi
>d:Durée rangement`,
  ),
  theme(
    "loi",
    "Loisirs",
    "#c25b9c",
    `
m:Écrans=Film,Série,Animé,Jeu vidéo,Loisir,Documentaire,Éducatif
>d:Durée visionnage
o:Quantité de lecture=Pas du tout,Peu,Normal,Beaucoup
m:Lecture=Livre,BD,Article
>k:Pages
>d:Durée lecture
m:Musique=Nouvel artiste,Nouvel album,Nouveau morceau,Album intégral,Pratique,Concert
>x:Quel artiste
>x:Quel morceau
>x:Quel concert
>x:Artiste, album, commentaire
m:Créativité=Photo,Vidéo,Montage,Écriture,Dessin,Création,Nouvelle idée
>x:Ce que j'ai fait
>d:Durée création`,
  ),
  theme(
    "dev",
    "Connaissances",
    "#4aa08a",
    `
m:Découvertes=Connaissance,Sujet,Podcast,Documentaire,Article,Langue,Nouveau mot,Difficulté dépassée,Première expérience,Idée,Action pour mon avenir
>x:Sujet et source
>x:Ce que j'ai retenu
>y:Approfondir`,
  ),
  theme(
    "tec",
    "Numérique",
    "#6675a8",
    `
d:Temps d'écran total
d:Smartphone
d:Ordinateur
d:Télévision
d:Tablette
m:Réseaux=TikTok,Instagram,Facebook,Reddit,YouTube,Autre
>d:Temps sur les réseaux
m:Comportements=Scroll sans but,Réseaux pour apprendre,Création,Tri / sauvegarde,Mails,Applis supprimées,Sans téléphone,Sans ordi`,
  ),
  theme(
    "sor",
    "Sorties",
    "#4c9bd0",
    `
m:Cadre de la journée=Chez moi,Travail,Routine,Sortie,Voyage,Famille,Amis
m:Météo=Soleil,Nuageux,Pluie,Orage,Vent,Brouillard,Neige,Canicule,Froid
k:Température (°C)
m:Type de sortie=Cinéma,Musée,Concert,Boutiques,Karting,Bowling,Restaurant,Bar,Nature,Autre
y:Sortie dehors
>x:Activité, lieu, ville, personnes
>d:Durée sortie
>n:Appréciation
y:Nouvel endroit
>x:Nom, ville, type, description
>n:Note du lieu
>y:À revisiter
m:Déplacements=Voiture,Transports,Vélo,Marche,Avion,Train
>x:Destination
>k:Distance (km)
>d:Durée trajet`,
  ),
  theme(
    "obj",
    "Objectifs",
    "#cf5f4a",
    `
y:Avancée sur un objectif
>x:Projet, domaine, action
>x:Progression et prochaine étape
y:Nouveau projet
>x:Lequel
y:Projet terminé
>x:Date de début et résultat
y:Obstacle
>x:Nature et solution`,
  ),
  theme(
    "exp",
    "Souvenirs",
    "#a86bb0",
    `
y:Moment particulier
>m:Type=Première fois,Inhabituel,Défi,Heureux,Émouvant,Drôle,Inattendu,Difficile,À conserver,Rêve réalisé
>x:Description, lieu, personnes
>n:Importance
>n:Note`,
  ),
  theme(
    "bil",
    "Bilan",
    "#567c91",
    `
n:Note de la journée
o:Journée=Difficile,Moyenne,Bonne
m:Éléments=Fierté,Regret,Apprentissage,Moment à retenir
x:Meilleur moment
x:Pire moment
x:Ce qui m'a rendu heureux
x:Ce qui m'a contrarié
x:Ce dont je suis fier
x:Ce que j'aurais aimé faire
x:Ce que j'ai appris et retiens
x:Demain je veux`,
  ),
];

export const themeDe = (id: string) => THEMES.find(t => t.id == id)!;

/** Les tuiles de l'accueil. */
export const TUILES: Tuile[] = [
  { nom: "Sommeil et rêves", couleur: "#5b7fd6", themes: ["som"] },
  { nom: "Santé et sport", couleur: "#e0763c", themes: ["san", "spo"] },
  { nom: "Mental", couleur: "#8b6fc0", themes: ["men"] },
  { nom: "Relations et sorties", couleur: "#d0607e", themes: ["soc", "sor"] },
  { nom: "Découvertes", couleur: "#c25b9c", themes: ["loi", "dev"] },
  { nom: "Numérique", couleur: "#6675a8", themes: ["tec"] },
  { nom: "Quotidien", couleur: "#c9973f", themes: ["ali", "tra", "bil"] },
  { nom: "Plus", couleur: "#567c91", themes: ["fin", "mai", "obj", "exp"] },
];

/** Champs montrés d'emblée ; les autres sont derrière « Détails ». */
export const CHAMPS_PRINCIPAUX: Record<string, string[]> = {
  som: [
    "État au réveil",
    "Fatigue au réveil",
    "Mal de tête au réveil",
    "Énergie au réveil",
    "Heure du coucher",
    "Heure du réveil",
    "Souvenir d'un rêve",
  ],
  san: ["État physique", "Médicament pris"],
  spo: ["Séance de sport", "Marche", "Cardio", "Étirements", "Mobilité", "Activité inhabituelle"],
  men: ["Émotions", "Esprit", "Petit bonheur du jour", "Exercice pour le cerveau", "Anxiété", "Événement émotionnel"],
  soc: ["Ressenti des relations", "Interactions", "Moment marquant"],
  sor: ["Cadre de la journée", "Type de sortie", "Sortie dehors", "Nouvel endroit"],
  loi: ["Écrans", "Quantité de lecture", "Lecture", "Musique", "Créativité"],
  dev: ["Découvertes"],
  tec: ["Temps d'écran total", "Comportements"],
  ali: ["Quantité mangée", "Repas"],
  tra: ["Ressenti au travail"],
  bil: ["Note de la journée"],
  fin: ["Dépense (€)", "Envie d'achat"],
  mai: ["Rangement"],
  obj: ["Avancée sur un objectif"],
  exp: ["Moment particulier"],
};

/** Les questions qui ne se posent qu'après une certaine réponse, dans le même thème. */
export const SEULEMENT_SI: Record<string, { champ: string; reponse: string }> = {
  "som|Fatigue au réveil": { champ: "État au réveil", reponse: "Fatigué" },
};

/** Les questions qu'on ne pose plus. Elles restent ici pour que les jours déjà écrits se relisent. */
export const RETIREES = ["bil|Éléments"];

/** Pour ces champs, une baisse est une bonne nouvelle. */
export const MIEUX_SI_CA_BAISSE = [
  "Fatigue au réveil",
  "Anxiété",
  "Charge mentale",
  "Solitude",
  "Procrastination",
  "Dépense (€)",
  "Temps d'écran total",
  "Smartphone",
  "Ordinateur",
  "Télévision",
  "Tablette",
  "Temps sur les réseaux",
];

/** Pour ceux-ci, une hausse n'est ni bonne ni mauvaise. */
export const CHAMPS_NEUTRES = [
  "Température (°C)",
  "Kilométrage",
  "Poids du mois (kg)",
  "Intensité",
  "Difficulté",
  "Calories (facultatif)",
  "Calories cardio",
  "Coût (€)",
  ...["Calories (kcal)", "Protéines (g)", "Glucides (g)", "Sucres (g)", "Lipides (g)", "Acides gras saturés (g)"],
  ...["Fibres (g)", "Sel (g)", "Vitamine C (mg)", "Vitamine D (µg)", "Vitamine B12 (µg)", "Fer (mg)", "Calcium (mg)"],
  ...["Magnésium (mg)", "Potassium (mg)", "Zinc (mg)"],
  "Distance (km)",
];

const APRES_LES_EMOTIONS = ["Tristesse", "Stress", "Autre"];

/** Choix devant lesquels on passe à la ligne, pour les regrouper par famille. */
export const RETOURS_A_LA_LIGNE: Record<string, string[]> = {
  Émotions: APRES_LES_EMOTIONS,
  "Émotion du rêve": APRES_LES_EMOTIONS,
  Activités: ["Prospection", "Montage", "Réseau"],
  Interactions: ["Famille", "Conversation importante"],
  Découvertes: ["Difficulté dépassée"],
  Comportements: ["Tri / sauvegarde", "Sans téléphone"],
};

/** Un champ, son thème, et le champ dont il dépend éventuellement. */
interface ChampSitue {
  theme: Theme;
  champ: Champ;
  parent?: Champ;
}

export const TOUS_LES_CHAMPS: ChampSitue[] = THEMES.flatMap(theme => {
  const parcourir = (champs: Champ[], parent?: Champ): ChampSitue[] =>
    champs.flatMap(champ => [{ theme, champ, parent }, ...parcourir(champ.sousChamps, champ)]);
  return parcourir(theme.champs);
});
