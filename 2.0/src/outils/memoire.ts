// Ce qui reste sur le téléphone quand l'app est fermée. Le préfixe évite de toucher au journal de la version 1,
// qui partage la même adresse web.
const PREFIXE = "nisshin2.";

export const seRappeler = (cle: string) => localStorage.getItem(PREFIXE + cle);
export const retenir = (cle: string, valeur: string | number) => localStorage.setItem(PREFIXE + cle, String(valeur));
export const oublier = (cle: string) => localStorage.removeItem(PREFIXE + cle);
