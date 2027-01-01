import quetes from "../donnees/quetes.txt?raw";
import { aujourdhui, decaler } from "./dates";
import { hasard, lignes } from "./duJour";
import { modifier, type Journal } from "./journal";
import { frEn } from "./langue";

/* La quête du jour : une petite chose à faire, cachée tant qu'on ne l'a pas touchée. Acceptée, elle attend jusqu'au lendemain soir ; laissée,
   elle revient plus tard. Rien n'est jamais raté. */

/** « vue » : découverte, sans réponse encore. */
export type EtatDeQuete = "vue" | "oui" | "fait" | "non";
export interface QueteDuJour {
  /** Son numéro dans la liste. */
  q: string;
  e: EtatDeQuete;
  /** Combien d'autres ont été demandées ce jour-là. */
  n?: number;
}
export interface Quete {
  numero: string;
  nom: string;
  dit: string;
  /** Elle peut servir de seconde du jour. */
  film: boolean;
}
const TOUTES = new Map(
  lignes(quetes).map(([numero, film, nom, dit, name, said]) => [numero, { film: film == "f", nom, dit, name, said }]),
);
export const queteDe = (numero: string): Quete | undefined => {
  const q = TOUTES.get(numero);
  return q && { numero, film: q.film, nom: frEn(q.nom, q.name), dit: frEn(q.dit, q.said) };
};
/** « Une autre » : deux fois, sinon on fait défiler jusqu'à la plus facile. */
export const AUTRES = 2;

/** Jamais, une par semaine, ou chaque jour. */
export type Rythme = "0" | "1" | "2";
export const rythmeDesQuetes = (j: Journal) =>
  (["0", "1"].includes(j.pan?.quetes ?? "") ? j.pan!.quetes : "2") as Rythme;

/** Ce qui a été laissé revient après une semaine, ce qui est fait après six mois. */
const REPOS: Record<EtatDeQuete, number> = { vue: 3, oui: 30, non: 7, fait: 180 };
/** rang : 0 pour celle du jour, puis celles de « Une autre ». L'ordre ne tient pas compte du jour même : elles ne se répètent pas. */
function choisir(j: Journal, jour: string, rang = 0) {
  const libre = new Map<string, number>();
  for (const [d, { q, e }] of Object.entries(j.quetes ?? {}))
    if (d != jour) libre.set(q, Math.max(Date.parse(d) + REPOS[e] * 86_400_000, libre.get(q) ?? 0));
  const maintenant = Date.parse(jour),
    quand = (n: string) => Math.max(libre.get(n) ?? 0, maintenant),
    // Celles qui se reposent encore passent après, la plus ancienne d'abord.
    ordre = [...TOUTES.keys()].sort((a, b) => quand(a) - quand(b) || hasard(jour + a) - hasard(jour + b));
  return ordre[rang];
}

/** Celle qu'on a acceptée hier, et qu'on a encore le droit de finir. */
const reportee = (j: Journal, jour: string) => {
  const hier = j.quetes?.[decaler(jour, -1)];
  return hier?.e == "oui" && !j.quetes?.[jour] ? hier : undefined;
};
/** La quête de ce jour : déjà découverte, reportée d'hier, ou encore cachée (sans état). Rien si ce n'est pas le jour. */
export function queteDuJour(
  j: Journal,
  jour = aujourdhui(),
): { q: Quete; e?: EtatDeQuete; n: number; le: string } | undefined {
  const rythme = rythmeDesQuetes(j),
    sienne = j.quetes?.[jour],
    hier = reportee(j, jour),
    notee = sienne ?? hier;
  if (rythme == "0") return;
  if (notee) {
    const q = queteDe(notee.q);
    if (q) return { q, e: notee.e, n: notee.n ?? 0, le: sienne ? jour : decaler(jour, -1) };
  }
  // Une par semaine : pas avant sept jours après la dernière.
  if (rythme == "1" && Object.keys(j.quetes ?? {}).some(d => d > decaler(jour, -7) && d < jour)) return;
  const q = queteDe(choisir(j, jour));
  return q && { q, n: 0, le: jour };
}

/** Note une réponse, ou la découverte elle-même. */
export const repondreALaQuete = (le: string, q: string, e: EtatDeQuete, n = 0) =>
  modifier(j => {
    (j.quetes ??= {})[le] = { q, e, ...(n && { n }) };
  });
export const uneAutreQuete = (j: Journal, jour: string, n: number) =>
  repondreALaQuete(jour, choisir(j, jour, n + 1), "vue", n + 1);

/** Combien de jours d'ouverture de suite la quête n'a pas été prise, du plus récent au plus ancien. */
export function laisseesDeSuite(j: Journal, jours: string[]) {
  let n = 0;
  for (const jour of jours.toSorted().reverse()) {
    if (["oui", "fait"].includes(j.quetes?.[jour]?.e ?? "")) break;
    n++;
  }
  return n;
}
