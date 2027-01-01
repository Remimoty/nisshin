import { decaler } from "./dates";
import { journal, modifier, type Journal, type Planner } from "./journal";
import { faitesJusquA, habitudesDe } from "./habitudes";
import { garder, useGarde } from "./magasin";
import { allerVoir, PLANNER, ouvrir } from "./navigation";
import type { PartieDuPlanner } from "./panneaux";

/* L'onglet Planner. Il se coupe d'un seul bouton, et chaque partie aussi ; couper n'efface rien.
   Tout ce qu'il écrit tient dans un seul champ du journal, « plan ». */

/** Le nom, le dessin et la couleur de chaque partie. */
export const PARTIES: [PartieDuPlanner, string, string, string][] = [
  ["plObj", "Objectifs", "cible", "#ee5a3f"],
  ["plRoue", "Roue de la vie", "lotus", "#8b6fc0"],
  ["plMonde", "Mes pays", "avion", "#3fa9c9"],
  ["plMots", "Mes affirmations", "ecrire", "#c25b9c"],
  ["plCiel", "Ciel et nombres", "lune", "#5b7fd6"],
  ["plBudget", "Budget", "argent", "#c9973f"],
  ["plBingo", "Bingo", "grille", "#f2a541"],
  ["plSante", "Carnet de santé", "sante", "#2a9d8f"],
];

const RANGEMENT = "partie du planner";
export const usePartie = () => useGarde<PartieDuPlanner | "">(RANGEMENT, "")[0];
export const fermerLaPartie = () => garder(RANGEMENT, "");
export function ouvrirLaPartie(partie: PartieDuPlanner | "") {
  garder(RANGEMENT, partie);
  ouvrir(PLANNER);
}

/** L'ouvre depuis une autre page : Retour y ramène. */
export function allerVoirLaPartie(partie: PartieDuPlanner) {
  garder(RANGEMENT, partie);
  allerVoir(PLANNER);
}

/** Change le Planner et l'enregistre. */
export const planifier = (recette: (p: Planner) => void) => modifier(j => recette((j.plan ??= {})));

export const nouvelIdentifiant = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

/* La roue de la vie : huit domaines, notés au début du mois, puis à la fin. Entre les deux, elle est fermée. */
export const DOMAINES: [string, string][] = [
  ["travail", "Travail"],
  ["argent", "Argent"],
  ["soleil", "Santé"],
  ["guitare", "Loisirs"],
  ["coeur", "Amour"],
  ["personne", "Proches"],
  ["etoile", "Moi"],
  ["maison", "Chez moi"],
];
/** Le jour du mois où la roue se rouvre. */
export const REOUVERTURE = 28;

/** Ce que la roue attend ce jour-là : les notes du début, rien, celles de la fin, ou plus rien : le mois est complet. */
export function moment(p: Planner | undefined, jour: string): "debut" | "fermee" | "fin" | "complet" {
  const mois = p?.roue?.[jour.slice(0, 7)];
  if (mois?.b) return "complet";
  if (+jour.slice(8) >= REOUVERTURE) return "fin";
  return mois?.a ? "fermee" : "debut";
}

/** Une grande occasion : la découverte se gratte au lieu de se retourner. */
export function grandeOccasion(j: Journal, jour: string): string | null {
  const nieme = Object.keys(j.dec ?? {}).filter(d => d <= jour).length;
  if (j.plan?.ne && j.plan.ne.j.slice(5) == jour.slice(5)) return "C'est ton anniversaire : celle-ci se gratte.";
  if (nieme == 1) return "Ta toute première : celle-ci se gratte.";
  if (nieme == 10 || (nieme > 0 && nieme % 25 == 0)) return "Un compte rond de découvertes : celle-ci se gratte.";
  // Le jour où la semaine est tenue, et lui seul : pas les suivants.
  const tenue = (d: string) => {
    const miennes = habitudesDe(j, d);
    return miennes.length > 0 && miennes.every(h => faitesJusquA(j, h, d) >= h.fois);
  };
  const lundi = new Date(jour + "T12:00").getDay() == 1;
  return tenue(jour) && (lundi || !tenue(decaler(jour, -1)))
    ? "Toutes tes habitudes de la semaine sont tenues : celle-ci se gratte."
    : null;
}

/** Vrai si l'affirmation choisie remplace l'adage du matin. */
export const affirmationAuReveil = (j: Journal = journal()) =>
  j.pan?.planner != "0" && j.pan?.plMots != "0" && j.plan?.reveil ? j.plan.mot : undefined;
