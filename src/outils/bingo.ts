import envies from "../donnees/bingo.txt?raw";
import { lignes } from "./duJour";
import type { Journal } from "./journal";
import { frEn } from "./langue";
import { planifier } from "./planner";

/* Le bingo de l'année : vingt-cinq envies, à cocher quand elles arrivent. Les cases peuvent rester vides. */

export interface Case {
  t: string;
  ok?: boolean;
}
export const COTE = 5,
  CASES = COTE * COTE;
/** Ce qui tient dans une case. */
export const AU_PLUS = 48;

export const bingoDe = (j: Journal, annee: string): Case[] => {
  const notees = j.plan?.bingo?.[annee] ?? [];
  return Array.from({ length: CASES }, (_, i) => notees[i] ?? { t: "" });
};
export const anneesDuBingo = (j: Journal) => Object.keys(j.plan?.bingo ?? {}).sort();

const changer = (annee: string, place: number, nouvelle: Case) =>
  planifier(p => {
    const grille = Array.from({ length: CASES }, (_, i) => p.bingo?.[annee]?.[i] ?? { t: "" });
    grille[place] = nouvelle;
    (p.bingo ??= {})[annee] = grille;
  });
export const ecrireLaCase = (annee: string, place: number, t: string) =>
  changer(annee, place, { t: t.trim().slice(0, AU_PLUS) });
export const cocherLaCase = (annee: string, place: number, c: Case) =>
  changer(annee, place, { t: c.t, ...(!c.ok && { ok: true }) });

/** Les rangées, les colonnes et les deux diagonales. */
const LIGNES = (() => {
  const rang = Array.from({ length: COTE }, (_, i) => i);
  return [
    ...rang.map(r => rang.map(c => r * COTE + c)),
    ...rang.map(c => rang.map(r => r * COTE + c)),
    rang.map(i => i * COTE + i),
    rang.map(i => i * COTE + COTE - 1 - i),
  ];
})();
export function etatDuBingo(grille: Case[]) {
  const pleines = LIGNES.filter(l => l.every(i => grille[i].ok)),
    /** Ce qui manque à la ligne la plus avancée qui n'est pas finie, si tout y est écrit ou presque. */
    manque = Math.min(...LIGNES.filter(l => !pleines.includes(l)).map(l => l.filter(i => !grille[i].ok).length));
  return {
    faites: grille.filter(c => c.ok).length,
    lignes: pleines.length,
    dansUneLigne: new Set(pleines.flat()),
    manque,
  };
}

/** Des idées pas encore prises, les mêmes toute la journée. */
export const ideesDeBingo = (grille: Case[]) => {
  const prises = new Set(grille.map(c => c.t));
  return lignes(envies)
    .map(([fr, en]) => frEn(fr, en).slice(0, AU_PLUS))
    .filter(t => !prises.has(t));
};
