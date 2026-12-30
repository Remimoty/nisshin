import { aujourdhui, moisDe } from "./dates";
import type { Depense, Enveloppe, Fixe, Planner } from "./journal";
import { nouvelIdentifiant, planifier } from "./planner";

/* Le budget, mois par mois. Une dépense qui revient n'est notée qu'une fois : elle se retrouve dans chaque mois, à son jour. */

export interface Operation extends Depense {
  /** Vient d'une dépense qui revient tous les mois. */
  fixe?: Fixe;
}

export const moisVoisin = (mois: string, pas: number) => {
  const [a, m] = mois.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1 + pas, 1)).toISOString().slice(0, 7);
};
const joursDuMois = (mois: string) => {
  const [a, m] = mois.split("-").map(Number);
  return new Date(Date.UTC(a, m, 0)).getUTCDate();
};

/** Tout ce qui est passé ce mois-ci, y compris ce qui revient ; pour le mois en cours, seulement ce dont le jour est venu. */
export function operationsDu(p: Planner, mois: string): Operation[] {
  const revenues = (p.fixes ?? [])
    .filter(f => f.depuis <= mois && (!f.fin || mois <= f.fin))
    .map(f => ({
      ...{ id: f.id + mois, x: f.x, n: f.n, c: f.c, fixe: f },
      ...(f.g && { g: true }),
      // Le 31 devient le 28, le 29 ou le 30 dans un mois plus court.
      j: mois + "-" + String(Math.min(f.jour, joursDuMois(mois))).padStart(2, "0"),
    }))
    .filter(o => o.j <= aujourdhui());
  return [...(p.ops ?? []).filter(o => moisDe(o.j) == mois), ...revenues];
}

/** En centimes pendant l'addition : 0,1 + 0,2 ne tombe pas juste. */
export const somme = (ops: { n: number }[]) => ops.reduce((s, o) => s + Math.round(o.n * 100), 0) / 100;

export function bilanDu(p: Planner, mois: string) {
  const ops = operationsDu(p, mois),
    recu = somme(ops.filter(o => o.g)),
    depense = somme(ops.filter(o => !o.g)),
    prevu = somme((p.env ?? []).map(e => ({ n: e.max }))),
    // Sans rentrée notée, on compare à ce que l'on a prévu.
    base = recu || prevu;
  return { ops, recu, depense, prevu, base, reste: Math.round((base - depense) * 100) / 100 };
}

/** Où en est le mois, de 0 à 1 : le repère sur chaque enveloppe. */
export const avanceeDuMois = (mois: string, jour = aujourdhui()) =>
  mois < moisDe(jour) ? 1 : mois > moisDe(jour) ? 0 : +jour.slice(8) / joursDuMois(mois);

/** Enregistre une dépense ou une rentrée. chaqueMois : elle reviendra, à partir de ce mois-ci. */
export function garderLOperation({ fixe, ...o }: Operation, chaqueMois: boolean, mois = moisDe(o.j)) {
  const etaitFixe = fixe;
  planifier(p => {
    // On repart de zéro pour cette ligne, puis on la repose telle qu'elle est maintenant.
    if (etaitFixe) arreter(p, etaitFixe, mois);
    else p.ops = p.ops?.filter(x => x.id != o.id);
    if (chaqueMois)
      (p.fixes ??= []).push({
        ...{ id: nouvelIdentifiant(), x: o.x, n: o.n, c: o.c, jour: +o.j.slice(8), depuis: moisDe(o.j) },
        ...(o.g && { g: true }),
      });
    else (p.ops ??= []).push(etaitFixe ? { ...o, id: nouvelIdentifiant() } : o);
  });
}
/** Ce qui revient depuis plus longtemps, et ne s'arrête pas encore ce mois-ci : l'ôter garde ce mois et coupe la suite. */
export const peutSArreter = ({ fixe, j }: Operation) => !!fixe && fixe.depuis < moisDe(j) && fixe.fin != moisDe(j);
export const oterLOperation = (o: Operation) =>
  planifier(p => {
    if (peutSArreter(o)) p.fixes!.find(f => f.id == o.fixe!.id)!.fin = moisDe(o.j);
    else if (o.fixe) arreter(p, o.fixe, moisDe(o.j));
    else p.ops = p.ops?.filter(x => x.id != o.id);
  });
/** Une dépense qui revient s'arrête à partir de ce mois ; les mois d'avant la gardent. */
function arreter(p: Planner, { id, depuis }: Fixe, mois: string) {
  if (depuis >= mois) p.fixes = p.fixes?.filter(f => f.id != id);
  else p.fixes!.find(f => f.id == id)!.fin = moisVoisin(mois, -1);
}

/** Change les enveloppes. Renommer emmène les dépenses déjà notées. */
export const garderLesEnveloppes = (liste: (Enveloppe & { avant: string })[]) =>
  planifier(p => {
    const noms = new Map(liste.filter(e => e.avant).map(e => [e.avant, e.nom]));
    for (const o of [...(p.ops ?? []), ...(p.fixes ?? [])]) o.c = noms.get(o.c) ?? o.c;
    p.env = liste.map(({ avant: _, ...e }) => e);
  });

export type Tri = "date" | "montant" | "nom";
/** inverse : du plus ancien, du plus petit, ou de Z à A. */
export function trier(ops: Operation[], tri: Tri, inverse: boolean) {
  const comparer = {
    date: (a: Operation, b: Operation) => (a.j == b.j ? 0 : a.j < b.j ? 1 : -1),
    montant: (a: Operation, b: Operation) => b.n - a.n,
    nom: (a: Operation, b: Operation) => a.x.localeCompare(b.x),
  }[tri];
  return ops.toSorted((a, b) => comparer(a, b) * (inverse ? -1 : 1));
}
