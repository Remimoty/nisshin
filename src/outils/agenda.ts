import { aujourdhui, decaler, enJour } from "./dates";
import { journal } from "./journal";
import { creerMagasin } from "./magasin";
import { montre } from "./panneaux";
import { telephone } from "./telephone";

/* Google Agenda, lu dans le téléphone par l'app Android. Rien n'est modifié ni envoyé. */
export interface Evenement {
  titre: string | null;
  debut: number;
  fin: number;
  /** Toute la journée. */
  jour: boolean;
  /** Son numéro dans l'agenda, et s'il revient. Seulement dans la lecture de l'année. */
  id?: string;
  rep?: boolean;
}
export interface Agenda {
  /** permission : pas encore autorisé ; aucun : pas d'agenda Google sur ce téléphone. */
  etat: "ok" | "permission" | "aucun" | "erreur";
  evenements?: Evenement[];
}

/** Coupé dans les réglages, l'agenda n'est plus lu du tout, même si Android le permet encore. */
const voulu = () => montre(journal(), "google");

function lire(): Agenda | null {
  try {
    return telephone && voulu() ? JSON.parse(telephone.agenda()) : null;
  } catch {
    return { etat: "erreur" };
  }
}

const agenda = creerMagasin({ lu: lire(), a: Date.now() });
export const useAgenda = () => agenda.utiliser().lu;
/** Relit l'agenda ; sert aussi à faire disparaître un événement qui vient de finir. */
export const relireAgenda = () => {
  if (!telephone) return;
  autresJours.clear();
  agenda.ecrire({ lu: lire(), a: Date.now() });
};

const autresJours = new Map<string, Evenement[]>();
/** Les événements d'un jour, sans déranger Android à chaque lettre tapée : relus seulement avec l'agenda. */
export function evenementsConnus(jour: string): Evenement[] {
  const { lu, a } = agenda.lire();
  if (jour == aujourdhui() && enJour(new Date(a)) == jour) return lu?.evenements ?? [];
  if (!autresJours.has(jour)) autresJours.set(jour, evenementsDu(jour));
  return autresJours.get(jour)!;
}

/** Les événements d'un autre jour ; rien tant que l'agenda n'est pas autorisé, ou avec une ancienne version de l'app. */
export function evenementsDu(jour: string): Evenement[] {
  try {
    return (telephone?.agendaDu && voulu() && (JSON.parse(telephone.agendaDu(jour)) as Agenda).evenements) || [];
  } catch {
    return [];
  }
}

/** Tout ce qui vient d'ici un an ; rien sans autorisation, ou avec une ancienne version de l'app. */
export function evenementsDeLAnnee(): Evenement[] {
  try {
    const lu = telephone?.agendaEntre && voulu() && telephone.agendaEntre(aujourdhui(), decaler(aujourdhui(), 365));
    return (lu && (JSON.parse(lu) as Agenda).evenements) || [];
  } catch {
    return [];
  }
}
/** Ouvre l'agenda du téléphone sur un événement déjà rempli ; c'est la personne qui l'enregistre. */
export const peutAjouter = () => !!telephone?.agendaAjouter;
export const ajouterALAgenda = (titre: string, jour: string, heure?: string) => {
  const debut = heure ? +new Date(`${jour}T${heure}`) : Date.parse(jour);
  telephone!.agendaAjouter!(titre, debut, debut + (heure ? 45 * 60_000 : 86_400_000), !heure);
};
