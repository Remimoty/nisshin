import { lireDeLaBase, lireLaFamille, mettreDansLaBase, oterDeLaBase } from "./base";
import { FICTIF, signalerUnChangement } from "./journal";
import { creerMagasin } from "./magasin";
import { estImage } from "./nettoyage";
import { enGrand, enVignette } from "./vignette";

/* Une photo par jour, rangée hors du journal, qui déborderait. Deux tailles : une vignette carrée, pour les cases et la copie,
   et la photo entière, sur ce téléphone seulement. Celle-ci n'est lue que quand on l'ouvre. */

type Photos = Record<string, string>;
const COTE = 220,
  GRAND_COTE = 800,
  DEBUT = "photo:",
  DEBUT_GRANDE = "grande:",
  /** Avec les données fictives, rien ne va dans la base : les grandes vivent le temps de la visite. */
  fictives: Photos = {},
  photos = creerMagasin<{ toutes: Photos }>({ toutes: {} });
export const usePhotos = () => photos.utiliser().toutes;
export const photosDuMoment = () => photos.lire().toutes;

export async function chargerLesPhotos() {
  if (FICTIF) return;
  // Un vieux navigateur sans base : l'app marche, sans photos.
  photos.changer({ toutes: await lireLaFamille<string>(DEBUT).catch(() => ({})) });
}

export async function poserLaPhoto(jour: string, fichier: File) {
  const [image, grande] = await Promise.all([enVignette(fichier, COTE, COTE), enGrand(fichier, GRAND_COTE)]);
  // La grande d'abord : une fois la vignette affichée, l'ouvrir ne doit pas montrer l'ancienne.
  if (FICTIF) fictives[jour] = grande;
  else await mettreDansLaBase(DEBUT_GRANDE + jour, grande).catch(() => oterLaGrande(jour));
  photos.changer({ toutes: { ...photos.lire().toutes, [jour]: image } });
  if (FICTIF) return;
  await mettreDansLaBase(DEBUT + jour, image);
  signalerUnChangement();
}

/** La photo entière ; rien si elle date d'avant les grandes, ou vient d'une copie. */
export const lireLaGrande = async (jour: string) =>
  FICTIF ? fictives[jour] : lireDeLaBase<string>(DEBUT_GRANDE + jour).catch(() => undefined);

/** Sans base ou sans place, il ne reste que la vignette : ce n'est pas une panne. */
const oterLaGrande = (jour: string) => oterDeLaBase(DEBUT_GRANDE + jour).catch(() => {});

export async function oterLaPhoto(jour: string) {
  const { [jour]: _, ...reste } = photos.lire().toutes;
  photos.changer({ toutes: reste });
  if (FICTIF) return;
  await oterLaGrande(jour);
  await oterDeLaBase(DEBUT + jour);
  signalerUnChangement();
}

export const photosAJoindre = (): { photos?: Photos } => {
  const { toutes } = photos.lire();
  return Object.keys(toutes).length ? { photos: toutes } : {};
};

/** Ce qu'un échange avec l'ordinateur apporte, et ce qu'il enlève. */
export async function appliquerLesPhotos(neuves: Photos, otees: string[]) {
  await reprendreLesPhotos(neuves);
  if (!otees.length) return;
  photos.changer({
    toutes: Object.fromEntries(Object.entries(photos.lire().toutes).filter(([jour]) => !otees.includes(jour))),
  });
  for (const jour of otees) {
    await oterLaGrande(jour);
    await oterDeLaBase(DEBUT + jour);
  }
}

/** Les photos d'une copie qu'on restaure. Le fichier a pu être trafiqué : seulement de vraies images, à de vrais jours. */
export async function reprendreLesPhotos(lues: unknown) {
  if (!lues || typeof lues != "object") return;
  const bonnes = Object.entries(lues as Photos).filter(([jour, i]) => /^\d{4}-\d\d-\d\d$/.test(jour) && estImage(i)),
    avant = photos.lire().toutes;
  photos.changer({ toutes: { ...photos.lire().toutes, ...Object.fromEntries(bonnes) } });
  for (const [jour, image] of bonnes) {
    // Une autre photo revient pour ce jour : la grande d'ici ne lui correspond plus.
    if (avant[jour] != image) await oterLaGrande(jour);
    await mettreDansLaBase(DEBUT + jour, image);
  }
}
