import { aujourdhui, decaler, enDuree, arrondi } from "./dates";
import { faite, habitudesDe } from "./habitudes";
import { modifier, reponses, sommeil, type Journal, type Reponses } from "./journal";
import { frEn, langue, tr } from "./langue";
import { niveau } from "./panneaux";

/* Une expérience sur soi : une habitude, une chose à regarder, trois semaines. Rien de plus à remplir. */

export const DUREE = 21;
/** En dessous, d'un côté ou de l'autre, on ne compare pas. */
const MINIMUM = 4;

interface Regard {
  nom: string;
  theme: string;
  /** Ce qu'on fait dans la journée se voit dans la nuit et le réveil qui suivent. */
  lendemain?: boolean;
  /** Le champ n'existe que si le thème est détaillé. */
  detail?: boolean;
  lire: (r: Reponses) => number | null;
  dire: (v: number) => string;
  ecart: (v: number) => string;
  /** Un écart plus petit ne veut rien dire. */
  seuil: number;
}
const nombre = (champ: string) => (r: Reponses) => (typeof r[champ] == "number" ? (r[champ] as number) : null),
  surDix = {
    dire: (v: number) => arrondi(v).toLocaleString(langue()) + "/10",
    ecart: (v: number) => {
      const n = arrondi(Math.abs(v)).toLocaleString(langue());
      return v > 0
        ? frEn(`${n} de plus sur 10`, `${n} more out of 10`)
        : frEn(`${n} de moins sur 10`, `${n} less out of 10`);
    },
    seuil: 0.5,
  };
export const REGARDS: Record<string, Regard> = {
  som: {
    nom: "Mon sommeil",
    theme: "som",
    lendemain: true,
    lire: sommeil,
    dire: enDuree,
    ecart: v =>
      enDuree(Math.round(Math.abs(v))) +
      (v > 0 ? frEn(" de sommeil en plus", " more sleep") : frEn(" de sommeil en moins", " less sleep")),
    seuil: 10,
  },
  ene: {
    nom: "Mon énergie au réveil",
    theme: "som",
    lendemain: true,
    detail: true,
    lire: nombre("Énergie au réveil"),
    ...surDix,
  },
  anx: { nom: "Mon anxiété", theme: "men", lire: nombre("Anxiété"), ...surDix },
  not: { nom: "Ma note du jour", theme: "bil", lire: nombre("Note de la journée"), ...surDix },
};
export const regardsPossibles = (j: Journal) =>
  Object.entries(REGARDS).filter(([, r]) => (r.detail ? niveau(j, r.theme) == "2" : niveau(j, r.theme) != "0"));

export const lancerLEssai = (h: string, m: string) =>
  modifier(j => {
    j.essai = { h, m, debut: aujourdhui(), n: DUREE };
  });
export const prolongerLEssai = () =>
  modifier(j => {
    if (j.essai) j.essai.n += DUREE;
  });
export const finirLEssai = () =>
  modifier(j => {
    delete j.essai;
  });

const moyenne = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;

/** Où en est l'expérience ; le résultat n'est donné qu'à la fin, pour ne pas l'influencer. */
export function ouEnEstLEssai(j: Journal) {
  const { essai } = j,
    habitude = essai && habitudesDe(j, aujourdhui()).find(h => h.id == essai.h),
    regard = essai && REGARDS[essai.m];
  if (!essai || !habitude || !regard) return null;
  const avec: number[] = [],
    sans: number[] = [];
  let passes = 0;
  for (let i = 0; i < essai.n; i++) {
    const jour = decaler(essai.debut, i),
      lu = regard.lendemain ? decaler(jour, 1) : jour;
    if (jour >= aujourdhui()) break;
    passes++;
    const v = regard.lire(reponses(j, lu, regard.theme));
    if (v != null) (faite(j, habitude, jour) ? avec : sans).push(v);
  }
  const fini = passes >= essai.n,
    assez = avec.length >= MINIMUM && sans.length >= MINIMUM,
    ecart = assez ? moyenne(avec) - moyenne(sans) : 0;
  return {
    habitude,
    regard,
    passes,
    total: essai.n,
    fini,
    avec: avec.length,
    sans: sans.length,
    resultat:
      fini && assez
        ? {
            avec: regard.dire(moyenne(avec)),
            sans: regard.dire(moyenne(sans)),
            conclusion: Math.abs(ecart) < regard.seuil ? tr("Pas de vraie différence.") : regard.ecart(ecart) + ".",
          }
        : null,
  };
}
