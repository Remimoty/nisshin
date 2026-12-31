import { SORTES } from "../donnees/fois";
import { aujourdhui } from "./dates";
import { suivreLesReponses } from "./fois";
import { modifier, repondre, reponses, type Journal } from "./journal";

/* Une journée en deux temps : le matin et l'après-midi. La réponse du jour reste la réunion des deux, pour que tout le reste de l'app
   (livre, souvenirs, recherche) continue de la lire sans rien savoir de ce découpage. */

/** Les questions qui peuvent se répondre en deux fois. */
export const EN_DEUX = ["men|Émotions", "san|État physique"];
export const MOITIES = ["Matin", "Après-midi et soir"];

export const moities = (j: Journal, jour: string, cle: string) => j.demi?.[jour]?.[cle];

/** Coupe la journée. Ce qui était déjà coché va au matin si l'on est encore le matin, sinon à l'après-midi. */
export const separer = (jour: string, cle: string) =>
  modifier(j => {
    const [theme, champ] = cle.split("|"),
      deja = (reponses(j, jour, theme)[champ] as string[] | undefined) ?? [],
      matin = jour == aujourdhui() && new Date().getHours() < 15;
    ((j.demi ??= {})[jour] ??= {})[cle] = matin ? [[...deja], []] : [[], [...deja]];
  });
/** Revient à une seule réponse, sans rien perdre. */
export const reunirLaJournee = (jour: string, cle: string) =>
  modifier(j => {
    delete j.demi![jour][cle];
    if (!Object.keys(j.demi![jour]).length) delete j.demi![jour];
  });
/** Répond pour une moitié ; la réponse du jour suit. */
export function repondreUneMoitie(j: Journal, jour: string, cle: string, laquelle: number, choix: string[]) {
  const nouvelles = moities(j, jour, cle)!.map((m, i) => (i == laquelle ? choix : m)),
    [theme, champ] = cle.split("|");
  modifier(j => void (j.demi![jour][cle] = nouvelles));
  const reunies = [...new Set(nouvelles.flat())];
  repondre(jour, theme, champ, reunies, true);
  if (cle in SORTES) modifier(j => suivreLesReponses(j, jour, cle, reunies));
}
