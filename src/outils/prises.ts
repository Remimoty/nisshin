import { lireDeLaBase, lireLaFamille, mettreDansLaBase, oterDeLaBase } from "./base";
import { aujourdhui } from "./dates";
import type { Prise } from "./enregistreur";
import { FICTIF } from "./journal";

/* Ce qui pèse, à côté d'un morceau : mes prises, et la photo de sa tablature. Comme les voix gardées, ça vit dans la base de ce téléphone,
   jamais dans la copie. */

export interface FicheDePrise {
  cle: string;
  jour: string;
  s: number;
  onde: string;
}
const FICHE = "fiche-prise:",
  SON = "son-prise:",
  TAB = "tablature:";

export async function lireLesPrises(morceau: string): Promise<FicheDePrise[]> {
  if (FICTIF) return [];
  const lues = await lireLaFamille<Omit<FicheDePrise, "cle">>(FICHE + morceau + ":").catch(() => ({}));
  return Object.entries(lues)
    .map(([quand, f]) => ({ cle: morceau + ":" + quand, ...f }))
    .sort((a, b) => b.cle.localeCompare(a.cle));
}
export async function garderLaPrise(morceau: string, { son, s, onde }: Prise) {
  const cle = morceau + ":" + Date.now();
  await mettreDansLaBase(SON + cle, son, true);
  await mettreDansLaBase(FICHE + cle, { jour: aujourdhui(), s, onde }, true);
}
export const lireLaPrise = (cle: string) => lireDeLaBase<Blob>(SON + cle).catch(() => undefined);
export async function oterLaPrise(cle: string) {
  await oterDeLaBase(FICHE + cle);
  await oterDeLaBase(SON + cle);
}

export const lireLaTablature = (morceau: string) => lireDeLaBase<string>(TAB + morceau).catch(() => undefined);
export const garderLaTablature = (morceau: string, image: string | null) =>
  image ? mettreDansLaBase(TAB + morceau, image, true) : oterDeLaBase(TAB + morceau);

/** Le morceau est parti pour de bon. */
export async function oublierLeMorceau(morceau: string) {
  for (const { cle } of await lireLesPrises(morceau)) await oterLaPrise(cle);
  await garderLaTablature(morceau, null).catch(() => {});
}
