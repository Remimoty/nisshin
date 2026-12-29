import { creerMagasin } from "./magasin";
import { telephone } from "./telephone";

/* Google Agenda, lu dans le téléphone par l'app Android. Rien n'est modifié ni envoyé. */
export interface Evenement {
  titre: string | null;
  debut: number;
  fin: number;
  /** Toute la journée. */
  jour: boolean;
}
export interface Agenda {
  /** permission : pas encore autorisé ; aucun : pas d'agenda Google sur ce téléphone. */
  etat: "ok" | "permission" | "aucun" | "erreur";
  evenements?: Evenement[];
}

function lire(): Agenda | null {
  try {
    return telephone ? JSON.parse(telephone.agenda()) : null;
  } catch {
    return { etat: "erreur" };
  }
}

const agenda = creerMagasin({ lu: lire(), a: Date.now() });
export const useAgenda = () => agenda.utiliser().lu;
/** Relit l'agenda ; sert aussi à faire disparaître un événement qui vient de finir. */
export const relireAgenda = () => telephone && agenda.ecrire({ lu: lire(), a: Date.now() });
