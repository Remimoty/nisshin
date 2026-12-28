import type { Personne } from "./journal";
import { frEn, tr } from "./langue";

/** Les liens possibles avec une personne du Cercle, et leur couleur. */
export const COULEURS_DES_LIENS: Record<string, string> = {
  "Famille proche": "#ff6b6b",
  "Famille éloignée": "#ff9f5a",
  "Meilleurs amis": "#ffd166",
  "Amis proches": "#5fd38d",
  Amis: "#35c9c0",
  Connaissances: "#5b9dff",
  "Relations spéciales": "#c78bff",
  Autre: "#93a4b8",
};
export const LIENS = Object.keys(COULEURS_DES_LIENS);

/** Les premiers journaux ne connaissaient que « Famille ». */
export const lienDe = ({ rel }: Pick<Personne, "rel">) =>
  rel == "Famille" ? "Famille proche" : rel && LIENS.includes(rel) ? rel : "Autre";

// « Connaissances » est aussi un thème du journal, traduit autrement.
export const nomDuLien = (lien: string) => (lien == "Connaissances" ? frEn(lien, "Acquaintances") : tr(lien));

export const initiales = (nom: string) =>
  nom
    .trim()
    .split(/[\s-]+/)
    .slice(0, 2)
    .map(mot => [...mot][0])
    .join("")
    .toUpperCase();
