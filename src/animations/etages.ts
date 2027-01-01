import { dessinerLArbre, type Union } from "../outils/arbre";
import { estUneSouche, generations, MOI, nomDeGeneration, type Famille } from "../outils/famille";
import type { Personne } from "../outils/journal";
import { tr } from "../outils/langue";
import { lienDe, LIENS, nomDuLien } from "../outils/liens";
import { desserrer, ETIREMENT, prioriteDe, TAILLES, type Place } from "./plan";

/* La carte quand on y a relié des gens : de loin, des bulles qui flottent, les ancêtres en haut et les amis en bas, du plus proche au plus
   lointain ; de près, les mêmes se rangent par étages, comme dans l'arbre. Chacune a deux places, et la carte glisse de l'une à l'autre. */

export interface Cadre {
  /** Le milieu de ce qu'il y a à voir, et sa moitié. */
  x: number;
  y: number;
  l: number;
  h: number;
}
export interface Etages {
  places: Place[];
  loin: Cadre;
  pres: Cadre;
  etages: { y: number; nom: string }[];
  /** Les couples à relier d'un trait, par la clé de leur bulle. */
  couples: { a: string; b: string; fini?: boolean }[];
}
export const cleDe = (p: Personne) => lienDe(p) + "|" + p.name;

/** L'arbre est un peu plus large que ce qu'il faut ici. */
const SERRE = 0.84,
  ETAGE = 114,
  ECART = 77;
/** Ceux qui ne sont pas de ma famille, du plus proche au plus lointain. La famille pas encore reliée attend juste sous moi. */
const NIVEAUX: Record<string, number> = {
    ...{ "Famille proche": 0, "Famille éloignée": 0, "Relations spéciales": 1, "Meilleurs amis": 1 },
    ...{ "Amis proches": 2, Amis: 3, Connaissances: 4, Autre: 5 },
  },
  FINESSES = [1, 1, 0.8, 0.55, 0.36, 0.36],
  PALEURS = [1, 1, 0.95, 0.7, 0.45, 0.45],
  /** La taille d'une bulle quand on ne l'a pas choisie. */
  GROSSEURS = [1, 1, 1, 0.86, 0.72, 0.72],
  PETITE = 0.72;
/** De 0 à 1, toujours le même pour le même nom : un peu de désordre, mais qui ne change pas. */
const hasard = (nom: string) => [...nom].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 997, 7) / 997;

const cadrer = (points: { x: number; y: number }[]): Cadre => {
  const xs = [0, ...points.map(p => p.x)],
    ys = [0, ...points.map(p => p.y)],
    [g, d, h, b] = [Math.min(...xs) - 50, Math.max(...xs) + 50, Math.min(...ys) - 44, Math.max(...ys) + 62];
  return { x: (g + d) / 2, y: (h + b) / 2, l: (d - g) / 2, h: (b - h) / 2 };
};

/** Par qui je connais cette personne, parmi celles qui sont sur la carte. */
function parQui(f: Famille, id: string, ici: Set<string>) {
  const avant = new Map([[MOI, ""]]),
    file = [MOI];
  for (const x of file)
    for (const y of [...f.souches(x), ...f.couples(x).map(c => c.avec), ...f.enfants(x)])
      if (!avant.has(y)) {
        avant.set(y, x);
        file.push(y);
      }
  for (let x = avant.get(id); x; x = avant.get(x)) if (ici.has(x)) return x;
  return MOI;
}

/** Un couple ou quelqu'un de seul, et ses enfants en dessous. */
interface Foyer {
  gens: Personne[];
  enfants: Foyer[];
  niveau: number;
}
const largeurDe = (b: Foyer): number =>
    Math.max(
      b.gens.length,
      b.enfants.reduce((s, e) => s + largeurDe(e), 0),
    ),
  profondeurDe = (b: Foyer): number => (b.enfants.length ? 1 + Math.max(...b.enfants.map(profondeurDe)) : 0);

/** Mes amis, rangés en foyers : chacun avec sa moitié, et les enfants sous leurs parents plutôt qu'à leur propre étage. */
function enFoyers(autres: Personne[], f: Famille) {
  const la = new Map(autres.map(p => [p.name, p])),
    moities = (p: Personne) => f.couples(p.name).flatMap(c => la.get(c.avec) ?? []),
    parentsDe = (p: Personne) => f.parents(p.name).flatMap(q => la.get(q) ?? []),
    enfantsDe = (p: Personne) => f.enfants(p.name).flatMap(q => la.get(q) ?? []),
    niveaux = new Map(autres.map(p => [p, NIVEAUX[lienDe(p)]]));
  // « Famille éloignée », mais relié à des amis : il est avec eux.
  for (const p of autres) {
    if (niveaux.get(p)) continue;
    const siens = [...moities(p), ...parentsDe(p), ...enfantsDe(p)].map(q => niveaux.get(q)!).filter(Boolean);
    if (siens.length) niveaux.set(p, Math.min(...siens));
  }
  // Un couple se tient côte à côte, à la place du plus proche des deux.
  for (let tour = 0; tour < 3; tour++)
    for (const p of autres) niveaux.set(p, Math.min(niveaux.get(p)!, ...moities(p).map(q => niveaux.get(q)!)));
  const pris = new Set<Personne>(),
    sousSesParents = (p: Personne) => parentsDe(p).some(q => niveaux.get(q)! <= niveaux.get(p)!);
  const foyer = (p: Personne): Foyer => {
    const gens = [p];
    pris.add(p);
    for (const x of gens)
      for (const y of moities(x))
        if (!pris.has(y)) {
          pris.add(y);
          gens.push(y);
        }
    const niveau = niveaux.get(p)!,
      enfants: Foyer[] = [];
    for (const x of gens)
      for (const e of enfantsDe(x)) if (!pris.has(e) && niveaux.get(e)! >= niveau) enfants.push(foyer(e));
    return { gens, enfants, niveau };
  };
  const foyers: Foyer[] = [],
    ordre = autres.toSorted(
      (a, b) =>
        niveaux.get(a)! - niveaux.get(b)! ||
        LIENS.indexOf(lienDe(a)) - LIENS.indexOf(lienDe(b)) ||
        prioriteDe(b) - prioriteDe(a),
    );
  // Ceux qui viennent sous quelqu'un attendent que leurs parents soient placés.
  for (const p of ordre)
    if (!pris.has(p) && !sousSesParents(p) && !moities(p).some(sousSesParents)) foyers.push(foyer(p));
  for (const p of ordre) if (!pris.has(p)) foyers.push(foyer(p));
  return { foyers: foyers.sort((a, b) => a.niveau - b.niveau), niveaux, parentsDe, enfantsDe };
}

/** Pose les foyers par rangées, sans mélanger les niveaux. Rend la place de chacun, et la hauteur où commence chaque niveau. */
function poserEnRangees(
  foyers: Foyer[],
  {
    ecart,
    rangee,
    sous,
    parRangee,
    debut,
    cx,
  }: Record<"ecart" | "rangee" | "sous" | "parRangee" | "debut" | "cx", number>,
) {
  const places = new Map<Personne, { x: number; y: number }>(),
    debuts = new Map<number, number>();
  const poser = (b: Foyer, milieu: number, y: number) => {
    b.gens.forEach((p, i) => places.set(p, { x: milieu + (i - (b.gens.length - 1) / 2) * ecart, y }));
    let x = milieu - (b.enfants.reduce((s, e) => s + largeurDe(e), 0) * ecart) / 2;
    for (const e of b.enfants) {
      const l = largeurDe(e) * ecart;
      poser(e, x + l / 2, y + sous);
      x += l;
    }
  };
  let y = debut;
  for (const niveau of new Set(foyers.map(b => b.niveau))) {
    debuts.set(niveau, y);
    const rangees: Foyer[][] = [[]];
    for (const b of foyers.filter(b => b.niveau == niveau)) {
      const derniere = rangees.at(-1)!,
        pleine = derniere.reduce((s, x) => s + largeurDe(x), 0) + largeurDe(b) > parRangee;
      if (derniere.length && pleine) rangees.push([b]);
      else derniere.push(b);
    }
    for (const ceux of rangees) {
      let x = cx - (ceux.reduce((s, b) => s + largeurDe(b), 0) * ecart) / 2;
      for (const b of ceux) {
        const l = largeurDe(b) * ecart;
        poser(b, x + l / 2, y);
        x += l;
      }
      y += rangee + Math.max(...ceux.map(profondeurDe)) * sous;
    }
  }
  return { places, debuts };
}

/** Rien tant que presque personne n'est relié, ni à moi, ni entre eux : il n'y a pas encore d'étage à montrer. */
export function tracerLesEtages(personnes: Personne[], f: Famille): Etages | null {
  const rangs = generations(f),
    parents = personnes.filter(p => rangs.has(p.name));
  const autres = personnes.filter(p => !rangs.has(p.name)),
    la = new Set(autres.map(p => p.name)),
    relies = autres.some(p => f.couples(p.name).some(c => la.has(c.avec)) || f.parents(p.name).some(q => la.has(q)));
  if (parents.length < 2 && !relies) return null;
  const { places: arbre, unions } = dessinerLArbre(f),
    ou = new Map(arbre.map(p => [p.id, p])),
    ici = new Set([MOI, ...parents.map(p => p.name)]),
    cles = new Map([[MOI, MOI], ...parents.map(p => [p.name, cleDe(p)] as const)]),
    places: Place[] = [];

  /** De loin : la même disposition, mais en arche et un peu en désordre, comme des bulles. Rien ne se croise. */
  const deLoin = (p: Personne) => {
    const { x, rang } = ou.get(p.name)!,
      px = x * 0.74;
    return { x: px, y: rang * 92 + px * px * 0.0007 + (hasard(p.name) - 0.5) * 26 };
  };
  for (const p of parents) {
    const loin = deLoin(p),
      { x, rang } = ou.get(p.name)!,
      siens = f.parents(p.name).filter(q => ici.has(q)),
      // En haut d'une branche, ou en couple : d'autres traits la relient déjà.
      tenue = f.couples(p.name).some(c => ici.has(c.avec)) || f.enfants(p.name).some(e => ici.has(e));
    places.push({
      ...{ cle: cleDe(p), lien: lienDe(p), personne: p, parente: true, finesse: 1 },
      ...{ ...loin, angle: Math.atan2(loin.y, loin.x) },
      // Un enfant a une petite bulle, sauf si l'on a choisi la sienne.
      taille: p.prio || rang < 1 ? TAILLES[prioriteDe(p) - 1] : PETITE,
      pres: { x: x * SERRE, y: rang * ETAGE },
      sources: (siens.length ? siens : tenue ? [] : [parQui(f, p.name, ici)]).map(q => cles.get(q)!),
    });
  }
  const mesParents = f.parents(MOI).filter(q => ici.has(q));
  const rangVu = parents.map(p => rangs.get(p.name)!),
    dernier = Math.max(0, ...rangVu),
    { foyers, niveaux, parentsDe, enfantsDe } = enFoyers(autres, f),
    enBas = parents.filter(p => rangs.get(p.name)! > 0).map(p => ou.get(p.name)!.x),
    // Des neveux d'un seul côté : mes amis se décalent de l'autre, au lieu de descendre d'un étage.
    deCote = enBas.length > 0 && enBas.every(x => Math.abs(x) > 90 && x > 0 == enBas[0] > 0),
    // Beaucoup de monde : des rangées plus longues, plutôt qu'une colonne interminable.
    large = (c: Cadre, ecart: number) =>
      Math.max(4, Math.min(8, Math.max(Math.round((c.l * 2) / ecart), Math.ceil(Math.sqrt(autres.length * 1.5))))),
    /** De près, chaque niveau a son étage, sous la dernière génération. */
    pres = poserEnRangees(foyers, {
      ...{ ecart: ECART, rangee: 96, sous: 74, debut: (dernier + 1) * ETAGE, cx: 0 },
      parRangee: large(cadrer(places.map(p => p.pres!)), ECART),
    }),
    loin = poserEnRangees(foyers, {
      ...{ ecart: 64, rangee: 72, sous: 56 },
      debut: enBas.length && !deCote ? dernier * 92 + 82 : 92,
      cx: deCote ? (enBas[0] > 0 ? -44 : 44) : 0,
      parRangee: large(cadrer(places), 64),
    }),
    couples = new Map<string, { a: string; b: string; fini?: boolean }>();
  const ranges = autres.map((p): Place => {
    const niveau = niveaux.get(p)!,
      parentsIci = parentsDe(p).filter(q => pres.places.get(q)!.y < pres.places.get(p)!.y),
      // Un père moins proche de moi que son fils : c'est par le fils que je le connais.
      par = enfantsDe(p).filter(e => pres.places.get(e)!.y < pres.places.get(p)!.y),
      sources = (parentsIci.length ? parentsIci : par).map(cleDe),
      { x, y } = loin.places.get(p)!,
      [a, b] = parentsIci.map(cleDe);
    for (const c of f.couples(p.name)) {
      const autre = autres.find(q => q.name == c.avec);
      if (autre) couples.set([cleDe(p), cleDe(autre)].sort().join(), { a: cleDe(p), b: cleDe(autre), fini: c.fini });
    }
    if (b && !couples.has([a, b].sort().join())) couples.set([a, b].sort().join(), { a, b, fini: true });
    return {
      ...{ cle: cleDe(p), lien: lienDe(p), personne: p, angle: 0 },
      ...(sources.length && { sources, parente: true }),
      ...{ finesse: FINESSES[niveau], paleur: PALEURS[niveau] },
      taille: p.prio ? TAILLES[prioriteDe(p) - 1] : parentsIci.length ? PETITE : GROSSEURS[niveau],
      // Autour de moi, en arc : les côtés remontent.
      ...{ x, y: y - x * x * 0.0011 + (hasard(p.name) - 0.5) * 20 },
      pres: pres.places.get(p)!,
    };
  });
  // « Moi » repousse déjà tout le monde ; le reste s'écarte juste ce qu'il faut.
  desserrer([...places, ...ranges]);
  // Une famille très large laisserait le haut et le bas du cadre vides : on l'étire.
  const tout = cadrer([...places, ...ranges]),
    etirer = Math.max(1, Math.min(1.45, (tout.l * 1.44) / tout.h));
  for (const p of [...places, ...ranges]) p.y *= etirer;
  for (const p of [...places, ...ranges]) p.angle = Math.atan2(p.y / ETIREMENT, p.x);
  const toutes = [...places, ...ranges];
  if (mesParents.length)
    toutes.push({
      ...{
        cle: "tronc",
        lien: "Famille proche",
        parente: true,
        tronc: true,
        angle: Math.PI / 2,
        x: 0,
        y: 0,
        taille: 1,
      },
      ...{ finesse: 1, pres: { x: 0, y: 0 }, sources: mesParents.map(q => cles.get(q)!) },
    });
  const montres = [...new Set([0, ...rangVu])].sort((a, b) => a - b);
  return {
    places: toutes,
    loin: cadrer(toutes),
    pres: cadrer(toutes.map(p => p.pres!)),
    etages: [
      ...montres.map(r => ({ y: r * ETAGE, nom: nomDeGeneration(r) })),
      ...[...pres.debuts].map(([niveau, y]) => ({
        y,
        nom: niveau
          ? [...new Set(foyers.filter(b => b.niveau == niveau).map(b => lienDe(b.gens[0])))].map(nomDuLien).join(", ")
          : tr("Famille à relier"),
      })),
    ],
    couples: [
      ...couples.values(),
      ...unions.flatMap((u: Union) =>
        u.b && !estUneSouche(u.a) && ici.has(u.a) && ici.has(u.b)
          ? [{ a: cles.get(u.a)!, b: cles.get(u.b)!, fini: u.fini }]
          : [],
      ),
    ],
  };
}
