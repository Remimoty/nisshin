import { lireDeLaBase, mettreDansLaBase } from "./base";

/* Ce qu'une base en ligne débordée a fini par donner : les pistes d'un album, les albums de quelqu'un. On le garde dans la base de ce
   téléphone, pour ne plus le redemander. Rien d'intime : ça ne va pas dans la copie. */

const DEBUT = "liste:",
  /** Un disque ne change pas ; quelqu'un peut en sortir un autre. */
  SAISON = 60 * 86_400_000;

/** Celle qu'on a, sinon celle qu'on va chercher. bonne : vaut-elle la peine d'être gardée ? */
export async function gardee<T>(
  cle: string,
  chercher: () => Promise<T>,
  bonne: (valeur: T) => boolean,
  pourToujours = false,
) {
  const avant = await lireDeLaBase<{ le: number; v: T }>(DEBUT + cle).catch(() => undefined);
  if (avant && (pourToujours || Date.now() - avant.le < SAISON)) return avant.v;
  try {
    const v = await chercher();
    if (bonne(v)) void mettreDansLaBase(DEBUT + cle, { le: Date.now(), v }).catch(() => {});
    return v;
  } catch (erreur) {
    // Une liste un peu ancienne vaut mieux que rien.
    if (avant) return avant.v;
    throw erreur;
  }
}
