import { useMemo } from "react";
import { afficheDe, detailsDe, useAffiches, type Details } from "./affiches";
import { A_VOIR, modifier, useJournal, type Journal, type Oeuvre } from "./journal";
import { simplifier } from "./recit";
import { destinationDe, titresDe, useReserve, type Reserve, type TitreRange } from "./reserve";

/* Mes artistes : ceux dont j'ai écouté un album, avec la note que je leur donne à eux. Un rang choisi est fixe ; les places restées libres
   reviennent aux mieux notés. */

export const ARTISTE = "Artiste";
export interface Artiste {
  cle: string;
  nom: string;
  note?: number;
  /** Le rang choisi. */
  fixe?: number;
  /** Le rang montré : choisi, ou mérité par la note. */
  rang?: number;
  albums: { oeuvre: Oeuvre; place: number }[];
  /** Mes titres préférés de lui, venus de ma réserve ou de mes morceaux. */
  prefs: TitreRange[];
  /** Ôté de mes artistes : il n'y est plus que par ses albums. */
  ote?: boolean;
}
const RANGS = [1, 2, 3, 4, 5];
export const cleDeLArtiste = (nom: string) => simplifier(nom).trim();

export function artistesDe(j: Journal, details: Record<string, Details>, r: Reserve | null = null): Artiste[] {
  const otes = new Set(j.reserve?.ote),
    tous = new Map<string, Artiste>(
      Object.entries(j.artistes ?? {}).map(([cle, { n, note, top }]) => [
        cle,
        { cle, nom: n, note, fixe: top, albums: [], prefs: [] },
      ]),
    );
  const prendre = (nom: string) => {
    const cle = cleDeLArtiste(nom);
    if (!tous.has(cle)) tous.set(cle, { cle, nom, albums: [], prefs: [] });
    return tous.get(cle)!;
  };
  (j.lib ?? []).forEach((oeuvre, place) => {
    const nom = oeuvre.type == "Album" && oeuvre.status != A_VOIR && detailsDe(details, oeuvre)?.par[0];
    if (!nom) return;
    prendre(nom).albums.push({ oeuvre, place });
  });
  for (const nom of r?.artistes ?? []) if (!otes.has("artiste|" + cleDeLArtiste(nom))) prendre(nom);
  const poser = (x: TitreRange) => {
    if (!x.par) return;
    const { prefs } = prendre(x.par);
    if (!prefs.some(p => cleDeLArtiste(p.t) == cleDeLArtiste(x.t))) prefs.push(x);
  };
  for (const liste of r?.listes ?? []) if (destinationDe(j, liste.n) == "pref") titresDe(r!, j, liste).forEach(poser);
  // Ceux que j'adore, d'où qu'ils viennent, sans faire un artiste de chacun.
  for (const m of j.morceaux ?? [])
    if (m.e && m.par && tous.has(cleDeLArtiste(m.par))) poser({ id: m.id, t: m.t, par: m.par, alb: m.alb ?? "" });
  for (const a of tous.values()) if (otes.has("artiste|" + a.cle) && !a.note && !a.fixe) a.ote = true;
  const liste = [...tous.values()],
    libres = RANGS.filter(r => !liste.some(a => a.fixe == r)),
    merites = liste
      .filter(a => a.note && !a.fixe)
      .sort((a, b) => b.note! - a.note! || b.albums.length - a.albums.length || a.nom.localeCompare(b.nom));
  for (const a of liste) a.rang = a.fixe ?? libres[merites.indexOf(a)];
  return liste;
}
export function useArtistes() {
  const j = useJournal(),
    { details } = useAffiches(),
    r = useReserve();
  return useMemo(() => artistesDe(j, details, r), [j.artistes, j.lib, j.morceaux, j.reserve, details, r]);
}

/** Écrit sur un artiste ; sans note ni rang, il ne reste rien de lui. */
export const changerLArtiste = (j: Journal, cle: string, nom: string, partie: { note?: number; top?: number }) => {
  const a = { ...j.artistes?.[cle], n: nom, ...partie };
  if (a.note == null) delete a.note;
  if (a.top == null) delete a.top;
  j.artistes ??= {};
  if (a.note || a.top || a.s) j.artistes[cle] = a;
  else delete j.artistes[cle];
};
/** Ajouté à la main, ou de retour après avoir été ôté. */
export const suivreLArtiste = (nom: string) =>
  modifier(j => {
    const cle = cleDeLArtiste(nom);
    (j.artistes ??= {})[cle] = { ...j.artistes[cle], n: j.artistes[cle]?.n ?? nom.trim(), s: true };
    if (j.reserve?.ote) j.reserve.ote = j.reserve.ote.filter(x => x != "artiste|" + cle);
  });
/** Ôte ces artistes : leur note, leur rang et leurs préférés. Leurs albums restent dans la bibliothèque. */
export const oterLesArtistes = (cles: string[]) =>
  modifier(j => {
    for (const cle of cles) delete j.artistes?.[cle];
    const c = (j.reserve ??= {});
    c.ote = [...new Set([...(c.ote ?? []), ...cles.map(cle => "artiste|" + cle)])];
  });
export const noterLArtiste = (cle: string, nom: string, note: number) =>
  modifier(j => changerLArtiste(j, cle, nom, { note }));

/** Ce qu'on cherche en ligne pour lui : sa photo. */
export const enOeuvre = (nom: string): Oeuvre => ({ type: ARTISTE, title: nom, status: "Terminé", log: {} });
/** Sa photo, sinon la pochette de son album que j'aime le plus. */
export function useImageDArtiste() {
  const { actives, trouvees } = useAffiches(),
    image = (o: Oeuvre) => o.img ?? (actives ? afficheDe(trouvees, o) : undefined);
  return ({ nom, albums }: Artiste) =>
    image(enOeuvre(nom)) ??
    albums
      .toSorted((a, b) => (b.oeuvre.note ?? 0) - (a.oeuvre.note ?? 0))
      .map(a => image(a.oeuvre))
      .find(Boolean);
}
