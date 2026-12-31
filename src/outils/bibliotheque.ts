import { A_VOIR, journal, modifier, type Oeuvre } from "./journal";
import { aujourdhui } from "./dates";

/* Ce que « Loisirs » écrit dans la bibliothèque. Une œuvre du jour porte la date dans son « log ». */

/** Ce qui se finit en une fois : jamais « en cours ». */
export const seFinitEnUneFois = (type: string) => type == "Film" || type == "Album";

export const statutDuJour = (place: number, jour: string, etat: string) =>
  modifier(j => {
    const o = j.lib![place];
    o.log[jour] = etat;
    o.status = etat == "Terminé" ? "Terminé" : "En cours";
    if (etat == "Terminé") o.le = jour;
  });

/** Celles créées pendant cette visite : les retirer les efface, si rien d'autre n'y a été écrit. */
const neuves = new Set<string>();
const cle = (o: Oeuvre) => o.type + "|" + o.title;

/** Regardée, jouée, lue ou écoutée ce jour-là. Inconnue, elle entre dans la bibliothèque. */
export function choisirAujourdhui(
  type: string,
  voulue: Partial<Oeuvre> & { title: string },
  jour: string,
  place?: number,
): Oeuvre {
  const etat = seFinitEnUneFois(type) ? "Terminé" : "Continué";
  if (place == null) {
    const { an, par, ref, title } = voulue,
      nouvelle: Oeuvre = {
        ...{ type, title, status: "En cours", log: {}, le: aujourdhui() },
        ...(an && { an }),
        ...(par && { par }),
        ...(ref && { ref }),
      };
    neuves.add(cle(nouvelle));
    modifier(j => void (j.lib ??= []).unshift(nouvelle));
    statutDuJour(0, jour, etat);
  } else statutDuJour(place, jour, etat);
  return journal().lib![place ?? 0];
}

export const oublierAujourdhui = (place: number, jour: string) =>
  modifier(j => {
    const o = j.lib![place];
    delete o.log[jour];
    if (neuves.has(cle(o)) && !Object.keys(o.log).length && !o.note && !o.avis && !o.img) j.lib!.splice(place, 1);
    else if (o.status == "En cours" && !Object.keys(o.log).length) o.status = A_VOIR;
  });
