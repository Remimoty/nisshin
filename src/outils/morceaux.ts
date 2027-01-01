import { ACCORDAGES, pareils, type Accordage } from "../donnees/accordages";
import { afficheDe, useAffiches } from "./affiches";
import { aujourdhui } from "./dates";
import { modifier, type Instrument, type Jeu, type Journal, type Morceau, type Oeuvre } from "./journal";
import { frEn, tr } from "./langue";
import { nouvelIdentifiant } from "./planner";
import { usePochette } from "./pochettes";
import { simplifier } from "./recit";

/* Mes morceaux : ceux que j'adore écouter, et ceux que je joue. Un même morceau peut être des deux côtés, et n'a qu'une fiche. */

export const MORCEAU = "Morceau";
export const NIVEAUX = ["Envie", "J'apprends", "Je le joue", "Par cœur"];
/** Les sortes proposées, leur dessin, et la liste d'accordages qui leur va. */
export const SORTES_D_INSTRUMENT: { nom: string; picto: string; famille?: string }[] = [
  { nom: "Guitare électrique", picto: "guitare", famille: "guitare" },
  { nom: "Guitare acoustique", picto: "guitare", famille: "guitare" },
  { nom: "Basse", picto: "basse", famille: "basse" },
  { nom: "Piano", picto: "piano" },
  { nom: "Batterie", picto: "batterie" },
  { nom: "Chant", picto: "micro" },
  { nom: "Ukulélé", picto: "guitare", famille: "ukulele" },
  { nom: "Violon", picto: "violon", famille: "violon" },
];
const sorteDe = (i?: Instrument) => SORTES_D_INSTRUMENT.find(s => s.nom == i?.s);
export const pictoDe = (i?: Instrument) => sorteDe(i)?.picto ?? "musique";
export const familleDe = (i?: Instrument) => sorteDe(i)?.famille;
export const nomDe = (i?: Instrument) => i?.nom || tr(i?.s ?? "Sans instrument");
/** Les nombres de cordes possibles ; rien pour un piano. */
export const cordesPossibles = (famille?: string) => Object.keys(ACCORDAGES[famille ?? ""] ?? {}).map(Number);
export const cordesDe = (i?: Instrument) => i?.cordes ?? cordesPossibles(familleDe(i))[0];

/** Son nom ; sans famille, chez n'importe quel instrument. */
export const nomDAccordage = (notes: string, famille?: string): string =>
  (famille ? [ACCORDAGES[famille] ?? {}] : Object.values(ACCORDAGES))
    .flatMap(f => Object.values(f).flat())
    .find(a => pareils(a.notes, notes))?.nom ?? "À moi";
/** Ceux que mes morceaux utilisent déjà, le plus courant d'abord. */
export function accordagesUtilises(j: Journal, famille: string, cordes: number): Accordage[] {
  const fois = new Map<string, number>();
  for (const m of j.morceaux ?? [])
    for (const { i, a } of m.j ?? []) {
      const instrument = j.instruments?.find(x => x.id == i);
      if (a && familleDe(instrument) == famille && a.split(" ").length == cordes) fois.set(a, (fois.get(a) ?? 0) + 1);
    }
  return [...fois].sort((a, b) => b[1] - a[1]).map(([notes]) => ({ nom: nomDAccordage(notes, famille), notes }));
}

/** Le meilleur de ses niveaux, quand il se joue sur plusieurs instruments. */
export const niveauDe = ({ j }: Morceau) => Math.max(0, ...(j ?? []).map(x => x.n));
export const derniereFoisJoue = ({ log }: Morceau) =>
  Object.keys(log ?? {})
    .sort()
    .at(-1);
const JOUR = 86_400_000;
const joursDepuis = (m: Morceau) => {
  const jour = derniereFoisJoue(m);
  return jour ? Math.round((Date.parse(aujourdhui()) - Date.parse(jour)) / JOUR) : null;
};
/** « hier », « il y a 5 semaines » ; rien s'il n'a jamais été noté. */
export function direLaDerniereFois(m: Morceau) {
  const n = joursDepuis(m);
  if (n == null) return "";
  if (n <= 0) return tr("aujourd'hui");
  if (n == 1) return frEn("hier", "yesterday");
  if (n < 14) return frEn(`il y a ${n} jours`, `${n} days ago`);
  if (n < 60) return frEn(`il y a ${Math.round(n / 7)} semaines`, `${Math.round(n / 7)} weeks ago`);
  return frEn(`il y a ${Math.round(n / 30)} mois`, `${Math.round(n / 30)} months ago`);
}
/** Ceux que je sais jouer et que j'ai laissés de côté, le plus ancien d'abord. */
const LAISSE = 14;
export const aRejouer = (liste: Morceau[]) =>
  liste
    .filter(m => niveauDe(m) > 1 && (joursDepuis(m) ?? 999) >= LAISSE)
    .sort((a, b) => (derniereFoisJoue(a) ?? "").localeCompare(derniereFoisJoue(b) ?? "") || a.t.localeCompare(b.t));

export const memeMorceau = (a: { t: string; par?: string }, b: { t: string; par?: string }) =>
  simplifier(a.t).trim() == simplifier(b.t).trim() &&
  (!a.par || !b.par || simplifier(a.par).trim() == simplifier(b.par).trim());
/** L'ajoute d'un côté ; déjà là de l'autre, c'est la même fiche. Rend son numéro. */
export function ajouterLeMorceau(
  voulu: { t: string; par?: string; alb?: string; an?: string },
  ou: "ecoute" | "joue",
  jeu: Jeu = { i: "", n: 1 },
) {
  let id = "";
  modifier(j => {
    const liste = (j.morceaux ??= []);
    let m = liste.find(x => memeMorceau(x, voulu));
    if (!m) {
      liste.unshift({
        ...{ id: nouvelIdentifiant(), t: voulu.t.trim() },
        ...(voulu.par && { par: voulu.par.trim() }),
        ...(voulu.alb && { alb: voulu.alb }),
        ...(voulu.an && { an: voulu.an }),
      });
      m = liste[0];
    }
    if (ou == "ecoute") m.e = true;
    else m.j ??= [jeu];
    id = m.id;
  });
  return id;
}
export const changerLeMorceau = (id: string, recette: (m: Morceau) => void) =>
  modifier(j => {
    const m = j.morceaux?.find(m => m.id == id);
    if (m) recette(m);
  });
/** L'ôte d'un côté ; quand il n'est plus nulle part, il s'en va. */
export const oterDUnCote = (ids: string[], ou: "ecoute" | "joue") =>
  modifier(j => {
    for (const m of j.morceaux ?? []) {
      if (!ids.includes(m.id)) continue;
      if (ou == "ecoute") {
        delete m.e;
        delete m.top;
      } else delete m.j;
    }
    j.morceaux = j.morceaux?.filter(m => m.e || m.j);
  });

/** Ce que j'ai joué ce jour-là ; le temps se partage entre les morceaux. */
export const jouesLe = (j: Journal, jour: string) => (j.morceaux ?? []).filter(m => m.log?.[jour] != null);
export function noterLaPratique(jour: string, ids: string[], minutes: number) {
  modifier(j => {
    for (const m of j.morceaux ?? []) {
      if (ids.includes(m.id)) (m.log ??= {})[jour] = Math.round(minutes / ids.length);
      else if (m.log) delete m.log[jour];
    }
  });
}

export const enOeuvre = (m: Morceau): Oeuvre => ({
  // « Time » de Hans Zimmer et « Time » de Pink Floyd : le nom fait partie de la clé.
  ...{ type: MORCEAU, title: m.t, an: m.par ?? "", status: "Terminé", log: {} },
  ...(m.par && { par: m.par }),
});
export function useImageDeMorceau() {
  const { actives, trouvees } = useAffiches(),
    pochette = usePochette();
  return (m: Morceau) => m.img ?? (actives ? afficheDe(trouvees, enOeuvre(m)) : undefined) ?? pochette(m.par, m.alb);
}

/** L'instrument d'un nouveau morceau : celui qui sert le plus. */
export function instrumentHabituel({ morceaux = [], instruments = [] }: Journal) {
  const fois = (id: string) => morceaux.filter(m => m.j?.some(x => x.i == id)).length;
  return instruments.toSorted((a, b) => fois(b.id) - fois(a.id))[0]?.id ?? "";
}
