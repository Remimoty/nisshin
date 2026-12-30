import { modifier, type Journal, type Voyage } from "./journal";

/* Un voyage : un nom et deux dates. Ce qui a été noté entre les deux devient un carnet, parmi les livres. */

export const voyagesDe = (j: Journal, annee: string) =>
  (j.voyages ?? [])
    .filter(v => v.du.slice(0, 4) <= annee && v.au.slice(0, 4) >= annee)
    .sort((a, b) => (a.du < b.du ? 1 : -1));

export const enVoyage = (j: Journal, jour: string) => !!j.voyages?.some(v => v.du <= jour && jour <= v.au);

export const garderLeVoyage = (voyage: Voyage) =>
  modifier(j => {
    j.voyages = [...(j.voyages ?? []).filter(v => v.id != voyage.id), voyage];
  });
/** Le voyage seulement : les journées, elles, restent. */
export const supprimerLeVoyage = (id: string) =>
  modifier(j => {
    j.voyages = j.voyages?.filter(v => v.id != id);
  });

export const dureeDuVoyage = ({ du, au }: { du: string; au: string }) =>
  Math.round((Date.parse(au) - Date.parse(du)) / 86_400_000) + 1;
