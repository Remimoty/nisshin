import type { Details } from "./affiches";
import { detailsDe } from "./affiches";
import { aujourdhui } from "./dates";
import { A_VOIR, type Journal, type Oeuvre } from "./journal";
import { frEn, langue, tr } from "./langue";
import { retenir, seRappeler } from "./memoire";

/* Tirer un titre à l'aveugle dans ce qui attend : trois indices, et l'on accepte avant de savoir. Deux refus par jour, sinon on choisit au lieu
   de se laisser faire. */

export const REFUS = 2;
/** En dessous, il n'y a pas de surprise. */
export const ASSEZ = 3;

export const quiAttendent = (lib: Oeuvre[], type: string) =>
  lib
    .map((oeuvre, place) => ({ oeuvre, place }))
    .filter(({ oeuvre }) => oeuvre.type == type && oeuvre.status == A_VOIR);

interface Tirage {
  jour: string;
  type: string;
  /** Les titres déjà refusés aujourd'hui. */
  non: string[];
}
function lire(type: string): Tirage {
  const neuf = { jour: aujourdhui(), type, non: [] };
  try {
    const lu: Tirage[] = JSON.parse(seRappeler("aveugle") ?? "[]");
    return lu.find(t => t.jour == neuf.jour && t.type == type && Array.isArray(t.non)) ?? neuf;
  } catch {
    return neuf;
  }
}
export const refusesDuJour = (type: string) => lire(type).non;
export function refuser(type: string, titre: string) {
  const tirage = lire(type);
  tirage.non = [...tirage.non, titre];
  let autres: Tirage[] = [];
  try {
    autres = JSON.parse(seRappeler("aveugle") ?? "[]");
  } catch {
    // Illisible : on repart de celui-ci.
  }
  retenir("aveugle", JSON.stringify([...autres.filter(t => t.jour == tirage.jour && t.type != type), tirage]));
}
export function tirer(lib: Oeuvre[], type: string) {
  const non = refusesDuJour(type),
    urne = quiAttendent(lib, type).filter(({ oeuvre }) => !non.includes(oeuvre.title));
  return urne[Math.floor(Math.random() * urne.length)];
}

/** Trois indices, des plus parlants aux plus pauvres. Jamais le titre. */
export function indices(j: Journal, details: Record<string, Details>, oeuvre: Oeuvre): string[] {
  const d = detailsDe(details, oeuvre),
    an = +(oeuvre.an ?? d?.an ?? 0),
    par = d?.par[0],
    autre =
      par &&
      (j.lib ?? [])
        .filter(
          o => o != oeuvre && o.type == oeuvre.type && o.status != A_VOIR && detailsDe(details, o)?.par.includes(par),
        )
        .sort((a, b) => (b.note ?? 0) - (a.note ?? 0))[0],
    note =
      autre && autre.note
        ? frEn(`, que tu as noté ★ ${autre.note.toLocaleString(langue())}`, `, which you rated ★ ${autre.note}`)
        : "",
    mots = oeuvre.title.trim().split(/\s+/).length,
    attend = oeuvre.le && Math.floor((Date.now() - Date.parse(oeuvre.le)) / 2_629_800_000);
  return [
    an && frEn(`Sorti dans les années ${Math.floor(an / 10) * 10}`, `From the ${Math.floor(an / 10) * 10}s`),
    d?.genres.length && d.genres.slice(0, 2).map(tr).join(", "),
    autre && frEn(`De la même main que ${autre.title}${note}`, `By the same hand as ${autre.title}${note}`),
    attend &&
      attend > 0 &&
      frEn(`Il t'attend depuis ${attend} mois`, `It has been waiting for ${attend} month${attend > 1 ? "s" : ""}`),
    mots > 1
      ? frEn(`Son titre a ${mots} mots`, `Its title has ${mots} words`)
      : frEn("Son titre tient en un seul mot", "Its title is a single word"),
    frEn(
      `Il commence par la lettre ${oeuvre.title.trim()[0].toUpperCase()}`,
      `It starts with the letter ${oeuvre.title.trim()[0].toUpperCase()}`,
    ),
    frEn("Tu l'as ajouté toi-même : il y avait une raison", "You added it yourself: there was a reason"),
  ]
    .filter((x): x is string => !!x)
    .slice(0, 3);
}
