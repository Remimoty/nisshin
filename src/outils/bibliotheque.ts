import { A_VOIR, journal, modifier, type Journal, type Oeuvre } from "./journal";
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
  k?: string,
): Oeuvre {
  const etat = seFinitEnUneFois(type) ? "Terminé" : "Continué";
  if (place == null) {
    const { an, par, ref, title } = voulue,
      nouvelle: Oeuvre = {
        ...{ type, title, status: "En cours", log: {}, le: aujourdhui() },
        ...(an && { an }),
        ...(par && { par }),
        ...(ref && { ref }),
        ...(k && { k }),
      };
    neuves.add(cle(nouvelle));
    modifier(j => void (j.lib ??= []).unshift(nouvelle));
    statutDuJour(0, jour, etat);
  } else {
    // Un livre rangé avant que les BD aient leur champ : la réponse d'aujourd'hui le dit mieux.
    if (k) modifier(j => void (j.lib![place].k = k));
    statutDuJour(place, jour, etat);
  }
  return journal().lib![place ?? 0];
}

/** La rencontre née de cette œuvre s'efface, sauf si une autre du même jour la porte aussi. */
function quitter(j: Journal, jour: string, nom: string, sauf: Oeuvre) {
  if (j.lib!.some(o => o != sauf && o.vu?.[jour]?.avec?.includes(nom)) || !j.meet?.[jour]) return;
  j.meet[jour] = j.meet[jour].filter(v => v.name != nom || !v.o);
}

/** Avec qui je l'ai vue : la personne compte aussi parmi celles vues ce jour-là. */
export const voirAvec = (place: number, jour: string, nom: string) =>
  modifier(j => {
    const o = j.lib![place],
      { avec = [], ...reste } = o.vu?.[jour] ?? {},
      deja = avec.includes(nom);
    (o.vu ??= {})[jour] = { ...reste, avec: deja ? avec.filter(n => n != nom) : [...avec, nom] };
    if (deja) return quitter(j, jour, nom, o);
    const vues = ((j.meet ??= {})[jour] ??= []);
    if (!vues.some(v => v.name == nom)) vues.push({ name: nom, how: "En vrai", ok: true, o: true });
  });

export const voirOu = (place: number, jour: string, ou: string) =>
  modifier(j => {
    const vu = ((j.lib![place].vu ??= {})[jour] ??= {});
    if (vu.ou == ou) delete vu.ou;
    else vu.ou = ou;
  });

export const oublierAujourdhui = (place: number, jour: string) =>
  modifier(j => {
    const o = j.lib![place];
    delete o.log[jour];
    for (const nom of o.vu?.[jour]?.avec ?? []) quitter(j, jour, nom, o);
    delete o.vu?.[jour];
    if (neuves.has(cle(o)) && !Object.keys(o.log).length && !o.note && !o.avis && !o.img) j.lib!.splice(place, 1);
    else if (o.status == "En cours" && !Object.keys(o.log).length) o.status = A_VOIR;
  });
