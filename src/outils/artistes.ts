import { afficheDe, detailsDe, useAffiches, type Details } from "./affiches";
import { A_VOIR, modifier, useJournal, type Journal, type Oeuvre } from "./journal";
import { simplifier } from "./recit";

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
}
const RANGS = [1, 2, 3, 4, 5];
export const cleDeLArtiste = (nom: string) => simplifier(nom).trim();

export function artistesDe(j: Journal, details: Record<string, Details>): Artiste[] {
  const tous = new Map<string, Artiste>(
    Object.entries(j.artistes ?? {}).map(([cle, { n, note, top }]) => [
      cle,
      { cle, nom: n, note, fixe: top, albums: [] },
    ]),
  );
  (j.lib ?? []).forEach((oeuvre, place) => {
    const nom = oeuvre.type == "Album" && oeuvre.status != A_VOIR && detailsDe(details, oeuvre)?.par[0];
    if (!nom) return;
    const cle = cleDeLArtiste(nom);
    if (!tous.has(cle)) tous.set(cle, { cle, nom, albums: [] });
    tous.get(cle)!.albums.push({ oeuvre, place });
  });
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
    { details } = useAffiches();
  return artistesDe(j, details);
}

/** Écrit sur un artiste ; sans note ni rang, il ne reste rien de lui. */
export const changerLArtiste = (j: Journal, cle: string, nom: string, partie: { note?: number; top?: number }) => {
  const a = { ...j.artistes?.[cle], n: nom, ...partie };
  if (a.note == null) delete a.note;
  if (a.top == null) delete a.top;
  j.artistes ??= {};
  if (a.note || a.top) j.artistes[cle] = a;
  else delete j.artistes[cle];
};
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
