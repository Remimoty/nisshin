/* Ce qui peut arriver plusieurs fois dans la même journée : deux médicaments, deux séances, trois rencontres. Chaque fois a sa fiche, puis
   sa ligne. Voir outils/fois.ts. */

export interface Sorte {
  /** Le détail qui donne son nom à la ligne ; selon la réponse, si besoin. */
  titre?: string | Record<string, string>;
  /** Ce qui se reprend d'une fois passée ; le premier est celui qu'on cherche. */
  garder?: string[];
  /** Les réponses qui se cochent sans rien demander de plus. */
  sans?: string[];
  /** Les détails qui ne valent que pour certaines réponses. */
  pour?: Record<string, string[]>;
  /** Une seule fois par jour : la fiche se ferme, mais rien ne s'ajoute. */
  seul?: boolean;
  /** On y dit avec qui. */
  avec?: boolean;
  autre?: string;
}

const LISIBLE = ["Livre", "BD", "Article"];
export const SORTES: Record<string, Sorte> = {
  "som|Souvenir d'un rêve": { titre: "Description du rêve", autre: "+ Un autre rêve" },
  "san|État physique": {
    titre: "Localisation",
    garder: ["Localisation"],
    sans: ["En forme", "Fatigué", "Normal", "Léger", "Lourd", "Mou"],
  },
  "san|Médicament pris": {
    titre: "Nom, dosage, quantité",
    garder: ["Nom, dosage, quantité"],
    autre: "+ Un autre médicament",
  },
  "spo|Séance de sport": { titre: "Type de séance", garder: ["Type de séance", "Groupes musculaires", "Durée séance"] },
  "spo|Marche": {},
  "spo|Cardio": { titre: "Activité", garder: ["Activité", "Durée cardio"] },
  "spo|Étirements": {},
  "spo|Mobilité": {},
  "spo|Activité inhabituelle": { titre: "Quelle activité", garder: ["Quelle activité"] },
  "men|Exercice pour le cerveau": {},
  "men|Événement émotionnel": { titre: "Description", autre: "+ Un autre événement" },
  "soc|Interactions": { avec: true },
  "soc|Moment marquant": { titre: "Qui, quoi, émotion", autre: "+ Un autre moment" },
  "sor|Sortie dehors": {
    titre: "Activité, lieu, ville, personnes",
    garder: ["Activité, lieu, ville, personnes"],
    autre: "+ Une autre sortie",
  },
  "sor|Nouvel endroit": { titre: "Nom, ville, type, description", autre: "+ Un autre endroit" },
  "sor|Déplacements": { titre: "Destination", garder: ["Destination", "Distance (km)", "Durée trajet"] },
  "loi|Écrans": {
    sans: ["Film", "Série", "Animé", "Documentaire", "Éducatif"],
    pour: { "Durée visionnage": ["Jeu vidéo", "Loisir"] },
  },
  "loi|Lecture": { pour: { Pages: LISIBLE, "Durée lecture": LISIBLE } },
  "loi|Musique": {
    titre: { "Nouvel artiste": "Quel artiste", "Nouveau morceau": "Quel morceau", Concert: "Quel concert" },
    sans: ["Nouvel album", "Album intégral"],
    pour: {
      "Quel artiste": ["Nouvel artiste"],
      "Quel morceau": ["Nouveau morceau"],
      "Quel concert": ["Concert"],
      "Artiste, album, commentaire": ["Nouvel artiste", "Nouveau morceau", "Pratique", "Concert"],
    },
  },
  "loi|Créativité": { titre: "Ce que j'ai fait", garder: ["Ce que j'ai fait", "Durée création"] },
  "dev|Découvertes": { titre: "Sujet et source", garder: ["Sujet et source"] },
  "tec|Réseaux": {},
  "ali|Repas": {
    titre: { Restaurant: "Quel restaurant", Livré: "Quel restaurant", "Fait maison": "Quel plat" },
    garder: ["Quel restaurant", "Quel plat"],
    pour: { "Quel restaurant": ["Restaurant", "Livré"] },
  },
  "tra|Activités": { titre: "Projet, tâches, difficultés", garder: ["Projet, tâches, difficultés"] },
  "tra|Apprentissage": { titre: "Domaine et sujet", garder: ["Domaine et sujet"] },
  "mai|Rangement": { titre: "Rangé quoi, et pourquoi", sans: ["Aucun", "Léger"], seul: true },
  "obj|Nouveau projet": { titre: "Lequel", autre: "+ Un autre projet" },
  "obj|Projet terminé": { titre: "Date de début et résultat", autre: "+ Un autre projet" },
  "obj|Obstacle": { titre: "Nature et solution", autre: "+ Un autre obstacle" },
  "exp|Moment particulier": { titre: "Description, lieu, personnes", autre: "+ Un autre moment" },
};
export const titreDe = (cle: string, o?: string) => {
  const { titre } = SORTES[cle];
  return typeof titre == "string" ? titre : titre?.[o ?? ""];
};
/** Cette réponse ouvre-t-elle une fiche ? */
export const aUneFiche = (cle: string, o?: string) => !SORTES[cle].sans?.includes(o ?? "");
export const estPour = (cle: string, detail: string, o?: string) =>
  !SORTES[cle].pour?.[detail] || SORTES[cle].pour[detail].includes(o ?? "");
