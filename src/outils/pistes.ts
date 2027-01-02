import { lireLaFamille } from "./base";
import { afficheDe, detailsDe, lireLesAffiches, useAffiches } from "./affiches";
import { A_VOIR, journal, type Journal, type Oeuvre } from "./journal";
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
const enAlbum =
  ({ actives, trouvees, details }: ReturnType<typeof lireLesAffiches>) =>
  (o: Oeuvre): Album => {
    const par = o.par ?? detailsDe(details, o)?.par[0] ?? "";
    return {
      ...{ o, par, cle: simplifier(o.title + "|" + par) },
      image: o.img ?? (actives ? afficheDe(trouvees, o) : undefined),
    };
  };
export const useAlbum = () => enAlbum(useAffiches());

/** Ceux des artistes que je joue déjà d'abord, puis les mieux notés. tous : ceux à écouter aussi, quand on cherche un titre. */
export function albumsDe({ lib = [], morceaux = [] }: Journal, tous = false) {
  const joues = new Set(morceaux.filter(m => m.j && m.par).map(m => simplifier(m.par!).trim())),
    connu = (o: Oeuvre) => +joues.has(simplifier(o.par ?? "").trim());
  return lib
    .filter(o => o.type == "Album" && (tous || o.status != A_VOIR))
    .toSorted((a, b) => connu(b) - connu(a) || (a.top ?? 9) - (b.top ?? 9) || (b.note ?? 0) - (a.note ?? 0));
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

let enCours = false;
/**
 * D'avance, l'app ouverte : les titres des albums encore inconnus, l'un après l'autre, derrière tout le reste. Ils sont alors déjà là quand
 * on les cherche. À rappeler sans crainte : un seul tour à la fois.
 */
export async function apprendreLesPistes() {
  if (enCours) return;
  enCours = true;
  try {
    await relire();
    const vaines = new Set<string>();
    for (;;) {
      const { actives, etat } = lireLesAffiches();
      if (!actives) return;
      const a = albumsDe(journal(), true)
        .map(enAlbum(lireLesAffiches()))
        .find(a => a.par && !vaines.has(a.cle) && !magasin.lire().toutes[a.cle]);
      if (!a) return;
      // Les images passent devant, et rien ne part d'une app qu'on ne regarde pas.
      if (etat == "cherche" || document.hidden) await new Promise(fin => setTimeout(fin, 3_000));
      else if (!(await pistesDe(a, false).catch(() => [])).length) vaines.add(a.cle);
    }
  } finally {
    enCours = false;
  }
}
