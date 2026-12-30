// Ce qui reste sur le téléphone quand l'app est fermée. Ne jamais changer ce préfixe : les journaux y sont rangés.
const PREFIXE = "nisshin2.";
/** Le journal de la version 1 sur iPhone, qui avait la même adresse web. */
const ANCIEN_JOURNAL = "givre";

export const seRappeler = (cle: string) => localStorage.getItem(PREFIXE + cle);
/** Rien si la personne est repartie de zéro depuis. */
export const lireLAncienJournal = () => (seRappeler("sansAncien") ? null : localStorage.getItem(ANCIEN_JOURNAL));
export const retenir = (cle: string, valeur: string | number) => localStorage.setItem(PREFIXE + cle, String(valeur));
export const oublier = (cle: string) => localStorage.removeItem(PREFIXE + cle);
/** Oublie tout ce que cette app a retenu, sauf ces clés. */
export const oublierTout = (sauf: string[]) =>
  Object.keys(localStorage)
    .filter(cle => cle.startsWith(PREFIXE) && !sauf.includes(cle.slice(PREFIXE.length)))
    .forEach(cle => localStorage.removeItem(cle));
