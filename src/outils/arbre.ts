import { estUneSouche, generations, MOI, type Famille } from "./famille";

/* Où chacun se pose dans l'arbre. Une ligne par génération ; les couples se tiennent côte à côte, et chacun vient se mettre au plus près de ses
   parents et de ses enfants. On range plusieurs fois, et l'on garde le meilleur essai : le résultat est toujours le même pour la même famille. */

export interface PlaceDansLArbre {
  /** Une souche sans nom a sa place aussi, mais ne se dessine pas. */
  id: string;
  x: number;
  rang: number;
}
export interface Union {
  a: string;
  /** Un parent seul n'en a pas. */
  b?: string;
  fini?: boolean;
  enfants: string[];
}
/** L'écart entre deux personnes, et entre deux générations. */
export const ECART = 92,
  ETAGE = 136;

interface Groupe {
  gens: string[];
  x: number;
  /** Son rang d'arrivée, pour départager. */
  n: number;
}

export function dessinerLArbre(f: Famille) {
  const rangs = generations(f),
    gens = [...rangs.keys()],
    unions = new Map<string, Union>(),
    cle = (a: string, b?: string) => [a, b ?? ""].sort().join("|");
  for (const id of gens)
    for (const c of f.couples(id))
      if (!unions.has(cle(id, c.avec))) unions.set(cle(id, c.avec), { a: id, b: c.avec, fini: c.fini, enfants: [] });
  for (const id of gens) {
    const [a, b] = f.souches(id);
    if (!a) continue;
    const k = cle(a, b);
    if (!unions.has(k)) unions.set(k, { a, b, enfants: [] });
    unions.get(k)!.enfants.push(id);
  }
  const toutes = [...unions.values()],
    naissance = (id: string) => f.gens.get(id)?.anniv?.slice(0, 4) ?? String(f.gens.get(id)?.ne ?? "");

  // Ceux qui forment des couples dans une même génération restent ensemble, à la file.
  const voisins = new Map<string, string[]>(gens.map(id => [id, []]));
  for (const { a, b } of toutes)
    if (b && rangs.get(a) == rangs.get(b)) {
      voisins.get(a)!.push(b);
      voisins.get(b)!.push(a);
    }
  const pris = new Set<string>(),
    lignes = new Map<number, Groupe[]>();
  for (const id of gens) {
    if (pris.has(id)) continue;
    const ensemble = [id];
    for (const x of ensemble) for (const y of voisins.get(x)!) if (!ensemble.includes(y)) ensemble.push(y);
    // On part d'un bout de la file : quelqu'un qui n'a qu'un voisin.
    const file = [ensemble.find(x => voisins.get(x)!.length < 2) ?? id];
    while (file.length < ensemble.length) {
      const suite = voisins.get(file.at(-1)!)!.find(y => !file.includes(y)) ?? ensemble.find(y => !file.includes(y))!;
      file.push(suite);
    }
    file.forEach(x => pris.add(x));
    const rang = rangs.get(id)!,
      ligne = lignes.get(rang) ?? [];
    ligne.push({ gens: file, x: ligne.length * ECART * 2, n: ligne.length });
    lignes.set(rang, ligne);
  }

  const places = new Map<string, number>(),
    poser = () => {
      for (const ligne of lignes.values())
        for (const g of ligne) g.gens.forEach((id, i) => places.set(id, g.x + (i - (g.gens.length - 1) / 2) * ECART));
    },
    milieu = ({ a, b }: Union) => (b ? (places.get(a)! + places.get(b)!) / 2 : places.get(a)!),
    desParents = new Map(toutes.flatMap(u => u.enfants.map(e => [e, u] as const)));
  poser();
  /** Où ce groupe voudrait être ; sens : 1, sous ses parents ; −1, au-dessus de ses enfants ; 0, les deux. */
  const vise = (g: Groupe, sens: number) => {
    const buts: number[] = [];
    g.gens.forEach((id, i) => {
      const decalage = (i - (g.gens.length - 1) / 2) * ECART,
        u = desParents.get(id);
      if (u && sens >= 0) buts.push(milieu(u) - decalage);
    });
    if (sens <= 0)
      for (const u of toutes) {
        if (!u.enfants.length || !g.gens.includes(u.a)) continue;
        const bas = u.enfants.reduce((s, e) => s + places.get(e)!, 0) / u.enfants.length;
        buts.push(bas - (milieu(u) - g.x));
      }
    return buts.length ? buts.reduce((a, b) => a + b) / buts.length : g.x;
  };
  /** Le plus près possible de ce que chacun voudrait, sans se marcher dessus. */
  const etaler = (ligne: Groupe[], buts: Map<Groupe, number>) => {
    const ordre = ligne.toSorted(
      (a, b) =>
        Math.round(buts.get(a)! - buts.get(b)!) ||
        naissance(a.gens[0]).localeCompare(naissance(b.gens[0])) ||
        a.n - b.n,
    );
    let avance = 0;
    const blocs: { somme: number; n: number }[] = [],
      decalages = ordre.map(g => {
        const ici = avance + (g.gens.length * ECART) / 2;
        avance += g.gens.length * ECART;
        return ici;
      });
    ordre.forEach((g, i) => {
      blocs.push({ somme: buts.get(g)! - decalages[i], n: 1 });
      while (blocs.length > 1) {
        const [x, y] = blocs.slice(-2);
        if (x.somme / x.n <= y.somme / y.n) break;
        blocs.splice(-2, 2, { somme: x.somme + y.somme, n: x.n + y.n });
      }
    });
    let i = 0;
    for (const { somme, n } of blocs) for (let k = 0; k < n; k++, i++) ordre[i].x = somme / n + decalages[i];
  };
  const longueur = () =>
    toutes.reduce((s, u) => s + u.enfants.reduce((t, e) => t + Math.abs(places.get(e)! - milieu(u)), 0), 0);
  const ordreDesRangs = [...lignes.keys()].sort((a, b) => a - b);
  let mieux = Infinity,
    gardees = new Map(places);
  for (let tour = 0; tour < 40; tour++) {
    const sens = tour % 3 == 0 ? 1 : tour % 3 == 1 ? -1 : 0;
    for (const rang of sens < 0 ? ordreDesRangs.toReversed() : ordreDesRangs) {
      const ligne = lignes.get(rang)!;
      for (const g of ligne) {
        // Retournée, la file est parfois mieux placée : le père du côté de ses parents.
        if (g.gens.length < 2) continue;
        const cout = () =>
          g.gens.reduce((s, id, i) => {
            const u = desParents.get(id);
            return s + (u ? Math.abs(milieu(u) - (g.x + (i - (g.gens.length - 1) / 2) * ECART)) : 0);
          }, 0);
        const droit = cout();
        g.gens.reverse();
        if (cout() >= droit - 1) g.gens.reverse();
        else poser();
      }
      etaler(ligne, new Map(ligne.map(g => [g, vise(g, sens)])));
      poser();
    }
    const l = longueur();
    if (l < mieux - 1) {
      mieux = l;
      gardees = new Map(places);
    }
  }
  const moi = gardees.get(MOI)!;
  return {
    places: gens.map((id): PlaceDansLArbre => ({ id, x: gardees.get(id)! - moi, rang: rangs.get(id)! })),
    unions: toutes,
    rangs: ordreDesRangs.filter(r => gens.some(id => rangs.get(id) == r && !estUneSouche(id))),
  };
}
