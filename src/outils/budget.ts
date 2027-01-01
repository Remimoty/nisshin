import { NEUTRE } from "../donnees/categories";
import { aujourdhui, moisDe } from "./dates";
import {
  journal,
  modifier,
  repondre,
  type Depense,
  type Enveloppe,
  type Fixe,
  type Journal,
  type Planner,
  type ReleveGarde,
  type Soin,
} from "./journal";
import { tr } from "./langue";
import { nouvelIdentifiant } from "./planner";
import { simplifier } from "./recit";

/* Le budget, mois par mois. Une dépense qui revient n'est notée qu'une fois : elle se retrouve dans chaque mois, à son jour. */

export interface Operation extends Depense {
  /** Vient d'une dépense qui revient tous les mois. */
  fixe?: Fixe;
}

/** Les questions de « Finances » qui suivent le budget, et si c'est une rentrée. */
export const SUIVI: Record<string, boolean> = { "Dépense (€)": false, "Revenu (€)": true };
/** Le budget sert : sinon, ce qui est noté dans « Finances » ne s'y accumule pas en silence. */
export const sert = (p?: Planner) => !!p?.env?.length || !!p?.avoirs;
const duJour = (ops: Depense[] | undefined, jour: string, rentree: boolean) =>
  // « À la louche » vaut pour le mois, pas pour le jour où le curseur a bougé.
  somme((ops ?? []).filter(o => o.j == jour && !!o.g == rentree && !o.l));

/** Change le Planner. Les jours dont le total a bougé se mettent à jour dans « Finances ». */
const changer = (recette: (p: Planner) => void) =>
  modifier(j => {
    const avant = (j.plan?.ops ?? []).map(o => ({ ...o }));
    recette((j.plan ??= {}));
    const apres = j.plan.ops ?? [];
    for (const jour of new Set([...avant, ...apres].map(o => o.j)))
      for (const [champ, rentree] of Object.entries(SUIVI)) {
        const total = duJour(apres, jour, rentree),
          ecart = net(total - duJour(avant, jour, rentree));
        if (ecart) refleter(j, jour, champ, total, ecart);
      }
  });
function refleter(j: Journal, jour: string, champ: string, total: number, ecart: number) {
  const deja = j.d[jour]?.fin?.[champ] as number | undefined,
    // Ce qui avait été écrit à la main, avant ce lien, reste compté.
    n = deja == null ? total : net(Math.max(total, deja + ecart));
  if (n > 0) ((j.d[jour] ??= {}).fin ??= {})[champ] = n;
  else if (deja != null) delete j.d[jour].fin[champ];
}

/** Note un total dans « Finances » : le budget reçoit ce qui dépasse les lignes déjà notées ce jour-là. */
export function noterLArgent(jour: string, champ: string, voulu: number | null, principal: boolean) {
  const rentree = SUIVI[champ],
    id = (rentree ? "rev:" : "fin:") + jour;
  let n = voulu;
  modifier(j => {
    if (!sert(j.plan)) return;
    const ops = (j.plan!.ops ??= []),
      sienne = ops.find(o => o.id == id),
      autres = duJour(
        ops.filter(o => o != sienne),
        jour,
        rentree,
      ),
      reste = net((voulu ?? 0) - autres);
    if (reste <= 0) j.plan!.ops = ops.filter(o => o != sienne);
    else if (sienne) sienne.n = reste;
    else
      ops.push({
        ...{ id, j: jour, x: tr(rentree ? "Rentrée" : "Dépense"), n: reste, c: "" },
        ...(rentree && { g: true }),
      });
    // On ne peut pas avoir dépensé moins que ce qui est noté ligne par ligne.
    if (autres) n = Math.max(voulu ?? 0, autres);
  });
  repondre(jour, "fin", champ, n, principal);
}
/** Effacer « Finances » pour un jour efface aussi ce qu'il avait envoyé au budget. */
export const oublierLArgent = (j: Journal, jour: string) => {
  if (j.plan?.ops) j.plan.ops = j.plan.ops.filter(o => o.id != "fin:" + jour && o.id != "rev:" + jour);
};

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
  changer(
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
  changer(p => {
    const siennes = (p.ops ?? []).filter(o => !o.g && o.c == c && moisDe(o.j) == mois),
      louche = siennes.find(o => o.l),
      n = net(voulu - somme(siennes.filter(o => !o.l)));
    if (n <= 0) p.ops = p.ops?.filter(o => o != louche);
    else if (louche) louche.n = n;
    else (p.ops ??= []).push(aLaLouche(c, mois, n));
  });
const aLaLouche = (c: string, mois: string, n: number): Depense => ({
  ...{ id: nouvelIdentifiant(), x: "À la louche", n, c, l: true },
  j: mois == moisDe(aujourdhui()) ? aujourdhui() : mois + "-01",
});
/** liste : les enveloppes à l'écran, qui ne sont encore que des exemples la toute première fois. */
export const reglerLObjectif = (liste: Enveloppe[], c: string, max: number) =>
  changer(p => void (p.env = liste.map(e => (e.nom == c ? { ...e, max } : e))));

/** Fait entrer un relevé, avec les catégories qu'il amène et ce qu'on a appris des commerçants. Il précise ce qui était compté à
 *  la louche, dépenses comme rentrées : les deux ne s'ajoutent pas. Ce qu'il change se note, pour pouvoir le retirer. */
export const ajouterLeReleve = (toutes: Depense[], regles: Record<string, string>, neuves: Enveloppe[]) =>
  changer(p => {
    const lignes = toutes.filter(o => o.c != NEUTRE),
      ops = (p.ops ??= []),
      releve: ReleveGarde = {
        ...{ id: nouvelIdentifiant(), le: aujourdhui(), louches: [], avoirs: {} },
        mois: [...new Set(toutes.map(o => moisDe(o.j)))].sort(),
      };
    for (const o of lignes.filter(o => !o.g)) {
      const mois = moisDe(o.j),
        louche = ops.find(x => x.l && x.c == o.c && moisDe(x.j) == mois);
      if (!louche) continue;
      const pris = net(Math.min(louche.n, o.n));
      louche.n = net(louche.n - pris);
      if (pris) releve.louches.push([mois, o.c, pris]);
    }
    for (const o of lignes.filter(o => o.g)) {
      const mois = moisDe(o.j),
        avant = avoirDu(p, mois);
      if (!avant) continue;
      // Le mois d'après retrouve le montant d'avant.
      const avoirs = (p.avoirs ??= {}),
        pris = net(Math.min(avant, o.n));
      avoirs[moisVoisin(mois, 1)] ??= avant;
      avoirs[mois] = net(avant - pris);
      releve.avoirs[mois] = net((releve.avoirs[mois] ?? 0) + pris);
    }
    p.ops = [...ops.filter(o => o.n > 0), ...lignes.map(o => ({ ...o, de: releve.id }))];
    p.env = [...(p.env ?? []), ...neuves.filter(e => !p.env?.some(x => x.nom == e.nom))];
    p.regles = { ...p.regles, ...regles };
    p.releves = [...(p.releves ?? []), releve];
  });

/** Combien de lignes viennent d'un relevé ; « » : ceux d'avant qu'on les distingue. */
export const lignesDuReleve = (p: Planner, id: string) =>
  (p.ops ?? []).filter(o => o.r && (id ? o.de == id : !o.de)).length;

/** Retire un relevé et tout ce qu'il a changé. Ce qui est noté à la main reste, comme les catégories apprises. */
export const retirerLeReleve = (id: string) =>
  changer(p => {
    const releve = p.releves?.find(r => r.id == id);
    p.ops = (p.ops ?? []).filter(o => !(o.r && (id ? o.de == id : !o.de)));
    p.releves = p.releves?.filter(r => r.id != id);
    for (const [mois, c, n] of releve?.louches ?? []) {
      const louche = p.ops.find(o => o.l && o.c == c && moisDe(o.j) == mois);
      if (louche) louche.n = net(louche.n + n);
      else p.ops.push(aLaLouche(c, mois, n));
    }
    for (const [mois, n] of Object.entries(releve?.avoirs ?? {})) (p.avoirs ??= {})[mois] = net(avoirDu(p, mois) + n);
  });

/** Enregistre une charge fixe, ou son nouveau montant à partir de ce mois. */
export const garderLaCharge = ({ x, n, jour }: { x: string; n: number; jour: number }, mois: string, ancienne?: Fixe) =>
  changer(p => {
    const fin = ancienne?.fin;
    if (ancienne) arreter(p, ancienne, mois);
    (p.fixes ??= []).push({ id: nouvelIdentifiant(), x, n, c: "", jour, depuis: mois, ...(fin && { fin }) });
  });
/** L'enlève à partir de ce mois. */
export const oterLaCharge = (f: Fixe, mois: string) => changer(p => arreter(p, f, mois));

/** Enregistre une dépense ou une rentrée. chaqueMois : elle reviendra, à partir de ce mois-ci. */
export function garderLOperation({ fixe, l: _, ...o }: Operation, chaqueMois: boolean, mois = moisDe(o.j)) {
  const etaitFixe = fixe;
  changer(p => {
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
  changer(p => {
    // Retirée d'ici, une visite du carnet ne doit pas revenir toute seule.
    if (o.id.startsWith(DU_CARNET)) for (const s of p.soins ?? []) if (DU_CARNET + s.id == o.id) delete s.b;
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
  changer(p => {
    const noms = new Map(liste.filter(e => e.avant).map(e => [e.avant, e.nom]));
    for (const o of [...(p.ops ?? []), ...(p.fixes ?? [])]) o.c = noms.get(o.c) ?? o.c;
    for (const [qui, c] of Object.entries(p.regles ?? {})) p.regles![qui] = noms.get(c) ?? c;
    for (const l of (p.releves ?? []).flatMap(r => r.louches)) l[1] = noms.get(l[1]) ?? l[1];
    p.env = liste.map(({ avant: _, ...e }) => e);
  });

/* Le carnet de santé : ce qui reste à charge entre dans le budget, une seule fois, le jour venu. */
const DU_CARNET = "soin:";
/** Ce qui reste à payer une fois remboursé. */
export const aCharge = ({ n = 0, r = 0 }: Pick<Soin, "n" | "r">) => net(Math.max(0, n - r));
function poserLeSoin(p: Planner, s: Soin) {
  const id = DU_CARNET + s.id,
    sante = /^(?:sante|health)s?$/,
    c = p.env?.find(e => sante.test(simplifier(e.nom).trim()))?.nom ?? tr("Santé");
  if (p.ops) p.ops = p.ops.filter(o => o.id != id);
  if (!s.b || !aCharge(s) || s.j > aujourdhui()) return;
  if (p.env?.length && !p.env.some(e => e.nom == c)) p.env.push({ nom: c, max: 0, ico: "medicament" });
  (p.ops ??= []).push({ id, j: s.j, x: [tr(s.d), s.p].filter(Boolean).join(" · "), n: aCharge(s), c });
}
export const garderLeSoin = (s: Soin) =>
  changer(p => {
    p.soins = [...(p.soins ?? []).filter(x => x.id != s.id), s];
    poserLeSoin(p, s);
  });
export const oterLeSoin = (s: Soin) =>
  changer(p => {
    p.soins = p.soins?.filter(x => x.id != s.id);
    poserLeSoin(p, { ...s, b: false });
  });
/** Un soin noté d'avance n'entre qu'à sa date. */
export function poserLesSoins() {
  const { soins = [], ops = [] } = journal().plan ?? {},
    manquent = soins.filter(s => s.b && aCharge(s) && s.j <= aujourdhui() && !ops.some(o => o.id == DU_CARNET + s.id));
  if (manquent.length) changer(p => manquent.forEach(s => poserLeSoin(p, s)));
}
/** Les lignes d'un relevé qui ressemblent à une visite déjà comptée : son prix, ou son remboursement. À confirmer. */
export function dejaAuCarnet(lignes: Depense[], soins: Soin[] = []) {
  const trouves = new Map<string, Soin>(),
    jours = (a: string, b: string) => Math.round((Date.parse(a) - Date.parse(b)) / 86_400_000);
  for (const s of soins.filter(s => s.b && s.j <= aujourdhui())) {
    const libre = (o: Depense) => !trouves.has(o.id),
      payee = lignes.find(o => libre(o) && !o.g && o.n == s.n && jours(o.j, s.j) >= -2 && jours(o.j, s.j) <= 10),
      rendue = lignes.find(
        o => libre(o) && o.g && !!s.r && o.n == s.r && jours(o.j, s.j) >= 0 && jours(o.j, s.j) <= 90,
      );
    for (const o of [payee, rendue]) if (o) trouves.set(o.id, s);
  }
  return trouves;
}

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
