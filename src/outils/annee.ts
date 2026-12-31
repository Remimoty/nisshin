import { aujourdhui } from "./dates";
import { modifier, type Journal } from "./journal";
import { retenir, seRappeler } from "./memoire";
import { simplifier } from "./recit";
import { enTexte } from "./recherche";

/* Le mot de l'année : une direction, pas une résolution. On le choisit une fois, il se cache, et revient fin décembre avec ce que l'année en
   a gardé. */

/** Des mots tout prêts, et l'adage (son numéro) qui dit la même chose. */
export const MOTS: [string, string][] = [
  ["Oser", "27"],
  ["Ralentir", "12"],
  ["Finir", "35"],
  ["Créer", "36"],
  ["Apprendre", "19"],
  ["Tenir", "18"],
  ["Lâcher prise", "31"],
  ["M'ouvrir aux autres", "42"],
];
export const adageDuMot = (x: string) => MOTS.find(([mot]) => mot == x)?.[1];

/** Du 26 décembre au 31 janvier, l'accueil propose d'en choisir un ; en décembre, c'est pour l'année qui vient. */
export function anneeAChoisir({ annees = {} }: Journal, jour = aujourdhui()) {
  const an = +jour.slice(0, 4),
    fin = jour.slice(5) >= "12-26",
    voulue = String(fin ? an + 1 : an);
  return (fin || jour.slice(5) <= "01-31") && !annees[voulue] && seRappeler("motRefuse") != voulue ? voulue : undefined;
}
export const refuserLeMot = (an: string) => retenir("motRefuse", an);
export const choisirLeMot = (an: string, x: string) =>
  modifier(j => {
    (j.annees ??= {})[an] = { x: x.trim() };
  });

/** Celui qui revient : l'année finit, ou est finie depuis peu, et il n'a pas été rangé. */
export function motRendu({ annees = {} }: Journal, jour = aujourdhui()) {
  const an = jour.slice(5) >= "12-26" ? jour.slice(0, 4) : String(+jour.slice(0, 4) - 1),
    mot = annees[an];
  return mot && !mot.vu ? { an, x: mot.x } : undefined;
}
export const rangerLeMot = (an: string) => modifier(j => void (j.annees![an].vu = true));

/** Le début des mots qui comptent : « Finir » retrouve « fini », « finissait ». */
const racines = (x: string) =>
  simplifier(x)
    .split(/[^a-z]+/)
    .filter(m => m.length > 3)
    .map(m => m.slice(0, Math.max(4, m.length - 2)));

/** Ce que l'année en a gardé : les phrases où ce mot passe, et ce qui a été mené au bout. */
export function bilanDuMot(j: Journal, an: string, x: string) {
  const cherches = racines(x),
    dedans = (jour = "") => jour.startsWith(an);
  return {
    phrases: enTexte(j)
      .filter(({ jour }) => dedans(jour))
      .flatMap(({ jour, passages }) =>
        passages
          .filter(p => p.texte.length > 12 && cherches.some(r => new RegExp("\\b" + r).test(p.simple)))
          .map(p => ({ jour, texte: p.texte })),
      )
      .slice(0, 12),
    objectifs: (j.plan?.obj ?? []).filter(o => o.e == "f").length,
    oeuvres: (j.lib ?? []).filter(o => o.status == "Terminé" && dedans(o.le)).length,
    jours: Object.keys(j.d).filter(dedans).length,
  };
}
