import { aujourdhui, decaler, moisDe } from "./dates";
import type { Journal, Personne } from "./journal";
import { frEn } from "./langue";

/* Une naissance s'écrit « 1990-05-14 », ou « 05-14 » quand on ne connaît pas l'année. */

export interface Naissance {
  jour: number;
  mois: number;
  annee?: number;
}
export function lireNaissance(texte = ""): Partial<Naissance> {
  const lu = /^(?:(\d{4})-)?(\d\d)-(\d\d)$/.exec(texte);
  return lu ? { annee: lu[1] ? +lu[1] : undefined, mois: +lu[2], jour: +lu[3] } : {};
}

const deux = (n: number) => String(n).padStart(2, "0");
/** undefined si le jour n'existe pas, comme un 31 avril. Le 29 février est accepté. */
export function ecrireNaissance({ jour, mois, annee }: Partial<Naissance>) {
  if (!jour || !mois || mois > 12 || jour > new Date(2024, mois, 0).getDate()) return undefined;
  const bonneAnnee = annee && annee > 1700 && annee <= new Date().getFullYear();
  return (bonneAnnee ? annee + "-" : "") + deux(mois) + "-" + deux(jour);
}

/** L'année n'est pas bissextile : le 29 février se fête le 28. */
const feteLe = (texte: string, annee: number) => {
  const jour = texte.slice(-5);
  return `${annee}-${jour == "02-29" && new Date(annee, 2, 0).getDate() == 28 ? "02-28" : jour}`;
};

/** Le prochain jour où il se fête, et dans combien de jours. */
export function prochainAnniversaire(naissance: string) {
  const ici = aujourdhui(),
    annee = +ici.slice(0, 4),
    jour = [annee, annee + 1].map(a => feteLe(naissance, a)).find(j => j >= ici)!;
  return { jour, dans: Math.round((Date.parse(jour) - Date.parse(ici)) / 86_400_000) };
}

export const anniversairesDu = (j: Journal, jour: string) =>
  (j.people ?? []).filter(p => p.anniv && !p.mort && feteLe(p.anniv, +jour.slice(0, 4)) == jour);

/** « ses 30 ans », ou rien si l'on ne connaît pas l'année. */
export function age(p: Personne, jour: string) {
  const { annee } = lireNaissance(p.anniv);
  return annee && +jour.slice(0, 4) > annee ? +jour.slice(0, 4) - annee : null;
}

/** Les anniversaires des jours qui viennent, le plus proche d'abord. */
export const bientot = (j: Journal, jour: string, jours: number) =>
  Array.from({ length: jours }, (_, dans) =>
    anniversairesDu(j, decaler(jour, dans)).map(personne => ({ personne, dans, jour: decaler(jour, dans) })),
  ).flat();

/** L'année d'une date, entière ou non. */
const anneeDe = (texte = "") => +texte.slice(0, 4) || undefined;
/** Son âge aujourd'hui, ou à sa mort. sur : faux quand le jour manque, à un an près. */
export function ageDe(p: Personne): { ans: number; sur: boolean } | null {
  const { annee, mois, jour } = lireNaissance(p.anniv),
    ne = annee ?? p.ne,
    fin = p.mort ?? aujourdhui(),
    mort = anneeDe(fin);
  if (!ne || !mort) return null;
  const jourDit = !!annee && fin.length == 10,
    pasEncore = jourDit && fin.slice(5) < `${deux(mois!)}-${deux(jour!)}`,
    ans = mort - ne - (pasEncore ? 1 : 0);
  return ans >= 0 && ans < 130 ? { ans, sur: jourDit } : null;
}
/** « 64 ans », « 1932 – 2015 » ; rien si l'on ne sait pas. */
export function direLAge(p: Personne) {
  const ne = lireNaissance(p.anniv).annee ?? p.ne;
  if (p.mort) return [ne ?? "?", anneeDe(p.mort)].join(" – ");
  const a = ageDe(p);
  return a ? (a.sur ? "" : "≈ ") + frEn(a.ans + (a.ans > 1 ? " ans" : " an"), String(a.ans)) : "";
}

export function direLAnniversaire(p: Personne, jour: string, dans: number) {
  const ans = age(p, jour),
    quand =
      dans == 0
        ? frEn("Aujourd'hui", "Today")
        : dans == 1
          ? frEn("Demain", "Tomorrow")
          : frEn(`Dans ${dans} jours`, `In ${dans} days`);
  return frEn(
    `${quand}, ${p.name} fête ${ans ? `ses ${ans} ans` : "son anniversaire"}`,
    `${quand}, ${p.name} ${ans ? `turns ${ans}` : "has a birthday"}`,
  );
}

export const anniversairesDuMois = (j: Journal, mois: string) =>
  new Set(
    (j.people ?? [])
      .filter(p => p.anniv && !p.mort)
      .map(p => feteLe(p.anniv!, +mois.slice(0, 4)))
      .filter(jour => moisDe(jour) == mois),
  );
