import { lireLaFamille, mettreDansLaBase, oterDeLaBase } from "./base";
import { FICTIF, signalerUnChangement } from "./journal";
import { creerMagasin } from "./magasin";
import { estImage } from "./nettoyage";
import { enVignette } from "./vignette";

/* Une photo par jour, en vignette : l'originale reste dans la galerie du téléphone. Rangées hors du journal, qui déborderait. */

type Photos = Record<string, string>;
const COTE = 220,
  DEBUT = "photo:",
  photos = creerMagasin<{ toutes: Photos }>({ toutes: {} });
export const usePhotos = () => photos.utiliser().toutes;

export async function chargerLesPhotos() {
  if (FICTIF) return;
  // Un vieux navigateur sans base : l'app marche, sans photos.
  photos.changer({ toutes: await lireLaFamille<string>(DEBUT).catch(() => ({})) });
}

export async function poserLaPhoto(jour: string, fichier: File) {
  const image = await enVignette(fichier, COTE, COTE);
  photos.changer({ toutes: { ...photos.lire().toutes, [jour]: image } });
  if (FICTIF) return;
  await mettreDansLaBase(DEBUT + jour, image);
  signalerUnChangement();
}

export async function oterLaPhoto(jour: string) {
  const { [jour]: _, ...reste } = photos.lire().toutes;
  photos.changer({ toutes: reste });
  if (FICTIF) return;
  await oterDeLaBase(DEBUT + jour);
  signalerUnChangement();
}

export const photosAJoindre = (): { photos?: Photos } => {
  const { toutes } = photos.lire();
  return Object.keys(toutes).length ? { photos: toutes } : {};
};

/** Les photos d'une copie qu'on restaure. Le fichier a pu être trafiqué : seulement de vraies images, à de vrais jours. */
export async function reprendreLesPhotos(lues: unknown) {
  if (!lues || typeof lues != "object") return;
  const bonnes = Object.entries(lues as Photos).filter(([jour, i]) => /^\d{4}-\d\d-\d\d$/.test(jour) && estImage(i));
  photos.changer({ toutes: { ...photos.lire().toutes, ...Object.fromEntries(bonnes) } });
  for (const [jour, image] of bonnes) await mettreDansLaBase(DEBUT + jour, image);
}
