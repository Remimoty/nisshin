import { dessinerLArbre, type Union } from "../outils/arbre";
import { estUneSouche, generations, MOI, nomDeGeneration, type Famille } from "../outils/famille";
import type { Personne } from "../outils/journal";
import { tr } from "../outils/langue";
import { lienDe, LIENS } from "../outils/liens";
import { desserrer, ETIREMENT, prioriteDe, TAILLES, tracerLePlan, type Place } from "./plan";

/* La carte quand ma famille est reliée : de loin, des bulles qui flottent, les ancêtres en haut et les amis en bas ; de près, les mêmes
   se rangent par générations, comme dans l'arbre. Chacune a deux places, et la carte glisse de l'une à l'autre. */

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
  ECART = 77,
  RANGEE = 84;
const radians = (degres: number) => (degres * Math.PI) / 180;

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

/** Rien tant que moins de deux personnes de la carte sont reliées à moi : il n'y a pas encore d'étage à montrer. */
export function tracerLesEtages(personnes: Personne[], f: Famille): Etages | null {
  const rangs = generations(f),
    parents = personnes.filter(p => rangs.has(p.name));
  if (parents.length < 2) return null;
  const { places: arbre, unions } = dessinerLArbre(f),
    ou = new Map(arbre.map(p => [p.id, p])),
    ici = new Set([MOI, ...parents.map(p => p.name)]),
    cles = new Map([[MOI, MOI], ...parents.map(p => [p.name, cleDe(p)] as const)]),
    places: Place[] = [];

  /** De loin : la même disposition, mais en arche et un peu en désordre, comme des bulles. Rien ne se croise. */
  const deLoin = (p: Personne) => {
    const { x, rang } = ou.get(p.name)!,
      px = x * 0.74,
      hasard = [...p.name].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 997, 7) / 997;
    return { x: px, y: rang * 92 + px * px * 0.0007 + (hasard - 0.5) * 26 };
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
      taille: TAILLES[prioriteDe(p) - 1],
      pres: { x: x * SERRE, y: rang * ETAGE },
      sources: (siens.length ? siens : tenue ? [] : [parQui(f, p.name, ici)]).map(q => cles.get(q)!),
    });
  }
  const mesParents = f.parents(MOI).filter(q => ici.has(q));
  const autres = personnes.filter(p => !rangs.has(p.name)),
    enfantsDessous = parents.some(p => rangs.get(p.name)! > 0 && Math.abs(ou.get(p.name)!.x) < 100),
    autour = tracerLePlan(autres, null, {
      ...{ debut: radians(28), ouverture: radians(124) },
      rayon: enfantsDessous ? 196 : 126,
    });
  // De près, ils ont leurs rangées à eux, sous la dernière génération.
  const rangVu = parents.map(p => rangs.get(p.name)!),
    dernier = Math.max(0, ...rangVu),
    largeur = cadrer(places.map(p => p.pres!)),
    parRangee = Math.max(4, Math.min(7, Math.round((largeur.l * 2) / ECART))),
    ranges = autour.toSorted((a, b) => LIENS.indexOf(a.lien) - LIENS.indexOf(b.lien));
  for (let r = 0; r * parRangee < ranges.length; r++) {
    // Dans une rangée, chacun garde son côté : les liens ne se croisent pas.
    const ceux = ranges.slice(r * parRangee, (r + 1) * parRangee).sort((a, b) => a.x - b.x);
    ceux.forEach((place, i) => {
      place.pres = { x: (i - (ceux.length - 1) / 2) * ECART, y: (dernier + 1) * ETAGE + r * RANGEE };
    });
  }
  // « Moi » repousse déjà tout le monde ; le reste s'écarte juste ce qu'il faut.
  desserrer([...places, ...ranges]);
  // Une famille très large laisserait le haut et le bas du cadre vides : on l'étire.
  const large = cadrer([...places, ...ranges]),
    etirer = Math.max(1, Math.min(1.45, (large.l * 1.44) / large.h));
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
      ...(ranges.length ? [{ y: (dernier + 1) * ETAGE, nom: tr("Autour de moi") }] : []),
    ],
    couples: unions.flatMap((u: Union) =>
      u.b && !estUneSouche(u.a) && ici.has(u.a) && ici.has(u.b)
        ? [{ a: cles.get(u.a)!, b: cles.get(u.b)!, fini: u.fini }]
        : [],
    ),
  };
}
