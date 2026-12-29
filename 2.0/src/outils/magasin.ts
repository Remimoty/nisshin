import { useSyncExternalStore } from "react";

/**
 * Une valeur partagée entre plusieurs pages. Quand elle change, seuls les composants qui l'utilisent se redessinent.
 * lire / ecrire / changer fonctionnent partout ; utiliser est réservé aux composants React.
 */
export function creerMagasin<T extends object>(depart: T) {
  let valeur = depart;
  const abonnes = new Set<() => void>();
  const lire = () => valeur;
  const ecrire = (suivante: T) => {
    if (suivante === valeur) return;
    valeur = suivante;
    abonnes.forEach(prevenir => prevenir());
  };
  const abonner = (prevenir: () => void) => {
    abonnes.add(prevenir);
    return () => void abonnes.delete(prevenir);
  };
  return {
    lire,
    ecrire,
    changer: (partie: Partial<T>) => ecrire({ ...valeur, ...partie }),
    utiliser: () => useSyncExternalStore(abonner, lire),
  };
}

const gardees = creerMagasin<Record<string, unknown>>({});

/** Comme useState, mais la valeur survit au changement de page (menus ouverts, onglet choisi…). Oubliée à la fermeture. */
export function useGarde<T>(cle: string, depart: T): [T, (valeur: T) => void] {
  const toutes = gardees.utiliser();
  return [cle in toutes ? (toutes[cle] as T) : depart, valeur => garder(cle, valeur)];
}

export const garder = (cle: string, valeur: unknown) => gardees.changer({ [cle]: valeur });
