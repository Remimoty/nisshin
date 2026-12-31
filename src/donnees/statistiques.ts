import { moisDe } from "../outils/dates";
import { sommeil, type Journal, type Reponses } from "../outils/journal";

export interface Mesure {
  titre: string;
  /** Lit la valeur d'un jour, ou null si rien n'est noté. */
  lire: (r: Reponses, jour: string, j: Journal) => number | null;
  /** note : courbe de 0 à 10 ; ouiNon : points réussis ou non ; poids : courbe ; sinon colonnes. */
  forme?: "note" | "ouiNon" | "poids";
  /** 1 si une hausse est une bonne nouvelle (par défaut), -1 si c'en est une mauvaise, 0 si neutre. */
  sens?: number;
  /** Le matin et l'après-midi, quand on a répondu en deux fois. */
  moities?: (jour: string, j: Journal) => (number | null)[] | undefined;
  aide?: string;
  /** Sans ce nombre de jours remplis dans le mois, la courbe ne dirait rien : elle ne se montre pas. */
  minimum?: number;
}

const champ = (nom: string) => (r: Reponses) => (r[nom] as number) ?? null,
  combien = (nom: string) => (r: Reponses) => (r[nom] as string[])?.length ?? null,
  heures =
    (...noms: string[]) =>
    (r: Reponses) => {
      const durees = noms.map(nom => r[nom] as number).filter(d => d != null);
      return durees.length ? durees.reduce((a, b) => a + b, 0) / 60 : null;
    };
const RANGEMENT = ["Aucun", "Léger", "Moyen", "Important"];

/** Ce que montre la courbe de chaque thème. */
export const MESURES: Record<string, Mesure> = {
  som: {
    titre: "Heures de sommeil",
    lire: r => {
      const nuit = sommeil(r);
      return nuit == null ? null : nuit / 60;
    },
  },
  san: { titre: "Poids (kg)", lire: (_, jour, j) => j.w[moisDe(jour)] ?? null, forme: "poids", sens: 0 },
  spo: {
    titre: "Heures d'activité",
    lire: heures("Durée séance", "Durée marche", "Durée cardio", "Durée étirements", "Durée mobilité"),
  },
  ali: {
    titre: "Objectif respecté",
    lire: r => (Object.keys(r).length ? +!!r["Respect de mon objectif"] : null),
    forme: "ouiNon",
  },
  men: { titre: "Anxiété /10", lire: champ("Anxiété"), forme: "note", sens: -1 },
  tra: { titre: "Productivité /10", lire: champ("Productivité"), forme: "note" },
  fin: { titre: "Dépenses (€)", lire: champ("Dépense (€)"), sens: -1 },
  soc: { titre: "Qualité des moments /10", lire: champ("Qualité du moment"), forme: "note" },
  mai: {
    titre: "Rangement (0 à 3)",
    lire: r => (r.Rangement ? RANGEMENT.indexOf(r.Rangement as string) : null),
    sens: 0,
  },
  loi: { titre: "Activités créatives", lire: combien("Créativité") },
  dev: { titre: "Découvertes", lire: combien("Découvertes") },
  tec: { titre: "Écran (heures)", lire: heures("Temps d'écran total"), sens: -1 },
  sor: { titre: "Heures dehors", lire: heures("Durée sortie") },
  obj: {
    titre: "Avancée sur un objectif",
    lire: r => (r["Avancée sur un objectif"] == null ? null : +(r["Avancée sur un objectif"] == "Oui")),
    forme: "ouiNon",
  },
  exp: { titre: "Importance /10", lire: champ("Importance"), forme: "note" },
  bil: { titre: "Note de la journée /10", lire: champ("Note de la journée"), forme: "note" },
};

const AGREABLES = "Joie,Bonheur,Sérénité,Reconnaissance,Fierté,Motivation,En forme,Léger".split(","),
  NEUTRES = "Neutre,Nostalgie,Normal".split(",");
/** Un mot devient un nombre : agréable 10, neutre 5, pénible 0. « Autre » ne dit rien. */
export const climat = (mots: unknown): number | null => {
  const dits = Array.isArray(mots) ? mots.filter(m => m != "Autre") : [];
  return dits.length
    ? dits.reduce((s, m) => s + (AGREABLES.includes(m) ? 10 : NEUTRES.includes(m) ? 5 : 0), 0) / dits.length
    : null;
};
const enClimat = (theme: string, nom: string, titre: string): Mesure => ({
  ...{
    titre,
    forme: "note",
    aide: "Agréable compte 10, neutre 5, pénible 0. Une journée coupée en deux donne deux points.",
  },
  lire: (r, jour, j) => {
    const deux = j.demi?.[jour]?.[theme + "|" + nom]?.map(climat).filter(n => n != null);
    return deux?.length ? deux.reduce((a, b) => a + b, 0) / deux.length : climat(r[nom]);
  },
  moities: (jour, j) => j.demi?.[jour]?.[theme + "|" + nom]?.map(climat),
});
const apport = (nom: string): Mesure => ({ titre: nom, lire: champ(nom), sens: 0, minimum: 7 });
/** Les courbes de plus, sous la première. */
export const EN_PLUS: Record<string, Mesure[]> = {
  men: [enClimat("men", "Émotions", "Humeur /10")],
  san: [enClimat("san", "État physique", "Forme physique /10")],
  ali: ["Calories (kcal)", "Protéines (g)", "Glucides (g)", "Lipides (g)", "Fibres (g)"].map(apport),
};
