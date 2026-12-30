import { CHAMPS_PRINCIPAUX, themeDe, TUILES, type Champ, type Tuile } from "../donnees/themes";
import type { Journal } from "./journal";

/* Ce que la personne veut voir. Chaque thème est caché, rapide ou détaillé ; chaque page et chaque morceau de l'accueil est
   montré ou non. Cacher n'efface rien : les réponses déjà écrites restent dans le journal. */

export type Niveau = "0" | "1" | "2";
export type Morceau =
  | "raconte"
  | "cercle"
  | "biblio"
  | "habitudes"
  | "meteo"
  | "agenda"
  | "oeuvre"
  | "mot"
  | "question"
  | "jours"
  | "sante"
  | "ia"
  | "capsule"
  | "essai"
  | "voyages"
  | "planner"
  | PartieDuPlanner;
export type PartieDuPlanner = "plObj" | "plRoue" | "plMonde" | "plMots" | "plCiel" | "plBudget";

/** Les questions gardées en version rapide. */
const RAPIDES: Record<string, string[]> = {
  som: ["Heure du coucher", "Heure du réveil", "État au réveil"],
  san: ["État physique"],
  spo: ["Séance de sport", "Marche"],
  men: ["Émotions", "Anxiété"],
  soc: ["Ressenti des relations"],
  sor: ["Sortie dehors"],
  loi: ["Lecture", "Créativité"],
  dev: ["Découvertes"],
  tec: ["Temps d'écran total"],
  ali: ["Quantité mangée", "Respect de mon objectif"],
  tra: ["Ressenti au travail", "Productivité"],
  bil: ["Note de la journée", "Meilleur moment"],
  fin: ["Dépense (€)"],
  mai: ["Rangement"],
  obj: ["Avancée sur un objectif"],
  exp: ["Moment particulier"],
};

/** Sans choix, tout est détaillé : c'est l'app complète. */
export const niveau = (j: Journal, theme: string) => (j.pan?.[theme] ?? "2") as Niveau;
export const montre = (j: Journal, morceau: Morceau) => j.pan?.[morceau] != "0";

/** Une tuile, avec seulement ses thèmes visibles, et le nom à montrer. */
export interface TuileVisible extends Tuile {
  titre: string;
}
export const tuilesDe = (j: Journal): TuileVisible[] =>
  TUILES.map(tuile => {
    const themes = tuile.themes.filter(id => niveau(j, id) != "0");
    // Réduite à un seul de ses thèmes, la tuile porte son nom : « Bilan » plutôt que « Quotidien ».
    return {
      ...tuile,
      themes,
      titre: themes.length == 1 && tuile.themes.length > 1 ? themeDe(themes[0]).nom : tuile.nom,
    };
  }).filter(tuile => tuile.themes.length);

/** Les tuiles à remplir chaque jour : toutes sauf « Plus ». */
export const etapesDe = (j: Journal) => tuilesDe(j).filter(tuile => tuile.nom != "Plus");

const enBref = (champ: Champ): Champ => ({ ...champ, sousChamps: champ.sousChamps.filter(c => c.type == "duree") });

/** Les questions d'un thème : celles montrées d'emblée, et celles derrière « Détails ». */
export function champsDe(j: Journal, theme: string): { principaux: Champ[]; autres: Champ[] } {
  const { champs } = themeDe(theme);
  if (niveau(j, theme) == "1")
    return { principaux: RAPIDES[theme].map(nom => enBref(champs.find(c => c.nom == nom)!)), autres: [] };
  const estPrincipal = (c: Champ) => CHAMPS_PRINCIPAUX[theme].includes(c.nom);
  return { principaux: champs.filter(estPrincipal), autres: champs.filter(c => !estPrincipal(c)) };
}

const ESSENTIEL: Record<string, Niveau> = {
  ...Object.fromEntries(TUILES.flatMap(t => t.themes).map(id => [id, "0" as const])),
  ...{ som: "1", men: "1", bil: "1", raconte: "0", cercle: "0", biblio: "0", question: "0" },
};
export type Formule = "essentiel" | "complet" | "carte";

/** Les jours de travail, la montre, l'IA et le Planner se règlent à part : aucune formule n'y touche. */
const estAPart = (cle: string) => ["jours", "sante", "ia"].includes(cle) || cle.startsWith("pl");

export function appliquerFormule(j: Journal, formule: Formule) {
  const gardes = Object.entries(j.pan ?? {}).filter(([cle]) => estAPart(cle));
  if (formule == "essentiel") j.pan = { ...ESSENTIEL };
  else delete j.pan;
  if (gardes.length) Object.assign((j.pan ??= {}), Object.fromEntries(gardes));
}

const pareil = (a: Record<string, string>, b: Record<string, string>) =>
  [...new Set([...Object.keys(a), ...Object.keys(b)])].every(cle => (a[cle] ?? "2") == (b[cle] ?? "2"));
export function formuleActive({ pan = {} }: Journal): Formule {
  const reste = Object.fromEntries(Object.entries(pan).filter(([cle]) => !estAPart(cle)));
  return pareil(reste, {}) ? "complet" : pareil(reste, ESSENTIEL) ? "essentiel" : "carte";
}
