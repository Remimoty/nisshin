import { lireLaFamille } from "./base";
import { afficheDe, detailsDe, useAffiches } from "./affiches";
import type { Oeuvre } from "./journal";
import { gardee } from "./listesGardees";
import { creerMagasin } from "./magasin";
import { simplifier } from "./recit";
import { chercherLesPistes, SANS_PRESSER } from "./sources";

/* Les titres de mes albums. Chaque liste ne se demande qu'une fois, puis reste dans la base de ce téléphone : un titre qu'on tape se trouve
   alors dans ses propres disques, sans attendre et sans réseau. */

const DEBUT = "pistes|",
  magasin = creerMagasin({ toutes: {} as Record<string, string[]> });
let lues: Promise<void> | null = null;

/** Celles qu'on a déjà, sans rien demander en ligne. */
const relire = () =>
  (lues ??= lireLaFamille<{ v: string[] }>("liste:" + DEBUT)
    .then(gardees => {
      const avant = Object.fromEntries(Object.entries(gardees).map(([cle, { v }]) => [cle, v]));
      magasin.changer({ toutes: { ...avant, ...magasin.lire().toutes } });
    })
    .catch(() => {}));

export interface Album {
  o: Oeuvre;
  par: string;
  image?: string;
  cle: string;
}
/** Un album, avec ce que les recherches en ligne en ont déjà appris. */
export function useAlbum() {
  const { actives, trouvees, details } = useAffiches();
  return (o: Oeuvre): Album => {
    const par = o.par ?? detailsDe(details, o)?.par[0] ?? "";
    return {
      ...{ o, par, cle: simplifier(o.title + "|" + par) },
      image: o.img ?? (actives ? afficheDe(trouvees, o) : undefined),
    };
  };
}
export const usePistes = () => magasin.utiliser().toutes;

/** Les titres d'un album : gardés, sinon cherchés. presse : on les attend devant l'écran. */
export async function pistesDe({ o, par, image, cle }: Album, presse = true) {
  await relire();
  const deja = magasin.lire().toutes[cle];
  if (deja) return deja;
  const trouvees = await gardee(
    DEBUT + cle,
    () => chercherLesPistes(o.title, par, image, presse ? undefined : SANS_PRESSER),
    l => l.length > 0,
    true,
  );
  if (trouvees.length) magasin.changer({ toutes: { ...magasin.lire().toutes, [cle]: trouvees } });
  return trouvees;
}

let tour = 0;
/** Pendant qu'on cherche un titre : les albums encore inconnus, l'un après l'autre, sans gêner. Rend de quoi arrêter. */
export function apprendreLesPistes(albums: Album[], actives: boolean) {
  const moi = ++tour;
  void relire().then(async () => {
    if (!actives) return;
    for (const a of albums) {
      if (moi != tour) return;
      await pistesDe(a, false).catch(() => {});
    }
  });
  return () => void tour++;
}
