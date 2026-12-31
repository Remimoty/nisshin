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

/** Une ligne qui revient, telle qu'elle tombe ce mois-ci. */
const poser = (f: Fixe, mois: string): Operation => ({
  ...{ id: f.id + mois, x: f.x, n: f.n, c: f.c, fixe: f },
  ...(f.g && { g: true }),
  // Le 31 devient le 28, le 29 ou le 30 dans un mois plus court.
  j: mois + "-" + String(Math.min(f.jour, joursDuMois(mois))).padStart(2, "0"),
});
const enCours = (p: Planner, mois: string) =>
  (p.fixes ?? []).filter(f => f.depuis <= mois && (!f.fin || mois <= f.fin)).map(f => poser(f, mois));

/** Les charges fixes du mois : toutes, même celles dont le jour n'est pas encore venu. */
export const chargesDu = (p: Planner, mois: string) =>
  enCours(p, mois)
    .filter(o => !o.g)
    .sort((a, b) => (a.j < b.j ? -1 : 1));

/** Ce qui est noté ce mois-ci, et les rentrées qui reviennent. Les charges fixes sont à part. */
export const operationsDu = (p: Planner, mois: string): Operation[] => [
  ...(p.ops ?? []).filter(o => moisDe(o.j) == mois),
  ...enCours(p, mois).filter(o => o.g),
];

/** En centimes pendant l'addition : 0,1 + 0,2 ne tombe pas juste. */
export const somme = (ops: { n: number }[]) => ops.reduce((s, o) => s + Math.round(o.n * 100), 0) / 100;
const net = (n: number) => Math.round(n * 100) / 100;

/** Ce que j'ai, réglé ce mois-ci ou avant : il vaut jusqu'au prochain changement. */
export const avoirDu = ({ avoirs = {} }: Planner, mois: string) =>
  avoirs[
    Object.keys(avoirs)
      .filter(m => m <= mois)
      .sort()
      .at(-1)!
  ] ?? 0;
/** Le total voulu, rentrées comprises. Il vaut à partir de ce mois ; les mois d'avant gardent leur montant. */
export const reglerLAvoir = (mois: string, total: number) =>
  planifier(
    p => void ((p.avoirs ??= {})[mois] = Math.max(0, net(total - somme(operationsDu(p, mois).filter(o => o.g))))),
  );

export function bilanDu(p: Planner, mois: string) {
  const ops = operationsDu(p, mois),
    charges = chargesDu(p, mois),
    /** Ce que j'ai, avec les rentrées notées en plus. */
    recu = net(avoirDu(p, mois) + somme(ops.filter(o => o.g))),
    fixe = somme(charges),
    depense = somme(ops.filter(o => !o.g)),
    prevu = somme((p.env ?? []).map(e => ({ n: e.max }))),
    // Les charges fixes sont retirées dès le premier jour : ce qui reste est vraiment à dépenser.
    vivre = recu ? net(recu - fixe) : prevu;
  return { ops, charges, recu, fixe, depense, prevu, vivre, reste: net(vivre - depense) };
}

/** Règle au curseur ce qu'on a dépensé dans une enveloppe. Ce qui est noté ligne par ligne reste : seul le complément bouge. */
export const regler = (c: string, mois: string, voulu: number) =>
  planifier(p => {
    const siennes = (p.ops ?? []).filter(o => !o.g && o.c == c && moisDe(o.j) == mois),
      louche = siennes.find(o => o.l),
      n = net(voulu - somme(siennes.filter(o => !o.l)));
    if (n <= 0) p.ops = p.ops?.filter(o => o != louche);
    else if (louche) louche.n = n;
    else
      (p.ops ??= []).push({
        ...{ id: nouvelIdentifiant(), x: "À la louche", n, c, l: true },
        j: mois == moisDe(aujourdhui()) ? aujourdhui() : mois + "-01",
      });
  });
/** liste : les enveloppes à l'écran, qui ne sont encore que des exemples la toute première fois. */
export const reglerLObjectif = (liste: Enveloppe[], c: string, max: number) =>
  planifier(p => void (p.env = liste.map(e => (e.nom == c ? { ...e, max } : e))));

/** Le relevé de la banque précise ce qui était compté à la louche, dépenses comme rentrées : les deux ne s'ajoutent pas. */
export const ajouterLeReleve = (lignes: Depense[]) =>
  planifier(p => {
    const ops = (p.ops ??= []);
    for (const o of lignes.filter(o => !o.g)) {
      const louche = ops.find(x => x.l && x.c == o.c && moisDe(x.j) == moisDe(o.j));
      if (louche) louche.n = net(Math.max(0, louche.n - o.n));
    }
    for (const o of lignes.filter(o => o.g)) {
      const mois = moisDe(o.j),
        avant = avoirDu(p, mois);
      if (!avant) continue;
      // Le mois d'après retrouve le montant d'avant.
      const avoirs = (p.avoirs ??= {});
      avoirs[moisVoisin(mois, 1)] ??= avant;
      avoirs[mois] = net(Math.max(0, avant - o.n));
    }
    p.ops = [...ops.filter(o => o.n > 0), ...lignes];
  });

/** Enregistre une charge fixe, ou son nouveau montant à partir de ce mois. */
export const garderLaCharge = ({ x, n, jour }: { x: string; n: number; jour: number }, mois: string, ancienne?: Fixe) =>
  planifier(p => {
    const fin = ancienne?.fin;
    if (ancienne) arreter(p, ancienne, mois);
    (p.fixes ??= []).push({ id: nouvelIdentifiant(), x, n, c: "", jour, depuis: mois, ...(fin && { fin }) });
  });
/** L'enlève à partir de ce mois. */
export const oterLaCharge = (f: Fixe, mois: string) => planifier(p => arreter(p, f, mois));

/** Enregistre une dépense ou une rentrée. chaqueMois : elle reviendra, à partir de ce mois-ci. */
export function garderLOperation({ fixe, l: _, ...o }: Operation, chaqueMois: boolean, mois = moisDe(o.j)) {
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
