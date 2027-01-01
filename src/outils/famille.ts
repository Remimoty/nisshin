import { modifier, type Couple, type Journal, type Personne } from "./journal";
import { frEn } from "./langue";
import { lienDe } from "./liens";
import { simplifier } from "./recit";

/* L'arbre. On ne dit que les parents, les couples et donc les enfants ; frères, oncles, cousins et beaux-parents se déduisent. Chacun est
   désigné par son nom dans le Cercle, comme partout dans le journal ; moi, par MOI. */

export const MOI = "@moi";
export interface Famille {
  gens: Map<string, Personne>;
  parents: (id: string) => string[];
  enfants: (id: string) => string[];
  couples: (id: string) => Couple[];
}

export function familleDe(j: Journal): Famille {
  const moi: Personne = { name: MOI, rel: "Famille proche", anniv: j.plan?.ne?.j, g: j.moi?.g },
    gens = new Map<string, Personne>([[MOI, moi], ...(j.people ?? []).map(p => [p.name, p] as const)]),
    siens = (id: string) => (id == MOI ? j.moi : gens.get(id)),
    parents = (id: string) => (siens(id)?.parents ?? []).filter(p => gens.has(p) && p != id),
    nes = new Map<string, string[]>(),
    unis = new Map<string, Couple[]>();
  for (const id of gens.keys()) {
    for (const p of parents(id)) nes.set(p, [...(nes.get(p) ?? []), id]);
    for (const c of siens(id)?.couples ?? []) {
      if (!gens.has(c.avec) || c.avec == id || unis.get(id)?.some(x => x.avec == c.avec)) continue;
      // Noté chez l'un des deux, il vaut pour les deux.
      unis.set(id, [...(unis.get(id) ?? []), c]);
      unis.set(c.avec, [...(unis.get(c.avec) ?? []), { ...c, avec: id }]);
    }
  }
  const naissance = (id: string) => gens.get(id)?.anniv?.slice(0, 4) ?? String(gens.get(id)?.ne ?? "9999");
  return {
    gens,
    parents,
    enfants: id => (nes.get(id) ?? []).toSorted((a, b) => naissance(a).localeCompare(naissance(b))),
    couples: id => (unis.get(id) ?? []).toSorted((a, b) => +!!a.fini - +!!b.fini),
  };
}

const ELLE =
    /\b(mere|maman|mamie|mamy|meme|soeur|tante|tata|tatie|fille|niece|cousine|femme|epouse|compagne|copine|marraine|belle|conjointe|amie)\b/,
  LUI =
    /\b(pere|papa|papi|papy|pepe|frere|oncle|tonton|fils|neveu|cousin|mari|epoux|compagnon|copain|parrain|beau|conjoint|ami)\b/;
/** Dit, ou lu dans son rôle : « Mère », « Tonton ». */
export function genreDe(p?: Personne): "f" | "h" | undefined {
  const role = simplifier(p?.role ?? "");
  return p?.g ?? (ELLE.test(role) ? "f" : LUI.test(role) ? "h" : undefined);
}

/** Chaque ancêtre, à combien de générations. */
function ancetres(f: Famille, id: string) {
  const vus = new Map([[id, 0]]),
    file = [id];
  for (const x of file)
    for (const p of f.parents(x))
      if (!vus.has(p)) {
        vus.set(p, vus.get(x)! + 1);
        file.push(p);
      }
  return vus;
}
/** Combien de marches je monte, puis je descends, pour aller de a à b par le sang. */
function parLeSang(f: Famille, a: string, b: string) {
  const deA = ancetres(f, a),
    deB = ancetres(f, b);
  let mieux: { haut: number; bas: number; par: string } | undefined;
  for (const [x, haut] of deA) {
    const bas = deB.get(x);
    if (bas != null && (!mieux || haut + bas < mieux.haut + mieux.bas)) mieux = { haut, bas, par: x };
  }
  return mieux;
}

/** Au masculin, au féminin, et quand on ne sait pas ; puis en anglais. */
type Mot = [string, string, string, string, string, string];
const choisir = ([h, f, n, eh, ef, en]: Mot, g?: "f" | "h") =>
  frEn(g == "f" ? f : g == "h" ? h : n, g == "f" ? ef : g == "h" ? eh : en);
const PARENT: Mot = ["père", "mère", "parent", "father", "mother", "parent"],
  ENFANT: Mot = ["fils", "fille", "enfant", "son", "daughter", "child"],
  FRATRIE: Mot = ["frère", "sœur", "frère ou sœur", "brother", "sister", "sibling"],
  DEMI: Mot = ["demi-frère", "demi-sœur", "demi-frère ou sœur", "half-brother", "half-sister", "half-sibling"],
  ONCLE: Mot = ["oncle", "tante", "oncle ou tante", "uncle", "aunt", "uncle or aunt"],
  GRAND_ONCLE: Mot = [
    "grand-oncle",
    "grand-tante",
    "grand-oncle ou tante",
    "great-uncle",
    "great-aunt",
    "great-uncle or aunt",
  ],
  NEVEU: Mot = ["neveu", "nièce", "neveu ou nièce", "nephew", "niece", "nephew or niece"],
  PETIT_NEVEU: Mot = [
    "petit-neveu",
    "petite-nièce",
    "petit-neveu ou nièce",
    "great-nephew",
    "great-niece",
    "great-nephew or niece",
  ],
  COUSIN: Mot = ["cousin", "cousine", "cousin ou cousine", "cousin", "cousin", "cousin"],
  ELOIGNE: Mot = [
    "parent éloigné",
    "parente éloignée",
    "parent éloigné",
    "distant relative",
    "distant relative",
    "distant relative",
  ],
  CONJOINT: Mot = ["conjoint", "conjointe", "conjoint", "partner", "partner", "partner"],
  EX: Mot = ["ex-conjoint", "ex-conjointe", "ex-conjoint", "ex-partner", "ex-partner", "ex-partner"],
  BEAU_PARENT: Mot = ["beau-père", "belle-mère", "beau-parent", "stepfather", "stepmother", "step-parent"],
  BEAU_PARENT_DU_COUPLE: Mot = [
    "beau-père",
    "belle-mère",
    "beau-parent",
    "father-in-law",
    "mother-in-law",
    "parent-in-law",
  ],
  BEAU_FRERE: Mot = [
    "beau-frère",
    "belle-sœur",
    "beau-frère ou belle-sœur",
    "brother-in-law",
    "sister-in-law",
    "sibling-in-law",
  ],
  GENDRE: Mot = ["gendre", "belle-fille", "gendre ou belle-fille", "son-in-law", "daughter-in-law", "child-in-law"],
  BEL_ENFANT: Mot = ["beau-fils", "belle-fille", "bel-enfant", "stepson", "stepdaughter", "stepchild"];

function motDuSang(f: Famille, a: string, b: string, g?: "f" | "h"): string | undefined {
  const lien = parLeSang(f, a, b);
  if (!lien) return;
  const { haut, bas } = lien;
  if (!bas) {
    if (haut == 1) return choisir(PARENT, g);
    const arriere = haut - 2,
      // Par ma mère ou par mon père : on le sait dès que ce parent-là a un genre.
      cote = genreDe(f.gens.get(f.parents(a).find(p => ancetres(f, p).has(b)) ?? "")),
      fin =
        haut == 2 && cote
          ? cote == "f"
            ? g == "f"
              ? " maternelle"
              : " maternel"
            : g == "f"
              ? " paternelle"
              : " paternel"
          : "";
    return frEn(
      "arrière-".repeat(arriere) + choisir(["grand-père", "grand-mère", "grand-parent", "", "", ""], g) + fin,
      (haut == 2 && cote ? (cote == "f" ? "maternal " : "paternal ") : "") +
        "great-".repeat(arriere) +
        (g == "f" ? "grandmother" : g == "h" ? "grandfather" : "grandparent"),
    );
  }
  if (!haut) {
    if (bas == 1) return choisir(ENFANT, g);
    return frEn(
      "arrière-".repeat(bas - 2) + choisir(["petit-fils", "petite-fille", "petit-enfant", "", "", ""], g),
      "great-".repeat(bas - 2) + (g == "f" ? "granddaughter" : g == "h" ? "grandson" : "grandchild"),
    );
  }
  if (haut == 1 && bas == 1) {
    const [x, y] = [f.parents(a), f.parents(b)],
      communs = x.filter(p => y.includes(p)).length;
    // Un seul parent commun, et l'autre connu des deux côtés : ce ne sont pas les mêmes.
    return choisir(communs == 1 && x.length == 2 && y.length == 2 ? DEMI : FRATRIE, g);
  }
  if (bas == 1) return choisir(haut == 2 ? ONCLE : haut == 3 ? GRAND_ONCLE : ELOIGNE, g);
  if (haut == 1) return choisir(bas == 2 ? NEVEU : bas == 3 ? PETIT_NEVEU : ELOIGNE, g);
  return choisir(haut == 2 && bas == 2 ? COUSIN : ELOIGNE, g);
}

const nomDe = (id: string) => (id == MOI ? frEn("moi", "me") : id);
const de = (nom: string) => (/^[aeiouyhéèêàâîôûœ]/i.test(nom) ? "d'" : "de ") + nom;
/** Ce que b est pour a. entier : « conjoint de Claire », qui se passe de « ton » ou « son ». */
export function lienEntre(
  f: Famille,
  a: string,
  b: string,
): { mot: string; entier?: boolean; allie?: boolean } | undefined {
  const g = genreDe(f.gens.get(b)),
    sang = motDuSang(f, a, b, g);
  if (sang) return { mot: sang };
  const unis = f.couples(a),
    couple = unis.find(c => c.avec == b);
  if (couple) return { mot: choisir(couple.fini ? EX : CONJOINT, g), allie: true };
  const allie = (mot: Mot) => ({ mot: choisir(mot, g), allie: true });
  // La moitié de quelqu'un de mon sang.
  for (const { avec, fini } of f.couples(b)) {
    const lien = !fini && parLeSang(f, a, avec);
    if (!lien) continue;
    const { haut, bas } = lien;
    if (haut == 1 && !bas) return allie(BEAU_PARENT);
    if (haut == 1 && bas == 1) return allie(BEAU_FRERE);
    if (!haut && bas == 1) return allie(GENDRE);
    if (haut == 2 && bas == 1) return allie(ONCLE);
  }
  // Le sang de ma moitié.
  for (const { avec, fini } of unis) {
    const lien = !fini && parLeSang(f, avec, b);
    if (!lien) continue;
    const { haut, bas } = lien;
    if (haut == 1 && !bas) return allie(BEAU_PARENT_DU_COUPLE);
    if (haut == 1 && bas == 1) return allie(BEAU_FRERE);
    if (!haut && bas == 1) return allie(BEL_ENFANT);
  }
  // Plus loin : par quelqu'un de plus proche. « Fille de Claire ».
  const chemin = versLui(f, a, b);
  if (!chemin) return;
  const par = chemin.at(-2)!,
    [fr, en] = f.parents(b).includes(par)
      ? [ENFANT, ENFANT]
      : f.parents(par).includes(b)
        ? [PARENT, PARENT]
        : f.couples(b).find(c => c.avec == par)?.fini
          ? [EX, EX]
          : [CONJOINT, CONJOINT];
  return {
    mot: frEn(`${choisir(fr, g)} ${de(nomDe(par))}`, `${nomDe(par)}'s ${choisir(en, g)}`),
    entier: true,
    allie: true,
  };
}
function versLui(f: Famille, a: string, b: string) {
  const avant = new Map<string, string>([[a, ""]]),
    file = [a];
  for (const x of file) {
    if (x == b) break;
    for (const y of [...f.parents(x), ...f.couples(x).map(c => c.avec), ...f.enfants(x)])
      if (!avant.has(y)) {
        avant.set(y, x);
        file.push(y);
      }
  }
  if (!avant.has(b)) return;
  const chemin = [b];
  while (chemin[0] != a) chemin.unshift(avant.get(chemin[0])!);
  return chemin;
}

const majuscule = (x: string) => x[0].toUpperCase() + x.slice(1);
/** « Ta mère », « Son frère », « Fille de Claire ». */
export function direLeLien(f: Famille, a: string, b: string, aQui: "moi" | "lui" = a == MOI ? "moi" : "lui") {
  const lien = lienEntre(f, a, b);
  if (!lien) return "";
  if (lien.entier) return majuscule(lien.mot);
  const feminin = genreDe(f.gens.get(b)) == "f" && !/^[aeiouéèêh]/i.test(lien.mot),
    fr = aQui == "moi" ? (feminin ? "Ta " : "Ton ") : feminin ? "Sa " : "Son ";
  return frEn(fr + lien.mot, (aQui == "moi" ? "Your " : "Their ") + lien.mot);
}
/** Ce qu'il est pour moi : le mot que j'ai choisi, sinon celui que l'arbre déduit. */
export function pourMoi(f: Famille, p: Personne) {
  const deduit = direLeLien(f, MOI, p.name),
    mien = p.role?.trim();
  // « Mère » écrit à la main dit la même chose que « Ta mère », en moins bien.
  return mien && !(deduit && simplifier(deduit).includes(simplifier(mien).trim())) ? mien : deduit;
}

/** Ma famille seulement, et à quelle génération : 0 la mienne, −1 celle de mes parents. */
export function generations(f: Famille) {
  const rangs = new Map([[MOI, 0]]),
    file = [MOI];
  for (const x of file) {
    const r = rangs.get(x)!,
      voisins: [string, number][] = [
        ...f.parents(x).map(p => [p, r - 1] as [string, number]),
        ...f.couples(x).map(c => [c.avec, r] as [string, number]),
        ...f.enfants(x).map(e => [e, r + 1] as [string, number]),
      ];
    for (const [y, rang] of voisins)
      if (!rangs.has(y)) {
        rangs.set(y, rang);
        file.push(y);
      }
  }
  return rangs;
}
/** De la famille, mais pas encore reliés à moi. */
export const aPlacer = (j: Journal, rangs: Map<string, number>) =>
  (j.people ?? []).filter(p => lienDe(p).startsWith("Famille") && !rangs.has(p.name));

/* Écrire. */

const siens = (j: Journal, id: string) => (id == MOI ? (j.moi ??= {}) : j.people?.find(p => p.name == id));
const ranger = (x: { parents?: string[]; couples?: Couple[] }) => {
  if (!x.parents?.length) delete x.parents;
  if (!x.couples?.length) delete x.couples;
};
export const basculerLeParent = (enfant: string, parent: string) =>
  modifier(j => {
    const x = siens(j, enfant);
    if (!x || enfant == parent) return;
    const avant = x.parents ?? [];
    // Personne n'est son propre ancêtre : l'arbre tournerait en rond.
    if (!avant.includes(parent) && ancetres(familleDe(j), parent).has(enfant)) return;
    x.parents = avant.includes(parent) ? avant.filter(p => p != parent) : [...avant, parent].slice(-2);
    ranger(x);
  });
/** Le range chez a, et l'ôte de chez b s'il y était : un couple ne se note qu'une fois. */
export const mettreEnCouple = (a: string, b: string, partie: Partial<Couple> | null) =>
  modifier(j => {
    const x = siens(j, a),
      y = siens(j, b);
    if (!x || !y || a == b) return;
    const avant = x.couples?.find(c => c.avec == b) ?? y.couples?.find(c => c.avec == a);
    if (y.couples) y.couples = y.couples.filter(c => c.avec != a);
    const reste = (x.couples ?? []).filter(c => c.avec != b),
      place = (x.couples ?? []).findIndex(c => c.avec == b);
    if (partie) {
      const c: Couple = { ...avant, ...partie, avec: b };
      if (!c.de) delete c.de;
      if (!c.a) delete c.a;
      if (!c.fini) delete c.fini;
      reste.splice(place < 0 ? reste.length : place, 0, c);
    }
    x.couples = reste;
    ranger(x);
    ranger(y);
  });

/** Un nom change : il change aussi là où l'arbre le cite. */
export function renommerDansLArbre(j: Journal, avant: string, apres: string) {
  for (const x of [j.moi, ...(j.people ?? [])]) {
    if (x?.parents) x.parents = x.parents.map(p => (p == avant ? apres : p));
    for (const c of x?.couples ?? []) if (c.avec == avant) c.avec = apres;
  }
}
/** Ils quittent le Cercle, et l'arbre ne les cite plus. */
export function oterDuCercle(j: Journal, noms: string[]) {
  j.people = (j.people ?? []).filter(p => !noms.includes(p.name));
  for (const x of [j.moi, ...j.people]) {
    if (!x) continue;
    if (x.parents) x.parents = x.parents.filter(p => !noms.includes(p));
    if (x.couples) x.couples = x.couples.filter(c => !noms.includes(c.avec));
    ranger(x);
  }
}

/** Ce que les rôles déjà écrits disent sans ambiguïté. Une grand-mère attend : on ne sait pas de quel côté elle est. */
export function placerParLesRoles() {
  modifier(j => {
    const gens = j.people ?? [],
      f = familleDe(j),
      rangs = generations(f),
      avecLeRole = (motif: RegExp) =>
        gens.filter(
          p => !rangs.has(p.name) && lienDe(p).startsWith("Famille") && motif.test(simplifier(p.role ?? "").trim()),
        ),
      moi = (j.moi ??= {});
    for (const p of avecLeRole(/^(?:ma |mon )?(mere|maman|pere|papa)$/))
      if ((moi.parents ?? []).length < 2) moi.parents = [...(moi.parents ?? []), p.name];
    for (const p of avecLeRole(/^(?:ma |mon )?(frere|soeur|petite soeur|petit frere|grande soeur|grand frere)$/))
      if (!p.parents && moi.parents) p.parents = [...moi.parents];
    for (const p of avecLeRole(/^(?:ma |mon )?(fils|fille)$/)) p.parents ??= [MOI];
    for (const p of avecLeRole(
      /^(?:ma |mon )?(femme|mari|epouse|epoux|compagne|compagnon|conjoint|conjointe|copine|copain)$/,
    ))
      moi.couples = [...(moi.couples ?? []), { avec: p.name }];
    ranger(moi);
  });
}
