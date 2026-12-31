import { aujourdhui } from "./dates";
import { modifier, type Graine, type Journal } from "./journal";

/* Les graines : des idées à faire pousser. Chaque sorte a ses étapes ; le dessin, lui, grandit pareil. */

const TOURNAGE = ["Graine", "En écriture", "Tournée"],
  CHEMIN = ["Graine", "En cours", "Aboutie"];
/** Les clés vivent dans le journal : ne pas les changer. */
export const SORTES: Record<string, { nom: string; etapes: string[] }> = {
  // Film et série n'en font qu'une : une ancienne « serie » se lit comme un film.
  film: { nom: "Cinéma", etapes: TOURNAGE },
  art: { nom: "Art", etapes: CHEMIN },
  perso: { nom: "Personnel", etapes: CHEMIN },
  travail: { nom: "Travail", etapes: CHEMIN },
};
const connue = (cle = "film") => (Object.hasOwn(SORTES, cle) ? cle : "film");
export const sorteDe = ({ k }: Graine) => connue(k);

/** Celles que la personne a choisies ; rien tant qu'on ne le lui a pas demandé. */
export const sortesChoisies = ({ sortes }: Journal) => [
  ...new Set((sortes ?? []).map(s => (s == "serie" ? "film" : s)).filter(s => Object.hasOwn(SORTES, s))),
];
export const choisirLesSortes = (sortes: string[]) =>
  modifier(j => {
    // Toujours dans le même ordre, quel que soit celui des touchers.
    j.sortes = Object.keys(SORTES).filter(s => sortes.includes(s));
  });

export const semer = (x: string, k: string) =>
  modifier(j => void (j.graines ??= []).unshift({ id: crypto.randomUUID(), x, j: aujourdhui(), k }));

/** Un rêve devient plutôt un film ; à défaut, la première sorte choisie. */
export const sorteDUnReve = (j: Journal) => {
  const choisies = sortesChoisies(j);
  return !choisies.length || choisies.includes("film") ? "film" : choisies[0];
};
