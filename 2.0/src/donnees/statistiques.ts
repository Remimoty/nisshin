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
