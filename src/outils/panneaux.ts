import { CHAMPS_PRINCIPAUX, RETIREES, themeDe, TUILES, type Champ, type Tuile } from "../donnees/themes";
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
  | "morceaux"
  | "sante"
  | "repas"
  | "google"
  | "ia"
  | "capsule"
  | "essai"
  | "voyages"
  | "voix"
  | "annee"
  | "photo"
  | "idee"
  | "secouer"
  | "alleger"
  | "planner"
  | PartieDuPlanner;
export type PartieDuPlanner = "plObj" | "plRoue" | "plMonde" | "plMots" | "plCiel" | "plBudget" | "plSante" | "plBingo";

/** Les questions gardées en version rapide. */
const RAPIDES: Record<string, string[]> = {
  som: ["Heure du coucher", "Heure du réveil", "État au réveil", "Fatigue au réveil"],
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

/** Assez de journées pour savoir ce qui ne sert pas. */
const ASSEZ = 30;
/** Les questions arrivées ou sorties de leur cachette : on leur laisse le temps d'être vues. À vider quand la date est passée. */
const NEUVES: Record<string, string> = {
  "ali|Apports détaillés": "2027-06-01",
  "som|Fatigue au réveil": "2027-07-01",
  "som|Mal de tête au réveil": "2027-07-01",
};
const jamais = new WeakMap<object, Map<string, string[]>>();
/** Celles auxquelles on n'a jamais répondu, en trente jours où ce thème a été rempli. Rien tant que la personne ne l'a pas demandé. */
export function jamaisRemplies(j: Journal, theme: string): string[] {
  if (j.pan?.vides != "0") return [];
  // Le journal est neuf à chaque changement, mais les jours ne le sont pas : le calcul se garde avec eux.
  const gardes = jamais.get(j.d) ?? new Map<string, string[]>();
  jamais.set(j.d, gardes);
  if (!gardes.has(theme)) {
    const reponses = Object.values(j.d).flatMap(jour => (jour[theme] ? [jour[theme]] : [])),
      vues = new Set(reponses.flatMap(r => Object.keys(r))),
      aujourdhui = new Date().toISOString().slice(0, 10);
    gardes.set(
      theme,
      reponses.length < ASSEZ
        ? []
        : themeDe(theme)
            .champs.filter(c => !c.sousChamps.some(d => vues.has(d.nom)))
            .map(c => c.nom)
            // Le poids se garde à part, une fois par mois.
            .filter(nom => !vues.has(nom) && !/^Poids/.test(nom) && !((NEUVES[theme + "|" + nom] ?? "") > aujourdhui)),
    );
  }
  return gardes.get(theme)!;
}

/** Les questions d'un thème : celles montrées d'emblée, et celles derrière « Détails ». */
export function champsDe(j: Journal, theme: string): { principaux: Champ[]; autres: Champ[] } {
  const { champs: tous } = themeDe(theme),
    champs = tous.filter(c => !RETIREES.includes(theme + "|" + c.nom) && !jamaisRemplies(j, theme).includes(c.nom));
  if (niveau(j, theme) == "1")
    return { principaux: RAPIDES[theme].flatMap(nom => champs.filter(c => c.nom == nom)).map(enBref), autres: [] };
  const estPrincipal = (c: Champ) => CHAMPS_PRINCIPAUX[theme].includes(c.nom);
  return { principaux: champs.filter(estPrincipal), autres: champs.filter(c => !estPrincipal(c)) };
}

const ESSENTIEL: Record<string, Niveau> = {
  ...Object.fromEntries(TUILES.flatMap(t => t.themes).map(id => [id, "0" as const])),
  ...{ som: "1", men: "1", bil: "1", raconte: "0", cercle: "0", biblio: "0", question: "0" },
};
export type Formule = "essentiel" | "complet" | "carte";

/** Les jours de travail, la montre, les repas, Google Agenda, l'IA et le Planner se règlent à part : aucune formule n'y touche. */
const estAPart = (cle: string) =>
  [
    "jours",
    "sante",
    "repas",
    "google",
    "ia",
    "vides",
    "ecran",
    "quetes",
    "photo",
    "idee",
    "secouer",
    "alleger",
  ].includes(cle) ||
  cle.startsWith("pl") ||
  cle.startsWith("lire");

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
